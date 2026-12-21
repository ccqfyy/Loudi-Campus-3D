// Rebuild from the same sources without split chunks or external assets.
import { build } from 'vite';
import { writeFile, readFile } from 'node:fs/promises';

const { output } = await build({
  configFile: false,
  root: 'src',
  base: './',
  build: {
    target: 'es2022',
    write: false,
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: () => true,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const html = output.find(file => file.fileName === 'index.html').source;
const css = output.find(file => file.fileName.endsWith('.css')).source;
const script = output.find(file => file.type === 'chunk').code;
const standalone = html
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(/<script type="module"[^>]*src="[^"]+"><\/script>/,
    () => '<script type="module">' + script.replace(/<\/script/gi, '<\\/script') + '</script>');
if (output.length !== 3 || !standalone.includes(css) || /<script[^>]+src=/.test(standalone)) {
  throw new Error('Unexpected standalone build layout');
}
const licenses = await Promise.all(['three', 'fflate'].map(name => readFile('node_modules/' + name + '/LICENSE', 'utf8')));
const notices = licenses.join('\n');
await writeFile('dist/THIRD-PARTY.txt', notices);
await writeFile('dist/offline.html', standalone + '\n<!--\n' + notices + '\n-->\n');
