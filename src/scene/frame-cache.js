import {DatabaseSync} from 'node:sqlite';
import {lstatSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {sha256} from './assets.js';

// A separate, disposable per-project index. Each PNG is a single atomic commit.
export class FrameCache {
  #db;
  #read;
  #write;
  repairs = 0;
  skipped = 0;
  constructor(project,maxMiB=512) {
    if (!Number.isInteger(maxMiB)||maxMiB<16||maxMiB>2048) throw new Error('Cache budget must be 16..2048 MiB');
    const dir = join(project, '.render-cache');
    mkdirSync(dir, {recursive: true});
    const path = join(dir, 'frames-v1.sqlite');
    const file = lstatSync(path, {throwIfNoEntry: false});
    if (!lstatSync(dir).isDirectory() || (file && !file.isFile())) throw new Error('Invalid cache path');
    this.#db = new DatabaseSync(path, {timeout: 3000});
    try {
      this.#db.exec('PRAGMA trusted_schema=OFF');
      const {page_size}=this.#db.prepare('PRAGMA page_size').get();
      // Only a trusted host may raise the disk budget. Existing databases are
      // never truncated if a later job requests a smaller limit.
      this.#db.exec('PRAGMA max_page_count='+Math.floor(maxMiB*1048576/page_size));
      this.#db.exec('CREATE TABLE IF NOT EXISTS frames (id TEXT PRIMARY KEY, checksum TEXT, png BLOB) STRICT');
      this.#read = this.#db.prepare('SELECT checksum,png FROM frames WHERE id=? AND length(png)<=4194304');
      this.#write = this.#db.prepare('INSERT OR REPLACE INTO frames VALUES (?,?,?)');
    } catch (error) {
      this.close();
      throw error;
    }
  }
  get(id) {
    const row = this.#read.get(id);
    if (!row) return;
    if (sha256(row.png) === row.checksum) return Buffer.from(row.png);
    this.repairs++;
  }
  put(id, png) {
    try { this.#write.run(id, sha256(png), png); }
    catch (error) {
      if (error.errcode !== 13) throw error; // SQLITE_FULL
      this.skipped++;
    }
  }
  close() { this.#db.close(); }
}
