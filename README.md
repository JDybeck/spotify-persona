# Spotify Persona

Drop in your Spotify data export and get a gig-poster breakdown of what your listening history says about you, in seven tabs:

- **You:** your archetype, character stats, song vibes and a few embarrassing receipts.
- **Wrapped:** a Spotify Wrapped style reveal for any year, one story slide at a time: total minutes, top genres, a card for your top artist (first play, songs played, days you listened, top song), top artists, top song, top songs, top albums and a summary card, plus your top 20 songs. With album covers on, each slide opens with a pile of fitting covers: your top artist's own albums, the biggest song in each genre and so on (the export has no artist photos). Like Spotify it ranks by plays (streams of 30 seconds or more) from 1 January to 15 November, and you can switch to ranking by minutes or counting the whole year.
- **Music:** your festival lineup, genre mix, setlist, a record shelf of albums worth buying on vinyl or CD, skips, search, comebacks and the colors of your album covers.
- **Time:** eras, the rise and fall of your top artists, Explore, on this day, listening clocks and summer vs winter (plus Christmas creep).
- **Habits:** your longest session and daily streak, who picks the music (you or the algorithm) and your device history.
- **Life:** life stages, your own chapters, birthday songs and the first song of every year.
- **Ink:** tattoo ideas from your listening. Your overall theme, a tattoo style that fits it, the one artist and song that matter most, and 15 concepts on a flash sheet, each tied to a real number: your peak listening hour as a stopped clock, your years as equalizer bars, tally marks for your biggest repeat day, your longest streak in roman numerals and more. For something more personal, **Ask your favourite AI** builds an editable prompt from your listening (top artists and songs, the songs that stayed longest, eras, habits, comebacks) plus your style, placement, size and colour preferences, ready to copy into any AI assistant. Nothing is sent anywhere; it only goes to your clipboard.

A **year slider** at the top filters the whole page to any span of years, and you can **hide artists** (baby music on your account, say) from every stat.

**Copy as playlist** buttons sit on every list worth listening to: your top 50, each vibe, eras, life stages, chapters, seasons, Christmas, comebacks, New Year's songs, birthdays and any Explore range. They copy Spotify song links; in the Spotify desktop app, make a new playlist, click inside it and paste. No login needed, since the links come from the track IDs in your own export.

The **Explore** view digs into any period: the last 4 weeks, 6 or 12 months, any specific year or all time, optionally filtered to one genre. It shows streams, minutes, distinct tracks, artists and albums, top artists and songs, the genre mix and listening clocks by hour of day.

**Search** finds any artist, song or album you have played and shows its plays, hours, all-time rank, first and latest play, biggest day, plays per year and top songs or albums.

Add your birth month and year to see the soundtrack of each life stage (teenage years, early twenties and so on). Add your own chapters, like where you grew up, where you studied or the years you lived abroad, to see what you listened to then and which countries you streamed from. These details are only saved in your browser.

**Everything runs in your browser.** The zip is read locally by a Web Worker, nothing is uploaded, and there is no backend.

## Use it

