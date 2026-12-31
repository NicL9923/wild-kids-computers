import { useEffect, useState } from 'react';
import type { ActivityKit, ActivityProps } from '../../../../activityShell/kit.ts';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { emojiNames, feedback } from '../../../../core/strings/shared/index.ts';
import type { EmojiId } from '../../../../core/strings/shared/emoji.ts';
import { ChoiceRow } from '../../choice/ChoiceRow.tsx';
import { useChoiceRound } from '../../choice/useChoiceRound.ts';
import { useSortRound } from '../../sorting/useSortRound.ts';
import './animalHomes.css';
import { HomeArt } from './HomeArt.tsx';
import { HOME_NEEDS, type AnimalId, type Home } from './homes.ts';
import type { AnimalHomesLevel, NeedQuestion } from './level.ts';
import { strings } from './strings.ts';

/** The spoken name of each home. Nest and tree use the shared picture names. */
const HOME_NAMES: Readonly<Record<Home, SpokenHandle>> = {
  nest: emojiNames.nest,
  hive: strings.hive,
  web: strings.web,
  pond: strings.pond,
  ocean: strings.ocean,
  cave: strings.cave,
  burrow: strings.burrow,
  barn: strings.barn,
  ice: strings.ice,
  desert: strings.desert,
  tree: emojiNames.tree,
};

const NEED_LABELS: Readonly<Record<Home, SpokenHandle>> = {
  nest: strings['need-nest'],
  hive: strings['need-hive'],
  web: strings['need-web'],
  pond: strings['need-pond'],
  ocean: strings['need-ocean'],
  cave: strings['need-cave'],
  burrow: strings['need-burrow'],
  barn: strings['need-barn'],
  ice: strings['need-ice'],
  desert: strings['need-desert'],
  tree: strings['need-tree'],
};

const REASONS: Readonly<Record<AnimalId, SpokenHandle>> = {
  bird: strings['reason-bird'],
  eagle: strings['reason-eagle'],
  bee: strings['reason-bee'],
  spider: strings['reason-spider'],
  frog: strings['reason-frog'],
  duck: strings['reason-duck'],
  turtle: strings['reason-turtle'],
  whale: strings['reason-whale'],
  dolphin: strings['reason-dolphin'],
  octopus: strings['reason-octopus'],
  shark: strings['reason-shark'],
  bear: strings['reason-bear'],
  bat: strings['reason-bat'],
  worm: strings['reason-worm'],
  fox: strings['reason-fox'],
  cow: strings['reason-cow'],
  pig: strings['reason-pig'],
  horse: strings['reason-horse'],
  sheep: strings['reason-sheep'],
  'polar-bear': strings['reason-polar-bear'],
  penguin: strings['reason-penguin'],
  seal: strings['reason-seal'],
  camel: strings['reason-camel'],
  monkey: strings['reason-monkey'],
  sloth: strings['reason-sloth'],
  koala: strings['reason-koala'],
};

function reasonFor(id: EmojiId): SpokenHandle {
  const found = (REASONS as Readonly<Partial<Record<EmojiId, SpokenHandle>>>)[id];
  return found ?? emojiNames[id];
}

type HomeId = `home-${Home}`;
const homeId = (home: Home): HomeId => `home-${home}`;

/**
 * Animals on top and their homes below, as pictures. Every animal and home says its name when
 * the pointer rests on it or it gets focus. Carrying an animal to its home places it there and
 * explains why it belongs in that habitat. On older tiers, a follow-up step asks what one of the
 * animals needs in its home.
 */
export default function AnimalHomesActivity({ level, kit }: ActivityProps<AnimalHomesLevel>) {
  const [phase, setPhase] = useState<'sort' | 'need'>('sort');

  if (phase === 'need' && level.need !== null) {
    return <NeedStep need={level.need} kit={kit} />;
  }

  return <SortStep level={level} kit={kit} onSorted={level.need === null ? null : () => setPhase('need')} />;
}

