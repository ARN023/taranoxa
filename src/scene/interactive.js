import {drawFrame} from './draw.js';
import {parameterGuide, validateScene, video} from './spec.js';
import {triangleState} from './triangle.js';

export function mount(input) {
  const base = validateScene(input);
  const scene = structuredClone(base);
  const last = scene.params.seconds * video.fps - 1;
  const canvas = document.querySelector('canvas');
  const timeline = document.querySelector('#time');
  const play = document.querySelector('#play');
  const controls = document.querySelector('#controls');
  const output = document.querySelector('output');
  timeline.max = timeline.value = last;
  let animation = null;
  function draw() {
    const frame = Number(timeline.value);
    drawFrame(canvas, scene, frame);
    document.querySelector('#save').disabled = !Object.keys(scene.params).some(k => scene.params[k] !== base.params[k]);
    if (scene.kind === 'triangle-angles') {
      const {tenths} = triangleState(scene, frame);
      output.textContent = tenths.map(v => (v/10).toFixed(1) + '°').join(' + ') + ' = 180°';
    } else {
      output.textContent = 'Speed ratio × ' + (scene.params.driver / scene.params.follower).toFixed(2);
    }
  }
  function stop() {
    cancelAnimationFrame(animation);
    animation = null;
    play.textContent = Number(timeline.value) === last ? 'Replay' : 'Play';
  }
  play.onclick = () => {
    if (animation !== null) return stop();
    if (Number(timeline.value) === last) timeline.value = 0;
    const start = performance.now() - Number(timeline.value) * 1000 / video.fps;
    const tick = now => {
      timeline.value = Math.min(last, Math.floor((now-start) * video.fps / 1000));
      draw();
      if (Number(timeline.value) === last) stop();
      else animation = requestAnimationFrame(tick);
    };
    play.textContent = 'Pause';
    animation = requestAnimationFrame(tick);
  };
  timeline.oninput = () => { stop(); draw(); };

  const limits = parameterGuide(base.kind).integerRangesInclusive;
  const names = {apexX:'Vertex C · horizontal', apexY:'Vertex C · vertical', driver:'Driver teeth', follower:'Follower teeth', rpm:'Driver rpm'};
  const sliders = new Map();
  for (const [key,[min,max]] of Object.entries(limits)) {
    if (key === 'seconds') continue;
    const label = document.createElement('label');
    const input = document.createElement('input');
    const value = document.createElement('b');
    label.append(names[key], value, input);
    input.type = 'range';
    input.id = key;
    input.min = min;
    input.max = max;
    input.oninput = () => update(key, Number(input.value));
    sliders.set(key, {input, value});
    controls.append(label);
  }
  function update(key, number) {
    const {input, value} = sliders.get(key);
    input.value = Math.round(number);
    scene.params[key] = Number(input.value);
    value.textContent = input.value;
    draw();
  }
  function reset() {
    timeline.value = last;
    stop();
    for (const key of sliders.keys()) update(key, base.params[key]);
  }
  document.querySelector('#reset').onclick = reset;
  if (scene.kind === 'triangle-angles') {
    canvas.style.cursor = 'crosshair';
    canvas.style.touchAction = 'none';
    const position = event => {
      const rect = canvas.getBoundingClientRect();
      return [(event.clientX-rect.left)*canvas.width/rect.width, (event.clientY-rect.top)*canvas.height/rect.height];
    };
    canvas.onpointerdown = event => {
      const [x,y] = position(event);
      if (x > 805 || y < 112 || y > 560 || !event.isPrimary) return;
      canvas.setPointerCapture(event.pointerId);
      canvas.onpointermove(event);
    };
    canvas.onpointermove = event => {
      if (!canvas.hasPointerCapture(event.pointerId)) return;
      const [x,y] = position(event);
      update('apexX', x);
      update('apexY', y);
    };
  }
  document.querySelector('#save').onclick = () => {
    const a = document.createElement('a');
    const {params} = scene;
    const set = Object.fromEntries(Object.entries(params).filter(([key,v]) => v !== base.params[key]));
    if (Object.keys(set).length === 0) return;
    const patch = {version: 1, base: document.body.dataset.revision, set};
    a.href = URL.createObjectURL(new Blob([JSON.stringify(patch,null,2) + '\n'], {type:'application/json'}));
    a.download = scene.kind + '.patch.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  reset();
}
