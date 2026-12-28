# zaidahmad.dev

My portfolio. It's plain HTML, CSS and JavaScript with no build step, so what's in this folder is what's online at [zaidahmad.dev](https://zaidahmad.dev).

The charts are drawn from my projects' real records, 17,691 of them, with one small square for each. Every page is in English and in French.

## Run it

Any static file server works.

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Where things are

| Path | What's in it |
|---|---|
| `index.html` | The home page |
| `projects/` | One page for each project |
| `fr/` | The same pages in French. `scripts/french.py` makes them, so nobody edits them by hand |
| `tokens.css` | Every colour and font, light and dark |
| `static/css/` | `site.css` for all pages, `home.css`, `project.css`, and one file for each part that opens on top |
| `static/js/projects.js` | The one list of projects, jobs and skills that the menu, search, terminal and `htop` read |
| `static/js/viz/` | The charts made of squares |
| `static/js/models/` | The small working models, such as the ghost house and the dragon |
| `static/js/home/` | What only the home page needs |
| `static/data/` | The records, packed small |
| `scripts/` | What makes the data, the French pages, the share cards and the pixel art. It never goes online |

## The French pages

The English pages have the markup, and `scripts/french/` has the words, as pairs of an English sentence and its French. After changing any words, run this.

```
python3 scripts/french.py
```

It writes `fr/` again and lists the sentences that have no French yet.

## Before publishing

```
python3 scripts/check.py
node scripts/look.cjs projects/nintendo-ds.html fr/projects/nintendo-ds.html
```

The first one works out every number in the copy again from the data, makes sure nothing links to something that isn't there, and says which sentences have no French. The second one takes pictures of a page on a laptop and a phone, in light and dark, and says what went wrong while it loaded.

A push to `main` publishes the site on Cloudflare. [`design.md`](design.md) says how it should look.

## Thanks to

Streets from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors. Loans from the [German Credit data](https://archive.ics.uci.edu/dataset/144/statlog+german+credit+data) by Hans Hofmann, UCI, CC BY 4.0. Courses from Carleton's undergraduate calendar. SQL runs on [SQLite](https://sqlite.org) through [sql.js](https://github.com/sql-js/sql.js). The games are lettered in [Jersey 10](https://github.com/scfried/soft-type-jersey) by Sarah Cadigan-Fried, under the Open Font License.

The two dragons in the battle, their cries and their numbers come from [PokéAPI](https://pokeapi.co). Pokémon, N and the music belong to Nintendo, Creatures and GAME FREAK. The battle is a fan's work and has nothing to do with them.
