import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import type { ActivityKit } from '../../../activityShell/kit.ts';
import { useCarry, type Carry } from '../../../activityShell/carry/useCarry.ts';
import { Emoji } from '../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../core/strings/defineStrings.ts';
import { BlockPicture, EventTriggerPicture, NewBlockPicture } from '../blocks/BlockPicture.tsx';
import { blockSpeech, NAME_PICTURES, nameSpeech } from '../blocks/speech.ts';
import {
  DEFINITION_NAMES,
  findBlock,
  type Block,
  type BlockDraft,
  type DefinitionName,
  type Program,
} from '../engine/program.ts';
import type { ToolboxItem } from '../engine/toolbox.ts';
import type { RunView } from '../stage/useRobotRun.ts';
import { strings } from '../strings.ts';
import { chooseTarget, commit, type EditorState } from './editorState.ts';
import { blockValue, paletteFor, stepValue, valueChoices, type PaletteEntry } from './palette.ts';
import {
  addDefinition,
  addEventList,
  elseListKey,
  EVENT_LIST,
  insertBlock,
  listBlocks,
  MAIN,
  moveBlock,
  removeBlock,
  removeDefinition,
  removeEventList,
  type EditRefusal,
  type EditResult,
  type ListKey,
  updateBlock,
} from './programEdit.ts';

/**
 * The toolbox and the program for every band above the youngest. A click on a toolbox block adds
 * it to the end of the chosen list; a drag puts it anywhere. A placed block is picked up by a
 * click or a drag and put into a gap, or onto "take the block out". Everything also works from
 * the keyboard: Enter on a toolbox block adds it, Enter on a placed block picks it up, the arrow
 * keys choose a place, and Enter puts it there.
 */

type CarryItem = `tool:${string}` | `block:${string}`;
type CarryTarget = `slot:${string}` | 'remove';

const slotId = (list: ListKey, index: number): CarryTarget => `slot:${list}:${String(index)}`;

function parseSlot(target: CarryTarget): { list: ListKey; index: number } | null {
  if (target === 'remove') return null;
  const body = target.slice('slot:'.length);
  const split = body.lastIndexOf(':');
  return { list: body.slice(0, split), index: Number(body.slice(split + 1)) };
}

/** Spoken names as one label for a screen reader, such as "forward 4". */
function labelOf(handles: readonly SpokenHandle[]): string {
  return handles.map((handle) => t(handle)).join(' ');
}

export interface ProgramEditorProps {
  readonly kit: Pick<ActivityKit<unknown>, 'scope' | 'play' | 'speak' | 'speakSequence' | 'speakLabel'>;
  readonly editor: EditorState;
  readonly toolbox: readonly ToolboxItem[];
  readonly limit: number;
  /** While the robot runs, nothing can change. */
  readonly locked: boolean;
  /** Scrambled puzzle: blocks can only be reordered, with no toolbox or removal. */
  readonly orderOnly?: boolean;
  /** Predict puzzle: blocks can be focused and spoken, but not moved or edited. */
  readonly readOnly?: boolean;
  /** Free mode: offer an optional "When you press Space" event trigger list. */
  readonly allowEvents?: boolean | undefined;
  /** Fires the free-mode event trigger list. */
  readonly onFireEvent?: (() => void) | undefined;
  readonly active: RunView['active'];
  /** Blocks to point out, such as the ones that bumped the edge. */
  readonly flagged: readonly string[];
  readonly onChange: (next: EditorState) => void;
  readonly onRefused: (reason: EditRefusal) => void;
}

interface ListContext {
  readonly carry: Carry<CarryItem, CarryTarget>;
  readonly editor: EditorState;
  readonly toolbox: readonly ToolboxItem[];
  readonly orderOnly: boolean;
  readonly readOnly: boolean;
  readonly active: RunView['active'];
  readonly flagged: readonly string[];
  readonly kit: ProgramEditorProps['kit'];
  /** Whether the press that led to a click was the click that put a carried block down. */
  readonly wasCarrying: { current: boolean };
  readonly apply: (result: EditResult, target?: ListKey) => void;
  readonly choose: (list: ListKey) => void;
  readonly captureHome: (id: CarryItem, rect: DOMRect) => void;
}

