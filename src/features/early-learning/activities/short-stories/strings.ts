import { defineStrings, type SpokenHandle, type StringHandle } from '../../../../core/strings/defineStrings.ts';
import { STORIES } from './stories.ts';

function storyEntries(): Record<string, { readonly text: string }> {
  const entries: Record<string, { readonly text: string }> = {};
  for (const story of STORIES) {
    entries[`${story.id}-title`] = { text: story.title };
    for (const [index, page] of story.pages.entries()) {
      entries[`${story.id}-p${String(index + 1)}`] = { text: page.text };
    }
    if (story.orderCards !== undefined) {
      for (const card of story.orderCards) {
        entries[`${story.id}-ord-${card.id}`] = { text: card.label };
      }
    }
    entries[`${story.id}-q`] = { text: story.question.prompt };
    entries[`${story.id}-a`] = { text: story.question.answer };
    entries[`${story.id}-x`] = { text: story.question.wrong1 };
    entries[`${story.id}-y`] = { text: story.question.wrong2 };
    entries[`${story.id}-why`] = { text: story.question.why };
  }
  return entries;
}

export const strings = defineStrings('short-stories', {
  title: { text: 'Short stories' },
  goal: {
    text: 'Reads a short decodable story page by page, orders events, and answers a question.',
    silent: 'parent',
  },
  instruction: { text: 'Read each page, then answer a question about the story.' },
  orderInstruction: { text: 'Put the story pictures in order: first, next, and last.' },
  questionInstruction: { text: 'Pick the best answer about the story.' },
  finishLine: { text: 'You read every story all the way to the end.' },
  togetherLine: { text: 'Ask your child to retell what happened first, next, and last in their own words.' },
  readPage: { text: 'Read this page to me' },
  backPage: { text: 'Back' },
  nextPage: { text: 'Next page' },
  toQuestion: { text: 'Answer' },
  toOrder: { text: 'Order the story' },
  next: { text: 'Next' },
  firstSlot: { text: 'First' },
  nextSlot: { text: 'Next' },
  lastSlot: { text: 'Last' },
  orderSlots: { text: 'Story order slots', silent: 'decorative' },
  orderCards: { text: 'Story event cards', silent: 'decorative' },
  answers: { text: 'Answers to choose from', silent: 'decorative' },
  orderWrong: { text: 'Check what happened earlier in the story.' },
  orderDone: { text: 'That is the right order.' },
  ...storyEntries(),
});

const BY_KEY: Readonly<Record<string, StringHandle>> = strings;

export function storyHandle(key: string): SpokenHandle {
  const handle = BY_KEY[key];
  if (handle === undefined || handle.kind !== 'spoken') {
    throw new RangeError(`Missing spoken short-stories string "${key}".`);
  }
  return handle;
}
