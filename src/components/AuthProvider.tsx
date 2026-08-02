'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!mounted) return;
      if (session?.user) {
        setUser(session.user);
        setLoading(false);
        return;
      }

      // Dev convenience: if no session and test creds are configured in
      // .env.local, auto sign in so the site can be exercised without a
      // manual login. Remove NEXT_PUBLIC_TEST_USER_* to restore normal auth.
      const testEmail = process.env.NEXT_PUBLIC_TEST_USER_EMAIL;
      const testPassword = process.env.NEXT_PUBLIC_TEST_USER_PASSWORD;
      if (testEmail && testPassword) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: testEmail,
          password: testPassword,
        });
        if (!mounted) return;
        if (error) {
          // Network errors (WSL 443 blocked, VPN down, project paused) spam
          // the console every page load with no user-actionable signal.
          // AuthRetryableFetchError / TypeError "Failed to fetch" → silent
          // in dev; other errors (wrong password, etc.) still log.
          const isNetwork =
            error.name === 'AuthRetryableFetchError' ||
            error.message === 'Failed to fetch' ||
            error.message.toLowerCase().includes('fetch');
          if (isNetwork && process.env.NODE_ENV === 'development') {
            // once per session, not every retry
            if (!sessionStorage.getItem('__auth_net_warned')) {
              console.warn('[dev auto-login] network unreachable - supabase requests failing silently');
              sessionStorage.setItem('__auth_net_warned', '1');
            }
          } else {
            console.warn('[dev auto-login] failed:', error.message);
          }
        } else {
          setUser(data.user);
        }
      }
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user ?? null);
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);