export function ProgramEditor(props: ProgramEditorProps) {
  const {
    kit,
    editor,
    toolbox,
    limit,
    locked,
    orderOnly = false,
    readOnly = false,
    allowEvents = false,
    onFireEvent,
    onChange,
    onRefused,
  } = props;
  const [naming, setNaming] = useState(false);
  const [shelf, setShelf] = useState<HTMLElement | null>(null);
  const scrolls = useOverflows(shelf);
  const wasCarrying = useRef(false);
  const [homeRect, setHomeRect] = useState<{ readonly id: CarryItem; readonly rect: DOMRect } | null>(null);
  const captureHome = (id: CarryItem, rect: DOMRect) => setHomeRect({ id, rect });
  const palette = useMemo(() => paletteFor(toolbox, editor.program), [toolbox, editor.program]);
  // The newest program and toolbox, for carry callbacks that outlive a render.
  const live = useRef({ editor, palette });
  useLayoutEffect(() => {
    live.current = { editor, palette };
  });

  const apply = (result: EditResult, target?: ListKey) => {
    const next = commit(live.current.editor, result, target);
    if (next.refusal !== null) onRefused(next.refusal);
    else onChange(next.state);
  };

  /** Adds a toolbox block at the end of the chosen list. A new container becomes the place to add next. */
  const add = (entry: PaletteEntry & { kind: 'block' }, slot?: { list: ListKey; index: number }) => {
    const current = live.current.editor;
    const list = slot?.list ?? current.target;
    const blocks = listBlocks(current.program, list) ?? [];
    const index = slot?.index ?? blocks.length;
    const result = insertBlock(current.program, { list, index }, entry.draft, limit);
    const added = result.ok ? listBlocks(result.program, list)?.[index] : undefined;
    kit.play('snap');
    const isContainer =
      added?.kind === 'repeat' || added?.kind === 'repeat-until' || added?.kind === 'if' || added?.kind === 'if-else';
    apply(result, isContainer ? added.id : list);
  };

  const carry = useCarry<CarryItem, CarryTarget>(kit, {
    kind: 'targets',
    accepts: (item, target) => {
      if (readOnly) return false;
      if (target === 'remove') return !orderOnly && item.startsWith('block:');
      const slot = parseSlot(target);
      if (slot === null) return false;
      if (item.startsWith('tool:')) {
        if (orderOnly) return false;
        const entry = live.current.palette.find((each) => `tool:${each.key}` === item);
        if (entry?.kind !== 'block') return false;
        if (entry.draft.kind !== 'call') return true;
        return insertBlock(live.current.editor.program, slot, entry.draft, Number.POSITIVE_INFINITY).ok;
      }
      const moved = moveBlock(live.current.editor.program, item.slice('block:'.length), slot, Number.POSITIVE_INFINITY);
      return moved.ok;
    },
    onDrop: (item, target) => {
      if (readOnly) return;
      const program = live.current.editor.program;
      if (item.startsWith('tool:')) {
        if (orderOnly) return;
        const entry = live.current.palette.find((each) => `tool:${each.key}` === item);
        const slot = parseSlot(target);
        if (entry?.kind === 'block' && slot !== null) add(entry, slot);
        return;
      }
      const id = item.slice('block:'.length);
      if (target === 'remove') {
        if (!orderOnly) apply(removeBlock(program, id));
        return;
      }
      const slot = parseSlot(target);
      if (slot !== null) apply(moveBlock(program, id, slot, limit));
    },
    onClick: (item) => {
      if (readOnly || orderOnly) return false;
      if (!item.startsWith('tool:')) return false;
      const entry = live.current.palette.find((each) => `tool:${each.key}` === item);
      if (entry?.kind === 'block') add(entry);
      return true;
    },
  });

  const choose = (list: ListKey) => onChange(chooseTarget(live.current.editor, list));
  const carried = carry.carried;
  const isFlying = carried !== null && carry.copyTranslate !== undefined;
  const ghost =
    carried !== null && isFlying && homeRect !== null && homeRect.id === carried
      ? carryGhostOf(carried, palette, editor.program)
      : null;
  const context: ListContext = {
    carry,
    editor,
    toolbox,
    orderOnly,
    readOnly,
    active: props.active,
    flagged: props.flagged,
    kit,
    wasCarrying,
    apply,
    choose,
    captureHome,
  };
  const carryingBlock = carry.carried?.startsWith('block:') === true;
  const showToolbox = !orderOnly && !readOnly;
  const hasEventList = editor.program.onEvent !== undefined;

  return (
    <div
      className='rp-editor'
      inert={locked}
      data-carrying={carry.carried !== null}
      onPointerDownCapture={() => {
        wasCarrying.current = carry.carried !== null;
      }}
      onKeyDownCapture={() => {
        wasCarrying.current = false;
      }}
    >
      {showToolbox && (
        <section ref={setShelf} className='rp-toolbox' aria-label={t(strings.blocks)}>
          <ul className='rp-toolbox-list'>
            {palette.map((entry) => (
              <li key={entry.key}>
                {entry.kind === 'block' ? (
                  <ToolButton entry={entry} carry={carry} kit={kit} scrolls={scrolls} captureHome={captureHome} />
                ) : (
                  <SpokenButton
                    kit={kit}
                    speech={[strings.newBlock]}
                    className='rp-tool'
                    data-tool='define'
                    aria-expanded={naming}
                    onClick={() => {
                      setNaming(!naming);
                      if (!naming) void kit.speak(strings.pickName);
                    }}
                  >
                    <NewBlockPicture />
                  </SpokenButton>
                )}
              </li>
            ))}
            {allowEvents && (
              <li>
                <SpokenButton
                  kit={kit}
                  speech={[strings.addEventTrigger]}
                  className='rp-tool'
                  data-tool='event-trigger'
                  aria-pressed={hasEventList}
                  onClick={() => {
                    kit.play('snap');
                    if (hasEventList) choose(EVENT_LIST);
                    else apply(addEventList(live.current.editor.program), EVENT_LIST);
                  }}
                >
                  <EventTriggerPicture />
                </SpokenButton>
              </li>
            )}
          </ul>
          {naming && (
            <NamePicker
              kit={kit}
              program={editor.program}
              onPick={(name) => {
                setNaming(false);
                const result = addDefinition(live.current.editor.program, name, limit);
                const made = result.ok ? result.program.definitions.find((each) => each.name === name) : undefined;
                apply(result, made?.id);
              }}
            />
          )}
        </section>
      )}
      <section className='rp-program' aria-label={t(strings.program)}>
        <div className='rp-program-scroll'>
          <BlockList list={MAIN} blocks={editor.program.blocks} context={context} />
          {editor.program.onEvent !== undefined && (
            <section className='rp-definition rp-event-section' data-event-section=''>
              <header className='rp-definition-head'>
                <EventTriggerPicture />
                <span className='wk-reading-text'>{t(strings.whenSpaceTrigger)}</span>
                {onFireEvent !== undefined && (
                  <SpokenButton
                    kit={kit}
                    speech={[strings.runEventTrigger]}
                    className='rp-small-button rp-event-fire'
                    data-control='fire-event'
                    onClick={onFireEvent}
                  >
                    <PlaySmallPicture />
                  </SpokenButton>
                )}
                {!readOnly && !orderOnly && (
                  <SpokenButton
                    kit={kit}
                    speech={[strings.removeEventTrigger]}
                    className='rp-small-button'
                    data-remove-event=''
                    onClick={() => apply(removeEventList(live.current.editor.program), MAIN)}
                  >
                    <TakeOutPicture />
                  </SpokenButton>
                )}
              </header>
              <BlockList list={EVENT_LIST} blocks={editor.program.onEvent} context={context} />
            </section>
          )}
          {editor.program.definitions.map((definition) => (
            <section key={definition.id} className='rp-definition' data-definition={definition.name}>
              <header
                className='rp-definition-head'
                data-running={props.active?.within.includes(definition.id) === true}
              >
                <Emoji id={NAME_PICTURES[definition.name]} decorative className='rp-definition-picture' />
                <span className='wk-reading-text'>{t(nameSpeech(definition.name))}</span>
                {!readOnly && !orderOnly && (
                  <SpokenButton
                    kit={kit}
                    speech={[strings.removeDefinition]}
                    className='rp-small-button'
                    data-remove-definition={definition.name}
                    onClick={() => apply(removeDefinition(live.current.editor.program, definition.id))}
                  >
                    <TakeOutPicture />
                  </SpokenButton>
                )}
              </header>
              <BlockList list={definition.id} blocks={definition.body} context={context} />
            </section>
          ))}
        </div>
        {/* Ordered visually to the top by CSS so keyboard carry lands on a program slot first instead of remove. */}
        {showToolbox && (
          <SpokenButton
            kit={kit}
            speech={[strings.takeOut]}
            className='rp-take-out'
            data-ready={carryingBlock}
            {...carry.target('remove')}
          >
            <TakeOutPicture />
          </SpokenButton>
        )}
      </section>
      {/* Rendered outside the scrolling toolbox and program lists so a dragged block is never clipped. */}
      {ghost !== null && homeRect !== null && carried !== null && (
        <div
          className={ghost.className}
          data-carry-ghost={carried}
          aria-hidden='true'
          style={{
            left: `${String(homeRect.rect.left)}px`,
            top: `${String(homeRect.rect.top)}px`,
            width: `${String(homeRect.rect.width)}px`,
            height: `${String(homeRect.rect.height)}px`,
            translate: carry.copyTranslate,
          }}
        >
          {ghost.content}
        </div>
      )}
    </div>
  );
}

