import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../features/toy-desktop/lessons/how-a-message-travels/strings.ts';

export const translations = defineTranslations('es', strings, {
  title: { text: 'Cómo viaja un mensaje' },
  goal: {
    text: 'Divide una imagen en paquetes numerados, los envía por distintas rutas de red, reenvía un paquete perdido y reconstruye la imagen en orden.',
  },
  instruction: { text: 'Presiona Dividir en paquetes para partir esta imagen en piezas numeradas.' },
  sendInstruction: { text: 'Envía cada paquete por una ruta abierta. Usa más de una ruta.' },
  resendInstruction: {
    text: 'Un paquete se perdió en el camino. Presiona Pedir paquete faltante para enviar solo esa pieza otra vez.',
  },
  rebuildInstruction: {
    text: 'Los paquetes llegaron en desorden. Pon cada paquete numerado en su espacio para armar la imagen.',
  },
  rebuildInstructionInOrder: {
    text: 'Llegaron todos los paquetes. Pon cada paquete numerado en su espacio para armar la imagen.',
  },
  windowTitle: { text: 'Simulador de paquetes' },
  senderLabel: { text: 'Quien envía' },
  receiverLabel: { text: 'Quien recibe' },
  routerLabel: { text: 'Enrutador' },
  networkMapLabel: { text: 'Mapa de red desde quien envía, por los enrutadores, hasta quien recibe' },
  lostOnWireTag: { text: 'Perdido' },
  waitingLabel: { text: 'Esperando paquetes' },
  routesLabel: { text: 'Rutas de la red' },
  inboxLabel: { text: 'Paquetes recibidos' },
  frameLabel: { text: 'Imagen armada' },
  splitButton: { text: 'Dividir en paquetes' },
  resendButton: { text: 'Pedir paquete faltante' },
  routeNorth: { text: 'Ruta norte (1 salto)' },
  routeMiddle: { text: 'Ruta centro (2 saltos)' },
  routeSouth: { text: 'Ruta sur (3 saltos)' },
  blockedTag: { text: 'Bloqueada' },
  fullTag: { text: 'Llena' },
  openTag: { text: 'Abierta' },
  nextPacketLabel: { text: 'Siguiente paquete por enviar' },
  routeBlockedNudge: { text: 'Esa ruta está bloqueada ahora. Elige una ruta abierta.' },
  routeFullNudge: { text: 'Esa ruta está llena. Elige otra ruta abierta.' },
  useSecondRouteNudge: { text: 'Envía al menos un paquete por otra ruta abierta también.' },
  packetLostBanner: { text: 'Un paquete no llegó. Quien recibe sabe qué número falta.' },
  slotMismatchNudge: { text: 'Haz coincidir el número del paquete con el mismo número de espacio.' },
  rebuiltSuccess: {
    text: 'Los paquetes tomaron distintas rutas y llegaron en desorden, pero sus números permitieron armar la imagen.',
  },
  rebuiltSuccessInOrder: {
    text: 'Los paquetes tomaron distintas rutas y sus números permitieron armar la imagen.',
  },
  finishLine: { text: 'Dividiste una imagen en paquetes, los enviaste por rutas distintas y la volviste a armar.' },
  togetherLine: {
    text: 'Conversen sobre cómo una foto o un video se divide en pedacitos numerados para viajar por los cables.',
  },
});
