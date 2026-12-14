import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { api } from '../lib/api';
import { errMsg } from '../lib/format';
import { useAuth } from './AuthContext';

// Favorites + notifications shared across the app.
const AppCtx = createContext(null);

export function AppProvider({ children }) {
  const { user } = useAuth();
  const [favIds, setFavIds] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const loadNotifications = useCallback(async () => {
    try {
      setNotifications(await api.notifications.list());
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setFavIds([]);
      setNotifications([]);
      return;
    }
    api.favorites.ids().then(setFavIds).catch(() => {});
    loadNotifications();
    const t = setInterval(loadNotifications, 30000);
    return () => clearInterval(t);
  }, [user, loadNotifications]);

  const toggleFavorite = async (movie) => {
    if (!user) {
      toast.error('Sign in to save favourites', { description: 'Create a free account to build your watchlist.' });
      return false;
    }
    const isFav = favIds.includes(movie.id);
    setFavIds((ids) => (isFav ? ids.filter((x) => x !== movie.id) : [...ids, movie.id]));
    try {
      if (isFav) await api.favorites.remove(movie.id);
      else await api.favorites.add(movie.id);
      toast.success(isFav ? 'Removed from favourites' : 'Added to favourites', { description: movie.title });
    } catch (e) {
      setFavIds((ids) => (isFav ? [...ids, movie.id] : ids.filter((x) => x !== movie.id)));
      toast.error(errMsg(e));
    }
    return !isFav;
  };

  const value = {
    favIds,
    isFavorite: (id) => favIds.includes(id),
    toggleFavorite,
    notifications,
    unread: notifications.filter((n) => !n.read).length,
    refreshNotifications: loadNotifications,
    markAllRead: async () => {
      setNotifications((ns) => ns.map((n) => ({ ...n, read: true })));
      await api.notifications.markAllRead().catch(() => {});
    },
    clearNotifications: async () => {
      setNotifications([]);
      await api.notifications.clear().catch(() => {});
    },
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export const useApp = () => useContext(AppCtx);
