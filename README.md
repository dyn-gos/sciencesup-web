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
| `data/scientists.json` | 835 científicos: `n` nombre, `f` apellidos, `a` logro, `e` logro en inglés, `c` campo (1–5), `p` bandera, `b`/`d` nacimiento y muerte (`*` = vive), `g` género, `l` dificultad (1–3), `u` biografía, `z`/`y` premio y año |
| `database.rules.json` | Permisos de la base de datos |
| `sw.js` | Instalación en el móvil y juego sin conexión |
| `herramientas/librerias.mjs` | Genera `js/vendor/` y `css/bootstrap.min.css`, recortados a lo que usa el juego |

De cada jugador solo se guarda el nombre que escribe, un identificador anónimo y si está conectado. Las partidas de más de 12 horas
se borran al crear una nueva.

## Actualizar librerías

    npm install && npm run librerias

Hay que hacerlo al cambiar de versión y también **si se usa una clase de Bootstrap que antes no se usaba** (si no, no tendrá estilo).
Los móviles guardan `js/vendor/`, `img/` y `fonts/` sin volver a preguntar: si uno de esos archivos cambia sin cambiar de nombre, hay
que subir el número de `CACHE` en `sw.js`.

## Modos de juego

- **Cada uno con su móvil**: código de 6 cifras o QR. El anfitrión puede empezar sin que estén todos; si se desconecta más
  de 20 segundos, otro jugador puede tomar el relevo.
- **Modo clase** (`cfg.led`): quien crea la partida la dirige sin ocupar puesto. Hasta 4 equipos de 8 (`CLASS_TEAM`). La partida
  empieza cuando lo indica, antes puede ver los personajes y quitar los que no quiera, y copiar o
  compartir la lista (también al terminar); ningún jugador puede tomar el relevo: solo se dirige desde el dispositivo que la creó.
- **Un solo móvil**: la partida se guarda en el propio aparato y funciona sin internet.
- **Pantalla de clase** (`#/tv/CÓDIGO`): marcador, tiempo y turno para proyectar, solo en el modo clase. En el navegador que creó
  la partida tiene los mandos (empezar, pasar turno, liberar puestos, revancha, terminar); en los demás solo mira.

La pista es gratis en la primera ronda; en las demás, el acierto con pista vale medio punto.

En cada partida se intenta que al menos una cuarta parte de los personajes sean científicas (`MIN_WOMEN` en `js/game.js`).

## Límites del plan gratuito

Firebase admite 100 dispositivos conectados a la vez y 100 jugadores nuevos por hora desde una misma conexión a
internet (por ejemplo, la wifi de un aula). Si se supera algún límite, la app deja de funcionar un tiempo; no genera cargos.

## Pruebas

    npm install && npm test                 # reglas del juego, permisos, traducciones y archivos
    npm start & python3 tests/partida_completa.py   # partidas completas (necesita Playwright y Chrome)

## Licencia

Como la aplicación original, se distribuye con la licencia del archivo `LICENSE` (Creative Commons BY-NC-ND), con los
autores que aparecen en «Acerca de». Esta versión se publica con el acuerdo de todos ellos. Bibliotecas incluidas:
Bootstrap y qrcode-generator (MIT), Firebase (Apache 2.0), recortadas a partir de los paquetes oficiales; tipografías Titillium Web, Homemade Apple y Lilita One, de
Google Fonts.
