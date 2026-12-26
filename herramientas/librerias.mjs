// Genera js/vendor/ y css/bootstrap.min.css a partir de los paquetes oficiales de npm, solo con lo que usa el juego.
// Uso: npm install && npm run librerias. Hay que repetirlo si se actualiza una versión o se usa una clase nueva de Bootstrap.
import { build } from 'esbuild';
import { PurgeCSS } from 'purgecss';
import { readFileSync, writeFileSync } from 'node:fs';
const kb = f => `${f}: ${Math.round(readFileSync(f).length / 1000)} kB`;
const version = p => JSON.parse(readFileSync(`node_modules/${p}/package.json`)).version;

const lib = async (contents, outfile, banner) => {
  await build({ stdin: { contents, resolveDir: '.' }, bundle: true, minify: true, format: 'esm', target: 'es2020', legalComments: 'none', banner: { js: banner }, outfile });
  console.log(kb(outfile));
};
// Los móviles guardan js/vendor/ sin volver a preguntar: si cambia el contenido, tiene que cambiar el nombre (aquí, en store.js, app.js, index.html y sw.js).
// De la autenticación solo hace falta la anónima; la identidad se guarda donde la guarda `getAuth`.
await lib(`export { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence } from 'firebase/auth';
export { signInAnonymously } from 'firebase/auth';
export const getAuth = app => initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence] });
// connectDatabaseEmulator solo se usa en las pruebas.
export { getDatabase, connectDatabaseEmulator, ref, get, set, update, remove, onValue, onDisconnect, runTransaction, serverTimestamp, query, orderByValue, endAt, limitToFirst } from 'firebase/database';`,
  `js/vendor/firebase-${version('firebase')}.js`, `/*! Firebase ${version('firebase')} | (c) Google LLC | Apache-2.0 */`);
await lib(`import qrcode from 'qrcode-generator'; export { qrcode };`, `js/vendor/qrcode-${version('qrcode-generator')}.js`, `/*! qrcode-generator ${version('qrcode-generator')} | (c) 2009 Kazuhiko Arase | MIT */`);

const [{ css }] = await new PurgeCSS().purge({
  css: ['node_modules/bootstrap/dist/css/bootstrap.min.css'], content: ['index.html', 'js/app.js'],
  safelist: ['btn-primary', 'btn-secondary', 'btn-success', 'btn-danger', 'btn-warning', 'btn-outline-danger'],       // se componen en `btn()`
  defaultExtractor: s => s.match(/[\w-]+/g) || []
});
writeFileSync('css/bootstrap.min.css', css.replace(/\/\*# sourceMappingURL.*\*\//, ''));
console.log(kb('css/bootstrap.min.css'));
