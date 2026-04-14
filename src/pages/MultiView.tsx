import React, { useEffect, useId, useRef, useState } from 'react';
import { Streamer } from '../types';
import { Plus, X, Layout, Maximize2, Minimize2, Search, Maximize, Volume2, VolumeX } from 'lucide-react';
import { useStreams } from '../components/StreamProvider';

type PlayerPlatform = 'youtube' | 'twitch' | 'kick' | 'unknown';

type TwitchPlayerInstance = {
  setMuted: (muted: boolean) => void;
  pause?: () => void;
};

declare global {
  interface Window {
    Twitch?: {
      Player?: new (
        elementId: string,
        options: {
          channel: string;
          parent: string[];
          width: string;
          height: string;
          autoplay: boolean;
          muted: boolean;
        }
      ) => TwitchPlayerInstance;
    };
  }
}

let twitchScriptPromise: Promise<void> | null = null;

const loadTwitchScript = () => {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }

  if (window.Twitch?.Player) {
    return Promise.resolve();
  }

  if (!twitchScriptPromise) {
    twitchScriptPromise = new Promise((resolve, reject) => {
      const existingScript = document.querySelector<HTMLScriptElement>('script[data-twitch-embed]');
      if (existingScript) {
        existingScript.addEventListener('load', () => resolve(), { once: true });
        existingScript.addEventListener('error', () => reject(new Error('Failed to load Twitch embed script.')), { once: true });
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://player.twitch.tv/js/embed/v1.js';
      script.async = true;
      script.dataset.twitchEmbed = 'true';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Twitch embed script.'));
      document.body.appendChild(script);
    });
  }

  return twitchScriptPromise;
};

const getPlatform = (streamer: Streamer): PlayerPlatform => {
  if (streamer.youtubeId) return 'youtube';
  if (streamer.twitchId) return 'twitch';
  if (streamer.kickId) return 'kick';
  return 'unknown';
};

const getYouTubeEmbedUrl = (streamer: Streamer) =>
  `https://www.youtube.com/embed/live_stream?channel=${streamer.youtubeId}&autoplay=1&mute=1&controls=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(window.location.origin)}`;

const getKickEmbedUrl = (streamer: Streamer, isMuted: boolean) =>
  `https://player.kick.com/${streamer.kickId}?muted=${isMuted ? 'true' : 'false'}`;

const syncYouTubeMuteState = (iframe: HTMLIFrameElement | null, isMuted: boolean) => {
  iframe?.contentWindow?.postMessage(
    JSON.stringify({
      event: 'command',
      func: isMuted ? 'mute' : 'unMute',
      args: [],
    }),
    'https://www.youtube.com'
  );
};

