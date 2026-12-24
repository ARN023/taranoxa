// Canvas paths and text must share the same glyph bounds, including descenders.
export function subtitleLayout(g,text,size,fit,weight){
 const words=text.trim().split(/\s+/);
 function measure(s){
  const m=g.measureText(s);
  return {text:s,left:m.actualBoundingBoxLeft,right:m.actualBoundingBoxRight,
    ascent:m.actualBoundingBoxAscent,descent:m.actualBoundingBoxDescent,
    width:Math.max(1,m.actualBoundingBoxLeft+m.actualBoundingBoxRight)};
 }
 g.textAlign='left';g.textBaseline='alphabetic';
 g.font=weight+' '+size+'px Arial,sans-serif';
 const phrase=measure(words.join(' '));
 let rows=[phrase],best=Infinity;
 if(phrase.width>fit*.83)for(let i=1;i<words.length;i++){
  const pair=[measure(words.slice(0,i).join(' ')),measure(words.slice(i).join(' '))];
  const cost=Math.max(...pair.map(m=>m.width));
  if(cost<best){best=cost;rows=pair}
 }
 const width=Math.max(...rows.map(r=>r.width));
 const scale=Math.min(1,fit/width);
 const leading=size*1.27;
 const height=rows[0].ascent+leading*(rows.length-1)+rows.at(-1).descent;
 return {width:scale*width+size*1.4,height:height+size*.94,scale,
   rows:rows.map((m,i)=>({...m,x:(m.left-m.right)/2,y:-height/2+rows[0].ascent+i*leading}))};
}
export function subtitle(g,v){
 g.save();
 const size=v.size??18;
 const {width:w,height:h,rows,scale}=subtitleLayout(g,v.text,size,v.fit,v.weight??600);
 g.fillStyle=v.plate;g.globalAlpha*=.78;
 g.beginPath();g.roundRect(-w/2,-h/2,w,h,size*.34);g.fill();
 g.globalAlpha/=.78;g.fillStyle=v.color;g.scale(scale,1);
 for(const row of rows)g.fillText(row.text,row.x,row.y);
 g.restore();
}
