const test = require("node:test");
const assert = require("node:assert/strict");
const { createShelfBuilder, baseTitle } = require("../src/shelf.js");

const MIN = 60000;

// Normalized music streams, like the record store hands out. ms defaults to 3 minutes.
function stream(overrides = {}) {
  return { kind: "music", date: new Date(2020, 0, 1), ms: 3 * MIN, artist: "Band", album: "Record", track: "Song", skipped: false, ...overrides };
}

/** n plays of each song in songs, on one album. */
function plays(songs, n, overrides = {}) {
  const out = [];
  for (const track of songs) for (let i = 0; i < n; i++) out.push(stream({ track, ...overrides }));
  return out;
}

function build(streams) {
  const b = createShelfBuilder();
  streams.forEach(s => b.add(s));
  return b.finish();
}

const SONGS = ["A", "B", "C", "D", "E", "F"];

test("an album with many loved songs makes the shelf", () => {
  const shelf = build(plays(SONGS, 10));
  assert.equal(shelf.buyFirst.length, 1);
  const a = shelf.buyFirst[0];
  assert.equal(a.album, "Record");
  assert.equal(a.loved, 6);
  assert.equal(a.songs, 6);
  assert.equal(a.plays, 60);
  assert.equal(a.hours, 3);
  assert.equal(a.skipRate, 0);
});

test("too few loved songs keeps an album off the shelf", () => {
  const shelf = build([...plays(["A", "B", "C", "D"], 10), ...plays(["E", "F"], 9)]);
  assert.equal(shelf.buyFirst.length, 0);
});

test("an album carried by one hit is left out", () => {
  const shelf = build([...plays(SONGS.slice(0, 5), 10), ...plays(["Hit"], 60)]);
  assert.equal(shelf.buyFirst.length, 0);
});

test("short streams do not count as plays", () => {
  const shelf = build(plays(SONGS, 10, { ms: 20000 }));
  assert.equal(shelf.buyFirst.length, 0);
});

test("albums you skip through go to stream instead", () => {
  const kept = plays(SONGS, 10);
  const skipped = plays(SONGS, 10, { album: "Skippy" }).map((s, i) => ({ ...s, skipped: i % 2 === 0 }));
  const shelf = build([...kept, ...skipped]);
  assert.deepEqual(shelf.buyFirst.map(a => a.album), ["Record"]);
  assert.deepEqual(shelf.streamInstead.map(a => a.album), ["Skippy"]);
  assert.equal(shelf.streamInstead[0].skipRate, 0.5);
});

test("without skip data nothing is sent to stream instead", () => {
  const shelf = build(plays(SONGS, 10, { skipped: null }));
  assert.equal(shelf.hasBehaviorData, false);
  assert.equal(shelf.buyFirst[0].skipRate, null);
  assert.equal(shelf.streamInstead.length, 0);
});

test("deluxe editions are counted with the original record", () => {
  const shelf = build([...plays(SONGS.slice(0, 3), 10), ...plays(SONGS.slice(3), 12, { album: "Record (Deluxe Version)" })]);
  assert.equal(shelf.buyFirst.length, 1);
  assert.equal(shelf.buyFirst[0].loved, 6);
  // Shown under the title with the most plays.
  assert.equal(shelf.buyFirst[0].album, "Record (Deluxe Version)");
});

test("the same title by different artists stays apart", () => {
  const shelf = build([...plays(SONGS.slice(0, 3), 10), ...plays(SONGS.slice(3), 10, { artist: "Other" })]);
  assert.equal(shelf.buyFirst.length, 0);
});

test("buy first ranks more loved songs and more hours higher", () => {
  const small = plays(SONGS, 10, { album: "Small" });
  const big = plays([...SONGS, "G", "H"], 20, { album: "Big" });
  assert.deepEqual(build([...small, ...big]).buyFirst.map(a => a.album), ["Big", "Small"]);
});

test("skipping through an album ranks it lower", () => {
  const clean = plays(SONGS, 10, { album: "Clean" });
  const skippy = plays(SONGS, 10, { album: "Skippy" }).map((s, i) => ({ ...s, skipped: i % 4 === 0 }));
  assert.deepEqual(build([...skippy, ...clean]).buyFirst.map(a => a.album), ["Clean", "Skippy"]);
});

test("podcasts and records without an album are ignored", () => {
  const shelf = build([...plays(SONGS, 10, { album: null }), { kind: "podcast", show: "Talk", date: new Date(2020, 0, 1), ms: MIN }]);
  assert.equal(shelf.buyFirst.length, 0);
});

test("baseTitle strips edition suffixes but keeps real titles", () => {
  assert.equal(baseTitle("Wasting Light (Deluxe Version)"), "wasting light");
  assert.equal(baseTitle("Swan Songs (Collector’s Edition)"), "swan songs");
  assert.equal(baseTitle("Discovery - Remastered 2021"), "discovery");
  assert.equal(baseTitle("Silence the World"), "silence the world");
  assert.equal(baseTitle("True: Avicii By Avicii"), "true: avicii by avicii");
  assert.equal(baseTitle("(Deluxe Edition)"), "(deluxe edition)");
});
