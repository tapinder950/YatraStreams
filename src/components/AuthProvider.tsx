import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  ensureUserProfile,
  fetchUserProfile,
  getUserProfileCacheKey,
  hasSupabaseConfig,
  isAdminEmail,
  readCachedValue,
  removeCachedValue,
  signOutUser,
  subscribeToUserProfile,
  supabase,
  writeCachedValue,
} from '../lib/supabase';
import type { UserProfile } from '../types';

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  isAdmin: false,
  logout: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const mountedRef = useRef(true);
  const profileRequestRef = useRef(0);
  const isLoggingOutRef = useRef(false);

  const readCachedProfile = useCallback((userId: string) => {
    return readCachedValue<UserProfile | null>(getUserProfileCacheKey(userId), null);
  }, []);

  const syncProfile = useCallback(
    async (currentUser: User, options?: { useCache?: boolean; blockUi?: boolean }) => {
      const requestId = ++profileRequestRef.current;
      const cachedProfile = options?.useCache ? readCachedProfile(currentUser.id) : null;

      if (cachedProfile && mountedRef.current) {
        setProfile(cachedProfile);
      }

      if (options?.blockUi !== false && !cachedProfile && mountedRef.current) {
        setLoading(true);
      } else if (cachedProfile && mountedRef.current) {
        setLoading(false);
      }

      try {
        const nextProfile = (await fetchUserProfile(currentUser.id)) || (await ensureUserProfile(currentUser));
        if (!mountedRef.current || profileRequestRef.current !== requestId) {
          return;
        }

        setProfile(nextProfile);
        writeCachedValue(getUserProfileCacheKey(currentUser.id), nextProfile);
      } catch (error) {
        console.error('Profile sync failed:', error);
      } finally {
        if (mountedRef.current && profileRequestRef.current === requestId) {
          setLoading(false);
        }
      }
    },
    [readCachedProfile]
  );

  useEffect(() => {
    mountedRef.current = true;
    const safetyTimeout = setTimeout(() => {
      if (mountedRef.current) {
        console.warn('Auth loading timed out, releasing UI.');
        setLoading(false);
      }
    }, 9000);

    const bootstrap = async () => {
      if (!hasSupabaseConfig) {
        if (mountedRef.current) {
          setLoading(false);
        }
        return;
      }

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const currentUser = session?.user ?? null;
        if (!mountedRef.current) return;

        if (isLoggingOutRef.current && currentUser) {
          return;
        }

        setUser(currentUser);

        if (currentUser) {
          await syncProfile(currentUser, { useCache: true });
        } else if (mountedRef.current) {
          setProfile(null);
        }
      } catch (error) {
        console.error('Auth bootstrap failed:', error);
      } finally {
        if (mountedRef.current) {
          setLoading(false);
        }
      }
    };

    void bootstrap();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const currentUser = session?.user ?? null;
      if (!mountedRef.current) return;

      if (isLoggingOutRef.current && currentUser) {
        return;
      }

      setUser(currentUser);

      if (!currentUser) {
        isLoggingOutRef.current = false;
        profileRequestRef.current += 1;
        setProfile(null);
        setLoading(false);
        return;
      }

      await syncProfile(currentUser, { useCache: true });
    });

    return () => {
      mountedRef.current = false;
      clearTimeout(safetyTimeout);
      subscription.unsubscribe();
    };
  }, [syncProfile]);

  useEffect(() => {
    if (!user || !hasSupabaseConfig) {
      return;
    }

    const unsubscribe = subscribeToUserProfile(user.id, () => {
      void syncProfile(user, { blockUi: false });
    });

    return () => {
      unsubscribe();
    };
  }, [user, syncProfile]);

  const isAdmin = profile?.role === 'admin' || isAdminEmail(user?.email);
  const logout = async () => {
    const previousUser = user;
    const previousProfile = profile;
    const previousCacheKey = previousUser ? getUserProfileCacheKey(previousUser.id) : null;
    setLoading(true);
    isLoggingOutRef.current = true;

    try {
      profileRequestRef.current += 1;
      await signOutUser();
      if (mountedRef.current) {
        if (previousCacheKey) {
          removeCachedValue(previousCacheKey);
        }
        setProfile(null);
        setUser(null);
        setLoading(false);
      }
      isLoggingOutRef.current = false;
    } catch (error) {
      console.error('Sign out failed:', error);
      isLoggingOutRef.current = false;
      if (mountedRef.current) {
        setUser(previousUser);
        setProfile(previousProfile);
        setLoading(false);
      }
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, isAdmin, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
