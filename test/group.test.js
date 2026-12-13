import { test } from 'node:test';
import assert from 'node:assert/strict';
import {analyze, schedule} from '../docs/optimizer.js';
import {encode, decode, examples, fresh} from '../docs/state.js';

test('the example has a 4-point price for raising the minimum from 5 to 20', () => {
  const group = analyze(examples[0]);
  assert.equal(group.combinations, 56);
  assert.deepEqual(group.average.totals, [25,25,25,25,5]);
  assert.deepEqual(group.floor.totals, [20,20,20,20,20]);
  assert.deepEqual(group.frontier.map(p => [p.cost, p.minimum]), [[0,5],[1,9],[2,13],[3,17],[4,20]]);
  assert.deepEqual(group.frontier.at(-1).totals, [20,20,21,20,20]);
});
test('hard vetoes exclude meals before either objective is evaluated', () => {
  const group = analyze(examples[0],true);
  assert.equal(group.frontier.at(-1).sum,100);
  assert.ok(group.frontier.every(p => !p.counts[0] && !p.counts[3]));
  assert.equal(analyze([[1,2,1,5],[4,1,4,1]],true),null);
});
test('perfect agreement, malformed ballots and ties', () => {
  assert.equal(analyze(examples[2]).average.sum,125);
  assert.deepEqual(analyze([[4,4,4,4],[4,4,4,4]]).average.counts,[5,0,0,0]);
  for (const bad of [null,[],[[2],[1]],[[1,2,3,4],[2,3,4,6]],[[0,1,2,3],[2,3,3,3]]]) {
    assert.throws(() => analyze(bad));
  }
});
test('link round trips, rejects malformed values and invalid slider positions', () => {
  for (const state of [fresh(), {...fresh(),veto:true,mode:'floor'}, {...fresh(),mode:'week',step:2}]) {
    assert.deepEqual(decode(encode(state)),state);
  }
  for (const hash of ['#bad','#v1.1234.week.2',encode(fresh()).replace('best','99'), '#<script>']) {
    assert.equal(decode(hash),null);
  }
});
// Independent oracle: score all 1,024 ordered schedules, including repeats.
test('frontier equals exhaustive search on 100 seeded groups, with and without vetoes', () => {
  let seed = 2349;
  const next = () => (seed = (seed * 48271) % 2147483647) % 5 + 1;
  for (let trial=0;trial<100;trial++) {
    const scores=Array.from({length:5},()=>Array.from({length:4},next));
    for (const veto of [false,true]) {
      const best=new Map();
      for (let code=0;code<1024;code++) {
        const menu=Array.from({length:5},(_,d)=>(code >> (2*d)) & 3);
        if (veto && scores.some(row=>menu.some(m=>row[m]===1))) continue;
        const points=scores.map(row=>menu.reduce((total,m)=>total+row[m],0));
        const sum=points.reduce((a,b)=>a+b,0);
        best.set(sum,Math.max(best.get(sum)??0,Math.min(...points)));
      }
      const result=analyze(scores,veto);
      if (!best.size) { assert.equal(result,null);continue; }
      let floor=0;
      const truth=[...best.entries()].sort(([a],[b])=>b-a).filter(([,low])=>{
        if (low<=floor) return false;
        floor=low;
        return true;
      });
      assert.deepEqual(result.frontier.map(p=>[p.sum,p.minimum]),truth);
      for (const p of result.frontier) {
        const days=schedule(p.counts);
        assert.equal(days.length,5);
        assert.deepEqual(scores.map(row=>days.reduce((n,m)=>n+row[m],0)),p.totals);
      }
    }
  }
});

test('a weekly minimum of 20 can still include two individual ratings of 1', () => {
  const scores = examples[0];
  function summarize(veto) {
    const plan = analyze(scores, veto).frontier.at(-1);
    const ones = scores.flatMap(row => schedule(plan.counts).map(i => row[i]))
      .filter(score => score === 1).length;
    return [plan.sum, plan.minimum, ones];
  }
  assert.deepEqual(summarize(false), [101, 20, 2]);
  assert.deepEqual(summarize(true), [100, 20, 0]);
});

test('changing the order of voters preserves the set of optimal tradeoffs', () => {
  for (const group of examples) {
    for (const veto of [true, false]) {
      const frontier = rows => analyze(rows, veto)?.frontier.map(p => [p.counts, p.sum, p.minimum]);
      assert.deepEqual(frontier(group), frontier([...group].reverse()));
    }
  }
});
