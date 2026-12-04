import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Track, RepeatMode } from '../types/music';

const STORAGE_KEY = 'aura_mobile_playlist_v3_figma';
const QUEUE_STORAGE_KEY = 'aura_mobile_queue_v3_figma';
const CURRENT_INDEX_KEY = 'aura_mobile_current_index_v3_figma';

export const INITIAL_MOBILE_TRACKS: Track[] = [];

// Helper to filter out legacy template dummy songs
const isRealUserTrack = (t: any): boolean => {
  if (!t || !t.id || typeof t.title !== 'string') return false;
  if (t.id.startsWith('figma-')) return false;
  const legacyTitles = new Set([
    'Toxic',
    'Around the World',
    'In the End',
    'Chop Suey!',
    'Circles',
    'Tití Me Preguntó',
    'Enter Sandman',
    'The Reason',
    'Master of Puppets',
  ]);
  return !legacyTitles.has(t.title);
};

export function useMobilePlaylist() {
  const [tracks, setTracks] = useState<Track[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const cleaned = parsed.filter(isRealUserTrack);
          return cleaned;
        }
      }
    } catch {}
    return [];
  });

  const [queue, setQueue] = useState<Track[]>(() => {
    try {
      const savedQ = localStorage.getItem(QUEUE_STORAGE_KEY);
      if (savedQ) {
        const parsed = JSON.parse(savedQ);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const cleaned = parsed.filter(isRealUserTrack);
          return cleaned;
        }
      }
    } catch {}
    return [];
  });

  const [currentTrackIndex, setCurrentTrackIndex] = useState<number | null>(() => {
    try {
      const savedIdx = localStorage.getItem(CURRENT_INDEX_KEY);
      if (savedIdx !== null) {
        const idx = parseInt(savedIdx, 10);
        if (!isNaN(idx)) return idx;
      }
    } catch {}
    return null;
  });

  const [isShuffle, setIsShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('all');
  const shuffledOrderRef = useRef<number[]>([]);

  // Synchronous refs to prevent React asynchronous state lag when switching playlists or tracks
  const queueRef = useRef<Track[]>(queue);
  const currentTrackIndexRef = useRef<number | null>(currentTrackIndex);
  const repeatModeRef = useRef<RepeatMode>(repeatMode);

  useEffect(() => { queueRef.current = queue; }, [queue]);
  useEffect(() => { currentTrackIndexRef.current = currentTrackIndex; }, [currentTrackIndex]);
  useEffect(() => { repeatModeRef.current = repeatMode; }, [repeatMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tracks));
    } catch {}
  }, [tracks]);

  useEffect(() => {
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    } catch {}
  }, [queue]);

  useEffect(() => {
    try {
      if (currentTrackIndex !== null) {
        localStorage.setItem(CURRENT_INDEX_KEY, currentTrackIndex.toString());
      }
    } catch {}
  }, [currentTrackIndex]);

  const currentTrack = useMemo(() => {
    if (currentTrackIndex === null || currentTrackIndex < 0 || currentTrackIndex >= queue.length) {
      return null;
    }
    return queue[currentTrackIndex];
  }, [queue, currentTrackIndex]);

  const shuffleQueue = useCallback((sourceQueue: Track[]): number[] => {
    const indices = sourceQueue.map((_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    return indices;
  }, []);

  const toggleShuffle = useCallback(() => {
    setIsShuffle((prev) => {
      const next = !prev;
      if (next && queue.length > 0) {
        const shuffled = shuffleQueue(queue);
        if (currentTrackIndex !== null) {
          const currentPosInShuffled = shuffled.indexOf(currentTrackIndex);
          if (currentPosInShuffled !== -1) {
            shuffled.splice(currentPosInShuffled, 1);
            shuffled.unshift(currentTrackIndex);
          }
        }
        shuffledOrderRef.current = shuffled;
      }
      return next;
    });
  }, [queue, currentTrackIndex, shuffleQueue]);

  const toggleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  const getNextIndex = useCallback((): number | null => {
    const q = queueRef.current;
    const curIdx = currentTrackIndexRef.current;
    const rep = repeatModeRef.current;

    if (q.length === 0) return null;
    if (rep === 'one' && curIdx !== null) {
      return curIdx;
    }
    if (isShuffle && shuffledOrderRef.current.length === q.length) {
      const currentPos = shuffledOrderRef.current.indexOf(curIdx ?? 0);
      if (currentPos !== -1 && currentPos + 1 < shuffledOrderRef.current.length) {
        return shuffledOrderRef.current[currentPos + 1];
      }
      if (rep === 'all') {
        return shuffledOrderRef.current[0];
      }
      return null;
    }
    const current = curIdx ?? -1;
    if (current + 1 < q.length) {
      return current + 1;
    }
    if (rep === 'all') {
      return 0; // Wraps smoothly to start of playlist
    }
    return null;
  }, [isShuffle]);

  const getPrevIndex = useCallback((): number | null => {
    const q = queueRef.current;
    const curIdx = currentTrackIndexRef.current;
    const rep = repeatModeRef.current;

    if (q.length === 0) return null;
    if (rep === 'one' && curIdx !== null) {
      return curIdx;
    }
    if (isShuffle && shuffledOrderRef.current.length === q.length) {
      const currentPos = shuffledOrderRef.current.indexOf(curIdx ?? 0);
      if (currentPos > 0) {
        return shuffledOrderRef.current[currentPos - 1];
      }
      if (rep === 'all') {
        return shuffledOrderRef.current[shuffledOrderRef.current.length - 1];
      }
      return null;
    }
    const current = curIdx ?? 0;
    if (current - 1 >= 0) {
      return current - 1;
    }
    if (rep === 'all') {
      return q.length - 1;
    }
    return 0;
  }, [isShuffle]);

  const playQueue = useCallback((newQueue: Track[], startIndex: number = 0): Track | null => {
    if (!newQueue || newQueue.length === 0) return null;
    const clampedIndex = Math.max(0, Math.min(startIndex, newQueue.length - 1));
    queueRef.current = newQueue;
    currentTrackIndexRef.current = clampedIndex;
    setQueue(newQueue);
    setCurrentTrackIndex(clampedIndex);
    return newQueue[clampedIndex];
  }, []);

  const playInQueue = useCallback((newQueue: Track[], startIndex: number = 0) => {
    playQueue(newQueue, startIndex);
  }, [playQueue]);

  const playTrackAtomic = useCallback((track: Track): number => {
    const prevQueue = queueRef.current;
    const existingIdx = prevQueue.findIndex((t) => t.id === track.id);
    if (existingIdx !== -1) {
      currentTrackIndexRef.current = existingIdx;
      setCurrentTrackIndex(existingIdx);
      return existingIdx;
    }
    const newQueue = [...prevQueue, track];
    const newIdx = newQueue.length - 1;
    queueRef.current = newQueue;
    currentTrackIndexRef.current = newIdx;
    setQueue(newQueue);
    setCurrentTrackIndex(newIdx);
    return newIdx;
  }, []);

  const addToQueue = useCallback((newTracks: Track[]) => {
    setQueue((prev) => {
      const next = [...prev, ...newTracks];
      queueRef.current = next;
      return next;
    });
  }, []);

  const importTracksToLibrary = useCallback((newTracks: Track[]) => {
    setTracks((prev) => {
      const existingIds = new Set(prev.map((t) => t.id));
      const filtered = newTracks.filter((t) => !existingIds.has(t.id));
      return [...filtered, ...prev];
    });
    setQueue((prev) => {
      const next = [...prev, ...newTracks];
      queueRef.current = next;
      return next;
    });
  }, []);

  const setCurrentTrackIndexDirect = useCallback((idx: number | null) => {
    currentTrackIndexRef.current = idx;
    setCurrentTrackIndex(idx);
  }, []);

  return {
    tracks,
    setTracks,
    queue,
    queueRef,
    currentTrack,
    currentTrackIndex,
    currentTrackIndexRef,
    setCurrentTrackIndex: setCurrentTrackIndexDirect,
    isShuffle,
    repeatMode,
    playQueue,
    playInQueue,
    playTrackAtomic,
    addToQueue,
    importTracksToLibrary,
    getNextIndex,
    getPrevIndex,
    toggleShuffle,
    toggleRepeat,
  };
}
