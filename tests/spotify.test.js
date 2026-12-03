const test = require("node:test");
const assert = require("node:assert/strict");
const { webcrypto, createHash } = require("node:crypto");
const S = require("../src/spotify.js");

// An in-memory stand-in for sessionStorage.
function memoryStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), size: () => m.size };
}

const json = (status, body, headers = {}) => ({
  ok: status >= 200 && status < 300, status,
  headers: { get: k => headers[k] ?? null },
  json: async () => body
});

/**
 * A fake Web API. `tracks` maps track ID to its artists, `artists` maps artist ID to images.
 * batch: false answers the batch endpoints with 403, as development-mode apps may get.
 */
function fakeApi({ tracks = {}, artists = {}, batch = true, mePlaylists = true, items = true } = {}) {
  const calls = [];
  const fn = async (url, opts = {}) => {
    const method = opts.method || "GET";
    calls.push({ method, url, body: opts.body ? JSON.parse(opts.body) : undefined, auth: opts.headers && opts.headers.Authorization });
    const u = new URL(url);
    const path = u.pathname.replace("/v1", "");
    const ids = (u.searchParams.get("ids") || "").split(",").filter(Boolean);
    const track = id => (tracks[id] ? { id, artists: tracks[id] } : null);
    const artist = id => (artists[id] ? { id, name: id, images: artists[id] } : null);
    if (path === "/tracks") return batch ? json(200, { tracks: ids.map(track) }) : json(403, {});
    if (path === "/artists") return batch ? json(200, { artists: ids.map(artist) }) : json(403, {});
    let m;
    if ((m = path.match(/^\/tracks\/(.+)$/))) return tracks[m[1]] ? json(200, track(m[1])) : json(404, {});
    if ((m = path.match(/^\/artists\/(.+)$/))) return artists[m[1]] ? json(200, artist(m[1])) : json(404, {});
    if (path === "/me/playlists" && method === "POST") return mePlaylists ? json(201, { id: "pl1", external_urls: { spotify: "https://open.spotify.com/playlist/pl1" } }) : json(404, {});
    if (path === "/me") return json(200, { id: "user 1" });
    if (path === "/users/user%201/playlists" && method === "POST") return json(201, { id: "pl2", external_urls: {} });
    if ((m = path.match(/^\/playlists\/(.+)\/(items|tracks)$/))) return m[2] === "items" && !items ? json(404, {}) : json(201, { snapshot_id: "s" });
    return json(500, {});
  };
  return { fn, calls };
}

const client = (fetchFn, extra = {}) => S.createClient({ getToken: () => "tok", fetchFn, wait: async () => {}, ...extra });