/** Whether the element holds more than it shows, so that it scrolls. */
function useOverflows(element: HTMLElement | null): boolean {
  const [overflows, setOverflows] = useState(false);
  useLayoutEffect(() => {
    if (element === null) return undefined;
    const measure = () => setOverflows(element.scrollHeight > element.clientHeight + 1);
    measure();
    // A window that changes size, or a list that grows, changes the answer.
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  });
  return overflows;
}

/** A button that says its name when the pointer comes onto it or it gets focus. */
function SpokenButton({
  kit,
  speech,
  children,
  ...props
}: {
  kit: ProgramEditorProps['kit'];
  speech: readonly SpokenHandle[];
  children: ReactNode;
} & Omit<ComponentProps<'button'>, 'type' | 'aria-label' | 'children'>) {
  const say = () => void kit.speakLabel(speech);
  return (
    <button type='button' aria-label={labelOf(speech)} onPointerEnter={say} onFocus={say} {...props}>
      {children}
    </button>
  );
}

function carryGhostOf(
  carried: CarryItem,
  palette: readonly PaletteEntry[],
  program: Program,
): { className: string; content: ReactNode } | null {
  if (carried.startsWith('tool:')) {
    const key = carried.slice('tool:'.length);
    const entry = palette.find((each) => each.kind === 'block' && each.key === key);
    if (entry?.kind !== 'block') return null;
    return {
      className: 'rp-tool rp-carry-ghost',
      content: (
        <>
          <BlockPicture block={entry.draft} />
          <BlockValue block={entry.draft} />
        </>
      ),
    };
  }
  const block = findBlock(program, carried.slice('block:'.length));
  if (block === undefined || block.kind === 'define') return null;
  return {
    className: 'rp-block-button rp-carry-ghost',
    content: <BlockPicture block={block} />,
  };
}

