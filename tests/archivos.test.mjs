import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const has = f => existsSync(new URL('../' + f, import.meta.url));
test('existen todos los archivos que pide la app (si falta uno, no se instala)', () => {
  const sw = read('sw.js'), { CODE, FIXED } = Function(sw.slice(sw.indexOf('const CODE'), sw.indexOf('self.addEventListener')) + 'return { CODE, FIXED }')();
  const html = [...read('index.html').matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
  const icons = JSON.parse(read('manifest.webmanifest')).icons.map(i => i.src);
  const js = ['app', 'store'].flatMap(f => [...read(`js/${f}.js`).matchAll(/'\.\/([\w./-]+\.js)'/g)].map(m => 'js/' + m[1]));
  assert.deepEqual([...CODE.slice(1), ...FIXED, ...html, ...icons, ...js].filter(f => !has(f)), []);
  assert.deepEqual(js.filter(f => ![...CODE, ...FIXED].includes(f) && !f.includes('firebase')), []);
});
test('hay bandera para todos los personajes', () => {
  assert.deepEqual([...new Set(JSON.parse(read('data/scientists.json')).map(s => s.p))].filter(p => !has(`img/flags/flag-${p}.png`)), []);
});
