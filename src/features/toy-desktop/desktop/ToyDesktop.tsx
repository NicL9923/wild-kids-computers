import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Emoji } from '../../../components/ui/Emoji.tsx';
import { toyClipboard } from '../../../app/inputGuards.ts';
import type { SfxName } from '../../../audio/sfx/sfxNames.ts';
import { visualBand, type LookBand } from '../../../core/bands.ts';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { commandForKey } from '../model/menus.ts';
import { findWindow, focusedWindow, type AppKind } from '../model/state.ts';
import { getNode, isTrashed, nodeAtPath, type FileSystem, type FsNode } from '../model/fileSystem.ts';
import type { DesktopEvent } from '../model/events.ts';
import { calculatorKeyFor } from './apps/CalculatorApp.tsx';
import { CarriedFile } from './CarriedFile.tsx';
import {
  DesktopContext,
  type DesktopContextValue,
  type DesktopKit,
  type Notice,
  type OpenAction,
} from './desktopContext.ts';
import { DesktopIcons } from './DesktopIcons.tsx';
import { useFileCarry } from './fileCarry.ts';
import { GALLERY_PICTURE_PREFIX, pictureSource, rejectionSentence, saveQuestionFor } from './labels.ts';
import { comfortableSize, contentZoom, fitDesktop } from './layout.ts';
import { FileDialogView } from './FileDialogView.tsx';
import { MenuBar } from './MenuBar.tsx';
import { withDefaults, type DesktopParts, type HighlightTarget } from './parts.ts';
import { strings } from './strings.ts';
import { TaskStrip } from './TaskStrip.tsx';
import { useDoubleClickGuard } from './useDoubleClickGuard.ts';
import { useGalleryPicture } from './useGalleryPicture.ts';
import { isTalkative } from '../lessons/harness/talkative.ts';
import { ToyKeys } from './ToyKeys.tsx';
import './toyDesktop.css';
import type { DesktopHandle } from './useDesktop.ts';
import { usePlatformOs } from './usePlatformOs.ts';
import { DesktopWindow } from './Window.tsx';
import { byWindowNumber, windowNumber } from './windowOrder.ts';

export interface ToyDesktopProps {
  readonly desktop: DesktopHandle;
  readonly kit: DesktopKit;
  /** The child's own band: drives speech, targets, zoom, and look even in an opened harder game. */
  readonly band: LookBand;
  /** Which parts show. Everything, by default. */
  readonly parts?: DesktopParts | undefined;
  /** A control to point at, such as after a couple of tries. */
  readonly highlight?: HighlightTarget | null | undefined;
  /**
   * The newest gallery painting's toy picture id (`g-...`), used when opening the picture viewer
   * with `openDefaultPicture`.
   */
  readonly preferredPictureId?: string | null | undefined;
  /**
   * Lesson marks drawn on the desktop under every window, such as the outline a window should
   * fill. Called with the scale, CSS pixels per desktop unit, so marks can be placed in units.
   */
  readonly backdrop?: ((scale: number) => ReactNode) | undefined;
}

/** The music box's notes, lowest first. */
const NOTE_SOUNDS: readonly SfxName[] = ['note-1', 'note-2', 'note-3', 'note-4', 'note-5'];

/** The toy computer's sound for an event, if it makes one. */
function eventSound(event: DesktopEvent): SfxName | null {
  // oxlint-disable-next-line typescript/switch-exhaustiveness-check -- most events are silent
  switch (event.type) {
    case 'window-opened':
    case 'window-restored':
      return 'open';
    case 'window-closed':
      return 'close';
    case 'window-minimized':
    case 'node-trashed':
    case 'trash-emptied':
      return 'whoosh';
    case 'file-saved':
      return 'snap';
    case 'note-toggled':
      return event.on ? (NOTE_SOUNDS[event.note] ?? null) : null;
    default:
      return null;
  }
}

/** The app a file opens in, or null for a folder or nothing. */
function appForNode(node: FsNode | undefined): AppKind | null {
  switch (node?.kind) {
    case 'note':
      return 'notepad';
    case 'picture':
      return 'picture-viewer';
    case 'tune':
      return 'music-box';
    case 'folder':
    case undefined:
      return null;
    default:
      return node satisfies never;
  }
}

