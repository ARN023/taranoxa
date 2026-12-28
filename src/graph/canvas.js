import {subtitle} from './subtitle.js';
import {nebula} from './fields.js';
import {random} from './expression.js';

function fill(g,v) {
  if (v.color!=='none') g.fill();
  if (v.stroke && (v.lineWidth??1)>0) {
    g.lineJoin='round'; g.lineCap='round'; g.lineWidth=v.lineWidth??1;
    g.strokeStyle=v.stroke; g.stroke();
  }
}
function outline(g,v,text,x,y){
  if(!v.stroke||!(v.lineWidth>0))return;
  g.lineJoin='round';g.lineWidth=v.lineWidth;g.strokeStyle=v.stroke;
  g.strokeText(text,x,y);
}
// Fit the complete phrase first so sequential reveals never move earlier words.
function typeset(g,v){
  if(v.color==='none')return;
  const face={serif:'Georgia,serif',sans:'Arial,sans-serif',mono:'monospace',grotesk:'"Plus Jakarta Sans",Arial,sans-serif',plex:'"IBM Plex Mono",monospace',fable:'"Cormorant Garamond",Georgia,serif'}[v.family??'sans'];
  if(v.track)g.letterSpacing=v.track+'px';
  // A thick outline eats the space between words, so lettering can ask for more of it.
  if(v.gap)g.wordSpacing=v.gap+'px';
  let size=v.size??24,rows;
  const fit=v.fit??1280,limit=v.lines??6;
  const width=s=>g.measureText(s).width;
  for(let n=0;n<=10;n++){
    g.font=(v.weight??400)+' '+size+'px '+face;
    rows=[];
    for(const block of v.text.split('\n')){
      let line='';
      for(const word of block.trim().split(/\s+/)){
        if(line&&width(line+' '+word)>fit){rows.push(line);line=''}
        line+=(line?' ':'')+word;
      }
      rows.push(line);
    }
    if(rows.length<=limit&&rows.every(r=>width(r)<=fit))break;
    if(n<10)size*=.91;
  }
  const count=rows.join(' ').split(/\s+/).length;
  let index=0;
  for(const [j,row] of rows.entries()){
    const w=width(row),s=Math.min(1,fit/Math.max(1,w));
    let x=v.align==='center'?-w/2:v.align==='right'?-w:0;
    g.save();g.scale(s,1);
    for(const word of row.split(' ')){
      const p=v.reveal===undefined?1:Math.max(0,Math.min(1,v.reveal*(count+.15)-index));
      index++;
      g.save();g.globalAlpha*=p;
      if(v.highlight&&word.toLowerCase()===v.highlight.toLowerCase())g.fillStyle=v.accent??'#ffbc58';
      outline(g,v,word,x,j*size*1.14+(1-p)*size*.29);
      g.fillText(word,x,j*size*1.14+(1-p)*size*.29);
      x+=width(word+' ');g.restore();
    }
    g.restore();
  }
}
const brushes={
  nebula,
  group:(g,v,images)=>paint(g,v.children,images),
  rect(g,v) {
    g.roundRect(0,0,v.w??1,v.h??1,Math.max(0,v.corner??0));
    fill(g,v);
  },
  circle(g,v) {
    const r=Math.max(0,v.radius??1);
    if (!r) return;
    if (v.glow && v.color!=='none') {
      const grad=g.createRadialGradient(0,0,0,0,0,r);
      grad.addColorStop(0,v.color); grad.addColorStop(1,v.color+'00');
      g.fillStyle=grad;
    }
    g.arc(0,0,r,0,2*Math.PI);
    fill(g,v);
  },
  path(g,v) {
    v.points.forEach((p,i)=>{
      if (!i) g.moveTo(...p);
      else if (p.length===6) g.bezierCurveTo(...p);
      else g.lineTo(...p);
    });
    if (v.closed) g.closePath();
    fill(g,v);
  },
  text(g,v) {
    if(v.plate)return subtitle(g,v);
    if(v.fit||v.family||v.track||v.reveal!==undefined)return typeset(g,v);
    g.font=(v.weight??400)+' '+(v.size??24)+'px sans-serif';
    g.textAlign=v.align??'left';
    outline(g,v,v.text,0,0);
    if (v.color!=='none') g.fillText(v.text,0,0);
  },
  image(g,v,images) {
    const image=images?.get(v.asset);
    if (!image) throw new Error('Missing graph PNG');
    g.drawImage(image,0,0,v.w??image.width,v.h??image.height);
  },
  particles(g,v) {
    const {w=1280,h=720,radius=1,speed=10}=v;
    for (let i=0;i<v.count;i++) {
      const id=Math.imul(v.seed,65537)+i*3;
      const x=random(id)*w;
      const f=random(id+1)-v.t*speed*(0.5+random(id+2))/Math.max(1,h);
      g.beginPath();
      g.arc(x,(f-Math.floor(f))*h,Math.max(0,radius)*(0.3+random(id+2)*0.7),0,Math.PI*2);
      g.fill();
    }
  },
};

export function paint(g,nodes,images) {
  for (const v of nodes) {
    if (!v.opacity) continue;
    g.save();
    g.translate(v.x,v.y); g.rotate(v.rz); g.scale(v.sx,v.sy);
    g.globalAlpha*=v.opacity;
    g.fillStyle=v.color==='none'?'transparent':v.color;
    if (v.gradient) {
      const gradient=g.createLinearGradient(...v.gradient.line);
      for (const [at,color] of v.gradient.stops) gradient.addColorStop(at,color);
      g.fillStyle=gradient;
    }
    g.beginPath();
    brushes[v.type](g,v,images);
    g.restore();
  }
}
export function drawPlane(canvas,layer,resources) {
  const ctx=canvas.getContext('2d');
  const scale=Math.max(canvas.width/1280,canvas.height/720);
  ctx.save();
  ctx.translate((canvas.width-1280*scale)/2,(canvas.height-720*scale)/2);
  ctx.scale(scale,scale);
  const {lens}=layer;
  try{
    if(!lens){paint(ctx,layer.nodes,resources);return}
    // Skies and washes cover the frame wherever the camera looks. All else moves.
    const fixed=v=>v.type==='rect'&&v.x<=0&&v.y<=0&&v.x+(v.w??1)>=1280&&v.y+(v.h??1)>=720;
    for(const v of layer.nodes){
      ctx.save();
      if(!fixed(v)){ctx.translate(640,360);ctx.rotate(lens.roll);ctx.scale(lens.zoom,lens.zoom);ctx.translate(-640-lens.x,-360-lens.y)}
      paint(ctx,[v],resources);ctx.restore();
    }
  }finally{ctx.restore()}
}
