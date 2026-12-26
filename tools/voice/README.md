# Voice generator

Makes the voice clips in `assets/voice/en/` and `assets/voice/es/` with Kokoro-82M v1.0 (Apache-2.0). It has its own `package.json` and lockfile, so the model runtime never enters the app's dependency tree.

## Set up a machine

```sh
npm ci --prefix tools/voice   # the speech model runtime, about 740 MB
python3 -m venv ~/.cache/wkc/venv-asr
~/.cache/wkc/venv-asr/bin/pip install --index-url https://download.pytorch.org/whl/cpu torch==2.15.0
~/.cache/wkc/venv-asr/bin/pip install -r tools/voice/asr-requirements.txt
```

Both halves need ffmpeg on PATH. The models download on first use to `~/.cache/wkc/` and later runs reuse them. Synthesis and recognition use at most 12 CPU threads.

With an NVIDIA card, the words are recognized many times faster. Install the CUDA library next to the environment, then set two variables for any voice command:

```sh
uv pip install --python ~/.cache/wkc/venv-asr/bin/python --target ~/.cache/wkc/cuda12 --no-deps nvidia-cublas-cu12==12.9.3.13
export WKC_VOICE_DEVICE=cuda LD_LIBRARY_PATH=~/.cache/wkc/cuda12/nvidia/cublas/lib
```

## Generate clips

```sh
npm run voice:generate   # makes only the clips that are missing
npm run check:voice      # every spoken string has a clip, and no clip is stale
```

`voice:generate` first runs a Vitest task that reads the string registry and writes the spoken list to `node_modules/.cache/wkc-voice/spoken.json`. The generator then reads that list with plain Node.

A clip reaches `assets/voice/en/` only after a recognizer hears all of its words. A clip that fails is made again with the next lead-in. One that still fails stays in `node_modules/.cache/wkc-voice/staging/`, is listed with what was heard, and the run exits with an error. The sound "a" is made first and alone, because the held consonants are checked next to it. Clips are made in groups of 24, so running the command again after an interruption or a failure makes only what is still missing.

- `npm run voice:generate -- --redo <clip names or string ids>` makes those clips again. Each old clip is replaced only if the new one passes.
- `npm run voice:generate -- --prune` also deletes clips that no string uses.
- `npm run voice:generate -- --shard 1/3` makes one of three equal parts. Set `WKC_VOICE_THREADS=4` and run the parts side by side on a busy machine.

### When a clip fails

Listen to the staged file, then pick one:

- The voice said it wrong: reword the string, or give it a `speech` override. A rule that applies to many strings belongs in `synthesisInput` (`kokoro.ts`) with a test.
- The voice said it right and the recognizer is wrong: add `{ "speech", "heard", "why" }` to [accepted.json](accepted.json). `speech` is the clip's speech and `heard` is the transcript in the failure message. A different mistake in the same clip still fails.

### How a clip is made

1. espeak-ng (through the `phonemizer` package) turns the text into phonemes, and `toKokoroPhonemes` maps them to the alphabet Kokoro was trained on. kokoro-js skips that mapping, and the model then says "boy" as "bye". `synthesisInput` also adds a period where there is none ("bed" came out "bad"), stresses an "I" that starts a sentence (it was dropped), pauses before a spoken "Z" ("press Z" sounded like "press C"), keeps a mid-sentence "pull" from sounding like "pole", and puts a comma after a phrase such as "find the" ("find that").
2. Kokoro says a lead-in and then the speech, at the voice and speed in `VOICE_PROFILE` (`src/core/strings/voice.ts`). Without one it adds a false consonant before a vowel ("egg" comes out "lag"). `leadInsFor` lists the lead-ins to try.
3. `cutAfterLead` keeps what follows the first pause of 30 ms or more that starts 400 to 1600 ms in. It fails when there is none or when that pause is under 100 ms, because a stop inside the first word then looks like the break, and cutting there drops the word.
4. Silence is trimmed to a 40 ms lead and 80 ms tail, the voiced part is evened out to -20 dBFS RMS under a -1.5 dBFS peak, and the edges fade over 8 ms.
5. ffmpeg encodes mono Opus in Ogg at 24 kbit/s, voice mode, with no metadata.

A speech wrapped in slashes, such as `/bə/`, is read as Kokoro phonemes.

### Spanish clips

Set `WKC_VOICE_LANG=es` for any voice command. Spanish needs `espeak-ng` with the `es-419` voice installed on the system.

Kokoro garbles the edges of a lone short Spanish word, whatever the lead-in: "hombre" came out as "sombre". So a speech of three words or fewer is said in the middle of a longer line and cut out where the model says it starts and ends (`spanishVoice.ts`). A short clip that is not heard right alone is heard again after a longer clip, because the recognizer guesses at a lone word. `spanishWords.ts` writes words as they sound in Latin America, so "vaca" and "baca" match.

### Letter sounds

`letterSounds.ts` holds one recipe for each consonant, keyed by string id. The speech model cannot say a consonant on its own.

- A held sound (f, l, m, n, r, s, v, z) is taken from a word-like utterance. `sustain.ts` lengthens a short steady stretch of it to 700 ms. Z mixes the hiss of s with a voiced hum. X is a k burst and then the hiss.
- The phoneme recognizer hears a held sound run straight into the vowel "a", because alone or before a silence it cannot name most consonants.
- A letter clip passes when the first sound heard is the letter's. Q must be heard as k then w, and x as k then s.
- A stop keeps only the first 90 to 120 ms of its vowel.
- `heldSound.ts` fails a held clip whose level or color changes the way a vowel after it would.

The recipe's times are read from one model and voice. After changing either, run the generator with `--redo` on the letter sounds and listen to them.

## Check every committed clip

```sh
npm run voice:round-trip                  # every clip
npm run voice:round-trip -- --only a,b    # these clip names or string ids
npm run voice:round-trip -- --no-cache    # hear again what already passed
```

The round trip joins clips into 27-second windows for Whisper large-v3-turbo, then hears alone each clip whose words did not all come through. A wav2vec2 phoneme recognizer checks the letter sounds. It writes [docs/voice-round-trip.md](../../docs/voice-round-trip.md) and exits with an error for a difference that is not in `accepted.json`, or for a missing clip. A clip that passed is not heard again until its bytes, its expected words, or the checking rules (`transcripts.ts`, `verify.ts`, `transcribe.py`) change. A clip at the edge of what the recognizer can do may pass among its neighbors and differ alone, so a fresh machine or new strings can bring one up. Judge it as above.

## Audit the cut

```sh
npm run voice:audit
```

Synthesizes every speech again, cuts and processes it as `voice:generate` would, and lists each committed clip whose length matches no lead-in. Run it after changing the lead-in cut or a letter recipe, and pass the listed names to `--redo`.

Changing synthesis or post-processing changes no clip name. Redo the affected clips, or bump `revision` in `VOICE_PROFILE` to regenerate everything.
