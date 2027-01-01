import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/pause-and-choose/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Pausa y elige' },
  goal: {
    text: 'Identifica trucos de diseño en una app de videos de juguete, como la reproducción automática y las listas sin fin, y los apaga para poder parar con calma.',
  },
  instruction: {
    text: 'Mira esta app de videos de juguete. Toca lo que la app usa para que sea difícil parar.',
  },
  instructionTwo: {
    text: 'Mira esta app de videos de juguete. Toca las dos partes hechas para que sea difícil parar.',
  },
  switchInstruction: {
    text: 'Ahora abre Ajustes en la app de videos de juguete y apaga ese truco.',
  },
  switchInstructionTwo: {
    text: 'Ahora abre Ajustes en la app de videos de juguete y apaga los dos trucos.',
  },
  reflectInstruction: {
    text: '¿Por qué a veces cuesta parar en apps como esta? Elige la mejor respuesta.',
  },
  windowTitle: { text: 'Videos de juguete' },
  upNextHeading: { text: 'A continuación' },
  calmSideNote: { text: 'Sin siguiente video automático.' },
  settingsButton: { text: 'Ajustes' },
  settingsHeading: { text: 'Ajustes de Videos de juguete' },
  backToVideo: { text: 'Volver al video' },
  pauseButton: { text: 'Pausa' },
  volumeLabel: { text: 'Volumen' },
  switchOn: { text: 'Encendido' },
  switchOff: { text: 'Apagado' },
  calmBanner: { text: 'Vista tranquila: este video termina y tú eliges qué hacer después.' },
  finishLine: { text: 'Encontraste los trucos de diseño y los apagaste.' },
  togetherLine: {
    text: 'Revisen juntos los ajustes de reproducción automática en una app de videos que usen en casa.',
  },

  clipOtters: { text: 'Nutrias nadando' },
  clipClouds: { text: 'Formas en las nubes' },
  clipFrogs: { text: 'Ranas en el estanque' },
  clipBread: { text: 'Hornear pan tibio' },
  clipKites: { text: 'Cometas de papel' },
  clipSnails: { text: 'Paseo de caracoles' },

  pullAutoplayLabel: { text: 'El siguiente video empieza solo' },
  pullEndlessLabel: { text: 'Siguen cargando más videos sin fin' },
  pullAlertLabel: { text: 'Círculo rojo: videos nuevos esperando' },
  pullGiantNextLabel: { text: 'Ver el siguiente video ahora' },
  tinyCloseLabel: { text: 'Cerrar' },

  settingAutoplay: { text: 'Reproducir siguiente automáticamente' },
  settingEndless: { text: 'Lista de videos sin fin' },
  settingAlert: { text: 'Círculos llamativos de aviso' },
  settingGiantNext: { text: 'Botón gigante de siguiente' },

  whyAutoplay: {
    text: 'La reproducción automática empieza otro video antes de que elijas. Es el diseño lo que jala tu atención, y puedes apagarlo.',
  },
  whyEndless: {
    text: 'Una lista sin fin no tiene dónde parar. El diseño te jala a seguir bajando, y puedes apagarlo.',
  },
  whyAlert: {
    text: 'Los círculos llamativos están hechos para atraer tu mirada. Es el diseño lo que jala tu atención, y puedes apagarlo.',
  },
  whyGiantNext: {
    text: 'Un botón gigante de siguiente hace más fácil ver otro video que cerrar. Puedes cambiar a botones claros.',
  },
  helpfulControlNudge: {
    text: 'Ese control te ayuda a mirar con calma. Busca una parte hecha para jalarte a ver otro video.',
  },
  wrongSettingNudge: {
    text: 'Prueba apagar el truco que acabas de encontrar.',
  },

  reflectRight: {
    text: 'La app fue diseñada para jalarte al siguiente video, y tú puedes apagar esas opciones.',
  },
  reflectWrongColors: { text: 'Porque la pantalla muestra colores de la naturaleza como azul y verde.' },
  reflectWrongSound: { text: 'Porque una app de videos solo se detiene cuando se apaga el volumen.' },
  reflectTryAgain: {
    text: 'Recuerda lo que apagaste: es el diseño de la app lo que jala, y apagarlo te devuelve el control.',
  },
});
