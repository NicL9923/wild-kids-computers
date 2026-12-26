import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/fix-it/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Arréglalo' },
  goal: {
    text: 'Resuelve problemas sencillos: sonido apagado, ventana minimizada, oculta detrás de otra, salida de la pantalla, app trabada o batería baja.',
  },
  instruction: { text: 'Algo falta arreglar en esta computadora. Arréglalo.' },
  soundOff: { text: 'El sonido está apagado. Vuélvelo a encender.' },
  soundProblem: { text: 'No se escucha nada. La bocina tiene una línea encima.' },
  minimized: { text: 'Una ventana está guardada en la barra de abajo. Tráela de vuelta.' },
  minimizedNoteProblem: { text: 'Estabas escribiendo una nota. ¿Dónde quedó?' },
  minimizedProblem: { text: 'Tenías una ventana abierta. ¿Dónde quedó?' },
  behind: { text: 'Una ventana está escondida detrás de otra. Pásala al frente.' },
  behindProblem: { text: 'Una de tus ventanas está escondida. ¿Puedes encontrarla?' },
  offSide: { text: 'Una ventana se salió del borde de la pantalla. Muévela de regreso.' },
  offSideProblem: { text: 'Falta parte de esta ventana.' },
  frozen: { text: 'Cierra la app que dejó de responder y ábrela otra vez.' },
  frozenProblem: { text: 'Esta app dejó de responder.' },
  battery: { text: 'Conecta el cargador para darle energía a la computadora.' },
  batteryProblem: { text: 'La batería está casi vacía.' },
});
