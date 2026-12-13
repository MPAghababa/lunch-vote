import { analyze } from './optimizer.js';

export const examples = [
  [[5,4,3,5],[5,4,3,5],[5,4,4,4],[5,4,5,1],[1,4,5,5]],
  [[5,3,2,1],[5,3,2,3],[5,3,2,1],[2,3,5,1],[2,3,5,2]],
  [[4,5,1,3],[3,5,4,1],[1,5,5,2],[4,5,2,4],[5,5,1,2]]
];
export const modes = ['average','floor','week'];
export const fresh = (index = 0) => ({ scores: examples[index].map(row => [...row]), mode: 'average', step: null, veto: false });

// Compact links hold anonymous ratings only. Never evaluate or render raw URL text.
export function encode({scores, mode, step, veto}) {
  return '#v1.' + scores.flat().join('') + '.' + mode + '.' + (step ?? 'best') + (veto ? '.veto' : '');
}
export function decode(hash) {
  if (!hash) return fresh();
  const match = /^#v1\.([1-5]{20})\.(average|floor|week)\.(best|\d{1,2})(\.veto)?$/.exec(hash);
  if (!match) return null;
  const scores = match[1].match(/.{4}/g).map(row => [...row].map(Number));
  const step = match[3] === 'best' ? null : Number(match[3]);
  const veto = Boolean(match[4]);
  const result = analyze(scores, veto);
  if (step !== null && (!result || step >= result.frontier.length)) return null;
  return { scores, mode: match[2], step, veto };
}
