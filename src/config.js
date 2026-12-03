// Settings the site owner fills in. Leave spotifyClientId empty and "Log in with Spotify" stays hidden.
//
// To turn login on: register an app at https://developer.spotify.com/dashboard, tick "Web API",
// add the site's address (for example https://jdybeck.github.io/spotify-persona/) as a redirect URI,
// and paste the app's Client ID below. There is no client secret: login uses PKCE.
(function (root) {
  (root.SpotifyPersona = root.SpotifyPersona || {}).config = {
    spotifyClientId: "7da1ef0ea7464316a1255b51e3cb498f",
    // The redirect URI registered in the dashboard. Empty means this page's own address without the
    // query string, hash or "index.html", which is right for GitHub Pages and for a local server.
    spotifyRedirectUri: ""
  };
})(typeof self !== "undefined" ? self : this);
