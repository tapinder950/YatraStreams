import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Streamer } from '../types';
import { CACHE_KEYS, fetchStreamers, readCachedValue, subscribeToTable, writeCachedValue } from '../lib/supabase';

export interface LiveStatus {
  isLive: boolean;
  thumbnail?: string;
  profilePic?: string;
  lastChecked: number;
}

export interface StreamContextType {
  streamers: Streamer[];
  liveStatusMap: Record<string, LiveStatus>;
  refreshLiveStatus: () => Promise<void>;
  isRefreshing: boolean;
  loading: boolean;
}

const StreamContext = createContext<StreamContextType>({
  streamers: [],
  liveStatusMap: {},
  refreshLiveStatus: async () => {},
  isRefreshing: false,
  loading: true,
});

export const useStreams = () => useContext(StreamContext);

export const StreamProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [streamers, setStreamers] = useState<Streamer[]>(() => readCachedValue<Streamer[]>(CACHE_KEYS.streamers, []));
  const [liveStatusMap, setLiveStatusMap] = useState<Record<string, LiveStatus>>({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loading, setLoading] = useState(() => readCachedValue<Streamer[]>(CACHE_KEYS.streamers, []).length === 0);
  const refreshLock = React.useRef(false);

  useEffect(() => {
    let isActive = true;

    const syncStreamers = async (showLoading = false) => {
      if (showLoading && isActive) {
        setLoading(true);
      }

      try {
        const allStreamers = await fetchStreamers();
        if (!isActive) return;

        setStreamers(allStreamers);
        writeCachedValue(CACHE_KEYS.streamers, allStreamers);
        setLiveStatusMap((prev) => {
          const next: Record<string, LiveStatus> = {};
          allStreamers.forEach((streamer) => {
            const previous = prev[streamer.id];
            next[streamer.id] = {
              isLive: streamer.isLive || false,
              thumbnail: previous?.thumbnail,
              profilePic: previous?.profilePic,
              lastChecked: previous?.lastChecked || 0,
            };
          });
          return next;
        });
      } catch (error) {
        console.error('Unable to load streamers:', error);
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    void syncStreamers(streamers.length === 0);
    const unsubscribe = subscribeToTable('streamers', () => {
      void syncStreamers();
    });
    const pollId = setInterval(() => {
      void syncStreamers();
    }, 30000);

    return () => {
      isActive = false;
      clearInterval(pollId);
      unsubscribe();
    };
  }, []);

  const refreshLiveStatus = useCallback(async () => {
    if (streamers.length === 0 || refreshLock.current) return;

    refreshLock.current = true;
    setIsRefreshing(true);
    try {
      const toCheck = streamers
        .filter(s => s.youtubeId || s.kickId)
        .map(s => ({
          id: s.id,
          type: s.youtubeId ? 'youtube' : 'kick',
          value: s.youtubeId || s.kickId
        }));

      if (toCheck.length === 0) {
        refreshLock.current = false;
        setIsRefreshing(false);
        return;
      }

      const response = await fetch('/api/stream/status/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ streamers: toCheck })
      });
      
      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const results = await response.json();
      const now = Date.now();
      
      setLiveStatusMap(prev => {
        const newMap = { ...prev };
        if (Array.isArray(results)) {
          results.forEach((r: { id: string, isLive: boolean, thumbnail?: string, profilePic?: string }) => {
            newMap[r.id] = { 
              isLive: r.isLive, 
              thumbnail: r.thumbnail,
              profilePic: r.profilePic,
              lastChecked: now 
            };
          });
        }
        return newMap;
      });
    } catch (err) {
      console.error("Global batch live check error:", err);
    } finally {
      refreshLock.current = false;
      setIsRefreshing(false);
    }
  }, [streamers]);

  // Automatic refresh every 60 seconds
  useEffect(() => {
    if (streamers.length > 0) {
      // Initial check
      refreshLiveStatus();

      const interval = setInterval(() => {
        console.log("Auto-refreshing live statuses...");
        refreshLiveStatus();
      }, 60000); // 1 minute

      return () => clearInterval(interval);
    }
  }, [streamers.length, refreshLiveStatus]);

  return (
    <StreamContext.Provider value={{ streamers, liveStatusMap, refreshLiveStatus, isRefreshing, loading }}>
      {children}
    </StreamContext.Provider>
  );
};
