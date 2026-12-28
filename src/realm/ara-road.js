// A two-lane road, running along X. Coordinates in metres. Use instances
// for the repeated masonry, grass, ironwork and the receding lights.
import * as T from 'three';
import {tree} from './places.js';
export function cemetery(K,{r,paint,concrete,timber,stuff,board,tube,group,lamps,night}) {
  const {mesh,many,box,G}=K;
  const dark=paint('#243334'), steel=paint('#526569'), chalk=paint('#dad2b8');
  const stone=concrete('#afa998'), moss=concrete('#686c5c');
  const glow=lamps(...(night?[2.93,1.86,.8]:[.87,.76,.54]));
  const sign=(text,w,h,x,y,z,back,ink,rim,parent=G)=>{
    const m=board(text,w,h,{ink,back,rim,glow:night?.36:.09});
    m.userData.localSign=true;
    return mesh(new T.PlaneGeometry(w,h),m,x,y,z,parent);
  };
  box(85,.09,8,stuff.asphalt(false),0,-.045,0);
  for(const s of [-1,1]) {
    box(82,.1,28,stuff.soil(),0,-.045,s*18);
    box(80,.003,.075,chalk,0,.002,s*3.52);
    box(80,.16,.24,moss,0,.08,s*3.98);
  }
  const repeat=(mat,transforms)=>many(new T.BoxGeometry(1,1,1),mat,transforms.map(([p,r,s])=>[p,r.length?r:[0,0,0],s]));
  repeat(chalk,Array.from({length:26},(_,i)=>[[3*i-38,.003,1.52],[],[1.35,.005,.064]]));
  // Distant tree line, interrupted by gaps in the canopy.
  const leaves=[],branches=[];
  for(let i=0;i<184;i++){
    const x=(r()-.5)*81,z=-15-r()*10, h=1+r()*4;
    leaves.push([[x,h*.6,z],[0,r(),0],[1.1+r()*1.4,.72+r()*.85,1.8]]);
    branches.push([[x,h*.3,z],[0,0,0],[.24,h*.6,.24]]);
  }
  many(new T.DodecahedronGeometry(1,1),paint('#153634'),leaves);
  repeat(timber('#322d25'),branches);
  const posts=[],rails=[],bases=[],stones=[],edges=[],tops=[],bars=[], tufts=[],flames=[];
  for(let i=-32;i<=32;i++){
    const x=i*1.2;
    for(let j=0;j<4;j++) {
      if(i===0 || (Math.abs(i)===1&&j<1)) continue;
      const z=-6.6-j*2.4+r()*.16;
      bases.push([[x,.11,z],[],[.89,.19,1.91]]);
      for(const s of [-1,1]) edges.push([[x+s*.408,.246,z],[],[.076,.15,1.9]],[[x,.246,z+s*.91],[],[.89,.15,.08]]);
      const h=.33+r()*.29;
      stones.push([[x,.28+h*.5,z+.72],[0,r()*.21,0],[.34,h,.14]]);
      tops.push([[x,.27+h,z+.72],[Math.PI/2,0,0],[.17,.14,.17]]);
      bars.push([[x,.22+h,z+.796],[],[.23,.17,.013]]);
    }
    if(Math.abs(i)<=1) continue;
    if(i%2===0){
      posts.push([[x,.62,-4.61],[],[.32,1.23,.32]],[[x,1.245,-4.61],[],[.43,.07,.43]]);
      if(i%4===0)flames.push([[x,1.39,-4.61]]);
    }
    const dir=Math.sign(i);
    bases.push([[x-.6*dir,.16,-4.62],[],[1.2,.32,.16]]);
    for(const y of [.4,.94])rails.push([[x-.6*dir,y,-4.61],[],[1.22,.045,.047]]);
    for(let n=0;n<7;n++)rails.push([[x-dir*(n+.5)*1.2/7,.69,-4.6],[],[.022,.77,.022]]);
  }
  box(1.38,.073,12,stuff.paver(false,false),0,-.006,-10);
  const bushes=[];
  for(let i=0;i<450;i++){
    const x=(r()-.5)*65;
    if(Math.abs(x)<1.95) continue;
    bushes.push([[x,.13,-5.24-r()*.36],[0,r()*5,0],[r()*.4+.14,.19+r()*.36,.29]]);
  }
  many(new T.DodecahedronGeometry(1),paint('#3b6832'),bushes);
  repeat(moss,bases); repeat(stone,posts); repeat(chalk,stones); repeat(stone,edges);
  repeat(dark,bars);repeat(steel,rails);
  many(new T.CylinderGeometry(1,1,1,14),chalk,tops);
  many(new T.SphereGeometry(.102,10,8),glow,flames);
  for(let n=0;n<1800;n++)tufts.push([[(r()-.5)*44,.06,-4.2-r()*.25],[r()-.5,r()*4,r()-.5],[.03,.08+r()*.25,.03]]);
  many(new T.ConeGeometry(1,1,4),paint('#698054'),tufts);
  // Framed gate above the road and a continuous silhouette of trees.
  for(const s of [-1,1]){
    box(.38,3.05,.4,moss,s*2.14,1.53,-4.61);
    for(const y of [.28,2.55,3.06])box(.54,.17,.57,stone,s*2.14,y,-4.61);
    mesh(new T.SphereGeometry(.155,14,10),glow,s*2.14,3.29,-4.61);
    for(let i=0;i<8;i++)tree(K,s*(3.38+i*3.48),-6.45-r()*3,1.25+r(),4.2+r()*3);
  }
  box(4.12,.71,.22,dark,0,2.72,-4.63);
  sign('TPU  •  SUKADAMAI',4.05,.66,0,2.72,-4.51,'#114638','#fff0bd','#dfc487');
  for(let i=-6;i<=6;i++) {
    const x=i*5.8+3.45;
    mesh(new T.CylinderGeometry(.044,.073,4.6,12),steel,x,2.3,-3.99);
    tube([[x,4,-3.99],[x,4.6,-3.99],[x,4.88,-3.45],[x,4.88,-2.72]],.04,steel);
    box(.31,.15,.66,dark,x,4.82,-2.67);
    box(.29,.07,.59,glow,x,4.735,-2.67);
    for(const y of [4.1,4.28])tube([[x,y,-3.99],[x+2.9,y-.32,-4.05],[x+5.8,y,-3.99]],.011,dark);
    const bulb=mesh(new T.SphereGeometry(.098,12,8),glow,x,4.69,-2.68);
    bulb.castShadow=false;
  }
  // A breakfast stall at the far end. The vendor stands behind the counter.
  const cart=group(8,0,-2.42);
  const cream=paint('#f7d997'), red=paint('#be3920'), pot=paint('#afbdc2',.24);
  box(2.46,.81,.71,timber('#9b4324'),0,.41,.58,cart);
  box(2.59,.075,.81,cream,0,.837,.58,cart);
  sign('NASI UDUK',2.36,.62,0,.45,.94,'#fab637','#801e16','#991e10',cart);
  for(const x of [-1.183,1.183]){
    box(.062,2.17,.068,red,x,1.08,.89,cart);
    box(.062,2.35,.068,red,x,1.17,-.57,cart);
  }
  for(let i=0;i<13;i++) {
    const mat=i%2?cream:red;
    box(.21,.044,1.93,mat,(i-6)*.21,2.22,.15,cart,[.139,0,0]);
    box(.21,.18,.024,mat,(i-6)*.21,2.01,1.099,cart);
  }
  box(1.82,.047,.05,glow,0,2.082,.39,cart);
  box(2.31,.39,.049,timber('#633421'),0,1.88,-.52,cart);
  sign('WARUNG  •  BU NAYA',2.23,.32,0,1.89,-.49,'#623117','#ffe695','#f1a841',cart);
  for(let i=0;i<6;i++) {
    const x=(i-2.5)*.387, h=i===0?.34:.12;
    mesh(new T.CylinderGeometry(.17,.14,h,32),pot,x,.877+h/2,.52,cart);
    if(!i){
      mesh(new T.CylinderGeometry(.08,.18,.07,24),pot,x,1.25,.52,cart);
      box(.07,.043,.04,dark,x,1.31,.52,cart);
    }else{
      const food=paint(['','#ffdfa1','#be5e10','#a62710','#784619','#69801c'][i]);
      for(let n=0;n<23;n++){
        const a=n*2.4,rad=.133*Math.sqrt(n/23);
        mesh(new T.SphereGeometry(.04,8,6),food,x+rad*Math.cos(a),1.056-.4*rad,.52+rad*Math.sin(a),cart);
      }
    }
  }
  const stallLight=new T.PointLight('#ffdfb1',2.13,3.2);
  stallLight.position.set(0,1.86,.94);
  cart.add(stallLight);
  for(const i of [-1,1]){
    const l=new T.PointLight('#ffbb73',night?12:2,6);
    l.position.set(i*3.42,3.69,-2.89);G.add(l);
  }
}
