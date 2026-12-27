import * as T from 'three';

// All figures share these cross-sections in metres. A ring can be offset
// to shape the cheekbones, chin, instep, or an asymmetric fringe.
// rig.x: trunk 0, legs ±1, arms ±2, head 3. rig.y selects the fabric or prop.
export function citizenGeometry() {
  const xyz = [], parts = [], tris = [];
  function section(limb, surface, x, rings, count=8) {
    for (const [i,[y,w,d,z=0,dx=0]] of rings.entries()) {
      const start = xyz.length/3;
      for (let j=0; j<count; j++) {
        const a = 2*Math.PI*j/count;
        xyz.push(x+dx+w*Math.sin(a),y,z+d*Math.cos(a));
        parts.push(limb,surface);
        const p = start+j, q = start+(j+1)%count;
        if (i) tris.push(p-count,q-count,p,q-count,q,p);
        if (j>0 && j<count-1) {
          if (!i) tris.push(start,q,p);
          if (i===rings.length-1) tris.push(start,p,q);
        }
      }
    }
  }
  const band = (b,m,x,y,z,w,h,d,n=8) => section(b,m,x,[[y-h,w,d,z],[y+h,w,d,z]],n);
  // Tailored waist, layered collar, neck and rucksack.
  section(0,0,0,[[.867,.199,.154],[.903,.201,.156],[.977,.187,.144],[1.07,.169,.131],
    [1.14,.167,.127],[1.30,.196,.142,.013],[1.374,.202,.122],[1.401,.187,.097],[1.454,.094,.081]]);
  section(0,6,0,[[1.424,.12,.105,.009],[1.452,.099,.085],[1.475,.077,.073]],10);
  section(0,2,0,[[1.429,.067,.074],[1.553,.061,.062,.014]]);
  section(0,4,0,[[.99,.119,.061,-.131],[1.055,.154,.093,-.139],
    [1.31,.146,.079,-.141],[1.385,.097,.056,-.12]]);
  section(0,15,0,[[1.13,.107,.042,-.128],[1.309,.183,.081,-.106],
    [1.45,.154,.131,-.06],[1.492,.107,.108,-.029]]);
  // Jaw, cheeks, brow, scalp, nose, hair and accessories.
  section(3,2,0,[[1.498,.024,.042,.072],[1.519,.055,.074,.049],
    [1.565,.082,.093,.039],[1.595,.089,.103,.031],[1.622,.087,.102,.028],
    [1.645,.089,.107,.026],[1.686,.088,.101,.019],[1.73,.061,.064,.016]],12);
  section(3,2,0,[[1.566,.016,.015,.131],[1.578,.015,.019,.139],[1.623,.009,.011,.126]],6);
  section(3,3,0,[[1.544,.067,.052,-.032],[1.605,.096,.077,-.014],[1.655,.103,.119,.024],
    [1.71,.102,.127,.023],[1.749,.084,.111,.019,-.005],[1.771,.046,.074,.018,-.012]],10);
  section(3,7,0,[[1.376,.154,.127,-.027],[1.43,.156,.147,-.021],
    [1.532,.107,.10,-.019],[1.637,.112,.119,-.004],[1.705,.109,.142,.009],
    [1.754,.086,.12,.003],[1.776,.041,.069,.01]],10);
  section(3,8,0,[[1.615,.04,.057,-.109],[1.679,.065,.069,-.106],[1.727,.048,.051,-.107]]);
  section(3,9,0,[[1.66,.113,.141,.016],[1.72,.104,.128,.013],[1.761,.056,.076,.006]]);
  band(3,9,0,1.667,.133,.10,.008,.097);
  for (const d of [-1,1]) {
    section(3,2,d*.088,[[1.562,.009,.011,.012],[1.604,.017,.02,.018],[1.62,.012,.015,.021]],6);
    band(3,13,d*.039,1.611,.128,.043,.022,.011,6);
    // Jeans, sneaker, contrasting outsole.
    section(d,1,d*.089,[[.095,.066,.069],[.138,.068,.075],[.283,.076,.084,-.011],
      [.46,.069,.075,.008],[.507,.073,.082,.015],[.68,.083,.103],[.806,.09,.113],[.928,.085,.109]]);
    section(d,5,d*.089,[[.013,.066,.142,.056],[.064,.064,.137,.052],[.11,.058,.097,.016],[.132,.052,.074]]);
    band(d,17,d*.089,.018,.056,.066,.018,.141);
    // Cuffs travel with forearms. The palm is separate from the sleeve.
    section(2*d,0,.214*d,[[.883,.045,.046,0,.024*d],[.953,.047,.05,0,.022*d],
      [1.062,.057,.061,0,.019*d],[1.109,.057,.062,0,.017*d],[1.28,.071,.079,0,.003*d],
      [1.349,.073,.082,0,-.01*d],[1.389,.055,.066,0,-.032*d],[1.408,.034,.043,0,-.056*d]]);
    section(2*d,2,d*.237,[[.745,.025,.029],[.811,.035,.046],[.868,.027,.033],
      [.942,.036,.04],[1.036,.049,.052],[1.216,.051,.053]],6);
  }
  // Right hand holds a phone, cup or shopper. The left arm remains free.
  band(2,10,.224,.778,.025,.045,.076,.011,4);
  band(2,11,.22,.795,.015,.046,.069,.048);
  band(2,14,.22,.723,.015,.049,.008,.051);
  section(2,12,.29,[[.357,.073,.118],[.643,.08,.144],[.667,.074,.135]],6);
  for (const d of [-1,1]) band(2,12,.281,.737,d*.059,.009,.087,.01,4);
  const g = new T.BufferGeometry().setIndex(tris);
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('rig',new T.Float32BufferAttribute(parts,2));
  g.computeVertexNormals();
  return g;
}

