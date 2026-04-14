import { createClient, type RealtimeChannel, type User } from '@supabase/supabase-js';
import type { HistoryItem, ServerEvent, Streamer, UserProfile } from '../types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://example.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'example-anon-key';

export const hasSupabaseConfig = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
);

export const ADMIN_EMAILS = new Set([
  'admin@test.com',
]);

export const isAdminEmail = (email?: string | null) => Boolean(email && ADMIN_EMAILS.has(email.toLowerCase()));

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
  },
});

type StreamerRow = {
  id: string;
  name: string;
  character_name: string;
  youtube_id: string | null;
  twitch_id: string | null;
  kick_id: string | null;
  profile_pic: string | null;
  bio: string | null;
  is_live: boolean | null;
  platform: 'youtube' | 'twitch' | 'kick' | null;
  last_live_at: string | null;
};

type EventRow = {
  id: string;
  title: string;
  description: string | null;
  date: string;
  image_url: string | null;
  type: 'event' | 'highlight' | null;
};

type UserProfileRow = {
  id: string;
  email: string;
  role: 'admin' | 'user';
  favorites: string[] | null;
  history: HistoryItem[] | null;
  created_at?: string;
  updated_at?: string;
};

const ensureConfigured = () => {
  if (!hasSupabaseConfig) {
    throw new Error('Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
  }
};

const normalizeRole = (email?: string | null, role?: 'admin' | 'user' | null) =>
  isAdminEmail(email) ? 'admin' : role || 'user';

const mapStreamer = (row: StreamerRow): Streamer => ({
  id: row.id,
  name: row.name,
  characterName: row.character_name,
  youtubeId: row.youtube_id || undefined,
  twitchId: row.twitch_id || undefined,
  kickId: row.kick_id || undefined,
  profilePic: row.profile_pic || undefined,
  bio: row.bio || undefined,
  isLive: row.is_live || false,
  platform: row.platform || undefined,
  lastLiveAt: row.last_live_at,
});

const mapEvent = (row: EventRow): ServerEvent => ({
  id: row.id,
  title: row.title,
  description: row.description || undefined,
  date: row.date,
  imageUrl: row.image_url || undefined,
  type: row.type || 'event',
});

const mapUserProfile = (row: UserProfileRow): UserProfile => ({
  id: row.id,
  email: row.email,
  role: normalizeRole(row.email, row.role),
  favorites: row.favorites || [],
  history: row.history || [],
});

const cleanText = (value?: string | null) => {
  const next = value?.trim();
  return next ? next : null;
};

export const CACHE_KEYS = {
  streamers: 'yatra_streamers_cache',
  homeEvents: 'yatra_home_events_cache',
  events: 'yatra_events_cache',
  adminStreamers: 'yatra_admin_streamers_cache',
  adminEvents: 'yatra_admin_events_cache',
  userProfilePrefix: 'yatra_user_profile_cache_',
};

export const getUserProfileCacheKey = (userId: string) => `${CACHE_KEYS.userProfilePrefix}${userId}`;

export const readCachedValue = <T>(key: string, fallback: T): T => {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export const writeCachedValue = <T>(key: string, value: T) => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore cache write failures so the UI never breaks on storage issues.
  }
};

export const removeCachedValue = (key: string) => {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore cache removal failures so auth flows never hard-fail on storage issues.
  }
};

const clearAuthStorage = () => {
  if (typeof window === 'undefined') {
    return;
  }

  const storageTargets = [window.localStorage, window.sessionStorage];
  storageTargets.forEach((storage) => {
    try {
      const keysToRemove: string[] = [];
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (key && key.startsWith('sb-')) {
          keysToRemove.push(key);
        }
      }

      keysToRemove.forEach((key) => {
        storage.removeItem(key);
      });
    } catch {
      // Ignore storage cleanup failures so logout never crashes the UI.
    }
  });
};

