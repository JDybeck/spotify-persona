const test = require("node:test");
const assert = require("node:assert/strict");
const { createAggregator } = require("../src/analyze.js");
const { available, idFor, albumTrackId, artistTrackId, linksFor, urisFor, playlistTitle, topSongs } = require("../src/playlist.js");

function record(y, m, d, artist, track, id, album = "Album") {
  return {
    ts: new Date(y, m - 1, d, 12, 0).toISOString(), ms_played: 200000, master_metadata_track_name: track,
    master_metadata_album_artist_name: artist, master_metadata_album_album_name: album,
    spotify_track_uri: id ? `spotify:track:${id}` : null, reason_end: "trackdone"
  };
}

function timeline(records) {
  const agg = createAggregator();
  records.forEach(r => agg.addRecord(r));
  return agg.timeline();
}

const history = [
  record(2019, 12, 24, "Wham!", "Last Christmas", "xmas"),
  record(2020, 12, 24, "Wham!", "Last Christmas", "xmas"),
  record(2020, 7, 1, "Avicii", "Levels", "levels-single", "Levels"),
  record(2020, 7, 2, "Avicii", "Levels", "levels-album", "True"),
  record(2020, 7, 3, "Avicii", "Levels", "levels-album", "True"),
  record(2021, 7, 1, "Architects", "Doomsday", "doom"),
  record(2021, 7, 2, "Nobody", "No Link", null)
];

test("available is false for exports without track IDs", () => {
  assert.equal(available(timeline(history)), true);
  assert.equal(available(timeline([{ endTime: "2024-01-31 18:05", artistName: "A", trackName: "T", msPlayed: 60000 }])), false);
});

test("linksFor keeps order and drops unknown songs and duplicates; a song on several albums gets one link", () => {
  const t = timeline(history);
  const links = linksFor(t, [
    { track: "Doomsday", artist: "Architects" },
    { track: "Levels", artist: "Avicii" },
    { track: "No Link", artist: "Nobody" },
    { track: "Doomsday", artist: "Architects" }
  ]);
  assert.deepEqual(links, ["https://open.spotify.com/track/doom", "https://open.spotify.com/track/levels-single"]);
});

test("idFor and albumTrackId find the Spotify IDs used for covers", () => {
  const t = timeline(history);
  assert.equal(idFor(t, "Doomsday", "Architects"), "doom");
  assert.equal(idFor(t, "No Link", "Nobody"), null);
  assert.equal(idFor(t, "Missing", "Nobody"), null);
  assert.equal(albumTrackId(t, t.albumNames.indexOf("Levels")), "levels-single");
  assert.equal(albumTrackId(t, 999), null);
});

test("artistTrackId picks the artist's most played song that has a Spotify ID", () => {
  const t = timeline([...history, record(2021, 7, 3, "Architects", "Animals", "animals"), record(2021, 7, 4, "Architects", "Animals", "animals")]);
  const artist = name => t.artistNames.indexOf(name);
  assert.equal(artistTrackId(t, artist("Architects")), "animals");
  assert.equal(artistTrackId(t, artist("Wham!")), "xmas");
  assert.equal(artistTrackId(t, artist("Nobody")), null);
});

test("topSongs ranks by plays, counting a song on several albums once", () => {
  const top = topSongs(timeline(history));
  assert.deepEqual(top.slice(0, 2).map(s => [s.track, s.plays]), [["Levels", 3], ["Last Christmas", 2]]);
});

test("topSongs filters by years, months, genre and name", () => {
  const t = timeline(history);
  assert.deepEqual(topSongs(t, { years: [2021, 2021] }).map(s => s.track), ["Doomsday", "No Link"]);
  assert.deepEqual(topSongs(t, { months: [12] }).map(s => s.track), ["Last Christmas"]);
  assert.deepEqual(topSongs(t, { genre: "core" }).map(s => s.track), ["Doomsday"]);
  assert.deepEqual(topSongs(t, { styles: ["metalcore", "festival"] }).map(s => s.track), ["Levels", "Doomsday"]);
  assert.deepEqual(topSongs(t, { styles: [] }), []);
  assert.deepEqual(topSongs(t, { match: /christmas/i }).map(s => [s.track, s.plays]), [["Last Christmas", 2]]);
  assert.equal(topSongs(t, {}, 1).length, 1);
});

test("urisFor gives track URIs for saving, in order and without duplicates", () => {
  const t = timeline(history);
  assert.deepEqual(urisFor(t, [
    { track: "Doomsday", artist: "Architects" }, { track: "No Link", artist: "Nobody" }, { track: "Doomsday", artist: "Architects" }, { track: "Last Christmas", artist: "Wham!" }
  ]), ["spotify:track:doom", "spotify:track:xmas"]);
});

test("playlistTitle uses the given name or the button label, with the site name", () => {
  assert.equal(playlistTitle("2024 Wrapped, top 20"), "2024 Wrapped, top 20 · Spotify Persona");
  assert.equal(playlistTitle("", "Copy top 50 as playlist"), "Top 50 · Spotify Persona");
  assert.equal(playlistTitle("", "Copy birthday playlist"), "Birthday · Spotify Persona");
  assert.equal(playlistTitle("", "Copy as playlist"), "Mix · Spotify Persona");
  assert.ok(playlistTitle("x".repeat(300)).length <= 100);
});
