export interface Streamer {
  id: string;
  name: string;
  characterName: string;
  youtubeId?: string;
  twitchId?: string;
  kickId?: string;
  profilePic?: string;
  bio?: string;
  isLive?: boolean;
  liveThumbnail?: string;
  platform?: 'youtube' | 'twitch' | 'kick';
  lastLiveAt?: string | null;
}

export interface ServerEvent {
  id: string;
  title: string;
  description?: string;
  date: string;
  imageUrl?: string;
  type?: 'event' | 'highlight';
}

export interface HistoryItem {
  streamerId: string;
  timestamp: number;
}

export interface UserProfile {
  id: string;
  email: string;
  role: 'admin' | 'user';
  favorites?: string[];
  history?: HistoryItem[];
}

export const COLORS = {
  primary: '#F2C230', // Signature gold
  secondary: '#B72A1D', // Deep ember red
  accent: '#FF9B2F', // Warm orange glow
  bg: '#090506', // Near-black background
  card: '#181012', // Tinted dark card
  text: '#FFFFFF',
  textMuted: '#A1A1AA',
};
