// Numeric expression trees only. No property access, parsing source text or callbacks.
const unary = {sin:Math.sin,cos:Math.cos,tan:Math.tan,sqrt:Math.sqrt,abs:Math.abs,
  floor:Math.floor,ceil:Math.ceil,round:Math.round,exp:Math.exp,log:Math.log,neg:x=>-x};
const binary = {'+':(x,y)=>x+y,'-':(x,y)=>x-y,'*':(x,y)=>x*y,'/':(x,y)=>x/y,
  pow:Math.pow,min:Math.min,max:Math.max,atan2:Math.atan2,mod:(x,y)=>x%y};
const ternary = {clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),mix:(x,y,f)=>x+(y-x)*f};
const operations = {...unary,...binary,...ternary};
export const arities = Object.freeze(Object.fromEntries(Object.keys(operations).map(name=>
  [name,Object.hasOwn(unary,name)?1:Object.hasOwn(binary,name)?2:3])));
export const easings = ['linear','smooth','in','out','step'];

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
      (!Object.hasOwn(expr,'ease') || easings.includes(expr.ease)) &&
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
    let p=(env.u-start)/(end-start);
    if (ease==='smooth') p=p*p*(3-2*p);
    if (ease==='in') p*=p;
    if (ease==='out') p=1-(1-p)**2;
    if (ease==='step') p=0;
    return bounded(from+(to-from)*p);
  }
  return keys.at(-1)[1];
}

// 32-bit integer hash, stable for a given seed, node path and instance.
export function random(seed) {
  let h=Math.imul(seed^(seed>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
