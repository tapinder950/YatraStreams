import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { StreamCard } from '../components/StreamCard';
import { Search } from 'lucide-react';

import { useStreams } from '../components/StreamProvider';

export const Streamers: React.FC = () => {
  const { streamers, liveStatusMap } = useStreams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [filter, setFilter] = useState<'all' | 'live' | 'offline'>('all');

  useEffect(() => {
    const query = searchParams.get('q') || '';
    setSearch(query);
  }, [searchParams]);

  const updateSearch = (value: string) => {
    setSearch(value);
    const nextParams = new URLSearchParams(searchParams);
    const trimmedValue = value.trim();

    if (trimmedValue) {
      nextParams.set('q', trimmedValue);
    } else {
      nextParams.delete('q');
    }

    setSearchParams(nextParams, { replace: true });
  };

  const filteredStreamers = streamers.filter(s => {
    const matchesSearch = s.name.toLowerCase().includes(search.toLowerCase()) || 
                         s.characterName.toLowerCase().includes(search.toLowerCase());
    const isLive = liveStatusMap[s.id]?.isLive;
    const matchesFilter = filter === 'all' || (filter === 'live' ? isLive : !isLive);
    return matchesSearch && matchesFilter;
  });

  // Sort: Live first
  const sortedStreamers = [...filteredStreamers].sort((a, b) => {
    const aLive = liveStatusMap[a.id]?.isLive;
    const bLive = liveStatusMap[b.id]?.isLive;
    if (aLive && !bLive) return -1;
    if (!aLive && bLive) return 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <h1 className="text-3xl font-display font-bold">All Streamers</h1>
        
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <input
              type="text"
              placeholder="Search..."
              value={search}
              onChange={(e) => updateSearch(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 rounded-lg py-2 pl-10 pr-4 focus:outline-none focus:border-primary w-full md:w-64"
            />
          </div>
          
          <div className="flex bg-zinc-900 rounded-lg p-1 border border-zinc-800">
            {(['all', 'live', 'offline'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-md text-xs font-bold uppercase tracking-wider transition-all ${
                  filter === f ? 'bg-primary text-dark-bg' : 'text-zinc-500 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="youtube-grid">
        {sortedStreamers.map(streamer => (
          <StreamCard 
            key={streamer.id} 
            streamer={{
              ...streamer, 
              isLive: liveStatusMap[streamer.id]?.isLive,
              liveThumbnail: liveStatusMap[streamer.id]?.thumbnail,
              profilePic: liveStatusMap[streamer.id]?.profilePic || streamer.profilePic
            }} 
          />
        ))}
      </div>

      {sortedStreamers.length === 0 && (
        <div className="text-center py-20 text-zinc-500 italic">
          No streamers found matching your criteria.
        </div>
      )}
    </div>
  );
};
