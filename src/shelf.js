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
  const MAX_TOP_SHARE = 0.5;
  // Albums you skip through this often are better streamed than bought.
  const STREAM_SKIP_RATE = 0.4;
  const BUY_FIRST = 12, ALSO_GREAT = 18, STREAM_INSTEAD = 6;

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
    let hasBehaviorData = false;

    function add(r) {
      if (r.kind !== "music" || !r.album) return;
      const key = `${baseTitle(r.album)}\u0000${r.artist}`;
      let a = albums.get(key);
      if (!a) albums.set(key, (a = { artist: r.artist, titles: new Map(), tracks: new Map(), ms: 0, starts: 0, skips: 0, years: new Set() }));
      a.ms += r.ms;
      a.starts++;
      if (r.skipped !== null) {
        hasBehaviorData = true;
        if (r.skipped) a.skips++;
      }
      if (r.ms >= MIN_PLAY_MS) {
        a.tracks.set(r.track, (a.tracks.get(r.track) || 0) + 1);
        a.titles.set(r.album, (a.titles.get(r.album) || 0) + 1);
        a.years.add(r.date.getFullYear());
      }
    }

    /** What one album looks like on the shelf, or null when it is not a whole-album favourite. */
    function profile(a) {
      const counts = [...a.tracks.entries()].sort((x, y) => y[1] - x[1]);
      const plays = counts.reduce((s, [, n]) => s + n, 0);
      const loved = counts.filter(([, n]) => n >= LOVED_PLAYS).length;
      if (loved < MIN_LOVED || counts[0][1] / plays >= MAX_TOP_SHARE) return null;
      const years = [...a.years].sort((x, y) => x - y);
      const hours = a.ms / HOUR_MS;
      return {
        album: [...a.titles.entries()].sort((x, y) => y[1] - x[1])[0][0],
        artist: a.artist,
        // The most played song, so the page can show the album's cover.
        track: counts[0][0],
        loved,
        songs: counts.length,
        plays,
        hours: Math.round(hours * 10) / 10,
        skipRate: hasBehaviorData ? a.skips / a.starts : null,
        firstYear: years[0],
        lastYear: years[years.length - 1],
        // More loved songs and hours rank higher; skipping through the record pulls it down.
        score: loved * Math.sqrt(hours) * (1 - (hasBehaviorData ? a.skips / a.starts : 0))
      };
    }

    function finish() {
      const all = [...albums.values()].map(profile).filter(Boolean);
      const skippy = p => p.skipRate !== null && p.skipRate >= STREAM_SKIP_RATE;
      const keep = all.filter(p => !skippy(p)).sort((x, y) => y.score - x.score);
      return {
        hasBehaviorData,
        lovedPlays: LOVED_PLAYS,
        buyFirst: keep.slice(0, BUY_FIRST),
        alsoGreat: keep.slice(BUY_FIRST, BUY_FIRST + ALSO_GREAT),
        streamInstead: all.filter(skippy).sort((x, y) => y.hours - x.hours).slice(0, STREAM_INSTEAD)
      };
    }

    return { add, finish };
  }

  return { createShelfBuilder, baseTitle, LOVED_PLAYS, MIN_LOVED, STREAM_SKIP_RATE };
});
