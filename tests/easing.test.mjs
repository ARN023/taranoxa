import test from 'node:test';
import assert from 'node:assert/strict';
import {checkExpression,curve,easings,evaluate,overshoots,validEase} from '../src/graph/expression.js';
import {animate} from '../src/graph/layout.js';
import {validateGraph} from '../src/graph/schema.js';
import {sampleGraph} from '../src/graph/sample.js';

const close=(actual,expected,tolerance=1e-6)=>assert.ok(Math.abs(actual-expected)<=tolerance,actual+' != '+expected);
const scene=(node,bindings)=>validateGraph({kind:'graph',version:1,params:{seconds:1},graph:{version:1,seed:1,
  background:'#000000',...(bindings?{bindings}:{}),layers:[{space:'2d',nodes:[node]}]}});
const dot=extra=>({type:'circle',x:100,y:100,radius:20,...extra});
const ramp=(ease,from=0,to=1)=>({keys:[[0,from],[1,to]],ease});

test('every named ease starts at the first key and ends at the second', () => {
  for (const ease of easings) {
    assert.equal(curve(ease,0),0,ease);
    assert.equal(curve(ease,1),1,ease);
    assert.equal(checkExpression(ramp(ease),new Set()),2);
  }
});

test('earlier curves keep their exact values', () => {
  const p=.3;
  assert.equal(curve('linear',p),p);
  assert.equal(curve(undefined,p),p);
  assert.equal(curve('smooth',p),p*p*(3-2*p));
  assert.equal(curve('in',p),p*p);
  assert.equal(curve('out',p),1-(1-p)**2);
  assert.equal(curve('step',p),0);
});

test('new curves match reference values', () => {
  close(curve('backIn',.5),-.0876975,1e-6);
  close(curve('backOut',.5),1.0876975,1e-6);
  close(curve('backInOut',.5),.5);
  close(curve('bounceOut',.5),.765625);
  close(curve('elasticOut',.5),1.015625);
  // CSS "ease" is cubic-bezier(.25,.1,.25,1); browsers report 0.8024 halfway.
  close(curve(['bezier',.25,.1,.25,1],.5),.8024,1e-3);
  close(curve(['bezier',.3,.3,.7,.7],.37),.37,1e-6);
  assert.ok(Array.from({length:99},(_,i)=>curve('spring',(i+1)/100)).some(v=>v>1.05));
});

test('invalid eases are rejected', () => {
  for (const ease of ['bounce','',null,['bezier',1.2,0,.5,1],['bezier',0,0,1],['bezier',0,4,1,1],
    ['bezier',0,'1',1,1],['cubic',0,0,1,1]]) {
    assert.equal(validEase(ease),false,JSON.stringify(ease));
    assert.throws(()=>checkExpression({keys:[[0,0],[1,1]],ease},new Set()));
  }
});

test('an overshooting ease is clamped on bounded properties only', () => {
  const faded=scene(dot({opacity:ramp('backOut'),x:ramp('backOut')}));
  const [node]=sampleGraph(faded,20)[0].nodes;
  assert.equal(node.opacity,1);
  assert.ok(node.x>1);
  const [early]=sampleGraph(scene(dot({radius:ramp('backIn',0,40)})),4)[0].nodes;
  assert.equal(early.radius,0);
  const [bound]=sampleGraph(scene(dot({opacity:'pop'}),[['pop',ramp('spring')]]),20)[0].nodes;
  assert.ok(bound.opacity<=1);
});

test('other out of range values still fail', () => {
  assert.equal(overshoots(ramp('smooth'),new Set()),false);
  assert.equal(overshoots(ramp(['bezier',.2,0,.8,1]),new Set()),false);
  assert.equal(overshoots(ramp(['bezier',.3,1.6,.7,1]),new Set()),true);
  assert.throws(()=>sampleGraph(scene(dot({opacity:ramp('smooth',0,2)})),29),/out of range: opacity/);
});

test('grow takes an ease and is unchanged without one', () => {
  const plain={sx:1,sy:1},eased={sx:1,sy:1};
  animate(plain,{type:'grow'},'2d');
  animate(eased,{type:'grow',ease:'backIn'},'2d');
  assert.deepEqual(plain.sx,['+',.001,['*',.999,{keys:[[0,0],[.6,1]],ease:'smooth'}]]);
  assert.ok(evaluate(eased.sx,{u:.1})>=.001);
});
