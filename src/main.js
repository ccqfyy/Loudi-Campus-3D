import { inflateSync } from 'fflate';

const start = document.querySelector('#btn-start');
const note = document.querySelector('#load-note');
const economy = document.querySelector('#economy');
try {
  economy.checked = localStorage.getItem('yuetang.ride.2.economy') === '1';
} catch {
  // Local files and private browsing may have no persistent storage.
}

const files = import.meta.glob('./assets/*.deflate', {
  eager: true, import: 'default', query: '?url',
});

async function loadModels() {
  const entries = await Promise.all(Object.entries(files).map(async ([path, url]) => {
    const name = path.split('/').pop().split('.')[0];
    const response = await fetch(url);
    if (!response.ok) throw new Error(name + ' HTTP ' + response.status);
    const compressed = new Uint8Array(await response.arrayBuffer());
    const bytes = inflateSync(compressed);
    return [name, bytes.buffer];
  }));
  return Object.fromEntries(entries);
}

async function stage(name, message) {
  performance.mark('campus:' + name);
  note.textContent = message;
  // Return to the browser between CPU-heavy construction phases.
  await new Promise(resolve => setTimeout(resolve, 0));
}

async function boot() {
  const assets = loadModels();
  const [{ startGame }, models] = await Promise.all([import('./game.js'), assets]);
  await startGame(models, stage);
}

boot().catch(error => {
  console.error(error);
  note.textContent = '校园资源未能载入，请重新加载或使用完整离线版。';
  start.disabled = false;
  start.firstElementChild.textContent = '重新尝试';
  start.onclick = () => location.reload();
});
