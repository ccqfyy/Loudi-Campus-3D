import { bagSites } from '../data/deliveries.js';

export function validBag(x) {
  if (
    !x ||
    x.v !== 1 ||
    !Array.isArray(x.done) ||
    x.done.length > 3 ||
    x.done.some(a => !Object.hasOwn(bagSites, a)) ||
    new Set(x.done).size !== x.done.length ||
    (x.target !== null && (!Object.hasOwn(bagSites, x.target) || x.done.includes(x.target)))
  )
    return null;
  return { v: 1, done: [...x.done], target: x.target };
}
export function encodeBag(bagMemory) {
  return bagMemory ? 'YT65-' + (bagMemory.done.join('') || '0') + '-' + (bagMemory.target || '0') : '';
}
export function decodeBag(raw) {
  const m = String(raw)
    .trim()
    .toUpperCase()
    .match(/^YT65-(0|[LGH]{1,3})-(0|[LGH])$/);
  return m ? validBag({ v: 1, done: m[1] === '0' ? [] : [...m[1]], target: m[2] === '0' ? null : m[2] }) : null;
}
