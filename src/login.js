// The browser side of the optional "Log in with Spotify": the login buttons, the popup hand-off and the
// token for this tab. Nothing here runs unless the site owner has set a client ID in src/config.js.
//
// Login normally runs in a popup, so the analysis on the page survives: the popup comes back to this
// same page with a code, hands it to the page over a BroadcastChannel and closes. When popups are
// blocked on the upload screen, the whole page goes to Spotify and back instead (nothing is lost yet).
// The token lives in sessionStorage: it is gone when the tab closes, and Log out removes it at once.
(function (root) {
  const SP = root.SpotifyPersona;
  const S = SP.spotify;
  const config = SP.config || {};
  const clientId = String(config.spotifyClientId || "").trim();
  const CHANNEL = "spotify-persona:auth";

  const memory = new Map();
  const store = (() => {
    try { const s = root.sessionStorage; s.getItem("x"); return s; } catch {
      return { getItem: k => (memory.has(k) ? memory.get(k) : null), setItem: (k, v) => memory.set(k, String(v)), removeItem: k => memory.delete(k) };
    }
  })();

  const listeners = [];
  let token = null;
  let note = "";
  let busy = false;
  let api = null;

  function redirectUri() {
    return String(config.spotifyRedirectUri || "").trim() || S.redirectUriFor(root.location);
  }

  function setToken(t) {
    const was = Boolean(token);
    token = t;
    api = null;
    if (t) S.writeToken(store, t);
    else S.clearToken(store);
    draw();
    if (was !== Boolean(t)) for (const fn of listeners) fn();
  }

  function currentToken() {
    if (token && token.expiresAt > Date.now()) return token.accessToken;
    return null;
  }

  function expired() {
    if (!token) return;
    note = "Your Spotify login ran out. Log in again to use it.";
    setToken(null);
  }

  /** What the results page can do with Spotify right now, or null when logged out. */
  function connection() {
    if (!currentToken()) return null;
    if (!api) {
      const client = S.createClient({ getToken: currentToken, fetchFn: (...a) => fetch(...a), onAuthError: expired });
      api = {
        photos: S.createPhotoLoader({ client, onError: err => console.warn("Artist photos failed", err) }),
        savePlaylist: details => S.savePlaylist(client, details)
      };
    }
    return api;
  }

  async function finish(callback) {
    const verifier = S.takePending(store, callback.state);
    if (!verifier) return; // Not a login this tab started.
    if (callback.error || !callback.code) {
      note = callback.error === "access_denied" ? "Login cancelled. Nothing was shared." : "Spotify login failed. Try again.";
      draw();
      return;
    }
    busy = true; note = ""; draw();
    try {
      const t = await S.exchangeCode({ code: callback.code, verifier, clientId, redirectUri: redirectUri(), fetchFn: (...a) => fetch(...a) });
      busy = false;
      setToken(t);
    } catch (err) {
      console.warn("Spotify login failed", err);
      busy = false;
      note = "Spotify login failed. If this app is in development mode, your Spotify account has to be added to it first.";
      draw();
    }
  }

  async function login(allowRedirect) {
    if (busy) return;
    // Opened inside the click, or browsers block it; Spotify's address is set once the challenge is ready.
    const popup = root.open("", "spotify-persona-login", "popup,width=480,height=720");
    const verifier = S.randomString(root.crypto, 64);
    const state = S.randomString(root.crypto, 24) + (popup ? S.POPUP_MARK : "");
    S.savePending(store, { state, verifier });
    const url = S.authorizeUrl({ clientId, redirectUri: redirectUri(), challenge: await S.challengeFor(verifier, root.crypto), state });
    if (popup) {
      popup.location.href = url;
      note = "Finish logging in in the Spotify window.";
      draw();
    } else if (allowRedirect) {
      root.location.href = url;
    } else {
      note = "Your browser blocked the login window. Allow pop-ups for this site and try again.";
      draw();
    }
  }

  function logout() {
    note = "Logged out. The token was removed from this tab.";
    setToken(null);
  }

  // Every login box on the page: <div data-spotify-login> with a button and a note inside.
  function draw() {
    for (const box of document.querySelectorAll("[data-spotify-login]")) {
      box.hidden = !clientId;
      if (!clientId) continue;
      const button = box.querySelector("button"), text = box.querySelector("span");
      const on = Boolean(currentToken());
      button.disabled = busy;
      button.textContent = busy ? "Logging in..." : on ? "Log out of Spotify" : "Log in with Spotify";
      button.onclick = () => (on ? logout() : login(box.dataset.redirect === "ok"));
      text.textContent = note || (on
        ? "Logged in. Wrapped shows artist photos, and every playlist button can save straight to your Spotify."
        : "Optional. Adds artist photos to Wrapped and lets you save playlists to your Spotify as private playlists.");
    }
  }

  // Coming back from Spotify: in a popup, hand the code to the page that opened it and close.
  const callback = clientId ? S.parseCallback(root.location.search) : null;
  if (callback) root.history.replaceState(null, "", root.location.pathname + root.location.hash);
  if (callback && callback.popup) {
    SP.isLoginPopup = true;
    const message = { type: "spotify-login", code: callback.code, error: callback.error, state: callback.state };
    try { new BroadcastChannel(CHANNEL).postMessage(message); } catch { /* old browser: opener below */ }
    try { if (root.opener) root.opener.postMessage(message, root.location.origin); } catch { /* opener gone */ }
    document.body.replaceChildren(Object.assign(document.createElement("p"), {
      className: "lede", textContent: "Logged in. You can close this window and go back to Spotify Persona."
    }));
    setTimeout(() => root.close(), 300);
    return;
  }

  const onMessage = data => { if (data && data.type === "spotify-login") finish(data); };
  try { new BroadcastChannel(CHANNEL).onmessage = e => onMessage(e.data); } catch { /* fall back to postMessage */ }
  root.addEventListener("message", e => { if (e.origin === root.location.origin) onMessage(e.data); });

  if (clientId) token = S.readToken(store);
  if (callback) finish(callback);

  SP.login = {
    enabled: Boolean(clientId),
    connection,
    /** Runs fn whenever the user logs in or out (or the login runs out). */
    onChange: fn => listeners.push(fn),
    draw
  };
  document.addEventListener("DOMContentLoaded", draw);
  draw();
})(window);
