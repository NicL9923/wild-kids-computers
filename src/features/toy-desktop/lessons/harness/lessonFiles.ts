/**
 * Plain, neutral files lessons fill their folders with. Each picture names bundled art, so a child
 * who cannot read yet still knows a fox picture by the fox.
 */
import { getActiveLocale } from '../../../../core/strings/defineStrings.ts';
import type { Locale } from '../../../../core/strings/locale.ts';
import { note, picture, tune, type FileSpec } from '../../model/build.ts';
import type { SAMPLE_PICTURE_IDS } from '../../model/sampleContent.ts';

export type LessonPictureId = (typeof SAMPLE_PICTURE_IDS)[number];

/** Each bundled picture and the file name it gets. A name says what the picture shows. */
export const LESSON_PICTURES: readonly { readonly id: LessonPictureId; readonly name: string }[] = [
  { id: 'fox', name: 'Fox' },
  { id: 'sunflower', name: 'Sunflower' },
  { id: 'sailboat', name: 'Boat' },
  { id: 'rainbow', name: 'Rainbow' },
  { id: 'butterfly', name: 'Butterfly' },
  { id: 'tractor', name: 'Tractor' },
];

const LESSON_NOTES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Shopping list', text: 'apples\nbread\nmilk' },
  { name: 'Animal names', text: 'fox\nowl\nfrog' },
  { name: 'Birthday ideas', text: 'a kite\na book' },
  { name: 'Garden plan', text: 'beans by the fence' },
  { name: 'Joke book', text: 'Why did the frog sit down?' },
  { name: 'Spelling words', text: 'river\ncloud\nseven' },
  { name: 'Story start', text: 'Once a small owl woke up.' },
  { name: 'Pet names', text: 'Biscuit\nPip\nMoss' },
];

export const LESSON_TUNES: readonly { readonly name: string; readonly on: readonly (readonly [number, number])[] }[] = [
  {
    name: 'Raindrops',
    on: [
      [0, 4],
      [2, 3],
      [4, 4],
    ],
  },
  {
    name: 'Up the hill',
    on: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
  },
  {
    name: 'Frog dance',
    on: [
      [0, 1],
      [3, 1],
      [5, 3],
    ],
  },
  {
    name: 'Moon song',
    on: [
      [1, 4],
      [3, 2],
      [6, 0],
    ],
  },
];

/** The file kinds lessons sort, and the folder each belongs in. */
export const FILE_KINDS_IN_FOLDERS = [
  { kind: 'picture', folder: 'Pictures' },
  { kind: 'tune', folder: 'Music' },
  { kind: 'note', folder: 'Notes' },
] as const;

export type LessonFileKind = (typeof FILE_KINDS_IN_FOLDERS)[number]['kind'];

/** A file's name and content, ready for a `buildDesktop` tree. */
export interface NamedFile {
  readonly name: string;
  readonly kind: LessonFileKind;
  readonly spec: FileSpec;
}

const LESSON_PICTURES_ES: readonly { readonly id: LessonPictureId; readonly name: string }[] = [
  { id: 'fox', name: 'Zorro' },
  { id: 'sunflower', name: 'Girasol' },
  { id: 'sailboat', name: 'Barco' },
  { id: 'rainbow', name: 'Arcoíris' },
  { id: 'butterfly', name: 'Mariposa' },
  { id: 'tractor', name: 'Tractor' },
];

const LESSON_NOTES_ES: readonly { readonly name: string; readonly text: string }[] = [
  { name: 'Lista de compras', text: 'manzanas\npan\nleche' },
  { name: 'Nombres de animales', text: 'zorro\nbúho\nrana' },
  { name: 'Ideas de cumpleaños', text: 'una cometa\nun libro' },
  { name: 'Plan del jardín', text: 'frijoles junto a la cerca' },
  { name: 'Libro de chistes', text: '¿Por qué se sentó la rana?' },
  { name: 'Palabras para practicar', text: 'río\nnube\nsiete' },
  { name: 'Inicio de cuento', text: 'Una vez un búho pequeño despertó.' },
  { name: 'Nombres de mascotas', text: 'Galleta\nPepa\nMusgo' },
];

const LESSON_TUNES_ES: readonly { readonly name: string; readonly on: readonly (readonly [number, number])[] }[] = [
  {
    name: 'Gotitas',
    on: [
      [0, 4],
      [2, 3],
      [4, 4],
    ],
  },
  {
    name: 'Cuesta arriba',
    on: [
      [0, 0],
      [1, 1],
      [2, 2],
    ],
  },
  {
    name: 'Baile de ranas',
    on: [
      [0, 1],
      [3, 1],
      [5, 3],
    ],
  },
  {
    name: 'Canción de luna',
    on: [
      [1, 4],
      [3, 2],
      [6, 0],
    ],
  },
];

/** Every lesson picture in `locale` (defaults to the active locale). */
export function lessonPictures(locale: Locale = getActiveLocale()) {
  return locale === 'es' ? LESSON_PICTURES_ES : LESSON_PICTURES;
}

/** Every lesson tune in `locale` (defaults to the active locale). */
export function lessonTunes(locale: Locale = getActiveLocale()) {
  return locale === 'es' ? LESSON_TUNES_ES : LESSON_TUNES;
}

/** Every lesson file of one kind, in a stable order, localized to `locale`. */
export function filesOfKind(kind: LessonFileKind, locale: Locale = getActiveLocale()): NamedFile[] {
  const es = locale === 'es';
  switch (kind) {
    case 'picture':
      return (es ? LESSON_PICTURES_ES : LESSON_PICTURES).map(({ id, name }) => ({ name, kind, spec: picture(id) }));
    case 'tune':
      return (es ? LESSON_TUNES_ES : LESSON_TUNES).map(({ name, on }) => ({ name, kind, spec: tune(on) }));
    case 'note':
      return (es ? LESSON_NOTES_ES : LESSON_NOTES).map(({ name, text }) => ({ name, kind, spec: note(text) }));
    default:
      return kind satisfies never;
  }
}
