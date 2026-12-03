// Optional "Log in with Spotify": Authorization Code with PKCE (no client secret, no backend) and the few
// Web API calls the page makes with the token: artist photos for Wrapped and saving a private playlist.
// No DOM access here; fetch, crypto and storage are passed in, so it all runs in Node tests too.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else (root.SpotifyPersona = root.SpotifyPersona || {}).spotify = api;
})(typeof self !== "undefined" ? self : this, function () {
  const AUTHORIZE = "https://accounts.spotify.com/authorize";
  const TOKEN = "https://accounts.spotify.com/api/token";
  const API = "https://api.spotify.com/v1";
  // Only what "Save as playlist" needs. Looking up tracks and artists works with any token.
  const SCOPE = "playlist-modify-private";
  const TOKEN_KEY = "spotify-persona:spotify-token";
  const PENDING_KEY = "spotify-persona:spotify-pending";
  // Marks the state of a login that runs in a popup, so the popup knows to hand the code back and close.
  const POPUP_MARK = ".p";
  const TRACKS_PER_CALL = 50;
  const ARTISTS_PER_CALL = 50;
  const ITEMS_PER_ADD = 100;
  const MAX_RETRIES = 3;

  class SpotifyError extends Error {
    constructor(status, message = `Spotify answered ${status}`) {
      super(message);
      this.name = "SpotifyError";
      this.status = status;
    }
  }

  // --- PKCE -------------------------------------------------------------------------------------

  // 64 characters, so a random byte maps to one without bias. All are allowed in a PKCE verifier.
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

  /** A random string of `length` URL-safe characters, for the code verifier and the state. */
  function randomString(cryptoObj, length = 64) {
    const bytes = cryptoObj.getRandomValues(new Uint8Array(length));
    return Array.from(bytes, b => ALPHABET[b & 63]).join("");
  }

  function base64url(bytes) {
    let s = "";
    for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  /** The S256 code challenge for a verifier. */
  async function challengeFor(verifier, cryptoObj) {
    return base64url(await cryptoObj.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  }

  /** This page's address as a redirect URI: no query string, no hash and no "index.html". */
  function redirectUriFor(location) {
    return location.origin + location.pathname.replace(/index\.html$/, "");
  }

  function authorizeUrl({ clientId, redirectUri, challenge, state, scope = SCOPE }) {
    const q = new URLSearchParams({
      response_type: "code", client_id: clientId, scope, redirect_uri: redirectUri,
      state, code_challenge_method: "S256", code_challenge: challenge
    });
    return `${AUTHORIZE}?${q}`;
  }

  /**
   * What Spotify put in the query string on its way back, or null when this is not a login callback:
   * { code, error, state, popup }. popup is true when the login was started in a popup window.
   */
  function parseCallback(search) {
    const q = new URLSearchParams(search);
    const state = q.get("state");
    if (!state || (!q.has("code") && !q.has("error"))) return null;
    return { code: q.get("code"), error: q.get("error"), state, popup: state.endsWith(POPUP_MARK) };
  }

  /** Swaps the code for an access token: { accessToken, expiresAt }. Spotify needs no secret for PKCE. */
  async function exchangeCode({ code, verifier, clientId, redirectUri, fetchFn, now = Date.now() }) {
    const res = await fetchFn(TOKEN, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri, client_id: clientId, code_verifier: verifier }).toString()
    });
    if (!res.ok) throw new SpotifyError(res.status, "Spotify did not accept the login");
    return tokenFrom(await res.json(), now);
  }

  /** The parts of a token response the page keeps. The refresh token is dropped on purpose. */
  function tokenFrom(body, now) {
    if (!body || typeof body.access_token !== "string") throw new SpotifyError(0, "Spotify sent no access token");
    // A minute early, so a request never starts with a token that runs out on the way.
    const seconds = Number(body.expires_in) || 3600;
    return { accessToken: body.access_token, expiresAt: now + Math.max(0, seconds - 60) * 1000 };
  }

  // --- Storage (sessionStorage in the browser, so the token is gone when the tab closes) ----------

  function readJson(storage, key) {
    try { return JSON.parse(storage.getItem(key)); } catch { return null; }
  }
  function writeJson(storage, key, value) {
    try { storage.setItem(key, JSON.stringify(value)); } catch { /* private mode: in memory only */ }
  }
  function remove(storage, key) {
    try { storage.removeItem(key); } catch { /* ignore */ }
  }

  /** The saved token while it is still valid, else null (and an expired one is removed). */
  function readToken(storage, now = Date.now()) {
    const t = readJson(storage, TOKEN_KEY);
    if (t && typeof t.accessToken === "string" && t.expiresAt > now) return t;
    if (t) remove(storage, TOKEN_KEY);
    return null;
  }
  const writeToken = (storage, token) => writeJson(storage, TOKEN_KEY, token);
  const clearToken = storage => remove(storage, TOKEN_KEY);

  /** Remembers the verifier of a login in progress, under its state. */
  const savePending = (storage, pending) => writeJson(storage, PENDING_KEY, pending);

  /** The verifier for a callback's state, once: it is removed, and a state that does not match gives null. */
  function takePending(storage, state) {
    const p = readJson(storage, PENDING_KEY);
    if (!p || p.state !== state || typeof p.verifier !== "string") return null;
    remove(storage, PENDING_KEY);
    return p.verifier;
  }

  // --- Web API ------------------------------------------------------------------------------------

  /**
   * A small Web API client. getToken returns the access token or null; onAuthError runs when there is
   * none or Spotify says it is no longer valid. Rate limits (429) wait for Retry-After and try again.
   */
  function createClient({ getToken, fetchFn, onAuthError = () => {}, wait = ms => new Promise(r => setTimeout(r, ms)) }) {
    async function request(path, { method = "GET", body } = {}, tries = 0) {
      const token = getToken();
      if (!token) { onAuthError(); throw new SpotifyError(401, "Not logged in to Spotify"); }
      const headers = { Authorization: `Bearer ${token}` };
      if (body !== undefined) headers["Content-Type"] = "application/json";
      const res = await fetchFn(API + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      if (res.status === 429 && tries < MAX_RETRIES) {
        const after = Number(res.headers && res.headers.get && res.headers.get("Retry-After")) || 1;
        await wait(Math.min(after, 30) * 1000);
        return request(path, { method, body }, tries + 1);
      }
      if (res.status === 401) { onAuthError(); throw new SpotifyError(401, "The Spotify login has expired"); }
      if (!res.ok) throw new SpotifyError(res.status);
      return res.status === 204 ? null : res.json();
    }
    // Set once a batch endpoint is refused, so later lookups go straight to one-by-one calls.
    return { request, batchRefused: false };
  }

  function chunk(list, size) {
    const out = [];
    for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
    return out;
  }

  // Development-mode apps may not get the batch endpoints, so a refusal (403, 404) falls back to one call per ID.
  const refusesBatch = err => err instanceof SpotifyError && (err.status === 403 || err.status === 404);

  /**
   * Objects for many IDs: batched (`/tracks?ids=`, up to 50 per call) when Spotify allows it, else one
   * `/tracks/{id}` call per ID. Returns a Map from ID to object; IDs Spotify does not know are left out.
   */
  async function lookupMany(client, kind, ids, perCall) {
    const unique = [...new Set(ids.filter(Boolean))];
    const found = new Map();
    let rest = unique;
    if (!client.batchRefused) {
      rest = [];
      for (const part of chunk(unique, perCall)) {
        if (client.batchRefused) { rest.push(...part); continue; }
        try {
          const body = await client.request(`/${kind}?ids=${part.map(encodeURIComponent).join(",")}`);
          for (const item of (body && body[kind]) || []) if (item && item.id) found.set(item.id, item);
        } catch (err) {
          if (!refusesBatch(err)) throw err;
          client.batchRefused = true;
          rest.push(...part);
        }
      }
    }
    for (const id of rest) {
      try {
        const item = await client.request(`/${kind}/${encodeURIComponent(id)}`);
        if (item && item.id) found.set(id, item);
      } catch (err) {
        if (!(err instanceof SpotifyError) || err.status === 401 || err.status === 429) throw err;
      }
    }
    return found;
  }

  const fold = s => String(s || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();

  /**
   * The artist on a track that matches the name from the export, so a featured artist never wins.
   * Falls back to the track's first artist when no name matches.
   */
  function artistOnTrack(track, name) {
    const artists = (track && track.artists) || [];
    const want = fold(name);
    const match = artists.find(a => a && a.id && fold(a.name) === want);
    return match ? match.id : (artists[0] && artists[0].id) || null;
  }

  /** The smallest image at least `min` pixels wide, else the biggest one there is, or null. */
  function pickImage(images, min = 300) {
    const usable = (images || []).filter(i => i && typeof i.url === "string" && i.url.startsWith("https://"));
    if (usable.length === 0) return null;
    const bySize = [...usable].sort((a, b) => (a.width || 0) - (b.width || 0));
    return (bySize.find(i => (i.width || 0) >= min) || bySize[bySize.length - 1]).url;
  }

  /**
   * Artist photos for artists known by one of their track IDs: [{ trackId, name }] in, Map from
   * trackId to photo URL out. Track IDs give artist IDs (`/tracks`), artist IDs give images (`/artists`).
   */
  async function artistPhotos(client, items) {
    const tracks = await lookupMany(client, "tracks", items.map(i => i.trackId), TRACKS_PER_CALL);
    const artistOf = new Map();
    for (const { trackId, name } of items) {
      const id = artistOnTrack(tracks.get(trackId), name);
      if (id) artistOf.set(trackId, id);
    }
    const artists = await lookupMany(client, "artists", [...artistOf.values()], ARTISTS_PER_CALL);
    const photos = new Map();
    for (const [trackId, artistId] of artistOf) {
      const url = pickImage(artists.get(artistId) && artists.get(artistId).images);
      if (url) photos.set(trackId, url);
    }
    return photos;
  }

  /**
   * Hands out artist photos one at a time but looks them up together: every get() in the same tick
   * goes into one batch. Each track and name is only looked up once. Resolves to a URL or null.
   */
  function createPhotoLoader({ client, schedule = fn => setTimeout(fn, 0), onError = () => {} }) {
    const cache = new Map();
    let batch = null;

    async function flush() {
      const items = batch;
      batch = null;
      try {
        const photos = await artistPhotos(client, items);
        for (const it of items) it.resolve(photos.get(it.trackId) || null);
      } catch (err) {
        for (const it of items) { cache.delete(it.key); it.resolve(null); }
        onError(err);
      }
    }

    function get(trackId, name) {
      if (!trackId) return Promise.resolve(null);
      const key = `${trackId}\u0000${name}`;
      if (!cache.has(key)) {
        if (!batch) { batch = []; schedule(flush); }
        cache.set(key, new Promise(resolve => batch.push({ trackId, name, key, resolve })));
      }
      return cache.get(key);
    }

    return { get };
  }

  /**
   * Creates a private playlist with these track URIs in order: { id, url, count }. Uses `/me/playlists`
   * and `/playlists/{id}/items`, falling back to the older `/users/{id}/playlists` and `/tracks` paths.
   */
  async function savePlaylist(client, { name, description = "", uris }) {
    const details = { name, description, public: false };
    let playlist;
    try {
      playlist = await client.request("/me/playlists", { method: "POST", body: details });
    } catch (err) {
      if (!(err instanceof SpotifyError) || ![404, 405].includes(err.status)) throw err;
      const me = await client.request("/me");
      playlist = await client.request(`/users/${encodeURIComponent(me.id)}/playlists`, { method: "POST", body: details });
    }
    let itemsPath = "items";
    for (const part of chunk(uris, ITEMS_PER_ADD)) {
      try {
        await client.request(`/playlists/${encodeURIComponent(playlist.id)}/${itemsPath}`, { method: "POST", body: { uris: part } });
      } catch (err) {
        if (itemsPath !== "items" || !(err instanceof SpotifyError) || ![404, 405].includes(err.status)) throw err;
        itemsPath = "tracks";
        await client.request(`/playlists/${encodeURIComponent(playlist.id)}/${itemsPath}`, { method: "POST", body: { uris: part } });
      }
    }
    return { id: playlist.id, url: (playlist.external_urls && playlist.external_urls.spotify) || null, count: uris.length };
  }

  return {
    SpotifyError, SCOPE, POPUP_MARK,
    randomString, challengeFor, redirectUriFor, authorizeUrl, parseCallback, exchangeCode, tokenFrom,
    readToken, writeToken, clearToken, savePending, takePending,
    createClient, chunk, artistOnTrack, pickImage, artistPhotos, createPhotoLoader, savePlaylist
  };
});
