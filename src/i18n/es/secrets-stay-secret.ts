import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/secrets-stay-secret/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Los secretos se guardan' },
  goal: {
    text: 'Cuida lo privado: crea una contraseña de juego larga y mezclada, y separa datos privados de los que sí se pueden compartir.',
  },
  instruction: {
    text: 'Crea una contraseña de juego. Nunca escribas una contraseña real aquí. Haz clic en las piezas para hacerla larga y fuerte.',
  },
  instructionTouch: {
    text: 'Crea una contraseña de juego. Nunca escribas una contraseña real aquí. Toca las piezas para hacerla larga y fuerte.',
  },
  sort: {
    text: 'Ahora ordena las tarjetas. Lo privado va en la caja cerrada. Lo que sí se puede compartir va en la caja abierta.',
  },
  sortYoung: {
    text: 'Lo privado va en la caja cerrada. Lo que se puede compartir va en la caja abierta.',
  },
  passwordHidden: { text: 'Contraseña de juego oculta' },
  password: { text: 'Contraseña de juego' },
  pieces: { text: 'Piezas' },
  takeOff: { text: 'Quitar la última pieza' },
  strength: { text: 'Qué tan fuerte es' },
  empty: { text: 'Nada todavía' },
  weak: { text: 'Débil. Agrega más piezas.' },
  okay: { text: 'Bien. Más larga es más fuerte.' },
  strong: { text: 'Fuerte. Larga y mezclada.' },
  keepPrivate: { text: 'Mantener privado' },
  fineToShare: { text: 'Se puede compartir' },
  cards: { text: 'Tarjetas para ordenar' },
  isPrivate: { text: 'Eso es privado. Va en la caja cerrada.' },
  isFine: { text: 'Eso sí se puede compartir. Va en la caja abierta.' },
  homeAddress: { text: 'La dirección de tu casa' },
  fullNameBirthday: { text: 'Tu nombre completo y cumpleaños' },
  phoneNumber: { text: 'Tu número de teléfono' },
  yourPassword: { text: 'Tu contraseña' },
  favoriteColor: { text: 'Tu color favorito' },
  favoriteAnimal: { text: 'Tu animal favorito' },
  favoriteFood: { text: 'Tu comida favorita' },
  favoriteSong: { text: 'Tu canción favorita' },
  schoolName: { text: 'El nombre de tu escuela' },
  familyPhoto: { text: 'Una foto de tu familia' },
  whereYouAre: { text: 'Dónde estás ahora mismo' },
  parentPhoneCode: { text: 'El código que llegó al teléfono de mamá o papá' },
  joke: { text: 'Un chiste que sabes' },
  game: { text: 'Un juego que te gusta' },
  drawCat: { text: 'Cómo dibujar un gato' },
  weather: { text: 'El clima de hoy' },
});