function SortStep({
  level,
  kit,
  onSorted,
}: {
  level: AnimalHomesLevel;
  kit: ActivityKit;
  onSorted: (() => void) | null;
}) {
  const homeOf = (id: EmojiId): Home => {
    const animal = level.animals.find((each) => each.id === id);
    if (animal === undefined) throw new Error(`Animal homes has no ${id}.`);
    return animal.home;
  };
  const stepKit = onSorted === null ? kit : { ...kit, roundComplete: onSorted };
  const { carry, placed, hint, attachTray } = useSortRound<EmojiId, HomeId>(stepKit, {
    required: level.animals.map((animal) => animal.id),
    targets: level.homes.map(homeId),
    fits: (animal, home) => home === homeId(homeOf(animal)),
    holds: 'one',
    onPlaced: (animal) => [reasonFor(animal)],
    onDone: (animal) => [reasonFor(animal)],
    onMiss: (animal) => [emojiNames[animal]],
    targetName: (target) => {
      const home = level.homes.find((each) => homeId(each) === target);
      return home === undefined ? emojiNames.nest : HOME_NAMES[home];
    },
  });

  return (
    <div className='ah-stage' data-count={level.animals.length}>
      <ul ref={attachTray} className='ah-animals' aria-label={t(strings.animals)}>
        {level.animals.map((animal) => (
          <li key={animal.id} className='ah-animal-spot'>
            {!placed.has(animal.id) && (
              <button
                type='button'
                className='ah-animal'
                data-animal={animal.id}
                data-hint={hint?.item === animal.id}
                aria-label={t(emojiNames[animal.id])}
                onPointerEnter={() => void kit.speakLabel(emojiNames[animal.id])}
                onFocus={() => void kit.speakLabel(emojiNames[animal.id])}
                {...carry.item(animal.id)}
              >
                <Emoji id={animal.id} decorative />
              </button>
            )}
          </li>
        ))}
      </ul>
      <ul className='ah-homes' aria-label={t(strings.homes)}>
        {level.homes.map((home) => {
          const resident = level.animals.find((animal) => placed.get(animal.id) === homeId(home));
          return (
            <li
              key={home}
              className='ah-home'
              data-home={home}
              data-filled={resident !== undefined}
              data-hint={hint?.target === homeId(home)}
              aria-label={t(HOME_NAMES[home])}
              onPointerEnter={() => void kit.speakLabel(HOME_NAMES[home])}
              {...carry.target(homeId(home))}
            >
              <HomeArt home={home} />
              {resident !== undefined && (
                <span className='ah-resident' data-resident={resident.id}>
                  <Emoji id={resident.id} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function NeedStep({ need, kit }: { need: NeedQuestion; kit: ActivityKit }) {
  const reason = reasonFor(need.animal.id);
  const round = useChoiceRound<Home>(kit, {
    choices: need.choices.length,
    answer: need.answer,
    onRight: [NEED_LABELS[need.answer], feedback.thatsIt],
    explain: [[reason]],
  });

  useEffect(() => {
    kit.setInstruction([strings.needInstruction]);
  }, [kit]);

  return (
    <div className='ah-need-stage' data-phase='need' data-animal={need.animal.id} data-resting={round.resting}>
      <div className='ah-need-card'>
        <div className='ah-need-scene'>
          <HomeArt home={need.answer} />
          <span className='ah-resident'>
            <Emoji id={need.animal.id} />
          </span>
        </div>
        <p className='ah-need-caption'>
          <span>{t(emojiNames[need.animal.id])}</span>
          <span aria-hidden='true' className='ah-need-dot' />
          <span>{t(HOME_NAMES[need.answer])}</span>
        </p>
      </div>
      <ChoiceRow
        kind='sentence'
        label={t(strings.needs)}
        items={need.choices.map((home) => ({
          key: home,
          name: t(NEED_LABELS[home]),
          say: [NEED_LABELS[home]],
          content: (
            <span className='ah-need-option'>
              <Emoji id={HOME_NEEDS[home].emoji} className='ah-need-icon' decorative />
              <span>{t(NEED_LABELS[home])}</span>
            </span>
          ),
        }))}
        round={round}
        kit={kit}
      />
    </div>
  );
}
