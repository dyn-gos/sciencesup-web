// El español es la clave. Para añadir un idioma: otra tabla como `en` y un botón en el menú.
const en = {
  'Un juego para conocer a las personas que han hecho Ciencia': 'A game to get to know those who made Science',
  '¿Qué quieres hacer?': 'What do you want to do?', 'Unirme a una partida': 'Join a game', 'Crear una partida': 'Create a game',
  'Tutorial': 'Tutorial', 'Reglas': 'Rules', 'Anverso': 'Front', 'Reverso': 'Back', 'Biografías': 'Biographies', 'Acerca de': 'About',
  'Menú': 'Menu', 'Sonido': 'Sound', 'Quitar sonido': 'Mute', 'Activar sonido': 'Unmute', 'Inicio': 'Home',
  'Instalar en el móvil': 'Install on your phone', 'Instalar': 'Install',
  'En iPhone o iPad: pulsa el botón Compartir de Safari y elige «Añadir a pantalla de inicio».': 'On iPhone or iPad: tap Safari’s Share button and choose “Add to Home Screen”.',
  'Tienes una partida a medias.': 'You have a game in progress.', 'Volver a la partida': 'Back to the game',
  'Configurar partida': 'Set up game', 'General': 'General', 'Duración de las rondas': 'Round length', 'Corta': 'Short', 'Media': 'Medium', 'Larga': 'Long', 'cartas': 'cards',
  'Número de equipos': 'Number of teams', 'Número de jugadores': 'Number of players', 'Equipo': 'Team', 'Ciencia': 'Science',
  'Nivel de dificultad': 'Difficulty', 'Fácil': 'Easy', 'Medio': 'Medium', 'Difícil': 'Difficult', 'Campos científicos': 'Scientific fields',
  'Matemáticas': 'Mathematics', 'Física': 'Physics', 'Química': 'Chemistry', 'Geología': 'Geology', 'Biología': 'Biology', 'Matemat.': 'Maths',
  'Jugar solo con científicas': 'Play only with women scientists', 'Volver': 'Back', 'Continuar': 'Continue',
  'No hay ningún campo científico seleccionado': 'No scientific field selected', 'Por favor, selecciona al menos un campo científico': 'Please select at least one scientific field',
  'Con esta configuración solo hay {n} cartas. Puedes jugar igualmente o ampliar la dificultad o los campos.': 'There are only {n} cards with these settings. You can still play, or widen the difficulty or the fields.',
  'Confirmar configuración': 'Confirm settings', 'Duración': 'Length', 'Equipos': 'Teams', 'Jugadores': 'Players', 'Dificultad': 'Difficulty', 'Solo científicas': 'Women scientists only', 'Sí': 'Yes', 'No': 'No', 'Total': 'Total',
  'Tu apodo': 'Your nickname', 'Usa un apodo, no tu nombre completo: lo verán todos los que tengan el código.': 'Use a nickname, not your full name: everyone with the code can see it.',
  'Privacidad': 'Privacy', "Science's Up! no pide registro ni correo, no tiene publicidad ni usa herramientas de seguimiento.": "Science's Up! does not ask you to register or give an email address, and has no advertising or tracking tools.",
  'Qué se guarda en una partida': 'What is stored in a game', 'El apodo que escribes, un identificador anónimo de tu dispositivo y la marcha del juego (equipos, cartas y puntos). Lo pueden ver quienes tengan el código de la partida.': 'The nickname you type, an anonymous identifier for your device and the progress of the game (teams, cards and points). Anyone with the game code can see it.',
  'Dónde y cuánto tiempo': 'Where and for how long', 'Las partidas se guardan en Firebase, un servicio de Google, en una base de datos situada en Bélgica. Se borran cuando el anfitrión termina la partida o, si no lo hace, al crearse otra partida pasadas 12 horas.': 'Games are stored in Firebase, a Google service, in a database located in Belgium. They are deleted when the host ends the game or, failing that, when another game is created more than 12 hours later.',
  'En tu dispositivo': 'On your device', 'El navegador recuerda el idioma, el sonido, tu apodo, la última partida y el identificador anónimo. Puedes borrarlo todo desde los ajustes del navegador.': 'Your browser remembers the language, sound setting, nickname, last game and anonymous identifier. You can delete all of it in the browser settings.',
  'Otros servicios': 'Other services', 'Como en cualquier web, GitHub (donde se aloja la página) y Google (Firebase) reciben la dirección IP de quien se conecta y la tratan según sus propias políticas. El tutorial se carga desde Genially y el cuestionario final, que es voluntario, está en Google Forms.': 'As with any website, GitHub (which hosts the page) and Google (Firebase) receive the IP address of whoever connects and handle it under their own policies. The tutorial loads from Genially, and the optional final questionnaire is on Google Forms.',
  'Uso en clase': 'Use in class', 'Recomendamos que el alumnado use apodos que no permitan identificarlo.': 'We recommend that students use nicknames that do not identify them.', 'Crear partida': 'Create game', 'Juegas en el equipo 1 y empiezas tú.': 'You play in team 1 and go first.',
  'Nombre no especificado': 'Name missing', 'Por favor, introduce un nombre para unirte a la partida': 'Please enter a name to join the game',
  'Entrar a una partida': 'Join a game', 'Introduce el código de partida': 'Enter the game code', '(6 cifras)': '(6 digits)', 'Entrar': 'Join',
  'El código introducido no existe, por favor introduce un código correcto.': 'That code does not exist. Please enter a valid one.',
  'La partida ha alcanzado el número máximo de jugadores permitidos.': 'The game is already full.',
  'Introduce tus datos de jugador': 'Enter your player details', 'Elige equipo': 'Choose a team', 'Selecciona tu orden de juego en el equipo': 'Choose your playing order within the team',
  'completo': 'full', 'Entrar en la partida': 'Join the game', 'Equipo no seleccionado': 'No team selected', 'Por favor, selecciona un equipo para unirte a la partida': 'Please choose a team to join the game',
  'Número de jugador no seleccionado': 'No player number selected', 'Por favor, selecciona un jugador para unirte a la partida': 'Please choose a player number to join the game',
  'Alguien ha seleccionado ya a ese jugador': 'Somebody has already taken that player', 'Por favor, selecciona otro jugador para unirte a la partida': 'Please choose another player number',
  '¡Partida creada!': 'Game created!', 'Código de partida': 'Game code', '¡Invita al resto de jugadores!': 'Invite the other players!',
  'Comparte con ellos el código o el enlace de la partida. También pueden escanear el código QR.': 'Share the code or the link with them. They can also scan the QR code.',
  'Compartir': 'Share', 'Copiar enlace': 'Copy link', 'Enlace copiado': 'Link copied', "Únete a la partida de Science's Up:": "Join our Science's Up game:",
  'Aún faltan jugadores por entrar en la partida. La partida empezará cuando hayan entrado todos.': 'Some players have not joined yet. The game will start once everybody is in.',
  'Pendiente': 'Pending', 'Liberar': 'Release', 'tú': 'you', 'Cancelar partida': 'Cancel game', 'Salir': 'Leave',
  'Administrar partida': 'Manage game', 'Puntuaciones': 'Scores', 'puntos': 'points',
  'Libera a un jugador si cierra la partida o cambia de móvil: podrá volver a entrar con el mismo código.': 'Release a player who closes the game or changes phone: they can join again with the same code.',
  'Pasar turno': 'Skip turn', 'Pasa el turno si quien debe jugar no responde. Los aciertos de ese turno no se cuentan.': 'Skip the turn if the current player is not responding. Cards guessed in that turn are not counted.',
  'Terminar partida': 'End game', '¿Estás seguro?': 'Are you sure?', 'La partida se borrará para todos los jugadores.': 'The game will be deleted for all players.',
  'Saldrás de la partida y otra persona podrá ocupar tu puesto.': 'You will leave the game and somebody else can take your place.', 'No, volver': 'No, go back', 'Sí, terminar': 'Yes, end it', 'Sí, salir': 'Yes, leave', 'Sí, pasar turno': 'Yes, skip it', 'Entendido': 'Got it',
  'Ronda 1. Describir': 'Round 1. Describe', 'Ronda 2. Sintetizar': 'Round 2. Summarise', 'Ronda 3. Replicar': 'Round 3. Act out',
  '¡Tu turno!': 'Your turn!', '¡Turno de tu equipo!': 'Your team’s turn!', '¡Turno de otro equipo!': 'Another team’s turn!',
  'En la próxima pantalla empezarán a salir las cartas de los científicos. <strong>Tienes que describir esos científicos</strong> a tus compañeros. <strong>No puedes pasar</strong> de carta. Si no conoces al personaje y necesitas alguna pista, pulsa sobre la tarjeta. ¿Preparado?':
    'The scientists’ cards will appear on the next screen. <strong>Describe each scientist</strong> to your teammates. <strong>You cannot skip cards</strong>. If you don’t know the person and need a clue, tap the card. Ready?',
  'En la próxima pantalla empezarán a salir las cartas de los científicos. <strong>Tienes que describir con una sola palabra esos científicos</strong> a tus compañeros. Si no lo sabes, <strong>puedes pasar de carta</strong>. Si no conoces al personaje y necesitas alguna pista, pulsa sobre la tarjeta. ¿Preparado?':
    'The scientists’ cards will appear on the next screen. <strong>Describe each scientist with a single word</strong>. If you get stuck, <strong>you can skip the card</strong>. If you don’t know the person and need a clue, tap the card. Ready?',
  'En la próxima pantalla empezarán a salir las cartas de los personajes. <strong>Tienes que hacer mímica de esos personajes</strong> a tus compañeros. Puedes tararear o hacer sonidos, pero <strong>no puedes hablar</strong>. <strong>Puedes pasar de carta</strong>. Si no conoces al personaje y necesitas alguna pista, pulsa sobre la tarjeta. ¿Preparado?':
    'The characters’ cards will appear on the next screen. <strong>Act out each character</strong> for your teammates. You can hum or make sounds, but <strong>you cannot talk</strong>. <strong>You can skip cards</strong>. If you don’t know the person and need a clue, tap the card. Ready?',
  'Es el turno de tu equipo y te toca acertar los personajes. ¿Estás preparado?': 'It is your team’s turn and you have to guess the characters. Are you ready?',
  'Es el turno de otro equipo, pero debes estar atento porque los personajes que salgan te podrán salir a ti más tarde.': 'It is another team’s turn, but pay attention: you may get the same characters later.',
  'Juega': 'Playing now:', '¡Sí! Empezar a jugar': 'Yes! Let’s play', 'Ronda': 'Round', 'equipo': 'team', 'está jugando.': 'is playing.', '¡Intenta acertar!': 'Try to guess!', '¡Presta atención!': 'Pay attention!',
  '¿Necesitas ayuda? Pulsa en la tarjeta': 'Need help? Tap the card', '¡Pasar!': 'Skip!', '¡Acertada!': 'Guessed!', 'Has conseguido:': 'You got:', '¡Se acabó el tiempo!': 'Time is up!', 'No hay más cartas': 'There are no more cards', 'Siguiente turno': 'Next turn',
  'Premio': 'Prize:', 'Nobel en': 'Nobel in', 'Fisiología o Medicina': 'Physiology or Medicine', 'Literatura': 'Literature', 'Física y Química': 'Physics and Chemistry', 'Química y Paz': 'Chemistry and Peace', 'a. C.': 'BC',
  'Puntuación': 'Score', 'Comenzar siguiente ronda': 'Start next round', '¡Enhorabuena!': 'Congratulations!', 'Habéis sido los más rápidos': 'You were the fastest team', '¡Empate!': 'It’s a tie!', '¡Bien jugado!': 'Well played!',
  'Otro equipo ha sido más rápido, pero la próxima vez lo haréis mejor ;)': 'Another team was faster, but you will do better next time ;)',
  "Nos gustaría saber tu opinión sobre Science's Up!": "We would like to know your opinion about Science's Up!", '¡Claro! Ir al cuestionario': 'Sure! Go to the questionnaire', 'Volver al inicio': 'Back to home',
  'Parece que el administrador ha eliminado la partida': 'It seems the host has deleted the game',
  'Sin conexión. La partida continuará cuando vuelvas a tener internet.': 'You are offline. The game will continue when you are back online.',
  'Modo de prueba: la partida solo se comparte entre pestañas de este navegador.': 'Test mode: the game is only shared between tabs of this browser.',
  'Algo ha ido mal': 'Something went wrong', 'Comprueba la conexión a internet y vuelve a intentarlo.': 'Check your internet connection and try again.', 'Cargando…': 'Loading…',
  "¿Cómo se juega a Science's Up?": "How do you play Science's Up?",
  '1. Cread varios equipos. Cada equipo debe tener al menos dos jugadores.': '1. Form several teams. Each team must have at least two players.',
  '2. Por turnos, un integrante de cada equipo describe al científico que se muestra en una carta en su dispositivo. El resto de su equipo tiene que acertar el científico.': '2. Taking turns, one player from each team describes the scientist shown on a card on their device. The rest of the team has to guess who it is.',
  '3. Si el jugador no conoce al científico, puede darle la vuelta a la carta (pulsando sobre ella) para obtener algunas pistas.': '3. If the player doesn’t know the scientist, they can flip the card (by tapping it) to get some clues.',
  '4. Durante treinta segundos, el jugador intenta que su equipo acierte el mayor número posible de científicos. Al final de ese tiempo, el turno pasa a un jugador del equipo contrario.': '4. For thirty seconds, the player tries to get their team to guess as many scientists as possible. When time is up, the turn passes to a player from another team.',
  '5. Cada equipo suma un punto por cada científico que haya acertado. Si el jugador consulta las pistas, la puntuación conseguida es la mitad (medio punto).': '5. Each team scores one point for every scientist guessed. If the player looked at the clues, the score is halved (half a point).',
  'Todos los equipos juegan con los mismos personajes, que se repiten a lo largo de tres rondas. Cada ronda tiene unas reglas ligeramente diferentes:': 'All teams play with the same characters, which are repeated over three rounds. Each round has slightly different rules:',
  'Ronda 1: describir. Ronda 2: una sola palabra. Ronda 3: mímica.': 'Round 1: describe. Round 2: a single word. Round 3: mime.',
  '¡Entendido! Empezar a jugar…': 'Got it! Let’s play…', "¿Cómo funciona Science's Up?": "How does Science's Up work?",
  "¿Quieres saber más sobre los científicos de Science's Up?": "Do you want to know more about the scientists in Science's Up?", 'Puedes filtrar la búsqueda de biografías por campo y género.': 'You can filter the biographies by field and gender.', 'Buscar por apellido o nombre': 'Search by name', 'Hombres': 'Men', 'Mujeres': 'Women', 'biografías': 'biographies',
  "¿Quién está detrás de Science's Up?": "Who is behind Science's Up?",
  'DyNGoS somos un grupo de investigadores y docentes de distintos campos de la ciencia interesados en el desarrollo y uso de la ludificación y la gamificación para promover, motivar y enseñar ciencia.': 'DyNGoS is a group of researchers and teachers from different fields of science interested in developing and using gamification to promote, motivate and teach science.',
  "¿Quién ha hecho Science's Up?": "Who made Science's Up?", 'Idea original:': 'Original idea:', 'Recopilación y base de datos:': 'Compilation and database:', 'Programación WebApp:': 'WebApp development:', 'Testeo y mejoras:': 'Testing and improvements:', 'Diseño y maquetación de logo:': 'Logo design:'
};
const tables = { en };
export const langs = ['es', ...Object.keys(tables)];
let lang = localStorage.getItem('lang') || (navigator.language || 'es').slice(0, 2);
if (!langs.includes(lang)) lang = 'en';
export const getLang = () => lang;
export function setLang(l) { lang = l; localStorage.setItem('lang', l); document.documentElement.lang = l; }
export function t(key, vars) {
  let s = lang === 'es' ? key : tables[lang][key] ?? (console.warn('Sin traducir:', key), key);
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}
document.documentElement.lang = lang;