const withTimeout = async <T>(operation: Promise<T>, label: string, timeoutMs = 8000): Promise<T> => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      operation,
      new Promise<T>((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new Error(`${label} timed out. Please check your Supabase connection.`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
};

const withRetry = async <T>(factory: () => Promise<T>, label: string, retries = 2) => {
  let lastError: unknown;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await factory();
    } catch (error) {
      lastError = error;
      if (attempt === retries) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }

  throw lastError instanceof Error ? lastError : new Error(`${label} failed.`);
};

export const getAuthUser = async () => {
  ensureConfigured();
  const { data, error } = await withRetry(
    () => withTimeout(supabase.auth.getUser(), 'Loading authenticated user'),
    'Loading authenticated user'
  );
  if (error) throw error;
  return data.user;
};

export const signInWithGoogle = async () => {
  ensureConfigured();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
  if (error) throw error;
};

export const signInWithEmail = async (email: string, password: string) => {
  ensureConfigured();
  const { error } = await withTimeout(
    supabase.auth.signInWithPassword({
      email,
      password,
    }),
    'Signing in'
  );
  if (error) throw error;
};

export const signUpWithEmail = async (email: string, password: string) => {
  ensureConfigured();
  const { error } = await withTimeout(
    supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
      },
    }),
    'Creating account'
  );
  if (error) throw error;
};

export const signOutUser = async () => {
  ensureConfigured();
  try {
    const { error } = await withTimeout(supabase.auth.signOut({ scope: 'local' }), 'Signing out');
    if (error) throw error;
  } finally {
    clearAuthStorage();
  }
};

export const fetchStreamers = async () => {
  ensureConfigured();
  const { data, error } = await withRetry(
    () =>
      withTimeout(
        supabase
          .from('streamers')
          .select('*')
          .order('character_name', { ascending: true }),
        'Loading streamers'
      ),
    'Loading streamers'
  );
  if (error) throw error;
  return (data || []).map((row) => mapStreamer(row as StreamerRow));
};

export const fetchStreamerById = async (id: string) => {
  ensureConfigured();
  const { data, error } = await withRetry(
    () =>
      withTimeout(
        supabase
          .from('streamers')
          .select('*')
          .eq('id', id)
          .maybeSingle(),
        'Loading streamer profile'
      ),
    'Loading streamer profile'
  );
  if (error) throw error;
  return data ? mapStreamer(data as StreamerRow) : null;
};

export const saveStreamer = async (streamer: Partial<Streamer>) => {
  ensureConfigured();
  const payload = {
    name: streamer.name?.trim(),
    character_name: streamer.characterName?.trim(),
    youtube_id: cleanText(streamer.youtubeId),
    twitch_id: cleanText(streamer.twitchId),
    kick_id: cleanText(streamer.kickId),
    profile_pic: cleanText(streamer.profilePic),
    bio: cleanText(streamer.bio),
    is_live: streamer.isLive ?? false,
    platform:
      streamer.platform ||
      (streamer.youtubeId ? 'youtube' : streamer.twitchId ? 'twitch' : streamer.kickId ? 'kick' : null),
    last_live_at: streamer.lastLiveAt || new Date().toISOString(),
  };

  if (streamer.id) {
    const { error } = await supabase.from('streamers').update(payload).eq('id', streamer.id);
    if (error) throw error;
    return streamer.id;
  }

  const { data, error } = await supabase.from('streamers').insert(payload).select('id').single();
  if (error) throw error;
  return data.id;
};

