# Cue

Paste your notes, get cue cards, review them on schedule.

Cue is a small web app for the part of studying that actually sticks: recalling
things. You paste a lecture, a chapter summary or your own notes; Cue picks the
sentences worth remembering, blanks out the concept each sentence turns on, and
then schedules those cards with spaced repetition so you meet each one again
just before you would forget it.

## What it does

- **Reads your notes** and splits them into sentences, dropping fragments and
  bullet noise.
- **Finds the concepts.** Term frequency-inverse document frequency over the
  sentences of your document, plus adjacent-word phrase detection, so a concept
  like "ease factor" or "page fault" ranks as one idea rather than two words.
- **Builds cards.** Each card is one sentence with its top concept blanked out,
  the answer on the back, and three plausible distractors drawn from the same
  notes. Sentences that say the same thing twice are skipped, and no two cards
  share an answer.
- **Schedules reviews.** SM-2 spaced repetition with four grades (again, hard,
  good, easy), an ease factor per card, lapse handling and a seven-day forecast.
- **Shows you the trend.** Cards, due today, retention, mastered, study streak.

Everything stays in the browser (localStorage). No account, no server, no API
key, no network calls - it works offline on a phone, which is where a lot of
students actually study.

## Not a language model

Cue does not call a language model. The extraction and the cloze
generation are classic information retrieval and rule-based text processing, and
the scheduler is SM-2. That is a deliberate choice: it runs anywhere, it costs
nothing, it is deterministic, and every card can be traced back to the sentence
it came from. The trade-off is disclosed under Limitations.

## Run it

Open `index.html` in any modern browser. No build step, no dependencies.

## Tests

```
node tests.js
```

43 tests cover sentence splitting, tokenising and plural folding, phrase
extraction, answer selection and answer de-duplication, blanking, distractor
selection, deck assembly, duplicate skipping, the full SM-2 schedule (first
review, second review, later multiplication, lapses, ease bounds, no mutation of
the input card), the due queue, the forecast, and the statistics (retention,
streak, summary).

## Layout

```
index.html          the app: paste, deck, study view, stats
core/text.js        sentence splitting, tokenising, stopwords, plural folding
core/keyphrases.js  TF-IDF and phrase extraction
core/cards.js       sentence selection, answers, blanks, distractors, deck assembly
core/srs.js         SM-2 scheduling, due queue, forecast
core/stats.js       retention, streak, deck summary
tests.js            node test suite
```

The core modules are pure functions with no DOM access, shared unchanged by the
browser and the test suite.

## Limitations

- The extraction is statistical, not semantic. On notes that are mostly prose
  without repeated terminology it produces fewer, blunter cards than a language
  model would; on dense technical notes it does well because the terms repeat.
- Blanking is per sentence. It cannot yet merge two sentences into one question,
  and it does not understand negation.
- Distractors come from the same document, so a short document gives weaker
  choices.
- One device only: there is no sync, and clearing browser storage clears the
  deck.
- Spacing follows SM-2 with fixed steps; it does not adapt to time of day or to
  how long you actually took to answer.

## Disclosure

Built with AI development assistance. The code, tests and documentation here
were written by an AI assistant working under the submitting student's
direction. He set the goal and the scope, chose what the app should do, and owns
the submission. Nothing in this repository is presented as hand-written code.

## Demo

`demo/cue-demo.mp4` is a walkthrough of the app: 2:05, silent, 1280x720.

It is generated rather than recorded by hand. `demo/render_video.py` captures the
six screenshots in `demo/screenshots/` from the live app and assembles them into
the video with drawn title, problem and closing cards. Running the script again
against the deployed app reproduces the same video.

To be plain about what you are watching: it is a scripted capture of the real app
working on real input, not a screen recording of a person using it. Every screen
in it is the app itself, and the cards, the schedule and the forecast come from
the code in this repository rather than from a mock-up.
