# Design

How the site looks and behaves, and why. Read this before changing a page. PRODUCT.md says who it's for.

## In one line

Near black on near white, one electric blue, Inter, and charts made of small squares where every square is a real record.

## Colours

All of them are in `tokens.css`. No other file picks a colour of its own, apart from the dragon's screen, the DS screens, the ghost house, the terminal, the games and the resume scene.

| Token | For |
|---|---|
| `--color-paper`, `-2`, `-3` | The page, a field or a code sample, a pressed row |
| `--color-ink`, `-2`, `-3` | Headings, reading text, small print. The third is the faintest text allowed |
| `--color-rule`, `--color-line` | Hairlines, then borders and drawn lines |
| `--color-accent` | The one blue. What a chart is about, the chosen step, a button filling up |
| `--color-danger` | Form errors and nothing else |

- Light is the default. Dark is `data-theme="dark"` on `<html>` and is only turned on by the visitor.
- Blue is never decoration. If two things on a screen are blue, they mean the same thing.
- Never make text fainter with opacity.
- A canvas reads its colours from the tokens each time the theme changes.
- The logos in Experience keep their owners' colours and shapes. IRCC's is the flag from the department's own signature. The name stands beside it as text, because the whole signature is too wide to read in a small square.

## Type

Inter for everything. JetBrains Mono for code, commands and output only. No serif, ever.

| | Size |
|---|---|
| Name on the home page | `clamp(50px, 6.4vw, 92px)` |
| Project title | `clamp(38px, 3.7vw, 62px)` |
| Section | `clamp(30px, 2.9vw, 46px)` |
| What the project is, under its title | `clamp(19px, 1.5vw, 23px)` |
| Reading text | 17px on a line height of 1.6, at most 68 characters wide |
| Captions and small print | 14 to 15.5px |

Headings are heavy (650 to 700) and tight. Sentence case everywhere. No small capitals above a heading, no numbers in front of one.

## Layout

- The page margin is `--gutter`. Rows are 5 parts words and 7 parts picture, with the words on the left every time.
- Things are separated by space and hairlines. Boxes with shadows are not used.
- Corners are 6px on boxes and buttons, 5px on small ones, 3px on a focus ring. Squares in charts have none.
- One column below 900px. Facts stack under their label below 620px.
- Layers are `--z-chart` 1, `--z-text` 2, `--z-menu` 20 and `--z-bar` 21. The terminal, search, reports and large pictures are native `<dialog>`s, so they need no number.

### Home, from the top

1. Name, what I study, what I'm looking for, projects and resume. The records of the three biggest projects stand under it in three labelled charts.
2. Projects. Four rows with the problem, what I did, the result, what it's made with, and the buttons. Then the four smaller ones side by side, all running.
3. Experience, with a year of commits as a chart.
4. Skills, each beside the places it was used.
5. Ask my data a question, a small database that runs in the browser.
6. Contact.

### A project page, from the top

1. **In short.** Name, one sentence, buttons, and the facts. Something to try or look at is beside it. Anybody can follow this part in 30 seconds.
2. **Step by step**, only when there's data worth showing. One chart, a numbered list, and the same squares move for each step.
3. **The full story.** A line that says what's in it and how long it takes, then the write-up with its contents beside it.
4. The next project.

## Charts

- One square is one record, and the page says so.
- One blue, the rest grey. Blue is the thing the sentence beside it talks about.
- Every chart has a title or a sentence, its ends or axes named, and a caption. A chart that needs explaining out loud isn't finished.
- What's black in the light is white in the dark, so a caption says bold, grey or blue, never black or white.
- Made up points say so on the figure. A prediction never looks like something confirmed.
- Two charts instead of two scales on one.
- Pointing at a mark says what it is. Whatever the mouse can do, a real button, slider or box can do too.
- The words around a chart still make sense without it. `.charts-only` and `.plain-only` swap a sentence when it can't be drawn.
- A name in a chart gets the room its own words need, because French words are longer and phones are narrow. The line charts and the loan network measure their names and place them. A long name goes on two lines, and never on top of a line or another name.

## Working models

Small versions of what a project does, in `static/js/models/`. They follow the project's own rules and numbers, and the caption says what's different from the real thing. Only the ones on screen run.

## Buttons

- `.btn` is black, for the one thing a visitor most likely wants. `.btn--plain` is outlined, for the rest. `.quiet` is an underlined link.
- They fill with blue squares from where the pointer is, and give a little when pressed. Nothing lifts, glows or grows.
- A button stays where it is. One that leans towards the pointer is harder to press.
- A label says where it goes. Live site, GitHub, Report, Project page.

