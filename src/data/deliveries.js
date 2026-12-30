export const deliveries = {
  bag: { bag: true, reach: 3.8, reset: '回上次交信点' },
  rainpost: { rain: true, reset: '回本段起点' },
  springpost: { spring: true, reset: '回上一步' },
};

const springPoints = [
  [276.8,-220,'月塘街南门','letter'],
  [276.8,-188],[277,-177],[283,-174],[304,-172],[320,-166],[338,-151],[346,-138],[348,-122],
  [348,-95],[352,-89],[360,-87],[391,-87],[505,-87],[516,-78],[518,-64],[518,-56],
  [524,-56,'学海湖西岸','park'],[531,-56],[536,-56],
  [541,-56,'学海湖 · 湖心亭','stamp'],[536,-56],[531,-56],
  [524,-56,'学海湖西岸','bike'],[518,-56],[518,-64],[516,-78],[505,-87],[391,-87],
  [360,-87],[352,-87],[348,-76],[348,-24],[348,4],[350,10],
  [352,26,'新图书馆南入口','lobby'],[362,48,'新图书馆阅览大厅','deliver']
];
const springStops = springPoints.flatMap((point, i) => point[3] ? [i] : []);
const springStages = {
  letter:{title:'领一封信',tap:'领取春日信封',help:'带上未盖戳的信封，沿校内道路骑向学海湖。',reach:3.1},
  park:{title:'停在西岸',tap:'停车，步行上栈桥',help:'先沿金线到西岸，再步行穿过栈桥。',reach:1.65},
  stamp:{title:'盖亭章',tap:'在湖心亭盖章',help:'沿栈桥走进湖心亭，把亭章盖在信封上。',reach:1.5},
  bike:{title:'回岸取车',tap:'取车，骑往图书馆',help:'原路走回西岸停车点。',reach:1.65},
  lobby:{title:'到新图书馆',tap:'下车，进入阅览大厅',help:'骑到新图书馆南入口。',reach:3.5},
  deliver:{title:'送出回信',tap:'交信，领取春日邮戳',help:'盖过亭章的信已送抵，现在可以交信。',reach:4}
};

// Each leg starts at the previous stop. Keep its 2D path independent of
// mutable delivery progress and reuse it when restarting or rewinding.
export const springLegs = springStops.map((to, index) => {
  const from = springStops[index - 1] ?? 0;
  const stage = springPoints[to][3];
  return {
    stage, ...springStages[stage],
    path: springPoints.slice(from, to + 1).map(p => p.slice(0, 2)),
    start: springPoints[from], next: springPoints[from + 1],
  };
});

const rainBook=[362,48], rainDoor=[352,26],
  rainMailbox=[276.8,-207],rainLibraryStop=2;
// Reuse the on-map library access, main road and the south gate approach.
// The postal interactions and rewards are narrative layers, not real signs.
const rainRoadRide=[rainDoor,[350,10],[348,4],[348,-24],[348,-73],[348,-95],
  [348,-122],[346,-138],[338,-151],[320,-166],[304,-172]];
const rainRoadGate=[[304,-172],[283,-174],[277,-177],[276.8,-188],rainMailbox];
const rainMarks={ride:{label:'雨铃邮戳',receipt:'骑行 · 雨铃邮戳',body:'“刚过文化广场，有人在雨里摇了一下铃。我没看清是谁，但知道信已经快到了。”'},
  bus:{label:'车窗邮戳',receipt:'727 · 车窗邮戳',body:'“一路上车窗都蒙着水汽。经过综合楼时，我在雾里画了一个月亮。南门见。”'}};
const rainStationWalk = [rainDoor, [352,18], [356,13]];
const rainGateWalk = [[276.8,-214], rainMailbox];
const rainStageMeta={
  pickup:{n:1,title:'图书馆 · 领取回信',help:'信封已经备好。决定骑行，还是搭 727 走一段。',reach:4.3},
  square:{n:2,title:'文化广场 · 雨铃',help:'停稳后在广场留一声车铃。',reach:3.2,action:'留下一声车铃'},
  board:{n:2,title:'新图书馆 · 727 站',help:'从图书馆南入口走到路边的新图书馆站。',reach:3.1,action:'在新图书馆站上车'},
  reboard:{n:2,title:'回到 727 车上',help:'信还在。回到这站的下车点重新乘车。',reach:4,action:'从本站重新上车'},
  deliver:{n:3,title:'月塘街南门 · 交回信',help:'沿指引到南门回信点。',reach:3,action:'交回信，领取邮戳'}
};

export const rainRoute = {
  pickup: [rainBook], libraryStop: rainLibraryStop, ride: rainRoadRide, gate: rainRoadGate,
  toStation: rainStationWalk, fromBus: rainGateWalk, marks: rainMarks, stages: rainStageMeta,
};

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
