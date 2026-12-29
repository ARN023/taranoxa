import test from 'node:test';
import assert from 'node:assert/strict';
import {blockAra,planAra} from '../workbench/ara-director.mjs';
import {blinks,lid} from '../src/realm/life.js';

const actors=[{name:'Dimas',ara:'dimas'},{name:'Surya',ara:'surya'}];
const line=(text,speaker='Dimas')=>({text,speaker,actors,scenery:{kind:'makam'}});
function stage({araPlan,actors,speaker,text},{inset=15,frames=90,camera,ratio='9:16'}={}){
  const cast=actors.map(({ara},i)=>({who:ara,at:[0,0,0],seed:i}));
  const layer={cast,place:{kind:'makam'},camera:camera??[]};
  const index=actors.findIndex(a=>a.name===speaker), parts=text.split(/\s+/);
  const said=parts.map((_,i)=>i*12);
  if(index!==-1)layer.words=parts.map((word,i)=>{
    const start=(inset+said[i])/30;
    return [index,start,start+.32,word];
  });
  blockAra(layer,actors,araPlan,{index:0,inset,frames,said,ratio,shot:camera?'eyes':araPlan.shot});
  return layer;
}

test('A punchline defers the wide shot. Its listener reacts to the emotion',()=>{
  const shots=planAra([line('Di jalan.',null),line('Masih di sini.'),line('Baik.'),
    line('Sebentar.'),line('Tolong!'),line('Lah, tadi kan berdua!'),line('Ya.'),line('Nunggu terang.')]);
  // The first two-shot was five cuts ago. Another one is due on the next quiet line.
  assert.deepEqual(shots.slice(4).map(s=>s.araPlan.frame),['reaction','reaction','pair','reaction']);
  const {camera,cast:[actor,listener]}=stage(shots[5]);
  assert.equal(camera[0].of,0);
  assert.ok(Math.hypot(...camera[0].eye)<1.4);
  assert.equal(actor.beats[0][1],'lunge');
  assert.equal(listener.mood.at(-1)[1],'shocked');
  assert.equal(listener.beats[0][1],'recoil');
  assert.ok(listener.beats[0][3]>=.6 && listener.beats[0][3]<=.7);
  assert.equal(stage(shots[4]).cast[1].mood.at(-1)[1],'worried');
});

test('Two-shots cycle through four distinct angles on foot and on scooters',()=>{
  for(const intro of ['Mereka berdiri.','Dimas naik motor bersama Surya.']){
    const rows=Array.from({length:6},(_,i)=>line(i?'Mereka menunggu.':intro,null));
    const shots=planAra(rows).filter(s=>s.araPlan.frame==='pair');
    for(const ratio of ['9:16','16:9']){
      const positions=shots.map(s=>{
        const {cast,camera:[{eye}]}=stage(s,{ratio});
        for(const {at,look} of cast){
          const view=Math.atan2(eye[0]-at[0],eye[2]-at[1]);
          assert.ok(Math.abs(at[2]+look[0][1]-view)<.85);
        }
        return eye.join(',');
      });
      assert.equal(new Set(positions.slice(0,4)).size,4);
      assert.equal(positions[4],positions[0]);
      for(let i=1;i<positions.length;i++)assert.notEqual(positions[i],positions[i-1]);
    }
  }
});

test('A vendor glances between riders, then the tired speaker looks up at her',()=>{
  const trio=[...actors,{name:'Naya',ara:'naya'}];
  const shots=planAra([
    line('Dimas naik motor bersama Surya.',null),line('Tiga jam kemudian.',null),
    {...line('Seorang pedagang melihat mereka.',null),actors:trio},
    {...line('Bang, dari tadi di sini?', 'Naya'),actors:trio},
    line('Menunggu pagi.'),
  ]);
  const {cast:[vendor],camera:[{eye}]}=stage(shots[3]);
  assert.ok(vendor.look.length>1);
  const view=Math.atan2(eye[0],eye[2]);
  assert.ok(vendor.look.every(([,yaw])=>Math.abs(vendor.at[2]+yaw-view)<.6));
  const {cast:[rider]}=stage(shots[4]);
  assert.equal(rider.mood.at(-1)[1],'tired');
  assert.ok(rider.look.at(-1)[2]<rider.look[0][2]);
  assert.ok(rider.look.at(-1)[0]<rider.stress);
});

test('Reading on a stopped scooter uses the free hand or shoulders, keeping the speaker in view',()=>{
  for(const hand of ['kiri','kanan']){
    const [,read]=planAra([line('Dimas naik motor bersama Surya.',null),
      line('Kenapa baca HP tangan '+hand+'?'),line('Ada tulisan.')]);
    const {cast:[rider],camera}=stage(read);
    assert.equal(rider.ride.signal.hand,hand==='kiri'?'right':'left');
    assert.notEqual(rider.ride.signal.hand,rider.grips[0].hand);
    assert.equal(Math.max(...rider.look.map(mark=>mark[2])),.3);
    assert.ok(camera[0].eye[1]<0);
    assert.ok(camera.every(c=>c.of===0 && !c.hand));
    const [,close]=planAra([line('Dimas naik motor bersama Surya.',null),
      {...line('Kenapa saya baca HP tangan '+hand+'?'),emphasis:1},line('Ada tulisan.')]);
    const {cast:[speaking]}=stage(close);
    assert.equal(close.araPlan.emphasis,1);
    assert.equal(speaking.stress,1.06); // 0.5 s handle + 0.4 s onset + half the word.
    assert.equal(speaking.ride.signal,undefined);
    assert.ok(speaking.beats.some(([,id])=>id==='perk'));
  }
});

test('Neither the visible entry nor an internal manual cut catches closing or reopening lids',()=>{
  const [shot]=planAra([line('Mereka diam.',null)]);
  const original=blinks({seed:0,seconds:16});
  const inset=Math.round(original[0]*30), cut=original[1]-.12;
  const {cast}=stage(shot,{frames:480,inset,camera:[{t:0},{t:cut}]});
  assert.ok(lid(original,inset/30)>0);
  assert.ok(lid(original,cut+.12)>0);
  for(const actor of cast){
    assert.ok(actor.blink.length>0);
    for(const from of [inset/30,cut])for(let i=0;i<=9;i++){
      assert.equal(lid(actor.blink,from+i/30,actor.mood),0);
    }
  }
});
