# Spotify Persona

Drop in your Spotify data export and get a gig-poster breakdown of what your listening history says about you, in eight tabs:

- **You:** your archetype, character stats, song vibes and a few embarrassing receipts.
- **Wrapped:** a Spotify Wrapped style reveal for any year, one story slide at a time: total minutes, top genres, a card for your top artist (first play, songs played, days you listened, top song), top artists, top song, top songs, top albums and a summary card, plus your top 20 songs. With album covers on, each slide opens with a pile of fitting covers: your top artist's own albums, the biggest song in each genre and so on (the export has no artist photos). Like Spotify it ranks by plays (streams of 30 seconds or more) from 1 January to 15 November, and you can switch to ranking by minutes or counting the whole year.
- **Music:** your festival lineup, genre mix, setlist, a record shelf of albums worth buying on vinyl or CD, skips, search, comebacks and the colors of your album covers.
- **Genres:** every genre you play, from metalcore to lofi. Pick one or more and get a playlist of your 50, 75 or 100 most played songs in them. **Group close ones** merges related genres (metalcore with post-hardcore, trance with house) into one. Link straight to it with `#genres`.
- **Time:** eras, the rise and fall of your top artists, Explore, on this day, listening clocks and summer vs winter (plus Christmas creep).
- **Habits:** your longest session and daily streak, who picks the music (you or the algorithm) and your device history.
- **Life:** life stages, your own chapters, birthday songs and the first song of every year.
- **Ink:** tattoo ideas from your listening. Your overall theme, a tattoo style that fits it, the one artist and song that matter most, and 15 concepts on a flash sheet, each tied to a real number: your peak listening hour as a stopped clock, your years as equalizer bars, tally marks for your biggest repeat day, your longest streak in roman numerals and more. For something more personal, **Ask your favourite AI** builds an editable prompt from your listening (top artists and songs, the songs that stayed longest, eras, habits, comebacks) plus your style, placement, size and colour preferences, ready to copy into any AI assistant. Nothing is sent anywhere; it only goes to your clipboard.

A **year slider** at the top filters the whole page to any span of years, and you can **hide artists** (baby music on your account, say) from every stat.

**Copy as playlist** buttons sit on every list worth listening to: your top 50, each vibe, eras, life stages, chapters, seasons, Christmas, comebacks, New Year's songs, birthdays and any Explore range. They copy Spotify song links; in the Spotify desktop app, make a new playlist, click inside it and paste. No login needed, since the links come from the track IDs in your own export.

**Log in with Spotify** (optional, and only on sites where the owner has set it up, see below) adds two things: artist photos on the Wrapped top artist card, top artists, summary card and the lineup poster (instead of album covers), and a **Save as playlist** button next to every Copy as playlist button that creates a private playlist in your Spotify. Everything else works the same without it.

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
- **Album covers are on by default, and easy to turn off.** The export has no images, so the page asks Spotify's public oEmbed endpoint for cover art, using track IDs from your export: your biggest albums while the zip loads, your top 40 albums for the cover wall, each year's top albums for the palette, and thumbnails next to songs as they scroll into view. Unless you log in with Spotify (next point), this is the only request that ever leaves the page, and it only goes to Spotify. Untick "Show album covers" before dropping the zip (or press "Hide album covers" later) and no request is made; the choice is remembered. The cover URLs are cached in your browser.
- **Logging in with Spotify is optional, and off until you press the button.** Without it, nothing below happens. When you log in:
  - A login window opens on Spotify's own site (accounts.spotify.com), where you approve one permission: `playlist-modify-private` (create and edit your private playlists). The page never sees your password. Spotify sends back a one-time code, which the page swaps for an access token at accounts.spotify.com. There is no client secret and no backend; the login uses PKCE.
  - The token is kept in this tab's session storage only: it is gone when you close the tab, and **Log out** removes it at once. It runs out after an hour. The longer-lived refresh token Spotify also sends is thrown away.
  - **Artist photos:** while logged in, the page sends Spotify (api.spotify.com) the track IDs of the songs behind the artists it is about to show (the top song of each artist on the Wrapped slides and the 5 headliners on the poster, so a few dozen at most) to learn those artists' IDs, then the artist IDs to get their photos. Photos load from Spotify's image server (i.scdn.co). This happens while you are logged in even if album covers are turned off; log out to stop it. Nothing else from your export is sent: no play counts, dates, times or other songs.
  - **Save as playlist:** only when you press it, the page sends Spotify the playlist name, a one-line description and the track IDs of the songs in that list, and Spotify creates a private playlist in your account.
  - Spotify knows who you are from the token, so these requests are tied to your Spotify account, like anything you do in the Spotify app.
- **What is stored.** Only what you choose to type in yourself (a first name for the greeting, birth date and life chapters), kept in your own browser's local storage. Personal details are never read from the export. Clearing site data removes it.

## Setting up Log in with Spotify

Login is hidden until the site has a Spotify client ID. To turn it on for your own copy:

1. Create an app in the [Spotify developer dashboard](https://developer.spotify.com/dashboard) and tick **Web API**.
2. Add your site's address as a **redirect URI**, exactly as it is served, for example `https://jdybeck.github.io/spotify-persona/`. For a local server add a loopback address too, such as `http://127.0.0.1:3000/` (Spotify does not accept `localhost`).
3. Put the app's **Client ID** in `src/config.js` (`spotifyClientId`). The client ID is not a secret, and there is no client secret to add. If the page is served from an address that differs from the registered one, set `spotifyRedirectUri` too.

**Development mode limit:** a new Spotify app is in development mode. It only works for up to 25 Spotify users that the app's owner adds by hand under **User Management** in the dashboard; anyone else gets an error when logging in. Spotify has changed these limits several times (and now also asks for a Premium account for the app's owner), so check the dashboard for the current numbers. Opening it to everyone needs Spotify to approve the app for extended quota. Everything except login keeps working for every visitor either way.

Spotify may not give development mode apps the batch endpoints (`GET /v1/tracks?ids=`, `GET /v1/artists?ids=`). The page tries them first and falls back to one request per track and artist when Spotify refuses. That works because it only looks up the handful of artists it shows.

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
| `src/genres.js` | Genre definitions, the finer styles inside each one, and the artist-to-style dictionary |
| `src/genremix.js` | The Genres tab: plays per style or grouped genre, and the top songs of any selection |
| `src/store.js` | Compact in-memory copy of every stream, so a year range or hidden artist re-aggregates without re-reading the zip |
| `src/habits.js` | Sessions, streaks, New Year's songs, who picks the music, devices, comebacks, seasons and Christmas |
| `src/shelf.js` | The record shelf: albums where you love most of the songs (not one hit), ranked for buying |
| `src/playlist.js` | Spotify links (and track URIs for saving) for any list of songs, and the top songs of any slice of years, months, genre, style or name |
| `src/spotify.js` | The optional Spotify login (PKCE) and the Web API calls it makes: artist photos from track IDs and saving private playlists |
| `src/login.js` | The login buttons, the login popup and the token for this tab |
| `src/config.js` | The Spotify client ID, filled in by the site owner (empty hides login) |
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

Spotify's export contains no genre data, so genres come from a hand-curated dictionary in `src/genres.js`. The page shows how much of your listening it could tag, and artists outside the dictionary are left out of the genre mix and the Genres tab. Each artist has one style (like Emo), and each style belongs to one broad genre (like Pop punk & emo), which is what the rest of the page uses. Adding artists there is the easiest way to contribute.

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
