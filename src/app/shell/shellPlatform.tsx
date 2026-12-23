import { createContext, use, useSyncExternalStore, type ReactNode } from 'react';
import type { PlatformBridge } from '../../core/platform/bridge.ts';
import type { DeviceTraits } from '../../core/platform/device.ts';
import { deviceTraitsStore } from '../../platform/deviceTraits.ts';
import { getBridge } from '../../platform/getBridge.ts';

/**
 * The parts of the bridge the screens use directly: window control, picture output, platform
 * info, and the parent corner's backup files and support details.
 */
export type ShellPlatform = Pick<PlatformBridge, 'window' | 'info' | 'output' | 'backup' | 'support'>;

const ShellPlatformContext = createContext<ShellPlatform | null>(null);
const DeviceTraitsContext = createContext<DeviceTraits | null>(null);

/** Unit tests pass a fake bridge and device here. The app uses the real ones without a provider. */
export function ShellPlatformProvider({
  platform,
  traits = null,
  children,
}: {
  platform: ShellPlatform;
  traits?: DeviceTraits | null;
  children: ReactNode;
}) {
  return (
    <ShellPlatformContext value={platform}>
      <DeviceTraitsContext value={traits}>{children}</DeviceTraitsContext>
    </ShellPlatformContext>
  );
}

/**
 * Window control and platform info. Documents and pictures go through the session instead; the
 * session has no window calls beyond kiosk lock, so the close request and quit come from here.
 */
export function useShellPlatform(): ShellPlatform {
  return use(ShellPlatformContext) ?? getBridge();
}

/**
 * The device the app runs on: desktop, tablet, or phone, and whether it has a hardware keyboard,
 * a precise pointer, kiosk lock, fullscreen, and quit. Ask this before showing a control that
 * only some devices can honor. It answers at once, and updates when a trackpad or keyboard shows
 * up.
 */
export function usePlatform(): DeviceTraits {
  const fixed = use(DeviceTraitsContext);
  const store = deviceTraitsStore();
  const live = useSyncExternalStore(store.subscribe, store.get);
  return fixed ?? live;
}
