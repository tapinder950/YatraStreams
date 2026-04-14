import React, { useEffect, useState } from 'react';
import { ServerEvent } from '../types';
import { motion } from 'motion/react';
import { Trophy, Calendar, Clock } from 'lucide-react';
import { CACHE_KEYS, fetchEvents, readCachedValue, subscribeToTable, writeCachedValue } from '../lib/supabase';

export const Events: React.FC = () => {
  const [events, setEvents] = useState<ServerEvent[]>(() => readCachedValue<ServerEvent[]>(CACHE_KEYS.events, []));
  const [loading, setLoading] = useState(events.length === 0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    const syncEvents = async () => {
      try {
        setError(null);
        const nextEvents = await fetchEvents();
        if (isActive) {
          setEvents(nextEvents);
          writeCachedValue(CACHE_KEYS.events, nextEvents);
        }
      } catch (error) {
        console.error('Unable to load events:', error);
        if (isActive) {
          setError(error instanceof Error ? error.message : 'Unable to load events.');
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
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

  if (loading) return <div className="flex items-center justify-center h-64">Loading events...</div>;

  return (
    <div className="space-y-8 pb-20">
      {error && (
        <div className="rounded-2xl border border-secondary/20 bg-secondary/10 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}
      <div className="flex items-center gap-3">
        <Trophy className="w-8 h-8 text-primary" />
        <h1 className="text-4xl font-display font-bold">Server Events</h1>
      </div>

      <div className="grid grid-cols-1 gap-8">
        {events.length > 0 ? events.map((event, idx) => (
          <motion.div
            key={event.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-zinc-900 rounded-3xl overflow-hidden border border-white/5 flex flex-col lg:flex-row shadow-2xl group"
          >
            <div className="lg:w-1/3 aspect-video lg:aspect-auto relative overflow-hidden">
              <img 
                src={event.imageUrl || `https://picsum.photos/seed/${event.id}/800/600`} 
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
                alt="" 
                referrerPolicy="no-referrer"
              />
              <div className="absolute top-4 left-4">
                <span className="bg-primary text-dark-bg text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest shadow-lg">
                  {event.type || 'Event'}
                </span>
              </div>
            </div>
            
            <div className="flex-1 p-8 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-4 text-sm text-zinc-500">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-primary" />
                    <span>{new Date(event.date).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-primary" />
                    <span>{new Date(event.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
                
                <h2 className="text-2xl font-bold group-hover:text-primary transition-colors">{event.title}</h2>
                <p className="text-zinc-400 leading-relaxed text-lg">
                  {event.description}
                </p>
              </div>

              <div className="mt-8 pt-6 border-t border-white/5 flex items-center justify-between">
                <button className="bg-white/5 hover:bg-white/10 text-white font-bold px-6 py-2 rounded-xl transition-all border border-white/5">
                  View Details
                </button>
                <div className="flex -space-x-2">
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="w-8 h-8 rounded-full border-2 border-zinc-900 bg-zinc-800 flex items-center justify-center text-[10px] font-bold">
                      {String.fromCharCode(64 + i)}
                    </div>
                  ))}
                  <div className="w-8 h-8 rounded-full border-2 border-zinc-900 bg-zinc-800 flex items-center justify-center text-[10px] font-bold text-zinc-500">
                    +12
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )) : (
          <div className="text-center py-20 bg-zinc-900/50 rounded-3xl border border-dashed border-white/10">
            <Trophy className="w-16 h-16 text-zinc-800 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-zinc-500">No events found</h3>
            <p className="text-zinc-600 mt-2">Check back later for upcoming server events!</p>
          </div>
        )}
      </div>
    </div>
  );
};
