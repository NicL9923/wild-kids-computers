import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/the-toy-web/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'La web de juguete' },
  goal: {
    text: 'Sigue enlaces, vuelve atrás, usa pestañas y la barra de arriba, elige resultados útiles y encuentra una descarga guardada.',
  },
  instruction: { text: 'Usa la web de juguete para encontrar la página.' },

  goBack: { text: 'Ahora vuelve a la página anterior.' },
  openNewTab: { text: 'Abre una pestaña nueva.' },
  wrongResult: { text: 'Esa página trata de otra cosa. Vuelve atrás y prueba otra.' },
  openDownloads: { text: 'Ahora abre Archivos, ve a Descargas y abre la nota que guardaste.' },

  linkPonds: { text: 'Haz clic en el enlace a Estanques.' },
  linkPondsTouch: { text: 'Toca el enlace a Estanques.' },
  linkTadpoles: { text: 'Haz clic en el enlace a Renacuajos.' },
  linkTadpolesTouch: { text: 'Toca el enlace a Renacuajos.' },
  linkWind: { text: 'Haz clic en el enlace a Viento.' },
  linkWindTouch: { text: 'Toca el enlace a Viento.' },
  linkClouds: { text: 'Haz clic en el enlace a Nubes.' },
  linkCloudsTouch: { text: 'Toca el enlace a Nubes.' },
  linkBats: { text: 'Haz clic en el enlace a Murciélagos.' },
  linkBatsTouch: { text: 'Toca el enlace a Murciélagos.' },
  linkFlowers: { text: 'Haz clic en el enlace a Flores.' },
  linkFlowersTouch: { text: 'Toca el enlace a Flores.' },
  linkIcebergs: { text: 'Haz clic en el enlace a Icebergs.' },
  linkIcebergsTouch: { text: 'Toca el enlace a Icebergs.' },
  linkMoon: { text: 'Haz clic en el enlace a La Luna.' },
  linkMoonTouch: { text: 'Toca el enlace a La Luna.' },
  linkRocks: { text: 'Haz clic en el enlace a Rocas.' },
  linkRocksTouch: { text: 'Toca el enlace a Rocas.' },

  typeFrogs: { text: 'Escribe ranas en la barra de arriba y presiona Ir.' },
  typeKites: { text: 'Escribe cometas en la barra de arriba y presiona Ir.' },
  typeOwls: { text: 'Escribe búhos en la barra de arriba y presiona Ir.' },
  typeBees: { text: 'Escribe abejas en la barra de arriba y presiona Ir.' },
  typeStars: { text: 'Escribe estrellas en la barra de arriba y presiona Ir.', allow: ['star'] },
  typePenguins: { text: 'Escribe pingüinos en la barra de arriba y presiona Ir.' },
  typeWhales: { text: 'Escribe ballenas en la barra de arriba y presiona Ir.' },
  typeTadpoles: { text: 'Escribe renacuajos en la barra de arriba y presiona Ir.' },
  typeRainbows: { text: 'Escribe arcoíris en la barra de arriba y presiona Ir.' },
  typeVolcanoes: { text: 'Escribe volcanes en la barra de arriba y presiona Ir.' },

  askFrogs: { text: 'Averigua qué comen las ranas.' },
  askBees: { text: 'Averigua qué recogen las abejas de las flores.' },
  askWhales: { text: 'Averigua qué comen las ballenas azules.' },
  askPenguins: { text: 'Averigua qué mantiene calientes a los pingüinos en el agua fría.' },
  askTadpoles: { text: 'Averigua con qué respiran los renacuajos bajo el agua.' },
  askRainbows: { text: 'Averigua qué forma un arcoíris en el cielo.' },

  downloadFrogs: { text: 'Guarda la nota de Ranas en Descargas.' },
  downloadPonds: { text: 'Guarda la nota de Estanques en Descargas.' },
  downloadKites: { text: 'Guarda la nota de Cometas en Descargas.' },
  downloadOwls: { text: 'Guarda la nota de Búhos en Descargas.' },
  downloadStars: { text: 'Guarda la nota de Estrellas en Descargas.', allow: ['star'] },
  downloadBees: { text: 'Guarda la nota de Abejas en Descargas.' },
  downloadPenguins: { text: 'Guarda la nota de Pingüinos en Descargas.' },
  downloadWhales: { text: 'Guarda la nota de Ballenas en Descargas.' },

  feedTapAnimals: { text: 'Toca dos videos de Animales y mira cómo se reduce la lista de sugerencias.' },
  feedTapSpace: { text: 'Toca dos videos de Espacio y mira cómo se reduce la lista de sugerencias.' },
  feedTapCrafts: { text: 'Toca dos videos de Manualidades y mira cómo se reduce la lista de sugerencias.' },
  feedTapMusic: { text: 'Toca dos videos de Música y mira cómo se reduce la lista de sugerencias.' },
  feedWidenNow: {
    text: 'Mira ¿Por qué estoy viendo esto? La lista se redujo a un solo tema. Toca otro tema o Mostrar todos los temas para volver a abrirla.',
  },
});
