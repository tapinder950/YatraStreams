import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Search, LogOut, LogIn, Menu, LayoutGrid, Users } from 'lucide-react';
import { useAuth } from './AuthProvider';
import logo from '../assets/logo.webp';
import { AuthModal } from './AuthModal';

export const Navbar: React.FC<{ onMenuClick: () => void }> = ({ onMenuClick }) => {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isAuthModalOpen, setIsAuthModalOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');

  React.useEffect(() => {
    const params = new URLSearchParams(location.search);
    setSearchQuery(location.pathname === '/streamers' ? params.get('q') || '' : '');
  }, [location.pathname, location.search]);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const handleSearch = () => {
    const query = searchQuery.trim();
    navigate(query ? `/streamers?q=${encodeURIComponent(query)}` : '/streamers');
  };

  return (
    <nav className="fixed top-0 left-0 right-0 h-[4.5rem] bg-dark-bg/78 backdrop-blur-xl border-b border-primary/10 shadow-[0_10px_40px_rgba(0,0,0,0.35)] z-50 px-4 flex items-center justify-between">
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <div className="flex items-center gap-4">
        <button onClick={onMenuClick} className="p-2 hover:bg-white/10 rounded-full lg:hidden">
          <Menu className="w-6 h-6" />
        </button>
        <Link to="/" className="flex items-center gap-3">
          <div className="relative">
            <div className="absolute inset-0 bg-primary/20 blur-md rounded-xl" />
            <img
              src={logo}
              alt="Yatra Streams logo"
              className="relative w-11 h-11 rounded-xl object-cover border border-primary/20 shadow-[0_0_28px_rgba(242,194,48,0.18)]"
            />
          </div>
          <div className="hidden sm:block">
            <span className="block font-display font-bold text-xl tracking-tight text-white">
              Yatra <span className="text-primary">Streams</span>
            </span>
            <span className="block text-[10px] uppercase tracking-[0.35em] text-zinc-500">
              Watch the realm live
            </span>
          </div>
        </Link>
      </div>

      <div className="flex-1 max-w-2xl mx-4 hidden md:block">
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 group-focus-within:text-primary transition-colors" />
          <input
            type="text"
            placeholder="Search characters or streamers..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                handleSearch();
              }
            }}
            className="w-full bg-dark-card/85 border border-primary/10 rounded-full py-2 pl-10 pr-12 focus:outline-none focus:border-primary transition-all"
          />
          <button
            type="button"
            onClick={handleSearch}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-primary px-3 py-1.5 text-dark-bg transition-all hover:bg-primary/90"
            aria-label="Search streamers"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        <Link to="/streamers" className="hidden sm:flex items-center gap-2 px-3 py-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white transition-colors">
          <Users className="w-5 h-5" />
          <span className="font-bold text-sm">Streamers</span>
        </Link>
        <Link to="/watch-party" className="p-2 hover:bg-white/10 rounded-full text-zinc-400 hover:text-white transition-colors" title="Watch Party">
          <LayoutGrid className="w-6 h-6" />
        </Link>
        
        {user ? (
          <div className="flex items-center gap-3">
            {isAdmin && (
              <Link to="/admin" className="hidden sm:block text-xs font-bold uppercase tracking-widest text-primary border border-primary/30 px-2 py-1 rounded hover:bg-primary/10 transition-colors">
                Admin
              </Link>
            )}
            <div className="w-8 h-8 rounded-full overflow-hidden border border-white/20">
              <img
                src={user.user_metadata?.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.id}`}
                alt="Profile"
                referrerPolicy="no-referrer"
              />
            </div>
            <button type="button" onClick={handleLogout} className="p-2 hover:bg-white/10 rounded-full text-zinc-400 hover:text-white transition-colors">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setIsAuthModalOpen(true)}
            className="flex items-center gap-2 bg-primary text-dark-bg font-bold px-4 py-2 rounded-full hover:bg-primary/90 transition-all active:scale-95"
          >
            <LogIn className="w-4 h-4" />
            <span className="hidden sm:inline">Sign In</span>
          </button>
        )}
      </div>
    </nav>
  );
};
