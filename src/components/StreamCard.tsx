import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Play, Heart, MoreVertical } from 'lucide-react';
import { Streamer } from '../types';
import { motion } from 'motion/react';

interface StreamCardProps {
  streamer: Streamer;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
}

export const StreamCard: React.FC<StreamCardProps> = ({ streamer, isFavorite, onToggleFavorite }) => {
  const isLive = streamer.isLive;

  const getThumbnail = () => {
    return streamer.profilePic || streamer.liveThumbnail || `https://api.dicebear.com/7.x/avataaars/svg?seed=${streamer.name}`;
  };

  const hasProfilePic = !!streamer.profilePic;
  const hasLiveThumbnail = !!streamer.liveThumbnail;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="group"
    >
      <Link to={`/streamer/${streamer.id}`} className="block relative aspect-video rounded-xl overflow-hidden bg-zinc-900 mb-3 border border-white/5">
        <div className="w-full h-full relative flex items-center justify-center overflow-hidden">
          {/* Background: Live Thumbnail if available, otherwise blurred Profile Pic */}
          <img 
            src={streamer.liveThumbnail || getThumbnail()} 
            alt="" 
            className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ${hasLiveThumbnail ? 'opacity-40 group-hover:opacity-60 group-hover:scale-110' : 'blur-xl opacity-30 scale-110'}`}
            referrerPolicy="no-referrer"
          />
          
          {/* Centered Logo: Always show if available */}
          {hasProfilePic ? (
            <img 
              src={streamer.profilePic || null} 
              alt={streamer.name} 
              className="relative w-24 h-24 rounded-full object-cover border-2 border-white/10 shadow-2xl group-hover:scale-110 transition-transform duration-500 z-10"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="relative z-10 w-16 h-16 bg-primary rounded-full flex items-center justify-center text-dark-bg shadow-xl transform scale-90 group-hover:scale-100 transition-transform">
              <Play className="w-8 h-8 fill-current ml-1" />
            </div>
          )}
        </div>
        {isLive && (
          <div className="absolute top-2 left-2 bg-secondary text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider flex items-center gap-1 shadow-lg">
            <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
            Live
          </div>
        )}

        <div className="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] font-bold px-2 py-1 rounded backdrop-blur-sm border border-white/10">
          {streamer.platform?.toUpperCase()}
        </div>
      </Link>

      <div className="flex gap-3">
        <Link to={`/streamer/${streamer.id}`} className="flex-shrink-0 w-10 h-10 rounded-full overflow-hidden border border-white/10">
          <img 
            src={streamer.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${streamer.name}`} 
            alt={streamer.name} 
            className="w-full h-full object-cover"
            referrerPolicy="no-referrer"
          />
        </Link>
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-start gap-2">
            <Link to={`/streamer/${streamer.id}`} className="block">
              <h3 className="font-bold text-white leading-tight line-clamp-2 group-hover:text-primary transition-colors">
                {streamer.characterName} <span className="text-zinc-500 font-normal">| {streamer.name}</span>
              </h3>
            </Link>
            <button 
              onClick={(e) => {
                e.preventDefault();
                onToggleFavorite?.(streamer.id);
              }}
              className={`p-1 rounded-full hover:bg-white/10 transition-colors ${isFavorite ? 'text-secondary' : 'text-zinc-500'}`}
            >
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
          <p className="text-sm text-zinc-400 mt-1 flex items-center gap-1">
            {streamer.name}
          </p>
          <p className="text-xs text-zinc-500 mt-0.5">
            {isLive ? 'Watching now' : 'Offline'}
          </p>
        </div>
      </div>
    </motion.div>
  );
};