function ToolButton({
  entry,
  carry,
  kit,
  scrolls,
  captureHome,
}: {
  entry: PaletteEntry & { kind: 'block' };
  carry: Carry<CarryItem, CarryTarget>;
  kit: ProgramEditorProps['kit'];
  /** The blocks do not all fit, so a finger needs to scroll them. */
  scrolls: boolean;
  captureHome: (id: CarryItem, rect: DOMRect) => void;
}) {
  const speech = blockSpeech(entry.draft);
  const say = () => void kit.speakLabel(speech);
  const id: CarryItem = `tool:${entry.key}`;
  const { 'aria-pressed': _pressed, style: carryStyle, onPointerDown: carryPointerDown, ...item } = carry.item(id);
  const isFlying = carryStyle.translate !== undefined;
  const buttonStyle = isFlying ? { ...carryStyle, translate: undefined } : carryStyle;
  return (
    <button
      type='button'
      className='rp-tool'
      data-tool={entry.key}
      data-ghosted={isFlying ? 'true' : undefined}
      aria-label={labelOf(speech)}
      onPointerEnter={say}
      onFocus={say}
      onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => {
        if (event.button === 0 && carry.carried === null) captureHome(id, event.currentTarget.getBoundingClientRect());
        carryPointerDown(event);
      }}
      {...item}
      // While the blocks overflow, a finger moving up or down scrolls them; moving across still
      // drags one out. Otherwise a drag may go any way.
      style={scrolls ? { ...buttonStyle, touchAction: 'pan-y' } : buttonStyle}
    >
      <BlockPicture block={entry.draft} />
      <BlockValue block={entry.draft} />
    </button>
  );
}

