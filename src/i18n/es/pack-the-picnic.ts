import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/computer-skills/activities/pack-the-picnic/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Empaca el pícnic' },
  goal: { text: 'Mueve cosas a su lugar arrastrando o haciendo clic y clic.' },
  instruction: { text: 'Pon la comida en la canasta.' },
  spots: { text: 'Pon cada comida sobre su sombra en el mantel.' },
  earlyDropBasket: { text: 'Puedes hacer clic en la comida y luego en la canasta.' },
  earlyDropBasketTouch: { text: 'Puedes tocar la comida y luego tocar la canasta.' },
  earlyDropSpots: { text: 'Puedes hacer clic en la comida y luego en su sombra.' },
  earlyDropSpotsTouch: { text: 'Puedes tocar la comida y luego tocar su sombra.' },
});
