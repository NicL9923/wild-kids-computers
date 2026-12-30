import { Paintbrush, Check, ZoomIn, ZoomOut } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useScope } from '../../activityShell/useScope.ts';
import { useAudio, useMute } from '../../audio/AudioProvider.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { InterfaceIcon } from '../../components/ui/InterfaceIcon.tsx';
import { ink, type Page, type Stroke } from '../../core/curriculum/journal.ts';
import type { TopicId } from '../../core/curriculum/topicIds.ts';
import { t, type SpokenHandle } from '../../core/strings/defineStrings.ts';
import { strings as colors } from '../../core/strings/shared/colors.ts';
import { GuideArt, PAGE_HEIGHT, PAGE_WIDTH, palette, paletteInk } from './GuideArt.tsx';
import { strings } from './strings.ts';
import { useCheckpoint } from './useCheckpoint.ts';
import type { HoldLine } from './useColoringKeeper.ts';
import { useSpeakControl } from './useSpeakControl.ts';

const empty: Page = { modified: 0, lines: [], fills: [] };
/** Movement under this many CSS pixels stays a tap so wobbly hands fill instead of drawing stray dots. */
const DRAG_THRESHOLD = 8;
type Contact = { x: number; y: number };
type DrawingState = { line: Stroke; region: number; origin: Contact; dragging: boolean; swiped: boolean };

function distance(touches: Map<number, Contact>) {
  const [a, b] = [...touches.values()];
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
}

