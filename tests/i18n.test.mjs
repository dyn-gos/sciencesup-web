import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8');
test('todos los textos en español tienen traducción', () => {
  const app = src('app.js'), dic = src('i18n.js'), en = Function('return ' + dic.slice(dic.indexOf('{'), dic.indexOf('};') + 1))();
  const used = [...app.matchAll(/\b[tp]\((?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)].map(m => (m[1] ?? m[2]).replace(/\\(.)/g, '$1'));
  assert.ok(used.length > 80);
  assert.deepEqual(used.filter(k => !(k in en)), []);
});
