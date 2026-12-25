# Science's Up! (versión web estática)

Juego por equipos para conocer a las personas que han hecho Ciencia. Sustituye a la versión
Django de PythonAnywhere: aquí no hay servidor propio. La web son archivos estáticos (GitHub
Pages) y las partidas se sincronizan con Firebase Realtime Database (plan gratuito).

## Probar en el ordenador

    npm start            # y abrir http://localhost:8123

`js/config.js` apunta al proyecto de Firebase `sciencesup` (base de datos en Bélgica). Si se pone
`firebaseConfig = null`, funciona en **modo de prueba**: las partidas solo se comparten entre
pestañas del mismo navegador.

## Conectar Firebase

Ya está hecho para el proyecto `sciencesup`. Para repetirlo en otro proyecto:

1. Crear un proyecto en https://console.firebase.google.com (plan Spark, sin tarjeta; Analytics no hace falta).
2. **Authentication → Sign-in method**: activar **Anónimo**. En **Settings → Authorized domains**, añadir el dominio de la web.
3. **Realtime Database → Crear**, región Bélgica (`europe-west1`), en modo bloqueado.
4. Pestaña **Reglas**: pegar el contenido de `database.rules.json` y publicar.
5. **Configuración del proyecto → Tus apps → Web**: registrar la app y copiar el objeto en `js/config.js`
   (tiene que incluir `databaseURL`). Esa configuración es pública por diseño; lo que protege los datos son las reglas.

## Publicar

GitHub → Settings → Pages → rama `main`, carpeta `/ (root)`. Con el plan gratuito de GitHub el repositorio debe ser público.

## Archivos

| Archivo | Qué hace |
|---|---|
| `js/game.js` | Reglas del juego (sin pantalla ni red) |
| `js/store.js` | Partidas: Firebase o modo de prueba |
| `js/app.js` | Pantallas |
| `js/i18n.js` | Textos en inglés; el español es la clave |
| `js/sound.js` | Música y efectos, sintetizados |
| `data/scientists.json` | 835 científicos: `n` nombre, `f` apellidos, `a` logro, `c` campo (1–5), `p` bandera, `b`/`d` nacimiento y muerte (`*` = vive), `g` género, `l` dificultad (1–3), `u` biografía, `z`/`y` premio y año |
| `database.rules.json` | Permisos de la base de datos |
| `sw.js` | Instalación en el móvil y apertura sin conexión |

De cada jugador solo se guarda el nombre que escribe y un identificador anónimo. Las partidas de más de 12 horas
se borran al crear una nueva.

## Límites del plan gratuito

Firebase admite 100 dispositivos conectados a la vez y 100 jugadores nuevos por hora desde una misma conexión a
internet (por ejemplo, la wifi de un aula). Si se supera algún límite, la app deja de funcionar un tiempo; no genera cargos.

## Pruebas

    npm install && npm test                 # reglas del juego, permisos y traducciones
    npm start & python3 tests/partida_completa.py   # partidas completas (necesita Playwright y Chrome)

## Licencia

Como la aplicación original, se distribuye con la licencia del archivo `LICENSE` (Creative Commons BY-NC-ND), con los
autores que aparecen en «Acerca de». Esta versión se publica con el acuerdo de todos ellos. Bibliotecas incluidas:
Bootstrap y qrcode-generator (MIT), Firebase (Apache 2.0); tipografías Titillium Web, Homemade Apple y Lilita One, de
Google Fonts.
