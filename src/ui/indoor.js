const SEASONAL_LETTERS = {
  spring: {
    label: '🌸 春·月塘樱雨',
    kicker: "春 · 樱雨与新樟 · 致初见月塘街727号的你",
    title: "第一封信：春·月塘樱雨",
    body: "三月微风拂过月塘街南门，文化广场两侧的早樱与新樟一齐吐露新芽。\n\n从主教学楼前穿行而过，晨读声与单车铃声在红砖廊柱间回荡。若你在新图书馆落地窗前停驻片刻，刚好能看见淡粉色的花瓣掠过知行广场，落在翻开的书页旁。",
    sign: "—— 写于娄底职业技术学院 · 新图书馆一层阅览大厅 · 仲春"
  },
  summer: {
    label: '🌿 夏·学海蝉鸣',
    kicker: "夏 · 浓荫与荷风 · 致奔跑在湘中盛夏的你",
    title: "第二封信：夏·学海蝉鸣",
    body: "盛夏的学海湖总是校园里最凉爽的去处。湖心亭檐角映在水面，田田荷叶随风轻晃，岸边微起伏的草坡上藏着此起彼伏的蝉鸣。\n\n傍晚七点，400米标准田径场亮起高杆灯，体育馆里的哨声和篮球撞击地板的节奏，拼成了湘中夏夜最热烈的注脚。",
    sign: "—— 写于娄底职业技术学院 · 学海湖畔与新图书馆 · 盛夏"
  },
  autumn: {
    label: '🍂 秋·一教银杏',
    kicker: "秋 · 金桂与银杏 · 致静心沉淀的你",
    title: "第三封信：秋·一教银杏",
    body: "十月下旬，第一教学楼与综合楼沿线的银杏陆续镀上暖金，丹桂香气沿着崇德路与毓秀路一路漫进宿舍区。\n\n斜阳把教学楼长长的影子拉过林荫道，也把技能竞赛备赛灯火映得格外温柔。每一页写满批注的笔记，都在悄悄指向更远的未来。",
    sign: "—— 写于娄底职业技术学院 · 第一教学楼与新图书馆 · 深秋"
  },
  winter: {
    label: '❄️ 冬·艺体暖阳',
    kicker: "冬 · 清雾与暖阳 · 致并肩前行的你",
    title: "第四封信：冬·艺体暖阳",
    body: "冬日清晨的湘中常有薄雾，远山隐在淡青色天幕之后，体育馆弧形银灰屋顶反射着柔和的冬阳。\n\n推门步入新图书馆一层，挑高中庭与暖黄书架灯立刻驱散寒意；或者去体育馆罚球线投出一记漂亮的弧线——四季更迭，月塘街的故事始终热气腾腾。",
    sign: "—— 写于娄底职业技术学院 · 新图书馆与体育馆 · 暖冬"
  }
};

const venues = {
  gym: {
    title: '🏟️ 体育馆 · 室内篮球场', location: '体育馆 · 室内篮球场',
    badge: '按 E 罚球线投篮', notice: '已进入体育馆室内篮球场',
    views: {
      view_ft: ['🏀 罚球线视角', 338, 205, -Math.PI / 2],
      view_center: ['🎯 球场中圈', 332, 205, -Math.PI / 2],
      view_stands: ['🪑 看台视角', 332, 221.5, Math.PI],
    },
  },
  library: {
    title: '📚 新图书馆 · 一层阅览大厅', location: '新图书馆 · 一层阅览大厅',
    badge: '《月塘来信》校史信笺', notice: '已进入新图书馆一层大厅',
    views: {
      lib_atrium: ['📖 中庭书山', 362, 53, 0],
      lib_window: ['🪟 落地阅览窗', 369, 66, -Math.PI / 3],
      lib_lobby: ['🏛️ 大厅入口', 362, 41, 0],
    },
  },
};
const viewpoints = { ...venues.gym.views, ...venues.library.views };

export function createIndoorUI({
  $id, release, awardStamp, venueAt, setIndoorViewpoint, basketball, leaveVenue,
}, runtime) {
  const { launchBasketballShot, shootState, refreshScoreboard } = basketball;
  const card = $id('indoor-card'), pill = $id('interior-pill'), letter = $id('letter-modal');
  const views = $id('ic-views'), actions = $id('ic-actions');

  function openLetterModal(season) {
    const item = SEASONAL_LETTERS[season] ?? SEASONAL_LETTERS.spring;
    for (const key of ['kicker', 'title', 'body', 'sign']) $id('letter-' + key).textContent = item[key];
    release();
    letter.classList.add('show');
    awardStamp('library');
  }
  function closeLetterModal() {
    letter.classList.remove('show');
  }
  $id('letter-close').onclick = closeLetterModal;
  letter.onclick = event => {
    if (event.target === letter) closeLetterModal();
  };

  function addButton(parent, label, action) {
    const button = document.createElement('button');
    button.className = 'ic-btn';
    button.textContent = label;
    button.onclick = action;
    parent.append(button);
    return button;
  }
  function showView([, x, y, yaw]) {
    setIndoorViewpoint(x, y, yaw);
  }
  function renderCard(id, venue) {
    card.classList.toggle('show', !!venue);
    pill.style.display = venue ? 'inline-block' : 'none';
    pill.textContent = venue?.notice ?? '';
    if (!venue) return;
    $id('ic-title').textContent = venue.title;
    $id('ic-badge').textContent = venue.badge;
    $id('ic-score').style.display = id === 'gym' ? 'flex' : 'none';
    views.replaceChildren();
    actions.replaceChildren();
    for (const view of Object.values(venue.views)) addButton(views, view[0], () => showView(view));
    if (id === 'gym') {
      refreshScoreboard();
      addButton(actions, '🏀 投出一球 (E)', () => {
        const { x, y } = runtime.player;
        if (Math.hypot(x - 339.5, y - 205) > 12) showView(viewpoints.view_ft);
        launchBasketballShot();
      }).classList.add('primary');
    } else {
      for (const [key, item] of Object.entries(SEASONAL_LETTERS)) {
        addButton(actions, item.label, () => openLetterModal(key));
      }
    }
    addButton(actions, '离馆骑行', () => leaveVenue(id)).id = 'exit-hall';
  }

  function updateInteriorHUD() {
    const { x, y, z } = runtime.player;
    const id = venueAt(x, y, z);
    const venue = venues[id];
    if (id !== runtime.currentIndoorVenue) {
      runtime.currentIndoorVenue = id;
      renderCard(id, venue);
    }
    return venue?.location ?? '';
  }

  window.__triggerIndoorAction = action => {
    if (Object.hasOwn(viewpoints, action)) showView(viewpoints[action]);
    else if (action === 'shoot') {
      showView(viewpoints.view_ft);
      launchBasketballShot(true);
    } else if (action.startsWith('letter_')) openLetterModal(action.slice(7));
    else if (action === 'close_letter') closeLetterModal();
    updateInteriorHUD();
  };
  window.__indoorState = () => ({
    venue: runtime.currentIndoorVenue,
    cardVisible: card.classList.contains('show'),
    letterOpen: letter.classList.contains('show'),
    attempts: shootState.attempts, made: shootState.made, streak: shootState.streak, ballActive: shootState.active,
  });
  return { updateInteriorHUD, openLetterModal, closeLetterModal };
}
