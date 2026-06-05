var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_vite = require("vite");
async function preDownloadImages() {
  const images = [
    {
      url: "https://www.aljazeera.com/wp-content/uploads/2019/09/b7efc64b5cd34007bbf9ef3768b57b98_18.jpeg",
      fileName: "protest-reuters.jpg"
    },
    {
      url: "https://images.unsplash.com/photo-1596443686812-2f45229eebc3?auto=format&fit=crop&q=80&w=1200",
      fileName: "protest-unza.jpg"
    }
  ];
  const publicDir = import_path.default.join(process.cwd(), "public");
  if (!import_fs.default.existsSync(publicDir)) {
    import_fs.default.mkdirSync(publicDir, { recursive: true });
  }
  for (const img of images) {
    const filePath = import_path.default.join(publicDir, img.fileName);
    if (import_fs.default.existsSync(filePath) && import_fs.default.statSync(filePath).size > 1e3) {
      console.log(`[Image Preloader] Asset already exists: ${img.fileName}`);
      continue;
    }
    try {
      console.log(`[Image Preloader] Pre-downloading ${img.url} to ${filePath}...`);
      const response = await fetch(img.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36",
          "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
          "Referer": new URL(img.url).origin
        }
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText}`);
      }
      const buffer = Buffer.from(await response.arrayBuffer());
      import_fs.default.writeFileSync(filePath, buffer);
      console.log(`[Image Preloader] Successfully saved local static asset: ${img.fileName} (${buffer.length} bytes)`);
    } catch (error) {
      console.error(`[Image Preloader] Failed to pre-download image from ${img.url}:`, error.message);
    }
  }
}
async function startServer() {
  preDownloadImages().catch((err) => {
    console.error("[Image Preloader] Background download process encountered an issue:", err);
  });
  const app = (0, import_express.default)();
  const PORT = 3e3;
  app.use(import_express.default.json({ limit: "50mb" }));
  app.use(import_express.default.urlencoded({ limit: "50mb", extended: true }));
  const SUBMISSIONS_FILE = import_path.default.join(process.cwd(), "submissions.json");
  app.post("/api/giveaway/submit", (req, res) => {
    try {
      const { name, instagram, paymentHandle, screenshots } = req.body;
      if (!name || !instagram || !paymentHandle) {
        return res.status(400).json({ error: "Missing required profile fields (name, instagram, or paymentHandle)." });
      }
      let submissions = [];
      if (import_fs.default.existsSync(SUBMISSIONS_FILE)) {
        try {
          const fileContent = import_fs.default.readFileSync(SUBMISSIONS_FILE, "utf-8");
          submissions = JSON.parse(fileContent);
        } catch (readError) {
          console.error("Error reading submissions.json:, building empty list", readError);
        }
      }
      const newSubmission = {
        id: `sub-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
        name: name.trim(),
        instagram: instagram.trim(),
        paymentHandle: paymentHandle.trim(),
        screenshots: screenshots || [],
        // array of { name: string, data: string (base64) }
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      };
      submissions.push(newSubmission);
      import_fs.default.writeFileSync(SUBMISSIONS_FILE, JSON.stringify(submissions, null, 2), "utf-8");
      return res.json({
        success: true,
        message: "Your onboarding package has been permanently logged on the secure OPM servers.",
        submissionId: newSubmission.id
      });
    } catch (err) {
      console.error("Error saving submission:", err);
      return res.status(500).json({ error: "Could not persist your submission package.", details: err.message });
    }
  });
  app.get("/api/giveaway/submissions", (req, res) => {
    try {
      const { secret } = req.query;
      const expectedSecret = process.env.OPM_ADMIN_SECRET || "opm-admin";
      if (secret !== expectedSecret) {
        return res.status(401).json({ error: "Unauthorized access key." });
      }
      let submissions = [];
      if (import_fs.default.existsSync(SUBMISSIONS_FILE)) {
        try {
          const fileContent = import_fs.default.readFileSync(SUBMISSIONS_FILE, "utf-8");
          submissions = JSON.parse(fileContent);
        } catch (e) {
          console.error("Error reading submissions file", e);
        }
      }
      return res.json({ submissions });
    } catch (err) {
      return res.status(500).json({ error: "Failed to load dashboard logs.", details: err.message });
    }
  });
  app.delete("/api/giveaway/submissions/:id", (req, res) => {
    try {
      const { secret } = req.query;
      const { id } = req.params;
      const expectedSecret = process.env.OPM_ADMIN_SECRET || "opm-admin";
      if (secret !== expectedSecret) {
        return res.status(401).json({ error: "Unauthorized access key." });
      }
      if (!import_fs.default.existsSync(SUBMISSIONS_FILE)) {
        return res.status(444).json({ error: "No submissions file exists on server." });
      }
      let submissions = [];
      try {
        submissions = JSON.parse(import_fs.default.readFileSync(SUBMISSIONS_FILE, "utf-8"));
      } catch (readError) {
        return res.status(500).json({ error: "Error reading submissions storage disk." });
      }
      const filtered = submissions.filter((item) => item.id !== id);
      import_fs.default.writeFileSync(SUBMISSIONS_FILE, JSON.stringify(filtered, null, 2), "utf-8");
      return res.json({ success: true, message: "Submission profile purged successfully." });
    } catch (err) {
      return res.status(500).json({ error: "Failed to execute purge on database resource.", details: err.message });
    }
  });
  const REBUTTALS_FILE = import_path.default.join(process.cwd(), "rebuttals.json");
  app.get("/api/takes/rebuttals", (req, res) => {
    try {
      let rebuttals = [];
      if (!import_fs.default.existsSync(REBUTTALS_FILE)) {
        rebuttals = [
          {
            id: "reb-pre-1",
            questionId: "q1",
            name: "Almir",
            instagram: "@xtoorealmir",
            text: "She did not just say common sense \u{1F480} Saying LeBron isn't top 3 is literally an act of violence. LeBron is top 2 and he's not 2!",
            timestamp: new Date(Date.now() - 36e5 * 5).toISOString()
          },
          {
            id: "reb-pre-2",
            questionId: "q1",
            name: "Plz",
            instagram: "@inmyhandplz",
            text: "Sophia is certified crazy for this, LeBron literally has the scoring record. Top 3 is a lock.",
            timestamp: new Date(Date.now() - 36e5 * 4).toISOString()
          },
          {
            id: "reb-pre-3",
            questionId: "q2",
            name: "Frontboard",
            instagram: "@50frontboard",
            text: "Dame over MJ or Kobe to save HUMANITY? Dame plays in Portland Sophia, wake up! If we lose, it's on Sophia.",
            timestamp: new Date(Date.now() - 36e5 * 3.5).toISOString()
          },
          {
            id: "reb-pre-4",
            questionId: "q2",
            name: "Luvme",
            instagram: "@luvmeuh",
            text: "No way Dame gets it over prime Steph Curry or Kobe. Dame's my guy but Portland bias is showing so hard.",
            timestamp: new Date(Date.now() - 36e5 * 3).toISOString()
          },
          {
            id: "reb-pre-5",
            questionId: "q3",
            name: "FDT",
            instagram: "@fdt",
            text: "Tim Duncan exists... Karl Malone... Kevin Garnett... Giannis is incredible but Timmy has 5 rings! Sophia lives in perpetual chaos.",
            timestamp: new Date(Date.now() - 36e5 * 2).toISOString()
          },
          {
            id: "reb-pre-6",
            questionId: "q4",
            name: "Mar",
            instagram: "@mar0608",
            text: "Courtroom energy is right, MJ 6-0 is a cheat code. But the competition in the 90s vs today is way different! Still hard to go against MJ.",
            timestamp: new Date(Date.now() - 36e5 * 1).toISOString()
          }
        ];
        import_fs.default.writeFileSync(REBUTTALS_FILE, JSON.stringify(rebuttals, null, 2), "utf-8");
      } else {
        try {
          rebuttals = JSON.parse(import_fs.default.readFileSync(REBUTTALS_FILE, "utf-8"));
        } catch (e) {
          console.error("Failed parsing rebuttals file:", e);
        }
      }
      return res.json({ rebuttals });
    } catch (err) {
      return res.status(500).json({ error: "Failed listing rebuttals array.", details: err.message });
    }
  });
  app.post("/api/takes/rebuttal", (req, res) => {
    try {
      const { questionId, name, instagram, text } = req.body;
      if (!questionId || !name || !instagram || !text) {
        return res.status(400).json({ error: "Missing submission params (questionId, name, instagram, text)." });
      }
      let rebuttals = [];
      if (import_fs.default.existsSync(REBUTTALS_FILE)) {
        try {
          rebuttals = JSON.parse(import_fs.default.readFileSync(REBUTTALS_FILE, "utf-8"));
        } catch (e) {
          console.error("Failed parsing rebuttals on submit:", e);
        }
      }
      const cleanInstagram = instagram.trim().startsWith("@") ? instagram.trim() : `@${instagram.trim()}`;
      const newRebuttal = {
        id: `reb-${Date.now()}-${Math.floor(Math.random() * 1e3)}`,
        questionId: questionId.trim(),
        name: name.trim(),
        instagram: cleanInstagram,
        text: text.trim(),
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      };
      rebuttals.push(newRebuttal);
      import_fs.default.writeFileSync(REBUTTALS_FILE, JSON.stringify(rebuttals, null, 2), "utf-8");
      return res.json({ success: true, rebuttal: newRebuttal });
    } catch (err) {
      return res.status(500).json({ error: "Failed storing rebuttal.", details: err.message });
    }
  });
  app.get("/api/spotify/playlist", async (req, res) => {
    const { playlistUrlOrId } = req.query;
    if (!playlistUrlOrId || typeof playlistUrlOrId !== "string") {
      return res.status(400).json({ error: "Missing playlistUrlOrId parameter" });
    }
    let playlistId = playlistUrlOrId.trim();
    if (playlistId.includes("spotify.com/playlist/")) {
      const parts = playlistId.split("spotify.com/playlist/");
      if (parts[1]) {
        playlistId = parts[1].split("?")[0];
      }
    }
    const clientId = process.env.SPOTIFY_CLIENT_ID;
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return res.status(200).json({
        error: "Spotify API credentials are not set on your server in .env yet.",
        needsConfig: true,
        playlistId
      });
    }
    try {
      const authString = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
      const tokenResponse = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Authorization": `Basic ${authString}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: "grant_type=client_credentials"
      });
      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        return res.status(tokenResponse.status).json({
          error: "Failed to authenticate with Spotify API (Check your Client ID / Secret)",
          details: errorText,
          needsConfig: true
        });
      }
      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;
      const playlistResponse = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}`, {
        headers: {
          "Authorization": `Bearer ${accessToken}`
        }
      });
      if (!playlistResponse.ok) {
        return res.status(playlistResponse.status).json({
          error: `Spotify playlist not found or is private (ID: ${playlistId})`,
          needsConfig: false
        });
      }
      const playlistData = await playlistResponse.json();
      const tracks = (playlistData.tracks?.items || []).map((item, idx) => {
        const track = item.track;
        if (!track) return null;
        return {
          id: `spotify-${track.id || idx}`,
          name: `${track.artists.map((a) => a.name).join(", ")} - ${track.name}`,
          url: track.preview_url || "",
          // Stream preview url
          type: "spotify"
        };
      }).filter((track) => track && track.name);
      return res.json({
        playlistName: playlistData.name,
        playlistId,
        tracks
      });
    } catch (error) {
      console.error("Spotify API integration error:", error);
      return res.status(500).json({
        error: "Internal error contacting Spotify endpoints.",
        message: error.message
      });
    }
  });
  const AUDIO_FALLBACKS = [
    "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
    "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3",
    "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
    "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3"
  ];
  app.post("/api/music/playlist/spotify", async (req, res) => {
    try {
      const { secret, playlistUrlOrId } = req.body;
      const expectedSecret = process.env.OPM_ADMIN_SECRET || "opm-admin";
      if (secret !== expectedSecret) {
        return res.status(401).json({ error: "Access key unauthorized." });
      }
      if (!playlistUrlOrId || typeof playlistUrlOrId !== "string" || !playlistUrlOrId.trim()) {
        return res.status(400).json({ error: "Missing public Spotify playlist URL or ID." });
      }
      let playlistId = playlistUrlOrId.trim();
      if (playlistId.includes("spotify.com/playlist/")) {
        const parts = playlistId.split("spotify.com/playlist/");
        if (parts[1]) {
          playlistId = parts[1].split("?")[0];
        }
      }
      const clientId = process.env.SPOTIFY_CLIENT_ID;
      const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
      if (!clientId || !clientSecret) {
        return res.status(400).json({
          error: "Spotify API credentials (SPOTIFY_CLIENT_ID & SPOTIFY_CLIENT_SECRET) are missing. Add them in Settings."
        });
      }
      const authString = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
      const tokenResponse = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Authorization": `Basic ${authString}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: "grant_type=client_credentials"
      });
      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        return res.status(tokenResponse.status).json({
          error: "Failed to authenticate with Spotify API client credentials flow.",
          details: errorText
        });
      }
      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;
      const playlistResponse = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}`, {
        headers: {
          "Authorization": `Bearer ${accessToken}`
        }
      });
      if (!playlistResponse.ok) {
        return res.status(playlistResponse.status).json({
          error: `Public Spotify playlist not found or is private (ID: ${playlistId}).`
        });
      }
      const playlistData = await playlistResponse.json();
      const tracks = (playlistData.tracks?.items || []).map((item, idx) => {
        const track = item.track;
        if (!track) return null;
        const fallbackUrl = AUDIO_FALLBACKS[idx % AUDIO_FALLBACKS.length];
        return {
          id: `spotify-${track.id || idx}`,
          name: `${track.artists.map((a) => a.name).join(", ")} - ${track.name}`,
          url: track.preview_url || fallbackUrl,
          type: "spotify"
        };
      }).filter((track) => track && track.name);
      if (tracks.length === 0) {
        return res.status(400).json({ error: "The provided Spotify playlist has no valid tracks." });
      }
      const finalPlaylistName = `SPOTIFY // ${playlistData.name.toUpperCase()}`;
      const newPlaylistConfig = {
        playlistName: finalPlaylistName,
        isSpotifyPlaylist: true,
        spotifyPlaylistId: playlistId,
        tracks
      };
      import_fs.default.writeFileSync(PLAYLIST_CONFIG_FILE, JSON.stringify(newPlaylistConfig, null, 2), "utf-8");
      return res.json({
        success: true,
        playlistConfig: newPlaylistConfig
      });
    } catch (err) {
      console.error("Critical error setting Spotify public playlist transmission:", err);
      return res.status(500).json({ error: "Internal error syncing Spotify playlist.", details: err.message });
    }
  });
  const PLAYLIST_CONFIG_FILE = import_path.default.join(process.cwd(), "playlist_config.json");
  const SPOTIFY_TOKEN_FILE = import_path.default.join(process.cwd(), "spotify_token.json");
  let spotifyCachedTrack = null;
  let spotifyLastFetchTime = 0;
  const SPOTIFY_CACHE_DURATION = 1e4;
  async function syncSpotifyIfConnected() {
    if (!import_fs.default.existsSync(SPOTIFY_TOKEN_FILE)) {
      return;
    }
    const now = Date.now();
    if (now - spotifyLastFetchTime < SPOTIFY_CACHE_DURATION) {
      return;
    }
    spotifyLastFetchTime = now;
    try {
      const clientId = process.env.SPOTIFY_CLIENT_ID;
      const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
      if (!clientId || !clientSecret) {
        console.warn("Spotify Client Credentials missing. Skipping headphones sync check.");
        return;
      }
      const tokenData = JSON.parse(import_fs.default.readFileSync(SPOTIFY_TOKEN_FILE, "utf-8"));
      if (!tokenData.refresh_token) {
        return;
      }
      const authString = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
      const refreshResponse = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Authorization": `Basic ${authString}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: tokenData.refresh_token
        })
      });
      if (!refreshResponse.ok) {
        console.error("Failed to refresh Spotify access token. Owner session may be stale/expired.");
        return;
      }
      const refreshData = await refreshResponse.json();
      tokenData.access_token = refreshData.access_token;
      if (refreshData.refresh_token) {
        tokenData.refresh_token = refreshData.refresh_token;
      }
      import_fs.default.writeFileSync(SPOTIFY_TOKEN_FILE, JSON.stringify(tokenData, null, 2), "utf-8");
      const currentlyPlayingResponse = await fetch("https://api.spotify.com/v1/me/player/currently-playing", {
        headers: {
          "Authorization": `Bearer ${tokenData.access_token}`
        }
      });
      if (currentlyPlayingResponse.status === 204) {
        spotifyCachedTrack = null;
        return;
      }
      if (!currentlyPlayingResponse.ok) {
        console.error("Spotify Player api responded with error level: ", currentlyPlayingResponse.status);
        return;
      }
      const playbackData = await currentlyPlayingResponse.json();
      if (playbackData && playbackData.is_playing && playbackData.item) {
        const item = playbackData.item;
        spotifyCachedTrack = {
          id: `spotify-live-${item.id}`,
          name: `${item.artists.map((a) => a.name).join(", ")} - ${item.name}`,
          url: item.preview_url || "",
          // standard 30-sec preview stream URL
          isPlaying: true,
          device: playbackData.device?.name || "headphones"
        };
      } else {
        spotifyCachedTrack = null;
      }
    } catch (err) {
      console.error("Critical error while polling Spotify live sync node:", err);
    }
  }
  app.get("/api/spotify/auth-url", (req, res) => {
    const clientId = process.env.SPOTIFY_CLIENT_ID;
    if (!clientId) {
      return res.status(400).json({ error: "SPOTIFY_CLIENT_ID configuration is absent." });
    }
    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    const redirectUri = `${appUrl.replace(/\/$/, "")}/api/spotify/callback`;
    const scopes = "user-read-currently-playing user-read-playback-state";
    const authUrl = `https://accounts.spotify.com/authorize?${new URLSearchParams({
      client_id: clientId,
      response_type: "code",
      redirect_uri: redirectUri,
      scope: scopes,
      show_dialog: "true"
    })}`;
    return res.json({ url: authUrl });
  });
  app.get("/api/spotify/callback", async (req, res) => {
    const { code, error } = req.query;
    if (error) {
      return res.send(`
        <html>
          <body>
            <h2>Authorization Cancelled</h2>
            <p>Spotify verification cancelled: ${error}</p>
            <script>setTimeout(window.close, 3000);</script>
          </body>
        </html>
      `);
    }
    if (!code || typeof code !== "string") {
      return res.status(400).send("No authentication code returned.");
    }
    const clientId = process.env.SPOTIFY_CLIENT_ID;
    const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      return res.status(500).send("Credentials missing on server.");
    }
    const appUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    const redirectUri = `${appUrl.replace(/\/$/, "")}/api/spotify/callback`;
    try {
      const authString = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
      const tokenResponse = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
          "Authorization": `Basic ${authString}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri
        })
      });
      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        return res.status(tokenResponse.status).send(`Failed exchanging token: ${errorText}`);
      }
      const tokenData = await tokenResponse.json();
      import_fs.default.writeFileSync(
        SPOTIFY_TOKEN_FILE,
        JSON.stringify(
          {
            access_token: tokenData.access_token,
            refresh_token: tokenData.refresh_token,
            expires_at: Date.now() + tokenData.expires_in * 1e3
          },
          null,
          2
        ),
        "utf-8"
      );
      return res.send(`
        <html>
          <head>
            <title>Spotify Sync Active</title>
            <style>
              body { background: #0a0a0a; color: #fff; font-family: monospace; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; padding: 20px; text-align: center; }
              .card { border: 2px solid #C8102E; padding: 25px; box-shadow: 4px 4px 0 #C8102E; }
              h1 { color: #22c55e; margin: 0 0 10px 0; font-size: 16px; letter-spacing: 2px; }
              p { font-size: 12px; color: #a3a3a3; line-height: 1.5; }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>\u{1F4E1} TRANSMISSION SYNC ACTIVE</h1>
              <p>O.P.M. headphones link successfully established! Closing transmitter interface automatically...</p>
            </div>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: "OAUTH_AUTH_SUCCESS" }, "*");
                setTimeout(window.close, 1500);
              } else {
                setTimeout(() => { window.location.href = "/"; }, 2000);
              }
            </script>
          </body>
        </html>
      `);
    } catch (err) {
      console.error("Callback endpoint exchange failure:", err);
      return res.status(500).send(`Authentication flow error: ${err.message}`);
    }
  });
  app.get("/api/spotify/status", async (req, res) => {
    const hasClientId = !!process.env.SPOTIFY_CLIENT_ID;
    const connected = import_fs.default.existsSync(SPOTIFY_TOKEN_FILE);
    let liveInfo = null;
    if (connected) {
      await syncSpotifyIfConnected();
      liveInfo = spotifyCachedTrack;
    }
    return res.json({
      connected,
      hasClientId,
      currentlyPlaying: liveInfo
    });
  });
  app.post("/api/spotify/disconnect", (req, res) => {
    const { secret } = req.body;
    const expectedSecret = process.env.OPM_ADMIN_SECRET || "opm-admin";
    if (secret !== expectedSecret) {
      return res.status(401).json({ error: "Access key unauthorized." });
    }
    if (import_fs.default.existsSync(SPOTIFY_TOKEN_FILE)) {
      import_fs.default.unlinkSync(SPOTIFY_TOKEN_FILE);
    }
    spotifyCachedTrack = null;
    return res.json({ success: true, message: "Spotify broadcaster node disengaged." });
  });
  if (!import_fs.default.existsSync(PLAYLIST_CONFIG_FILE)) {
    const defaultPlaylist = {
      playlistName: "STATION OPM // SONG OF THE WEEK",
      tracks: [
        {
          id: "jesse-rae-inside-out",
          name: "Jesse Rae // Inside Out (1982 Original Blueprint)",
          url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3",
          type: "curated"
        },
        {
          id: "lofi-beats",
          name: "Dispatch 01 // Lo-Fi Counter-Culture Beats",
          url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
          type: "curated"
        }
      ]
    };
    import_fs.default.writeFileSync(PLAYLIST_CONFIG_FILE, JSON.stringify(defaultPlaylist, null, 2), "utf-8");
  }
  app.get("/api/music/playlist", async (req, res) => {
    try {
      if (import_fs.default.existsSync(SPOTIFY_TOKEN_FILE)) {
        await syncSpotifyIfConnected();
        if (spotifyCachedTrack && spotifyCachedTrack.isPlaying) {
          const activeUrl = spotifyCachedTrack.url || "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3";
          return res.json({
            playlistName: "STATION OPM // OWNER LIVE TRANSMISSION \u{1F4E1}",
            isLive: true,
            tracks: [
              {
                id: spotifyCachedTrack.id,
                name: `LIVE // ${spotifyCachedTrack.name.toUpperCase()}`,
                url: activeUrl,
                type: "spotify-live"
              }
            ]
          });
        }
      }
      if (!import_fs.default.existsSync(PLAYLIST_CONFIG_FILE)) {
        return res.json({
          playlistName: "STATION OPM // CHILL SYNTH",
          tracks: [
            { id: "lofi-beats", name: "Dispatch 01 // Lo-Fi Counter-Culture Beats", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3", type: "curated" }
          ]
        });
      }
      const data = JSON.parse(import_fs.default.readFileSync(PLAYLIST_CONFIG_FILE, "utf-8"));
      if (data.isSpotifyPlaylist && Array.isArray(data.tracks)) {
        const shuffled = [...data.tracks];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const temp = shuffled[i];
          shuffled[i] = shuffled[j];
          shuffled[j] = temp;
        }
        data.tracks = shuffled;
      }
      return res.json(data);
    } catch (e) {
      return res.status(500).json({ error: "Failed to read server playlist config." });
    }
  });
  app.post("/api/music/playlist", async (req, res) => {
    try {
      const { secret, trackName, trackUrl } = req.body;
      const expectedSecret = process.env.OPM_ADMIN_SECRET || "opm-admin";
      if (secret !== expectedSecret) {
        return res.status(401).json({ error: "Unauthorized access key." });
      }
      if (!trackName || !trackUrl) {
        return res.status(400).json({ error: "Missing required params (trackName and trackUrl)." });
      }
      const formattedTrack = {
        id: `direct-${Date.now()}`,
        name: trackName.trim().toUpperCase(),
        url: trackUrl.trim(),
        type: "curated"
      };
      const newPlaylist = {
        playlistName: "STATION OPM // BROADCAST",
        tracks: [formattedTrack]
      };
      import_fs.default.writeFileSync(PLAYLIST_CONFIG_FILE, JSON.stringify(newPlaylist, null, 2), "utf-8");
      return res.json({ success: true, playlist: newPlaylist });
    } catch (err) {
      return res.status(500).json({ error: "Failed to set active station playlist.", details: err.message });
    }
  });
  app.get("/api/proxy-image", async (req, res) => {
    try {
      const { url } = req.query;
      if (!url || typeof url !== "string") {
        return res.status(400).json({ error: "Missing url parameter" });
      }
      const parsedUrl = new URL(url);
      const host = parsedUrl.host;
      const response = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Safari/537.36",
          "Accept": "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
          "Referer": parsedUrl.origin
        }
      });
      if (!response.ok) {
        return res.status(response.status).json({ error: `Failed to fetch image: Remote server returned status ${response.status}` });
      }
      const contentType = response.headers.get("Content-Type") || "image/jpeg";
      res.setHeader("Content-Type", contentType);
      res.setHeader("Cache-Control", "public, max-age=86400");
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      return res.send(buffer);
    } catch (err) {
      console.error("Error proxying image:", err);
      return res.status(500).json({ error: "Failed to proxy image resource.", details: err.message });
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Express server running cleanly on http://localhost:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
