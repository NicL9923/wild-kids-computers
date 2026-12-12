# My body

How the My body activities were chosen, and where the ideas come from. The pictures and the sentences in the app are original. Nothing here is copied from the pages below.

## Who it is for

The app's youngest band is 3 to 5. The choice games in that band use two or three large pictures, a spoken instruction, and a click, so a younger child can play along with a parent. Older bands get the same games with more pictures in the row. Build a body starts with the head and the tummy, then adds the hands and the feet. The [CDC's milestone for age 2](https://www.cdc.gov/act-early/milestones/2-years.html) says most children point to at least two body parts when asked. Naming parts, then matching a sense or a job to a picture, is the step after that.

## What a young child learns, and in what order

Preschool body units, including public lesson outlines such as a five-day "my body and five senses" plan, follow the same order:

1. Name outside parts the child can point to: head, hair, eyes, ears, nose, mouth, arms, hands, tummy, legs, and feet.
2. Match each sense to a part: eyes see, ears hear, nose smells, tongue tastes, and skin (often taught through the hands) feels.
3. Say one job for a few parts inside the body, in plain words.
4. Connect everyday care — washing hands, brushing teeth, drinking water, sleeping, moving, and eating — to a situation, not to a score.

[Nemours KidsHealth, How the Body Works](https://kidshealth.org/en/kids/htbw/) is the model for those jobs, written there for older children: the heart moves blood, the lungs breathe, the brain is where thinking happens, the stomach helps break food down, bones hold the body up, and muscles help it move. The sentences in the app are shorter versions of those jobs for a child who is not reading.

The [Head Start Early Learning Outcomes Framework](https://eclkc.ohs.acf.hhs.gov/school-readiness/article/head-start-early-learning-outcomes-framework) puts this under Perceptual, Motor, and Physical Development: knowing one's body, and health and self-care. The activities stay inside that scope.

## What the app leaves out

- Reproductive anatomy, and any private parts.
- Blood, cuts, bones out of place, surgery, needles, and illness. The heart is a heart shape. The lungs are two soft shapes. The brain is a simple rounded form. The stomach is a pouch. Bones are a single bone shape. Muscles are a bending arm. None of these is a drawing of the inside of a real body.
- Pressure to keep playing, and any line that scolds. A wrong tap hears the name of what was tapped and "Try another one."

Taste is matched to the mouth, and touch to the hands. The fuller account is that the tongue tastes and the skin feels. Those are the parts a 2 to 5 year old can find in a picture, which is the choice the youngest band needs.

## The five activities

| Activity         | Learning goal                                                                                                                                                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Find the part    | Hear a part's name and tap its picture.                                                                                                                                                 |
| Five senses      | Hear the sense ("which part helps you see?") and tap the part. The question does not say the part. A sun, a drum, a flower, an apple, or a blanket sits above the row as a second clue. |
| Inside your body | Hear the job and tap the part. Ages 3 to 5 stay with heart, lungs, and stomach until the level rises.                                                                                   |
| Help your body   | Hear a situation ("you are thirsty") and tap the habit.                                                                                                                                 |
| Build a body     | Put the head, tummy, hands, and feet on their places. A hand fits either hand place, so left and right are not the lesson. Drag, or click to pick up and click to place.                |

Each activity has one goal. The area is **My body** on the meadow, then the activity tile.

## Credits

- Pictures: original SVG drawn for this repository, MIT, Wild Flowers Tech. The home place is `assets/art/home/my-body.svg`. Each activity tile is `assets/art/activities/<id>/icon.svg`. The pictures inside a round are drawn in `src/features/my-body/pictures.tsx`. People pictures use one of four complexions, the same for every picture in a round, so skin color is never the clue.
- Voice: the same Kokoro-82M clips as the rest of the app. A new sentence gets a clip when `npm run voice:generate` runs.
- No art, text, or audio from any other body game or textbook is included.
