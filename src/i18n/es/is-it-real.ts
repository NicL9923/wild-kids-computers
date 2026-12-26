import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/is-it-real/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: '¿Es real?' },
  goal: {
    text: 'Revisa pistas sobre quién envió una imagen, si aparece en otros lugares y qué dice un adulto antes de decidir si es real.',
  },
  instruction: { text: 'Abre una pista y luego decide si esta imagen es real.' },
  windowTitle: { text: 'Revisar imagen' },
  checkClueFirst: { text: 'Abre una pista antes de responder.' },

  clueSender: { text: '¿Quién la envió?' },
  clueElsewhere: { text: '¿Está en otro lado?' },
  clueGrownUp: { text: 'Preguntar a un adulto' },

  real: { text: 'Real' },
  madeUp: { text: 'Inventada' },
  notSure: { text: 'Aún no sé' },

  whyReal: { text: 'Las guías confiables y un adulto dicen que esto es real.' },
  whyMadeUp: { text: 'Las pistas muestran que esta imagen se inventó como broma o dibujo.' },
  whyNotSure: { text: 'Las pistas aún no alcanzan, así que "Aún no sé" es la mejor opción.' },

  'giant-fox-claim': { text: 'Un zorro tan grande como una casa.' },
  'giant-fox-alt': { text: 'Dibujo de un zorro naranja gigante junto a una casita.' },
  'giant-fox-sender': { text: 'Una página de bromas envió esta imagen.' },
  'giant-fox-elsewhere': { text: 'Ninguna guía de naturaleza muestra un zorro de ese tamaño.' },
  'giant-fox-grownup': { text: 'Un adulto dice que la dibujaron como broma.' },

  'flying-turtle-claim': { text: 'Una tortuga voló sobre el pueblo.' },
  'flying-turtle-alt': { text: 'Dibujo de una tortuga verde con alas de pájaro sobre un pueblo.' },
  'flying-turtle-sender': { text: 'Una página de caricaturas publicó esta imagen.' },
  'flying-turtle-elsewhere': { text: 'Ninguna guía de animales muestra una tortuga voladora.' },
  'flying-turtle-grownup': { text: 'Un adulto dice que alguien le dibujó las alas.' },

  'purple-penguin-claim': { text: 'Un pingüino morado gobierna el hielo.' },
  'purple-penguin-alt': { text: 'Dibujo de un pingüino morado con corona dorada en el hielo.' },
  'purple-penguin-sender': { text: 'Una juguetería la envió para vender gorras.' },
  'purple-penguin-elsewhere': { text: 'Ninguna página de zoológico muestra un pingüino morado.' },
  'purple-penguin-grownup': { text: 'Un adulto dice que es un dibujo inventado.' },

  'rainbow-arc-claim': { text: 'Puede salir un arcoíris después de la lluvia.' },
  'rainbow-arc-alt': { text: 'Dibujo de un arcoíris sobre colinas verdes y una nube de lluvia.' },
  'rainbow-arc-sender': { text: 'Una guía del clima compartió esta imagen.' },
  'rainbow-arc-elsewhere': { text: 'Muchas páginas de ciencia también lo muestran.' },
  'rainbow-arc-grownup': { text: 'Un adulto dice que el sol y la lluvia lo forman.' },

  'owl-head-turn-claim': { text: 'Un búho puede girar mucho la cabeza hacia atrás.' },
  'owl-head-turn-alt': { text: 'Dibujo de un búho café girando la cabeza hacia atrás en una rama.' },
  'owl-head-turn-sender': { text: 'Una guía de aves compartió esta imagen.' },
  'owl-head-turn-elsewhere': { text: 'Muchas páginas de aves muestran lo mismo.' },
  'owl-head-turn-grownup': { text: 'Un adulto dice que los búhos giran mucho la cabeza.' },

  'floating-iceberg-claim': { text: 'La mayor parte de un iceberg queda bajo el agua.' },
  'floating-iceberg-alt': { text: 'Dibujo de un iceberg con la mayor parte del hielo bajo el mar.' },
  'floating-iceberg-sender': { text: 'Una guía del océano compartió esta imagen.' },
  'floating-iceberg-elsewhere': { text: 'Otras páginas del océano muestran el mismo dato.' },
  'floating-iceberg-grownup': { text: 'Un adulto dice que casi todo queda bajo el agua.' },

  'meadow-glow-claim': { text: 'Este bichito brilló anoche en nuestro parque.' },
  'meadow-glow-alt': { text: 'Dibujo de un bichito verde que brilla sobre una hoja de noche.' },
  'meadow-glow-sender': { text: 'La envió alguien que no conoces.' },
  'meadow-glow-elsewhere': { text: 'Ninguna otra página la menciona todavía.' },
  'meadow-glow-grownup': { text: 'Un adulto no puede saberlo con una sola imagen.' },

  'double-tree-claim': { text: 'Una tormenta enredó estos dos árboles.' },
  'double-tree-alt': { text: 'Dibujo de dos pinos enredados en una colina.' },
  'double-tree-sender': { text: 'Una amistad la reenvió desde otro chat.' },
  'double-tree-elsewhere': { text: 'No se puede saber de dónde salió primero.' },
  'double-tree-grownup': { text: 'Un adulto dice que necesitamos más datos.' },

  'missing-park-duck-claim': { text: 'Este pato vive en el estanque de tu escuela.' },
  'missing-park-duck-alt': { text: 'Dibujo de un pato amarillo junto a una banca y un estanque.' },
  'missing-park-duck-sender': { text: 'Llegó en un mensaje sin fecha.' },
  'missing-park-duck-elsewhere': { text: 'Ninguna nota de la escuela habla de este pato.' },
  'missing-park-duck-grownup': { text: 'Un adulto dice que revisemos antes de decidir.' },
});
