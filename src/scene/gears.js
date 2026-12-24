import {Paint, TAU} from '../core/canvas.js';
import {drawMeshedGearTrain} from '../core/engines/gearEngine.js';
import {validateScene, video} from './spec.js';

export function gearState(input, frame) {
  const {kind, params} = validateScene(input);
  if (kind !== 'gear-pair') throw new Error('Expected gear-pair');
  const {driver, follower, rpm, seconds, tone} = params;
  if (!Number.isInteger(frame) || frame < 0 || frame >= seconds * video.fps) {
    throw new RangeError('Frame outside scene');
  }
  const unit = 330 / (driver + follower);
  const turns = rpm * frame / (60 * video.fps);
  const pair = [driver, follower].map((teeth, i) => {
    const pitchR = unit * teeth;
    // At contact the follower presents a tooth tip to the driver's valley.
    const phase = i === 0 || teeth % 2 === 1 ? 0 : Math.PI / teeth;
    return {
      x: 90 + unit * driver + i * 330, y: 356, pitchR, teeth, phase, tone,
      ratioRefTeeth: driver, dir: i ? -1 : 1,
      toothDepth: unit * 2, rimWidth: pitchR * 0.2, hubR: pitchR * 0.24, arborR: pitchR * 0.08,
      shadowOffsetX: 3, shadowOffsetY: 6,
    };
  });
  return {pair, turns, ratio: driver / follower, params};
}

export function drawFrame(canvas, scene, frame) {
  const {pair, turns, ratio, params} = gearState(scene, frame);
  const p = new Paint(canvas.getContext('2d'));
  const {width, height} = video;
  const angle = turns * TAU;
  const gold = '#f9c573', mint = '#7fe4dc', muted = '#a1b4be';
  const label = (text, x, y, color = muted) => p.annotation(text, x, y, {color, size: 18, track: 2});
  p.layer(1, () => {
    p.g.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    p.rect(0, 0, width, height, p.linear(0, 0, width, height, [0,'#172936'], [1,'#080f17']));
    p.glow(390, 340, 500, [68, 123, 135, 0.23]);
    for (let x = 60; x <= 780; x += 24) {
      for (let y = 104; y <= 608; y += 24) p.dot(x, y, 1, '#39505a');
    }
    label('MECHANICS     /     EXTERNAL GEARS', 54, 54);
    label('01    /    SPEED', 858, 54, mint);
    p.rect(810, 38, 1, 638, '#374754');
    drawMeshedGearTrain(p, angle, pair);
    pair.forEach(({x, y, pitchR}, i) => {
      const a = -Math.PI / 2 + (i ? -ratio : 1) * angle;
      const color = i ? mint : gold;
      const dx = Math.cos(a), dy = Math.sin(a);
      p.poly([[x,y],[x + pitchR * 0.8 * dx, y + pitchR * 0.8 * dy]], color, 3);
      p.dot(x + pitchR * 0.8 * dx, y + pitchR * 0.8 * dy, 7, color);
      p.dot(x, y, 5, color);
    });
    label('DRIVER   /   ' + params.driver + ' TEETH', 54, 664, gold);
    label('FOLLOWER   /   ' + params.follower + ' TEETH', 482, 664, mint);
    p.text('Speed ratio', 855, 154, {size: 54, weight: 700, track: -1});
    const relation = Number(ratio.toFixed(2)) === ratio ? ' = ' : ' ≈ ';
    p.text(params.driver + ' ÷ ' + params.follower + relation + ratio.toFixed(2), 858, 211, {size: 34});
    for (const i of [0, 1]) {
      const y = 274 + 135 * i, color = i ? mint : gold;
      label(i ? 'COUNTERCLOCKWISE' : 'CLOCKWISE', 858, y, color);
      p.text((params.rpm * (i ? ratio : 1)).toFixed(1) + ' rpm', 856, y + 58, {size: 49, color});
    }
    p.rect(858, 518, 350, 1, '#374754');
    label('ROTATIONS', 858, 573);
    p.text(turns.toFixed(2), 858, 641, {size: 46, color: gold});
    p.text((turns * ratio).toFixed(2), 1040, 641, {size: 46, color: mint});
    p.rect(0, height - 5, width * (frame + 1) / (params.seconds * video.fps), 5, mint);
  });
}