function position(event: PointerEvent, svg: SVGSVGElement): [number, number] {
  const box = svg.getBoundingClientRect();
  const x = Math.round(((event.clientX - box.left) * PAGE_WIDTH) / box.width);
  const y = Math.round(((event.clientY - box.top) * PAGE_HEIGHT) / box.height);
  return [Math.max(0, Math.min(PAGE_WIDTH, x)), Math.max(0, Math.min(PAGE_HEIGHT, y))];
}
export function ColorPage({
  topic,
  page = empty,
  save,
  checkpoint,
  holdLine,
}: {
  checkpoint?: (() => boolean) | undefined;
  /** Hears of a line following the pointer, so leaving can put it down first. */
  holdLine?: HoldLine | undefined;
  topic: TopicId;
  page?: Page | undefined;
  save: (page: Page) => void;
}) {
  const audio = useAudio();
  const [muted] = useMute();
  const speakLabel = useCallback(
    (handle: SpokenHandle) => {
      void audio.speakLabel(handle);
    },
    [audio],
  );
  const sayControl = useSpeakControl(speakLabel, muted);
  const scope = useScope();
  const [color, setColor] = useState<Stroke['color']>('blue');
  const [history, setHistory] = useState<Page[]>([]);
  const [brush, setBrush] = useState(false);
  const [sticky, setSticky] = useState<Stroke>();
  useCheckpoint(checkpoint, sticky !== undefined);
  const [draft, setDraft] = useState<Stroke>();
  const [zoom, setZoom] = useState(1);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const touches = useRef(new Map<number, Contact>());
  const pinch = useRef(0);
  const drawing = useRef<DrawingState | null>(null);
  const listenerStops = useRef<readonly (() => void)[]>([]);
  const available = 4800 - page.lines.reduce((count, line) => count + line.points.length, 0);
  const full = available < 2 || page.lines.length >= 256;

  useEffect(() => {
    if (full) void audio.speak(strings.full);
  }, [full, audio]);

  const stopListeners = useCallback(() => {
    const stops = listenerStops.current;
    if (!stops.length) return;
    listenerStops.current = [];
    for (const stop of stops) stop();
  }, []);

  useEffect(() => stopListeners, [stopListeners]);

  function record(next: Page, undo = false) {
    setHistory(undo ? history.slice(0, -1) : [...history.slice(-29), page]);
    save({ ...next, modified: Math.max(Date.now(), page.modified + 1) });
  }
  /** A change the child finished, which is a calm moment for the session length. */
  function commit(next: Page, undo = false) {
    record(next, undo);
    checkpoint?.();
  }
  /**
   * Whoever calls this is saving the page to leave it, hide, or quit, so it is no moment for the
   * closing screen: that would start a second way out in the middle of the first.
   */
  function putDownSticky() {
    if (!sticky) return;
    setSticky(undefined);
    record({ ...page, lines: [...page.lines, sticky] });
  }
  function fillRegion(region: number) {
    setSticky(undefined);
    const fills = [...page.fills];
    while (fills.length <= region) fills.push(null);
    fills[region] = color;
    commit({ ...page, fills });
  }
  function extend(line: Stroke, event: PointerEvent, svg: SVGSVGElement, minStep = 3) {
    if (line.points.length >= available) return;
    const [x, y] = position(event, svg);
    const last = line.points.at(-1);
    if (last && Math.hypot(x - last[0], y - last[1]) < minStep) return;
    line.points.push([x, y]);
    if (event.pointerType === 'pen' && event.pressure > 0) line.width = Math.max(2, Math.round(event.pressure * 36));
  }
  function clearActive() {
    touches.current.clear();
    pinch.current = 0;
    drawing.current = null;
    setDraft(undefined);
    stopListeners();
  }
  function finish(event: PointerEvent) {
    if (!touches.current.delete(event.pointerId)) return;
    if (touches.current.size < 2) pinch.current = 0;
    if (touches.current.size === 0) stopListeners();
    const current = drawing.current;
    drawing.current = null;
    setDraft(undefined);
    if (!current || event.type === 'pointercancel' || event.type === 'lostpointercapture') return;
    const svg = svgRef.current;
    const insideSvg = svg !== null && event.target instanceof Node && svg.contains(event.target);
    const { line, region } = current;
    if (sticky) {
      if (event.type !== 'pointerup' || !insideSvg) return;
      const next = { ...sticky, points: [...sticky.points] };
      extend(next, event, svg);
      setSticky(undefined);
      if (next.points.length > 1) commit({ ...page, lines: [...page.lines, next] });
    } else if (line.points.length > 1) commit({ ...page, lines: [...page.lines, line] });
    else if (event.type === 'pointerup' && insideSvg) {
      if (brush && !full) setSticky(line);
      // A swipe that could not draw, on a full page, is still not a press on a shape.
      else if (!current.swiped && region >= 0 && region < 32) fillRegion(region);
    }
  }
  const finishRef = useRef(finish);
  const clearRef = useRef(clearActive);
  const putDownRef = useRef(putDownSticky);
  useLayoutEffect(() => {
    finishRef.current = finish;
    clearRef.current = clearActive;
    putDownRef.current = putDownSticky;
  });
  // A click alone is only where a line starts. Once the pointer has drawn from there, there is work to keep.
  const following = sticky !== undefined && sticky.points.length > 1;
  useLayoutEffect(() => {
    if (!following) return undefined;
    holdLine?.(() => putDownRef.current());
    return () => holdLine?.(null);
  }, [following, holdLine]);

  function ensureListeners() {
    if (listenerStops.current.length) return;
    listenerStops.current = [
      scope.listen(window, 'pointerup', (event: PointerEvent) => finishRef.current(event)),
      scope.listen(window, 'pointercancel', (event: PointerEvent) => finishRef.current(event)),
      scope.listen(window, 'blur', () => clearRef.current()),
    ];
  }
  function start(event: ReactPointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;

    touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    ensureListeners();

    if (touches.current.size > 1) {
      drawing.current = null;
      setDraft(undefined);
      pinch.current = distance(touches.current) / zoom;
      return;
    }
    const regionAttr = event.target instanceof Element ? event.target.getAttribute('data-region') : null;
    const region = regionAttr === null ? -1 : Number(regionAttr);
    const width = event.pointerType === 'pen' ? Math.max(2, Math.round(event.pressure * 36)) : 16;
    drawing.current = {
      line: { points: [position(event.nativeEvent, event.currentTarget)], width, color },
      region,
      origin: { x: event.clientX, y: event.clientY },
      dragging: brush,
      swiped: false,
    };
  }
  function move(event: ReactPointerEvent<SVGSVGElement>) {
    if (sticky && event.pointerType === 'mouse' && !touches.current.size) {
      const next = { ...sticky, points: [...sticky.points] };
      extend(next, event.nativeEvent, event.currentTarget);
      setSticky(next);
      return;
    }
    if (!touches.current.has(event.pointerId)) return;
    const previous = touches.current.get(event.pointerId);
    touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.current.size === 2 && pinch.current > 0) {
      // Pan by the change in the midpoint of the two touches.
      if (previous)
        event.currentTarget.parentElement?.scrollBy((previous.x - event.clientX) / 2, (previous.y - event.clientY) / 2);
      setZoom(Math.max(1, Math.min(3, distance(touches.current) / pinch.current)));
      return;
    }
    const current = drawing.current;
    if (!current || sticky) return;
    if (Math.hypot(event.clientX - current.origin.x, event.clientY - current.origin.y) >= DRAG_THRESHOLD)
      current.swiped = true;
    if (full || (!current.dragging && !current.swiped)) return;
    current.dragging = true;
    extend(current.line, event.nativeEvent, event.currentTarget, current.line.points.length === 1 ? 1 : 3);
    setDraft({ ...current.line });
  }
  return (
    <div className='fg-paint'>
      <div className='fg-paint-layout'>
        <div className='fg-tools'>
          <Button
            aria-pressed={brush}
            aria-label={t(strings.brush)}
            disabled={full}
            variant={brush ? 'primary' : 'secondary'}
            {...sayControl(strings.brush)}
            onClick={() => {
              setSticky(undefined);
              setBrush(!brush);
              void audio.speak(brush ? strings.drawing : strings.brushHelp);
            }}
          >
            <Paintbrush />
          </Button>
          {ink.options.map((key) => (
            <Button
              key={key}
              aria-label={t(colors[key])}
              aria-pressed={color === key}
              onClick={() => {
                setSticky(undefined);
                setColor(key);
                void audio.speak(colors[key]);
              }}
            >
              <span className='fg-swatch' style={{ background: palette[key], color: paletteInk[key] }}>
                {color === key && <Check aria-hidden='true' />}
              </span>
            </Button>
          ))}
          <Button
            disabled={!sticky && !history.length && !page.lines.length}
            aria-label={t(strings.undo)}
            {...sayControl(strings.undo)}
            onClick={() => {
              if (sticky) {
                setSticky(undefined);
                return;
              }
              const previous = history.at(-1);
              commit(previous ?? { ...page, lines: page.lines.slice(0, -1) }, true);
            }}
          >
            <InterfaceIcon name='undo' />
          </Button>
          <Button
            disabled={zoom >= 3}
            aria-label={t(strings.zoomIn)}
            {...sayControl(strings.zoomIn)}
            onClick={() => setZoom(Math.min(3, zoom + 0.5))}
          >
            <ZoomIn />
          </Button>
          <Button
            disabled={zoom <= 1}
            aria-label={t(strings.zoomOut)}
            {...sayControl(strings.zoomOut)}
            onClick={() => setZoom(Math.max(1, zoom - 0.5))}
          >
            <ZoomOut />
          </Button>
        </div>
        <div className='fg-sheet-area'>
          {full && <output className='fg-full'>{t(strings.full)}</output>}
          <div className='fg-sheet'>
            <svg
              ref={svgRef}
              viewBox={`0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}`}
              style={{ width: String(zoom * 100) + '%' }}
              aria-label={t(strings.paint)}
              onPointerDown={start}
              onPointerMove={move}
              onPointerUp={(event) => finish(event.nativeEvent)}
              onPointerCancel={(event) => finish(event.nativeEvent)}
              onLostPointerCapture={(event) => finish(event.nativeEvent)}
              onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') finish(event.nativeEvent);
              }}
            >
              <GuideArt topic={topic} page={page} draft={sticky ?? draft} fillRegion={fillRegion} />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
