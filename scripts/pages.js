// GitHub Pages serves the main branch root. Only sync the release files.
import { copyFile, mkdir, readdir, unlink } from 'node:fs/promises';

const assets = await readdir('dist/assets');
await mkdir('assets', { recursive: true });
for (const name of assets) {
  await copyFile('dist/assets/' + name, 'assets/' + name);
}
for (const name of ['THIRD-PARTY.txt', 'offline.html', 'index.html']) {
  await copyFile('dist/' + name, name);
}
// Remove obsolete Vite chunks, leaving unrelated files alone.
for (const name of await readdir('assets')) {
  if (/^.+-[\w-]{8}\.(js|css|deflate|webp)$/.test(name) && !assets.includes(name)) {
    await unlink('assets/' + name);
  }
}
