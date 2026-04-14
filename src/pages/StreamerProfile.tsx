import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Streamer } from '../types';
import { Youtube, Twitch, ExternalLink, Heart, Share2, Radio, Play, Maximize2, RefreshCw, Monitor } from 'lucide-react';
import { useAuth } from '../components/AuthProvider';
import { useStreams } from '../components/StreamProvider';
import { appendHistoryItem, fetchStreamerById, subscribeToTable, toggleFavoriteStreamer } from '../lib/supabase';

export const StreamerProfile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, profile } = useAuth();
  const { liveStatusMap, refreshLiveStatus } = useStreams();
  const [streamer, setStreamer] = useState<Streamer | null>(null);
  const [loading, setLoading] = useState(true);
  const [videos, setVideos] = useState<any[]>([]);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [playerKey, setPlayerKey] = useState(0);
  const historyRef = useRef<string | null>(null);

  const isLive = liveStatusMap[id || '']?.isLive || false;
  const liveThumbnail = liveStatusMap[id || '']?.thumbnail;
  const platformProfilePic = liveStatusMap[id || '']?.profilePic;

  useEffect(() => {
    if (!id) return;
    let isActive = true;

    const syncStreamer = async () => {
      try {
        const nextStreamer = await fetchStreamerById(id);
        if (!isActive) return;

        setStreamer(nextStreamer);
        if (nextStreamer?.youtubeId) {
          fetch(`/api/youtube/videos/${nextStreamer.youtubeId}`)
            .then(async (res) => {
              if (!res.ok) {
                throw new Error(`Videos endpoint returned ${res.status}`);
              }

              const contentType = res.headers.get('content-type') || '';
              if (!contentType.includes('application/json')) {
                throw new Error('Videos endpoint did not return JSON.');
              }

              return res.json();
            })
            .then((data) => {
              if (isActive) {
                setVideos(Array.isArray(data) ? data : []);
              }
            })
            .catch((err) => {
              console.error('Videos fetch error:', err);
              if (isActive) {
                setVideos([]);
              }
            });
        } else if (isActive) {
          setVideos([]);
        }
      } catch (error) {
        console.error('Unable to load streamer:', error);
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    void syncStreamer();
    const unsubscribe = subscribeToTable('streamers', () => {
      void syncStreamer();
    });

    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [id]);

  useEffect(() => {
    if (!user || !id || !streamer) return;
    const historyKey = `${user.id}:${id}`;
    if (historyRef.current === historyKey) return;
    historyRef.current = historyKey;
    void appendHistoryItem(user, id).catch((error) => {
      console.error('Unable to append history item:', error);
    });
  }, [user, id, streamer]);

  const toggleFavorite = async () => {
    if (!user) {
      alert("Please log in to favorite streamers!");
      return;
    }
    if (!id) return;
    try {
      await toggleFavoriteStreamer(user, id);
    } catch (error) {
      console.error("Error toggling favorite:", error);
    }
  };

  const isFavorite = user && profile?.favorites?.includes(id || '');

  if (loading) return <div className="flex items-center justify-center h-64">Loading...</div>;
  if (!streamer) return <div className="text-center py-20">Streamer not found.</div>;

  const getEmbedUrl = () => {
    if (streamer.youtubeId) {
      // Use the live_stream endpoint for channel IDs
      return `https://www.youtube.com/embed/live_stream?channel=${streamer.youtubeId}&autoplay=1&mute=0&controls=1&rel=0&modestbranding=1`;
    }
    if (streamer.twitchId) return `https://player.twitch.tv/?channel=${streamer.twitchId}&parent=${window.location.hostname}&autoplay=true&muted=false`;
    if (streamer.kickId) return `https://player.kick.com/${streamer.kickId}?autoplay=true&muted=false`;
    return '';
  };

  const getPlatformUrl = () => {
    if (streamer.youtubeId) return `https://youtube.com/channel/${streamer.youtubeId}/live`;
    if (streamer.twitchId) return `https://twitch.tv/${streamer.twitchId}`;
    if (streamer.kickId) return `https://kick.com/${streamer.kickId}`;
    return '';
  };

  const handleRefresh = () => {
    setPlayerKey(prev => prev + 1);
    refreshLiveStatus();
  };

  return (
    <div className={`space-y-8 pb-20 ${isTheaterMode ? 'max-w-none px-0' : ''}`}>
      <div className={`grid grid-cols-1 ${isTheaterMode ? 'lg:grid-cols-1' : 'lg:grid-cols-3'} gap-8`}>
        {/* Main Player Area */}
        <div className={`${isTheaterMode ? 'lg:col-span-1' : 'lg:col-span-2'} space-y-4`}>
          <div className={`relative bg-black overflow-hidden border-y lg:border border-white/5 shadow-2xl ${isTheaterMode ? 'aspect-[21/9] lg:aspect-[21/9]' : 'aspect-video rounded-2xl'}`}>
            {getEmbedUrl() ? (
              <iframe
                key={playerKey}
                src={getEmbedUrl() || null}
                className="w-full h-full border-none"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                title={streamer.name}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-zinc-500 italic">
                No stream configured for this character.
              </div>
            )}
          </div>

          {/* Player Controls Bar */}
          <div className={`flex items-center justify-between px-4 lg:px-0 ${isTheaterMode ? 'max-w-[1600px] mx-auto w-full' : ''}`}>
            <div className="flex items-center gap-4">
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs font-bold ${isLive ? 'text-secondary' : 'text-zinc-500'}`}>
                <Radio className={`w-4 h-4 ${isLive ? 'animate-pulse' : ''}`} />
                {isLive ? 'LIVE' : 'OFFLINE'}
              </div>
              <button 
                onClick={handleRefresh}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-400 hover:text-white transition-all"
                title="Refresh Stream"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button 
                onClick={() => setIsTheaterMode(!isTheaterMode)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all text-xs font-bold ${isTheaterMode ? 'bg-primary/20 border-primary/30 text-primary' : 'bg-white/5 border-white/10 text-zinc-400 hover:text-white'}`}
              >
                <Monitor className="w-4 h-4" />
                <span className="hidden sm:inline">{isTheaterMode ? 'Exit Theater' : 'Theater Mode'}</span>
              </button>
              <a 
                href={getPlatformUrl()} 
                target="_blank" 
                rel="noreferrer"
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-zinc-400 hover:text-white transition-all text-xs font-bold"
              >
                <Maximize2 className="w-4 h-4" />
                <span className="hidden sm:inline">Pop-out</span>
              </a>
            </div>
          </div>

          <div className={`flex flex-col md:flex-row md:items-center justify-between gap-4 px-4 lg:px-0 ${isTheaterMode ? 'max-w-[1600px] mx-auto w-full' : ''}`}>
            <div>
              <h1 className="text-3xl font-display font-bold">{streamer.characterName}</h1>
              <p className="text-zinc-400 flex items-center gap-2 mt-1">
                Played by <span className="text-white font-medium">{streamer.name}</span>
              </p>
            </div>
            
            <div className="flex items-center gap-3">
              <button 
                onClick={toggleFavorite}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all border ${isFavorite ? 'bg-secondary/10 text-secondary border-secondary/20' : 'bg-white/5 hover:bg-white/10 border-white/5'}`}
              >
                <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
                <span>{isFavorite ? 'Favorited' : 'Favorite'}</span>
              </button>
              <button className="flex items-center gap-2 bg-white/5 hover:bg-white/10 px-4 py-2 rounded-xl transition-all border border-white/5">
                <Share2 className="w-5 h-5" />
                <span>Share</span>
              </button>
            </div>
          </div>

          <div className="bg-zinc-900/50 rounded-2xl p-6 border border-white/5">
            <h3 className="font-bold mb-3 uppercase tracking-widest text-xs text-zinc-500">About Character</h3>
            <p className="text-zinc-300 leading-relaxed">
              {streamer.bio || "No biography available for this character yet."}
            </p>
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <div className="bg-zinc-900 rounded-2xl p-6 border border-white/5 space-y-6">
            <div className="flex items-center gap-4">
              <img 
                src={platformProfilePic || streamer.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${streamer.name}`} 
                className="w-16 h-16 rounded-2xl object-cover border border-white/10" 
                alt="" 
                referrerPolicy="no-referrer"
              />
              <div>
                <div className="font-bold text-lg">{streamer.name}</div>
                <div className="text-zinc-500 text-sm">Content Creator</div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-widest text-zinc-500">Connect</h4>
              {streamer.youtubeId && (
                <a 
                  href={`https://youtube.com/channel/${streamer.youtubeId}`} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center justify-between p-3 bg-red-500/10 hover:bg-red-500/20 rounded-xl transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <Youtube className="w-5 h-5 text-red-500" />
                    <span className="font-medium">YouTube</span>
                  </div>
                  <ExternalLink className="w-4 h-4 text-zinc-500 group-hover:text-white" />
                </a>
              )}
              {streamer.twitchId && (
                <a 
                  href={`https://twitch.tv/${streamer.twitchId}`} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center justify-between p-3 bg-purple-500/10 hover:bg-purple-500/20 rounded-xl transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <Twitch className="w-5 h-5 text-purple-500" />
                    <span className="font-medium">Twitch</span>
                  </div>
                  <ExternalLink className="w-4 h-4 text-zinc-500 group-hover:text-white" />
                </a>
              )}
              {streamer.kickId && (
                <a 
                  href={`https://kick.com/${streamer.kickId}`} 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center justify-between p-3 bg-green-500/10 hover:bg-green-500/20 rounded-xl transition-all group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-5 h-5 bg-green-500 rounded flex items-center justify-center text-[10px] font-bold text-black">K</div>
                    <span className="font-medium">Kick</span>
                  </div>
                  <ExternalLink className="w-4 h-4 text-zinc-500 group-hover:text-white" />
                </a>
              )}
            </div>

            <div className="pt-6 border-t border-white/5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-500">Status</span>
                <span className={`font-bold flex items-center gap-2 ${isLive ? 'text-secondary' : 'text-zinc-500'}`}>
                  {isLive && <span className="w-2 h-2 bg-secondary rounded-full animate-pulse" />}
                  {isLive ? 'LIVE NOW' : 'OFFLINE'}
                </span>
              </div>
            </div>
          </div>

          {/* Recent VODs */}
          <div className="space-y-4">
            <h3 className="font-bold flex items-center gap-2">
              {streamer.kickId ? (
                <div className="w-5 h-5 bg-green-500 rounded flex items-center justify-center text-[10px] font-bold text-black">K</div>
              ) : (
                <Youtube className="w-5 h-5 text-primary" />
              )}
              Recent {streamer.kickId ? 'Kick' : 'YouTube'} Videos
            </h3>
            
            {videos.length > 0 ? videos.map((video, i) => (
              <a 
                key={video.id} 
                href={streamer.kickId ? `https://kick.com/${streamer.kickId}` : `https://youtube.com/watch?v=${video.id}`}
                target="_blank"
                rel="noreferrer"
                className="flex gap-3 group cursor-pointer"
              >
                <div className="w-32 aspect-video bg-zinc-900 rounded-lg overflow-hidden flex-shrink-0">
                  <img src={video.thumbnail || null} className="w-full h-full object-cover group-hover:scale-110 transition-transform" alt="" referrerPolicy="no-referrer" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold line-clamp-2 group-hover:text-primary transition-colors">{video.title}</h4>
                  <p className="text-xs text-zinc-500 mt-1">Recently uploaded</p>
                </div>
              </a>
            )) : streamer.kickId ? (
              // Placeholder for Kick since we can't easily scrape their VODs
              <div className="space-y-4">
                {[1, 2].map(i => (
                  <a 
                    key={i}
                    href={`https://kick.com/${streamer.kickId}/videos`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex gap-3 group cursor-pointer opacity-70 hover:opacity-100"
                  >
                    <div className="w-32 aspect-video bg-zinc-800 rounded-lg overflow-hidden flex-shrink-0 relative">
                      <img src={streamer.profilePic || null} className="w-full h-full object-cover blur-sm" alt="" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Play className="w-6 h-6 text-white" />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-bold line-clamp-2">Recent Stream #{i}</h4>
                      <p className="text-xs text-zinc-500 mt-1">View on Kick.com</p>
                    </div>
                  </a>
                ))}
              </div>
            ) : (
              <div className="text-xs text-zinc-500 italic">No recent videos found.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
