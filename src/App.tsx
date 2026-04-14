import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './components/AuthProvider';
import { StreamProvider } from './components/StreamProvider';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { Home } from './pages/Home';
import { Streamers } from './pages/Streamers';
import { MultiView } from './pages/MultiView';
import { StreamerProfile } from './pages/StreamerProfile';
import { AdminDashboard } from './pages/AdminDashboard';
import { Events } from './pages/Events';
import { Favorites } from './pages/Favorites';
import { History } from './pages/History';
import { hasSupabaseConfig } from './lib/supabase';

export default function App() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <AuthProvider>
      <StreamProvider>
        <Router>
          <div className="app-shell min-h-screen bg-dark-bg text-white text-sans">
            <Navbar onMenuClick={() => setIsSidebarOpen(!isSidebarOpen)} />
            <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
            
            <main className="pt-24 px-4 lg:pl-72 lg:pr-8 max-w-[1600px] mx-auto transition-all duration-300">
              {hasSupabaseConfig ? (
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/streamers" element={<Streamers />} />
                  <Route path="/watch-party" element={<MultiView />} />
                  <Route path="/multi-view" element={<Navigate to="/watch-party" replace />} />
                  <Route path="/events" element={<Events />} />
                  <Route path="/favorites" element={<Favorites />} />
                  <Route path="/history" element={<History />} />
                  <Route path="/streamer/:id" element={<StreamerProfile />} />
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="*" element={<div className="text-center py-20">Page not found</div>} />
                </Routes>
              ) : (
                <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center py-10">
                  <div className="max-w-2xl w-full rounded-3xl border border-primary/15 bg-dark-card/85 backdrop-blur-xl shadow-2xl p-8 text-center">
                    <p className="text-xs uppercase tracking-[0.4em] text-primary mb-4">Setup Required</p>
                    <h1 className="text-3xl font-display font-bold text-white">Connect Supabase to Yatra Streams</h1>
                    <p className="text-zinc-400 mt-4 leading-relaxed">
                      The app is loading, but `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are not set yet.
                      Add them to your `.env.local`, restart the dev server, and the full app will appear.
                    </p>
                    <div className="mt-6 rounded-2xl bg-black/35 border border-white/8 p-4 text-left text-sm text-zinc-300">
                      <p className="font-bold text-white mb-2">Needed in `.env.local`</p>
                      <p>`VITE_SUPABASE_URL=https://your-project.supabase.co`</p>
                      <p>`VITE_SUPABASE_ANON_KEY=your-anon-key`</p>
                    </div>
                  </div>
                </div>
              )}
            </main>
          </div>
        </Router>
      </StreamProvider>
    </AuthProvider>
  );
}
