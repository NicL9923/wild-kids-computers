import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../app/shell/strings.ts';

export const translations = defineTranslations('es', strings, {
  grownUps: { text: 'Adultos' },
  notFound: { text: 'Este lugar todavía no está listo.' },
  tryAgain: { text: 'Intentar de nuevo' },
  notOpened: { text: 'Este lugar no se abrió. Intenta de nuevo o vuelve al prado.' },
  appNotOpened: { text: 'Esto no se abrió. Intenta de nuevo o busca a un adulto.' },
});
