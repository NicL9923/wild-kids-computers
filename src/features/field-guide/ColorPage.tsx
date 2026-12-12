import { Paintbrush, Check, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useAudio } from '../../audio/AudioProvider.tsx';
import { Button } from '../../components/ui/Button.tsx';
import { ink, type Page, type Stroke } from '../../core/curriculum/sync.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { strings as colors } from '../../core/strings/shared/colors.ts';
import { GuideArt, palette } from './GuideArt.tsx';
import { strings } from './strings.ts';
import { useCheckpoint } from './useCheckpoint.ts';

const empty: Page = { modified: 0, lines: [], fills: [] };
type Contact = { x: number; y: number };
function distance(touches: Map<number, Contact>) {
  const [a, b] = [...touches.values()];
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
}

function position(event: PointerEvent<SVGSVGElement>): [number, number] {
  const box = event.currentTarget.getBoundingClientRect();
  const x = Math.round(((event.clientX - box.left) * 800) / box.width);
  const y = Math.round(((event.clientY - box.top) * 500) / box.height);
  return [Math.max(0, Math.min(800, x)), Math.max(0, Math.min(500, y))];
}
export function ColorPage({
  topic,
  page = empty,
  save,
  checkpoint,
}: {
  checkpoint?: () => boolean;
  topic: string;
  page?: Page;
  save: (page: Page) => void;
}) {
  const audio = useAudio();
  const [color, setColor] = useState<Stroke['color']>('blue');
  const [history, setHistory] = useState<Page[]>([]);
  const [brush, setBrush] = useState(false);
  const [sticky, setSticky] = useState<Stroke>();
  useCheckpoint(checkpoint, sticky !== undefined);
  const [draft, setDraft] = useState<Stroke>();
  const [zoom, setZoom] = useState(1);
  const touches = useRef(new Map<number, Contact>());
  const pinch = useRef(0);
  const drawing = useRef<{ line: Stroke; region: number } | null>(null);
  const available = 4800 - page.lines.reduce((count, line) => count + line.points.length, 0);
  const full = available < 2 || page.lines.length >= 256;

  useEffect(() => {
    if (full) void audio.speak(strings.full);
  }, [full, audio]);

  function commit(next: Page, undo = false) {
    setHistory(undo ? history.slice(0, -1) : [...history.slice(-29), page]);
    save({ ...next, modified: Math.max(Date.now(), page.modified + 1) });
    checkpoint?.();
  }
  function fillRegion(region: number) {
    setSticky(undefined);
    const fills = [...page.fills];
    while (fills.length <= region) fills.push(null);
    fills[region] = color;
    commit({ ...page, fills });
  }
  function extend(line: Stroke, event: PointerEvent<SVGSVGElement>) {
    if (line.points.length >= available) return;
    const [x, y] = position(event);
    const last = line.points.at(-1);
    if (last && Math.hypot(x - last[0], y - last[1]) < 3) return;
    line.points.push([x, y]);
    if (event.pointerType === 'pen' && event.pressure > 0) line.width = Math.max(2, Math.round(event.pressure * 36));
  }
  function start(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;

    touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (touches.current.size > 1) {
      drawing.current = null;
      setDraft(undefined);
      pinch.current = distance(touches.current) / zoom;
      return;
    }
    const region = event.target instanceof SVGPathElement ? Number(event.target.dataset.region) : -1;
    const width = event.pointerType === 'pen' ? Math.max(2, Math.round(event.pressure * 36)) : 16;
    drawing.current = { line: { points: [position(event)], width, color }, region };
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    if (sticky && event.pointerType === 'mouse' && !touches.current.size) {
      const next = { ...sticky, points: [...sticky.points] };
      extend(next, event);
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
    if (!current || full || sticky) return;
    extend(current.line, event);
    setDraft({ ...current.line });
  }
  function finish(event: PointerEvent<SVGSVGElement>) {
    if (!touches.current.delete(event.pointerId)) return;
    const current = drawing.current;
    drawing.current = null;
    setDraft(undefined);
    if (!current || event.type === 'pointercancel' || event.type === 'lostpointercapture') return;
    const { line, region } = current;
    if (sticky) {
      if (event.type !== 'pointerup') return;
      const next = { ...sticky, points: [...sticky.points] };
      extend(next, event);
      setSticky(undefined);
      if (next.points.length > 1) commit({ ...page, lines: [...page.lines, next] });
    } else if (line.points.length > 1) commit({ ...page, lines: [...page.lines, line] });
    else if (event.type === 'pointerup') {
      if (brush && !full) setSticky(line);
      else if (region >= 0 && region < 32) fillRegion(region);
    }
  }
  return (
    <div className='fg-paint'>
      <div className='fg-row'>
        <Button
          aria-pressed={brush}
          aria-label={t(strings.brush)}
          disabled={full}
          variant={brush ? 'primary' : 'secondary'}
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
            <span className='fg-swatch' style={{ background: palette[key] }}>
              {color === key && <Check aria-hidden='true' />}
            </span>
          </Button>
        ))}
        <Button
          disabled={!sticky && !history.length && !page.lines.length}
          aria-label={t(strings.undo)}
          onClick={() => {
            if (sticky) {
              setSticky(undefined);
              return;
            }
            const previous = history.at(-1);
            commit(previous ?? { ...page, lines: page.lines.slice(0, -1) }, true);
          }}
        >
          <Undo2 />
        </Button>
        <Button disabled={zoom >= 3} aria-label={t(strings.zoomIn)} onClick={() => setZoom(Math.min(3, zoom + 0.5))}>
          <ZoomIn />
        </Button>
        <Button disabled={zoom <= 1} aria-label={t(strings.zoomOut)} onClick={() => setZoom(Math.max(1, zoom - 0.5))}>
          <ZoomOut />
        </Button>
      </div>
      {full && <output>{t(strings.full)}</output>}
      <div className='fg-sheet'>
        <svg
          viewBox='0 0 800 500'
          style={{ width: String(zoom * 100) + '%' }}
          aria-label={t(strings.paint)}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={finish}
          onLostPointerCapture={finish}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse') finish(event);
          }}
        >
          <GuideArt topic={topic} page={page} draft={sticky ?? draft} fillRegion={fillRegion} />
        </svg>
      </div>
    </div>
  );
}
