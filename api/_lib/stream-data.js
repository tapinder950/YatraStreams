const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36';

const withTimeout = async (factory, timeoutMs = 10000) => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    return await factory(controller.signal);
  } finally {
    clearTimeout(timeoutId);
  }
};

const fetchText = async (url, timeoutMs = 10000) =>
  withTimeout(async (signal) => {
    const response = await fetch(url, {
      signal,
      headers: {
        'User-Agent': USER_AGENT,
      },
    });

    if (!response.ok) {
      throw new Error(`Upstream request failed with ${response.status}`);
    }

    return response.text();
  }, timeoutMs);

const decodeEscapedUrl = (value) => value?.replace(/\\u0026/g, '&') || null;

export const checkYouTubeStatus = async (channelId) => {
  const text = await fetchText(`https://www.youtube.com/channel/${channelId}/live`);
  const isLive =
    text.includes('{"label":"LIVE"}') ||
    text.includes('{"label":"WATCHING"}') ||
    text.includes('"isLive":true');

  const avatarMatch = text.match(/"avatar":{"thumbnails":\[{"url":"([^"]+)"/);
  const profilePic = decodeEscapedUrl(avatarMatch?.[1]);

  let videoId = null;
  let thumbnail = null;

  if (isLive) {
    const videoIdMatch = text.match(/"videoId":"([^"]+)"/);
    videoId = videoIdMatch?.[1] || null;
    thumbnail = videoId ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg` : null;
  }

  return { isLive, videoId, thumbnail, profilePic };
};

export const checkKickStatus = async (username) => {
  const text = await fetchText(`https://kick.com/${username}`);
  const isLive = text.includes('"is_live":true') || text.includes('label="Live"');

  const profilePicMatch = text.match(/"profile_pic":"([^"]+)"/);
  const profilePic = decodeEscapedUrl(profilePicMatch?.[1]);

  let thumbnail = null;
  if (isLive) {
    const thumbMatch = text.match(/"thumbnail":{"url":"([^"]+)"/);
    thumbnail = decodeEscapedUrl(thumbMatch?.[1]);
  }

  return { isLive, thumbnail, profilePic };
};

export const fetchYouTubeVideos = async (channelId) => {
  const xml = await fetchText(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
  const videoIds = [...xml.matchAll(/<yt:videoId>(.*?)<\/yt:videoId>/g)].map((match) => match[1]);
  const titles = [...xml.matchAll(/<title>(.*?)<\/title>/g)].map((match) => match[1]).slice(1);

  return videoIds.map((id, index) => ({
    id,
    title: titles[index] || 'Untitled Video',
    thumbnail: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
    publishedAt: new Date().toISOString(),
  }));
};