function isTextTarget(target: EventTarget): boolean {
  return target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && target.type === 'text');
}

function isControlTarget(target: EventTarget): boolean {
  return (
    target instanceof HTMLButtonElement || target instanceof HTMLInputElement || target instanceof HTMLSelectElement
  );
}

/** True when a key event outside the toy screen belongs to a text field or modal dialog. */
function isOutsideControl(target: EventTarget): boolean {
  return (
    target instanceof Element && target.closest('input, textarea, select, [contenteditable], [role="dialog"]') !== null
  );
}

/** The picture node to open by default in free play: newest painting, or Sunflower, or any picture. */
function defaultPictureFileId(fs: FileSystem, preferredPictureId: string | null): string | null {
  const pictures = Object.values(fs.nodes).filter((node) => node.kind === 'picture' && !isTrashed(fs, node.id));
  if (preferredPictureId !== null) {
    const preferred = pictures.find((node) => node.kind === 'picture' && node.pictureId === preferredPictureId);
    if (preferred !== undefined) return preferred.id;
  }
  const painting = pictures.find(
    (node) => node.kind === 'picture' && node.pictureId.startsWith(GALLERY_PICTURE_PREFIX),
  );
  if (painting !== undefined) return painting.id;
  const sunflower = nodeAtPath(fs, 'Pictures/Sunflower');
  if (sunflower?.kind === 'picture' && !isTrashed(fs, sunflower.id)) return sunflower.id;
  return pictures[0]?.id ?? null;
}

/** A chosen picture shown behind the desktop icons and windows. Falls back cleanly if unavailable. */
function WallpaperPicture({
  pictureId,
  pictures,
}: {
  readonly pictureId: string;
  readonly pictures: DesktopKit['pictures'];
}) {
  const source = pictureSource(pictureId);
  const gallery = useGalleryPicture(pictures, source.kind === 'gallery' ? source.pictureId : null);
  if (source.kind === 'emoji') {
    return (
      <div className='td-wallpaper-picture' aria-hidden='true'>
        <Emoji id={source.id} decorative className='td-wallpaper-emoji' />
      </div>
    );
  }
  if (source.kind === 'gallery' && gallery.status === 'shown') {
    return (
      <div className='td-wallpaper-picture' aria-hidden='true'>
        <img src={gallery.url} alt='' className='td-wallpaper-img' />
      </div>
    );
  }
  return null;
}