const MultiViewStreamTile: React.FC<{
  streamer: Streamer;
  isMuted: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onRemove: () => void;
}> = ({ streamer, isMuted, isFullscreen, onToggleMute, onRemove }) => {
  const platform = getPlatform(streamer);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const twitchPlayerRef = useRef<TwitchPlayerInstance | null>(null);
  const twitchContainerId = useId().replace(/:/g, '');
  const [isPlayerReady, setIsPlayerReady] = useState(false);

  useEffect(() => {
    if (platform !== 'youtube' || !isPlayerReady) {
      return;
    }

    syncYouTubeMuteState(iframeRef.current, isMuted);
  }, [platform, isMuted, isPlayerReady]);

  useEffect(() => {
    if (platform !== 'twitch' || !streamer.twitchId) {
      return;
    }

    let isDisposed = false;

    loadTwitchScript()
      .then(() => {
        if (isDisposed || !window.Twitch?.Player) {
          return;
        }

        twitchPlayerRef.current = new window.Twitch.Player(twitchContainerId, {
          channel: streamer.twitchId,
          parent: [window.location.hostname],
          width: '100%',
          height: '100%',
          autoplay: true,
          muted: isMuted,
        });
      })
      .catch((error) => {
        console.error('Unable to initialize Twitch player:', error);
      });

    return () => {
      isDisposed = true;
      twitchPlayerRef.current?.pause?.();
      twitchPlayerRef.current = null;
    };
  }, [platform, streamer.twitchId, twitchContainerId]);

  useEffect(() => {
    if (platform !== 'twitch') {
      return;
    }

    twitchPlayerRef.current?.setMuted(isMuted);
  }, [platform, isMuted]);

  const controlsVisibility = isFullscreen
    ? 'opacity-100 pointer-events-auto'
    : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto';

  return (
    <div className="relative group bg-zinc-900 rounded-lg overflow-hidden border border-white/5">
      <div className="absolute inset-0">
        {platform === 'youtube' && streamer.youtubeId ? (
          <iframe
            ref={iframeRef}
            src={getYouTubeEmbedUrl(streamer)}
            className="w-full h-full border-none"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            title={streamer.name}
            onLoad={() => {
              setIsPlayerReady(true);
              window.setTimeout(() => syncYouTubeMuteState(iframeRef.current, isMuted), 150);
            }}
          />
        ) : platform === 'twitch' ? (
          <div id={twitchContainerId} className="w-full h-full" />
        ) : platform === 'kick' && streamer.kickId ? (
          <iframe
            src={getKickEmbedUrl(streamer, isMuted)}
            className="w-full h-full border-none"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
            title={streamer.name}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-zinc-500 bg-black">
            Unsupported stream
          </div>
        )}
      </div>

      <div className={`absolute inset-x-2 top-2 z-10 flex items-start justify-between gap-2 transition-opacity ${controlsVisibility}`}>
        <div className="max-w-[70%] bg-black/72 backdrop-blur-md px-3 py-1.5 rounded-full text-xs font-bold border border-white/10 shadow-lg truncate">
          {streamer.characterName} ({streamer.name})
        </div>
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={!isMuted}
            className={`p-2 rounded-full transition-all shadow-lg border ${isMuted ? 'bg-zinc-800/90 text-zinc-300 border-white/10 hover:bg-zinc-700' : 'bg-primary text-dark-bg border-primary/30 hover:bg-primary/90'}`}
            title={isMuted ? 'Unmute stream' : 'Mute stream'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="p-2 bg-secondary text-white rounded-full hover:bg-secondary/85 transition-colors shadow-lg border border-white/10"
            title="Remove Stream"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isFullscreen && (
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />
      )}
    </div>
  );
};

