// Numeric expression trees only. No property access, parsing source text or callbacks.
const unary = {sin:Math.sin,cos:Math.cos,tan:Math.tan,sqrt:Math.sqrt,abs:Math.abs,
  floor:Math.floor,ceil:Math.ceil,round:Math.round,exp:Math.exp,log:Math.log,neg:x=>-x};
const binary = {'+':(x,y)=>x+y,'-':(x,y)=>x-y,'*':(x,y)=>x*y,'/':(x,y)=>x/y,
  pow:Math.pow,min:Math.min,max:Math.max,atan2:Math.atan2,mod:(x,y)=>x%y};
const ternary = {clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),mix:(x,y,f)=>x+(y-x)*f};
const operations = {...unary,...binary,...ternary};
export const arities = Object.freeze(Object.fromEntries(Object.keys(operations).map(name=>
  [name,Object.hasOwn(unary,name)?1:Object.hasOwn(binary,name)?2:3])));
export const easings = ['linear','smooth','in','out','step',
  'backIn','backOut','backInOut','elasticOut','bounceOut','spring'];
// These leave the range between two keys, so a sampler may need to clamp them.
const overshooting = new Set(['backIn','backOut','backInOut','elasticOut','spring']);

const overshoot = 1.70158;
function bounce(p) {
  const n=7.5625,d=2.75;
  if (p<1/d) return n*p*p;
  if (p<2/d) {p-=1.5/d; return n*p*p+.75;}
  if (p<2.5/d) {p-=2.25/d; return n*p*p+.9375;}
  p-=2.625/d; return n*p*p+.984375;
}
// Damped spring in closed form, so a frame never depends on an earlier one.
const settle = p => 1-Math.exp(-8*p)*(Math.cos(4*Math.PI*p)+2/Math.PI*Math.sin(4*Math.PI*p));
// CSS cubic-bezier: solve x(t)=p by bisection, then read y(t).
function bezier(p,x1,y1,x2,y2) {
  const at=(t,a,b)=>(((1+3*a-3*b)*t+(3*b-6*a))*t+3*a)*t;
  let lo=0,hi=1;
  for (let i=0;i<30;i++) {
    const mid=(lo+hi)/2;
    if (at(mid,x1,x2)<p) lo=mid; else hi=mid;
  }
  return at((lo+hi)/2,y1,y2);
}
// Every curve maps 0 to 0 and 1 to 1. p is the position between two keys.
export function curve(ease,p) {
  if (p<=0) return 0;
  if (p>=1) return 1;
  if (Array.isArray(ease)) return bezier(p,...ease.slice(1));
  const c=overshoot;
  switch (ease) {
    case 'smooth': return p*p*(3-2*p);
    case 'in': return p*p;
    case 'out': return 1-(1-p)**2;
    case 'step': return 0;
    case 'backIn': return (c+1)*p*p*p-c*p*p;
    case 'backOut': return 1+(c+1)*(p-1)**3+c*(p-1)**2;
    case 'backInOut': {
      const k=c*1.525,q=2*p;
      return p<.5 ? q*q*((k+1)*q-k)/2 : ((q-2)**2*((k+1)*(q-2)+k)+2)/2;
    }
    case 'elasticOut': return 2**(-10*p)*Math.sin((p*10-.75)*2*Math.PI/3)+1;
    case 'bounceOut': return bounce(p);
    case 'spring': return settle(p)/settle(1);
    default: return p;
  }
}

export function validEase(ease) {
  if (typeof ease==='string') return easings.includes(ease);
  return Array.isArray(ease) && ease.length===5 && ease[0]==='bezier' &&
    ease.slice(1).every((v,i)=>Number.isFinite(v) && (i%2 ? v>=-2&&v<=3 : v>=0&&v<=1));
}

// True when an expression can leave its key range. wild names bindings that can.
export function overshoots(expr,wild) {
  if (typeof expr==='string') return !!wild?.has(expr);
  if (Array.isArray(expr)) return expr.slice(1).some(arg=>overshoots(arg,wild));
  if (!expr || typeof expr!=='object') return false;
  const {ease,keys}=expr;
  if (!keys) return false;
  return Array.isArray(ease) ? [ease[2],ease[4]].some(v=>v<0||v>1) : overshooting.has(ease);
}

export function bounded(n) {
  if (!Number.isFinite(n) || Math.abs(n)>1e6) throw new Error('Nonfinite or out of range graph number');
  return n;
}

export function checkExpression(expr, variables, depth=0) {
  if (depth>16) throw new Error('Expression depth limit');
  if (typeof expr==='number') {bounded(expr); return 1;}
  if (typeof expr==='string' && variables.has(expr)) return 1;
  if (Array.isArray(expr)) {
    const [op,...args]=expr;
    if (typeof op!=='string' || !Object.hasOwn(arities,op) || args.length!==arities[op]) {
      throw new Error('Invalid operation or arity');
    }
    return 1+args.reduce((cost,arg)=>cost+checkExpression(arg,variables,depth+1),0);
  }
  if (expr && Object.getPrototypeOf(expr)===Object.prototype &&
      Object.keys(expr).every(k=>k==='keys'||k==='ease') &&
      (!Object.hasOwn(expr,'ease') || validEase(expr.ease)) &&
      Array.isArray(expr.keys) && expr.keys.length>=2 && expr.keys.length<=32) {
    let previous=-1;
    for (const pair of expr.keys) {
      if (!Array.isArray(pair) || pair.length!==2 || bounded(pair[0])<0 || pair[0]>1 || pair[0]<=previous) {
        throw new Error('Expected increasing normalized keys');
      }
      previous=pair[0];
      bounded(pair[1]);
    }
    return expr.keys.length;
  }
  throw new Error('Invalid numeric expression or unknown variable');
}

export function evaluate(expr, env) {
  if (typeof expr==='number') return expr;
  if (typeof expr==='string') return bounded(env[expr]);
  if (Array.isArray(expr)) {
    const fn=operations[expr[0]];
    const x=evaluate(expr[1],env);
    if (expr.length===2) return bounded(fn(x));
    const y=evaluate(expr[2],env);
    return bounded(expr.length===3?fn(x,y):fn(x,y,evaluate(expr[3],env)));
  }
  const {keys,ease}=expr;
  if (env.u<=keys[0][0]) return keys[0][1];
  for (let j=1;j<keys.length;j++) {
    const [end,to]=keys[j];
    if (env.u>=end) continue;
    const [start,from]=keys[j-1];
    return bounded(from+(to-from)*curve(ease,(env.u-start)/(end-start)));
  }
  return keys.at(-1)[1];
}

// 32-bit integer hash, stable for a given seed, node path and instance.
export function random(seed) {
  let h=Math.imul(seed^(seed>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
