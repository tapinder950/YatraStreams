import { checkKickStatus, checkYouTubeStatus } from '../../_lib/stream-data.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { streamers } = req.body || {};
  if (!Array.isArray(streamers)) {
    return res.status(400).json({ error: 'Invalid streamers array' });
  }

  const results = await Promise.all(
    streamers.map(async (streamer) => {
      try {
        if (streamer.type === 'youtube' && streamer.value) {
          const result = await checkYouTubeStatus(streamer.value);
          return {
            id: streamer.id,
            isLive: result.isLive,
            thumbnail: result.thumbnail,
            profilePic: result.profilePic,
          };
        }

        if (streamer.type === 'kick' && streamer.value) {
          const result = await checkKickStatus(streamer.value);
          return {
            id: streamer.id,
            isLive: result.isLive,
            thumbnail: result.thumbnail,
            profilePic: result.profilePic,
          };
        }

        return { id: streamer.id, isLive: false };
      } catch {
        return { id: streamer.id, isLive: false };
      }
    })
  );

  return res.status(200).json(results);
}
