# Reading, writing and language

Research date: 2026-12-31. Paths are relative to the repository root. `EL` means `src/features/early-learning/activities`. App behavior comes from reading the code. Results marked "measured" came from a throwaway script that imported the app's own code. No test suite was run.

## 1. Bottom line

- **The app has good parts but no path through them.** Sounds are blended all through the word, digraphs share one tile, and no activity teaches a child to guess a word from a picture. But words are drawn at random from mixed pools, and three letter activities start with different letters.
- **Phonics stops early.** It ends at five vowel teams and `a_e`, `i_e`, `o_e`. Missing: r-controlled vowels, `ng`, `wh`, `ph`, `ay`, `igh`, `ow`, `ou`, `oi`, soft c and g, and reading two-syllable words.
- **There is a hole between a 7-word sentence and a 3-sentence article.** Ages 6 to 8 get no connected text. No band gets a story to understand.
- **One reading activity can be solved without reading.** In `read-and-find-the-picture`, the right scene is always the one most like the others. Fix this first.
- **An advanced child is capped.** A 5-year-old who can read stays at `build-the-word` level 4 of 10. Prefixes such as `un-` and `re-` wait until age 9, though Common Core starts them in kindergarten.

## 2. Sources used

| Framework                                                                                                                                                                                                                                    | Edition and date                                                                               | Status                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [Common Core ELA](https://corestandards.org/wp-content/uploads/2023/09/ELA_Standards1.pdf), NGA and CCSSO                                                                                                                                    | 2010 standards, publisher's current PDF. Codes below use its own naming scheme, such as RI.4.3 | OPENED                                                                                            |
| [National curriculum, English](https://www.gov.uk/government/publications/national-curriculum-in-england-english-programmes-of-study/national-curriculum-in-england-english-programmes-of-study), DfE                                        | Updated 16 July 2014. In force now                                                             | OPENED                                                                                            |
| [Spelling appendix 1](https://assets.publishing.service.gov.uk/media/5a7ccc06ed915d63cc65ce61/English_Appendix_1_-_Spelling.pdf), DfE                                                                                                        | Belongs to the 2014 curriculum                                                                 | OPENED, first pages                                                                               |
| [Draft national curriculum consultation](https://www.gov.uk/government/consultations/education-for-all-a-national-curriculum-with-ambition-for-every-child), DfE, CP 1711                                                                    | 30 November 2026. Closes 7 February 2027, final due summer 2027, taught from September 2028    | OPENED: page and English summary. The draft programme itself is on a separate site I did not open |
| [Reading Framework](https://www.gov.uk/government/publications/the-reading-framework-teaching-the-foundations-of-literacy), DfE                                                                                                              | July 2023, corrected 22 September 2023. No later edition listed                                | OPENED                                                                                            |
| [Phonics programme validation criteria](https://www.gov.uk/government/publications/phonics-teaching-materials-core-criteria-and-self-assessment/validation-of-systematic-synthetic-phonics-programmes-supporting-documentation), DfE         | Updated 10 March 2023. Validation is closed                                                    | OPENED                                                                                            |
| [Writing Framework](https://assets.publishing.service.gov.uk/media/68bec95444fd43581bda1c86/The_writing_framework_092025.pdf), DfE                                                                                                           | July 2025, September 2025 file                                                                 | OPENED, parts                                                                                     |
| CKLA Skills scope and sequence, Core Knowledge: [K](https://rebuild.prod.amplify.com/wp-content/uploads/2022/10/CKLA-Skills-ScopeSequence-K.pdf), [grade 1](https://amplify.com/pdf/uploads/2021/03/CKLA_G1_Skills_Scope_and_Sequence-1.pdf) | Undated. File paths say 2022 and 2021. I found no newer edition                                | OPENED, parts                                                                                     |
| [Foundational Skills, K-3](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/wwc_foundationalreading_040717.pdf), IES What Works Clearinghouse (WWC)                                                                                            | 2016 guide                                                                                     | OPENED                                                                                            |
| [Reading Interventions, grades 4-9](https://ies.ed.gov/ncee/wwc/Docs/practiceguide/WWC-practice-guide-reading-intervention-full-text.pdf), WWC 2022007                                                                                       | March 2022                                                                                     | OPENED                                                                                            |
| [Elementary Writing](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/WWC_Elem_Writing_PG_Dec182018.pdf), WWC                                                                                                                                  | December 2018 file                                                                             | OPENED, parts                                                                                     |
| [GraphoGame Rime trial](https://educationendowmentfoundation.org.uk/projects-and-evaluation/projects/graphogame-rime), EEF and NFER                                                                                                          | 2018                                                                                           | SEARCH. Both sites refused the download                                                           |

**Licence limits.** CKLA is CC BY-NC-SA 4.0, stated in its [implementation guide](https://www.coreknowledge.org/wp-content/uploads/2026/08/CKLA_PreK-G5_Implementation_Guide.pdf) (OPENED). The repository bars NonCommercial and ShareAlike assets, so use CKLA for comparison only and copy no word lists or stories. The validation criteria are under the Open Government Licence. Common Core has a public licence that asks for attribution (SEARCH, 2014 copy; the live page did not load). **Never call the app a "validated" phonics programme.** Validation covers complete taught programmes only.

## 3. Coverage

### The app's real phonics order

| Step                              | What the child meets                                                  | Where                            |
| --------------------------------- | --------------------------------------------------------------------- | -------------------------------- |
| Letters by sound                  | m s a t p i n, then o d g c k e h r f l b u, then j v w y z, then q x | `EL/letter-sounds/level.ts:13`   |
| Letters by name                   | a b e k m o s t x z, then all                                         | `EL/find-the-letter/level.ts:13` |
| Three-letter words                | 14 words, all five vowels at once, including `x` and `egg`            | `build-the-word` 1-3             |
| Blends                            | frog, milk, nest and similar                                          | `build-the-word` 4               |
| `sh` `ch` `th` `ck`, doubled `ll` | Mixed with blends                                                     | `build-the-word` 5-8             |
| Final e                           | 9 words. No `u_e` or `e_e`                                            | `build-the-word` 9               |
| Vowel teams                       | `ee ea oa ai oo`, 11 words. Only the long `oo`                        | `build-the-word` 10              |

**Verdict: the large steps are in a sound order, and the small steps are missing.** CKLA kindergarten also goes from short-vowel words to clusters, then digraphs, then long vowels. But CKLA adds a few letters at a time, starting m, a, t, d, o, c, g, i, and builds words from them. England's criteria ask for the same: a defined first group of letters that makes many words. In the app, only `map` and `ant` in the `build-the-word` list use just its own first seven letters (measured).

### Skills

| Skill and standard                                 | Expected                                       | App today                                                                                             | Rating               |
| -------------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------- |
| Rhyme, RF.K.2a                                     | K                                              | `rhyming-pairs`: 2 to 4 pairs at 3-5, up to 6 pairs at 6-8                                            | Covered              |
| Syllables, RF.K.2b                                 | K                                              | None                                                                                                  | Missing              |
| First, middle, last sound, RF.K.2d                 | K                                              | `first-sound`: 2 to 6 letters. `missing-letter` 1-3 covers last and middle, from age 6                | Partial              |
| Blending, RF.1.2b                                  | Grade 1                                        | `hear-it-blend-it`: sun and milk, up to snail and spoon                                               | Covered              |
| Segmenting, RF.1.2d                                | Grade 1                                        | Only through spelling in `build-the-word`                                                             | Partial              |
| Changing one sound, RF.K.2e                        | K                                              | None                                                                                                  | Missing              |
| Letter names and cases, RF.K.1d                    | K                                              | `find-the-letter`, `big-and-little-letters`, `alphabet-order`                                         | Covered              |
| Letter sounds, RF.K.3a                             | K                                              | `letter-sounds`: 2 letters up to 5                                                                    | Covered              |
| Digraphs, RF.1.3a                                  | Grade 1                                        | `sh ch th ck`. No `wh ph ng`                                                                          | Partial              |
| Final e and vowel teams, RF.1.3c                   | Grade 1                                        | 20 words, spelling only                                                                               | Thin                 |
| More vowel teams, r-controlled vowels, RF.2.3b     | Grades 1-2. CKLA teaches `er ar or` in grade 1 | None                                                                                                  | Missing              |
| Two-syllable words, RF.1.3e and RF.2.3c            | Grades 1-2                                     | `rabbit` and `laptop` in `missing-letter`                                                             | Missing              |
| Common and irregular words, RF.K.3c and RF.1.3g    | K-2                                            | `sight-words`: 131 words, 3 to 6 choices                                                              | Partial              |
| Decodable text                                     | K-1                                            | `read-and-find-the-picture`: one pattern, "The big cat is on the bed."                                | Thin                 |
| Fluency, RF.1.4 to RF.5.4                          | Grades 1-5                                     | None. Read-aloud lights each sentence in `read-and-find-out`                                          | Missing              |
| Word parts, L.K.4b to L.3.4b                       | K-3                                            | `word-parts`: 38 words, 9-12 only                                                                     | Partial, placed late |
| Long words, RF.4.3a; Greek and Latin roots, L.4.4b | Grades 4-5                                     | None                                                                                                  | Missing              |
| Comprehension of articles                          | Grades 3-5                                     | `read-and-find-out`: 40 passages. Levels 1-4 have 24 to 36 words, levels 5-6 have 71 to 76 (measured) | Partial              |
| Story comprehension, spoken or read                | K-5                                            | None. Field Guide asks one question after a spoken demo of up to 24 words                             | Missing              |
| Vocabulary                                         | All                                            | Field Guide says and pictures about one new word a lesson, such as "apprentice". Words never return   | Thin                 |
| Spelling to dictation                              | England years 1-2                              | `build-the-word` with tiles. `type-the-word` shows the word, so it is copying                         | Partial              |
| Homophones, L.4.1g; England year 2                 | Ages 6-10                                      | `sentence-builder` 9-12: 30 sentences, 32 sound-alike groups                                          | Covered              |
| Building sentences, L.1.1j to L.3.1i               | Grades 1-3                                     | `sentence-builder` reorders 3 to 6 words, then 8 to 11                                                | Partial              |
| Composing                                          | K-5                                            | Make a book: up to 8 pages at 6-8, 12 at 9-12, 1,200 characters a page. No planning help              | Thin                 |
| Keyboarding, W.4.6                                 | Grade 4                                        | `typing-course`, 25 steps                                                                             | Covered              |

**Picture guessing: none found.** `read-and-find-the-picture` puts print first and pictures second. The spelling activities say the word, so the picture only confirms it. This matches the criteria's ban on guessing from pictures or context.

**No microphone rules out** checking reading aloud, spoken segmenting, expression and reading rate. **Fixed clips rule out** reading a child's own story back. The app can only check choices, order, taps and typing. RF.1.4b and the "produce" half of RF.K.2 need an adult.

**Spanish.** The reading activities have no Spanish version, so they run in English with an "En inglés" mark. That is right: English letter order, rhymes and `sh`/`th` work do not translate. Spanish reading would need its own syllable-based sequence.

## 4. Errors and risks

1. **The answer can be found by comparing pictures.** `EL/read-and-find-the-picture/level.ts:98-126`. Each wrong scene changes one thing about the right one, so the right scene is the most typical in the row. Measured: 100% of 2,000 rounds at each of 4 levels. With four choices, pick scenes as a 2 by 2 grid over any two features, such as animal and preposition, so each scene is equally typical. With three choices, vary one feature only, because three corners of a grid bring the tell back. Add a test like the existing `expectNoPositionTell`.
2. **Its sentences use untaught spellings.** `EL/read-and-find-the-picture/level.ts:10-23`. `under` appears at level 1, and `owl`, `goat` and `chair` at level 2. England's criteria say practice text should use only taught spellings plus a few learned exceptions.
3. **Sight words start out of order.** `EL/sight-words/level.ts:25`. Level 1 picks from all 39 words, so `where` can come before `in`. `words.ts:2-3` says the lists are grouped by pattern, but nothing uses the groups.
4. **90 of 131 sight words are explained by letter names.** `EL/sight-words/SightWordsActivity.tsx:30`. After a miss, `see` and `black` are spelled "ess, ee, ee", though the app has sound clips for them. Irregular words such as `of`, `were`, `once` and `could` have no tricky part marked in `words.ts:198-212`.
5. **Doubled letters are said twice in one place.** `EL/missing-letter/MissingLetterActivity.tsx:30` sounds every tile, so `bell` becomes b-e-l-l. `soundsOfWord` in `reading/phonics.ts:138` already fixes this elsewhere.
6. **"Holdable" words include clusters.** `EL/hear-it-blend-it/words.ts:12-13` puts `milk` and `nest` at level 1. WWC suggests words of two or three sounds first.
7. **Word parts is placed late.** `EL/word-parts/activity.ts:11` serves 9-12 only. `un-`, `re-`, `pre-`, `-ful` and `-less` are named in L.K.4b.

**Experts disagree about sight words.** England's criteria reject learning word lists as whole shapes and want the odd part pointed out. The WWC guide says to teach irregular words as whole words. The app's "tricky part" approach satisfies England and still gives the repeated practice WWC wants. Keep it and finish it.

## 5. Gaps worth filling, ranked

`build-the-word` already uses all 10 difficulty levels, the most an activity may have. New spelling patterns need a second activity or a re-cut of its levels.

| #   | Band      | What the child does                                                                                                               | Serves                    | Cost      | Extend                                                                                                             |
| --- | --------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | 6-8       | Reads sentences that cannot be solved by comparing pictures, using only taught spellings                                          | Decodable text            | S         | `read-and-find-the-picture`                                                                                        |
| 2   | 3-8       | Meets letters in one shared order. Each step adds 3 to 5 spellings and uses only words made from them                             | RF.K.3, RF.1.3, criteria  | M         | New table in `reading/phonics.ts`, read by `letter-sounds`, `build-the-word`, `missing-letter`, `hear-it-blend-it` |
| 3   | 6-8       | Sees a printed word and picks which of three speakers says it: ship, shop, chip. Tests real reading with no picture or microphone | RF.1.3b                   | M         | New mode beside `sight-words`                                                                                      |
| 4   | 6-8       | Reads a 4 to 6 page story in taught spellings, one sentence a page, then answers one question                                     | RF.1.4a                   | M         | `read-and-find-out` shell, new passages                                                                            |
| 5   | 6-8       | Adds `ng wh ay igh ow ou oi ar or er`, then two-syllable words built from syllable tiles                                          | RF.1.3e, RF.2.3b-c        | M         | `phonics.ts`, second spelling activity                                                                             |
| 6   | 6-8       | Sees sight words in order by pattern, sounded out where possible, with every odd part marked                                      | RF.1.3g                   | S         | `EL/sight-words/words.ts`                                                                                          |
| 7   | 6-8, 9-12 | 6-8: `un- re- -ful -less -s -ing -ed`. 9-12: split long words, then roots such as `tele`, `graph`, `port`                         | L.K.4b to L.5.4b, RF.4.3a | S, then M | `word-parts`                                                                                                       |
| 8   | 3-5       | Changes one sound: "cat" becomes "bat". Taps once per syllable                                                                    | RF.K.2b, RF.K.2e          | S to M    | `hear-it-blend-it`                                                                                                 |
| 9   | 6-12      | Hears a word or sentence with no text shown, then types it                                                                        | England years 1-2         | S         | `type-the-word`                                                                                                    |
| 10  | 3-8       | Hears an original one-minute story, then orders pictures and picks why something happened                                         | Reading: Literature K-2   | M         | Field Guide "Do it" order steps                                                                                    |
| 11  | 9-12      | Joins two short sentences with because, but or so                                                                                 | L.3.1h-i                  | S to M    | `sentence-builder`                                                                                                 |
| 12  | 6-12      | Hears an optional prompt per page: who, where, what went wrong, how it ended                                                      | Composing                 | S         | `src/features/paint-studio/book`                                                                                   |

Items 2 to 5 depend on each other. Build the shared table first and let a test reject any word that uses a spelling not yet taught.

## 6. How to teach it better

### Ages 3 to 5

- **Work on sounds and letters together, a few at a time.** WWC rates this strong evidence. Use the same small letter set in all the letter activities.
- **Start blending with two and three sounds.** Save clusters for later.
- **Keep every activity free of reading.** Stories stay spoken.
- **Lean on the grown-up line.** `together/strings.ts` can invite the spoken half the app cannot check, such as "say it slowly, then fast".

### Ages 6 to 8

- **Teach one spelling, then read it in words, then in a sentence, then in a story.** WWC rates decoding work strong. Daily connected text is moderate, because results were mixed.
- **Join sounds step by step.** On a miss, say "s, sa, sat" as well as separate sounds. WWC describes both.
- **Spell the words being read.** England treats spelling as the reverse of reading, and the tiles suit it.
- **Do not add timed reading.** The grades 4-9 guide warns that overused timing hurts motivation, which supports the no-clock rule.

### Ages 9 to 12

- **Split long words by parts.** The grades 4-9 guide rates this strong. Its routine finds prefixes, suffixes and vowels, then blends the parts.
- **Reread with a new purpose.** Fluency work is rated strong. Three or four readings, each with a different question, fits: find a fact, then the main idea, then a word's meaning.
- **Ask for the gist.** Comprehension routines are rated strong. Vary the question types; five of twelve long passages ask the same "main idea" question.
- **Add stories, letters and opinions.** All 40 passages are fact articles.
- **Typing is well timed.** England's Writing Framework suggests formal typing in upper key stage 2, ages 9 to 11. It also says typing should not displace handwriting.

**Keep expectations modest.** A phonics game trial with 398 struggling Year 2 readers found no reading gain over normal support (SEARCH). A later analysis of the heaviest users was positive, but that is weaker evidence. England's criteria say computer resources should support teaching, not replace it. Describe this area as practice.

## 7. Advanced path

**What blocks it now.** A parent can open activities from another band, and the child then gets that band's levels. But when an activity already serves the child's band, `ActivityRoute.tsx` keeps the child's own range. So opening `sight-words` for a 5-year-old works, while `build-the-word` stays at level 4. **Fix: a per-child, per-activity "let them go further" setting that lifts the upper limit.** Cost M, shared with the other domains.

Common Core supports this. It says good readers need much less practice, and to teach what children need rather than what they already know. It does not define advanced work.

| From                                      | Signs of readiness                                                       | Next steps                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 3-5 ceiling: 4-letter words with blends   | Spells without the faint guide and with a spare tile, on several visits  | `build-the-word` 5-10, `sight-words`, `read-and-find-the-picture`, short decodable stories                                                   |
| 6-8 ceiling: vowel teams and one sentence | Reads new words in the speaker activity. Answers without "Read it to me" | `word-parts`, `read-and-find-out` 1-4, long words, two-page books                                                                            |
| 9-12 ceiling: 76-word articles            | Clean rounds on both questions at levels 5-6                             | 150 to 250 word texts, two texts that disagree, author's purpose, Greek and Latin roots, joining and revising sentences, a full 12-page book |

- **A non-reader with advanced language** needs harder listening, not harder print: longer stories, "why" questions, richer words, spoken word-part play. Age and reading level should not limit this.
- **A small-handed early reader** needs grade 1 and 2 content at the 72 px target size, by click, with no typing. Keep content level separate from target size and input. I did not check how opened activities size their targets.
- **Never tell the child they are ahead.** Offer the next step quietly.

## 8. Out of scope, and what I could not verify

**Leave out:** a full phonics programme, letter formation, reading rate, reading levels or scores, speech checking, essay feedback, grammar terms taught alone, book-length texts, and Spanish reading. England's draft also moves away from grammar taught in isolation.

**Not verified:**

- The draft English programme of study. Recheck it after summer 2027.
- The GraphoGame report itself, and the current Common Core licence page.
- CKLA beyond the parts of K and grade 1 I read, and its edition date.
- How clips sound. I read their definitions and did not listen.
- Whether children notice the picture-comparison shortcut.
- Reading difficulty of the passages. A rough grade formula put levels 1-4 near grade 3 and levels 5-6 near grade 5. Such formulas are unreliable on 25-word texts.
