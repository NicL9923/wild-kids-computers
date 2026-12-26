import { defineStrings } from '../defineStrings.ts';

/**
 * Letter sounds, a to z: the sound a letter makes at the start of a simple word, not its name.
 *
 * Each speech is Kokoro phonemes between slashes and names the clip. The consonants are not read
 * from it as written: the model cannot say one on its own, so tools/voice/letterSounds.ts builds
 * each from a recipe. Sounds that can be held ("mmm", "sss") are lengthened to 700 ms and checked
 * for a vowel after them. Stop sounds keep a very short, light vowel ("buh"). Vowels are the short
 * sound, as in apple, egg, itch, octopus, up. C and k share the hard sound.
 */
export const strings = defineStrings('letter-sounds', {
  a: { text: 'a', speech: '/ˈæ/' },
  b: { text: 'b', speech: '/bə/' },
  c: { text: 'c', speech: '/kə/' },
  d: { text: 'd', speech: '/də/' },
  e: { text: 'e', speech: '/ˈɛ/' },
  f: { text: 'f', speech: '/fːː/' },
  g: { text: 'g', speech: '/ɡə/' },
  h: { text: 'h', speech: '/hə/' },
  i: { text: 'i', speech: '/ˈɪː/' },
  j: { text: 'j', speech: '/ʤə/' },
  k: { text: 'k', speech: '/kə/' },
  l: { text: 'l', speech: '/lːː/' },
  m: { text: 'm', speech: '/mːː/' },
  n: { text: 'n', speech: '/nːː/' },
  o: { text: 'o', speech: '/ˈɑ/' },
  p: { text: 'p', speech: '/pə/' },
  q: { text: 'q', speech: '/kwə/' },
  r: { text: 'r', speech: '/ɹːː/' },
  s: { text: 's', speech: '/sːː/' },
  t: { text: 't', speech: '/tə/' },
  u: { text: 'u', speech: '/ˈʌ/' },
  v: { text: 'v', speech: '/vːː/' },
  w: { text: 'w', speech: '/wə/' },
  x: { text: 'x', speech: '/ks/' },
  y: { text: 'y', speech: '/jə/' },
  z: { text: 'z', speech: '/zːː/' },
  // Digraphs and vowel sounds for blending and building words beyond short vowels.
  // ck reuses k, ea reuses ee, and final-e a and o reuse ai and oa.
  sh: { text: 'sh', speech: '/ʃːː/' },
  ch: { text: 'ch', speech: '/ʧə/' },
  th: { text: 'th', speech: '/θːː/' },
  ai: { text: 'ai', speech: '/ˈA/' },
  ee: { text: 'ee', speech: '/ˈiː/' },
  oa: { text: 'oa', speech: '/ˈO/' },
  oo: { text: 'oo', speech: '/ˈuː/' },
  longI: { text: 'i', speech: '/ˈI/' },
});