test("randomString is URL-safe and the requested length", () => {
  const s = S.randomString(webcrypto, 64);
  assert.equal(s.length, 64);
  assert.match(s, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(s, S.randomString(webcrypto, 64));
});

test("challengeFor is the base64url SHA-256 of the verifier (RFC 7636 example)", async () => {
  assert.equal(await S.challengeFor("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk", webcrypto), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  const v = S.randomString(webcrypto);
  assert.equal(await S.challengeFor(v, webcrypto), createHash("sha256").update(v).digest("base64url"));
});

test("authorizeUrl asks for a code with PKCE and only the private playlist scope", () => {
  const url = new URL(S.authorizeUrl({ clientId: "cid", redirectUri: "https://x.github.io/app/", challenge: "ch", state: "st" }));
  assert.equal(url.origin + url.pathname, "https://accounts.spotify.com/authorize");
  const q = Object.fromEntries(url.searchParams);
  assert.deepEqual(q, {
    response_type: "code", client_id: "cid", scope: "playlist-modify-private", redirect_uri: "https://x.github.io/app/",
    state: "st", code_challenge_method: "S256", code_challenge: "ch"
  });
});

test("redirectUriFor drops the query, hash and index.html", () => {
  assert.equal(S.redirectUriFor({ origin: "https://a.github.io", pathname: "/spotify-persona/index.html" }), "https://a.github.io/spotify-persona/");
  assert.equal(S.redirectUriFor({ origin: "http://127.0.0.1:3000", pathname: "/" }), "http://127.0.0.1:3000/");
});

test("parseCallback reads code, error and the popup mark, and ignores ordinary visits", () => {
  assert.equal(S.parseCallback(""), null);
  assert.equal(S.parseCallback("?code=abc"), null, "no state, not ours");
  assert.deepEqual(S.parseCallback("?code=abc&state=xyz"), { code: "abc", error: null, state: "xyz", popup: false });
  assert.deepEqual(S.parseCallback("?error=access_denied&state=xyz.p"), { code: null, error: "access_denied", state: "xyz.p", popup: true });
});

test("exchangeCode posts the verifier without a secret and keeps only the access token", async () => {
  let sent;
  const fetchFn = async (url, opts) => { sent = { url, opts }; return json(200, { access_token: "AT", refresh_token: "RT", expires_in: 3600 }); };
  const t = await S.exchangeCode({ code: "c", verifier: "v", clientId: "cid", redirectUri: "https://r/", fetchFn, now: 1000 });
  assert.deepEqual(t, { accessToken: "AT", expiresAt: 1000 + 3540 * 1000 });
  assert.equal(sent.url, "https://accounts.spotify.com/api/token");
  const body = Object.fromEntries(new URLSearchParams(sent.opts.body));
  assert.deepEqual(body, { grant_type: "authorization_code", code: "c", redirect_uri: "https://r/", client_id: "cid", code_verifier: "v" });
  assert.ok(!("client_secret" in body));
  await assert.rejects(S.exchangeCode({ code: "c", verifier: "v", clientId: "cid", redirectUri: "r", fetchFn: async () => json(400, {}) }), { status: 400 });
});

test("tokens and pending logins round-trip through storage, expire, and match their state once", () => {
  const store = memoryStorage();
  S.writeToken(store, { accessToken: "AT", expiresAt: 5000 });
  assert.deepEqual(S.readToken(store, 4000), { accessToken: "AT", expiresAt: 5000 });
  assert.equal(S.readToken(store, 6000), null);
  assert.equal(store.size(), 0, "an expired token is removed");

  S.savePending(store, { state: "s1", verifier: "v1" });
  assert.equal(S.takePending(store, "other"), null);
  assert.equal(S.takePending(store, "s1"), "v1");
  assert.equal(S.takePending(store, "s1"), null, "only once");
});

test("artistOnTrack picks the artist named in the export over a featured one", () => {
  const track = { artists: [{ id: "a1", name: "DJ Snake" }, { id: "a2", name: "Beyoncé" }] };
  assert.equal(S.artistOnTrack(track, "beyonce"), "a2");
  assert.equal(S.artistOnTrack(track, "Somebody Else"), "a1");
  assert.equal(S.artistOnTrack(null, "x"), null);
});

test("pickImage takes the smallest image of at least 300 px, else the biggest", () => {
  const imgs = [{ url: "https://i/640", width: 640 }, { url: "https://i/320", width: 320 }, { url: "https://i/160", width: 160 }];
  assert.equal(S.pickImage(imgs), "https://i/320");
  assert.equal(S.pickImage([{ url: "https://i/160", width: 160 }, { url: "https://i/64", width: 64 }]), "https://i/160");
  assert.equal(S.pickImage([{ url: "http://insecure", width: 640 }]), null);
  assert.equal(S.pickImage(undefined), null);
});

const library = {
  tracks: { t1: [{ id: "a1", name: "Robyn" }], t2: [{ id: "a2", name: "Avicii" }, { id: "a1", name: "Robyn" }], t3: [{ id: "a3", name: "Nobody" }] },
  artists: { a1: [{ url: "https://i/robyn", width: 320 }], a2: [{ url: "https://i/avicii", width: 640 }], a3: [] }
};

test("artistPhotos goes from track IDs to artist IDs to images, batched", async () => {
  const api = fakeApi(library);
  const photos = await S.artistPhotos(client(api.fn), [{ trackId: "t1", name: "Robyn" }, { trackId: "t2", name: "Avicii" }, { trackId: "t3", name: "Nobody" }, { trackId: "gone", name: "X" }]);
  assert.deepEqual(Object.fromEntries(photos), { t1: "https://i/robyn", t2: "https://i/avicii" });
  assert.deepEqual(api.calls.map(c => c.url), [
    "https://api.spotify.com/v1/tracks?ids=t1,t2,t3,gone",
    "https://api.spotify.com/v1/artists?ids=a1,a2,a3"
  ]);
  assert.ok(api.calls.every(c => c.auth === "Bearer tok"));
});

test("artistPhotos asks for at most 50 tracks per call", async () => {
  const api = fakeApi(library);
  const items = Array.from({ length: 120 }, (_, i) => ({ trackId: `x${i}`, name: "X" }));
  await S.artistPhotos(client(api.fn), items);
  const trackCalls = api.calls.filter(c => c.url.includes("/tracks?"));
  assert.deepEqual(trackCalls.map(c => new URL(c.url).searchParams.get("ids").split(",").length), [50, 50, 20]);
});

test("artistPhotos falls back to one call per ID when the batch endpoints are refused", async () => {
  const api = fakeApi({ ...library, batch: false });
  const c = client(api.fn);
  const photos = await S.artistPhotos(c, [{ trackId: "t1", name: "Robyn" }, { trackId: "t2", name: "Avicii" }]);
  assert.deepEqual(Object.fromEntries(photos), { t1: "https://i/robyn", t2: "https://i/avicii" });
  assert.equal(c.batchRefused, true);
  // The refused /artists batch is not even tried once /tracks was refused.
  assert.deepEqual(api.calls.map(c => c.url.replace("https://api.spotify.com/v1", "")), ["/tracks?ids=t1,t2", "/tracks/t1", "/tracks/t2", "/artists/a1", "/artists/a2"]);
});

test("the client waits out rate limits and reports an expired login", async () => {
  let n = 0;
  const waits = [];
  const fetchFn = async () => (++n === 1 ? json(429, {}, { "Retry-After": "2" }) : json(200, { ok: 1 }));
  assert.deepEqual(await S.createClient({ getToken: () => "t", fetchFn, wait: async ms => waits.push(ms) }).request("/me"), { ok: 1 });
  assert.deepEqual(waits, [2000]);

  let expired = 0;
  const c = S.createClient({ getToken: () => "t", fetchFn: async () => json(401, {}), onAuthError: () => expired++ });
  await assert.rejects(c.request("/me"), { status: 401 });
  const none = S.createClient({ getToken: () => null, fetchFn: async () => assert.fail("no request without a token"), onAuthError: () => expired++ });
  await assert.rejects(none.request("/me"), { status: 401 });
  assert.equal(expired, 2);
});

test("createPhotoLoader batches gets from one tick and asks once per artist", async () => {
  const api = fakeApi(library);
  let flush;
  const loader = S.createPhotoLoader({ client: client(api.fn), schedule: fn => { flush = fn; } });
  const a = loader.get("t1", "Robyn"), b = loader.get("t2", "Avicii"), again = loader.get("t1", "Robyn");
  assert.equal(a, again);
  assert.equal(await loader.get(null, "x"), null);
  await flush();
  assert.equal(await a, "https://i/robyn");
  assert.equal(await b, "https://i/avicii");
  assert.equal(api.calls.length, 2);
});

test("createPhotoLoader resolves null and reports when Spotify fails", async () => {
  const errors = [];
  const fetchFn = async () => json(500, {});
  let flush;
  const loader = S.createPhotoLoader({ client: client(fetchFn), schedule: fn => { flush = fn; }, onError: e => errors.push(e.status) });
  const p = loader.get("t1", "Robyn");
  await flush();
  assert.equal(await p, null);
  assert.deepEqual(errors, [500]);
});

test("savePlaylist creates a private playlist and adds songs 100 at a time", async () => {
  const api = fakeApi();
  const uris = Array.from({ length: 230 }, (_, i) => `spotify:track:t${i}`);
  const saved = await S.savePlaylist(client(api.fn), { name: "Top 50 · Spotify Persona", description: "d", uris });
  assert.deepEqual(saved, { id: "pl1", url: "https://open.spotify.com/playlist/pl1", count: 230 });
  assert.deepEqual(api.calls[0], { method: "POST", url: "https://api.spotify.com/v1/me/playlists", body: { name: "Top 50 · Spotify Persona", description: "d", public: false }, auth: "Bearer tok" });
  const adds = api.calls.slice(1);
  assert.ok(adds.every(c => c.url === "https://api.spotify.com/v1/playlists/pl1/items" && c.method === "POST"));
  assert.deepEqual(adds.map(c => c.body.uris.length), [100, 100, 30]);
  assert.deepEqual(adds.flatMap(c => c.body.uris), uris, "in order");
});

test("savePlaylist falls back to the older user and tracks endpoints", async () => {
  const api = fakeApi({ mePlaylists: false, items: false });
  const saved = await S.savePlaylist(client(api.fn), { name: "N", uris: ["spotify:track:a"] });
  assert.equal(saved.id, "pl2");
  assert.deepEqual(api.calls.map(c => `${c.method} ${c.url.replace("https://api.spotify.com/v1", "")}`), [
    "POST /me/playlists", "GET /me", "POST /users/user%201/playlists", "POST /playlists/pl2/items", "POST /playlists/pl2/tracks"
  ]);
});

test("savePlaylist passes on a refusal instead of guessing", async () => {
  await assert.rejects(S.savePlaylist(client(async () => json(403, {})), { name: "N", uris: ["spotify:track:a"] }), { status: 403 });
});
