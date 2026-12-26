import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/type-your-name/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Escribe tu nombre' },
  goal: { text: 'Escribe su propio nombre en el teclado y lo ve en un letrero, bandera o barco.' },
  instruction: { text: 'Escribe tu nombre.' },
  sampleInstruction: { text: 'Escribe el nombre de la tarjeta.' },
  holdShift: { text: 'Mantén Mayús para una letra mayúscula.' },
  tapShift: { text: 'Toca Mayús y luego la letra para una mayúscula.' },
  spaceKey: { text: 'barra espaciadora' },
  dashKey: { text: 'guion' },
  apostropheKey: { text: 'apóstrofo' },
  nameCard: { text: 'Tarjeta de nombre' },
  doorSign: { text: 'Letrero de puerta' },
  flag: { text: 'Bandera' },
  boat: { text: 'Barco' },
});
