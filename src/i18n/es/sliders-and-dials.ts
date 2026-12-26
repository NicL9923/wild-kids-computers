import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/sliders-and-dials/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Barras y perillas' },
  goal: { text: 'Arrastra una barra o gira una perilla hasta un lugar exacto.' },
  instruction: { text: 'Desliza o gira cada una hasta llegar a su bandera.' },
  lookForFlag: { text: 'Busca la bandera. Detente justo ahí.' },
  slider: { text: 'Barra' },
  dial: { text: 'Perilla' },
});
