import { ArmArt, heading, HandArt, HeadArt, LegArt, TorsoArt, type Paint, type Point } from '../../body/ChildArt.tsx';
import { placeOf, type PlaceId } from './places.ts';

/** The part of a child that belongs at one place, drawn where it goes on the board. */
export function PartArt({
  place,
  hand,
  paint,
  loose = false,
}: {
  place: PlaceId;
  hand: boolean;
  paint: Paint;
  /** True for a part waiting off the body. */
  loose?: boolean;
}) {
  const { kind, side } = placeOf(place);
  const turn = side === 'left' ? -1 : 1;
  const across = (dx: number, y: number): Point => [500 + turn * dx, y];
  const shoulder = across(50, 190);
  const elbow = across(100, 250);
  const wrist = across(130, 316);
  const thumb = side === 'left' ? 1 : -1;
  if (kind === 'head') return <HeadArt center={[500, 95]} width={144} paint={paint} />;
  if (kind === 'torso') return <TorsoArt middle={500} top={164} paint={paint} loose={loose} />;
  if (kind === 'hand') return <HandArt wrist={wrist} angle={heading(elbow, wrist)} thumb={thumb} paint={paint} />;
  if (kind === 'arm') {
    return <ArmArt shoulder={shoulder} elbow={elbow} wrist={wrist} thumb={thumb} hand={hand} paint={paint} />;
  }
  return <LegArt hip={across(40, 294)} knee={across(40, 380)} ankle={across(40, 454)} side={turn} paint={paint} />;
}
