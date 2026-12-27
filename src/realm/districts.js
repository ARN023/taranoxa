// City locations share only the stage clearance and the construction kit.
// Group small repeated objects by material to keep the number of submissions low.
import * as T from 'three';

export function districts({K, slab, stuff, wet, paint, concrete, board, word, L, light, tube, r, accent, tree, lamp}) {
  const {box, mesh, G, many} = K;
  const ink = '#27313c', ivory = '#eee3c7', brass = '#cc953c', green = '#215055';
  const lists = [[], [], [], []];
  const part = (x,y,z,w,h,d,c,angle = 0,kind = 0) => lists[kind].push([[x,y,z],[0,0,angle],[w,h,d],c]);
  const bulb = (x,y,z,size=.065,c='#ffc788') => part(x,y,z,size,size,size,c,0,2);
  const beam = (x,y,z,w,h,d,c) => part(x,y,z,w,h,d,c,0,1);
  const flush = () => {
    lists.forEach((list,i) => {
      if (!list.length) return;
      const geometry = i >= 2 ? new T.SphereGeometry(1,8,6) : new T.BoxGeometry();
      const mat = i === 1 || i === 2 ? new T.MeshBasicMaterial({color:new T.Color(1+L*2,1+L*2,1+L*2)}) :
        new T.MeshStandardMaterial({roughness:.74});
      mat.userData.localBatch = true;
      const o = many(geometry,mat,list);
      o.castShadow = o.receiveShadow = i === 0 || i === 3;
      list.forEach((a,j)=>o.setColorAt(j,new T.Color(a[3])));
    });
  };
  function sign(x,y,z,w,h,title,back=green,turn=0) {
    const mat = board(title,w,h,{ink:ivory,back,glow:.28+.33*L});
    mat.userData.localSign = true;
    const o = mesh(new T.PlaneGeometry(w,h),mat,x,y,z,G,[0,turn,0]);
    o.castShadow = false;
  }
  function skyline(at = -29) {
    for (let j=-6;j<=6;j++) {
      const height = 3+Math.floor(13*r()), x = j*4.15, z = at-r()*5;
      part(x,height/2,z,4,height,4.4,['#525767','#838383','#68717a','#99968c'][Math.floor(r()*4)]);
      part(x,height+.41,z,1.9,.82,2.5,ink);
      for (let y=1.3;y<height;y+=1.55) for (let i=-1;i<=1;i++) {
        const lit = r() < .33;
        part(x+i*1.16,y,z+2.23,.88,.69,.065,lit?'#ffd696':'#344657',0,lit?1:0);
      }
    }
  }
  function fence(x,from,to) {
    for (let z=from;z>to;z-=1.6) {
      part(x,.57,z,.10,1.14,.1,ink);
      bulb(x,1.15,z,.066);
      for(let i=1;i<8;i++) part(x,.46,z-i*.2,.025,.82,.027,green);
    }
    for (const y of [.12,.91,1.04]) part(x,y,(from+to)/2,.07,.074,from-to,ink);
  }
  function strings(z,h) {
    const dots = Array.from({length:19},(_,j)=>[(j-9)*.40,h+.55*((j-9)/9)**2,z+.12*(j-9)]);
    tube(dots,.012,paint(ink));
    for(const [x,y,at] of dots) bulb(x,y-.072,at,.071);
  }
  function bazaar() {
    slab(18,38,stuff.paver(wet,true),0,-10);
    skyline();
    const tents = ['#b3472c','#206264','#e5a52d','#365574','#b34859','#647b42'];
    const names = ['BUAH SEGAR','ES JERUK','ASINAN','RUJAK','JUS BUAH','KEBUN KITA'];
    const start = Math.floor(r()*6);
    for (const side of [-1,1]) {
      for(let j=0;j<7;j++) {
        const x = 3.89*side, z=1-j*3.75, k=(j+side+start+6)%6;
        // Leave the rear half of the booth open for the seller.
        part(x-side*.66,.44,z,1.02,.88,3.48,tents[k]);
        part(x-side*.66,.91,z,1.14,.085,3.66,ivory);
        for (let l=0;l<5;l++) part(x-side*1.174,.18+.133*l,z,.018,.014,3.47,'#895637');
        part(x+side*1.32,1.4,z,.16,2.8,3.63,'#55372a');
        for (const d of [-1,1]) {
          part(x+1.15*d,1.19,z+1.68,.06,2.38,.06,ink);
          part(x+.71*d,2.67,z,1.62,.115,3.7,tents[k],-.49*d);
        }
        for (let i=0;i<10;i++) part(x-side*1.39,2.23,z+1.665-i*.37,.09,.225,.37,i%2?ivory:tents[k]);
        beam(x-side*.68,2.22,z,.085,.075,2.9,'#ffcf79');
        for(let i=0;i<4;i++) {
          const z0 = z+1.21-i*.81;
          part(x-side*.62,1.024,z0,.72,.15,.745,'#9b643f');
          for(let f=0;f<11;f++) part(x-side*(.41+r()*.45),1.128+r()*.10,z0+r()*.55-.28,.089,.086,.089,
            ['#be4621','#dba72a','#7d953c','#df7236'][(i+j)%4],0,3);
        }
        if (j>0 && j<5) {
          sign(x-side*1.45,1.994,z,2.32,.39,word([names[k]]),tents[k],-side*1.21);
          light(x-side*1.68,1.9,z,1.14,'#ffb767',4.6);
        }
      }
    }
    for(let j=0;j<6;j++) strings(-2-j*3.78,3.69+r()*.33);
    part(0,3.46,-10.2,5.8,.86,.19,'#973b30');
    sign(0,3.46,-10.09,5.62,.71,word(['PASAR MALAM','PASAR SENJA']),'#973b30');
  }
  function quay() {
    slab(6.2,39,stuff.paver(wet,false),0,-10);
    slab(100,65,paint('#226071',.17),0,-29,-.86);
    skyline(-44);
    for(const side of [-1,1]) {
      fence(side*2.86,7,-29);
      for(let i=0;i<5;i++) lamp(side*2.69,2-6.55*i,3.3,'#ffcb8b');
      for(let i=0;i<88;i++) part(side*(4+20*r()),-.849,-44*r(),.45+r()*1.9,.021,.06,r()<.6?'#49818a':'#b79770');
      const x = side*6;
      part(x,2.18,-17,1.1,6.2,1.45,'#a19787');
      part(x,4.7,-17,1.25,.45,1.62,ivory);
      const wire = [];
      for(let i=0;i<=18;i++) {
        const y = 3.09+1.91*((9-i)/9)**2;
        wire.push([side*i*.667,y,-16.4]);
        part(side*i*.667,1.22+y/2,-16.4,.042,y-2.44,.05,ivory);
        bulb(side*i*.667,y,-16.4);
      }
      tube(wire,.072,paint('#af513d'));
    }
    part(0,2.13,-17,38,.59,1.82,'#bd5940');
    beam(0,2.37,-16.05,37,.065,.052,'#ffb15e');
  }
  function halte() {
    slab(6.4,40,stuff.paver(wet,false),0,-10);
    slab(14,40,stuff.asphalt(wet),-10,-10,-.135);
    skyline();
    part(-2.42,.008,-10,.36,.012,39,brass);
    for (let i=0;i<15;i++) part(-7.1,-.125,7-i*2.51,.12,.012,1.23,ivory);
    for(let j=0;j<4;j++) {
      const z = -1-6.28*j;
      part(3.19,1.52,z,.11,3.04,6.1,green);
      part(1.98,3.06,z,3.32,.15,6.22,ink);
      beam(1.71,2.945,z,.16,.046,5.31,'#fff1ca');
      part(2.56,.46,z,.7,.15,4.68,brass);
      for(const d of [-1,1]) part(2.76,1.47,z+d*2.9,.19,2.95,.16,ink);
      sign(2.35,2.46,z+2.91,1.48,.62,'H0'+(j+1),green);
    }
    const bus = '#176978';
    part(-4.91,1.73,-9,2.92,2.79,10.55,bus);
    part(-4.91,2.12,-3.68,2.71,1.58,.13,ink);
    part(-4.91,.8,-3.69,2.91,.32,.17,ivory);
    part(-4.91,2.054,-3.607,.037,1.45,.025,'#141820');
    part(-4.91,.486,-3.69,2.84,.13,.15,ink);
    part(-4.91,.69,-3.573,.48,.17,.07,brass);
    for (let j=0;j<4;j++) part(-4.91,.931+j*.062,-3.566,1.26,.033,.053,ink);
    for (const z of [-5.55,-12.74]) {
      part(-3.397,.41,z,.035,.65,.65,'#626672',0,3);
      part(-3.378,.41,z,.036,.37,.37,'#35393c',0,3);
      for (let j=0;j<7;j++) part(-3.36,.41+.24*Math.sin(2*Math.PI*j/7),z+.24*Math.cos(2*Math.PI*j/7),
        .025,.035,.035,ivory,0,3);
    }
    for (const z of [-4.32,-10.58]) {
      part(-3.342,1.56,z,.06,2.41,1.23,'#181e25');
      for (const d of [-1,1]) {
        part(-3.3,1.68,z+.303*d,.03,2.02,.516,'#3a4c55');
        part(-3.277,1.31,z+.303*d,.02,.09,.516,brass);
      }
    }
    for(const d of [-1,1]) {
      beam(-4.91+d*1.04,.8,-3.56,.55,.17,.04,'#ffde9c');
      part(-4.91+d*1.57,2.12,-3.5,.23,.44,.24,ink);
      part(-4.91+d*1.39,2.34,-3.55,.404,.077,.11,ink);
      part(-4.91+d*1.286,1.11,-3.69,.16,.18,.123,brass);
      part(-4.91+d*.56,1.54,-3.59,.92,.03,.041,'#101922',.13);
    }
    sign(-4.91,2.94,-3.59,2.62,.39,word(['07   KOTA','B2   SELATAN']),ink);
    for(let i=0;i<8;i++) part(-3.41,2.16,-4.45-i*1.23,.085,1.48,1.12,ink);
    for (const z of [-5.55,-12.74]) mesh(new T.CylinderGeometry(.54,.54,2.99,20),paint('#181a20'),-4.91,.4,z,G,[0,0,Math.PI/2]);
    for (let i=0;i<5;i++) tree(K,-11,-5*i,.9,5);
    part(0,2.79,-6,2.95,.6,.14,green);
    sign(0,2.79,-5.92,2.86,.49,'←  JALUR  2',green);
    part(1.96,3.04,-6,4,.07,.07,ink);
  }
  function court() {
    slab(21,40,concrete('#347474'),0,-9);
    skyline(-24);
    for(const d of [-1,1]) {
      part(d*5.8,.002,-4,.093,.004,18,ivory);
      part(0,.002,-4+d*9,11.62,.004,.086,ivory);
      part(d*2.02,.009,-10,.084,.01,5.91,ivory);
      for(let i=0;i<6;i++) {
        part(d*(6.5+.52*i),.17+i*.32,-5,.49,.31,17.82,i%2?ink:brass);
      }
      for(let j=0;j<5;j++) tree(K, d*(6+r()), -15.5-j*2,.89,5);
    }
    part(0,.003,-10,4.05,.005,5.94,'#b65c37');
    for(const [z,rad] of [[-7,1.91],[-4,1.45]]) {
      mesh(new T.RingGeometry(rad-.06,rad,60),paint(ivory),0,.018,z,G,[-Math.PI/2,0,0]);
    }
    part(0,.015,-4,11.6,.006,.072,ivory);
    part(0,2.03,-13,.19,4.06,.19,ink);
    part(0,3.54,-12.49,.19,.2,1.07,ink);
    part(0,3.49,-11.9,2.03,1.37,.105,ivory);
    part(0,3.34,-11.83,.78,.52,.05,'#c34a2b');
    part(0,3.34,-11.79,.67,.42,.05,ivory);
    mesh(new T.TorusGeometry(.26,.026,10,36),paint('#de3a1d'),0,3.05,-11.55,G,[Math.PI/2,0,0]);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      tube([0,.5,1].map(t=>[(.26-.10*t)*Math.sin(a+t),3.05-.42*t,-11.55+(.26-.10*t)*Math.cos(a+t)]),.007,paint(ivory),G,5);
    }
    for(let x=-11;x<=11;x+=.17) part(x,1.26,-14.52,.021,2.52,.025,ink);
    for(let y=.3;y<=2.52;y+=.21) part(0,y,-14.51,22,.021,.024,ink);
    sign(2.65,1.89,-14.42,3.2,.72,word(['LIGA KOTA','TUNAS MUDA']),'#a44629');
    for(const d of [-1,1]) lamp(d*5,-12,4.6,'#badaff');
  }
  function depot() {
    slab(36,40,stuff.asphalt(wet),0,-9);
    skyline(-30);
    const cans = ['#8b4236','#345976','#3b6961','#b38036','#9a9c90'];
    for(const d of [-1,1]) {
      for(let j=0;j<4;j++) {
        const z=-.15-j*6.23;
        for(let k=0;k<(j===1?1:2);k++) {
          const x=d*(4.01+(j===0?1.18:0)), y=k*2.68+1.34;
          const c = cans[Math.floor(r()*cans.length)];
          part(x,y,z,2.59,2.65,6.13,c);
          for(let l=0;l<21;l++) part(x-d*1.315,y,z-2.86+l*.285,.076,2.46,.12,c);
          for(let i=-2;i<=2;i++) part(x+i*.503,y,z+3.10,.066,2.61,.08,ink);
          for(const h of [-1,1]) part(x,y+1.25*h,z+3.1,2.6,.125,.135,ink);
          if (j < 3) sign(x-d*1.363,y+.13,z,2.16,.52,'TX  '+(701+j*27+k),ink,-d*1.42);
        }
        part(d*1.99,.004,z,.076,.007,5.41,brass);
      }
      part(d*3.48,3.67,-12,.5,7.34,.59,'#df813a');
      for (let j=0;j<8;j++) part(d*3.48,j*.83,-11.67,.48,.16,.08,ink);
    }
    part(0,6.51,-12,15,.76,.62,'#df813a');
    for(let i=0;i<13;i++) part(-4.2+i*.7,6.51,-11.64,.21,.7,.046,ink,.42);
    part(0,4.77,-12,.052,3.12,.051,ink);
    part(0,3.25,-12,.66,.41,.36,brass);
    sign(0,4.36,-23,4.3,1.2,'DEPO  04',ink);
    part(0,2.5,-23.3,12,5,.54,'#616260');
  }
  function plaza() {
    slab(24,41,stuff.paver(wet,true),0,-9);
    skyline(-27);
    for(const d of [-1,1]) {
      const base = accent(d+2);
      part(6.9*d,6,-9,3.4,12,32,ivory);
      for(let i=0;i<5;i++) {
        const y = 2.39*i;
        part(4.53*d,y+2.27,-9,1.64,.16,32,base);
        part(3.77*d,y+.96,-9,.089,.068,32,ink);
        for(let j=0;j<11;j++) {
          const z = 5-j*2.87;
          part(5.13*d,y+1.01,z,.19,2.03,.89,green);
          part(5.13*d,y+1.23,z+1.29,.17,.85,1.14,r()<.46?'#ffdfad':'#445764');
          part(3.77*d,y+1.14,z,.15,2.26,.16,ivory);
          if (r()<.49) part(3.69*d,y+.66,z+.91,.047,.69,1.07,accent(i+j));
          if (j%3===1) beam(4.53*d,y+2.15,z,.44,.052,.09,'#ffdb9a');
        }
      }
      for(let j=0;j<6;j++){
        const z=-j*4.88;
        part(3.08*d,.24,z,1.03,.48,2.7,'#a5533f');
        tree(K,3.08*d,z,.54,3.18);
      }
    }
    for(let j=0;j<5;j++) strings(-5.78*j,3.22);
    part(0,3.77,-12,8.6,.98,1.5,ivory);
    sign(0,3.77,-11.21,3.31,.71,word(['BLOK  B','BLOK  A']),green);
    for(let i=-5;i<=5;i++) part(i*.71,4.75,-12,.042,1.04,.04,ink);
    part(0,5.27,-12,7.61,.07,.075,ink);
  }
  return Object.fromEntries(Object.entries({bazaar,quay,halte,court,depot,plaza}).map(([name,make]) =>
    [name,()=>{ make(); flush(); }]));
}
