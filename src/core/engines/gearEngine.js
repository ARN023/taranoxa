import { TAU, clamp, rgba } from '../canvas.js';

const GEAR_PALETTES = {
  antique: {
    rimLight: '#cfa35e',
    rimMid: '#825e32',
    rimDark: '#332414',
    recess: '#1d2219',
    verdigris: 'rgba(66, 120, 98, 0.28)',
    spec: [255, 228, 170],
    bevel: 'rgba(235, 198, 136, 0.52)',
    darkBevel: 'rgba(20, 14, 8, 0.7)',
  },
  patina: {
    rimLight: '#a68d5d',
    rimMid: '#5c5237',
    rimDark: '#23241c',
    recess: '#141c17',
    verdigris: 'rgba(72, 138, 114, 0.38)',
    spec: [224, 210, 168],
    bevel: 'rgba(186, 182, 138, 0.42)',
    darkBevel: 'rgba(14, 18, 14, 0.72)',
  },
  shadow: {
    rimLight: '#5a462c',
    rimMid: '#2e2316',
    rimDark: '#120e0a',
    recess: '#090806',
    verdigris: 'rgba(38, 68, 56, 0.2)',
    spec: [176, 142, 94],
    bevel: 'rgba(136, 108, 74, 0.24)',
    darkBevel: 'rgba(8, 6, 4, 0.75)',
  },
  xray: {
    rimLight: '#e8fbff',
    rimMid: '#8ad8ea',
    rimDark: '#2c6c7c',
    recess: '#14323c',
    verdigris: 'rgba(130, 224, 244, 0.24)',
    spec: [245, 254, 255],
    bevel: 'rgba(220, 250, 255, 0.72)',
    darkBevel: 'rgba(34, 86, 104, 0.55)',
  },
};

/**
 * Menggambar satu roda gigi perunggu Yunani kuno bergigi segitiga 60° (gaya Antikythera)
 * lengkap dengan kemilau logam terarah, alur bubut, paku keling jari-jari, patina verdigris,
 * opsi jarum penunjuk, dan mode radiografi 'xray'.
 */
