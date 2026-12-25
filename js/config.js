// Configuración pública del proyecto de Firebase (no es secreta: la protegen las
// reglas de database.rules.json). Con null la app arranca en modo de prueba: las
// partidas solo se comparten entre pestañas de un mismo navegador.
export const firebaseConfig = {
  apiKey: 'AIzaSyAUXV0bWUxDg_7ei3WCpkvzVdgiHpWyeDA',
  authDomain: 'sciencesup.firebaseapp.com',
  databaseURL: 'https://sciencesup-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'sciencesup',
  storageBucket: 'sciencesup.firebasestorage.app',
  messagingSenderId: '308455402100',
  appId: '1:308455402100:web:2f04b198dabb435062bf21'
};
