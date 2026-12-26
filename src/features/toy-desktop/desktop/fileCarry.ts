/**
 * Carrying files and folders, one carry for the whole toy desktop, so an item moves between
 * windows and onto the icons. An item is carried by its dots, which a click also picks up, or by
 * dragging the item itself, where a click still opens it.
 */
import { useRef, useState } from 'react';
import { useCarry, type Carry } from '../../../activityShell/carry/useCarry.ts';
import { getNode } from '../model/fileSystem.ts';
import type { DesktopKit } from './desktopContext.ts';
import type { DesktopHandle } from './useDesktop.ts';

/** `grip` is the dots; `body` is the item itself. */
export type FileItem = `${'grip' | 'body'}/${string}/${string}`;
/** The folder a drop moves into, then the place on screen, which makes each target's id unique. */
export type FileTarget = `${string}/${string}`;

export const fileItem = (part: 'grip' | 'body', windowId: string, nodeId: string): FileItem =>
  `${part}/${windowId}/${nodeId}`;
export const fileTarget = (folderId: string, place: string): FileTarget => `${folderId}/${place}`;

function parse(item: FileItem): { windowId: string; nodeId: string } {
  const [, windowId = '', nodeId = ''] = item.split('/');
  return { windowId, nodeId };
}

const folderOf = (target: FileTarget): string => target.slice(0, target.indexOf('/'));

export interface FileCarry {
  readonly carry: Carry<FileItem, FileTarget>;
  /** Where the carried item was picked up, in client pixels, and which node it is. */
  readonly carried: { readonly nodeId: string; readonly from: DOMRect } | null;
  /** Remembers where an item sits, as a press or a key press that may pick it up begins. */
  readonly pickingUp: (element: Element) => void;
  /**
   * The click that places an item lands on whatever is under it. It puts the item there and does
   * nothing more, so a drop never also opens a folder. That click comes from the same press as the
   * drop: the drop marks it, and the next press clears the mark, so no timer decides which input
   * counts. A click from the keyboard has a detail of 0 and never places anything.
   */
  readonly guard: {
    readonly onPointerDownCapture: () => void;
    readonly isPlacingClick: (detail: number) => boolean;
  };
}

export function useFileCarry(kit: DesktopKit, desktop: DesktopHandle): FileCarry {
  const placing = useRef(false);
  const [picked, setPicked] = useState(() => new DOMRect());
  const carry = useCarry<FileItem, FileTarget>(kit, {
    kind: 'targets',
    topmost: true,
    quietPress: (item) => item.startsWith('body/'),
    // A click on the item itself opens it. Only a drag carries it that way.
    onClick: (item) => item.startsWith('body/'),
    accepts: (item, target) => {
      const { nodeId } = parse(item);
      const to = folderOf(target);
      const node = getNode(desktop.current().fs, nodeId);
      return node !== undefined && node.id !== to && node.parentId !== to;
    },
    onDrop: (item, target) => {
      placing.current = true;
      const { windowId, nodeId } = parse(item);
      desktop.dispatch({ type: 'explorer', windowId, action: { type: 'move', nodeId, toId: folderOf(target) } });
    },
    // Put down where nothing takes it, over another file for example, which must not open.
    onMiss: () => {
      placing.current = true;
    },
  });
  const carriedItem = carry.carried;
  return {
    carry,
    carried: carriedItem === null ? null : { nodeId: parse(carriedItem).nodeId, from: picked },
    pickingUp: (element) => {
      // While something is carried, another press places it and picks nothing up.
      if (carriedItem === null) setPicked(element.getBoundingClientRect());
    },
    guard: {
      onPointerDownCapture: () => {
        placing.current = false;
      },
      isPlacingClick: (detail) => placing.current && detail !== 0,
    },
  };
}