export function drawAntiqueBronzeGear(
  p,
  {
    x,
    y,
    pitchR = 140,
    teeth = 32,
    toothDepth = 17,
    rimWidth = 26,
    spokeCount = 4,
    hubR = 34,
    arborR = 11,
    angle = 0,
    lightAngle = -0.82,
    tone = 'antique',
    alpha = 1,
    shadowOffsetX = 12,
    shadowOffsetY = 18,
    shadowAlpha = 0.56,
    pointerArm = false,
  }
) {
  if (alpha <= 0.004) return;
  const g = p.g;
  const pal = GEAR_PALETTES[tone] ?? GEAR_PALETTES.antique;
  const isXray = tone === 'xray';
  const outerR = pitchR + toothDepth * 0.48;
  const rootR = pitchR - toothDepth * 0.52;
  const innerRimR = Math.max(hubR + 10, rootR - rimWidth);

  const buildToothPath = (ctx) => {
    const step = TAU / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const a1 = a0 + step * 0.14;
      const aTip = a0 + step * 0.5;
      const a2 = a0 + step * 0.86;
      const p0x = Math.cos(a0) * rootR;
      const p0y = Math.sin(a0) * rootR;
      if (i === 0) ctx.moveTo(p0x, p0y);
      else ctx.lineTo(p0x, p0y);
      ctx.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
      ctx.lineTo(Math.cos(aTip) * outerR, Math.sin(aTip) * outerR);
      ctx.lineTo(Math.cos(a2) * rootR, Math.sin(a2) * rootR);
    }
    ctx.closePath();
  };

  p.layer(alpha, () => {
    // 1. Bayangan jatuh lembut ke lapisan bawah (nonaktif untuk radiografi xray)
    if (!isXray && shadowAlpha > 0.01) {
      g.save();
      g.translate(x + shadowOffsetX, y + shadowOffsetY);
      g.rotate(angle);
      g.fillStyle = rgba(3, 5, 8, shadowAlpha);
      g.beginPath();
      buildToothPath(g);
      if (spokeCount > 0 && innerRimR > hubR + 12) {
        const spokeSpan = TAU / spokeCount;
        const spokeHalf = clamp(15 / innerRimR, 0.08, 0.2);
        for (let s = 0; s < spokeCount; s++) {
          const sa = s * spokeSpan + spokeHalf;
          const sb = (s + 1) * spokeSpan - spokeHalf;
          if (sb <= sa + 0.04) continue;
          g.moveTo(Math.cos(sa) * innerRimR, Math.sin(sa) * innerRimR);
          g.arc(0, 0, innerRimR, sa, sb, false);
          g.lineTo(Math.cos(sb) * hubR, Math.sin(sb) * hubR);
          g.arc(0, 0, hubR, sb, sa, true);
          g.closePath();
        }
      }
      g.fill('evenodd');
      g.restore();
    }

    // 2. Badan roda gigi utama + lubang jari-jari
    g.save();
    g.translate(x, y);
    g.rotate(angle);

    const lx = Math.cos(lightAngle - angle) * outerR * 0.45;
    const ly = Math.sin(lightAngle - angle) * outerR * 0.45;
    const metalGrad = g.createRadialGradient(lx, ly, outerR * 0.08, 0, 0, outerR);
    metalGrad.addColorStop(0, pal.rimLight);
    metalGrad.addColorStop(0.54, pal.rimMid);
    metalGrad.addColorStop(0.88, pal.rimDark);
    metalGrad.addColorStop(1, isXray ? '#18424d' : '#1b140c');

    g.beginPath();
    buildToothPath(g);
    if (spokeCount > 0 && innerRimR > hubR + 12) {
      const spokeSpan = TAU / spokeCount;
      const spokeHalf = clamp(15 / innerRimR, 0.08, 0.2);
      for (let s = 0; s < spokeCount; s++) {
        const sa = s * spokeSpan + spokeHalf;
        const sb = (s + 1) * spokeSpan - spokeHalf;
        if (sb <= sa + 0.04) continue;
        g.moveTo(Math.cos(sa) * innerRimR, Math.sin(sa) * innerRimR);
        g.arc(0, 0, innerRimR, sa, sb, false);
        g.lineTo(Math.cos(sb) * hubR, Math.sin(sb) * hubR);
        g.arc(0, 0, hubR, sb, sa, true);
        g.closePath();
      }
    }
    g.fillStyle = metalGrad;
    g.fill('evenodd');

    // Alur bubut konsentris, patina verdigris, dan paku keling sambungan jari-jari
    g.save();
    g.beginPath();
    buildToothPath(g);
    g.clip();
    const midRimR = (rootR + innerRimR) * 0.5;
    p.ellipse(0, 0, midRimR, midRimR, 0, pal.verdigris, rimWidth * 0.52);
    p.ellipse(0, 0, midRimR - rimWidth * 0.16, midRimR - rimWidth * 0.16, 0, pal.darkBevel, 1.3);
    p.ellipse(0, 0, midRimR + rimWidth * 0.16, midRimR + rimWidth * 0.16, 0, pal.bevel, 1.1);
    p.ellipse(0, 0, rootR - 2.5, rootR - 2.5, 0, pal.darkBevel, 2.4);
    p.ellipse(0, 0, innerRimR + 2, innerRimR + 2, 0, pal.bevel, 1.8);

    if (spokeCount > 0 && innerRimR > hubR + 12) {
      const spokeSpan = TAU / spokeCount;
      for (let s = 0; s < spokeCount; s++) {
        const ra = s * spokeSpan;
        const rx = Math.cos(ra) * (innerRimR + rimWidth * 0.36);
        const ry = Math.sin(ra) * (innerRimR + rimWidth * 0.36);
        p.dot(rx, ry, 3.6, pal.darkBevel);
        p.dot(rx - 0.8, ry - 0.8, 2.2, pal.bevel);
      }
    }
    g.restore();

    // Tepi luar gigi dengan kilau logam terarah
    g.beginPath();
    buildToothPath(g);
    g.strokeStyle = pal.bevel;
    g.lineWidth = isXray ? 2.0 : 1.6;
    g.stroke();

    // Kilau spekular pada gigi yang menghadap sumber cahaya
    const relLight = lightAngle - angle;
    const step = TAU / teeth;
    for (let i = 0; i < teeth; i++) {
      const aTip = i * step + step * 0.5;
      const diff = Math.cos(aTip - relLight);
      if (diff > 0.35) {
        const glint = (diff - 0.35) / 0.65;
        const tx = Math.cos(aTip) * (outerR - 2);
        const ty = Math.sin(aTip) * (outerR - 2);
        p.poly(
          [
            [Math.cos(aTip - step * 0.25) * rootR, Math.sin(aTip - step * 0.25) * rootR],
            [tx, ty],
          ],
          rgba(...pal.spec, glint * (isXray ? 0.85 : 0.72)),
          2.1
        );
      }
    }

    // Poros tengah (hub + pin persegi khas pengerjaan Yunani kuno)
    const hubGrad = g.createRadialGradient(lx * 0.25, ly * 0.25, 2, 0, 0, hubR);
    hubGrad.addColorStop(0, pal.rimLight);
    hubGrad.addColorStop(0.65, pal.rimMid);
    hubGrad.addColorStop(1, pal.rimDark);
    p.path((ctx) => ctx.arc(0, 0, hubR, 0, TAU), { fill: hubGrad, stroke: pal.bevel, width: 1.5 });
    p.ellipse(0, 0, hubR * 0.68, hubR * 0.68, 0, pal.darkBevel, 1.5);

    const pinS = arborR * 1.35;
    p.path((ctx) => ctx.rect(-pinS * 0.5, -pinS * 0.5, pinS, pinS), {
      fill: isXray ? '#dcf8ff' : '#12100d',
      stroke: pal.bevel,
      width: 1.4,
    });
    p.dot(0, 0, arborR * 0.28, rgba(...pal.spec, isXray ? 0.9 : 0.35));

    // Jarum penunjuk mekanis opsional untuk roda gigi piringan utama
    if (pointerArm) {
      const armLen = outerR + 36;
      p.path(
        (ctx) => {
          ctx.moveTo(-26, -7);
          ctx.lineTo(armLen - 22, -4);
          ctx.lineTo(armLen, 0);
          ctx.lineTo(armLen - 22, 4);
          ctx.lineTo(-26, 7);
          ctx.closePath();
        },
        { fill: pal.rimLight, stroke: pal.bevel, width: 1.4 }
      );
      p.dot(0, 0, arborR * 0.95, pal.rimMid);
    }

    g.restore();
  });
}

/**
 * Merender rangkaian roda gigi yang saling mengunci secara matematis berlapis (belakang -> utama -> depan lensa).
 */
export function drawMeshedGearTrain(p, masterAngle, gearSpecs, { lightAngle = -0.82 } = {}) {
  const ordered = [...gearSpecs].sort((a, b) => (a.layer ?? 1) - (b.layer ?? 1));
  for (const spec of ordered) {
    const ratio = (spec.ratioRefTeeth ?? 36) / spec.teeth;
    const angle = (spec.phase ?? 0) + (spec.dir ?? 1) * masterAngle * ratio;
    drawAntiqueBronzeGear(p, {
      ...spec,
      angle,
      lightAngle,
    });
  }
}
