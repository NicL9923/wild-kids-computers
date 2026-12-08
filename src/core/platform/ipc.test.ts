import { describe, expect, it } from 'vitest';
import { BRIDGE_METHODS, channelFor, CLOSE_REQUEST_CHANNEL, MENU_COMMAND_CHANNEL } from './ipc.ts';

describe('IPC channels', () => {
  it('gives every method and main-to-renderer event its own wkc: channel', () => {
    const channels = [...BRIDGE_METHODS.map(channelFor), CLOSE_REQUEST_CHANNEL, MENU_COMMAND_CHANNEL];
    expect(new Set(channels).size).toBe(channels.length);
    // The wkc: prefix keeps the app's channels apart from any Electron or library channel.
    expect(channels.every((channel) => channel.startsWith('wkc:'))).toBe(true);
  });
});
