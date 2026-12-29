// Naya's vendor clothes are separate meshes in the bind pose of her GLB.
// The suit and trousers share one primitive, so retain just the trouser
// triangles. Leave the original geometry, UVs and materials untouched.
import {DoubleSide, BufferGeometry, Float32BufferAttribute, Uint16BufferAttribute,
  SkinnedMesh, Vector3, DataTexture, RepeatWrapping, SRGBColorSpace,
  LinearMipmapLinearFilter, LinearFilter} from 'three';
import {araMaterial} from './ara-props.js';
export {temples} from './ara-temples.js';

const {PI,sin,cos,abs,min,max}=Math, tau=PI*2;
const clamp=x=>max(0,min(1,x));
const mix=(x,y,w)=>x+(y-x)*w;
const v=(...xyz)=>new Vector3(...xyz);
const cuts=new WeakMap();
function trousers(source){
  if(cuts.has(source))return cuts.get(source);
  // Propagate membership over the original connected trouser panels.
  const {position}=source.attributes,idx=source.index.array;
  const leg=new Uint8Array(position.count),sub=[];
  for(let i=0;i<position.count;i++)if(position.getY(i)<.75)leg[i]=1;
  let changed;
  do{
    changed=false;
    for(let i=0;i<idx.length;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2],count=leg[a]+leg[b]+leg[c];
      if(count&&count<3){leg[a]=leg[b]=leg[c]=1;changed=true;}
    }
  }while(changed);
  for(let i=0;i<idx.length;i+=3)if(leg[idx[i]])sub.push(idx[i],idx[i+1],idx[i+2]);
  const g=new BufferGeometry();
  for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr);
  g.setIndex(sub);
  cuts.set(source,g);
  return g;
}

// Panels sharing a fabric use one draw call. Supply the skin weights at every
// hem and seam so the layers stay together when the shoulders turn.
function cloth(piece,geometry,material,name){
  const mesh=new SkinnedMesh(geometry,material);
  mesh.name=name;
  mesh.frustumCulled=false;
  mesh.receiveShadow=true;
  mesh.bind(piece.skeleton,piece.bindMatrix);
  piece.parent.add(mesh);
  return mesh;
}
function panels(piece,material,name){
  const positions=[],uv=[],indices=[],joints=[],weights=[];
  const ids=Object.fromEntries(piece.skeleton.bones.map((b,i)=>[b.name,i]));
  const patch=(cols,rows,at)=>{
    const start=positions.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const [pos,blend,u,v]=at(i/cols,j/rows);
      positions.push(...pos);
      uv.push(u,v);
      const active=Object.entries(blend);
      for(let k=0;k<4;k++){
        joints.push(k<active.length?ids[active[k][0]]:0);
        weights.push(active[k]?.[1]??0);
      }
      if(i&&j){
        const n=start+j*(cols+1)+i;
        indices.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1);
      }
    }
  };
  return {patch,finish(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    g.setAttribute('skinIndex',new Uint16BufferAttribute(joints,4));
    g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4));
    g.setIndex(indices);g.computeVertexNormals();
    return cloth(piece,g,material,name);
  }};
}

let check;
function gingham(){
  if(check)return check;
  const data=new Uint8Array(256*256*4);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const stripe=a=>(a%64<32 ? .28 : 0)+(a%64<4 ? .16 : 0);
    const w=stripe(x)+stripe(y)+.045*sin(x*2)*cos(y*2);
    data.set([148+87*w,42+135*w,19+115*w,255],(y*256+x)*4);
  }
  check=new DataTexture(data,256,256);check.colorSpace=SRGBColorSpace;
  check.wrapS=check.wrapT=RepeatWrapping;check.minFilter=LinearMipmapLinearFilter;
  check.magFilter=LinearFilter;check.generateMipmaps=true;check.anisotropy=8;check.needsUpdate=true;
  return check;
}