/** The band's smallest target as rendered in `element`, in CSS pixels, zoom included. */
function measureTarget(element: HTMLElement): number {
  const probe = element.ownerDocument.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;width:var(--wk-target-min)';
  element.append(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  return width;
}

/**
 * A pretend computer inside the app, drawn as a friendly monitor so it never looks like the real
 * one. It renders a model state and sends every change through the model, so a lesson sees the
 * same events whether the child used the mouse, a menu, a shortcut, or the task strip.
 *
 * The desktop scales its window places to fit the monitor, while the controls inside keep the
 * band's real target size and text size. Nothing here touches real files or the real clipboard.
 */
export function ToyDesktop({
  desktop,
  kit,
  band,
  parts: partsIn,
  highlight = null,
  preferredPictureId = null,
  backdrop,
}: ToyDesktopProps) {
  const parts = useMemo(() => withDefaults(partsIn), [partsIn]);
  const os = usePlatformOs();
  const viewport = useRef<HTMLDivElement | null>(null);
  const area = useRef<HTMLDivElement | null>(null);
  const screen = useRef<HTMLElement | null>(null);
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const spaceRef = useRef(space);
  useLayoutEffect(() => {
    spaceRef.current = space;
  });
  const [notice, setNotice] = useState<Notice | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ windowId: string | null; serial: number } | null>(null);
  const { state, dispatch, listen } = desktop;
  // Windows numbered from here on were opened on this screen, by the child or the desktop's icons.
  const [firstOpened] = useState(() => desktop.state.nextWindowId);
  const openedHere = useCallback((windowId: string) => windowNumber({ id: windowId }) >= firstOpened, [firstOpened]);
  const fit = fitDesktop(space);
  // Read again whenever the space changes, which a change of the app's window size causes.
  const zoom = contentZoom(band, { width: globalThis.innerWidth, height: globalThis.innerHeight });
  const measured = space.width > 0 && space.height > 0;

  // Measure the space the desktop has, and follow it as the window changes size.
  useLayoutEffect(() => {
    const element = viewport.current;
    if (element === null) return undefined;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setSpace((current) =>
        Math.abs(current.width - width) < 0.5 && Math.abs(current.height - height) < 0.5 ? current : { width, height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The model's desktop follows the space, so windows stay reachable in it.
  useEffect(() => {
    if (!measured) return;
    if (fit.size.width !== state.size.width || fit.size.height !== state.size.height) {
      dispatch({ type: 'set-desktop-size', width: fit.size.width, height: fit.size.height });
    }
  }, [measured, fit.size.width, fit.size.height, state.size.width, state.size.height, dispatch]);

  // Sounds, gentle words for a refused action, and where keyboard focus goes next.
  useEffect(
    () =>
      listen((transition, action) => {
        const { events } = transition;
        const quiet = transition.state.system.muted || transition.state.system.volume === 0;
        for (const event of events) {
          const sound = event.type === 'step-played' ? null : eventSound(event);
          if (sound !== null && !quiet) kit.play(sound);
          if (event.type === 'step-played' && !quiet) {
            for (const note of event.notes) {
              const name = NOTE_SOUNDS[note];
              if (name !== undefined) kit.play(name);
            }
          }
        }
        const rejected = events.find((event) => event.type === 'rejected');
        if (rejected !== undefined) {
          const sentence = rejectionSentence(rejected.reason);
          if (sentence !== null) {
            setNotice({ windowId: 'windowId' in action ? action.windowId : null, handle: sentence });
            void kit.speak(sentence);
          }
          return;
        }
        if (events.length > 0) setNotice((current) => (current === null ? current : null));
        // A window that came forward any way but a click inside it gets keyboard focus.
        const focused = events.findLast((event) => event.type === 'window-focused');
        // A save or open dialog that opened takes the keyboard, from a menu or a shortcut alike.
        const openedDialog = events.find((event) => event.type === 'dialog-opened');
        if (openedDialog?.type === 'dialog-opened' && openedDialog.mode === 'save-changes') {
          void kit.speak(saveQuestionFor(findWindow(transition.state, openedDialog.windowId)?.app.kind));
        }
        // A save or open dialog that closed hands the keyboard back to its window.
        const closedDialog = events.find((event) => event.type === 'dialog-closed');
        if (openedDialog !== undefined && openedDialog.type === 'dialog-opened') {
          setFocusRequest((current) => ({ windowId: openedDialog.windowId, serial: (current?.serial ?? 0) + 1 }));
        } else if (focused !== undefined && action.type !== 'focus-window' && focused.type === 'window-focused') {
          setFocusRequest((current) => ({ windowId: focused.windowId, serial: (current?.serial ?? 0) + 1 }));
        } else if (closedDialog !== undefined && closedDialog.type === 'dialog-closed') {
          setFocusRequest((current) => ({ windowId: closedDialog.windowId, serial: (current?.serial ?? 0) + 1 }));
        } else if (transition.state.windows.length === 0 && events.some((event) => event.type === 'window-closed')) {
          setFocusRequest((current) => ({ windowId: null, serial: (current?.serial ?? 0) + 1 }));
        }
      }),
    [listen, kit],
  );

  const focusContent = useCallback((windowId: string | null) => {
    setFocusRequest((current) => ({ windowId, serial: (current?.serial ?? 0) + 1 }));
  }, []);

  useEffect(() => {
    if (focusRequest === null) return;
    const root = area.current;
    if (root === null) return;
    if (focusRequest.windowId === null) {
      root.querySelector<HTMLElement>('.td-icon')?.focus();
      return;
    }
    // A window with a save or open dialog up is answering it, so the keyboard goes to the dialog.
    const dialog = root.querySelector<HTMLElement>(`[data-dialog-window="${focusRequest.windowId}"]`);
    const element = dialog ?? root.querySelector<HTMLElement>(`[data-window="${focusRequest.windowId}"]`);
    if (element === null || element.contains(document.activeElement)) return;
    // Focus goes to the name in a dialog or the text of a notepad, ready to type, and otherwise to
    // the window itself, so opening a window never makes one of its buttons say its name.
    // Under one-button play, keep focus on the window or dialog so switch scanning never stalls.
    const oneButtonActive = document.documentElement.dataset.oneButtonActive === 'true';
    const target =
      dialog === null
        ? oneButtonActive
          ? element
          : (element.querySelector<HTMLElement>('textarea') ?? element)
        : oneButtonActive
          ? dialog
          : (dialog.querySelector<HTMLElement>('input, [data-dialog-item], [data-dialog-action]') ?? dialog);
    target.focus();
  }, [focusRequest]);

  // A hint at an app's own control: any element inside the screen with a matching data-highlight-key.
  const highlightKey = highlight?.kind === 'key' ? highlight.key : null;
  useEffect(() => {
    if (highlightKey === null) return undefined;
    const marked = [...(screen.current?.querySelectorAll<HTMLElement>('[data-highlight-key]') ?? [])].filter(
      (element) => element.dataset.highlightKey === highlightKey,
    );
    for (const element of marked) element.dataset.highlight = 'true';
    return () => {
      for (const element of marked) delete element.dataset.highlight;
    };
  });

  const open = useCallback(
    (action: OpenAction) => {
      const now = desktop.current();
      const app =
        action.type === 'open-app'
          ? action.app
          : action.type === 'open-folder'
            ? 'file-explorer'
            : appForNode(getNode(now.fs, action.fileId));
      const targetPx = screen.current === null ? Number.NaN : measureTarget(screen.current);
      const size =
        app === null || !(targetPx > 0) ? undefined : comfortableSize(app, targetPx, fitDesktop(spaceRef.current));
      // In free play, opening the picture viewer shows the newest painting (or Sunflower) instead
      // of an empty frame.
      if (
        parts.openDefaultPicture &&
        action.type === 'open-app' &&
        action.app === 'picture-viewer' &&
        !(action.reuse && now.windows.some((window) => window.app.kind === 'picture-viewer'))
      ) {
        const fileId = defaultPictureFileId(now.fs, preferredPictureId);
        if (fileId !== null) {
          return dispatch({
            type: 'open-file',
            fileId,
            ...(size !== undefined ? { size } : {}),
            maximized: parts.openMaximized,
          });
        }
      }
      // When every window fills the screen, a second window of an app would hide the first
      // exactly, and closing one would show another just like it. The open one comes forward.
      const full = parts.openMaximized && action.type === 'open-app' ? { reuse: true } : {};
      // One dispatch: a window that opens maximized is one action for a lesson, never an open
      // followed by a maximize the child did not ask for.
      return dispatch({
        ...action,
        ...full,
        ...(size !== undefined ? { size } : {}),
        maximized: parts.openMaximized,
      });
    },
    [desktop, dispatch, parts.openDefaultPicture, parts.openMaximized, preferredPictureId],
  );

  const talkative = isTalkative(band);
  const sayName = useCallback(
    (handle: SpokenHandle) => {
      if (!talkative) return {};
      const say = () => void kit.speakLabel(handle);
      return { onPointerEnter: say, onFocus: say };
    },
    [kit, talkative],
  );

  const files = useFileCarry(kit, desktop);

  const context = useMemo<DesktopContextValue>(
    () => ({
      desktop,
      kit,
      band,
      os,
      parts,
      scale: fit.scale,
      highlight,
      notice,
      openedHere,
      files,
      focusContent,
      open,
      sayName,
    }),
    [desktop, kit, band, os, parts, fit.scale, highlight, notice, openedHere, files, focusContent, open, sayName],
  );

  /** Menu shortcuts, and typing into the calculator, for the window in front. */
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    const element = screen.current;
    const front = focusedWindow(state);
    if (front === undefined || element === null) return;
    const target = event.target;
    if (target === null) return;
    const inside = target instanceof Node && element.contains(target);
    const modified = event.ctrlKey || event.metaKey;
    if (!inside) {
      // Accept Ctrl/Command shortcuts when focus sits outside the toy (such as on the page
      // heading when a lesson opens), without stealing keys from other buttons or dialogs.
      if (!modified || isOutsideControl(target)) return;
    } else if (!modified) {
      if (isTextTarget(target)) return;
      const plainKeyOnControl = isControlTarget(target) && event.key !== 'Delete';
      if (front.app.kind === 'calculator' && !(plainKeyOnControl && (event.key === 'Enter' || event.key === ' '))) {
        const key = calculatorKeyFor(event.key);
        if (key !== null && !event.altKey) {
          event.preventDefault();
          dispatch({ type: 'calculator', windowId: front.id, key });
          return;
        }
      }
      if (plainKeyOnControl) return;
    }
    const command = commandForKey(state, front.id, event, os, toyClipboard);
    if (command === null || parts.hiddenCommands.includes(command)) return;
    // In a text box, Command and Delete clears text, never the picked file.
    if (command === 'delete' && isTextTarget(target)) return;
    event.preventDefault();
    dispatch({ type: 'command', windowId: front.id, command });
  };
  // Listen on document so shortcuts reach the active toy window even before the child clicks it.
  // Events from inside controls still reach them first (bubble phase).
  const keys = useRef(onKeyDown);
  useLayoutEffect(() => {
    keys.current = onKeyDown;
  });
  useEffect(() => kit.scope.listen(document, 'keydown', (event: KeyboardEvent) => keys.current(event)), [kit.scope]);

  const doubleClickGuard = useDoubleClickGuard();

  const showMenuBar = parts.menuBar || parts.systemSound || parts.power;
  const layers = new Map(state.windows.map((window, index) => [window.id, index + 1]));
  return (
    <DesktopContext.Provider value={context}>
      <div
        className='td-monitor'
        data-band={visualBand(band)}
        data-age-band={band}
        data-os={os}
        style={{ '--wk-zoom': zoom }}
      >
        <section
          className='td-screen'
          aria-label={t(strings.screen)}
          data-wallpaper={state.settings.wallpaper}
          data-has-wallpaper-picture={
            state.settings.wallpaperPictureId !== undefined && state.settings.wallpaperPictureId !== null
          }
          ref={screen}
          onPointerDownCapture={(event) => {
            files.guard.onPointerDownCapture();
            doubleClickGuard.onPointerDownCapture(event);
          }}
          onClickCapture={(event) => {
            if (files.guard.isPlacingClick(event.detail)) {
              event.preventDefault();
              event.stopPropagation();
              return;
            }
            doubleClickGuard.onClickCapture(event);
          }}
        >
          {showMenuBar && <MenuBar />}
          <div className='td-viewport' ref={viewport}>
            {state.settings.wallpaperPictureId !== undefined && state.settings.wallpaperPictureId !== null && (
              <WallpaperPicture pictureId={state.settings.wallpaperPictureId} pictures={kit.pictures} />
            )}
            <div
              className='td-desktop'
              ref={area}
              data-measured={measured}
              data-desktop-size={`${String(state.size.width)}x${String(state.size.height)}`}
              style={{ width: state.size.width * fit.scale, height: state.size.height * fit.scale }}
            >
              <DesktopIcons />
              {backdrop?.(fit.scale)}
              {state.windows
                .filter((window) => !window.minimized)
                .toSorted(byWindowNumber)
                .map((window) => (
                  <DesktopWindow
                    key={window.id}
                    window={window}
                    layer={layers.get(window.id) ?? 1}
                    focused={window.id === state.focusedWindowId}
                    area={area}
                  />
                ))}
              {state.windows
                .filter((window) => !window.minimized)
                .map((window) => (
                  <FileDialogView key={`dialog-${window.id}`} window={window} layer={layers.get(window.id) ?? 1} />
                ))}
            </div>
          </div>
          {parts.toyKeys && <ToyKeys />}
          {parts.taskStrip && <TaskStrip />}
          <CarriedFile />
          <div
            className='td-dim'
            aria-hidden='true'
            style={{ opacity: ((100 - state.settings.brightness) / 100) * 0.75 }}
          />
        </section>
        <div className='td-stand' aria-hidden='true' />
      </div>
    </DesktopContext.Provider>
  );
}
