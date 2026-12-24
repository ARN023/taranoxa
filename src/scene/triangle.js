import {Paint, TAU, smoother} from '../core/canvas.js';
import {validateScene, video} from './spec.js';

const pi = Math.PI;
const deg = 180 / pi;
const colors = ['#65dfc7', '#ffb979', '#b7a1ff'];

export function triangleState(input, frame) {
  const {kind, params} = validateScene(input);
  if (kind !== 'triangle-angles') throw new Error('Expected triangle-angles');
  const frames = params.seconds * video.fps;
  if (!Number.isInteger(frame) || frame < 0 || frame >= frames) throw new RangeError('Frame outside scene');
  const vertices = [[122, 552], [716, 552], [params.apexX, params.apexY]];
  // In screen coordinates the interior wedge runs clockwise from the previous edge to the next.
  const angles = vertices.map(([x,y], i) => {
    const [px,py] = vertices[(i + 2) % 3], [nx,ny] = vertices[(i + 1) % 3];
    const start = Math.atan2(py - y, px - x);
    const radians = (Math.atan2(ny - y, nx - x) - start + TAU) % TAU;
    return {start, radians, degrees: radians * deg};
  });
  // Largest remainder rounding keeps the displayed tenths additive.
  const units = angles.map(a => Math.floor(a.degrees * 10));
  const order = angles.map((a, i) => ({i, remainder: a.degrees * 10 - units[i]}))
    .sort((a,b) => b.remainder - a.remainder);
  for (const {i} of order.slice(0, 1800 - units.reduce((a,b) => a+b))) units[i]++;
  return {vertices, angles, tenths: units, progress: frame / (frames - 1), tone: params.tone};
}

function wedge(p, x, y, r, start, span, color, opacity) {
  if (span <= 0) return;
  const end = start + span;
  p.layer(opacity, () => p.path(g => {
    g.moveTo(x,y);
    g.arc(x,y,r,start,end);
    g.closePath();
  }, {fill:color}));
  p.ellipse(x, y, r, r, 0, color, 4, start, end);
}

export function drawTriangle(canvas, scene, frame) {
  const {vertices, angles, tenths, progress: t, tone} = triangleState(scene, frame);
  const p = new Paint(canvas.getContext('2d'));
  const ink = '#f1f6ff', muted = '#a7b8cd', line = '#43566e';
  const label = (text,x,y) => p.annotation(text,x,y,{size:17,track:2.4,color:muted});
  const title = (text,x,y,size) => p.text(text,x,y,{size,weight:700,color:ink,track:-1});
  p.layer(1, () => {
    p.g.setTransform(canvas.width / video.width, 0, 0, canvas.height / video.height, 0, 0);
    p.rect(0,0,1280,720,tone === 'midnight' ? '#0b1627' : '#202733');
    p.glow(360,320,560,[60,119,177,0.18]);
    for (let x=52; x<810; x+=24) for (let y=131; y<=609; y+=24) p.dot(x,y,1.1,'#334765');
    label('GEOMETRY   /   INTERIOR ANGLES',52,48);
    title('Angles of a triangle',50,105,48);
    p.rect(832,36,1,640,line);
    label('ANGLE MEASURES',882,62);
    const [a,b,c] = vertices;
    p.poly([[52,a[1]],[780,a[1]]],line,1.5,[6,7]);
    p.path(g => {g.moveTo(...a);g.lineTo(...b);g.lineTo(...c);g.closePath();},
      {fill:p.linear(0,c[1],0,a[1],[0,'#b7a1ff30'],[1,'#65dfc70a']),stroke:'#c2d1e7',width:3});
    let start = pi;
    angles.forEach(({start: edge, radians},i) => {
      const [x,y] = vertices[i], color = colors[i], letter = 'ABC'[i];
      const amount = smoother(0.01 + i * 0.14, 0.2 + i * 0.14, t);
      const r = [86,86,64][i];
      wedge(p,x,y,r,edge,radians * amount,color,0.35);
      p.dot(x,y,12,'#091624');
      p.dot(x,y,7,color);
      if (i === 2) p.ellipse(x,y,17,17,0,color,1.5);
      p.text(letter,x + [-25,25,30][i],y + [35,35,-13][i],{align:'center',size:26,weight:700,color});
      const row = 126 + i * 71;
      p.rect(882,row-24,5,27,color);
      p.text('∠' + letter,904,row,{size:31,weight:600,color});
      p.text((tenths[i]/10).toFixed(1) + '°',1220,row,{align:'right',size:39,weight:600,color:ink});
      p.rect(882,row+20,340,1,line);
      const sweep = smoother(0.43 + i * 0.115, 0.65 + i * 0.115, t);
      wedge(p,1052,517,142,start,radians*sweep,color,0.55);
      start += radians;
    });
    label('THE ANGLES TOGETHER',882,339);
    p.ellipse(1052,517,142,142,0,'#b9cce255',1,pi,TAU);
    p.poly([[884,517],[1220,517]],ink,2);
    p.dot(1052,517,5,ink);
    title('180°',882,610,70);
    p.text('One straight angle',884,655,{size:23,color:muted});
    const step = t < 0.43 ? 'Measure the three interior angles.' : 'Place the angles side by side on a straight line.';
    p.text(step,52,655,{size:26,color:ink});
    p.rect(0,715,1280*t,5,colors[0]);
  });
}
