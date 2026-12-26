import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/shared/strings.ts';

export const translations = defineTranslations('es', strings, {
  shift: { text: 'Mayús' },
  control: { text: 'Ctrl' },
  command: { text: '⌘ Comando' },
  space: { text: 'Espacio' },
  enter: { text: 'Enter' },
  return: { text: 'Retorno' },
  backspace: { text: 'Retroceso' },
  delete: { text: 'delete' },
  forwardDelete: { text: 'Suprimir' },
  forwardDeleteMac: { text: 'fn delete' },
  up: { text: 'flecha arriba' },
  down: { text: 'flecha abajo' },
  left: { text: 'flecha izquierda' },
  right: { text: 'flecha derecha' },
});
