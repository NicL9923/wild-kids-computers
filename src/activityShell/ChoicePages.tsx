import { t } from '../core/strings/defineStrings.ts';
import { PagedGrid, type PagedGridProps } from '../components/ui/PagedGrid.tsx';
import { strings } from './strings.ts';
import { useSpokenLabel } from './useSpokenLabel.ts';

/** The paged tiles of an area or a step picker, with arrows that say their names like the tiles do. */
export function ChoicePages(props: Pick<PagedGridProps, 'items' | 'anchor' | 'onAnchorChange'>) {
  const back = useSpokenLabel(strings.pageBefore);
  const next = useSpokenLabel(strings.nextPage);
  return (
    <PagedGrid
      {...props}
      back={{ label: t(strings.pageBefore), ...back }}
      next={{ label: t(strings.nextPage), ...next }}
    />
  );
}
