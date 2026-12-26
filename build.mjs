import { readFileSync as r, writeFileSync as w, readdirSync } from 'fs'; import { buildSync } from 'esbuild'; import { dirname } from 'path'; import { fileURLToPath } from 'url'; const d = dirname(fileURLToPath(import.meta.url));
w(d + '/three-entry.js', `export * from 'three'; export { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';`);
const t = buildSync({ entryPoints: [d + '/three-entry.js'], bundle: true, minify: true, format: 'iife', globalName: 'THREE', write: false, legalComments: 'none' }).outputFiles[0].text;
const js = readdirSync(d + '/src').filter(f => /^\d.*js$/.test(f)).sort().map(f => r(d + '/src/' + f, 'utf8')).join('\n'); const f = r(d + '/node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2').toString('base64');
// the game's name lives here and nowhere else
const NAME = process.argv[2] || 'Paceline';
const h = r(d + '/src/index.template.html', 'utf8').replaceAll('__NAME__', NAME.toUpperCase()).replaceAll('__TITLE__', NAME === 'Untitled' ? 'Untitled forest drive' : NAME).replaceAll('__LEN__', Math.max(6, NAME.length)).replace('__FONT__', () => f).replace('__THREE__', () => t.replace(/<\/script/g, '<\\/script')).replace('__GAME__', () => js); w(d + '/index.html', h); console.log((h.length / 1e6).toFixed(2) + ' MB');
