import React from 'react';
import { useAuth } from '../components/AuthProvider';
import { useStreams } from '../components/StreamProvider';
import { HistoryItem } from '../types';
import { History as HistoryIcon, Clock, Trash2, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { clearHistoryItems } from '../lib/supabase';

export const History: React.FC = () => {
  const { user, profile, loading } = useAuth();
  const { streamers, liveStatusMap, loading: streamersLoading } = useStreams();

  const clearHistory = async () => {
    if (!user) return;
    if (window.confirm('Are you sure you want to clear your watch history?')) {
      await clearHistoryItems(user.id);
    }
  };

  const history = [...(profile?.history || [])].sort((a: HistoryItem, b: HistoryItem) => b.timestamp - a.timestamp);
  const getStreamer = (id: string) => streamers.find(s => s.id === id);
  const isPageLoading = loading || (history.length > 0 && streamersLoading && streamers.length === 0);

  if (!user) return <div className="text-center py-20">Please log in to view your history.</div>;
  if (isPageLoading) return <div className="flex items-center justify-center h-64">Loading history...</div>;

  return (
    <div className="space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <HistoryIcon className="w-8 h-8 text-primary" />
          <h1 className="text-4xl font-display font-bold">Watch History</h1>
        </div>
        {history.length > 0 && (
          <button 
            onClick={clearHistory}
            className="flex items-center gap-2 text-zinc-500 hover:text-secondary transition-colors text-sm font-bold"
          >
            <Trash2 className="w-4 h-4" />
            Clear History
          </button>
        )}
      </div>

      <div className="space-y-4">
        {history.length > 0 ? history.map((item, idx) => {
          const streamer = getStreamer(item.streamerId);
          if (!streamer) return null;

          const isLive = liveStatusMap[streamer.id]?.isLive;
          const platformProfilePic = liveStatusMap[streamer.id]?.profilePic;
          const liveThumbnail = liveStatusMap[streamer.id]?.thumbnail;
          const profilePic = platformProfilePic || streamer.profilePic;

          return (
            <Link 
              key={`${item.streamerId}-${item.timestamp}`}
              to={`/streamer/${streamer.id}`}
              className="flex items-center gap-6 p-4 bg-zinc-900/50 hover:bg-zinc-900 rounded-2xl border border-white/5 transition-all group"
            >
              <div className="w-40 aspect-video rounded-xl overflow-hidden flex-shrink-0 bg-black relative border border-white/5 flex items-center justify-center">
                {/* Background */}
                <img 
                  src={liveThumbnail || profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${streamer.name}`} 
                  className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ${isLive && liveThumbnail ? 'opacity-40 group-hover:opacity-60 group-hover:scale-110' : 'blur-xl opacity-30 scale-110'}`} 
                  alt="" 
                  referrerPolicy="no-referrer"
                />
                
                {/* Logo */}
                {profilePic ? (
                  <img 
                    src={profilePic || null} 
                    className="relative w-12 h-12 rounded-full object-cover border border-white/10 shadow-xl group-hover:scale-110 transition-transform duration-500 z-10" 
                    alt="" 
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="relative z-10 w-10 h-10 bg-primary rounded-full flex items-center justify-center text-dark-bg">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </div>
                )}
                {isLive && (
                  <div className="absolute top-2 left-2 bg-secondary text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1 shadow-lg">
                    <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                    Live
                  </div>
                )}
              </div>
              
              <div className="flex-1 min-w-0">
                <h3 className="text-xl font-bold group-hover:text-primary transition-colors truncate">
                  {streamer.characterName} <span className="text-zinc-500 font-normal">| {streamer.name}</span>
                </h3>
                <div className="flex items-center gap-4 mt-2 text-sm text-zinc-500">
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4" />
                    <span>Watched {new Date(item.timestamp).toLocaleDateString()} at {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              </div>

              <div className="hidden md:block px-4 py-1 bg-white/5 rounded-full text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                {streamer.platform || 'Stream'}
              </div>
            </Link>
          );
        }) : (
          <div className="text-center py-20 bg-zinc-900/50 rounded-3xl border border-dashed border-white/10">
            <HistoryIcon className="w-16 h-16 text-zinc-800 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-zinc-500">History is empty</h3>
            <p className="text-zinc-600 mt-2">Streams you watch will appear here.</p>
          </div>
        )}
      </div>
    </div>
  );
};
