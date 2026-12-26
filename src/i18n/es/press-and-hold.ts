import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/press-and-hold/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Presiona y mantén' },
  goal: { text: 'Mantiene presionado un botón hasta que crece una flor y luego suelta.' },
  instruction: { text: 'Mantén presionado el botón sobre la regadera hasta que se abra la flor.' },
  touchInstruction: { text: 'Mantén tu dedo sobre la regadera hasta que se abra la flor.' },
  wateringCan: { text: 'Regadera' },
  keepHolding: { text: 'Sigue presionando hasta que se abra.' },
});
