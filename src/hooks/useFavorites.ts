import { useState, useEffect, useCallback } from 'react';
import { Track } from '../types/music';

const FAVORITES_STORAGE_KEY = 'simple_music_favorites';
const FAVORITES_EVENT = 'simple_music_favorites_changed';

function getStoredFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr);
    }
  } catch {}
  return new Set();
}

export function useFavorites() {
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => getStoredFavorites());

  useEffect(() => {
    const handleStorage = () => {
      setFavoriteIds(getStoredFavorites());
    };
    window.addEventListener(FAVORITES_EVENT, handleStorage);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(FAVORITES_EVENT, handleStorage);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const isFavorite = useCallback(
    (trackIdOrUrl?: string): boolean => {
      if (!trackIdOrUrl) return false;
      return favoriteIds.has(trackIdOrUrl);
    },
    [favoriteIds]
  );

  const toggleFavorite = useCallback((track: Track | { id: string; url?: string }) => {
    const id = track.id;
    const current = getStoredFavorites();
    const isFav = current.has(id);

    if (isFav) {
      current.delete(id);
      if (track.url) current.delete(track.url);
    } else {
      current.add(id);
      if (track.url) current.add(track.url);
    }

    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(current)));
      window.dispatchEvent(new Event(FAVORITES_EVENT));
    } catch {}

    setFavoriteIds(new Set(current));
    return !isFav;
  }, []);

  return {
    favoriteIds,
    isFavorite,
    toggleFavorite,
  };
}
