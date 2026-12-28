import {lstatSync, mkdirSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {adapt, fingerprint} from './bridge.js';
import {fields, validateScene, video} from './spec.js';
import {readPack, sceneId, writePack,encodePack,decodePack} from './pack.js';
import {inspectPNG, loadAsset, pngLimit, storeAsset,sha256} from './assets.js';
import {readBounded} from './files.js';
import {describeGraph,dependencies} from '../graph/schema.js';
import {saveResources,readResources,verifyResources} from '../graph/assets.js';
import {sampleGraph} from '../graph/sample.js';
import {promotion,selectPiece} from '../graph/pieces.js';

const schema = `
  PRAGMA application_id = 1414742862;
  PRAGMA user_version = 1;
  CREATE TABLE visuals(hash TEXT PRIMARY KEY, body TEXT NOT NULL) STRICT;
  CREATE TABLE revisions(
    id TEXT NOT NULL, revision TEXT NOT NULL, visual TEXT NOT NULL REFERENCES visuals(hash),
    parent TEXT, kind TEXT NOT NULL, tone TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '', tags TEXT NOT NULL DEFAULT '',
    review TEXT NOT NULL DEFAULT 'pending', created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(id,revision)
  ) STRICT;
  CREATE INDEX by_parent ON revisions(parent);
  CREATE INDEX by_kind ON revisions(kind,tone,review);
  CREATE TABLE events(
    id TEXT NOT NULL, revision TEXT NOT NULL, action TEXT NOT NULL,
    time TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(id,revision) REFERENCES revisions(id,revision)
  ) STRICT;
  CREATE INDEX by_revision ON events(id,revision);
`;

function transaction(db, run) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = run();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function connect(project, create) {
  const dir = resolve(project);
  const path = join(dir, '.taranoxa.sqlite');
  const file = lstatSync(path, {throwIfNoEntry: false});
  if (!file && !create) throw new Error('Library not found. Add or import a scene first');
  if (file && !file.isFile()) throw new Error('Expected a regular library file');
  if (!file) mkdirSync(dir, {recursive: true});
  const db = new DatabaseSync(path, {timeout: 3000, enableForeignKeyConstraints: true});
  try {
    db.exec('PRAGMA trusted_schema = OFF');
    transaction(db, () => {
      const {application_id} = db.prepare('PRAGMA application_id').get();
      const {user_version} = db.prepare('PRAGMA user_version').get();
      if (!file && application_id === 0 && user_version === 0) db.exec(schema);
      else if (application_id !== 1414742862 || user_version !== 1) throw new Error('Unsupported library or schema version');
    });
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

function summary(row) {
  const {id, revision, visual, kind, tone, parent, created, description, tags, review} = row;
  return {ref: id + '@' + revision, id, revision, visual, kind, tone, parent, created,
    description, tags: tags ? tags.split(' ') : [], review};
}

const verified = new Map();

export class SceneLibrary {
  #db;
  #project;
  constructor(project, {create = false} = {}) {
    this.#project = resolve(project);
    this.#db = connect(project, create);
  }

  close() { this.#db.close(); }

  // Immutable snapshots keep parallel edits and earlier cuts independently addressable.
  recordCut(timeline,parent=null) {
    const depth=parent?this.cut(parent).depth+1:0;
    if (depth>5) throw new Error('Revision limit, start a new production');
    const body=JSON.stringify({timeline,parent,depth});
    const key=sha256(body);
    this.#db.exec('CREATE TABLE IF NOT EXISTS cuts(digest TEXT PRIMARY KEY, body TEXT NOT NULL) STRICT');
    this.#db.prepare('INSERT OR IGNORE INTO cuts VALUES(?,?)').run(key,body);
    return this.cut(key);
  }

  cut(key) {
    if (typeof key!=='string'||!/^[a-f0-9]{64}$/.test(key)||
        !this.#db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='cuts'").get()) throw new Error('Unknown cut');
    const row=this.#db.prepare('SELECT body FROM cuts WHERE digest=?').get(key);
    if (!row||sha256(row.body)!==key) throw new Error('Missing or damaged cut');
    return {...JSON.parse(row.body),cut:key};
  }

  #event({id, revision}, action) {
    this.#db.prepare('INSERT INTO events(id,revision,action) VALUES(?,?,?)').run(id, revision, action);
  }

  get(ref) {
    const [id, revision, ...extra] = ref.split('@');
    sceneId(id);
    if (extra.length || (revision !== undefined && !/^[0-9a-f]{64}$/.test(revision))) {
      throw new Error('Expected scene ID or id@revision');
    }
    const rows = this.#db.prepare(`SELECT r.*,v.body FROM revisions r JOIN visuals v ON v.hash=r.visual
      WHERE r.id=? AND (? IS NULL OR r.revision=?) LIMIT 2`).all(id, revision ?? null, revision ?? null);
    if (!rows.length) throw new Error('Scene revision not found');
    if (rows.length !== 1) throw new Error('Multiple revisions. Use the full ref from search');
    const row = rows[0];
    // Every read hashes the stored row. The full check runs once for each distinct row.
    const mark = sha256(JSON.stringify([row.body, row.visual, row.revision, row.parent, row.kind, row.tone]));
    let scene;
    if (verified.has(mark)) scene = JSON.parse(verified.get(mark));
    else {
      const base = validateScene(JSON.parse(row.body));
      scene = validateScene(row.parent === null ? base : {...base, parent: row.parent});
      if (base.parent || fingerprint(base) !== row.visual || fingerprint(scene) !== row.revision ||
          scene.kind !== row.kind || scene.params.tone !== row.tone) throw new Error('Stored scene integrity check failed');
      if (verified.size >= 256) verified.delete(verified.keys().next().value);
      verified.set(mark, JSON.stringify(scene));
    }
    const parentAvailable = row.parent === null ? null :
      !!this.#db.prepare('SELECT 1 FROM revisions WHERE revision=? LIMIT 1').get(row.parent);
    return {...summary(row), parentAvailable, scene};
  }

  #save(id, input, action, source) {
    sceneId(id);
    const scene = validateScene(input);
    // A saved graph can be reused at any local frame. Catch invalid intermediate
    // arithmetic before committing a revision, even if a preview looked valid.
    if (scene.graph && action!=='import') for (let i=0;i<scene.params.seconds*video.fps;i++) sampleGraph(scene,i,video.fps);
    const {parent, ...base} = scene;
    const revision = fingerprint(scene), visual = fingerprint(base);
    return transaction(this.#db, () => {
      this.#db.prepare('INSERT INTO visuals VALUES(?,?) ON CONFLICT(hash) DO NOTHING')
        .run(visual, JSON.stringify(base));
      const {changes} = this.#db.prepare(`INSERT INTO revisions(id,revision,visual,parent,kind,tone)
        VALUES(?,?,?,?,?,?) ON CONFLICT(id,revision) DO NOTHING`)
        .run(id, revision, visual, parent ?? null, scene.kind, scene.params.tone);
      const saved = this.get(id + '@' + revision);
      if (changes) {
        this.#event(saved, action);
        if (source) this.#event(source, 'adapted-from');
      }
      return {...saved, inserted: !!changes};
    });
  }

  add(id, input) {
    const scene = validateScene(input);
    if (dependencies(scene).length) throw new Error('Use card, generate or import to supply verified asset bytes');
    return this.#save(id, scene, 'add');
  }

  async generate(id,input,resources=new Map(),action='generate') {
    if (!['generate','compose','extend','repair','extract'].includes(action)) throw new Error('Unknown generation action');
    sceneId(id);
    const scene=validateScene(input);
    if (!scene.graph) throw new Error('Expected a graph');
    await saveResources(this.#project,scene,resources);
    return this.#save(id,scene,action);
  }

  // A local, opt-in index. Scene bytes, asset bytes and revision integrity
  // remain owned by the original library. Import never grants a promotion.
  promote(ref,spec) {
    const item=this.get(ref);
    const piece=promotion(item,spec);
    return transaction(this.#db,()=>{
      this.#db.exec(`CREATE TABLE IF NOT EXISTS pieces(
        digest TEXT PRIMARY KEY, id TEXT NOT NULL, revision TEXT NOT NULL,
        kind TEXT NOT NULL, terms TEXT NOT NULL, spec TEXT NOT NULL,
        FOREIGN KEY(id,revision) REFERENCES revisions(id,revision)
      ) STRICT;`);
      const {changes}=this.#db.prepare('INSERT OR IGNORE INTO pieces VALUES(?,?,?,?,?,?)')
        .run(piece.digest,item.id,item.revision,piece.kind,[piece.name,...piece.tags].join(' '),JSON.stringify(spec));
      if (changes) this.#event(item,'promote');
      return {...piece,inserted:!!changes};
    });
  }

  pieces({digest,kind,query='',offset=0}={}) {
    if ((digest!==undefined && (typeof digest!=='string'||!/^[a-f0-9]{64}$/.test(digest))) ||
        (kind!==undefined&&typeof kind!=='string')||typeof query!=='string'||query.length>96||
        !Number.isSafeInteger(offset)||offset<0) throw new Error('Invalid component query');
    if (!this.#db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pieces'").get()) return [];
    const rows=this.#db.prepare(`SELECT p.* FROM pieces p JOIN revisions r USING(id,revision)
      WHERE r.review!='rejected' AND (? IS NULL OR p.kind=?) AND (? IS NULL OR digest=?)
      AND instr(lower(terms),lower(?))>0 ORDER BY r.review='approved' DESC,p.rowid DESC LIMIT 20 OFFSET ?`)
      .all(kind??null,kind??null,digest??null,digest??null,query,offset);
    return rows.map(row=>{
      const item=this.get(row.id+'@'+row.revision);
      const piece=promotion(item,JSON.parse(row.spec));
      if (piece.digest!==row.digest) throw new Error('Component integrity failure');
      return piece;
    });
  }

  async resolvePiece(filter) {
    const [piece,other]=this.pieces(filter);
    if (!piece||other) throw new Error(other?'Ambiguous component, pin digest':'No compatible promoted component');
    const item=this.get(piece.ref);
    const data=selectPiece(item.scene,piece.kind,piece.select);
    const assets=new Map();
    for (const {hash,kind} of dependencies(item.scene)) {
      if (data.assets.includes(hash)) assets.set(hash,await loadAsset(this.#project,hash,kind==='image'?'.png':'.bin'));
    }
    return {piece,data,assets};
  }

  async card(id, path) {
    sceneId(id);
    const bytes = await readBounded(path, pngLimit);
    const {sha256} = inspectPNG(bytes);
    await storeAsset(this.#project, bytes, sha256);
    return this.#save(id, {version: 1, kind: 'image-card', asset: sha256,
      params: {seconds: 2, zoom: 104, tone: 'original'}}, 'card');
  }

  async asset(ref) {
    const {scene} = this.get(ref);
    if (scene.graph) return readResources(this.#project,scene);
    return scene.asset ? loadAsset(this.#project, scene.asset) : undefined;
  }

  adapt(ref, patch) {
    const source = this.get(ref);
    if (source.review==='rejected') throw new Error('Rejected source');
    return this.#save(source.id, adapt(source.scene, patch), 'adapt', source);
  }

  async exportPack(ref, path) {
    const item = this.get(ref);
    const result = await writePack(path, item.id, item.scene, await this.asset(item.ref));
    this.#event(item, 'export');
    return {ref: item.ref, ...result};
  }

  static async importPack(project, path) {
    // Never create a destination or open its DB until the complete pack passes validation.
    return SceneLibrary.#accept(project,await readPack(path));
  }

  static async #accept(project,{manifest,scene,asset}) {
    if (scene.graph) await saveResources(resolve(project),scene,asset);
    else if (asset) await storeAsset(resolve(project), asset, scene.asset);
    const library = new SceneLibrary(project, {create: true});
    try { return library.#save(manifest.sceneId, scene, 'import'); }
    finally { library.close(); }
  }

  async reuse(ref,destination) {
    const item=this.get(ref);
    if (item.review==='rejected') throw new Error('Rejected source');
    let result=item;
    if (destination && resolve(destination)!==this.#project) {
      const pack=await encodePack(item.id,item.scene,await this.asset(item.ref));
      result=await SceneLibrary.#accept(destination,await decodePack(pack));
      if (result.review==='rejected') throw new Error('Rejected destination revision');
    } else {
      if (item.scene.graph) verifyResources(item.scene,await this.asset(item.ref));
      if (item.scene.asset) inspectPNG(await this.asset(item.ref),item.scene.asset);
      this.#event(item,'reuse');
    }
    return result;
  }

  discover(query='',capabilities=[],offset=0) {
    if (!Array.isArray(capabilities)||capabilities.length>32||
        !capabilities.every(s=>typeof s==='string' && /^[a-zA-Z0-9-]{1,40}$/.test(s))||
        !Number.isSafeInteger(offset)||offset<0) throw new Error('Invalid discovery filter');
    const results=[];
    // Derived from immutable visual bodies. Phase 2 databases need no migration.
    for (let page=0;results.length<50;page+=50) {
      const rows=this.search(query,{offset:page});
      for (const row of rows) {
        if (row.review==='rejected') continue;
        const body=this.#db.prepare('SELECT body FROM visuals WHERE hash=?').get(row.visual);
        const scene=validateScene(JSON.parse(body.body));
        if (fingerprint(scene)!==row.visual) throw new Error('Stored scene integrity check failed');
        const info=describeGraph(scene);
        if (!capabilities.every(key=>info.capabilities.includes(key))) continue;
        if (offset>0) {offset--;continue;}
        results.push({...row,...info});
        if (results.length===50) break;
      }
      if (rows.length<50) break;
    }
    return results;
  }

  review(ref, metadata) {
    const item = this.get(ref);
    fields(metadata, ['description', 'tags', 'review'], 'review');
    const {description, tags, review} = {...item, ...metadata};
    if (typeof description !== 'string' || description.length > 240 || /[\u0000-\u001f]/.test(description) ||
        !Array.isArray(tags) || tags.length > 12 ||
        !tags.every(t => typeof t === 'string' && /^[a-z0-9-]{1,32}$/.test(t)) ||
        !['pending','approved','rejected'].includes(review)) throw new Error('Invalid review metadata');
    return transaction(this.#db, () => {
      this.#db.prepare('UPDATE revisions SET description=?,tags=?,review=? WHERE id=? AND revision=?')
        .run(description, [...new Set(tags)].join(' '), review, item.id, item.revision);
      this.#event(item, 'review');
      return this.get(item.ref);
    });
  }

  search(query = '', {tone = null, review = null, offset = 0} = {}) {
    if (typeof query !== 'string' || query.length > 128 || !Number.isSafeInteger(offset) || offset < 0) {
      throw new Error('Invalid search query or offset');
    }
    const rows = this.#db.prepare(`SELECT * FROM revisions
      WHERE instr(lower(id || ' ' || kind || ' ' || tone || ' ' || tags || ' ' || description),lower(?)) > 0
      AND (? IS NULL OR tone=?) AND (? IS NULL OR review=?)
      ORDER BY CASE review WHEN 'approved' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, rowid DESC
      LIMIT 50 OFFSET ?`).all(query, tone, tone, review, review, offset);
    return rows.map(summary);
  }

  // Metadata only. Opening or reusing a revision still goes through get() and its full checks.
  revisionSummary(ref) {
    const [id,revision,...rest]=ref.split('@');
    sceneId(id);
    if(rest.length||!/^[0-9a-f]{64}$/.test(revision))throw Error('Use an exact revision.');
    const row=this.#db.prepare('SELECT * FROM revisions WHERE id=? AND revision=?').get(id,revision);
    if(!row)throw Error('Scene revision not found');
    return summary(row);
  }

  history(ref) {
    const item = this.get(ref);
    return this.#db.prepare(`SELECT action,time FROM events
      WHERE id=? AND revision=? ORDER BY rowid DESC LIMIT 100`).all(item.id, item.revision)
      .map(row => ({...row}));
  }

  stats() {
    const counts = this.#db.prepare(`SELECT count(DISTINCT id) AS scenes, count(*) AS revisions,
      (SELECT count(*) FROM visuals) AS visuals, (SELECT count(*) FROM events) AS events FROM revisions`).get();
    return {...counts};
  }

  async render(ref, output, mode = 'render', {frame}={}) {
    const item = this.get(ref);
    if (mode === 'interactive') {
      const {exportInteractive} = await import('../../tools/interactive.mjs');
      await exportInteractive(item.scene, output,await this.asset(item.ref));
    } else {
      const {renderScene} = await import('../../tools/scene-render.mjs');
      await renderScene(item.scene, output, mode, {asset: await this.asset(item.ref),frame});
    }
    this.#event(item, mode);
    return {ref: item.ref, artifact: output};
  }
}
