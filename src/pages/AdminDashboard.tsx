import React, { useState, useEffect } from 'react';
import { Streamer, ServerEvent } from '../types';
import { Plus, Edit2, Trash2, Save, X, Radio, Calendar } from 'lucide-react';
import { useAuth } from '../components/AuthProvider';
import { Navigate } from 'react-router-dom';
import {
  CACHE_KEYS,
  deleteEvent,
  deleteStreamer,
  fetchEvents,
  fetchStreamers,
  readCachedValue,
  saveEvent,
  saveStreamer,
  setStreamerLiveState,
  subscribeToTable,
  writeCachedValue,
} from '../lib/supabase';

export const AdminDashboard: React.FC = () => {
  const { isAdmin, loading } = useAuth();
  const [streamers, setStreamers] = useState<Streamer[]>(() => readCachedValue<Streamer[]>(CACHE_KEYS.adminStreamers, []));
  const [events, setEvents] = useState<ServerEvent[]>(() => readCachedValue<ServerEvent[]>(CACHE_KEYS.adminEvents, []));
  const [streamersError, setStreamersError] = useState<string | null>(null);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [streamersLoading, setStreamersLoading] = useState(() => readCachedValue<Streamer[]>(CACHE_KEYS.adminStreamers, []).length === 0);
  const [eventsLoading, setEventsLoading] = useState(() => readCachedValue<ServerEvent[]>(CACHE_KEYS.adminEvents, []).length === 0);
  const [activeTab, setActiveTab] = useState<'streamers' | 'events'>('streamers');
  
  const [editingStreamer, setEditingStreamer] = useState<Partial<Streamer> | null>(null);
  const [editingEvent, setEditingEvent] = useState<Partial<ServerEvent> | null>(null);

  useEffect(() => {
    if (!isAdmin) return;
    let isActive = true;

    const syncStreamers = async (showLoading = false) => {
      if (showLoading && isActive) {
        setStreamersLoading(true);
      }

      try {
        setStreamersError(null);
        const nextStreamers = await fetchStreamers();
        if (!isActive) return;
        setStreamers(nextStreamers);
        writeCachedValue(CACHE_KEYS.adminStreamers, nextStreamers);
      } catch (error) {
        console.error('Unable to load admin streamers:', error);
        if (isActive) {
          setStreamersError(error instanceof Error ? error.message : 'Unable to load streamers.');
        }
      } finally {
        if (isActive) {
          setStreamersLoading(false);
        }
      }
    };

    const syncEvents = async (showLoading = false) => {
      if (showLoading && isActive) {
        setEventsLoading(true);
      }

      try {
        setEventsError(null);
        const nextEvents = await fetchEvents();
        if (!isActive) return;
        setEvents(nextEvents);
        writeCachedValue(CACHE_KEYS.adminEvents, nextEvents);
      } catch (error) {
        console.error('Unable to load admin events:', error);
        if (isActive) {
          setEventsError(error instanceof Error ? error.message : 'Unable to load events.');
        }
      } finally {
        if (isActive) {
          setEventsLoading(false);
        }
      }
    };

    void syncStreamers(streamers.length === 0);
    void syncEvents(events.length === 0);
    const unsubscribeStreamers = subscribeToTable('streamers', () => {
      void syncStreamers();
    });
    const unsubscribeEvents = subscribeToTable('events', () => {
      void syncEvents();
    });
    const pollId = setInterval(() => {
      void syncStreamers();
      void syncEvents();
    }, 30000);

    return () => {
      isActive = false;
      clearInterval(pollId);
      unsubscribeStreamers();
      unsubscribeEvents();
    };
  }, [isAdmin]);

  if (loading) return <div className="flex items-center justify-center h-64">Loading...</div>;
  if (!isAdmin) return <Navigate to="/" />;

  const handleSaveStreamer = async () => {
    if (!editingStreamer?.name || !editingStreamer?.characterName) return;
    try {
      await saveStreamer({
        ...editingStreamer,
        isLive: editingStreamer.isLive ?? false,
        lastLiveAt: editingStreamer.lastLiveAt || new Date().toISOString(),
      });
      setEditingStreamer(null);
    } catch (e) { console.error(e); }
  };

  const handleSaveEvent = async () => {
    if (!editingEvent?.title || !editingEvent?.date) return;
    try {
      await saveEvent({
        ...editingEvent,
        date: new Date(editingEvent.date).toISOString(),
      });
      setEditingEvent(null);
    } catch (e) { console.error(e); }
  };

  return (
    <div className="space-y-8 pb-20">
      {(streamersError || eventsError) && (
        <div className="rounded-2xl border border-secondary/20 bg-secondary/10 px-4 py-3 text-sm text-red-200">
          {[streamersError, eventsError].filter(Boolean).join(' ')}
        </div>
      )}
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-display font-bold">Admin Dashboard</h1>
        <div className="flex bg-zinc-900 rounded-lg p-1 border border-white/5">
          <button 
            onClick={() => setActiveTab('streamers')}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'streamers' ? 'bg-primary text-dark-bg' : 'text-zinc-500 hover:text-white'}`}
          >
            Streamers
          </button>
          <button 
            onClick={() => setActiveTab('events')}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-all ${activeTab === 'events' ? 'bg-primary text-dark-bg' : 'text-zinc-500 hover:text-white'}`}
          >
            Events
          </button>
        </div>
      </div>

      {activeTab === 'streamers' ? (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Radio className="w-5 h-5 text-primary" /> Manage Streamers
            </h2>
            <button 
              onClick={() => setEditingStreamer({})}
              className="flex items-center gap-2 bg-primary text-dark-bg font-bold px-4 py-2 rounded-lg hover:bg-primary/90 transition-all"
            >
              <Plus className="w-5 h-5" /> Add Streamer
            </button>
          </div>

          <div className="bg-zinc-900 rounded-2xl border border-white/5 overflow-hidden">
            {streamersLoading && streamers.length === 0 ? (
              <div className="flex items-center justify-center py-16 text-zinc-400">Loading streamers...</div>
            ) : (
              <table className="w-full text-left">
                <thead className="bg-black/50 text-zinc-500 text-xs uppercase tracking-widest">
                  <tr>
                    <th className="px-6 py-4">Streamer / Character</th>
                    <th className="px-6 py-4">Platforms</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {streamers.map(s => (
                    <tr key={s.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <img src={s.profilePic || `https://api.dicebear.com/7.x/avataaars/svg?seed=${s.name}`} className="w-10 h-10 rounded-full object-cover" alt="" />
                          <div>
                            <div className="font-bold">{s.characterName}</div>
                            <div className="text-xs text-zinc-500">{s.name}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-2">
                          {s.youtubeId && <span className="text-[10px] bg-red-500/20 text-red-500 px-1.5 py-0.5 rounded font-bold">YT</span>}
                          {s.twitchId && <span className="text-[10px] bg-purple-500/20 text-purple-500 px-1.5 py-0.5 rounded font-bold">TW</span>}
                          {s.kickId && <span className="text-[10px] bg-green-500/20 text-green-500 px-1.5 py-0.5 rounded font-bold">KK</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <button 
                          onClick={() => setStreamerLiveState(s.id, !s.isLive)}
                          className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${s.isLive ? 'bg-secondary text-white' : 'bg-zinc-800 text-zinc-500'}`}
                        >
                          {s.isLive ? 'Live' : 'Offline'}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => setEditingStreamer(s)} className="p-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white"><Edit2 className="w-4 h-4" /></button>
                          <button onClick={() => deleteStreamer(s.id)} className="p-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-secondary"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" /> Manage Events
            </h2>
            <button 
              onClick={() => setEditingEvent({ date: new Date().toISOString().split('T')[0] })}
              className="flex items-center gap-2 bg-primary text-dark-bg font-bold px-4 py-2 rounded-lg hover:bg-primary/90 transition-all"
            >
              <Plus className="w-5 h-5" /> Add Event
            </button>
          </div>
          {/* Similar table for events */}
          <div className="bg-zinc-900 rounded-2xl border border-white/5 overflow-hidden">
            {eventsLoading && events.length === 0 ? (
              <div className="flex items-center justify-center py-16 text-zinc-400">Loading events...</div>
            ) : (
              <table className="w-full text-left">
                <thead className="bg-black/50 text-zinc-500 text-xs uppercase tracking-widest">
                  <tr>
                    <th className="px-6 py-4">Event Title</th>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Type</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {events.map(e => (
                    <tr key={e.id} className="hover:bg-white/5 transition-colors">
                      <td className="px-6 py-4 font-bold">{e.title}</td>
                      <td className="px-6 py-4 text-zinc-400 text-sm">{new Date(e.date).toLocaleDateString()}</td>
                      <td className="px-6 py-4">
                        <span className="bg-zinc-800 text-zinc-400 text-[10px] font-bold px-2 py-1 rounded uppercase">{e.type || 'Event'}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => setEditingEvent({ ...e, date: new Date(e.date).toISOString().split('T')[0] })} className="p-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white"><Edit2 className="w-4 h-4" /></button>
                          <button onClick={() => deleteEvent(e.id)} className="p-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-secondary"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Editing Streamer Modal */}
      {editingStreamer && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setEditingStreamer(null)} />
          <div className="relative w-full max-w-2xl bg-zinc-900 border border-white/10 rounded-2xl p-8 shadow-2xl overflow-y-auto max-h-[90vh]">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-2xl font-bold">{editingStreamer.id ? 'Edit Streamer' : 'Add New Streamer'}</h2>
              <button onClick={() => setEditingStreamer(null)} className="p-2 hover:bg-white/5 rounded-full"><X className="w-6 h-6" /></button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Streamer Name</label>
                  <input 
                    type="text" 
                    value={editingStreamer.name || ''} 
                    onChange={e => setEditingStreamer({...editingStreamer, name: e.target.value})}
                    className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Character Name</label>
                  <input 
                    type="text" 
                    value={editingStreamer.characterName || ''} 
                    onChange={e => setEditingStreamer({...editingStreamer, characterName: e.target.value})}
                    className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Profile Picture URL</label>
                  <input 
                    type="text" 
                    value={editingStreamer.profilePic || ''} 
                    onChange={e => setEditingStreamer({...editingStreamer, profilePic: e.target.value})}
                    className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none"
                  />
                </div>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">YouTube Channel ID</label>
                  <input 
                    type="text" 
                    value={editingStreamer.youtubeId || ''} 
                    onChange={e => setEditingStreamer({...editingStreamer, youtubeId: e.target.value})}
                    className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Twitch Username</label>
                  <input 
                    type="text" 
                    value={editingStreamer.twitchId || ''} 
                    onChange={e => setEditingStreamer({...editingStreamer, twitchId: e.target.value})}
                    className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Kick Username</label>
                  <input 
                    type="text" 
                    value={editingStreamer.kickId || ''} 
                    onChange={e => setEditingStreamer({...editingStreamer, kickId: e.target.value})}
                    className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Bio</label>
                <textarea 
                  value={editingStreamer.bio || ''} 
                  onChange={e => setEditingStreamer({...editingStreamer, bio: e.target.value})}
                  className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none h-32 resize-none"
                />
              </div>
            </div>

            <div className="mt-8 flex justify-end gap-4">
              <button onClick={() => setEditingStreamer(null)} className="px-6 py-3 rounded-xl hover:bg-white/5 font-bold transition-all">Cancel</button>
              <button onClick={handleSaveStreamer} className="bg-primary text-dark-bg px-8 py-3 rounded-xl font-bold hover:bg-primary/90 transition-all flex items-center gap-2">
                <Save className="w-5 h-5" /> Save Streamer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Editing Event Modal */}
      {editingEvent && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setEditingEvent(null)} />
          <div className="relative w-full max-w-md bg-zinc-900 border border-white/10 rounded-2xl p-8 shadow-2xl">
            <h2 className="text-2xl font-bold mb-8">{editingEvent.id ? 'Edit Event' : 'Add New Event'}</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Event Title</label>
                <input 
                  type="text" 
                  value={editingEvent.title || ''} 
                  onChange={e => setEditingEvent({...editingEvent, title: e.target.value})}
                  className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Date</label>
                <input 
                  type="date" 
                  value={editingEvent.date || ''} 
                  onChange={e => setEditingEvent({...editingEvent, date: e.target.value})}
                  className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Image URL</label>
                <input 
                  type="text" 
                  value={editingEvent.imageUrl || ''} 
                  onChange={e => setEditingEvent({...editingEvent, imageUrl: e.target.value})}
                  className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2">Description</label>
                <textarea 
                  value={editingEvent.description || ''} 
                  onChange={e => setEditingEvent({...editingEvent, description: e.target.value})}
                  className="w-full bg-black border border-white/10 rounded-xl py-3 px-4 focus:border-primary outline-none h-24 resize-none"
                />
              </div>
            </div>
            <div className="mt-8 flex justify-end gap-4">
              <button onClick={() => setEditingEvent(null)} className="px-6 py-3 rounded-xl hover:bg-white/5 font-bold transition-all">Cancel</button>
              <button onClick={handleSaveEvent} className="bg-primary text-dark-bg px-8 py-3 rounded-xl font-bold hover:bg-primary/90 transition-all">Save Event</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
