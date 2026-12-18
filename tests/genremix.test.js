const test = require("node:test");
const assert = require("node:assert/strict");
const { createAggregator } = require("../src/analyze.js");
const { GENRES, STYLES, styleOf, genreOf } = require("../src/genres.js");
const { overview, songsFor, nameFor } = require("../src/genremix.js");

// [artist, track, plays, ms per play]
function timeline(rows) {
  const agg = createAggregator();
  for (const [artist, track, plays, ms = 200000] of rows) {
    for (let i = 0; i < plays; i++) {
      agg.addRecord({
        ts: new Date(2024, 0, 1 + i, 12, 0).toISOString(), ms_played: ms, master_metadata_track_name: track,
        master_metadata_album_artist_name: artist, master_metadata_album_album_name: "Album",
        spotify_track_uri: `spotify:track:${track}`, reason_end: "trackdone"
      });
    }
  }
  return agg.timeline();
}

const history = timeline([
  ["Architects", "Doomsday", 5],
  ["Parkway Drive", "Vice Grip", 2],
  ["Silverstein", "Smile", 4],
  ["Avicii", "Levels", 6],
  ["Nobody Knows Them", "Mystery", 3],
  ["Hans Zimmer", "Time", 2, 5000]
]);
const byKey = (cards, key) => cards.find(c => c.key === key);

test("every style belongs to a known genre, and genreOf follows the style", () => {
  for (const [key, style] of Object.entries(STYLES)) assert.ok(GENRES[style.genre], key);
  assert.equal(styleOf("SILVERSTEIN"), "posthardcore");
  assert.equal(genreOf("Silverstein"), "core");
  assert.equal(styleOf("Nobody Knows Them"), null);
});

test("overview gives one card per played style, most played first", () => {
  const { cards, coverage } = overview(history);
  assert.deepEqual(cards.map(c => [c.key, c.plays, c.songs]), [["metalcore", 7, 2], ["festival", 6, 1], ["posthardcore", 4, 1]]);
  assert.deepEqual(byKey(cards, "metalcore").topArtists, ["Architects", "Parkway Drive"]);
  // 17 of the 20 plays are tagged; the short streams are not plays at all.
  assert.equal(coverage, 17 / 20);
});

test("grouping merges close styles into one card and keeps the totals", () => {
  const { cards } = overview(history, { grouped: true });
  assert.deepEqual(cards.map(c => [c.key, c.plays]), [["core", 11], ["edm", 6]]);
  assert.deepEqual(byKey(cards, "core").styles.sort(), ["metalcore", "posthardcore"]);
  assert.equal(byKey(cards, "core").label, GENRES.core.label);
});

test("songsFor ranks the most played songs across the picked cards only", () => {
  const { cards } = overview(history);
  const pick = (...keys) => keys.map(k => byKey(cards, k));
  assert.deepEqual(songsFor(history, pick("metalcore")).map(s => s.track), ["Doomsday", "Vice Grip"]);
  assert.deepEqual(songsFor(history, pick("posthardcore", "festival", "metalcore"), 3).map(s => s.track), ["Levels", "Doomsday", "Smile"]);
  assert.deepEqual(songsFor(history, []), []);
});

test("songsFor returns up to the asked size", () => {
  const big = timeline(Array.from({ length: 120 }, (_, i) => ["Architects", `Song ${i}`, 1]));
  const { cards } = overview(big);
  for (const size of [50, 75, 100]) assert.equal(songsFor(big, cards, size).length, size);
});

test("nameFor joins the labels and shortens long picks", () => {
  const cards = ["A", "B", "C", "D", "E"].map(label => ({ label }));
  assert.equal(nameFor(cards.slice(0, 1)), "A");
  assert.equal(nameFor(cards.slice(0, 2)), "A + B");
  assert.equal(nameFor(cards), "A + B + C + 2 more");
});

test("an empty history gives no cards", () => {
  assert.deepEqual(overview(timeline([])), { coverage: 0, cards: [] });
});
