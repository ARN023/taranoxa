// Run explicitly on hosts with a local Chromium and WebGL 2. Pixel comparisons
// use the same browser session, never a driver-specific reference screenshot.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {build} from 'esbuild';
import {withCanvas} from '../tools/canvas-render.mjs';
import {validateGraph} from '../src/graph/schema.js';
import {sampleGraph} from '../src/graph/sample.js';

const camera = {type:'orthographic', span:6, z:9};
const lights = [
  {type:'ambient', intensity:0.7},
  {type:'directional', x:4, y:3, z:4, intensity:3},
  {type:'point', x:-2, y:-1, z:2, intensity:8, color:'#21bbff'},
];
const asset = '0'.repeat(64);

test('Three.js projects graph primitives into transparent Canvas layers', {timeout:90000}, async t => {
  const bundle = await build({
    stdin:{contents:"export * from './src/graph/three.js'; export * as THREE from 'three';",resolveDir:process.cwd()},
    bundle:true,write:false,format:'iife',globalName:'Backend',minify:true,target:'es2022',
  });
  await withCanvas(bundle.outputFiles[0].text,async page => {
    const errors = [];
    page.on('pageerror',e => errors.push(e.message));
    page.on('console',m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.evaluate(hash => {
      const {THREE} = window.Backend;
      const canvas = document.querySelector('canvas');
      canvas.width = 320;
      canvas.height = 180;
      canvas.getContext('2d',{willReadFrequently:true});
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial({color:0x00ff00,toneMapped:false}));
      window.models = new Map([[hash,mesh]]);
      window.released = 0;
      mesh.geometry.addEventListener('dispose',() => window.released++);
    },asset);

    async function sample(nodes, view = camera, frame = 0, art) {
      const scene = validateGraph({version:1,kind:'graph',params:{seconds:1},
        graph:{version:1,seed:1,background:'#000000',...(art?{direction:art}:{}),layers:[{space:'3d',camera:view,nodes}]}});
      const [world] = sampleGraph(scene,frame);
      const {png,...result} = await page.evaluate(world => {
        const canvas = document.querySelector('canvas');
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0,0,canvas.width,canvas.height);
        window.Backend.drawWorld(canvas,world,window.models);
        const data = ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let visible = 0, soft = 0;
        for (let i = 3; i < data.length; i += 4) {
          if (data[i]) visible++;
          if (data[i] && data[i] < 255) soft++;
        }
        const center = [...ctx.getImageData(160,90,1,1).data];
        return {visible,soft,corner:data[3],center,png:canvas.toDataURL()};
      },world);
      return {...result,hash:createHash('sha256').update(png).digest('hex')};
    }

    await t.test('depth occlusion, parent transforms, opacity and both camera projections', async () => {
      const front = {type:'group', x:-2, children:[{type:'sphere',x:2,z:2,unlit:true,color:'#ff0000'}]};
      const back = {type:'box',w:4,h:4,unlit:true,color:'#0000ff'};
      const ref = await sample([front,back]);
      assert.deepEqual(ref.center,[255,0,0,255]);
      assert.equal(ref.hash,(await sample([back,front])).hash);
      assert.deepEqual((await sample([{...front,x:1},back])).center,[0,0,255,255]);
      const fade = await sample([{...front,opacity:0.5}]);
      assert.ok(Math.abs(fade.center[3]-128)<=1);
      const moving = {type:'perspective',x:['*',6,'u'],z:9};
      const first = await sample([front,back],moving);
      assert.notEqual(first.hash,ref.hash);
      assert.notEqual(first.hash,(await sample([front,back],moving,29)).hash);
      assert.deepEqual(await sample([front,back]),ref);
    });

    await t.test('all procedural mesh types, dynamic surface buffers and lines', async () => {
      const grid = {rows:9,columns:9,point:[['-', ['*',4,'a'],2],['-', ['*',4,'b'],2],['*','u',['sin',['*',7,'a']]]]};
      const surface = {type:'surface',grid};
      const initial = await sample([...lights,surface]);
      assert.notEqual(initial.hash,(await sample([...lights,surface],camera,29)).hash);
      const shapes = ['box','sphere','cylinder','cone','icosahedron','torus'].map(type=>({type,rx:0.6,ry:0.3}));
      shapes.push({type:'line3',points:[[-2,1,0],[0,-1,1],[2,1,0]]});
      const hashes = new Set();
      for (const shape of shapes) {
        const result = await sample([...lights,shape]);
        assert.ok(result.visible>50,shape.type);
        hashes.add(result.hash);
      }
      assert.equal(hashes.size,shapes.length);
      assert.deepEqual(await sample([...lights,surface]),initial);
      assert.equal((await sample(lights)).visible,0);
    });

    await t.test('model fades preserve shared source materials and idle GPU resources are released', async () => {
      const model = {type:'model',asset};
      const ref = await sample([model]);
      assert.deepEqual(ref.center,[0,255,0,255]);
      assert.notEqual(ref.hash,(await sample([{...model,opacity:0.25}])).hash);
      assert.deepEqual(await sample([model]),ref);
      await sample(lights);
      await sample(lights);
      assert.equal(await page.evaluate(() => window.released),1);
      assert.deepEqual(await sample([model]),ref);
    });
    await t.test('lens effects are opt-in, repeatable and keep the background transparent', async () => {
      const view = {type:'perspective',z:6,fov:45};
      // Light grey, not white: clipped white would hide the grain.
      const ball = {type:'sphere',radius:.8,unlit:true,color:'#cccccc'};
      const nodes = [ball,{...ball,x:3,z:-6}];
      const lensed = (lens, at = view, frame = 0) => sample(nodes,at,frame,{haze:0,...(lens?{lens}:{})});
      const plain = await lensed();
      const focus = await lensed({focus:1});
      assert.ok(focus.soft > plain.soft + 20, 'far sphere should blur: ' + focus.soft + ' vs ' + plain.soft);
      assert.deepEqual(focus.center,plain.center);
      assert.equal(focus.corner,0);
      const bloom = await lensed({bloom:1});
      assert.ok(bloom.visible > plain.visible);
      assert.equal(bloom.corner,0);
      assert.ok((await lensed({vignette:1})).corner > 0);
      assert.notEqual((await lensed({saturation:0,warmth:1})).hash,plain.hash);
      const film = await lensed('film');
      assert.notEqual((await lensed('film',view,15)).hash,film.hash);
      assert.deepEqual(await lensed('film'),film);
      assert.ok((await lensed('film',camera)).visible > 0);
      assert.deepEqual(await lensed(),plain);
      // A second image in the same session must not show the first one again.
      for (const lens of ['clean','soft',{vignette:0},'film']) {
        const look = list => sample(list,view,0,{haze:0,lens});
        const before = await look([ball]), moved = await look([{...ball,x:2.4}]);
        assert.equal(before.center[3],255,JSON.stringify(lens));
        assert.equal(moved.center[3] < 200,true,'stale frame '+JSON.stringify(lens));
        assert.deepEqual(await look([ball]),before);
      }
      await page.evaluate(() => window.Backend.disposeWorld());
      assert.deepEqual(await lensed('film'),film);
    });
    await page.evaluate(() => window.Backend.disposeWorld());
    assert.deepEqual(errors,[]);
  });
});
