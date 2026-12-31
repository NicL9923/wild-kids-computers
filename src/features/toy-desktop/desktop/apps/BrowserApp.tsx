import { useState } from 'react';
import { Emoji } from '../../../../components/ui/Emoji.tsx';
import { getActiveLocale, t, type SpokenHandle } from '../../../../core/strings/defineStrings.ts';
import { getNode } from '../../model/fileSystem.ts';
import { displayNodeName } from '../labels.ts';
import {
  activeTab,
  canGoBack,
  canGoForward,
  currentPageId,
  MAX_BROWSER_TABS,
  type BrowserAction,
  type BrowserState,
} from '../../model/apps/toyWeb.ts';
import {
  getToyWebPage,
  NOT_FOUND_PREFIX,
  orderedSearchResults,
  recommendedVideos,
  searchTopicFromPageId,
  START_LINKS,
  START_PAGE_ID,
  TOY_VIDEOS,
  VIDEO_TOPICS,
  type VideoTopicId,
} from '../../model/apps/toyWebPages.ts';
import { useDesktopContext } from '../desktopContext.ts';
import { ControlGlyph } from '../glyphs.tsx';
import { ToyTextField } from '../ToyTextField.tsx';
import { strings } from './browser/strings.ts';
import './browser.css';

function pageString(pageId: string, part: 'title' | 'body' | 'more' | 'snippet'): SpokenHandle | undefined {
  const key = `page-${pageId}-${part}`;
  const table: Readonly<Record<string, SpokenHandle>> = strings;
  return table[key];
}

function topicLabel(topicId: string): SpokenHandle {
  const key = `topic-${topicId}`;
  const table: Readonly<Record<string, SpokenHandle>> = strings;
  return table[key] ?? strings.searchLabel;
}

function videoTitle(videoId: string): SpokenHandle {
  const table: Readonly<Record<string, SpokenHandle>> = strings;
  return table[`video-${videoId}`] ?? strings.feedUpNext;
}

const VIDEO_TOPIC_LABELS: Readonly<Record<VideoTopicId, SpokenHandle>> = {
  animals: strings.feedTopicAnimals,
  space: strings.feedTopicSpace,
  crafts: strings.feedTopicCrafts,
  music: strings.feedTopicMusic,
};

function tabTitle(pageId: string): SpokenHandle {
  const topic = searchTopicFromPageId(pageId);
  if (topic !== undefined) return topicLabel(topic.id);
  return pageString(pageId, 'title') ?? strings.missingTitle;
}

/**
 * The toy web browser: tabs, Back and Forward, a toy address bar that takes plain page names,
 * links between 36 bundled pages, search results with an ad, and a Download button that saves a
 * note into the toy `Downloads` folder. Zero network access and no real web addresses.
 */
