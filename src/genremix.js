// The Genres tab: how much you played each style, optionally with close styles grouped into their broad
// genre, and the songs and name for a playlist from any selection of them.
// Pure logic with no DOM access, shared by the page and the Node tests.
(function (root, factory) {
  const isNode = typeof module === "object" && module.exports;
  const deps = isNode
    ? { genres: require("./genres.js"), playlist: require("./playlist.js") }
    : { genres: root.SpotifyPersona.genres, playlist: root.SpotifyPersona.playlist };
  const api = factory(deps);
  if (isNode) module.exports = api;
  else root.SpotifyPersona.genremix = api;
})(typeof self !== "undefined" ? self : this, function ({ genres: { GENRES, STYLES, styleOf }, playlist: { topSongs } }) {
  const SIZES = [50, 75, 100];
  const TOP_ARTISTS = 3;
  const NAMES_IN_TITLE = 3;

  /**
   * One card per style you have played, most played first: { key, genre, label, styles, plays, songs, topArtists }.
   * With grouped on there is one card per broad genre instead, and `styles` lists the played styles in it.
   * coverage is the share of all plays that could be tagged.
   */
  function overview(timeline, { grouped = false } = {}) {
    const trackPlays = new Float64Array(timeline.trackNames.length);
    let total = 0, tagged = 0;
    for (let i = 0; i < timeline.slot.length; i++) {
      trackPlays[timeline.track[i]] += timeline.plays[i];
      total += timeline.plays[i];
    }

    const artistStyle = timeline.artistNames.map(styleOf);
    const cards = new Map();
    for (let t = 0; t < trackPlays.length; t++) {
      const artist = timeline.trackArtist[t], style = artistStyle[artist];
      if (!style || trackPlays[t] === 0) continue;
      tagged += trackPlays[t];
      const genre = STYLES[style].genre, key = grouped ? genre : style;
      let card = cards.get(key);
      if (!card) {
        card = { key, genre, label: (grouped ? GENRES[genre] : STYLES[style]).label, styles: new Set(), plays: 0, songs: 0, artists: new Map() };
        cards.set(key, card);
      }
      card.styles.add(style);
      card.plays += trackPlays[t];
      card.songs++;
      card.artists.set(artist, (card.artists.get(artist) || 0) + trackPlays[t]);
    }

    return {
      coverage: total ? tagged / total : 0,
      cards: [...cards.values()].sort((a, b) => b.plays - a.plays).map(({ artists, styles, ...card }) => ({
        ...card,
        styles: [...styles],
        topArtists: [...artists].sort((a, b) => b[1] - a[1]).slice(0, TOP_ARTISTS).map(([id]) => timeline.artistNames[id])
      }))
    };
  }

  /** The most played songs across the picked cards, as { track, artist, plays }. */
  function songsFor(timeline, cards, size = SIZES[0]) {
    if (cards.length === 0) return [];
    return topSongs(timeline, { styles: cards.flatMap(c => c.styles) }, size);
  }

  /** A playlist name for the picked cards: "Emo + Pop punk", or the first few and how many more. */
  function nameFor(cards) {
    const labels = cards.map(c => c.label);
    const more = labels.length - NAMES_IN_TITLE;
    return labels.slice(0, NAMES_IN_TITLE).join(" + ") + (more > 0 ? ` + ${more} more` : "");
  }

  return { SIZES, overview, songsFor, nameFor };
});
