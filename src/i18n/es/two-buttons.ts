import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/two-buttons/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Dos botones' },
  goal: { text: 'Hace clic con el botón derecho del mouse y lo distingue del clic izquierdo.' },
  instruction: { text: 'Cada cosa muestra un mouse. Haz clic con el botón encendido.' },
  trackpad: { text: 'En un panel táctil, haz clic o toca con dos dedos para hacer clic derecho.' },
  tapInstruction: { text: 'Cada cosa muestra un dedo. Toca, o mantén presionado.' },
  holdTip: { text: 'Tocar y mantener funciona como clic derecho.' },
  tapOnce: { text: 'Toca rápido.', allow: ['countdown'] },
  holdDown: { text: 'Toca y mantén tu dedo presionado.' },
  useLeft: { text: 'Haz clic con el botón izquierdo.' },
  useRight: { text: 'Haz clic con el botón derecho. En un panel táctil, haz clic o toca con dos dedos.' },
  left: { text: 'Izquierdo' },
  right: { text: 'Derecho' },
  tap: { text: 'Tocar' },
  hold: { text: 'Mantener' },
});