export const MultiView: React.FC = () => {
  const { streamers } = useStreams();
  const [selectedStreamers, setSelectedStreamers] = useState<Streamer[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [search, setSearch] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mutedStreams, setMutedStreams] = useState<Set<string>>(new Set());
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };

    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  const addStreamer = (streamer: Streamer) => {
    if (selectedStreamers.length >= 9) {
      alert("Maximum 9 streams allowed in Watch Party.");
      return;
    }
    if (!selectedStreamers.find(s => s.id === streamer.id)) {
      setSelectedStreamers((prev) => [...prev, streamer]);
      // Default to muted for new streams to avoid audio chaos
      setMutedStreams(prev => new Set(prev).add(streamer.id));
    }
    setShowAddModal(false);
    setSearch('');
  };

  const removeStreamer = (id: string) => {
    setSelectedStreamers((prev) => prev.filter((s) => s.id !== id));
    setMutedStreams((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  };

  const toggleMute = (id: string) => {
    setMutedStreams((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleFullscreen = () => {
    if (gridRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen();
      } else {
        gridRef.current.requestFullscreen().catch(err => {
          console.error(`Error attempting to enable full-screen mode: ${err.message}`);
        });
      }
    }
  };

  const getGridClass = () => {
    const count = selectedStreamers.length;
    if (count <= 1) return 'grid-cols-1 grid-rows-1';
    if (count <= 2) return 'grid-cols-2 grid-rows-1';
    if (count <= 4) return 'grid-cols-2 grid-rows-2';
    if (count <= 6) return 'grid-cols-3 grid-rows-2';
    return 'grid-cols-3 grid-rows-3';
  };

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layout className="w-6 h-6 text-primary" />
          <h1 className="text-2xl font-display font-bold">Watch Party</h1>
          <span className="text-zinc-500 text-sm ml-2">({selectedStreamers.length}/9 Streams)</span>
        </div>
        
        <div className="flex items-center gap-2">
          {selectedStreamers.length > 0 && (
            <button 
              onClick={handleFullscreen}
              className="flex items-center gap-2 bg-zinc-800 text-white font-bold px-4 py-2 rounded-lg hover:bg-zinc-700 transition-all"
              title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Grid"}
            >
              {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              <span className="hidden sm:inline">{isFullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
            </button>
          )}
          <button 
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 bg-primary text-dark-bg font-bold px-4 py-2 rounded-lg hover:bg-primary/90 transition-all"
          >
            <Plus className="w-5 h-5" />
            Add Stream
          </button>
        </div>
      </div>

      <div 
        ref={gridRef}
        className={`flex-1 grid ${getGridClass()} gap-2 bg-black rounded-2xl overflow-hidden border border-white/5 p-2 relative`}
      >
        {selectedStreamers.length > 0 ? selectedStreamers.map((streamer) => (
          <MultiViewStreamTile
            key={streamer.id}
            streamer={streamer}
            isMuted={mutedStreams.has(streamer.id)}
            isFullscreen={isFullscreen}
            onToggleMute={() => toggleMute(streamer.id)}
            onRemove={() => removeStreamer(streamer.id)}
          />
        )) : (
          <div className="col-span-full row-span-full flex flex-col items-center justify-center text-zinc-500 gap-4">
            <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center">
              <Plus className="w-10 h-10 opacity-20" />
            </div>
            <p className="text-lg">Add streams to start watching multiple POVs</p>
            <button 
              onClick={() => setShowAddModal(true)}
              className="text-primary hover:underline font-bold"
            >
              Click here to add your first stream
            </button>
          </div>
        )}

        {/* Floating Exit Fullscreen Button at Bottom */}
        {isFullscreen && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50 opacity-20 hover:opacity-100 transition-opacity duration-300">
            <button 
              onClick={handleFullscreen}
              className="flex items-center gap-2 bg-black/80 backdrop-blur-md text-white border border-white/10 px-6 py-3 rounded-full hover:bg-zinc-900 transition-all shadow-2xl"
            >
              <Minimize2 className="w-5 h-5" />
              <span className="font-bold">Exit Fullscreen</span>
            </button>
          </div>
        )}
      </div>


      {/* Add Stream Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
          <div className="relative w-full max-w-md bg-zinc-900 border border-white/10 rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Add Stream</h2>
              <button onClick={() => setShowAddModal(false)} className="p-2 hover:bg-white/5 rounded-full">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="relative mb-6">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                placeholder="Search character or streamer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-black border border-white/10 rounded-xl py-3 pl-10 pr-4 focus:outline-none focus:border-primary"
                autoFocus
              />
            </div>

            <div className="max-h-64 overflow-y-auto space-y-2 pr-2 custom-scrollbar">
              {streamers
                .filter(s => s.name.toLowerCase().includes(search.toLowerCase()) || s.characterName.toLowerCase().includes(search.toLowerCase()))
                .map(s => (
                  <button
                    key={s.id}
                    onClick={() => addStreamer(s)}
                    disabled={selectedStreamers.some(sel => sel.id === s.id)}
                    className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-white/5 transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <img src={s.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${s.name}`} className="w-10 h-10 rounded-full object-cover" alt="" />
                    <div>
                      <div className="font-bold">{s.characterName}</div>
                      <div className="text-xs text-zinc-500">{s.name}</div>
                    </div>
                    {s.isLive && <span className="ml-auto w-2 h-2 bg-secondary rounded-full animate-pulse" />}
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
