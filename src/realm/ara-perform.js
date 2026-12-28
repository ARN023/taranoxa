// Both automatic and explicitly supplied grips use the same contact solver.
import {Quaternion, Vector3} from 'three';
import {display} from './ara-display.js';
import {fitGrip} from './ara-contact.js';
import {makeProp} from './ara-objects.js';
import {phonePose} from './ara-phone.js';
import {reachArm} from './ara-hands.js';

const v = (...xyz)=>new Vector3(...xyz);
export class AraHands {
  constructor(actor) {
    this.actor=actor;
    this.pool=new Map();
    this.visible=new Map();
  }
  point(hand) {
    const prop=this.visible.get(hand);
    return prop?.localToWorld(v(0,prop.userData.grasp.height,0));
  }
  shade(cast) {
    for (const prop of this.visible.values()) for (const mesh of prop.children) mesh.castShadow=cast && !mesh.geometry.type.includes('Plane');
  }
  show(grips,t,shades,accent=0) {
    for (const prop of this.visible.values()) prop.visible=false;
    this.visible.clear();
    const actor=this.actor, root=actor.group, size=actor.scale, eye=actor.eyes();
    const forward=root.getWorldQuaternion(new Quaternion());
    for(const {item,hand,use,motion,screen} of grips) {
      const right=hand==='right', side=right?'Right':'Left', s=right?-1:1;
      const across=item==='phone' && use!=='call';
      const id=side+item+(item==='phone'&&!across?'-upright':'');
      if(!this.pool.has(id)) this.pool.set(id,{prop:makeProp(item)});
      const entry=this.pool.get(id), prop=entry.prop;
      let wrist;
      if(item==='phone') {
        if(typeof document!=='undefined')prop.getObjectByName('glass').material=display(use==='call'?'call':screen??'message');
        prop.userData.grasp.roll=across?.45:0;
        const pose=offset=>phonePose(actor,side,t,use,motion,accent,grips.length>1,offset,prop.userData.grasp.roll);
        if(!entry.fit) {
          wrist=pose();
          if(!wrist)continue;
          wrist.add(prop);
          entry.fit=fitGrip(wrist,prop,actor.parts);
          if(!entry.fit){prop.visible=false;continue;}
        }
        wrist=pose(prop.position);
      } else {
        const {flat,support}=prop.userData.grasp;
        const present=use==='present', inspect=use==='inspect', drink=use==='drink';
        const lift=.013*Math.sin(t*2.63+s)+.018*accent;
        let x=grips.length===2?.238:.163, y=present?.247:inspect?.276:.424, z=present?.444:inspect?.361:.341;
        let palm=flat?[-s*(inspect?.29:.093),.08,1]:[-s,.02,0];
        let along=flat?[-s*.145,.99,-.126]:[0,.046,1];
        if (use==='carry') {
          x=.251+.016*Math.sin(t*1.4); y=.584; z=.189;
          if (flat) { palm=[-s*.63,-.22,.72]; along=[s*.44,.19,.88]; }
        }
        if (item==='umbrella') {x=.352;y=.244;z=.142;}
        if (item==='bag') {x=.266;y=.727;z=.24;}
        if (support) {palm=[0,1,0];along=[0,.025,1];}
        if (drink) {x=.065;y=.242;z=.141;along=[0,.56,.83];}
        const target=eye.clone().add(v(s*x,-y+lift,z).multiplyScalar(size).applyQuaternion(forward));
        wrist=reachArm(root,side,target,[s*.56,-.92,.19],{palm,along});
        if (!wrist) continue;
        if (!entry.fit) {
          wrist.add(prop);
          entry.fit=fitGrip(wrist,prop,actor.parts);
          if (!entry.fit) { prop.visible=false; continue; }
        }
      }
      // A small thumb press and release after the lift. Blend from the fitted
      // contact outwards, keeping all other pads planted on the handset.
      const phase=motion?.lift&&use==='inspect'?(t-motion.start-.86):Infinity;
      const hover=Math.abs(phase)>.31?1:Math.sin(phase*5)**2;
      entry.fit.apply(use==='inspect'?hover*.31:0);
      prop.visible=true;
      for (const mesh of prop.children) mesh.receiveShadow=shades.receive;
      this.visible.set(hand,prop);
    }
    this.shade(shades.cast);
  }
}
