import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Users, LayoutGrid, Trophy, History, Heart, ShieldCheck } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { useStreams } from './StreamProvider';

export const Sidebar: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const { isAdmin } = useAuth();
  const { liveStatusMap } = useStreams();

  const liveCount = Object.values(liveStatusMap).filter((s: any) => s.isLive).length;

  const navItems = [
    { icon: Home, label: 'Home', path: '/' },
    { icon: Users, label: 'Streamers', path: '/streamers', badge: liveCount > 0 ? liveCount : null },
    { icon: LayoutGrid, label: 'Watch Party', path: '/watch-party' },
    { icon: Trophy, label: 'Events', path: '/events' },
  ];

  const userItems = [
    { icon: Heart, label: 'Favorites', path: '/favorites' },
    { icon: History, label: 'History', path: '/history' },
  ];

  const sidebarClasses = `
    fixed top-[4.5rem] left-0 bottom-0 w-64 bg-dark-card/90 backdrop-blur-xl border-r border-primary/10 z-40 transition-transform duration-300 ease-in-out
    ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
  `;

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-30 lg:hidden" 
          onClick={onClose}
        />
      )}

      <aside className={sidebarClasses}>
        <div className="p-4 space-y-6 overflow-y-auto h-full">
          <div className="space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => onClose()}
                className={({ isActive }) => `
                  flex items-center justify-between px-4 py-3 rounded-xl transition-all
                  ${isActive 
                    ? 'bg-primary/12 text-primary font-bold border border-primary/10' 
                    : 'text-zinc-400 border border-transparent hover:bg-white/5 hover:text-white'}
                `}
              >
                <div className="flex items-center gap-4">
                  <item.icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="bg-secondary text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            ))}
          </div>

          <div className="pt-4 border-t border-primary/10 space-y-1">
            <h3 className="px-4 text-xs font-bold uppercase tracking-widest text-zinc-500 mb-2">You</h3>
            {userItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                onClick={() => onClose()}
                className={({ isActive }) => `
                  flex items-center gap-4 px-4 py-3 rounded-xl transition-all
                  ${isActive 
                    ? 'bg-primary/12 text-primary font-bold border border-primary/10' 
                    : 'text-zinc-400 border border-transparent hover:bg-white/5 hover:text-white'}
                `}
              >
                <item.icon className="w-5 h-5" />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>

          {isAdmin && (
            <div className="pt-4 border-t border-primary/10 space-y-1">
              <h3 className="px-4 text-xs font-bold uppercase tracking-widest text-primary mb-2">Management</h3>
              <NavLink
                to="/admin"
                onClick={() => onClose()}
                className={({ isActive }) => `
                  flex items-center gap-4 px-4 py-3 rounded-xl transition-all
                  ${isActive 
                    ? 'bg-primary/12 text-primary font-bold border border-primary/10' 
                    : 'text-zinc-400 border border-transparent hover:bg-white/5 hover:text-white'}
                `}
              >
                <ShieldCheck className="w-5 h-5" />
                <span>Admin Dashboard</span>
              </NavLink>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
