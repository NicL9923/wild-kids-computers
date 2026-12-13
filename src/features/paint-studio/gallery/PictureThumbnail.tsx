import { Image as ImageIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ProfilePictures } from '../../../app/session/sessionStore.ts';
import type { PictureFile, PictureSummary } from '../../../core/platform/bridge.ts';

type Pictures = Pick<ProfilePictures, 'profileId' | 'read'>;
type Read = () => Promise<void>;

// Keep the profile's serialized disk queue short even on a big screen or during fast scrolling.
const MAX_READS = 4;

class ThumbnailQueue {
  private readonly waiting = new Set<Read>();
  private active = 0;
  private readonly visibility = new Map<Element, (visible: boolean) => void>();
  private readonly observer =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver((entries) => {
          for (const entry of entries) this.visibility.get(entry.target)?.(entry.isIntersecting);
        });

  watch(element: Element, show: (visible: boolean) => void) {
    this.visibility.set(element, show);
    if (this.observer === null) show(true);
    else this.observer.observe(element);
    return () => {
      this.observer?.unobserve(element);
      this.visibility.delete(element);
    };
  }

  enqueue(read: Read) {
    this.waiting.add(read);
    this.pump();
    return () => {
      this.waiting.delete(read);
    };
  }

  private pump() {
    for (const read of this.waiting) {
      if (this.active >= MAX_READS) break;
      this.waiting.delete(read);
      this.active++;
      void read().finally(() => {
        this.active--;
        this.pump();
      });
    }
  }
}

const queues = new WeakMap<Pictures, ThumbnailQueue>();

function queueFor(pictures: Pictures): ThumbnailQueue {
  let queue = queues.get(pictures);
  if (queue === undefined) {
    queue = new ThumbnailQueue();
    queues.set(pictures, queue);
  }
  return queue;
}

interface ThumbnailProps {
  pictures: Pictures;
  summary: PictureSummary;
  alt?: string;
  className?: string;
}

/** The card and its actions belong to the listing. Only the preview waits for visibility. */
export function PictureThumbnail(props: ThumbnailProps) {
  const { pictures, summary } = props;
  const frame = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (frame.current === null) return undefined;
    return queueFor(pictures).watch(frame.current, setVisible);
  }, [pictures]);

  return (
    <span ref={frame} className='grid size-full grid-cols-1 grid-rows-1 place-items-center'>
      {visible && <Preview key={`${pictures.profileId}/${summary.id}/${summary.updatedAt}`} {...props} />}
    </span>
  );
}

/** If the thumbnail is missing or fails to decode, show the original scaled to fit. Never rewrite it. */
function Preview({ pictures, summary: { id }, alt = '', className }: ThumbnailProps) {
  const [file, setFile] = useState<PictureFile | null>('thumbnail');
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (file === null) return undefined;
    let live = true;
    let source: string | null = null;
    const cancel = queueFor(pictures).enqueue(async () => {
      const result = await pictures.read(id, file);
      if (!live) return;
      if (!result.ok) {
        if (file === 'thumbnail') setFile('picture');
        return;
      }
      source = URL.createObjectURL(new Blob([new Uint8Array(result.value)], { type: 'image/png' }));
      setUrl(source);
    });
    return () => {
      live = false;
      cancel();
      if (source !== null) URL.revokeObjectURL(source);
    };
  }, [pictures, id, file]);

  if (url === null) return <ImageIcon aria-hidden='true' className='wk-icon' />;
  return (
    <img
      src={url}
      className={className}
      alt={alt}
      draggable={false}
      onError={() => {
        setUrl(null);
        setFile(file === 'thumbnail' ? 'picture' : null);
      }}
    />
  );
}
