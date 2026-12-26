// Up, right, down, left. The last sector holsters the current weapon.
const directions = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];

export function createWeaponWheel(root, slots, names, commit) {
  const items = [...root.querySelectorAll('.wheel-item')];
  const label = root.querySelector('strong');
  slots.forEach((button, i) => items[i].prepend(button.querySelector('svg').cloneNode(true)));
  let selection = -1, x = 0, y = 0;

  function select(i) {
    if (i === selection) return;
    selection = i;
    items.forEach((item, j) => item.classList.toggle('selected', i === j));
    root.style.setProperty('--sector', (i * 90 - 45) + 'deg');
    label.textContent = names[i] ?? '收起武器';
  }
  function close(confirm = false) {
    if (root.hidden) return;
    root.hidden = true;
    if (confirm) commit(selection);
  }
  function key(code) {
    if (code === 'Escape') return close();
    const i = directions.indexOf(code);
    if (i !== -1) select(i);
    if (/^Digit[567]$/.test(code)) select(Number(code.at(-1)) - 5);
  }
  function point(dx, dy) {
    if (Math.hypot(dx, dy) > 28) select((Math.round(Math.atan2(dx, -dy) * 2 / Math.PI) + 4) % 4);
  }
  function move(dx,dy) {
    // A captured mouse has no absolute screen position.
    x += dx;
    y += dy;
    const radius = Math.max(1, Math.hypot(x,y)/96);
    x /= radius;
    y /= radius;
    point(x,y);
  }
  function scroll(delta) {
    select((selection + Math.sign(delta) + 4) % 4);
  }
  root.onpointermove = event => point(event.clientX - window.innerWidth/2, event.clientY - window.innerHeight/2);
  root.onwheel = event => {
    event.preventDefault();
    scroll(event.deltaY);
  };
  root.oncontextmenu = event => event.preventDefault();
  return {
    show(slot) { x = y = 0; root.hidden = false; select(slot); },
    get open() { return !root.hidden; },
    key, close, move, scroll,
  };
}