export function BrowserApp({ windowId, app }: { readonly windowId: string; readonly app: BrowserState }) {
  const { desktop, sayName } = useDesktopContext();
  const [downloaded, setDownloaded] = useState<{ pageId: string; nodeId: string; folderId: string } | null>(null);
  const send = (action: BrowserAction) => desktop.dispatch({ type: 'browser', windowId, action });
  const tab = activeTab(app);
  const pageId = currentPageId(app);
  const page = getToyWebPage(pageId);
  const topic = searchTopicFromPageId(pageId);
  const isOutside = pageId === `${NOT_FOUND_PREFIX}outside`;
  const isMissing = page === undefined && topic === undefined;

  return (
    <div className='td-browser' data-browser-page={pageId} data-browser-tab={tab.id}>
      <div className='td-browser-chrome'>
        <nav className='td-browser-tabs' aria-label={t(strings.tabs)}>
          {app.tabs.map((each) => {
            const current = each.history[each.index] ?? START_PAGE_ID;
            const active = each.id === tab.id;
            return (
              <div key={each.id} className='td-browser-tab-wrap' data-active={active}>
                <button
                  type='button'
                  className='td-browser-tab'
                  aria-current={active ? 'page' : undefined}
                  data-browser-tab-button={each.id}
                  {...sayName(tabTitle(current))}
                  onClick={() => send({ type: 'switch-tab', tabId: each.id })}
                >
                  <span className='td-browser-tab-title'>{t(tabTitle(current))}</span>
                </button>
                {app.tabs.length > 1 && (
                  <button
                    type='button'
                    className='td-browser-tab-close'
                    aria-label={t(strings.closeTab)}
                    data-browser-close-tab={each.id}
                    {...sayName(strings.closeTab)}
                    onClick={() => send({ type: 'close-tab', tabId: each.id })}
                  >
                    <ControlGlyph glyph='close' />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type='button'
            className='td-browser-new-tab'
            aria-label={t(strings.newTab)}
            data-browser-new-tab
            data-highlight-key='browser:new-tab'
            disabled={app.tabs.length >= MAX_BROWSER_TABS}
            {...sayName(strings.newTab)}
            onClick={() => send({ type: 'new-tab' })}
          >
            <svg className='td-glyph' viewBox='0 0 24 24' aria-hidden='true' data-filled={false}>
              <path d='M12 6 V18 M6 12 H18' />
            </svg>
          </button>
        </nav>

        <div className='td-browser-bar'>
          <button
            type='button'
            className='td-tool td-browser-nav'
            aria-label={t(strings.back)}
            data-browser-back
            data-highlight-key='browser:back'
            disabled={!canGoBack(app)}
            {...sayName(strings.back)}
            onClick={() => send({ type: 'back' })}
          >
            <ControlGlyph glyph='previous' />
          </button>
          <button
            type='button'
            className='td-tool td-browser-nav'
            aria-label={t(strings.forward)}
            data-browser-forward
            disabled={!canGoForward(app)}
            {...sayName(strings.forward)}
            onClick={() => send({ type: 'forward' })}
          >
            <ControlGlyph glyph='next' />
          </button>
          <button
            type='button'
            className='td-tool td-browser-nav'
            aria-label={t(strings.home)}
            data-browser-home
            {...sayName(strings.home)}
            onClick={() => send({ type: 'navigate', pageId: START_PAGE_ID, how: 'home' })}
          >
            <Emoji id='house' decorative className='td-tool-picture' />
          </button>
          <div className='td-browser-address' data-highlight-key='browser:address'>
            <ToyTextField
              windowId={windowId}
              field='address'
              editor={app.address}
              label={t(strings.addressLabel)}
              className='td-text-input td-browser-address-input'
              onEnter={() => send({ type: 'go-address' })}
            />
          </div>
          <button
            type='button'
            className='td-tool td-tool-text td-browser-go'
            data-browser-go
            data-highlight-key='browser:go'
            {...sayName(strings.go)}
            onClick={() => send({ type: 'go-address' })}
          >
            {t(strings.go)}
          </button>
        </div>
      </div>

      <div className='td-browser-body'>
        {topic !== undefined && (
          <div className='td-browser-search'>
            <h2 className='td-browser-heading td-browser-search-heading'>
              <span>{t(strings.searchHeading)}</span> <span>{t(topicLabel(topic.id))}</span>
            </h2>
            <ul className='td-browser-results'>
              {orderedSearchResults(topic, app.searchSeed ?? 1).map((result) => {
                const title = pageString(result.pageId, 'title') ?? strings.missingTitle;
                const snippet = pageString(result.pageId, 'snippet') ?? pageString(result.pageId, 'body');
                return (
                  <li key={result.pageId} className='td-browser-result'>
                    <button
                      type='button'
                      className='td-browser-result-button'
                      data-browser-result={result.pageId}
                      data-result-kind={result.kind}
                      data-highlight-key={`browser:result:${result.pageId}`}
                      onClick={() => send({ type: 'navigate', pageId: result.pageId, how: 'search' })}
                    >
                      <span className='td-browser-result-top'>
                        <span className='td-browser-result-title'>{t(title)}</span>
                        {result.kind === 'ad' && (
                          <span className='td-browser-ad' data-ad-badge='true'>
                            {t(strings.adTag)}
                          </span>
                        )}
                      </span>
                      {snippet !== undefined && <span className='td-browser-result-snippet'>{t(snippet)}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {isMissing && (
          <div className='td-browser-page td-browser-missing'>
            <h2 className='td-browser-heading'>{t(strings.missingTitle)}</h2>
            <p className='td-browser-text'>{t(isOutside ? strings.outsideBody : strings.missingBody)}</p>
            <div className='td-browser-links'>
              <button
                type='button'
                className='td-browser-link'
                data-browser-link={START_PAGE_ID}
                onClick={() => send({ type: 'navigate', pageId: START_PAGE_ID, how: 'home' })}
              >
                {t(strings.backHome)}
              </button>
              {START_LINKS.slice(0, 4).map((linkId) => {
                const linkTitle = pageString(linkId, 'title') ?? strings.backHome;
                return (
                  <button
                    key={linkId}
                    type='button'
                    className='td-browser-link'
                    data-browser-link={linkId}
                    onClick={() => send({ type: 'navigate', pageId: linkId, how: 'link' })}
                  >
                    {t(linkTitle)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {page !== undefined && (
          <article className='td-browser-page' data-page-kind={page.id}>
            <header className='td-browser-page-head'>
              <Emoji id={page.emoji} decorative className='td-browser-page-emoji' />
              <h2 className='td-browser-heading'>{t(pageString(page.id, 'title') ?? strings.missingTitle)}</h2>
            </header>
            <p className='td-browser-text'>{t(pageString(page.id, 'body') ?? strings.missingBody)}</p>
            {pageString(page.id, 'more') !== undefined && (
              <p className='td-browser-text'>{t(pageString(page.id, 'more') ?? strings.missingBody)}</p>
            )}
            {page.id === 'videos' && (
              <div className='td-browser-feed' data-testid='browser-video-feed'>
                <div className='td-feed-why' data-testid='browser-why-feed'>
                  <span className='td-feed-why-title'>{t(strings.feedWhyHeading)}</span>
                  <span className='td-feed-why-body'>
                    {(app.videoHistory ?? []).length === 0
                      ? t(strings.feedWhyEmpty)
                      : `${t(strings.feedWhyBecause)} ${(app.videoHistory ?? [])
                          .slice(-3)
                          .map((topicId) => t(VIDEO_TOPIC_LABELS[topicId]))
                          .join(', ')}`}
                  </span>
                  <button
                    type='button'
                    className='td-tool td-tool-text td-feed-reset'
                    data-browser-reset-feed
                    data-highlight-key='browser:feed:reset'
                    onClick={() => send({ type: 'reset-feed' })}
                  >
                    {t(strings.feedShowAll)}
                  </button>
                </div>

                <section className='td-feed-section' aria-label={t(strings.feedUpNext)}>
                  <h3 className='td-feed-heading'>{t(strings.feedUpNext)}</h3>
                  <div className='td-feed-grid' data-testid='browser-up-next'>
                    {recommendedVideos(app.videoHistory ?? []).map((video) => (
                      <button
                        key={video.id}
                        type='button'
                        className='td-video-card'
                        data-video-card={video.id}
                        data-video-topic={video.topic}
                        data-highlight-key={`browser:video:${video.topic}`}
                        onClick={() => send({ type: 'watch-video', videoId: video.id, topic: video.topic })}
                      >
                        <Emoji id={video.emoji} decorative className='td-tool-picture' />
                        <span className='td-video-meta'>
                          <span className='td-video-title'>{t(videoTitle(video.id))}</span>
                          <span className='td-video-topic'>{t(VIDEO_TOPIC_LABELS[video.topic])}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>

                <section className='td-feed-section' aria-label={t(strings.feedAllTopics)}>
                  <h3 className='td-feed-heading'>{t(strings.feedAllTopics)}</h3>
                  <div className='td-feed-grid' data-testid='browser-all-topics'>
                    {VIDEO_TOPICS.map((topicId) => {
                      const sample = TOY_VIDEOS.find((v) => v.topic === topicId);
                      if (sample === undefined) return null;
                      return (
                        <button
                          key={topicId}
                          type='button'
                          className='td-video-card td-video-card-browse'
                          data-browse-topic={topicId}
                          data-video-topic={topicId}
                          data-highlight-key={`browser:browse:${topicId}`}
                          onClick={() => send({ type: 'watch-video', videoId: sample.id, topic: topicId })}
                        >
                          <Emoji id={sample.emoji} decorative className='td-tool-picture' />
                          <span className='td-video-meta'>
                            <span className='td-video-title'>{t(videoTitle(sample.id))}</span>
                            <span className='td-video-topic'>{t(VIDEO_TOPIC_LABELS[topicId])}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}
            {page.links.length > 0 && (
              <nav className='td-browser-links-wrap' aria-label={t(strings.links)}>
                <span className='td-browser-links-label'>{t(strings.links)}</span>
                <div className='td-browser-links'>
                  {page.links.map((linkId) => {
                    const target = getToyWebPage(linkId);
                    const linkTitle = pageString(linkId, 'title') ?? strings.backHome;
                    return (
                      <button
                        key={linkId}
                        type='button'
                        className='td-browser-link'
                        data-browser-link={linkId}
                        data-highlight-key={`browser:link:${linkId}`}
                        onClick={() => send({ type: 'navigate', pageId: linkId, how: 'link' })}
                      >
                        {target !== undefined && <Emoji id={target.emoji} decorative className='td-tool-picture' />}
                        <span>{t(linkTitle)}</span>
                      </button>
                    );
                  })}
                </div>
              </nav>
            )}
            {page.download !== undefined && (
              <div className='td-browser-download-row'>
                <button
                  type='button'
                  className='td-tool td-tool-text td-browser-download'
                  data-browser-download
                  data-highlight-key='browser:download'
                  onClick={() => {
                    const result = send({ type: 'download' });
                    const dl = result.events.find((event) => event.type === 'browser-downloaded');
                    if (dl?.type === 'browser-downloaded') {
                      setDownloaded({ pageId: page.id, nodeId: dl.nodeId, folderId: dl.folderId });
                    }
                  }}
                >
                  <Emoji id='save-disk' decorative className='td-tool-picture' />
                  <span>{t(strings.download)}</span>
                </button>
                {/* The message names a folder, so it goes once the note is no longer there. */}
                {downloaded?.pageId === page.id &&
                  getNode(desktop.state.fs, downloaded.nodeId)?.parentId === downloaded.folderId && (
                    <output className='td-browser-downloaded'>
                      {(() => {
                        const folder = getNode(desktop.state.fs, downloaded.folderId);
                        const label = folder === undefined ? null : displayNodeName(folder, desktop.state.fs);
                        const standard = getActiveLocale() === 'es' ? 'Descargas' : 'Downloads';
                        return label === null || label === standard
                          ? t(strings.downloaded)
                          : `${t(strings.savedTo)} ${label}.`;
                      })()}
                    </output>
                  )}
              </div>
            )}
          </article>
        )}
      </div>
    </div>
  );
}