function BlockValue({ block }: { block: BlockDraft }) {
  const value =
    block.kind === 'repeat'
      ? block.count
      : block.kind === 'forward'
        ? block.distance
        : block.kind === 'set-size'
          ? block.value
          : block.kind === 'change-size'
            ? block.delta > 0
              ? `+${String(block.delta)}`
              : String(block.delta)
            : block.kind === 'turn'
              ? block.angle
              : block.kind === 'forward-size'
                ? 'S'
                : null;
  if (value === null) return null;
  return (
    <span className='rp-block-value' aria-hidden='true'>
      {value}
    </span>
  );
}

function BlockList({ list, blocks, context }: { list: ListKey; blocks: readonly Block[]; context: ListContext }) {
  const { carry, editor, readOnly, orderOnly } = context;
  const carrying = !readOnly && carry.carried !== null;
  const selected = !readOnly && !orderOnly && editor.target === list;
  return (
    <ol className='rp-list' data-list={list}>
      {blocks.map((block, index) => (
        <li key={block.id} className='rp-list-item'>
          {carrying && <Gap list={list} index={index} carry={carry} />}
          <ProgramBlock block={block} context={context} />
        </li>
      ))}
      {!readOnly && (
        <li className='rp-list-item'>
          <SpokenButton
            kit={context.kit}
            speech={[strings.putHere]}
            className='rp-end-slot'
            data-end-slot={list}
            data-selected={selected}
            {...carry.target(slotId(list, blocks.length))}
            onClick={() => {
              if (!orderOnly && !context.wasCarrying.current) context.choose(list);
            }}
          >
            <PutHerePicture selected={selected} />
          </SpokenButton>
        </li>
      )}
    </ol>
  );
}

function Gap({ list, index, carry }: { list: ListKey; index: number; carry: Carry<CarryItem, CarryTarget> }) {
  return <div className='rp-gap' data-gap={`${list}:${String(index)}`} {...carry.target(slotId(list, index))} />;
}

function ProgramBlock({ block, context }: { block: Block; context: ListContext }) {
  const { carry, kit, active, flagged, toolbox, orderOnly, readOnly } = context;
  const speech = blockSpeech(block);
  const say = () => void kit.speakLabel(speech);
  const choices = valueChoices(block, toolbox);
  const value = blockValue(block);
  const canStep = !orderOnly && !readOnly && choices !== null && value !== null;
  const change = (delta: 1 | -1) => {
    const next = stepValue(block, toolbox, delta);
    if (next === null) return;
    context.apply(updateBlock(context.editor.program, block.id, () => next));
    void kit.speakSequence(blockSpeech(next));
  };
  const itemId: CarryItem = `block:${block.id}`;
  const { style: carryStyle, onPointerDown: carryPointerDown, ...carryItem } = carry.item(itemId);
  const isFlying = !readOnly && carryStyle.translate !== undefined;
  const buttonStyle = isFlying ? { ...carryStyle, translate: undefined } : carryStyle;
  return (
    <div
      className='rp-block'
      data-block-id={block.id}
      data-kind={block.kind}
      data-running={active?.blockId === block.id}
      data-running-within={active?.within.includes(block.id) === true}
      data-flagged={flagged.includes(block.id)}
    >
      <div className='rp-block-row'>
        {readOnly ? (
          <button
            type='button'
            className='rp-block-button rp-block-readonly'
            aria-label={labelOf(speech)}
            onPointerEnter={say}
            onFocus={say}
            onClick={say}
          >
            <BlockPicture block={block} />
          </button>
        ) : (
          <button
            type='button'
            className='rp-block-button'
            data-ghosted={isFlying ? 'true' : undefined}
            aria-label={labelOf(speech)}
            onPointerEnter={say}
            onFocus={say}
            onPointerDown={(event: ReactPointerEvent<HTMLButtonElement>) => {
              if (event.button === 0 && carry.carried === null) {
                context.captureHome(itemId, event.currentTarget.getBoundingClientRect());
              }
              carryPointerDown(event);
            }}
            style={buttonStyle}
            {...carryItem}
          >
            <BlockPicture block={block} />
          </button>
        )}
        {canStep ? (
          <span className='rp-stepper'>
            <SpokenButton
              kit={kit}
              speech={[strings.fewer]}
              className='rp-small-button'
              data-step='fewer'
              disabled={choices[0] === undefined || value <= choices[0]}
              onClick={() => change(-1)}
            >
              <MinusPicture />
            </SpokenButton>
            <span className='rp-stepper-value' data-value={value} aria-hidden='true'>
              {value}
            </span>
            <SpokenButton
              kit={kit}
              speech={[strings.more]}
              className='rp-small-button'
              data-step='more'
              disabled={choices.at(-1) === undefined || value >= (choices.at(-1) ?? value)}
              onClick={() => change(1)}
            >
              <PlusPicture />
            </SpokenButton>
          </span>
        ) : (
          value !== null && (
            <span className='rp-stepper-value' data-value={value} aria-hidden='true'>
              {value}
            </span>
          )
        )}
      </div>
      {(block.kind === 'repeat' || block.kind === 'repeat-until' || block.kind === 'if') && (
        <BlockList list={block.id} blocks={block.body} context={context} />
      )}
      {block.kind === 'if-else' && (
        <>
          <BlockList list={block.id} blocks={block.body} context={context} />
          <div className='rp-else-head' data-else-head={block.id}>
            <span className='wk-reading-text'>{t(strings.otherwise)}</span>
          </div>
          <BlockList list={elseListKey(block.id)} blocks={block.elseBody} context={context} />
        </>
      )}
    </div>
  );
}

