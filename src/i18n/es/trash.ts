import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/trash/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Papelera' },
  goal: { text: 'Borra un archivo poniéndolo en la papelera, luego lo busca ahí y lo restaura.' },
  instruction: { text: 'Pon una imagen en la papelera y luego tráela de vuelta.' },
  goalFox: { text: 'Pon la imagen del zorro en la papelera. Luego recupérala.' },
  goalSunflower: { text: 'Pon la imagen del girasol en la papelera. Luego recupérala.' },
  goalBoat: { text: 'Pon la imagen del barco en la papelera. Luego recupérala.' },
  goalRainbow: { text: 'Pon la imagen del arcoíris en la papelera. Luego recupérala.' },
  goalButterfly: { text: 'Pon la imagen de la mariposa en la papelera. Luego recupérala.' },
  goalTractor: { text: 'Pon la imagen del tractor en la papelera. Luego recupérala.' },
  deleteFox: {
    text: 'Pon la imagen del zorro en la papelera. Haz clic en sus puntos y luego en Papelera.',
    allow: ['point'],
  },
  deleteSunflower: {
    text: 'Pon la imagen del girasol en la papelera. Haz clic en sus puntos y luego en Papelera.',
    allow: ['point'],
  },
  deleteBoat: {
    text: 'Pon la imagen del barco en la papelera. Haz clic en sus puntos y luego en Papelera.',
    allow: ['point'],
  },
  deleteRainbow: {
    text: 'Pon la imagen del arcoíris en la papelera. Haz clic en sus puntos y luego en Papelera.',
    allow: ['point'],
  },
  deleteButterfly: {
    text: 'Pon la imagen de la mariposa en la papelera. Haz clic en sus puntos y luego en Papelera.',
    allow: ['point'],
  },
  deleteTractor: {
    text: 'Pon la imagen del tractor en la papelera. Haz clic en sus puntos y luego en Papelera.',
    allow: ['point'],
  },
  deleteFoxTouch: {
    text: 'Pon la imagen del zorro en la papelera. Toca sus puntos y luego Papelera.',
    allow: ['point'],
  },
  deleteSunflowerTouch: {
    text: 'Pon la imagen del girasol en la papelera. Toca sus puntos y luego Papelera.',
    allow: ['point'],
  },
  deleteBoatTouch: {
    text: 'Pon la imagen del barco en la papelera. Toca sus puntos y luego Papelera.',
    allow: ['point'],
  },
  deleteRainbowTouch: {
    text: 'Pon la imagen del arcoíris en la papelera. Toca sus puntos y luego Papelera.',
    allow: ['point'],
  },
  deleteButterflyTouch: {
    text: 'Pon la imagen de la mariposa en la papelera. Toca sus puntos y luego Papelera.',
    allow: ['point'],
  },
  deleteTractorTouch: {
    text: 'Pon la imagen del tractor en la papelera. Toca sus puntos y luego Papelera.',
    allow: ['point'],
  },
  dragFox: { text: 'Arrastra la imagen del zorro hasta la Papelera.' },
  dragSunflower: { text: 'Arrastra la imagen del girasol hasta la Papelera.' },
  dragBoat: { text: 'Arrastra la imagen del barco hasta la Papelera.' },
  dragRainbow: { text: 'Arrastra la imagen del arcoíris hasta la Papelera.' },
  dragButterfly: { text: 'Arrastra la imagen de la mariposa hasta la Papelera.' },
  dragTractor: { text: 'Arrastra la imagen del tractor hasta la Papelera.' },
  openTrash: { text: 'Ahora abre la papelera. Haz clic en Papelera.' },
  openTrashTouch: { text: 'Ahora abre la papelera. Toca Papelera.' },
  restore: { text: 'Trae la imagen de vuelta. Haz clic en ella y luego en Restaurar.' },
  restoreTouch: { text: 'Trae la imagen de vuelta. Toca la imagen y luego Restaurar.' },
});
