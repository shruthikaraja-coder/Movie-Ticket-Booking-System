import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    api.auth.getUser().then((u) => alive && (setUser(u), setLoading(false))).catch(() => alive && setLoading(false));
    const off = api.auth.onChange((u) => alive && setUser(u));
    return () => {
      alive = false;
      off();
    };
  }, []);

  const refresh = useCallback(async () => setUser(await api.auth.getUser()), []);

  const value = {
    user,
    loading,
    isAdmin: user?.role === 'admin',
    signIn: async (c) => {
      const u = await api.auth.signIn(c);
      setUser(u);
      return u;
    },
    signUp: async (c) => {
      const r = await api.auth.signUp(c);
      if (!r.needsConfirmation) setUser(r.user);
      return r;
    },
    signOut: async () => {
      await api.auth.signOut();
      setUser(null);
    },
    updateProfile: async (p) => setUser(await api.auth.updateProfile(p)),
    refresh,
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
