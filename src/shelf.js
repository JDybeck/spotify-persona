// The record shelf: albums worth owning on vinyl or CD, because you play most of the album, not one hit.
// Pure logic with no DOM access, fed one normalized stream at a time like the main aggregator.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else (root.SpotifyPersona = root.SpotifyPersona || {}).shelf = api;
})(typeof self !== "undefined" ? self : this, function () {
  const HOUR_MS = 3600000;
  const MIN_PLAY_MS = 30000;
  // A song you clearly like: played this many times.
  const LOVED_PLAYS = 10;
  // An album makes the shelf when this many of its songs are loved...
  const MIN_LOVED = 5;
  // ...and no single song carries it (a one-hit album is a single, not a record to buy).
  // Skips are deliberately ignored: skipping a song now and then says nothing about loving the record,
  // and streams under 30 seconds never count as plays anyway.
  const MAX_TOP_SHARE = 0.5;
  const BUY_FIRST = 12, ALSO_GREAT = 18;
  // Enough spare albums to refill the shelf as you mark ones you own or don't want.
  const MAX_RANKED = 120;
  const MARKS = ["owned", "skip"];

  // Deluxe, remastered and anniversary editions are the same record, so they are counted together.
  const EDITION = /\s*(\(|\[|-\s)[^()[\]]*\b(deluxe|remaster(ed)?|edition|expanded|anniversary|bonus|version)\b[^()[\]]*(\)|\])?\s*$/i;

  /** The album title with edition suffixes removed, lowercased, for grouping editions of one record. */
  function baseTitle(album) {
    let title = album, prev;
    do { prev = title; title = title.replace(EDITION, ""); } while (title !== prev && title);
    return (title || album).trim().toLowerCase();
  }

  function createShelfBuilder() {
    const albums = new Map();

    function add(r) {
      if (r.kind !== "music" || !r.album) return;
      const key = `${baseTitle(r.album)}\u0000${r.artist}`;
      let a = albums.get(key);
      if (!a) albums.set(key, (a = { artist: r.artist, titles: new Map(), tracks: new Map(), ms: 0, years: new Set() }));
      a.ms += r.ms;
      if (r.ms >= MIN_PLAY_MS) {
        a.tracks.set(r.track, (a.tracks.get(r.track) || 0) + 1);
        a.titles.set(r.album, (a.titles.get(r.album) || 0) + 1);
        a.years.add(r.date.getFullYear());
      }
    }

    /** What one album looks like on the shelf, or null when it is not a whole-album favourite. */
    function profile(a, key) {
      const counts = [...a.tracks.entries()].sort((x, y) => y[1] - x[1]);
      const plays = counts.reduce((s, [, n]) => s + n, 0);
      const loved = counts.filter(([, n]) => n >= LOVED_PLAYS).length;
      if (loved < MIN_LOVED || counts[0][1] / plays >= MAX_TOP_SHARE) return null;
      const years = [...a.years].sort((x, y) => x - y);
      const hours = a.ms / HOUR_MS;
      return {
        // Stable across editions and year ranges, so a mark ("owned", "skip") keeps finding its album.
        key,
        album: [...a.titles.entries()].sort((x, y) => y[1] - x[1])[0][0],
        artist: a.artist,
        // The most played song, so the page can show the album's cover.
        track: counts[0][0],
        loved,
        songs: counts.length,
        plays,
        hours: Math.round(hours * 10) / 10,
        firstYear: years[0],
        lastYear: years[years.length - 1],
        // More loved songs rank higher, then more hours (square root, so a few giant albums don't drown the rest).
        score: loved * Math.sqrt(hours)
      };
    }

    /** Every whole-album favourite, best first (capped), for pickShelf to lay out. */
    function finish() {
      const ranked = [...albums.entries()].map(([key, a]) => profile(a, key)).filter(Boolean).sort((x, y) => y.score - x.score);
      return { lovedPlays: LOVED_PLAYS, ranked: ranked.slice(0, MAX_RANKED) };
    }

    return { add, finish };
  }

  /**
   * Lays out the shelf from the ranked albums and the user's marks ({ [key]: "owned" | "skip" }).
   * Marked albums leave the shelf and the next best ones move up to fill their spots.
   */
  function pickShelf(ranked, marks = {}) {
    const open = ranked.filter(a => !MARKS.includes(marks[a.key]));
    return {
      buyFirst: open.slice(0, BUY_FIRST),
      alsoGreat: open.slice(BUY_FIRST, BUY_FIRST + ALSO_GREAT),
      owned: ranked.filter(a => marks[a.key] === "owned"),
      skipped: ranked.filter(a => marks[a.key] === "skip")
    };
  }

  return { createShelfBuilder, pickShelf, baseTitle, LOVED_PLAYS, MIN_LOVED, BUY_FIRST, ALSO_GREAT };
});
