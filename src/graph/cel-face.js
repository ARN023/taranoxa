import * as THREE from 'three';

// A procedural face atlas on a lofted mesh. The mesh carries the jaw, nose,
// orbital and cheek volume. Lines and highlights share its local coordinates.
function illustrate(g,node){
 const {eyes,ink,lid,look,smile,brow,open}=node.cel;
 const oval=(x,y,w,h,paint)=>{
  g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=paint;g.fill();
 };
 const path=(d,color,width=0)=>{
  const p=new Path2D(d);
  if(width){g.lineWidth=width;g.strokeStyle=color;g.stroke(p)}
  else{g.fillStyle=color;g.fill(p)}
 };
 const glow=(x,y,w,h,color)=>{
  g.save();g.translate(x,y);g.scale(w,h);
  const m=g.createRadialGradient(0,0,0,0,0,1);
  m.addColorStop(0,color);m.addColorStop(1,color.slice(0,7)+'00');oval(0,0,1,1,m);g.restore();
 };
 g.reset();g.fillStyle=node.color;g.fillRect(0,0,800,1000);
 g.translate(400,520);g.lineCap='round';g.lineJoin='round';
 glow(0,65,320,365,'#fff6cb45');
 for(const s of [-1,1]){
  g.save();g.scale(s,1);
  glow(188,85,118,59,'#ff4d5b70');
  glow(161,75,94,26,'#ff878c51');
  for(let j=0;j<4;j++)path('M'+(146+j*15)+' 81 l7 -11','#cf515a70',2.2);
  g.translate(145,0);
  g.save();g.translate(0,-109-30*brow);g.rotate(-.035+.22*brow);
  path('M-75 7 Q-24 -37 68 -5 Q14 -12 -13 -7 Q-55 4 -75 7',ink);
  g.restore();
  const h=Math.max(.004,lid);
  g.translate(0,14*(1-h));
  const outline='M-86 13 Q-82 '+(-98*h)+' 17 '+(-78*h)+' Q73 '+(-67*h)+' 90 -16 Q80 '+(60*h)+' 14 '+(63*h)+' Q-62 '+(66*h)+' -86 13 Z';
  if(h>.12){
   g.save();g.clip(new Path2D(outline));
   oval(0,0,160,121,'#fff8f5');
   g.save();g.translate(s*look*32,-3);
   oval(0,0,61,77,'#20132e');
   const iris=g.createLinearGradient(0,-67,0,69);
   for(const [t,c] of [[0,'#160d31'],[.27,'#20204b'],[.65,eyes],[1,'#94ffea']])iris.addColorStop(t,c);
   oval(0,0,55,71,iris);
   for(let i=0;i<26;i++){
    const a=.18+i*.108;g.strokeStyle=i%3?'#d2fff841':'#76ffef99';g.lineWidth=2;
    g.beginPath();g.moveTo(31*Math.cos(a),48*Math.sin(a));g.lineTo(47*Math.cos(a),63*Math.sin(a));g.stroke();
   }
   oval(0,-7,29,48,'#10102b');oval(0,49,19,6,'#a6fff4bf');
   glow(-24*s,-27,29,30,'#bac5ffba');
   oval(-24*s,-27,14,16,'#ffffff');oval(29*s,19,7,6,'#fcfff5');
   oval(17*s,-45,5,4,'#e2f8ff');
   g.restore();
   g.restore();
  }
  const lash='#271630';
  if(h>.12){
   path('M-86 13 Q-82 '+(-100*h)+' 17 '+(-78*h)+' Q73 '+(-67*h)+' 90 -16 L104 -41 Q92 -31 80 -37 Q38 '+(-115*h)+' -35 '+(-80*h)+' Q-79 '+(-62*h)+' -86 13',lash);
   path('M63 '+(-55*h)+' l30 -21 -19 34 Z',lash);
   path('M89 -16 Q81 '+(53*h)+' 35 '+(61*h),lash,4);
   path('M-69 '+(-54*h)+' Q-33 '+(-104*h)+' 29 '+(-93*h),'#a848485c',3);
  }else path('M-82 5 Q-6 -24 88 0 Q24 -46 -56 -16 Z',lash);
  g.restore();
 }
 glow(-4,91,27,15,'#fc7e6357');oval(-6,75,6,3,'#fff7e3');
 path('M0 86 l-7 6 10 2','#b462536d',3);
 g.save();g.translate(0,185);g.scale(.88+.16*smile,1);
 const ends=-(15*smile),gap=8+98*open;
 const mouth='M-62 '+ends+' Q-12 8 62 '+ends+' Q8 '+gap+' -62 '+ends;
 g.save();g.clip(new Path2D(mouth));
 oval(0,0,95,90,'#67213b');oval(2,14+open*31,42,9+open*19,'#fa8c91');
 if(open>.26)oval(0,-8,61,11,'#fff2e9');
 g.restore();
 path('M-62 '+ends+' Q-12 8 62 '+ends,'#702f39',4);
 oval(0,14+open*28,11,2.6,'#fff2d5a6');
 g.restore();
}

// One persistent GPU texture per visible face slot, bounded by graph validation.
export function celPaint(node,slot,opacity,resource){
 const map=resource('celAtlas:'+slot,()=>{
  const surface=document.createElement('canvas');
  surface.width=800;surface.height=1000;
  const tex=new THREE.CanvasTexture(surface);
  tex.flipY=false;tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
 });
 illustrate(map.image.getContext('2d'),node);
 map.needsUpdate=true;
 const mat=resource('celSkin:'+map.uuid+':'+(opacity<1),()=>{
  const m=new THREE.MeshBasicMaterial({map,toneMapped:false,side:THREE.DoubleSide,transparent:opacity<1});
  m.onBeforeCompile=shader=>{
   shader.vertexShader='varying vec3 vCheek; varying vec3 vTilt;\n'+shader.vertexShader.replace('#include <uv_vertex>',
    '#include <uv_vertex>\n vCheek=position;vTilt=normalMatrix*normal;vMapUv=vec2(.5+position.x*1.25,.52-position.y); if(position.z<.02)vMapUv.y=.04;');
   shader.fragmentShader='varying vec3 vCheek; varying vec3 vTilt;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 n=normalize(vTilt);
     if(n.z<0.) n=-n;
     float band=smoothstep(-.18,.22,dot(n,normalize(vec3(-.74,.53,.58))));
     float fringe=smoothstep(.12,.22,vCheek.y+.033*cos(vCheek.x*24.));
     outgoingLight*=mix(vec3(.86,.56,.58),vec3(1.),band)*mix(vec3(1.),vec3(.91,.65,.66),fringe);
     outgoingLight+=vec3(.28,.134,.084)*pow(1.-clamp(n.z,0.,1.),3.0);
     #include <opaque_fragment>`);
  };
  return m;
 });
 mat.opacity=opacity;
 return mat;
}
