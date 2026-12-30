import type { SpokenHandle } from '../core/strings/defineStrings.ts';
import { t } from '../core/strings/defineStrings.ts';
import { PagedGrid, type PagedGridProps } from '../components/ui/PagedGrid.tsx';
import { strings } from './strings.ts';
import { useSpokenLabel } from './useSpokenLabel.ts';

export interface EdgeLink {
  readonly label: SpokenHandle;
  readonly onTurn: () => void;
}

export interface ChoicePagesProps extends Pick<
  PagedGridProps,
  'items' | 'anchor' | 'onAnchorChange' | 'reserveArrows'
> {
  readonly backEdge?: EdgeLink | undefined;
  readonly nextEdge?: EdgeLink | undefined;
}

/** The paged tiles of an area or a step picker, with arrows that say their names like the tiles do. */
export function ChoicePages({ backEdge, nextEdge, ...props }: ChoicePagesProps) {
  const back = useSpokenLabel(strings.pageBefore);
  const next = useSpokenLabel(strings.nextPage);
  const backEdgeLabel = useSpokenLabel(backEdge?.label ?? strings.pageBefore);
  const nextEdgeLabel = useSpokenLabel(nextEdge?.label ?? strings.nextPage);
  return (
    <PagedGrid
      {...props}
      back={{
        label: t(strings.pageBefore),
        ...back,
        edge:
          backEdge === undefined ? undefined : { label: t(backEdge.label), ...backEdgeLabel, onTurn: backEdge.onTurn },
      }}
      next={{
        label: t(strings.nextPage),
        ...next,
        edge:
          nextEdge === undefined ? undefined : { label: t(nextEdge.label), ...nextEdgeLabel, onTurn: nextEdge.onTurn },
      }}
    />
  );
}
