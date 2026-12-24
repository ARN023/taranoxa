import {drawGraph,installResource} from './draw.js';
import {validateScene,video} from '../scene/spec.js';

const byId = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const play = byId('play'), time = byId('time'), reset = byId('reset'), save = byId('save');
const frameLabel = byId('frame'), status = byId('status');

function failure(error) {
  save.disabled = true;
  status.dataset.error = '';
  status.textContent = 'Preview error · ' + error.message;
}

async function start() {
  const data = byId('graph-data');
  const {scene,resources} = JSON.parse(data.textContent);
  data.remove();
  for (const [hash,kind,base64] of resources) await installResource(hash,kind,base64);
  resources.length = 0;
  const base = {...scene.params};
  const last = video.fps * scene.params.seconds - 1;
  time.max = last;
  const sliders = new Map();
  let animation = null;
  function changes() {
    return Object.fromEntries(Object.entries(scene.params).filter(([key,value])=>base[key]!==value));
  }
  function stop() {
    cancelAnimationFrame(animation);
    animation = null;
    play.textContent = Number(time.value) === last ? 'Replay' : 'Play';
  }
  function draw() {
    const frame = Number(time.value);
    frameLabel.textContent = 'Frame ' + frame + ' / ' + last;
    try {
      drawGraph(canvas,scene,frame);
      save.disabled = !Object.keys(changes()).length;
      delete status.dataset.error;
      status.textContent = save.disabled ? 'Original scene' : 'Unsaved changes';
    } catch (error) {
      stop();
      failure(error);
    }
  }
  play.onclick = () => {
    if (animation !== null) return stop();
    if (Number(time.value) === last) time.value = 0;
    const origin = performance.now() - Number(time.value) * 1000 / video.fps;
    function tick(now) {
      const frame = Math.min(last,Math.max(0,Math.floor((now-origin)*video.fps/1000)));
      if (Number(time.value) !== frame) {
        time.value = frame;
        draw();
      }
      if (frame === last) stop();
      if (animation !== null) animation = requestAnimationFrame(tick);
    }
    play.textContent = 'Pause';
    animation = requestAnimationFrame(tick);
    draw();
  };
  time.oninput = () => { stop(); draw(); };
  for (const [key,[min,max,step]] of Object.entries(scene.graph.controls ?? {})) {
    const label = document.createElement('label');
    const row = document.createElement('span');
    const value = document.createElement('b');
    const input = document.createElement('input');
    const title = key.replace(/([a-z])([A-Z])/g,'$1 $2').replaceAll('_',' ');
    row.append(title[0].toUpperCase()+title.slice(1),value);
    Object.assign(input,{type:'range',min,max,step,id:'param-'+key});
    input.dataset.param = key;
    input.setAttribute('aria-label',title);
    input.oninput = () => {
      scene.params[key] = input.valueAsNumber;
      value.textContent = input.value;
      draw();
    };
    label.append(row,input);
    sliders.set(key,{input,value});
    byId('controls').append(label);
  }
  reset.onclick = () => {
    time.value = 0;
    stop();
    Object.assign(scene.params,base);
    for (const [key,{input,value}] of sliders) {
      input.value = base[key];
      value.textContent = base[key];
    }
    draw();
  };
  save.onclick = () => {
    const set = changes();
    if (!Object.keys(set).length) return;
    try {
      validateScene(scene);
      const patch = {version:1,base:document.body.dataset.revision,set};
      const blob = new Blob([JSON.stringify(patch,null,2)+'\n'],{type:'application/json'});
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'graph.patch.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),1000);
      status.textContent = 'Patch exported';
    } catch (error) {
      failure(error);
    }
  };
  if (!sliders.size) save.hidden = true;
  play.disabled = time.disabled = reset.disabled = false;
  reset.onclick();
  document.body.dataset.ready = 'true';
}

start().catch(failure);