// Angles are measured forward from a hanging limb. Pose upper and lower
// segments about separate pivots, then add a little shoulder roll.
const pose = `
  attribute vec2 rig;
  attribute vec3 coat, denim, skinTone;
  attribute vec4 gait, style, profile;
  varying vec3 cloth, rest;
  varying vec4 detail;
  mat2 bend(float a) {
    float s = sin(a), c = cos(a);
    return mat2(c,-s,s,c);
  }
`;

const move = `
  float joint = abs(rig.x), side = sign(rig.x), slot = rig.y;
  float cut = style.x, hair = style.y, face = style.z, bag = style.w;
  float task = profile.x, seed = profile.y, build = profile.z;
  float stepA = gait.x, stepB = gait.y, gesture = gait.z, glance = gait.w;
  bool scarf = hair == 4., bob = hair == 1., cap = hair == 3.;
  bool speaking = task == 1. || task == 9.;
  bool running = task == 7., vendor = task == 9.;
  bool sleeves = cut == 1. || cut == 2. || cut == 6. || scarf;
  bool glasses = face == 2. || face == 7.;
  float scaleX = .91+.15*build, bulk = .937+.22*build;
  float hem = cut == 2. ? -.125 : cut == 1. ? -.062 : cut == 3. ? .054 : 0.;
  float sway = .049*stepA+.017*gesture;
  vec3 hairTint = hair == 5. ? vec3(.24,.21,.18) : mix(vec3(.013,.008,.007),vec3(.087,.039,.022),fract(seed));
  vec3 accent = mix(coat*.3,denim,.29);
  vec3 ivory = vec3(.76,.69,.54);
  bool shoe = slot == 5. || slot == 17.;
  bool hide = (slot == 4. && bag != 1.) || (slot == 7. && !(scarf || bob))
    || (slot == 8. && hair != 2.) || (slot == 9. && !cap)
    || (slot == 10. && task != 2. && task != 3.) || ((slot == 11. || slot == 14.) && task != 4.)
    || (slot == 12. && task != 6.) || (slot == 13. && !glasses) || (slot == 15. && cut != 6.);
  cloth = coat;
  rest = position;
  detail = vec4(slot,cut,face,bag);
  if (slot == 1.) cloth = denim;
  if (slot == 2.) cloth = skinTone;
  if (slot == 3. || slot == 8.) cloth = hairTint;
  if (slot == 4.) cloth = mix(denim*.66,vec3(.25,.106,.04),step(.52,build));
  if (slot == 5.) cloth = fract(seed*2.)<.59 ? denim*.30 : ivory*.64;
  if (slot == 6. || slot == 15.) cloth = coat*.66;
  if (slot == 7.) cloth = bob ? hairTint : mix(denim,coat,.28);
  if (slot == 9.) cloth = cut == 3. ? ivory : denim*.7;
  if (slot == 10. || slot == 13.) cloth = vec3(.012,.018,.024);
  if (slot == 11.) cloth = vec3(.52,.22,.075);
  if (slot == 12.) cloth = mix(ivory,vec3(.62,.238,.069),step(.52,build));
  if (slot == 14. || slot == 17.) cloth = fract(seed*1.71)<.45 ? vec3(.056,.039,.029) : ivory;
  if (joint == 0.) {
    transformed.x *= scaleX;
    transformed.z *= bulk;
    if (slot == 0.) {
      float lower = 1.-smoothstep(.867,1.19,position.y);
      transformed.y += lower*hem;
      transformed.x *= 1. + lower*(cut == 2. ? .14 : .025) + (cut == 6. ? .067 : 0.);
      transformed.z *= 1.+lower*.085;
    }
    if (slot == 6. && (cut == 1. || cut == 5.)) transformed.y += .041;
  } else if (joint == 3.) {
    if (bob && slot == 7.) {
      transformed.y += .081*(1.-smoothstep(1.40,1.62,position.y));
      transformed.z -= .031;
      transformed.x *= .91;
    }
    if (slot == 3. && hair == 6.) {
      transformed.x *= 1.19;
      transformed.y += .037 + .012*sin(position.x*91.+position.z*56.);
    }
    if (slot == 3. && (hair == 0. || hair == 5.)) {
      transformed.y -= .008*smoothstep(1.67,1.747,position.y);
      transformed.z -= .006;
    }
    transformed.x *= .92+.027*face;
    transformed.y = 1.521 + (transformed.y-1.51)*(.93+.022*mod(face*3.,7.));
    float pitch = task == 2. ? -.49 : task == 5. ? -.21 : .026*glance;
    if (speaking) pitch += .095*gesture;
    transformed.yz = vec2(1.52,.012) + bend(pitch)*(transformed.yz-vec2(1.52,.012));
    transformed.xz = bend((speaking ? .23 : .32)*glance + (task == 2. ? .21 : 0.))*transformed.xz;
    transformed.x -= .036*gesture*(task == 3. ? 1. : .21);
  } else if (joint == 1.) {
    float width = cut == 3. ? .81 : cut == 0. || cut == 6. ? 1.18 : 1.;
    if (!shoe) {
      transformed.x = side*.089+(transformed.x-side*.089)*mix(width,.96,smoothstep(.55,.83,position.y));
      transformed.z *= mix(width,1.,smoothstep(.4,.85,position.y));
    }
    float swing = side*stepA, lift = max(0.,-side*stepB);
    float leg = .35*swing, knee = (.45+(running ? .22 : 0.))*lift;
    float ankle = 1.-smoothstep(.10,.49,position.y);
    transformed.z += (.925-position.y)*leg - .42*knee*ankle;
    transformed.y += ankle*(.11*lift+.013*swing*swing);
    if (shoe) transformed.y += lift*.28*(position.z+.05);
    transformed.x *= .94+.09*build;
  } else {
    // Each prop follows the same forearm as the fingers.
    if (slot == 2. && position.y>.879) {
      float cuff = sleeves ? .65 : .86;
      transformed.x = side*.232+(transformed.x-side*.232)*cuff;
      transformed.z *= cuff;
    }
    if (!sleeves && slot == 0.) {
      transformed.y = 1.16+(position.y-.883)*.43;
      transformed.y += smoothstep(1.1,1.4,position.y)*.039;
      transformed.x += side*.006;
    }
    float upper = -.38*stepA*side + .076*gesture - .048;
    float lower = .31 + .10*glance;
    float inward = 0.;
    if (running) { upper += .13; lower = 1.1; }
    if (side > 0.) {
      if (speaking) {
        upper = .36+.22*gesture;
        lower = 1.25+.4*glance;
        inward = .20+.29*glance;
      }
      if (task == 2.) { upper = .24; lower = 2.09+.04*gesture; inward = .49; }
      if (task == 3.) { upper = 1.05; lower = 2.72; inward = .30; }
      if (task == 4.) { upper = .13; lower = 1.52+.17*gesture; }
      if (task == 5.) { upper = 1.05+.21*glance; lower = .61+.20*gesture; }
      if (task == 6.) { upper *= .34; lower = .07; transformed.x += .023; }
    } else if (vendor) {
      upper = .44-.12*gesture; lower = .92; inward = .28;
    }
    vec2 shoulder = vec2(1.382,0.);
    vec2 elbow = vec2(1.078,0.);
    vec2 wrist = vec2(.811,0.);
    bool prop = slot >= 10.;
    vec2 arm = prop ? wrist : transformed.yz;
    float forearm = prop ? 1. : 1.-smoothstep(1.045,1.113,arm.x);
    arm = mix(arm,elbow+bend(lower)*(arm-elbow),forearm);
    arm = shoulder + bend(upper)*(arm-shoulder);
    transformed.x -= side*inward*forearm*(1.09-(prop ? .811 : transformed.y));
    transformed.yz = arm;
    if (prop) {
      vec2 off = position.yz-wrist;
      if (slot == 10.) off = bend(task == 3. ? 3.14 : 2.86)*off;
      if (slot == 11. || slot == 14.) off = -off;
      transformed.yz += off;
    }
    transformed.x *= scaleX;
  }
  if (joint != 1.) {
    transformed.xz = bend(sway)*transformed.xz;
    transformed.x += .019*stepB + .01*glance;
    transformed.y -= stepA*.014*side*float(joint == 2.);
    transformed.y += .021*abs(stepA) + .005*glance;
  }
  if (hide) transformed = vec3(0.,1.2,0.);
`;

