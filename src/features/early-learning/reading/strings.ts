import { defineStrings } from '../../../core/strings/defineStrings.ts';

/**
 * Spoken sounds for phonics graphemes beyond the base set in `letterSounds.ts`:
 * ng, ou/ow (diphthong), oi, ar, or, er, and long u.
 * wh reuses w, ay reuses ai, igh reuses longI, and long-o ow reuses oa.
 */
export const strings = defineStrings('reading-phonics', {
  ng: { text: 'ng sound', speech: '/ŋːː/' },
  ou: { text: 'ou sound', speech: '/ˈW/' },
  oi: { text: 'oi sound', speech: '/ɔˈi/' },
  ar: { text: 'ar sound', speech: '/ˈɑɹ/' },
  or: { text: 'or sound', speech: '/ˈɔɹ/' },
  er: { text: 'er sound', speech: '/ˈɜːɹ/' },
  longU: { text: 'long u sound', speech: '/juː/' },
});
