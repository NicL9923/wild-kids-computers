import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/controls/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Controles' },
  goal: {
    text: 'Usa una casilla, botones de opción, una lista desplegable, una barra, un campo de texto y una lista desplazable para cambiar ajustes.',
  },
  instruction: { text: 'Cambia los ajustes para que queden igual que la tarjeta.' },
  card: { text: 'Déjalo así' },
  namesOn: { text: 'Marca la casilla para mostrar los nombres bajo los íconos.' },
  namesOff: { text: 'Desmarca la casilla para ocultar los nombres bajo los íconos.' },
  chooseBackground: { text: 'Elige este fondo:' },
  chooseIconSize: { text: 'Abre la lista de tamaño de íconos y elige:' },
  brightnessLowest: { text: 'Desliza el brillo hasta abajo.' },
  brightnessMiddle: { text: 'Desliza el brillo hasta el medio.' },
  typeName: { text: 'Escribe este nombre de computadora:' },
  chooseSound: { text: 'Desplaza los sonidos de aviso y elige:' },
  lowest: { text: 'Hasta abajo' },
  middle: { text: 'Al medio' },
  shown: { text: 'Visibles' },
  hidden: { text: 'Ocultos' },
  fox: { text: 'Zorro' },
  owl: { text: 'Búho' },
  frog: { text: 'Rana' },
  bee: { text: 'Abeja' },
  notYet: { text: 'Todavía no' },
  matches: { text: 'Listo' },
  otherChoice: { text: 'Ese es otro. Mira la tarjeta otra vez.' },
});
