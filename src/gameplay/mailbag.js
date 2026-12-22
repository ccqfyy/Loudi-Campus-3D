// Existing mapped outdoor entrances: delivery checkpoints don't create real POIs.
export const bagSites = {
  L: {
    name: '新图书馆',
    short: '图书馆',
    p: [352, 26],
    icon: '▤',
    item: '夹页的书签',
    recipient: '阅览室值班同学',
    reply: '我把一张书签夹在你借的那一页。下回路过，记得把没读完的那段读完。',
  },
  G: {
    name: '体育馆西门',
    short: '体育馆',
    p: [283, 205],
    icon: '◎',
    item: '手写记分条',
    recipient: '球场记分员',
    reply: '给你留了最后一节的记分条。末尾那一分，是你上次没看完的那场。',
  },
  H: {
    name: '学海湖西岸',
    short: '学海湖',
    p: [518, -56],
    icon: '≈',
    item: '蓝色纸船',
    recipient: '等风的同学',
    reply: '把那张旧草稿折成了一只纸船，没有放进湖里。现在它和回信一起，交给你。',
  },
};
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
