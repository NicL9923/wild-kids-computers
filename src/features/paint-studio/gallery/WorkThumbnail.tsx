import { BookOpen, Film, Sticker } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ProfileWorks } from '../../../app/session/sessionStore.ts';
import type { WorkSummary } from '../../../core/platform/bridge.ts';
import type { WorkKind } from '../../../core/platform/names.ts';

function FallbackIcon({ kind }: { kind: WorkKind }) {
  switch (kind) {
    case 'movie':
      return <Film aria-hidden='true' className='wk-icon' />;
    case 'book':
      return <BookOpen aria-hidden='true' className='wk-icon' />;
    case 'sticker-scene':
      return <Sticker aria-hidden='true' className='wk-icon' />;
  }
}

type Works = Pick<ProfileWorks, 'profileId' | 'readThumbnail'>;

interface WorkThumbnailProps {
  works: Works;
  summary: WorkSummary;
  alt?: string;
  className?: string;
}

/** Lazily loads a saved work's thumbnail PNG when it scrolls into view. */
export function WorkThumbnail(props: WorkThumbnailProps) {
  const { works, summary } = props;
  const frame = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const element = frame.current;
    if (element === null || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) setVisible(entry.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={frame} className='grid size-full grid-cols-1 grid-rows-1 place-items-center'>
      {visible && (
        <WorkPreview key={`${works.profileId}/${summary.kind}/${summary.id}/${summary.updatedAt}`} {...props} />
      )}
    </span>
  );
}

function WorkPreview({ works, summary: { kind, id }, alt = '', className }: WorkThumbnailProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    let source: string | null = null;
    void (async () => {
      const result = await works.readThumbnail(kind, id);
      if (!live || !result.ok) return;
      source = URL.createObjectURL(new Blob([new Uint8Array(result.value)], { type: 'image/png' }));
      setUrl(source);
    })();
    return () => {
      live = false;
      if (source !== null) URL.revokeObjectURL(source);
    };
  }, [works, kind, id]);

  if (url === null) return <FallbackIcon kind={kind} />;
  return <img src={url} className={className} alt={alt} draggable={false} onError={() => setUrl(null)} />;
}
