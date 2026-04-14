import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Logging middleware
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
  });

  // API Route: Check if a YouTube channel is live
  app.get("/api/stream/status/youtube/:channelId", async (req, res) => {
    const { channelId } = req.params;
    console.log(`Checking YouTube status for: ${channelId}`);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

      const response = await fetch(`https://www.youtube.com/channel/${channelId}/live`, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
      });
      clearTimeout(timeoutId);
      const text = await response.text();
      
      const isLive = text.includes('{"label":"LIVE"}') || 
                     text.includes('{"label":"WATCHING"}') ||
                     text.includes('"isLive":true');
      
      let videoId = null;
      let thumbnail = null;
      let profilePic = null;

      // Extract profile pic
      const avatarMatch = text.match(/"avatar":{"thumbnails":\[{"url":"([^"]+)"/);
      if (avatarMatch) {
        profilePic = avatarMatch[1].replace(/\\u0026/g, '&');
      }

      if (isLive) {
        const videoIdMatch = text.match(/"videoId":"([^"]+)"/);
        if (videoIdMatch) {
          videoId = videoIdMatch[1];
          thumbnail = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
        }
      }
      
      console.log(`YouTube status for ${channelId}: ${isLive ? 'LIVE' : 'OFFLINE'}`);
      res.json({ isLive, videoId, thumbnail, profilePic });
    } catch (error) {
      console.error("YouTube status check error:", error);
      res.status(500).json({ isLive: false, error: "Failed to check status" });
    }
  });

  // API Route: Check if a Kick streamer is live
  app.get("/api/stream/status/kick/:username", async (req, res) => {
    const { username } = req.params;
    console.log(`Checking Kick status for: ${username}`);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

      const response = await fetch(`https://kick.com/${username}`, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
      });
      clearTimeout(timeoutId);
      const text = await response.text();
      
      const isLive = text.includes('"is_live":true') || text.includes('label="Live"');
      let thumbnail = null;
      let profilePic = null;

      // Extract profile pic
      const profilePicMatch = text.match(/"profile_pic":"([^"]+)"/);
      if (profilePicMatch) {
        profilePic = profilePicMatch[1].replace(/\\u0026/g, '&');
      }

      if (isLive) {
        // Try to find the thumbnail in the page source
        const thumbMatch = text.match(/"thumbnail":{"url":"([^"]+)"/);
        if (thumbMatch) {
          thumbnail = thumbMatch[1].replace(/\\u0026/g, '&');
        }
      }
      
      console.log(`Kick status for ${username}: ${isLive ? 'LIVE' : 'OFFLINE'}`);
      res.json({ isLive, thumbnail, profilePic });
    } catch (error) {
      console.error("Kick status check error:", error);
      res.status(500).json({ isLive: false, error: "Failed to check status" });
    }
  });

  // API Route: Batch check stream statuses
  app.post("/api/stream/status/batch", async (req, res) => {
    const { streamers } = req.body; // Array of { id, type: 'youtube' | 'kick', value: string }
    if (!Array.isArray(streamers)) {
      return res.status(400).json({ error: "Invalid streamers array" });
    }

    console.log(`Batch checking ${streamers.length} streamers`);

    const results = await Promise.all(streamers.map(async (s: any) => {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 8000); // 8s timeout for batch items

        if (s.type === 'youtube') {
          const response = await fetch(`https://www.youtube.com/channel/${s.value}/live`, {
            signal: controller.signal,
            headers: { 'User-Agent': 'Mozilla/5.0' }
          });
          const text = await response.text();
          clearTimeout(timeoutId);
          const isLive = text.includes('{"label":"LIVE"}') || text.includes('{"label":"WATCHING"}') || text.includes('"isLive":true');
          
          let thumbnail = null;
          let profilePic = null;

          const avatarMatch = text.match(/"avatar":{"thumbnails":\[{"url":"([^"]+)"/);
          if (avatarMatch) {
            profilePic = avatarMatch[1].replace(/\\u0026/g, '&');
          }

          if (isLive) {
            const videoIdMatch = text.match(/"videoId":"([^"]+)"/);
            if (videoIdMatch) {
              thumbnail = `https://img.youtube.com/vi/${videoIdMatch[1]}/maxresdefault.jpg`;
            }
          }
          return { id: s.id, isLive, thumbnail, profilePic };
        } else if (s.type === 'kick') {
          const response = await fetch(`https://kick.com/${s.value}`, {
            signal: controller.signal,
            headers: { 'User-Agent': 'Mozilla/5.0' }
          });
          const text = await response.text();
          clearTimeout(timeoutId);
          const isLive = text.includes('"is_live":true') || text.includes('label="Live"');
          
          let thumbnail = null;
          let profilePic = null;

          const profilePicMatch = text.match(/"profile_pic":"([^"]+)"/);
          if (profilePicMatch) {
            profilePic = profilePicMatch[1].replace(/\\u0026/g, '&');
          }

          if (isLive) {
            const thumbMatch = text.match(/"thumbnail":{"url":"([^"]+)"/);
            if (thumbMatch) {
              thumbnail = thumbMatch[1].replace(/\\u0026/g, '&');
            }
          }
          return { id: s.id, isLive, thumbnail, profilePic };
        }
        return { id: s.id, isLive: false };
      } catch (e) {
        return { id: s.id, isLive: false };
      }
    }));

    res.json(results);
  });

  // API Route: Fetch recent YouTube videos for a channel
  app.get("/api/youtube/videos/:channelId", async (req, res) => {
    const { channelId } = req.params;
    console.log(`Fetching videos for: ${channelId}`);
    try {
      const response = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
      const xml = await response.text();
      
      const videoIds = [...xml.matchAll(/<yt:videoId>(.*?)<\/yt:videoId>/g)].map(m => m[1]);
      const titles = [...xml.matchAll(/<title>(.*?)<\/title>/g)].map(m => m[1]).slice(1);
      
      const videos = videoIds.map((id, i) => ({
        id,
        title: titles[i] || "Untitled Video",
        thumbnail: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
        publishedAt: new Date().toISOString()
      }));

      res.json(videos);
    } catch (error) {
      console.error("YouTube videos fetch error:", error);
      res.status(500).json({ error: "Failed to fetch videos" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
