// Small tapered sections follow a quadratic centerline. Width is tangent
// to the screen plane. Flattening the depth gives the hair its layered shape.
export function lock(a,b,c,r,color,depth=.42){
  const points=[],columns=9;
  for(let j=0;j<=9;j++){
    const f=j/9,s=1-f;
    const [x,y,z]=a.map((v,i)=>s*s*v+2*s*f*b[i]+f*f*c[i]);
    const [dx,dy]=a.map((v,i)=>s*(b[i]-v)+f*(c[i]-b[i]));
    const d=Math.max(.00001,Math.hypot(dx,dy));
    const size=r*(.024+Math.sin(Math.PI*f)**.68*(1.19-.6*f));
    for(let k=0;k<columns;k++){
      const p=Math.PI*k/4,w=size*Math.cos(p)/d;
      points.push([x-w*dy,y+w*dx,z+size*depth*Math.sin(p)].map(n=>+n.toFixed(5)));
    }
  }
  return {type:'surface',points,columns,color,material:'locks'};
}
export function fringe(h){
  const shapes=[];
  for(const side of [-1,1]){
    for(let n=0;n<4;n++){
      const j=n/3;
      shapes.push(lock([-.079+.084*j,.351+j*.05,.292],
        [side*.221,.323-.068*j,.424-.031*j],[side*(.325+.012*j),.086+.086*j,.18-.046*j],.079-.007*n,h,.65));
    }
    shapes.push(lock([side*.309,.23,.213],[side*.369,.105,.218],[side*.315,-.071,.208],.036,h));
  }
  return shapes;
}
const mul=(a,b)=>['*',a,b],add=(a,b)=>['+',a,b];
export function lips(){
  const nodes=[];
  for(const side of [0,-1,1]){
    const points=[];
    for(const row of [-1,1])for(let j=-8;j<=8;j++){
      const u=j/8,q=u*u,s=Math.sqrt(1-q);
      const corner=add(-.184,mul(.043*q,'smile'));
      const gap=mul(s,add(.005,mul(.028,'open')));
      const y=add(add(corner,mul(side||row,gap)),mul(-.014*s,'open'));
      const offset=side?(row+side)*.006*s*(side>0?.76+.4*Math.sin(Math.abs(u)*5):1):0;
      points.push([mul(u,add(.089,mul(.016,'smile'))),add(y,offset),.383-.014*q+(side?.004:0)]);
    }
    nodes.push({type:'surface',columns:17,points,color:side===1?'#8c433e':side?'#c67662':'#351823',roughness:.66});
  }
  return nodes;
}