const finish = `
  vec3 base = cloth;
  float slot = detail.x, cut = detail.y, face = detail.z, bag = detail.w;
  float x = abs(rest.x), y = rest.y, z = rest.z;
  if (slot == 0.) {
    float fold = sin(75.*y+23.*rest.x+face*2.) + .48*cos(56.*y-34.*rest.x);
    base *= .83+.062*fold;
    base *= .77+.23*smoothstep(.84,1.38,y);
    if (y<.888) base *= .63;
    if (cut == 1. && z>.087) {
      // Unbuttoned overshirt with a pale inner layer.
      float opening = .038 + smoothstep(1.25,1.48,y)*.048;
      if (x<opening) base = vec3(.77,.70,.55);
      else if (x<opening+.012) base*=.48;
    }
    if (cut == 3.) {
      if (y>1.215 && y<1.30) base = vec3(.71,.68,.58);
      if (x>.253) base = vec3(.065,.071,.089);
    }
    if (cut == 4.) {
      // Wax-resist inspired diamond and leaf motifs, antialiased at distance.
      vec2 p = vec2(rest.x+z*.45,y)*13.;
      float value = dot(abs(fract(p)-.5),vec2(1.));
      float d = abs(value-.38);
      float aa = max(.02,fwidth(value));
      float pattern = 1.-smoothstep(.046,.046+aa,d);
      base = mix(base*.72,vec3(.75,.41,.12),pattern*.81);
    }
    if (cut == 5.) {
      if (abs(fract(y*13.)-.5)<.071 || abs(fract((rest.x+z)*12.)-.5)<.045) base *= .48;
      if (z>.1 && x<.009) base*=.55;
    }
    if (cut == 6. && z>.105 && y<1.112 && x<.079+.38*(1.11-y)) base*=.71;
    if (cut == 7. && z>.055 && (y<1.1 || (y<1.34 && x<.108) || abs(x-.079)<.019)) base=vec3(.108,.049,.025);
    if (bag == 1. && abs(x-.111)<.017 && y>1.12) base = vec3(.039,.031,.027);
    if (bag == 2. && abs(rest.x+.53*(y-1.22))<.018) base = vec3(.034,.021,.016);
  } else if (slot == 1.) {
    base *= .82+.038*sin(y*62.+x*17.+rest.z*20.);
    if (y<.139) base *= .63;
    if (cut == 3. && x>.151) base=vec3(.56,.55,.53);
  } else if (slot == 2. && y>1.485 && z>.075) {
    float weight = mod(face,3.);
    float dx = x-(.034+.002*weight);
    float dy = y-1.61-(weight-1.)*.003;
    float socket = length(vec2(dx,dy*1.35));
    base *= .59 + .41*smoothstep(.013,.034,socket);
    if (length(vec2(dx,dy*2.4))<.014) base *= .108;
    if (abs(dy-.016+dx*.16)<.004 && abs(dx)<.021) base *= .29;
    if (abs(y-1.539-x*.075)<.004 && x<.022+weight*.003) base*=vec3(.59,.25,.2);
    base *= .66+.34*smoothstep(1.485,1.568,y);
    base *= .8+.2*smoothstep(.08,.126,z);
    if ((face == 3. || face == 6.) && y<1.529+.31*x) base*=.25;
    if (face == 6. && y>1.55 && y<1.564 && x<.031) base*=.19;
  } else if (slot == 4.) {
    if (y<1.18 && x<.103) base*=.65;
    if (abs(y-1.164)<.007) base+=vec3(.28);
  } else if (slot == 12.) {
    if (y<.43) base*=.66;
  } else if (slot == 13.) {
    if (y>1.617) base+=vec3(.09,.11,.12);
  }
  diffuseColor.rgb *= base;
`;

export function citizenMaterial() {
  const mat = new T.MeshLambertMaterial();
  mat.customProgramCacheKey = () => 'street-figures-2';
  mat.onBeforeCompile = shader => {
    shader.vertexShader = pose + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n'+move);
    shader.fragmentShader = 'varying vec3 cloth, rest; varying vec4 detail;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n'+finish);
  };
  return mat;
}
