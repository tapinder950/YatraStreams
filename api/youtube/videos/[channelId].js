import { fetchYouTubeVideos } from '../../_lib/stream-data.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const channelId = Array.isArray(req.query.channelId) ? req.query.channelId[0] : req.query.channelId;
  if (!channelId) {
    return res.status(400).json({ error: 'Channel id is required' });
  }

  try {
    const videos = await fetchYouTubeVideos(channelId);
    return res.status(200).json(videos);
  } catch (error) {
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Failed to fetch videos',
    });
  }
}
