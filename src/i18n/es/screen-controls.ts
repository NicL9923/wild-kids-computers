import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../core/strings/shared/controls.ts';

export const translations = defineTranslations('es', strings, {
  replay: { text: 'Escuchar otra vez' },
  soundOff: { text: 'Sonido apagado' },
  goBack: { text: 'Volver' },
  backToMeadow: { text: 'Volver al prado' },
});
