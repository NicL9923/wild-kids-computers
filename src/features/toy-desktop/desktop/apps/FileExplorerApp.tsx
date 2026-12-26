import type { PointerEvent } from 'react';
import { toyClipboard } from '../../../../app/inputGuards.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t } from '../../../../core/strings/defineStrings.ts';
import { useInputKind } from '../../../computer-skills/shared/inputKind.ts';
import type { CommandId } from '../../model/commands.ts';
import { explorerItems, type ExplorerAction } from '../../model/desktop.ts';
import { HOME_ID, isTrashed, TRASH_ID } from '../../model/fileSystem.ts';
import { isCommandEnabled } from '../../model/menus.ts';
import type { FileExplorerState } from '../../model/state.ts';
import { useDesktopContext } from '../desktopContext.ts';
import { fileItem, fileTarget } from '../fileCarry.ts';
import { ControlGlyph, type Glyph } from '../glyphs.tsx';
import { COMMAND_NAMES, displayNodeName, nodeKindName, nodePicture } from '../labels.ts';
import { isHighlighted } from '../parts.ts';
import { strings } from '../strings.ts';
import { ToyTextField } from '../ToyTextField.tsx';
import { WindowNotice } from '../WindowNotice.tsx';

/** The tools above the list, and the picture each shows. */
const FOLDER_TOOLS: readonly { command: CommandId; glyph?: Glyph; emoji?: 'folder' | 'trash-can' }[] = [
  { command: 'go-up', glyph: 'up' },
  { command: 'new-folder', emoji: 'folder' },
  { command: 'rename' },
  { command: 'delete', emoji: 'trash-can' },
];
const TRASH_TOOLS: readonly { command: CommandId; glyph?: Glyph; emoji?: 'folder' | 'trash-can' }[] = [
  { command: 'go-up', glyph: 'up' },
  { command: 'restore' },
  { command: 'empty-trash', emoji: 'trash-can' },
];

/**
 * Folders and files. One click opens a folder here or a file in its app. Each item has a select
 * button beside it for Rename and Delete, and keyboard focus picks it too. An item moves by
 * dragging it, or by its grip, which a click also picks up: onto a folder, Home, or the Trash, in
 * this window, another one, or on the desktop.
 */