function NamePicker({
  kit,
  program,
  onPick,
}: {
  kit: ProgramEditorProps['kit'];
  program: Program;
  onPick: (name: DefinitionName) => void;
}) {
  const taken = new Set(program.definitions.map((definition) => definition.name));
  return (
    <ul className='rp-names' data-names=''>
      {DEFINITION_NAMES.filter((name) => !taken.has(name)).map((name) => (
        <li key={name}>
          <SpokenButton
            kit={kit}
            speech={[nameSpeech(name)]}
            className='rp-tool'
            data-name={name}
            onClick={() => onPick(name)}
          >
            <Emoji id={NAME_PICTURES[name]} decorative className='rp-picture' />
          </SpokenButton>
        </li>
      ))}
    </ul>
  );
}

function SmallSvg({ children }: { children: ReactNode }) {
  return (
    <svg className='rp-picture' viewBox='0 0 48 48' aria-hidden='true' focusable='false'>
      {children}
    </svg>
  );
}

function MinusPicture() {
  return (
    <SmallSvg>
      <path d='M12 24h24' stroke='currentColor' strokeWidth='6' strokeLinecap='round' />
    </SmallSvg>
  );
}

function PlusPicture() {
  return (
    <SmallSvg>
      <path d='M12 24h24M24 12v24' stroke='currentColor' strokeWidth='6' strokeLinecap='round' />
    </SmallSvg>
  );
}

function PlaySmallPicture() {
  return (
    <SmallSvg>
      <path d='M15 10v28l24-14z' fill='currentColor' stroke='currentColor' strokeWidth='3' strokeLinejoin='round' />
    </SmallSvg>
  );
}

/** A block lifting out of a tray. */
function TakeOutPicture() {
  return (
    <SmallSvg>
      <path d='M6 30v10h36V30' fill='none' stroke='currentColor' strokeWidth='4' strokeLinejoin='round' />
      <rect x='15' y='16' width='18' height='12' rx='3' fill='currentColor' />
      <path
        d='M24 4v8M19 8l5-5 5 5'
        fill='none'
        stroke='currentColor'
        strokeWidth='4'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </SmallSvg>
  );
}

/** The place new blocks go: a filled pointer when it is the chosen place, an outline otherwise. */
function PutHerePicture({ selected }: { selected: boolean }) {
  return (
    <SmallSvg>
      <path
        d='M10 12 26 24 10 36z'
        fill={selected ? 'currentColor' : 'none'}
        stroke='currentColor'
        strokeWidth='4'
        strokeLinejoin='round'
      />
      <path d='M32 24h10M37 19v10' stroke='currentColor' strokeWidth='4' strokeLinecap='round' />
    </SmallSvg>
  );
}
