import { useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button.tsx';
import { Switch } from '../../components/ui/Switch.tsx';
import { TextField } from '../../components/ui/TextField.tsx';
import { isArea, type ActivityDefinition, type AreaId } from '../../core/activityKit/defineActivity.ts';
import {
  EARLY_LEARNING_GROUPS,
  isPlaceForBand,
  MODULE_PLACES,
  type EarlyLearningGroup,
  type ModulePlaceId,
} from '../../core/activityKit/moduleIds.ts';
import {
  canHide,
  isActivityVisible,
  isAgeRestricted,
  nearestServedBand,
  toggleActivityVisibility,
  toggleModuleHidden,
  type HideContext,
  type ResolvedVisibility,
} from '../../core/activityKit/visibility.ts';
import { servesBand } from '../../core/bands.ts';
import { modules as fieldGuideTopics, type Topic } from '../../core/curriculum/catalog/index.ts';
import type { TopicId } from '../../core/curriculum/topicIds.ts';
import type { Profile, Settings } from '../../core/storage/schemas.ts';
import { t } from '../../core/strings/defineStrings.ts';
import { allActivityModules } from '../../registry/activities.ts';
import { resolvedVisibilityFor } from '../../registry/activityVisibility.ts';
import { bandName } from '../profiles/profileChoices.tsx';
import { strings } from './strings.ts';
import { groupTitleHandle, matchesSearch, normalizeSearch, placeTitleHandle } from './visibilityView.ts';

interface EmptyPlacePrompt {
  readonly place: ModulePlaceId;
  readonly lastPlace: boolean;
}

interface VisibleGroupEntry {
  readonly group: EarlyLearningGroup;
  readonly groupLabel: string;
  readonly games: readonly ActivityDefinition[];
}

interface VisiblePlaceEntry {
  readonly place: ModulePlaceId;
  readonly placeLabel: string;
  readonly topics: readonly Topic[];
  readonly groups: readonly VisibleGroupEntry[];
  readonly activities: readonly ActivityDefinition[];
}

/**
 * "What this child sees": lets a parent hide or show a whole place, an early learning group,
 * a Field Guide topic, or one game. Every row states its visibility in plain words, hidden groups
 * show their games as hidden by the group, emptying an open place offers to hide the place, and
 * the last open place can never be hidden. Includes search by name to stay fast at 107+ games.
 */
export function GamesVisibilitySection({
  profile,
  settings,
  onChange,
}: {
  profile: Profile;
  settings: Settings;
  onChange: (update: Partial<Settings>) => void;
}) {
  const [query, setQuery] = useState('');
  const [emptyPrompt, setEmptyPrompt] = useState<EmptyPlacePrompt | null>(null);
  const allDefinitions = useMemo(() => allActivityModules.map((module) => module.definition), []);
  const visibility = useMemo(() => resolvedVisibilityFor(profile.band, settings), [profile.band, settings]);
  const hideContext: HideContext = useMemo(
    () => ({ allActivities: allDefinitions, band: profile.band, settings }),
    [allDefinitions, profile.band, settings],
  );

  const normalizedQuery = normalizeSearch(query);
  const searching = normalizedQuery !== '';
  const detailsKey = searching ? 'search' : 'browse';

  const eligiblePlaces = useMemo(
    () =>
      MODULE_PLACES.filter((place) => {
        if (!isPlaceForBand(place, profile.band)) return false;
        if (isArea(place)) {
          return allDefinitions.some(
            (definition) => definition.area === place && !isAgeRestricted(definition, profile.band),
          );
        }
        return true;
      }),
    [allDefinitions, profile.band],
  );

  const hidePlace = (place: ModulePlaceId) => {
    const next = toggleModuleHidden({ kind: 'place', place }, hideContext, true);
    setEmptyPrompt(null);
    if (next !== null) onChange({ hiddenModules: next });
  };

  const togglePlace = (place: ModulePlaceId, show: boolean) => {
    const next = toggleModuleHidden({ kind: 'place', place }, hideContext, !show);
    setEmptyPrompt(null);
    if (next !== null) onChange({ hiddenModules: next });
  };

  const offerHidePlace = (place: ModulePlaceId) => {
    const placeCheck = canHide({ kind: 'place', place }, hideContext);
    setEmptyPrompt({ place, lastPlace: !placeCheck.ok });
  };

  const toggleGroup = (group: EarlyLearningGroup, show: boolean) => {
    if (!show) {
      const check = canHide({ kind: 'group', group }, hideContext);
      if (!check.ok && check.reason === 'would-empty-place') {
        offerHidePlace('early-learning');
        return;
      }
    }
    const next = toggleModuleHidden({ kind: 'group', group }, hideContext, !show);
    setEmptyPrompt(null);
    if (next !== null) onChange({ hiddenModules: next });
  };

  const toggleTopic = (topic: TopicId, show: boolean) => {
    if (!show) {
      const check = canHide({ kind: 'topic', topic }, hideContext);
      if (!check.ok && check.reason === 'would-empty-place') {
        offerHidePlace('field-guide');
        return;
      }
    }
    const next = toggleModuleHidden({ kind: 'topic', topic }, hideContext, !show);
    setEmptyPrompt(null);
    if (next !== null) onChange({ hiddenModules: next });
  };

  const toggleActivity = (activity: ActivityDefinition, show: boolean) => {
    if (!show) {
      const check = canHide({ kind: 'activity', activityId: activity.id }, hideContext);
      if (!check.ok && check.reason === 'would-empty-place') {
        offerHidePlace(activity.area);
        return;
      }
    }
    const next = toggleActivityVisibility(allDefinitions, activity, visibility, show);
    setEmptyPrompt(null);
    if (next !== null) onChange(next);
  };

  const visiblePlaces: VisiblePlaceEntry[] = eligiblePlaces.flatMap((place): VisiblePlaceEntry[] => {
    const placeLabel = t(placeTitleHandle(place, profile.band));
    const placeMatches = matchesSearch(placeLabel, normalizedQuery);

    if (place === 'paint-studio') {
      return placeMatches ? [{ place, placeLabel, topics: [], groups: [], activities: [] }] : [];
    }

    if (place === 'field-guide') {
      const topics = fieldGuideTopics.filter((topic) => placeMatches || matchesSearch(t(topic.title), normalizedQuery));
      if (!placeMatches && topics.length === 0) return [];
      return [{ place, placeLabel, topics, groups: [], activities: [] }];
    }

    const inArea = allDefinitions
      .filter((definition) => definition.area === place && !isAgeRestricted(definition, profile.band))
      .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id));

    if (place === 'early-learning') {
      const groups = EARLY_LEARNING_GROUPS.flatMap((group) => {
        const groupLabel = t(groupTitleHandle(group));
        const groupMatches = placeMatches || matchesSearch(groupLabel, normalizedQuery);
        const groupGames = inArea.filter((activity) => activity.group === group);
        const matchedGames = groupMatches
          ? groupGames
          : groupGames.filter((activity) => matchesSearch(t(activity.title), normalizedQuery));
        if (matchedGames.length === 0 && !groupMatches) return [];
        return [{ group, groupLabel, games: matchedGames }];
      });
      if (!placeMatches && groups.length === 0) return [];
      return [{ place, placeLabel, topics: [], groups, activities: [] }];
    }

    const matchedGames = placeMatches
      ? inArea
      : inArea.filter((activity) => matchesSearch(t(activity.title), normalizedQuery));
    if (!placeMatches && matchedGames.length === 0) return [];
    return [{ place, placeLabel, topics: [], groups: [], activities: matchedGames }];
  });

  return (
    <div className='wk-parent-group' data-section='visibility'>
      <h3>{t(strings.gamesVisibility)}</h3>
      <p className='wk-parent-about'>{t(strings.gamesVisibilityAbout)}</p>

      <div className='wk-vis-search'>
        <TextField
          label={t(strings.visibilitySearch)}
          type='search'
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
        {searching && <Button onClick={() => setQuery('')}>{t(strings.visibilityClearSearch)}</Button>}
      </div>

      {visiblePlaces.length === 0 ? (
        <p className='wk-parent-empty'>{t(strings.visibilityNoMatches)}</p>
      ) : (
        <div className='wk-vis-places'>
          {visiblePlaces.map(({ place, placeLabel, topics, groups, activities }) => {
            const placeHidden = settings.hiddenModules.places.includes(place);
            const placeCanHide = canHide({ kind: 'place', place }, hideContext);
            const isLastPlace = !placeHidden && !placeCanHide.ok && placeCanHide.reason === 'last-place';
            const placeState = placeHidden
              ? `${t(strings.stateHidden)}.`
              : isLastPlace
                ? `${t(strings.stateShown)}. ${t(strings.placeLastOpen)}`
                : `${t(strings.stateShown)}.`;

            const promptText =
              emptyPrompt?.place === place
                ? `${t(emptyPrompt.lastPlace ? strings.emptyLastPlacePrompt : strings.emptyPlacePrompt)} ${placeLabel}.`
                : null;
            const hidePlaceLabel = `${t(strings.hidePlaceAction)} ${placeLabel}`;

            return (
              <div key={place} className='wk-vis-place' data-vis-place={place}>
                <Switch
                  label={placeLabel}
                  description={placeState}
                  checked={!placeHidden}
                  disabled={isLastPlace}
                  onCheckedChange={(show) => togglePlace(place, show)}
                />

                {emptyPrompt?.place === place && promptText !== null && (
                  <div role='alert' className='wk-vis-prompt'>
                    <p className='wk-parent-problem-text'>{promptText}</p>
                    <div className='wk-parent-row'>
                      {!emptyPrompt.lastPlace && (
                        <Button variant='primary' onClick={() => hidePlace(place)}>
                          {hidePlaceLabel}
                        </Button>
                      )}
                      <Button onClick={() => setEmptyPrompt(null)}>
                        {t(emptyPrompt.lastPlace ? strings.close : strings.keepPlaceOpen)}
                      </Button>
                    </div>
                  </div>
                )}

                {place === 'field-guide' && topics.length > 0 && (
                  <details
                    key={detailsKey}
                    open={searching ? true : undefined}
                    className='wk-parent-details'
                    data-games-place='field-guide'
                  >
                    <summary className='wk-parent-summary'>{t(strings.visibilityTopics)}</summary>
                    <div className='wk-parent-games-list'>
                      {topics.map((topic) => {
                        const topicHidden = settings.hiddenModules.topics.includes(topic.id);
                        const stateText = placeHidden
                          ? `${t(strings.stateHiddenBy)} ${placeLabel}.`
                          : topicHidden
                            ? `${t(strings.stateHidden)}.`
                            : `${t(strings.stateShown)}.`;
                        return (
                          <Switch
                            key={topic.id}
                            label={t(topic.title)}
                            description={stateText}
                            checked={!placeHidden && !topicHidden}
                            disabled={placeHidden}
                            onCheckedChange={(show) => toggleTopic(topic.id, show)}
                          />
                        );
                      })}
                    </div>
                  </details>
                )}

                {place === 'early-learning' && groups.length > 0 && (
                  <details
                    key={detailsKey}
                    open={searching ? true : undefined}
                    className='wk-parent-details'
                    data-games-area='early-learning'
                  >
                    <summary className='wk-parent-summary'>{t(strings.visibilityGroupsAndGames)}</summary>
                    <div className='wk-vis-groups'>
                      {groups.map(({ group, groupLabel, games }) => {
                        const groupHidden = settings.hiddenModules.groups.includes(group);
                        const groupState = placeHidden
                          ? `${t(strings.stateHiddenBy)} ${placeLabel}.`
                          : groupHidden
                            ? `${t(strings.stateHidden)}.`
                            : `${t(strings.stateShown)}.`;
                        const groupSummary = `${t(strings.visibilityGamesInGroup)} ${groupLabel}`;
                        return (
                          <div key={group} className='wk-vis-group' data-vis-group={group}>
                            <Switch
                              label={groupLabel}
                              description={groupState}
                              checked={!placeHidden && !groupHidden}
                              disabled={placeHidden}
                              onCheckedChange={(show) => toggleGroup(group, show)}
                            />
                            {games.length > 0 && (
                              <details
                                key={detailsKey}
                                open={searching ? true : undefined}
                                className='wk-parent-details wk-vis-group-details'
                                data-games-group={group}
                              >
                                <summary className='wk-parent-summary'>{groupSummary}</summary>
                                <div className='wk-parent-games-list'>
                                  {games.map((activity) => (
                                    <ActivitySwitch
                                      key={activity.id}
                                      activity={activity}
                                      profile={profile}
                                      settings={settings}
                                      visibility={visibility}
                                      placeLabel={placeLabel}
                                      placeHidden={placeHidden}
                                      groupLabel={groupLabel}
                                      groupHidden={groupHidden}
                                      onToggle={toggleActivity}
                                    />
                                  ))}
                                </div>
                              </details>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </details>
                )}

                {isArea(place) && place !== 'early-learning' && activities.length > 0 && (
                  <AreaDetails
                    area={place}
                    placeLabel={placeLabel}
                    placeHidden={placeHidden}
                    activities={activities}
                    profile={profile}
                    settings={settings}
                    visibility={visibility}
                    detailsKey={detailsKey}
                    searching={searching}
                    onToggle={toggleActivity}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AreaDetails({
  area,
  placeLabel,
  placeHidden,
  activities,
  profile,
  settings,
  visibility,
  detailsKey,
  searching,
  onToggle,
}: {
  area: AreaId;
  placeLabel: string;
  placeHidden: boolean;
  activities: readonly ActivityDefinition[];
  profile: Profile;
  settings: Settings;
  visibility: ResolvedVisibility;
  detailsKey: string;
  searching: boolean;
  onToggle: (activity: ActivityDefinition, show: boolean) => void;
}) {
  const areaSummary = `${t(strings.visibilityGamesInPlace)} ${placeLabel}`;
  return (
    <details key={detailsKey} open={searching ? true : undefined} className='wk-parent-details' data-games-area={area}>
      <summary className='wk-parent-summary'>{areaSummary}</summary>
      <div className='wk-parent-games-list'>
        {activities.map((activity) => (
          <ActivitySwitch
            key={activity.id}
            activity={activity}
            profile={profile}
            settings={settings}
            visibility={visibility}
            placeLabel={placeLabel}
            placeHidden={placeHidden}
            onToggle={onToggle}
          />
        ))}
      </div>
    </details>
  );
}

function ActivitySwitch({
  activity,
  profile,
  settings,
  visibility,
  placeLabel,
  placeHidden,
  groupLabel,
  groupHidden = false,
  onToggle,
}: {
  activity: ActivityDefinition;
  profile: Profile;
  settings: Settings;
  visibility: ResolvedVisibility;
  placeLabel: string;
  placeHidden: boolean;
  groupLabel?: string;
  groupHidden?: boolean;
  onToggle: (activity: ActivityDefinition, show: boolean) => void;
}) {
  const visible = isActivityVisible(activity, visibility);
  const ownBand = servesBand(activity.bands, profile.band);
  const nearest = nearestServedBand(activity.bands, profile.band);
  const bandLabel = t(bandName(nearest));
  const fromPrefix = t(strings.gameFromBand);
  const bandNote = bandLabel.toLocaleLowerCase().startsWith(`${fromPrefix.toLocaleLowerCase()} `)
    ? `${bandLabel}.`
    : `${fromPrefix} ${bandLabel}.`;

  let stateLine: string;
  if (placeHidden) {
    stateLine = `${t(strings.stateHiddenBy)} ${placeLabel}.`;
  } else if (groupHidden && groupLabel !== undefined) {
    stateLine = `${t(strings.stateHiddenBy)} ${groupLabel}.`;
  } else if (visible) {
    if (ownBand) {
      stateLine = `${t(strings.stateShown)}.`;
    } else if (visibility.restoredIds.includes(activity.id)) {
      stateLine = `${t(strings.stateShown)}. ${t(strings.stateRestored)}`;
    } else if (settings.shownActivities.includes(activity.id)) {
      stateLine = `${t(strings.stateShown)}. ${bandNote}`;
    } else {
      stateLine = `${t(strings.stateShown)}. ${t(strings.stateFound)}`;
    }
  } else {
    stateLine = ownBand ? `${t(strings.stateHidden)}.` : `${t(strings.stateOffForAge)}. ${bandNote}`;
  }

  return (
    <Switch
      label={t(activity.title)}
      description={`${stateLine} ${t(activity.goal)}`}
      checked={!placeHidden && !groupHidden && visible}
      disabled={placeHidden || groupHidden}
      onCheckedChange={(show) => onToggle(activity, show)}
    />
  );
}