export function apron(actor){
  const piece=actor.parts.find(m=>m.material.name==='Outfit');
  const base=piece.material;
  const material=color=>{
    const m=araMaterial('weave',color).clone();
    m.side=DoubleSide;
    return m;
  };
  const fabric=material('#ffffff');fabric.map=gingham();
  const blouse=panels(piece,fabric,'Vendor shirt');
  const bib=panels(piece,material('#ffdba1'),'Canvas apron');
  const trim=panels(piece,material('#9e3324'),'Apron piping');
  const brass=panels(piece,araMaterial('metal','#eda44c'),'Apron fasteners');
  shirt(blouse,trim,brass);
  canvas(bib,trim,brass);
  const parts=[cloth(piece,trousers(piece.geometry),base,'Trousers'),blouse.finish(),bib.finish(),trim.finish(),brass.finish()];
  return {piece,base,
    dress(on){
      piece.visible=!on;
      for(const mesh of parts)mesh.visible=on;
    },
    shade(cast){for(const mesh of parts)mesh.castShadow=cast;},
  };
}


// Horizontal tailoring sections, in metres: height, half-width, front, back.
const sections=[
  [.934,.186,.16,-.11],[.98,.17,.153,-.096],[1.025,.151,.151,-.08],
  [1.08,.14,.153,-.065],[1.16,.144,.169,-.059],[1.215,.154,.179,-.069],
  [1.26,.158,.166,-.075],[1.32,.185,.126,-.075],[1.35,.184,.107,-.071],
  [1.376,.163,.092,-.065],[1.405,.094,.076,-.044],[1.417,.045,.06,-.03]
];
function section(y){
  let i=1;
  while(i<sections.length-1&&sections[i][0]<y)i++;
  const a=sections[i-1],b=sections[i],t=clamp((y-a[0])/(b[0]-a[0]));
  return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)];
}
function front(x,y){
  const [w,f,b]=section(y);
  return (f+b+(f-b)*Math.sqrt(max(0,1-(x/w)**2)))/2;
}
function body(x,y){
  const side=x<0?'Right':'Left';
  if(y<.934){
    // Share the middle fold across the two thighs. Use a broad transition
    // into the waist so the pocket does not turn inside out at mid-stride.
    const leg=.94*clamp((.934-y)/.194);
    const left=clamp(.5+.5*x/.075);
    return {Hips:1-leg,LeftUpLeg:leg*left,RightUpLeg:leg*(1-left)};
  }
  if(y<1.01){const t=clamp((y-.934)/.076);return {Hips:1-t,Spine:t};}
  if(y<1.1){const t=(y-1.01)/.09;return {Spine:1-t,Spine1:t};}
  if(y<1.21){const t=(y-1.1)/.11;return {Spine1:1-t,Spine2:t};}
  const shoulder=.65*clamp((abs(x)-.05)/.11)*clamp((y-1.23)/.1);
  return {Spine2:1-shoulder,[side+'Shoulder']:shoulder};
}
function fastener(brass,x,y,z,r){
  brass.patch(12,6,(u,v)=>{
    const a=u*tau,h=PI*(v-.5);
    return [[x+r*sin(a)*cos(h),y+r*sin(h),z+.46*r*cos(a)*cos(h)],body(x,y),u,v];
  });
}
function sleeve(blouse,trim,s){
  const side=s>0?'Left':'Right';
  const shoulder=v(s*.157,1.336,.022),elbow=v(s*.324,1.154,.028),wrist=v(s*.438,1.029,.17);
  const upper=elbow.clone().sub(shoulder),lower=wrist.clone().sub(elbow);
  function ring(u,t,r){
    const bend=clamp((t-.78)/.44),base=clamp(.6-t*2);
    const center=t<1?shoulder.clone().addScaledVector(upper,t):elbow.clone().addScaledVector(lower,t-1);
    const axis=upper.clone().lerp(lower,bend).normalize();
    const p=axis.clone().cross(v(0,0,1)).normalize(),q=axis.clone().cross(p);
    const a=u*tau,hem=clamp(t-1.75)*1.35;
    center.addScaledVector(p,r*sin(a)).addScaledVector(q,r*cos(a));
    const blend={
      [side+'Shoulder']:base,[side+'Arm']:1-bend-base,
      [side+'ForeArm']:bend-hem,[side+'Hand']:hem,
    };
    return [center.toArray(),blend,3*u,t*1.89];
  }
  const radii=[[-.26,.016],[-.18,.035],[-.1,.048],[0,.061],[.16,.062],[.42,.054],
    [.76,.049],[.85,.052],[.92,.046],[1,.048],[1.08,.043],[1.23,.044],
    [1.5,.039],[1.71,.035],[1.76,.038],[1.79,.034],[1.83,.032],[1.96,.032],[1.965,.015]];
  blouse.patch(28,radii.length-1,(u,v)=>{
    const [t,r]=radii[Math.round(v*(radii.length-1))];
    return ring(u,t,r+.0018*cos(7*tau*u+t*8));
  });
  for(const t of [1.8,1.94])trim.patch(28,1,(u,v)=>ring(u,t+.018*v,t===1.8 ? .036 : .034));
}
function shirt(blouse,trim,brass){
  blouse.patch(52,48,(u,v)=>{
    const y=mix(.934,1.417,v),[w,f,b]=section(y),a=(u-.5)*tau;
    const fold=.0026*sin(a*15+y*26)*clamp((1.38-y)/.17);
    const x=(w+fold)*sin(a),z=(f+b)/2+((f-b)/2+fold)*cos(a);
    return [[x,y,z],body(x,y),u*7,y*7.5];
  });
  trim.patch(3,14,(u,v)=>{
    const x=(u-.5)*.021,y=1.273+v*.127;
    return [[x,y,front(x,y)+.004],body(x,y),u,v];
  });
  fastener(brass,0,1.337,front(0,1.337)+.005,.005);
  for(const s of [-1,1]){
    sleeve(blouse,trim,s);
    // Turn the gingham on the bias at both folded tips of the collar.
    blouse.patch(10,9,(u,v)=>{
      const x=s*mix(.004+u*.054,.052+u*.044,v);
      const y=mix(1.38-.057*u,1.412-.025*u,v);
      const z=front(x,y)+.011+.009*sin(u*PI);
      return [[x,y,z],body(x,y),(x+y)*5,(y-x)*5];
    });
  }
}