export function FileExplorerApp({ windowId, app }: { readonly windowId: string; readonly app: FileExplorerState }) {
  const { desktop, sayName, highlight, open, parts, files } = useDesktopContext();
  const { touch } = useInputKind();
  const { state, dispatch } = desktop;
  const items = explorerItems(state.fs, app);
  const inTrash = app.folderId === TRASH_ID || isTrashed(state.fs, app.folderId);
  const send = (action: ExplorerAction) => dispatch({ type: 'explorer', windowId, action });
  /**
   * The child moved away from a name box: the name typed is kept. One that cannot be used is
   * said, and the old name stays.
   */
  function keepName(nodeId: string): void {
    // Enter and Escape close the box themselves, and leaving it then changes nothing.
    const window = desktop.current().windows.find((each) => each.id === windowId);
    if (window?.app.kind !== 'file-explorer' || window.app.rename?.nodeId !== nodeId) return;
    const { events } = send({ type: 'commit-rename' });
    if (events.some((event) => event.type === 'rejected')) send({ type: 'cancel-rename' });
  }
  const { carry } = files;
  const searching = app.search.text.trim() !== '';
  const tools = (inTrash ? TRASH_TOOLS : FOLDER_TOOLS).filter(({ command }) => !parts.hiddenCommands.includes(command));

  return (
    <div className='td-explorer'>
      <div className='td-toolbar' role='toolbar' aria-label={t(strings.fileExplorer)}>
        {tools.map(({ command, glyph, emoji }) => (
          <button
            key={command}
            type='button'
            className='td-tool td-tool-text'
            data-explorer-command={command}
            data-once
            data-highlight={isHighlighted(highlight, { kind: 'command', command })}
            disabled={!isCommandEnabled(state, windowId, command, toyClipboard)}
            {...sayName(COMMAND_NAMES[command])}
            onClick={() => dispatch({ type: 'command', windowId, command })}
          >
            {glyph !== undefined && <ControlGlyph glyph={glyph} />}
            {emoji !== undefined && <Emoji id={emoji} decorative className='td-tool-picture' />}
            {t(COMMAND_NAMES[command])}
          </button>
        ))}
        <div className='td-search' data-highlight-key='search'>
          <ControlGlyph glyph='search' className='td-search-glyph' />
          <ToyTextField
            windowId={windowId}
            field='search'
            editor={app.search}
            label={t(strings.search)}
            className='td-text-input'
            onEscape={() => send({ type: 'clear-search' })}
          />
        </div>
      </div>
      <div className='td-explorer-main'>
        <nav className='td-places' aria-label={t(strings.places)}>
          {[
            { id: HOME_ID, label: strings.home, emoji: 'house' as const },
            { id: TRASH_ID, label: strings.trash, emoji: 'trash-can' as const },
          ].map((place) => (
            <button
              key={place.id}
              type='button'
              className='td-place'
              data-place={place.id}
              data-highlight-key={`place:${place.id}`}
              aria-current={app.folderId === place.id && !searching ? 'page' : undefined}
              {...carry.target(fileTarget(place.id, `place-${windowId}`))}
              {...sayName(place.label)}
              onClick={() => send({ type: 'open-node', nodeId: place.id })}
            >
              <Emoji id={place.emoji} decorative className='td-place-picture' />
              {t(place.label)}
            </button>
          ))}
        </nav>
        <ul
          className='td-items'
          aria-label={t(strings.fileExplorer)}
          {...(searching ? {} : carry.target(fileTarget(app.folderId, `list-${windowId}`)))}
        >
          {items.length === 0 && <li className='td-empty'>{t(searching ? strings.noMatches : strings.emptyFolder)}</li>}
          {items.map((node) => {
            const selected = node.id === app.selectedId;
            const renaming = app.rename?.nodeId === node.id ? app.rename : null;
            const { style: _, onPointerDown: gripDown, ...grip } = carry.item(fileItem('grip', windowId, node.id));
            const body = carry.item(fileItem('body', windowId, node.id));
            /** Picking an item up also selects it, so the tools act on what the child touched. */
            const pick = () => {
              if (!selected && carry.carried === null) send({ type: 'select', nodeId: node.id });
            };
            // Nothing is dragged out of the trash: Restore puts an item back where it came from.
            const draggable = inTrash
              ? {}
              : {
                  ref: body.ref,
                  'data-carry-item': body['data-carry-item'],
                  'data-carried': body['data-carried'],
                  style: { touchAction: 'none' },
                  onPointerDown: (event: PointerEvent<HTMLElement>) => {
                    pick();
                    body.onPointerDown(event);
                  },
                };
            return (
              <li
                key={node.id}
                className='td-item'
                data-item={node.name}
                data-selected={selected}
                data-carried={grip['data-carried'] || body['data-carried']}
                onPointerDownCapture={(event) => files.pickingUp(event.currentTarget)}
                onKeyDownCapture={(event) => files.pickingUp(event.currentTarget)}
                {...(node.kind === 'folder' && !inTrash ? carry.target(fileTarget(node.id, `item-${windowId}`)) : {})}
              >
                {!inTrash && renaming === null && (
                  <button
                    type='button'
                    className='td-item-select'
                    data-item-select={node.id}
                    data-once
                    aria-pressed={selected}
                    aria-labelledby={`${windowId}-${node.id}-name ${windowId}-${node.id}-kind`}
                    onClick={() => send({ type: 'select', nodeId: selected ? null : node.id })}
                  >
                    <span className='td-item-select-box' aria-hidden='true'>
                      {selected && <ControlGlyph glyph='check' className='td-item-select-glyph' />}
                    </span>
                  </button>
                )}
                {renaming === null ? (
                  <button
                    type='button'
                    className='td-item-open'
                    data-highlight-key={`item:${node.id}`}
                    {...draggable}
                    onFocus={() => {
                      if (!selected) send({ type: 'select', nodeId: node.id });
                    }}
                    onClick={(event) => {
                      // Nothing in the trash opens, so a click there picks the item for Restore.
                      if (inTrash) {
                        send({ type: 'select', nodeId: node.id });
                        return;
                      }
                      // In the One click or two lesson, mouse single-click picks and two fast clicks open.
                      // Keyboard presses (detail 0) and touch taps still open immediately.
                      if (parts.doubleClickToOpen && !touch && event.detail === 1) {
                        send({ type: 'select', nodeId: node.id });
                        return;
                      }
                      if (node.kind === 'folder') send({ type: 'open-node', nodeId: node.id });
                      else open({ type: 'open-file', fileId: node.id });
                    }}
                  >
                    <Emoji id={nodePicture(node)} decorative className='td-item-picture' />
                    <span className='td-item-name' id={`${windowId}-${node.id}-name`}>
                      {displayNodeName(node, state.fs)}
                    </span>
                    <span className='wk-visually-hidden' id={`${windowId}-${node.id}-kind`}>
                      {t(nodeKindName(node))}
                    </span>
                    {inTrash && selected && <ControlGlyph glyph='check' className='td-item-check' />}
                  </button>
                ) : (
                  <div className='td-item-open' data-renaming data-highlight-key='rename'>
                    <Emoji id={nodePicture(node)} decorative className='td-item-picture' />
                    <ToyTextField
                      windowId={windowId}
                      field='rename'
                      editor={renaming.field}
                      label={t(strings.name)}
                      className='td-text-input td-rename'
                      focusOnMount
                      onEnter={() => send({ type: 'commit-rename' })}
                      onEscape={() => send({ type: 'cancel-rename' })}
                      onBlur={() => keepName(node.id)}
                    />
                  </div>
                )}
                {!inTrash && renaming === null && (
                  <button
                    type='button'
                    {...grip}
                    onPointerDown={(event) => {
                      pick();
                      gripDown(event);
                    }}
                    style={{ touchAction: 'none' }}
                    className='td-item-grip'
                    data-highlight-key={`move:${node.id}`}
                    aria-labelledby={`${windowId}-move ${windowId}-${node.id}-name`}
                    {...sayName(strings.moveItem)}
                  >
                    <span className='td-grip-dots' aria-hidden='true' />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <span id={`${windowId}-move`} hidden>
        {t(strings.moveItem)}
      </span>
      <WindowNotice windowId={windowId} />
    </div>
  );
}
