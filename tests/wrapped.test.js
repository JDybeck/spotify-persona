const test = require("node:test");
const assert = require("node:assert/strict");
const { createAggregator } = require("../src/analyze.js");
const { years, wrap } = require("../src/wrapped.js");

// Local-time timestamps, so day and hour buckets are predictable in any time zone.
const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h, 0).toISOString();

function record(ts, artist, track, ms = 200000, album = "Album") {
  return {
    ts, ms_played: ms, master_metadata_track_name: track, master_metadata_album_artist_name: artist,
    master_metadata_album_album_name: album, reason_end: "trackdone", skipped: false, shuffle: false,
    spotify_track_uri: `spotify:track:${artist}${track}`.replace(/\W/g, "")
  };
}

function build(records) {
  const agg = createAggregator();
  for (const r of records) agg.addRecord(r);
  agg.finish();
  return agg.timeline();
}

// Bob Dylan: many short plays. Lorna Shore: few, very long plays.
const timeline = build([
  ...Array.from({ length: 6 }, (_, i) => record(at(2026, 3, 1 + i), "Bob Dylan", i % 2 ? "Not Dark Yet" : "Hurricane", 60000, "Fragments")),
  record(at(2026, 2, 10), "Lorna Shore", "Forevermore", 3600000, "Pain Remains"),
  record(at(2026, 2, 11), "Lorna Shore", "Forevermore", 3600000, "Pain Remains"),
  record(at(2026, 2, 12), "Bilmuri", "HONEST", 10000, "KINDA HARD"),
  // After the Wrapped cutoff: only counted for the whole year.
  ...Array.from({ length: 10 }, () => record(at(2026, 12, 1), "Justin Bieber", "DAISIES")),
  record(at(2025, 5, 5), "Bob Dylan", "Hurricane")
]);

test("years lists every year with plays, newest first", () => {
  assert.deepEqual(years(timeline), [2026, 2025]);
});

test("ranks by plays like Spotify, stopping in mid November", () => {
  const w = wrap(timeline, { year: 2026 });
  assert.equal(w.by, "plays");
  assert.equal(w.from, "2026-01-01");
  assert.equal(w.to, "2026-11-15");
  assert.deepEqual(w.topArtists.map(a => a.name), ["Bob Dylan", "Lorna Shore"], "the 10 second stream is not a play");
  assert.equal(w.plays, 8);
  assert.equal(w.minutes, (6 * 60000 + 2 * 3600000 + 10000) / 60000);
  assert.equal(w.topTracks.length, 3);
  assert.ok(!w.topTracks.some(t => t.artist === "Justin Bieber"));
  assert.deepEqual(w.topAlbums.map(a => a.album), ["Fragments", "Pain Remains"]);
  assert.equal(w.artists, 2);
  assert.equal(w.tracks, 3);
  assert.equal(w.days, 8);
});

test("ties on plays fall back to minutes", () => {
  const tied = build([
    record(at(2026, 1, 5), "A", "Short", 40000),
    record(at(2026, 1, 5), "B", "Long", 400000)
  ]);
  assert.deepEqual(wrap(tied, { year: 2026 }).topTracks.map(t => t.track), ["Long", "Short"]);
});

test("ranks by minutes when asked", () => {
  const w = wrap(timeline, { year: 2026, by: "minutes" });
  assert.equal(w.topArtists[0].name, "Lorna Shore");
  assert.equal(w.topTracks[0].track, "Forevermore");
  assert.equal(w.topAlbums[0].album, "Pain Remains");
});

test("the whole year includes December", () => {
  const w = wrap(timeline, { year: 2026, fullYear: true });
  assert.equal(w.to, "2026-12-31");
  assert.equal(w.topArtists[0].name, "Justin Bieber");
  assert.equal(w.topTracks[0].plays, 10);
});

test("top artist card: first play, songs, days and top song", () => {
  const [dylan] = wrap(timeline, { year: 2026 }).topArtists;
  assert.equal(dylan.firstPlay, "2026-03-01");
  assert.equal(dylan.songs, 2);
  assert.equal(dylan.days, 6);
  assert.equal(dylan.plays, 6);
  assert.equal(dylan.minutes, 6);
  assert.equal(dylan.topSong.plays, 3);
  assert.equal(dylan.albums.length, 1, "both Dylan songs are on Fragments");
  assert.equal(timeline.albumNames[dylan.albums[0]], "Fragments");
});

test("each genre is pictured by its biggest artist's biggest song", () => {
  const w = wrap(timeline, { year: 2026 });
  for (const g of w.genres) assert.ok(g.topSong && g.topSong.track, g.key);
});

test("a year with nothing in it gives null", () => {
  assert.equal(wrap(timeline, { year: 2019 }), null);
});
