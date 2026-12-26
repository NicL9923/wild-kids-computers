import { defineTranslations } from '../../core/strings/defineTranslations.ts';
import { strings } from '../../core/strings/shared/letterNames.ts';

// Phonemes, because the voice says a lone short "e" as "i", which is another letter.
export const translations = defineTranslations('es', strings, {
  a: { text: 'a', speech: '/ˈaa/' },
  b: { text: 'b', speech: '/bˈɛ/' },
  c: { text: 'c', speech: '/sˈɛ/' },
  d: { text: 'd', speech: '/dˈɛ/' },
  e: { text: 'e', speech: '/ˈɛ/' },
  f: { text: 'f', speech: '/ˈɛfɛ/' },
  g: { text: 'g', speech: '/xˈɛ/' },
  h: { text: 'h', speech: '/ˈaʧɛ/' },
  i: { text: 'i', speech: '/ˈi/' },
  j: { text: 'j', speech: '/xˈota/' },
  k: { text: 'k', speech: '/kˈaa/' },
  l: { text: 'l', speech: '/ˈɛlɛ/' },
  m: { text: 'm', speech: '/ˈɛmɛ/' },
  n: { text: 'n', speech: '/ˈɛnɛ/' },
  o: { text: 'o', speech: '/ˈo/' },
  p: { text: 'p', speech: '/pˈɛ/' },
  q: { text: 'q', speech: '/kˈu/' },
  r: { text: 'r', speech: '/ˈɛrɛ/' },
  s: { text: 's', speech: '/ˈɛsɛ/' },
  t: { text: 't', speech: '/tˈɛ/' },
  u: { text: 'u', speech: '/ˈu/' },
  v: { text: 'v', speech: '/ˈuβɛ/' },
  w: { text: 'w', speech: '/dˈoβlɛ ˈu/' },
  x: { text: 'x', speech: '/ˈɛkis/' },
  y: { text: 'y', speech: '/jˈɛ/' },
  z: { text: 'z', speech: '/sˈɛta/' },
});