export const setStreamerLiveState = async (id: string, isLive: boolean) => {
  ensureConfigured();
  const { error } = await supabase
    .from('streamers')
    .update({ is_live: isLive, last_live_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
};

export const deleteStreamer = async (id: string) => {
  ensureConfigured();
  const { error } = await supabase.from('streamers').delete().eq('id', id);
  if (error) throw error;
};

export const fetchEvents = async (limitCount?: number) => {
  ensureConfigured();
  let query = supabase.from('events').select('*').order('date', { ascending: false });
  if (limitCount) {
    query = query.limit(limitCount);
  }
  const { data, error } = await withRetry(
    () => withTimeout(query, 'Loading events'),
    'Loading events'
  );
  if (error) throw error;
  return (data || []).map((row) => mapEvent(row as EventRow));
};

export const saveEvent = async (event: Partial<ServerEvent>) => {
  ensureConfigured();
  const payload = {
    title: event.title?.trim(),
    description: cleanText(event.description),
    date: event.date,
    image_url: cleanText(event.imageUrl),
    type: event.type || 'event',
  };

  if (event.id) {
    const { error } = await supabase.from('events').update(payload).eq('id', event.id);
    if (error) throw error;
    return event.id;
  }

  const { data, error } = await supabase.from('events').insert(payload).select('id').single();
  if (error) throw error;
  return data.id;
};

export const deleteEvent = async (id: string) => {
  ensureConfigured();
  const { error } = await supabase.from('events').delete().eq('id', id);
  if (error) throw error;
};

const defaultProfilePayload = (user: User): UserProfileRow => ({
  id: user.id,
  email: user.email || '',
  role: normalizeRole(user.email, null),
  favorites: [],
  history: [],
});

export const fetchUserProfile = async (userId: string) => {
  ensureConfigured();
  const { data, error } = await withRetry(
    () =>
      withTimeout(
        supabase
          .from('user_profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle(),
        'Loading user profile'
      ),
    'Loading user profile'
  );
  if (error) throw error;
  return data ? mapUserProfile(data as UserProfileRow) : null;
};

export const ensureUserProfile = async (user: User) => {
  ensureConfigured();
  const existing = await fetchUserProfile(user.id);
  if (existing) {
    if (existing.email !== (user.email || existing.email) || existing.role !== normalizeRole(user.email, existing.role)) {
      await updateUserProfile(user.id, {
        email: user.email || existing.email,
        role: normalizeRole(user.email, existing.role),
      });
      const refreshed = await fetchUserProfile(user.id);
      return refreshed || existing;
    }
    return existing;
  }

  const payload = defaultProfilePayload(user);
  const { error } = await supabase.from('user_profiles').insert(payload);
  if (error) throw error;
  return mapUserProfile(payload);
};

export const updateUserProfile = async (
  userId: string,
  updates: Partial<Pick<UserProfile, 'email' | 'role' | 'favorites' | 'history'>>
) => {
  ensureConfigured();
  const payload = {
    email: updates.email,
    role: updates.role,
    favorites: updates.favorites,
    history: updates.history,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from('user_profiles').update(payload).eq('id', userId);
  if (error) throw error;
};

export const toggleFavoriteStreamer = async (user: User, streamerId: string) => {
  const profile = (await fetchUserProfile(user.id)) || (await ensureUserProfile(user));
  const favorites = profile.favorites || [];
  const nextFavorites = favorites.includes(streamerId)
    ? favorites.filter((id) => id !== streamerId)
    : [...favorites, streamerId];
  await updateUserProfile(user.id, { favorites: nextFavorites });
  return nextFavorites;
};

export const appendHistoryItem = async (user: User, streamerId: string) => {
  const profile = (await fetchUserProfile(user.id)) || (await ensureUserProfile(user));
  const history = profile.history || [];
  const nextHistory = [
    { streamerId, timestamp: Date.now() },
    ...history.filter((item) => item.streamerId !== streamerId).slice(0, 49),
  ];
  await updateUserProfile(user.id, { history: nextHistory });
  return nextHistory;
};

export const clearHistoryItems = async (userId: string) => {
  await updateUserProfile(userId, { history: [] });
};

export const subscribeToTable = (table: 'streamers' | 'events' | 'user_profiles', onChange: () => void) => {
  if (!hasSupabaseConfig) {
    return () => {};
  }
  const channelName = `watch-${table}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      () => onChange()
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
};

export const subscribeToUserProfile = (userId: string, onChange: () => void) => {
  if (!hasSupabaseConfig) {
    return () => {};
  }
  const channelName = `watch-user-profile-${userId}`;
  const channel: RealtimeChannel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'user_profiles', filter: `id=eq.${userId}` },
      () => onChange()
    )
    .subscribe();

  return () => {
    void supabase.removeChannel(channel);
  };
};