function canvas(bib,trim,brass){
  const hem=.576,top=1.297;
  const w=y=>.108+clamp((top-y)/.3)*.026+.08*clamp((1.02-y)/.4);
  function drape(x,y){
    const fold=clamp((1.06-y)/.33);
    const skirt=.186+.013*fold-.06*(x/.218)**4+.007*sin(88*x)*fold;
    return mix(skirt,front(x,y)+.011,clamp((y-.865)/.115));
  }
  function face(x,y,d=0){
    return [[x,y,drape(x,y)+d],body(x,y),x*4,y*4];
  }
  bib.patch(36,52,(u,v)=>{
    const y=mix(hem,top,v);
    return face((u*2-1)*w(y),y);
  });
  for(const y of [hem,top-.006])trim.patch(36,1,(u,v)=>face((u*2-1)*w(y),y+.006*v,.0035));
  for(const s of [-1,1]){
    trim.patch(1,52,(u,v)=>{
      const y=mix(hem,top,v);
      return face(s*(w(y)-.004*u),y,.0035);
    });
    const strap=[[1.261,.169],[1.291,.152],[1.32,.119],[1.36,.098],[1.393,.074],
      [1.411,.038],[1.411,-.008],[1.398,-.042],[1.36,-.065],[1.29,-.072],
      [1.17,-.056],[1.08,-.061],[1.009,-.078]];
    bib.patch(4,strap.length-1,(u,v)=>{
      const [y,z]=strap[Math.round(v*(strap.length-1))];
      const x=s*(.087+(u-.5)*.027);
      const curve=y<1.33&&z>0 ? .012*(.5-u) : 0;
      return [[x,y,z+curve],body(x,y),u,v*7];
    });
    fastener(brass,s*.087,1.278,.161,.008);
  }
  trim.patch(52,5,(u,v)=>{
    const y=.988+v*.044,[w,f,b]=section(y),a=tau*u;
    const x=(w+.006)*sin(a),z=(f+b)/2+.006+cos(a)*((f-b)/2+.013);
    return [[x,y,z],body(x,y),u*4,v];
  });
  // Raised pocket with a central divider and contrast binding.
  const pocket=(x,y)=>face(x,y,.006+.012*sin((y-.747)*11.7)*abs(sin(x/.122*PI)));
  bib.patch(28,10,(u,v)=>pocket((u*2-1)*.122,.747+v*.133));
  trim.patch(28,1,(u,v)=>pocket((u*2-1)*.122,.88+v*.008));
  trim.patch(1,10,(u,v)=>face((u-.5)*.003,.747+v*.133,.008));
}