Live at **[jdybeck.github.io/spotify-persona](https://jdybeck.github.io/spotify-persona/)**.

1. Go to [spotify.com/account/privacy](https://www.spotify.com/account/privacy/) and scroll down to the data boxes.
2. Tick only **Extended streaming history** (top right, "Utökad streaminghistorik" in Swedish). It covers every year since you joined, including skips and shuffle. Technical log information is not needed.
3. Press **Request data** and confirm the email. Spotify says up to 30 days, but it is often faster.
4. Open the site and drop the zip from the download email in. No need to unzip it.

The basic **Account data** export also works if that is what you have, but it only covers the last year and has no skip or shuffle data, so those sections are hidden.

## Privacy

- **Nothing is uploaded.** There is no backend. The zip is read in your browser and the results only exist in that tab. Your history itself never leaves the page.
- **Only listening history is read.** The worker opens files named `Streaming_History_Audio_*.json` or `StreamingHistory*.json` and nothing else. Every other file in the export is never decompressed or parsed.
- **Payment data is never read or stored.** This is a hard rule: payment, subscription and identity files are excluded, and a test fails if the file filter ever matches them.
- **Album covers are on by default, and easy to turn off.** The export has no images, so the page asks Spotify's public oEmbed endpoint for cover art, using track IDs from your export: your biggest albums while the zip loads, your top 40 albums for the cover wall, each year's top albums for the palette, and thumbnails next to songs as they scroll into view. This is the only request that ever leaves the page and it only goes to Spotify. Untick "Show album covers" before dropping the zip (or press "Hide album covers" later) and no request is made; the choice is remembered. The cover URLs are cached in your browser.
- **What is stored.** Only what you choose to type in yourself (a first name for the greeting, birth date and life chapters), kept in your own browser's local storage. Personal details are never read from the export. Clearing site data removes it.

## Run locally

The page loads its scripts as separate files and uses a Web Worker, so it needs to be served over HTTP rather than opened as a file:

```bash
npx serve .
```

Any static file server works, for example `python -m http.server`.

## How it works

| File | Job |
| --- | --- |
| `src/analyze.js` | Normalizes both export formats and aggregates stats in one pass, file by file |
| `src/genres.js` | Genre definitions and the artist-to-genre dictionary |
| `src/store.js` | Compact in-memory copy of every stream, so a year range or hidden artist re-aggregates without re-reading the zip |
| `src/habits.js` | Sessions, streaks, New Year's songs, who picks the music, devices, comebacks, seasons and Christmas |
| `src/shelf.js` | The record shelf: albums where you love most of the songs (not one hit), ranked for buying |
| `src/playlist.js` | Spotify links for any list of songs, and the top songs of any slice of years, months, genre or name |
| `src/covers.js` | Album covers for your top albums via Spotify's oEmbed endpoint, also while the zip is still loading |
| `src/locale.js` | Guesses the visitor's country from browser settings and shows Spotify's own data-box labels in its language(s) |
| `src/search.js` | Accent-insensitive search over artists, songs and albums, plus their detail views |
| `src/moments.js` | On this day, birthday songs, discoveries and yearly artist ranks |
| `src/explore.js` | Queries the per-hour timeline for any date range and genre |
| `src/wrapped.js` | The Wrapped recap of one year, ranked by plays or minutes, up to mid November or the whole year |
| `src/vibes.js` | Song vibes (comfort, after dark, on repeat, phase, skip bait) from listening patterns, and energy from genre |
| `src/persona.js` | Archetype, traits, genre mix, eras and receipts derived from the stats |
| `src/unzip.js` | Small zip reader that inflates with the browser's native `DecompressionStream` |
| `src/worker.js` | Unzips (natively, or with [JSZip](https://stuk.github.io/jszip/) as a fallback) and runs the analysis off the main thread |
| `src/render.js` | Draws the results page |
| `src/app.js` | Upload handling and progress |

The logic files have no DOM access and are covered by tests:

```bash
npm test
```

### Notes on the numbers

- **Hours** are total time played, skipped streams included. A **play** is a stream of 30 seconds or more. In Explore, streams and distinct counts only include plays, matching how Spotify counts them.
- A **skip** is a stream Spotify flagged as skipped, or one ended with the next button. Older extended records lack the flag, so the button counts too.
- Artists need at least 100 starts to appear in the "always skip" list.
- Times use your browser's time zone.

### Genres

Spotify's export contains no genre data, so genres come from a hand-curated dictionary in `src/genres.js`. The page shows how much of your listening it could tag, and artists outside the dictionary are left out of the genre mix. Adding artists there is the easiest way to contribute.

### Song vibes

Spotify's export has no audio analysis, and its audio-features API is closed to new apps, so vibes come from how you actually listen instead: songs you mostly play at night, songs that keep coming back across many years, songs you looped all day, one-year phases and songs you keep skipping. The energy mix (heavy, upbeat, calm and so on) comes from each artist's genre. Nothing is sent to any outside service.

### The record shelf

An album makes the shelf when at least five of its songs have 10+ plays each and no single song makes up half its plays, so albums you only know for one hit stay off. Deluxe, remastered and other editions count as the same record. Albums are ranked by how many songs you love and how long you've played them. Skips are ignored on purpose: skipping a song now and then says nothing about whether you love the record, and streams under 30 seconds never count as plays anyway. Each album has a Discogs search link. It's a plain link, so nothing is sent unless you click it.

### The archetype

Your title combines your dominant genre with the habit that stands out most against a typical listener (loyalty, exploring, night listening, skipping, shuffling or repeating one song all day). If less than a quarter of your listening is tagged, you get "Eclectic" instead of a genre.

## License

MIT

## Releasing

Every script and the stylesheet in `index.html` carry the same `?v=` version, and the worker inherits it. Bump it whenever you change a file under `src/` or `css/`, so browsers never pair a new page with cached old scripts. A test checks that all the versions match.
