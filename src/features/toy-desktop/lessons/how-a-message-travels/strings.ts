import { defineStrings } from '../../../../core/strings/defineStrings.ts';

export const strings = defineStrings('how-a-message-travels', {
  title: { text: 'How a message travels' },
  goal: {
    text: 'Splits a picture into numbered packets, sends them across different network routes, resends a missing packet, and rebuilds the picture in order.',
    silent: 'parent',
  },
  instruction: { text: 'Press Split into packets to break this picture into numbered pieces.' },
  sendInstruction: { text: 'Send each packet across an open route. Use more than one route.' },
  resendInstruction: {
    text: 'One packet got lost along the way. Press Ask for missing packet to send just that piece again.',
  },
  rebuildInstruction: {
    text: 'The packets arrived out of order. Put each numbered packet into its matching slot to rebuild the picture.',
  },
  rebuildInstructionInOrder: {
    text: 'All the packets arrived. Put each numbered packet into its matching slot to rebuild the picture.',
  },
  windowTitle: { text: 'Packet simulator', silent: 'decorative' },
  senderLabel: { text: 'Sender', silent: 'decorative' },
  receiverLabel: { text: 'Receiver', silent: 'decorative' },
  routerLabel: { text: 'Router', silent: 'decorative' },
  networkMapLabel: { text: 'Network map from sender through routers to receiver', silent: 'decorative' },
  lostOnWireTag: { text: 'Lost', silent: 'decorative' },
  waitingLabel: { text: 'Waiting for packets', silent: 'decorative' },
  routesLabel: { text: 'Network routes', silent: 'decorative' },
  inboxLabel: { text: 'Arrived packets', silent: 'decorative' },
  frameLabel: { text: 'Rebuilt picture', silent: 'decorative' },
  splitButton: { text: 'Split into packets' },
  resendButton: { text: 'Ask for missing packet' },
  routeNorth: { text: 'North route (1 hop)' },
  routeMiddle: { text: 'Middle route (2 hops)' },
  routeSouth: { text: 'South route (3 hops)' },
  blockedTag: { text: 'Blocked', silent: 'decorative' },
  fullTag: { text: 'Full', silent: 'decorative' },
  openTag: { text: 'Open', silent: 'decorative' },
  nextPacketLabel: { text: 'Next packet to send', silent: 'decorative' },
  routeBlockedNudge: { text: 'That route is blocked right now. Pick an open route.' },
  routeFullNudge: { text: 'That route is busy. Pick another open route.' },
  useSecondRouteNudge: { text: 'Try sending at least one packet on another open route too.' },
  packetLostBanner: { text: 'A packet did not arrive. The receiver knows its number is missing.' },
  slotMismatchNudge: { text: 'Match the packet number to the same slot number.' },
  rebuiltSuccess: {
    text: 'The packets took different routes and arrived out of order, yet their numbers rebuilt your picture.',
  },
  rebuiltSuccessInOrder: {
    text: 'The packets took different routes and their numbers rebuilt your picture.',
  },
  finishLine: { text: 'You split a picture into packets, routed them around trouble, and rebuilt it.' },
  togetherLine: {
    text: 'Talk about how a big video or photo splits into tiny numbered pieces to travel across cables.',
  },
});
