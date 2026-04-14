import React from 'react';
import { useAuth } from '../components/AuthProvider';
import { StreamCard } from '../components/StreamCard';
import { Heart } from 'lucide-react';

import { useStreams } from '../components/StreamProvider';
import { toggleFavoriteStreamer } from '../lib/supabase';

export const Favorites: React.FC = () => {
  const { user, profile, loading } = useAuth();
  const { streamers, liveStatusMap, loading: streamersLoading } = useStreams();

  const toggleFavorite = async (streamerId: string) => {
    if (!user) return;
    await toggleFavoriteStreamer(user, streamerId);
  };

  const favorites = profile?.favorites || [];
  const favoriteStreamers = streamers.filter(s => favorites.includes(s.id));
  const isPageLoading = loading || (favorites.length > 0 && streamersLoading && streamers.length === 0);

  if (!user) return <div className="text-center py-20">Please log in to view your favorites.</div>;
  if (isPageLoading) return <div className="flex items-center justify-center h-64">Loading favorites...</div>;

  return (
    <div className="space-y-8 pb-20">
      <div className="flex items-center gap-3">
        <Heart className="w-8 h-8 text-secondary fill-current" />
        <h1 className="text-4xl font-display font-bold">Your Favorites</h1>
      </div>

      {favoriteStreamers.length > 0 ? (
        <div className="youtube-grid">
          {favoriteStreamers.map(streamer => (
            <StreamCard 
              key={streamer.id} 
              streamer={{
                ...streamer, 
                isLive: liveStatusMap[streamer.id]?.isLive,
                liveThumbnail: liveStatusMap[streamer.id]?.thumbnail,
                profilePic: liveStatusMap[streamer.id]?.profilePic || streamer.profilePic
              }} 
              isFavorite={true}
              onToggleFavorite={toggleFavorite}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-zinc-900/50 rounded-3xl border border-dashed border-white/10">
          <Heart className="w-16 h-16 text-zinc-800 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-zinc-500">No favorites yet</h3>
          <p className="text-zinc-600 mt-2">Heart your favorite streamers to see them here!</p>
        </div>
      )}
    </div>
  );
};
