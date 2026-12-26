import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../platform/strings.ts';

export const translations = defineTranslations('es', strings, {
  guidedHeading: { text: 'Mantener a tu hijo en la app' },
  guidedAbout: {
    text: 'Activa Acceso guiado en Configuración. Luego presiona tres veces el botón lateral o superior.',
  },
  guidedTitle: { text: 'Mantener al niño en la app' },
  guidedSteps: {
    text: 'En iPhone y iPad se usa Acceso guiado para quedarse en una sola app. Actívalo en Configuración, Accesibilidad, Acceso guiado. Luego abre Wild Kids y presiona tres veces el botón lateral, superior o de inicio.',
  },
  forgotPinIos: {
    text: 'Abre la app Configuración, toca Wild Kids y activa "Remove parent PIN" para quitar el PIN de adultos. Luego vuelve a abrir Wild Kids. Los perfiles, los ajustes y los dibujos se conservan.',
  },
  privacyTitle: { text: 'Privacidad' },
  privacyStatement: {
    text: 'Wild Kids no recolecta ni envía nada. No hay cuentas, anuncios ni seguimiento, y la app nunca usa internet. Los perfiles, el progreso y los dibujos se quedan en este dispositivo hasta que los borres aquí o elimines la app. Un dibujo o un respaldo solo sale cuando un adulto lo guarda, comparte o imprime. El respaldo propio del dispositivo puede incluir los datos de la app.',
  },
});
