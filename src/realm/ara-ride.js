// Rigid accessories live outside the skinned mesh. The fork, footboard and
// saddle are targets for the rig, in metres relative to the road.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {aim,reachArm,shapeHand} from './ara-hands.js';
import {fitGrip} from './ara-contact.js';
import {surface} from './weave.js';
const vec=(...xyz)=>new T.Vector3(...xyz);
const {PI,sin,cos}=Math;
const mat=(color,metalness=.08,roughness=.38)=>new T.MeshStandardMaterial({color,metalness,roughness});
const black=mat('#171d24',.18), chrome=mat('#bfcbd2',.77,.21), rubber=mat('#17181c',0,.84);
const yellow=mat('#f8b615'), lime=mat('#bdff72'), trim=mat('#384354');
const glass=new T.MeshBasicMaterial({color:new T.Color(2.42,2.12,1.57)});
function add(root,geo,m,x,y,z){
  const o=new T.Mesh(geo,m);
  o.castShadow=o.receiveShadow=m!==glass;
  o.position.set(x,y,z);
  root.add(o);return o;
}
const box=(g,m,x,y,z,w,h,d,r=.009)=>add(g,new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z);
function ell(g,m,x,y,z,a,b,c){
  const o=add(g,new T.SphereGeometry(1,32,18),m,x,y,z);
  o.scale.set(a,b,c);return o;
}
function rod(g,m,a,b,r){
  const d=vec(...b).sub(vec(...a)),p=vec(...a).lerp(vec(...b),.5);
  const o=add(g,new T.CylinderGeometry(r,r,d.length(),16),m,p.x,p.y,p.z);
  o.quaternion.setFromUnitVectors(vec(0,1,0),d.normalize());return o;
}
function wheel(root,z){
  const g=new T.Group();root.add(g);g.position.set(0,.271,z);
  for(const [rad,tube,m] of [[.216,.055,rubber],[.164,.013,chrome],[.111,.011,trim]]){
    add(g,new T.TorusGeometry(rad,tube,14,48),m,0,0,0).rotation.y=PI/2;
  }
  for(let i=0;i<8;i++){
    const angle=i*PI/4;
    rod(g,trim,[0,0,0],[0,.164*cos(angle),.164*sin(angle)],.014);
  }
  rod(g,chrome,[-.092,0,0],[.092,0,0],.039);
  return g;
}
function scooter(young) {
  const g=new T.Group(), body=mat(young?'#0c4857':'#e49d43',.44,.23);
  const wheels=[wheel(g,.703),wheel(g,-.592)];
  box(g,black,0,.174,.23,.448,.07,.91,.032);
  box(g,body,0,.483,-.256,.381,.362,.88,.142);
  ell(g,body,0,.53,-.353,.236,.164,.489);
  box(g,rubber,0,.689,-.219,.362,.134,.831,.061);
  box(g,black,0,.604,-.81,.25,.135,.081,.025);
  box(g,mat('#f11625'),0,.61,-.848,.21,.077,.03,.013);
  box(g,trim,0,.397,-.84,.205,.104,.018).rotation.x=-.27;
  box(g,body,0,.566,.567,.372,.618,.149,.074).rotation.x=-.257;
  ell(g,body,0,.492,.721,.103,.072,.268);
  box(g,black,0,.842,.485,.312,.141,.173,.051);
  box(g,body,0,.958,.481,.377,.164,.161,.064);
  ell(g,black,0,.962,.573,.139,.079,.042);
  ell(g,glass,0,.963,.585,.117,.062,.041);
  for(const s of [-1,1]){
    box(g,black,s*.114,.677,.64,.044,.28,.058).rotation.x=-.257;
    box(g,glass,s*.114,.67,.668,.019,.204,.02).rotation.x=-.257;
    rod(g,chrome,[s*.081,.27,.699],[s*.081,.739,.522],.021);
    rod(g,trim,[s*.14,.384,-.041],[s*.1,.274,-.595],.046);
    rod(g,black,[s*.113,.981,.47],[s*.29,1.005,.413],.015);
    rod(g,rubber,[s*.211,1.005,.413],[s*.363,1.005,.413],.019);
    rod(g,chrome,[s*.223,.979,.45],[s*.318,1.128,.465],.006);
    ell(g,black,s*.337,1.152,.461,.074,.046,.024).rotation.z=s*.26;
    ell(g,chrome,s*.337,1.152,.445,.066,.039,.009).rotation.z=s*.26;
    ell(g,yellow,s*.142,.823,.556,.038,.023,.03);
    box(g,chrome,s*.218,.535,-.442,.017,.026,.335).rotation.x=.115;
  }
  rod(g,trim,[-.188,.253,-.321],[-.188,.35,-.864],.061);
  rod(g,chrome,[-.188,.35,-.861],[-.188,.36,-.897],.039);
  // Soft contact under both tyres and a pool of light in front.
  function wash(z,w,l,lit){
    const material=new T.ShaderMaterial({transparent:true,depthWrite:false,
      blending:lit?T.AdditiveBlending:T.NormalBlending,
      vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 p;void main(){gl_FragColor=vec4('+(lit?'0.65,0.54,0.32,0.37':'0.,0.,0.,0.87')+'*pow(max(0.,1.-dot(p,p)),2.));}'});
    const o=add(g,new T.PlaneGeometry(w,l),material,0,.009,z);
    o.rotation.x=-PI/2;o.castShadow=o.receiveShadow=false;
  }
  wash(.04,1.4,3.55,false);wash(2.48,2.2,3.67,true);
  return {g,wheels};
}
function helmet(head,young){
  const g=new T.Group();head.add(g);
  const scale=head.getWorldScale(vec());
  g.scale.set(1/scale.x,1/scale.y,1/scale.z);
  const shell=mat(young?'#068552':'#f4d7a3',.24,.23);
  const cap=add(g,new T.SphereGeometry(1,50,28,0,2*PI,0,1.58),shell,0,.088,-.007);
  cap.scale.set(.129,.115,.145);
  const rear=add(g,new T.SphereGeometry(1,40,16,PI-.07,PI+.14,0,PI),shell,0,.067,-.008);
  rear.scale.set(.126,.111,.133);
  ell(g,black,0,.089,.088,.119,.006,.076);
  ell(g,shell,0,.094,.088,.119,.006,.076);
  for(const s of [-1,1]){
    ell(g,rubber,s*.101,.013,-.028,.025,.08,.077);
    ell(g,shell,s*.103,.045,-.033,.029,.074,.086);
    rod(g,black,[s*.124,.044,.012],[s*.135,.044,.012],.019);
    rod(g,chrome,[s*.133,.044,.012],[s*.137,.044,.012],.01);
    rod(g,black,[s*.089,.016,.013],[s*.052,-.061,.045],.007);
    rod(g,black,[s*.052,-.061,.045],[0,-.083,.038],.007);
  }
  box(g,young?lime:black,0,.125,.131,.061,.016,.006,.003).rotation.x=-.3;
  return g;
}
function coat(base,young){
  const m=base.clone();
  surface(m);
  const compile=m.onBeforeCompile;
  const lining=base.name==='Tattered shirt';
  if (lining) {m.alphaTest=0; m.transparent=false;}
  m.customProgramCacheKey=()=>lining?'ara-driver-lining':young?'ara-driver-green':'ara-driver-jade';
  m.onBeforeCompile=s=>{
    compile(s);
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      float y=bindPoint.y;
      if(y>${young?'1.01':'.69'}){
        float x=abs(bindPoint.x);
        float band=1.-smoothstep(.009,.014,abs(y-1.316+.18*x));
        float accent=1.-smoothstep(.012,.015,abs(x-.165));
        vec3 nylon=mix(vec3(.009,.019,.029),${young?'vec3(.009,.41,.133)':'vec3(.008,.265,.168)'},smoothstep(.095,.12,x)+.0);
        nylon=mix(nylon,vec3(.78,.93,.64),max(band,.46*accent));
        diffuseColor.rgb=${lining?'vec3(.041,.072,.092)':'nylon'}*(.68+min(.66,dot(diffuseColor.rgb,vec3(.65)))+.23*thread.r);
      }
      #include <roughnessmap_fragment>`);
  };
  return m;
}
export class Ride {
  constructor(actor) {
    const young=actor.model==='dimas';
    if(actor.uniform)actor.uniform.piece.material=actor.uniform.base;
    Object.assign(this,scooter(young));
    actor.group.add(this.g);
    this.handles = new Map();
    this.hat=helmet(actor.motion.bones.Head,young);
    this.clothes=actor.parts.map(o=>[o,o.material,/^(Overcoat|Outfit|Tattered shirt)$/.test(o.material.name)?coat(o.material,young):null]);
  }
  dress(enabled){
    this.g.visible=this.hat.visible=enabled;
    for(const [o,base,jacket] of this.clothes){
      o.visible=!(enabled&&/headphone|sunglass|^hair$|buzz cut/i.test(base.name));
      if(jacket){o.material=enabled?jacket:base;o.userData.finishMaterial=surface(o.material);}
    }
  }
  sit(actor,distance,grips,{speed,signal},time) {
    const b=actor.motion.bones, root=actor.group;
    const yaw=root.getWorldQuaternion(new T.Quaternion());
    const local=(...xyz)=>vec(...xyz).applyQuaternion(yaw).normalize();
    const drop=.837-root.worldToLocal(b.Hips.getWorldPosition(vec())).y;
    root.position.y+=drop;this.g.position.y=-drop;
    root.updateMatrixWorld(true);
    for(const w of this.wheels)w.rotation.x=distance/.271;
    for(const [side,s] of [['Left',1],['Right',-1]]){
      const hip=b[side+'UpLeg'],knee=b[side+'Leg'],foot=b[side+'Foot'];
      // A stationary scooter is balanced on the left foot. Solve the knee
      // toward the outside so the shin clears the fairing and the deck.
      const support=!speed&&s>0;
      const target=this.g.localToWorld(support?vec(.342,.103,.054):vec(.165*s,.309,.245));
      const dir=target.sub(hip.getWorldPosition(vec()));
      const thigh=knee.position.length(), shin=foot.position.length(), span=Math.min(thigh+shin,dir.length());
      dir.normalize();
      const forward=local(.24*s,0,1);
      forward.addScaledVector(dir,-forward.dot(dir)).normalize();
      const lift=(span*span+thigh*thigh-shin*shin)/(2*span);
      const upper=dir.clone().multiplyScalar(lift).addScaledVector(forward,Math.sqrt(Math.max(0,thigh*thigh-lift*lift)));
      aim(hip,knee,upper.clone().normalize(),1);
      aim(knee,foot,dir.multiplyScalar(span).sub(upper).normalize(),1);
      const toe=b[side+'ToeBase'];
      if(toe)aim(foot,toe,local(support?.26:0,-.38,1),1);
      if(grips?.some(g=>g.hand===side.toLowerCase()))continue;
      // Fit the fingers to an identical grip cylinder once. Invert its local
      // offset to solve the wrist for the fixed bar, not the other way round.
      const palm={palm:[0,-1,-.24],along:[0,-.24,1]}, pole=[s*.65,-.98,-.12];
      const wrist=reachArm(root,side,this.g.localToWorld(vec(s*.286,1.063,.333)),pole,palm);
      if(!wrist)continue;
      if(!this.handles.has(side)){
        const grip=new T.Mesh(new T.CylinderGeometry(.019,.019,.152,24),rubber);
        grip.userData.grasp={flat:false};
        const fit=fitGrip(wrist,grip,actor.parts);
        grip.geometry.dispose();
        this.handles.set(side,fit&&{fit,offset:grip.position.clone()});
      }
      const cached=this.handles.get(side);
      if(cached){
        const offset=cached.offset.clone().applyQuaternion(wrist.getWorldQuaternion(new T.Quaternion()));
        const pivot=this.g.localToWorld(vec(s*.287,1.005,.413)).sub(offset);
        const gesturing=signal?.hand===side.toLowerCase();
        const phase=gesturing?(time-signal.at)/signal.duration:0;
        const up=phase>0 && phase<1 ? Math.sin(Math.PI*phase)**2:0;
        if(up){
          // Uncurl first, lift off the grip, then roll the wrist. Reverse
          // in that order so the hand settles back onto the same spot.
          const open=Math.min(1,up*5);
          const raise=this.g.localToWorld(vec(s*.342,1.304,.289));
          const w=up*up*(3-2*up);
          pivot.lerp(raise,up);
          pivot.y+=.055*Math.sin(up*Math.PI);
          const rot=2.78*w;
          const arm=reachArm(root,side,pivot,pole,{palm:[-s*Math.sin(rot),-Math.cos(rot),-.24+.4*w],
            along:[s*.32*w,-.24+.49*w,1]});
          cached.fit.apply();
          shapeHand(arm,s,'open',open);
        }else {
          reachArm(root,side,pivot,pole,palm);
          cached.fit.apply();
        }
      } else reachArm(root,side,this.g.localToWorld(vec(s*.287,1.042,.33)),pole,{...palm,grip:'handle'});
    }
    return drop;
  }
}
