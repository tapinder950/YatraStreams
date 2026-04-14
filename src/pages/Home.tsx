import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Streamer, ServerEvent } from '../types';
import { StreamCard } from '../components/StreamCard';
import { motion } from 'motion/react';
import { Calendar, Flame, Radio } from 'lucide-react';

import { useStreams } from '../components/StreamProvider';
import { CACHE_KEYS, fetchEvents, readCachedValue, subscribeToTable, writeCachedValue } from '../lib/supabase';

export const Home: React.FC = () => {
  const { streamers, liveStatusMap } = useStreams();
  const [events, setEvents] = useState<ServerEvent[]>(() => readCachedValue<ServerEvent[]>(CACHE_KEYS.homeEvents, []));

  useEffect(() => {
    let isActive = true;

    const syncEvents = async () => {
      try {
        const nextEvents = await fetchEvents(3);
        if (isActive) {
          setEvents(nextEvents);
          writeCachedValue(CACHE_KEYS.homeEvents, nextEvents);
        }
      } catch (error) {
        console.error('Unable to load events:', error);
      }
    };

    void syncEvents();
    const unsubscribe = subscribeToTable('events', () => {
      void syncEvents();
    });
    const pollId = setInterval(() => {
      void syncEvents();
    }, 30000);

    return () => {
      isActive = false;
      clearInterval(pollId);
      unsubscribe();
    };
  }, []);

  // Sort streamers: Live ones first, then by name
  const sortedStreamers = [...streamers].sort((a, b) => {
    const aLive = liveStatusMap[a.id]?.isLive;
    const bLive = liveStatusMap[b.id]?.isLive;
    if (aLive && !bLive) return -1;
    if (!aLive && bLive) return 1;
    return a.characterName.localeCompare(b.characterName);
  });

  const liveStreamers = sortedStreamers.filter(s => liveStatusMap[s.id]?.isLive);
  const otherStreamers = sortedStreamers.filter(s => !liveStatusMap[s.id]?.isLive);

  return (
    <div className="space-y-12 pb-20">
      {/* Hero Section / Events */}
      <section>
        <div className="flex items-center gap-2 mb-6">
          <Calendar className="w-6 h-6 text-primary" />
          <h2 className="text-2xl font-display font-bold">Server Events</h2>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {events.length > 0 ? events.map((event, idx) => (
            <motion.div 
              key={event.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: idx * 0.1 }}
              className="relative aspect-[21/9] lg:aspect-video rounded-2xl overflow-hidden group cursor-pointer"
            >
              <img 
                src={event.imageUrl || `https://picsum.photos/seed/${event.id}/800/450`} 
                alt={event.title}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent p-6 flex flex-col justify-end">
                <div className="flex items-center gap-2 mb-2">
                  <span className="bg-primary text-dark-bg text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-widest">
                    {event.type || 'Event'}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-white group-hover:text-primary transition-colors">{event.title}</h3>
                <p className="text-zinc-300 text-sm line-clamp-2 mt-1">{event.description}</p>
              </div>
            </motion.div>
          )) : (
            <div className="lg:col-span-3 h-48 rounded-2xl border-2 border-dashed border-white/5 flex items-center justify-center text-zinc-500 italic">
              No upcoming events scheduled.
            </div>
          )}
        </div>
      </section>

      {/* Live Streams Section */}
      {liveStreamers.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <Radio className="w-6 h-6 text-secondary animate-pulse" />
              <h2 className="text-2xl font-display font-bold">Live Now</h2>
            </div>
            <Link to="/streamers" className="text-primary text-sm font-bold hover:underline">View All</Link>
          </div>
          
          <div className="youtube-grid">
            {liveStreamers.map(streamer => (
              <StreamCard 
                key={streamer.id} 
                streamer={{
                  ...streamer, 
                  isLive: true,
                  liveThumbnail: liveStatusMap[streamer.id]?.thumbnail,
                  profilePic: liveStatusMap[streamer.id]?.profilePic || streamer.profilePic
                }} 
              />
            ))}
          </div>
        </section>
      )}

      {/* Community Streamers Section */}
      <section>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Flame className="w-6 h-6 text-accent" />
            <h2 className="text-2xl font-display font-bold">Community Streamers</h2>
          </div>
          <Link to="/streamers" className="text-primary text-sm font-bold hover:underline">View All</Link>
        </div>
        
        <div className="youtube-grid">
          {otherStreamers.slice(0, 12).map(streamer => (
            <StreamCard 
              key={streamer.id} 
              streamer={{
                ...streamer, 
                isLive: false,
                profilePic: liveStatusMap[streamer.id]?.profilePic || streamer.profilePic
              }} 
            />
          ))}
        </div>

        {streamers.length === 0 && (
          <div className="h-64 rounded-2xl bg-zinc-900/50 flex flex-col items-center justify-center text-zinc-500 gap-4">
            <Radio className="w-12 h-12 opacity-20" />
            <p>No streamers found in the database.</p>
          </div>
        )}
      </section>
    </div>
  );
};
