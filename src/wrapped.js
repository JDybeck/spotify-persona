// A Spotify Wrapped style recap of one year: top artists, songs, albums and genres, total minutes and
// a card for the top artist. Like Spotify's own Wrapped it ranks by plays (streams of 30 seconds or
// more) and stops counting mid November, but both can be switched: rank by minutes, or use the whole year.
// Pure logic with no DOM access, shared by the page and the Node tests.
(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const deps = isNode
    ? { genres: require("./genres.js"), analyze: require("./analyze.js") }
    : { genres: root.SpotifyPersona.genres, analyze: root.SpotifyPersona.analyze };
  const api = factory(deps);
  if (isNode) module.exports = api;
  else root.SpotifyPersona.wrapped = api;
})(typeof self !== "undefined" ? self : this, function ({ genres: { GENRES, genreOf }, analyze: { dayNumber } }) {
  const MINUTE_MS = 60000;
  // Spotify's Wrapped covers 1 January to roughly 15 November.
  const CUTOFF = { month: 11, day: 15 };
  const TOP = 5, TOP_SONGS = 20, TOP_ARTIST_CARDS = 5;

  const isoOf = day => new Date(day * 86400000).toISOString().slice(0, 10);

  /** Calendar years with at least one play, newest first. */
  function years(timeline) {
    const set = new Set();
    for (let i = 0; i < timeline.slot.length; i++) {
      if (timeline.plays[i] > 0) set.add(new Date(Math.floor(timeline.slot[i] / 24) * 86400000).getUTCFullYear());
    }
    return [...set].sort((a, b) => b - a);
  }

  /** The first and last day of a Wrapped year, as day numbers. */
  function period(year, fullYear) {
    return {
      from: dayNumber(year, 0, 1),
      to: fullYear ? dayNumber(year, 11, 31) : dayNumber(year, CUTOFF.month - 1, CUTOFF.day)
    };
  }

  /**
   * The recap for one year. by is "plays" (Spotify's way) or "minutes"; fullYear counts past mid November.
   * Each ranked item carries both plays and minutes, so the page can show either.
   * Returns null when nothing was played in that window.
   */
  function wrap(timeline, { year, by = "plays", fullYear = false } = {}) {
    const { slot, track, plays, ms, trackArtist, trackAlbum } = timeline;
    const { from, to } = period(year, fullYear);
    const fromSlot = from * 24, toSlot = to * 24 + 23;
    const trackCount = timeline.trackNames.length, artistCount = timeline.artistNames.length;
    const albumCount = (timeline.albumNames || []).length;
    const trackPlays = new Float64Array(trackCount), trackMs = new Float64Array(trackCount);
    const artistPlays = new Float64Array(artistCount), artistMs = new Float64Array(artistCount);
    const albumPlays = new Float64Array(albumCount), albumMs = new Float64Array(albumCount);
    const genre = timeline.artistNames.map(name => genreOf(name));
    const genrePlays = new Map(), genreMs = new Map();
    const days = new Set();
    let totalPlays = 0, totalMs = 0;
    const rows = [];

    for (let i = 0; i < slot.length; i++) {
      const s = slot[i];
      if (s < fromSlot || s > toSlot) continue;
      rows.push(i);
      const t = track[i], a = trackArtist[t], al = trackAlbum[t], p = plays[i], m = ms[i];
      totalPlays += p;
      totalMs += m;
      trackPlays[t] += p; trackMs[t] += m;
      artistPlays[a] += p; artistMs[a] += m;
      if (al >= 0) { albumPlays[al] += p; albumMs[al] += m; }
      const g = genre[a];
      if (g) {
        genrePlays.set(g, (genrePlays.get(g) || 0) + p);
        genreMs.set(g, (genreMs.get(g) || 0) + m);
      }
      if (p > 0) days.add(Math.floor(s / 24));
    }
    if (totalPlays === 0) return null;

    // Ties on the chosen measure fall back to the other one.
    const byPlays = by !== "minutes";
    const ranked = (count, p, m, n) => {
      const idx = [];
      for (let i = 0; i < count; i++) if (p[i] > 0) idx.push(i);
      const [first, second] = byPlays ? [p, m] : [m, p];
      return idx.sort((x, y) => first[y] - first[x] || second[y] - second[x]).slice(0, n);
    };

    const topTrackIds = ranked(trackCount, trackPlays, trackMs, TOP_SONGS);
    const topArtistIds = ranked(artistCount, artistPlays, artistMs, TOP_ARTIST_CARDS);
    const topAlbumIds = ranked(albumCount, albumPlays, albumMs, TOP);

    // Second pass, only over this window's rows, for the top artist cards.
    const card = new Map(topArtistIds.map(a => [a, { first: Infinity, songs: new Set(), days: new Set(), albums: new Map() }]));
    for (const i of rows) {
      const t = track[i], c = card.get(trackArtist[t]);
      if (!c) continue;
      const al = trackAlbum[t];
      if (al >= 0) c.albums.set(al, (c.albums.get(al) || 0) + (byPlays ? plays[i] : ms[i]));
      if (plays[i] === 0) continue;
      const day = Math.floor(slot[i] / 24);
      if (day < c.first) c.first = day;
      c.songs.add(t);
      c.days.add(day);
    }

    // Each artist's biggest song this year, so an artist can be pictured by that song's cover.
    const [firstT, secondT] = byPlays ? [trackPlays, trackMs] : [trackMs, trackPlays];
    const bestTrack = new Int32Array(artistCount).fill(-1);
    for (let t = 0; t < trackCount; t++) {
      if (trackPlays[t] === 0 && trackMs[t] === 0) continue;
      const a = trackArtist[t], b = bestTrack[a];
      if (b < 0 || firstT[t] > firstT[b] || (firstT[t] === firstT[b] && secondT[t] > secondT[b])) bestTrack[a] = t;
    }

    const song = t => ({
      id: t, track: timeline.trackNames[t], artist: timeline.artistNames[trackArtist[t]],
      plays: trackPlays[t], minutes: trackMs[t] / MINUTE_MS
    });

    const topArtists = topArtistIds.map(a => {
      const c = card.get(a);
      const songs = [...c.songs];
      const [first, second] = byPlays ? [trackPlays, trackMs] : [trackMs, trackPlays];
      const best = songs.sort((x, y) => first[y] - first[x] || second[y] - second[x])[0];
      return {
        id: a, name: timeline.artistNames[a], plays: artistPlays[a], minutes: artistMs[a] / MINUTE_MS,
        firstPlay: isoOf(c.first), songs: songs.length, days: c.days.size, topSong: song(best),
        // The artist's most listened albums this year, for a collage of their covers.
        albums: [...c.albums.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([al]) => al)
      };
    });

    // The biggest artist in a genre, pictured by their biggest song.
    function genreSong(key) {
      let best = -1;
      for (let a = 0; a < artistCount; a++) {
        if (genre[a] !== key || bestTrack[a] < 0) continue;
        if (best < 0 || (byPlays ? artistPlays[a] > artistPlays[best] : artistMs[a] > artistMs[best])) best = a;
      }
      return best < 0 ? null : song(bestTrack[best]);
    }

    const measure = byPlays ? genrePlays : genreMs;
    const tagged = [...measure.values()].reduce((s, v) => s + v, 0);
    const genres = [...measure.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TOP)
      .map(([key, v]) => ({ key, label: GENRES[key].label, share: v / tagged, topSong: genreSong(key) }));

    let tracks = 0, artists = 0;
    for (let t = 0; t < trackCount; t++) if (trackPlays[t] > 0) tracks++;
    for (let a = 0; a < artistCount; a++) if (artistPlays[a] > 0) artists++;

    return {
      year, by: byPlays ? "plays" : "minutes", fullYear,
      from: isoOf(from), to: isoOf(to),
      minutes: totalMs / MINUTE_MS,
      plays: totalPlays,
      tracks, artists,
      days: days.size,
      topArtists,
      topTracks: topTrackIds.map(song),
      topAlbums: topAlbumIds.map(al => ({
        id: al, album: timeline.albumNames[al], artist: timeline.artistNames[timeline.albumArtist[al]],
        plays: albumPlays[al], minutes: albumMs[al] / MINUTE_MS
      })),
      genres,
      // How much of the listening the genre dictionary could tag, so the page can warn when it is little.
      genreCoverage: (byPlays ? totalPlays : totalMs) ? tagged / (byPlays ? totalPlays : totalMs) : 0
    };
  }

  return { years, wrap, period, CUTOFF };
});