## Motion

| What | Why |
|---|---|
| Squares moving from one chart to the next | So you can see it's the same records |
| Buttons filling with squares | An answer to the pointer |
| One mark sliding to the new choice, in the contents list, the steps, the tabs and the loan questions | So you can see where it went |
| The Projects menu, search, the terminal and the notes on dotted words opening out of what was pressed | So you know where it came from, and where it goes back to |
| Squares in place of the table in Ask my data a question | It holds the room until the database is ready |
| The Send button falling into squares that fill a row, then a check mark | It says that it's sending, and then that it's sent |
| The loan cutoff line catching up with your hand, with its tag leaning back | It feels like a thing you're holding |
| The dragon's heart and the button you hold to unplug it | They're toys, and they say how the dragon is doing |
| Contour lines with squares rolling downhill, behind the opening and the contact form | It's how a model learns, and it keeps an empty corner alive |
| Commits landing on their weeks, squares gathering into an email address | Once, when they come into view |
| The resume scene | Once a visit, and there's a plain PDF link beside it |

Small answers take 120 to 160ms, `ease-out`. What opens takes 300ms at most, and closes faster than that. Nothing bounces, apart from the sun and moon button, the tag on the loan line and the dragon's heart. Reading text never waits for an animation.

What's done from the keyboard happens at once, since somebody who uses it does the same thing many times. `Site.moves()` says whether to animate. With less motion asked for, everything is still and still works.

## Words

- Plain and exact. A stranger should understand the first screen of every page.
- Say what a thing is. No slogans, no big words, no "passionate about".
- First person, past tense for what's finished.
- Commas and periods. No long dashes.
- A technical word gets a dotted underline and a note that explains it, the first time it comes up on a page and again in a later section that leans on it. Technical means from programming, math, statistics or networks. Everyday words, common computer words and local ones get no note, and too many notes hide the ones that help. That goes for the short part, the project rows on the home page and every tool under Made with. The list of skills has none, because people only scan it. A note is one or two short sentences for somebody who has never written code, and a word has the same note everywhere.
- When a word only confuses people because it also means something else, it's the word that changes. The page says routing program and not router.
- Every number has to match the data. `scripts/check.py` looks.

## Two languages

- English is written first. `scripts/french.py` makes the French pages out of it and out of the pairs in `scripts/french/`.
- The French says the same thing in the way somebody from Ottawa or Montréal would, and isn't a word for word copy. It uses short sentences, « vous » for the reader, Canadian words like courriel, and nothing that gives Zaid a gender.
- Numbers, times and money are written the French way, as in 13 473, 0,83, 14 h 43 and 14 $.
- Course names, street names, code, commit messages and what's inside a screenshot stay as they are.
- The link in the bar goes to the same page in the other language, never back to the home page.

## Search

Projects and skills come before courses, because there are 3,218 courses and eight projects. A course code still goes to the top. Each project has topics in `projects.js`, so that somebody who types data science finds the ones that are.

## The terminal

The one place that's dark in both themes. It opens on `fastfetch`, answers real commands about the site and can train a small neural network on the loans. Snake, `htop`, the Pokémon battle and Nullion live in there. They're extras, so nothing a recruiter needs is behind them.

## The two games

Snake and the battle are places and not pages, so each has its own look. What they share with the site is the plain wording, light and dark, and one blue for what matters.

- Snake is a garden by the canal. A python catches mice to spell my name, and the seasons change on the way.
- The battle is the last one of Pokémon Black and White, in the throne room after a dragon came through the wall. In light it's day and you have Reshiram. In dark it's night and you have Zekrom.
- The throne room is a real 3D model covered in pixel art. Its light is worked out once by `scripts/hall-light.cjs` and stored as a picture. A computer without a graphics chip gets a still picture of the hall and the same fight.
- Somebody who never played either one should do well. Every move says how good it is before it's picked, and the text says what just happened and why.
- Nothing may flash more than three times a second. An attack lights up the hall once, lightning keeps its shape, and the camera shakes slowly and stops soon.
- Both work with keys, a mouse and a finger, in English and in French. For people who asked for less motion, nothing moves by itself.
- The letters are Jersey 10, only in sizes where its pixels stay sharp.

## Speed

- No framework, no build. A page loads what it shows, and the rest (search, terminal, games, resume, reports, SQLite) waits until somebody asks for it.
- 60 frames a second on an ordinary laptop. A canvas that can't be seen doesn't draw.
