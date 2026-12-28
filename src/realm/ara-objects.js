// All meshes use metres. Local +Y is up, +Z is the display face. The grip
// origin is on the usable part, e.g. the handle rather than the umbrella canopy.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {araMaterial} from './ara-props.js';
import {araItems} from './ara-items.js';

const materials = new Map();
function surface(color) {
  if (typeof color !== 'string') return color;
  if (!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({color,roughness:.56}));
  return materials.get(color);
}

export function makeProp(item) {
  if (!araItems.includes(item)) throw Error('Unknown Ara prop');
  const root = new T.Group();
  root.name = 'Ara/' + item;
  const gold = araMaterial('metal','#ffc457'), metal = araMaterial('metal','#46545c');
  const brown = araMaterial('wood','#783919'), cotton = araMaterial('weave','#e9b977');
  const chalk = '#fff5da', red = '#bc3a2e', navy = '#172934', mint = '#098779';
  function mesh(geo,m,x,y,z) {
    const node = new T.Mesh(geo,surface(m));
    node.position.set(x,y,z); node.castShadow = node.receiveShadow = true;
    root.add(node);
    return node;
  }
  const box = (m,x,y,z,w,h,d,r=0) => mesh(r ? new RoundedBoxGeometry(w,h,d,2,r) : new T.BoxGeometry(w,h,d),m,x,y,z);
  const cyl = (m,x,y,z,r,h,r2=r) => mesh(new T.CylinderGeometry(r,r2,h,28),m,x,y,z);
  const stud = (m,x,y,z,r,d=.002) => { const o=cyl(m,x,y,z,r,d); o.rotation.x=Math.PI/2; };
  function label(title,ink,bg,x,y,z,w,h) {
    const id = [title,ink,bg,w,h].join('/');
    if (!materials.has(id)) {
      if (typeof document === 'undefined') return;
      const c = document.createElement('canvas');
      c.width=512; c.height=Math.round(512*h/w);
      const q=c.getContext('2d');
      q.fillStyle=bg; q.fillRect(0,0,c.width,c.height);
      q.font='900 '+Math.round(c.height*.88)+'px "Arial Black", Arial'; q.textAlign='center'; q.textBaseline='middle'; q.fillStyle=ink;
      q.fillText(title,c.width*.5,c.height*.54,c.width*.95);
      const map = new T.CanvasTexture(c); map.colorSpace=T.SRGBColorSpace; map.anisotropy=8;
      materials.set(id, new T.MeshStandardMaterial({map,roughness:.78,emissiveMap:map,emissive:'#454545'}));
    }
    mesh(new T.PlaneGeometry(w,h),materials.get(id),x,y,z).castShadow=false;
  }
  if (item === 'wallet') {
    const leather=araMaterial('weave','#8c4525');
    box(brown,0,0,0,.126,.092,.022,.009);
    box(navy,0,.035,0,.119,.023,.017,.005);
    for (let j=0;j<3;j++) box([chalk,gold,mint][j],.012*j-.012,.037+.003*j,.004*j-.004,.076,.029,.002,.001);
    box(leather,0,-.003,.011,.126,.081,.008,.004);
    for (const y of [-.037,.03]) for(let j=-8;j<=8;j++) box(cotton,j*.0067,y,.0154,.0037,.00085,.0007);
    box(brown,.044,0,.017,.041,.029,.007,.003);
    stud(gold,.032,0,.021,.008);
    label('ID', '#dda36a','#663119',-.038,-.02,.0158,.024,.012);
  } else if (item === 'money') {
    for (let i=0;i<3;i++) {
      const o=box(i===2?'#ef9a89':i?'#b45650':'#d56b65',-.005*i,.004*i,.001*i,.152,.072,.0008);
      if (i<2) o.rotation.z=-.092*(2-i);
    }
    box('#f6ba96',-.01,.008,.00245,.146,.065,.00025);
    for (let i=0;i<16;i++) box('#cd796e',-.01,-.021+i*.0038,.0027,.141,.00044,.00014);
    box(red,.02,.008,.0029,.004,.065,.00025);
    stud(red,.041,.009,.00316,.016,.00028);
    label('Rp',chalk,red,.041,.009,.00345,.021,.013);
    label('100.000','#7c172b','#ffe0bd',-.032,.01,.00345,.091,.027);
    label('KUPON',chalk,red,-.052,.029,.00345,.046,.009);
  } else if (item === 'phone') {
    box(metal,0,0,0,.075,.154,.009,.004);
    box('#254355',0,0,-.003,.073,.152,.006,.003);
    box('#0b141e',0,0,.004,.074,.153,.004,.002);
    const screen=box('#155669',0,-.001,.00645,.069,.145,.001);
    screen.name='glass';
    box('#152737',-.018,.052,-.006,.031,.042,.006,.003);
    for(let i=0;i<2;i++){
      const y=.043+i*.018;
      stud(metal,-.022,y,-.009,.0085,.003);
      stud('#030712',-.022,y,-.0106,.0067,.001);
      stud('#2d4e70',-.022,y,-.0111,.0039,.0006);
      stud('#bcd4db',-.024,y+.002,-.0116,.001,.0005);
    }
    stud(chalk,-.009,.06,-.009,.0029,.001);
    box('#0b141e',0,.068,.007,.016,.003,.0007);
    box(metal,.038,.02,0,.002,.028,.003);
  } else if (item === 'letter' || item === 'ticket') {
    const ticket = item === 'ticket', w=ticket?.094:.148, h=ticket?.143:.19;
    box(chalk,0,0,0,w,h,.002);
    box(mint,0,h*.464,.0016,w,.007,.001);
    label(ticket?'TIKET':'SURAT',navy,chalk,0,h*.301,.0017,w*.83,h*.16);
    for(let j=0;j<6;j++) box('#969185',j%3===2?-w*.099:0,h*(.139-.054*j),.0016,w*(j%3===2?.65:.84),.0019,.0008);
    stud(red,w*.215,-h*.295,.0018,w*.136,.001);
    stud(chalk,w*.215,-h*.295,.0025,w*.085,.001);
    if(ticket) for(let j=0;j<15;j++) box(navy,-.04+j*.0036,-.047,.0017,.001+(j%3)*.0006,.026,.001);
  } else if (item === 'book') {
    box(chalk,0,0,0,.128,.177,.028,.002);
    for(const z of [-.016,.016])box(mint,0,0,z,.135,.184,.005,.002);
    box(gold,-.064,0,0,.008,.184,.036,.002);
    label('CATATAN',chalk,mint,.004,.034,.0189,.106,.023);
    box(red,.045,-.075,0,.013,.054,.002);
  } else if (item === 'clock') {
    box(red,0,0,0,.142,.085,.036,.014);
    box(navy,0,0,.016,.131,.069,.009,.004);
    label('06:00','#8dffbe',navy,0,0,.021,.122,.046);
    box(gold,0,.043,0,.055,.009,.023,.004);
  } else if (item === 'box') {
    box(cotton,0,0,0,.127,.118,.083,.004);
    box(red,0,0,0,.021,.121,.086);box(red,0,.019,.042,.127,.016,.003);
  } else if (item === 'umbrella') {
    cyl(metal,0,.291,0,.006,.883); cyl(brown,0,0,0,.014,.163);
    cyl(mint,0,.61,0,.069,.204,.53); cyl(gold,0,.712,0,.018,.052);
  } else if (item === 'bottle') {
    cyl('#7fc3d5',0,0,0,.033,.172);cyl('#8cd2df',0,.101,0,.017,.032,.033);
    cyl(navy,0,.123,0,.017,.022);cyl('#e4fcf7',0,.007,0,.0337,.058);
    label('AIR',navy,'#e4fcf7',0,.009,.034,.044,.021);
  } else if (item === 'cup') {
    cyl(chalk,0,0,0,.041,.12,.033);
    cyl(brown,0,0,0,.040,.063,.036);
    cyl(navy,0,.063,0,.043,.012);
    cyl(metal,0,.071,0,.038,.006);
    label('KOPI',chalk,'#75371d',0,0,.041,.052,.024);
  } else if (item === 'bag') {
    cyl(brown,0,0,0,.009,.114);
    for(const sign of [-1,1])box(cotton,0,-.063,.064*sign,.009,.123,.013);
    box(cotton,0,-.224,0,.115,.248,.218,.016);
    box(mint,0,-.256,0,.117,.047,.219);
  } else if (item === 'pen' || item === 'spoon' || item === 'key') {
    cyl(item==='key'?gold:metal,0,.008,0,.006,.149);
    if(item==='spoon')mesh(new T.SphereGeometry(.024,20,12),metal,0,.104,0).scale.set(1,1.58,.32);
    if(item==='pen'){cyl(mint,0,.07,0,.007,.041);cyl(gold,0,-.074,0,.006,.015,.001);}
    if(item==='key'){stud(gold,0,.085,0,.02,.007);box(gold,.009,-.051,0,.014,.026,.006);}
  } else if(item==='bowl' || item==='tray') {
    cyl(brown,0,-.008,0,.028,.032);
    if(item==='bowl'){
      cyl(chalk,0,.046,0,.085,.078,.044);cyl('#bd652b',0,.084,0,.079,.003);
      for(let j=0;j<7;j++)mesh(new T.SphereGeometry(.019,12,8),cotton,.048*Math.sin(j),.086,.048*Math.cos(j));
    }else cyl(metal,0,.016,0,.153,.013);
  } else if(item==='apple') {
    mesh(new T.SphereGeometry(.043,28,18),red,0,0,0).scale.y=.94;cyl(brown,0,.042,0,.003,.024);
  } else if(item==='onigiri') {
    box(chalk,0,0,0,.075,.082,.049,.022);box(navy,0,-.015,0,.035,.054,.05,.003);
  } else box(cotton,0,0,0,.089,.134,.025,.009);
  const flat = ['wallet','letter','ticket','money','phone','clock','book','box','cloth','onigiri'].includes(item);
  root.userData.grasp = {flat,support:['bowl','tray','apple'].includes(item), height:item==='umbrella'?.58:item==='bag'?-.19:0};
  return root;
}
