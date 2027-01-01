declare module 'virtual:wkc-voice-clips' {
  /** Relative URL of the folder that holds the English voice clips, ending in a slash. */
  export const clipDirectory: string;
  /** The first CLIP_PREFIX_LENGTH digits of each clip name, one after another. */
  export const clipPrefixes: string;
}

declare module 'virtual:wkc-voice-clips-es' {
  /** Relative URL of the folder that holds the Spanish voice clips, ending in a slash. */
  export const clipDirectory: string;
  /** The first CLIP_PREFIX_LENGTH digits of each clip name, one after another. */
  export const clipPrefixes: string;
}
