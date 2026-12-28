import {CanvasTexture,MeshStandardMaterial,SRGBColorSpace} from 'three';

const screens=new Map();
// All interface art is local. The flat glass stays the same size and has a
// single collider regardless of the number of elements on the screen.
export function display(mode) {
  if(screens.has(mode))return screens.get(mode);
  const c=document.createElement('canvas');c.width=480;c.height=1008;
  const g=c.getContext('2d');
  const box=(x,y,w,h,r,color)=>{
    g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
  };
  const text=(msg,x,y,size,ink='#fff',weight=600)=>{
    g.fillStyle=ink;g.font=weight+' '+size+'px Arial, sans-serif';g.fillText(msg,x,y);
  };
  const line=(points,width,color)=>{
    g.beginPath();g.lineCap='round';g.lineJoin='round';g.strokeStyle=color;g.lineWidth=width;
    for(const [x,y] of points)g.lineTo(x,y);
    g.stroke();
  };
  const bg=g.createLinearGradient(0,0,480,990);
  bg.addColorStop(0,'#104e53');bg.addColorStop(1,'#081624');
  box(0,0,480,1008,21,bg);
  text('ARA',24,40,22);
  for(let i=0;i<4;i++)box(370+i*10,39-i*5,7,5+i*5,2,'#ebfffa');
  box(421,24,32,18,5,'#ebfffa');box(424,27,26,12,3,'#20c594');
  if(mode==='order'){
    text('Order masuk',30,119,44,'#f7fff9',700);
    text('Jemput penumpang',31,162,25,'#8cecd2');
    g.save();box(22,206,436,460,26,'#182e39');g.clip();
    for(let j=-3;j<9;j++){
      line([[-10,j*74],[184,j*74+68],[520,j*74-3]],10,'#354d54');
      line([[j*95,193],[j*95-66,473],[j*95-24,700]],10,'#354d54');
    }
    line([[5,615],[215,560],[446,325]],24,'#47616b');
    line([[365,550],[288,485],[215,560],[134,532],[94,352]],14,'#05e1a2');
    for(const [x,y,color] of [[94,352,'#5ef9b4'],[365,550,'#ffbd51']]){
      box(x-25,y-25,50,50,25,color);box(x-12,y-12,24,24,12,'#153138');
    }
    g.restore();
    box(25,704,430,191,24,'#f4f5ef');
    text('Titik jemput',50,756,32,'#132832',700);
    text('Lihat rute',50,845,27,'#0a7760');
    box(326,764,92,92,46,'#00936b');
    line([[349,810],[393,810],[377,795],[393,810],[377,825]],6,'#fff');
  }else if(mode==='call'){
    text('Panggilan',142,217,40);
    box(168,296,144,144,72,'#267873');
    box(211,327,58,58,29,'#d9faf6');box(192,390,96,37,23,'#d9faf6');
    box(188,741,104,104,52,'#dc5155');
    line([[213,802],[226,788],[254,788],[267,802]],13,'#fff');
  }else{
    text('Pesan',30,126,46);
    for(let i=0;i<4;i++){
      const x=i%2?97:24,y=217+i*149;
      box(x,y,355,118,25,i%2?'#167963':'#244453');
      box(x+25,y+32,294-i*22,12,6,'#e3f5ed');
      box(x+25,y+61,170-i*10,12,6,'#b4d5d4');
    }
    box(24,860,432,68,34,'#244453');
    text('Tulis pesan',54,904,28,'#cae0de');
  }
  box(169,970,142,7,4,'#e2fdfb');
  const map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;map.anisotropy=8;
  const material=new MeshStandardMaterial({map,emissiveMap:map,emissive:'#c8d4d7',roughness:.32});
  screens.set(mode,material);return material;
}
