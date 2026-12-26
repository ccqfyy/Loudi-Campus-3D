export function createPanels({ $id, modal, atlas, pressStart, inPause, drawMinimap, parkUi, release, renderer }, runtime) {
  const mapWrap = $id('minimap-wrap');
  const photos = $id('photo-drawer');
  const rightPanelEl = $id('right-panel');

  function closePanels() {
    runtime.panel = '';
    atlas.hidden = true;
    rightPanelEl.classList.add('mobile-collapsed');
    photos.classList.remove('show');
    $id('stamp-popover').classList.remove('open');
    $id('guide-results').classList.remove('show');
    if (mapWrap.parentNode !== document.body) document.body.insertBefore(mapWrap, $id('prompt-toast'));
    $id('floating-nav').appendChild($id('nav-banner'));
    document.querySelectorAll('#dock button').forEach(b => b.setAttribute('aria-expanded', 'false'));
    $id('lm-chips').classList.add('collapsed');
    $id('lm-arrow').textContent = '▸';
  }
  function openPanel(id) {
    const was = runtime.panel;
    closePanels();
    $id('action-toast').classList.remove('show');
    if (was === id || runtime.cinemaActive || inPause() || pressStart() || (runtime.job && id !== 'mobile-panel-toggle'))
      return;
    runtime.weapons?.holster();
    runtime.panel = id;
    $id(id).setAttribute('aria-expanded', 'true');
    if (id === 'mobile-panel-toggle') rightPanelEl.classList.remove('mobile-collapsed');
    if (id === 'lens-btn') photos.classList.add('show');
    if (id === 'atlas-btn') {
      atlas.hidden = false;
      $id('atlas-map').appendChild(mapWrap);
      $id('guide-search-wrap').appendChild($id('nav-banner'));
      drawMinimap();
    }
  }
  function paper(type, title, copy, buttons) {
    closePanels();
    release();
    modal.hidden = false;
    parkUi(performance.now());
    $id('post-type').textContent = type;
    $id('pause-heading').textContent = title;
    $id('pause-copy').innerHTML = copy;
    const list = $id('paper-buttons');
    list.replaceChildren();
    for (const [text, fn] of buttons) {
      const b = document.createElement('button');
      b.textContent = text;
      b.onclick = fn;
      list.append(b);
    }
    list.firstElementChild.focus({ preventScroll: true });
  }

  function bind() {
    $id('atlas-guide').appendChild($id('guide-search-wrap'));
    $id('atlas-places').append(...Array.from($id('lm-chips').children));
    document.querySelector('.atlas-x').onclick = closePanels;
    ['atlas-btn', 'lens-btn', 'mobile-panel-toggle'].forEach(id => ($id(id).onclick = () => openPanel(id)));
    $id('pd-close').onclick = closePanels;
    $id('lm-toggle').onclick = () => openPanel('atlas-btn');
    $id('btn-cinema').addEventListener('click', closePanels);
    $id('btn-reset-road').addEventListener('click', closePanels);
    document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', closePanels));
    $id('pd-grid').addEventListener('click', e => {
      if (e.target.closest('.pd-spot')) closePanels();
    });
    renderer.domElement.addEventListener('pointerdown', () => {
      if (runtime.panel) closePanels();
    });
  }

  return { bind, openPanel, closePanels, paper };
}
