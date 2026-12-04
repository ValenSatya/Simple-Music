import { useRef, useState, useEffect, useCallback } from 'react';
import { registerPlugin } from '@capacitor/core';
import { EQBandConfig, EQPreset, CrossfadeSettings, Track } from '../types/music';

const MediaNotification = registerPlugin<any>('MediaNotification');

export const DEFAULT_BANDS: EQBandConfig[] = [
  { frequency: 60, gain: 0, type: 'lowshelf', label: '60Hz', description: 'Sub-bass' },
  { frequency: 170, gain: 0, type: 'peaking', label: '170Hz', description: 'Bass' },
  { frequency: 310, gain: 0, type: 'peaking', label: '310Hz', description: 'Low-mid' },
  { frequency: 600, gain: 0, type: 'peaking', label: '600Hz', description: 'Mid' },
  { frequency: 1000, gain: 0, type: 'peaking', label: '1kHz', description: 'Mid-high' },
  { frequency: 3000, gain: 0, type: 'peaking', label: '3kHz', description: 'Presence' },
  { frequency: 6000, gain: 0, type: 'peaking', label: '6kHz', description: 'Brilliance' },
  { frequency: 14000, gain: 0, type: 'highshelf', label: '14kHz', description: 'Air / Treble' },
];

export const EQ_PRESETS: EQPreset[] = [
  { id: 'flat', name: 'Flat (Default)', gains: [0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'bass_boost', name: 'Bass Boost', gains: [7, 6, 4, 1, 0, 0, 0, 0] },
  { id: 'rock', name: 'Rock', gains: [5, 3, -1, -2, 1, 3, 5, 6] },
  { id: 'pop', name: 'Pop', gains: [-1, 2, 4, 5, 3, 0, -1, -2] },
  { id: 'vocal', name: 'Vocal Clarity', gains: [-3, -1, 1, 4, 5, 4, 2, 0] },
  { id: 'jazz', name: 'Jazz & Acoustic', gains: [3, 2, 1, 2, -1, -1, 2, 3] },
  { id: 'electronic', name: 'Electronic / EDM', gains: [6, 5, 1, 0, -2, 2, 4, 5] },
  { id: 'classical', name: 'Classical', gains: [4, 3, 2, 1, -1, 2, 3, 4] },
];

export function useMobileAudioEngine(options?: {
  currentTrack?: Track | null;
  onTrackEnded?: () => void;
  onPlaybackProgress?: (curTime: number, dur: number) => void;
  onPlaybackError?: (errorMsg: string) => void;
  onNext?: () => void;
  onPrev?: () => void;
}) {
  const currentTrack = options?.currentTrack;
  const onTrackEndedRef = useRef(options?.onTrackEnded);
  const onPlaybackProgressRef = useRef(options?.onPlaybackProgress);
  const onPlaybackErrorRef = useRef(options?.onPlaybackError);
  const onNextRef = useRef(options?.onNext);
  const onPrevRef = useRef(options?.onPrev);

  useEffect(() => {
    onTrackEndedRef.current = options?.onTrackEnded;
    onPlaybackProgressRef.current = options?.onPlaybackProgress;
    onPlaybackErrorRef.current = options?.onPlaybackError;
    onNextRef.current = options?.onNext;
    onPrevRef.current = options?.onPrev;
  });

  const hasTriggeredEndedRef = useRef<boolean>(false);
  const isLoadingSourceRef = useRef<boolean>(false);
  const isTransitioningRef = useRef<boolean>(false);
  const userWantsPlaybackRef = useRef<boolean>(false);
  const pendingPlayRef = useRef<Promise<void> | null>(null);

  // Single solid audio element ref (eliminates dual-deck race conditions and audio HAL conflicts on Android)
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const isPlayingRef = useRef(false);
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(1.0);
  const [isMuted, setIsMuted] = useState(false);
  const [bands, setBands] = useState<EQBandConfig[]>(DEFAULT_BANDS);
  const [currentPreset, setCurrentPreset] = useState<string>('flat');
  const analyserRef = useRef<AnalyserNode | null>(null);

  const [crossfadeSettings, setCrossfadeSettings] = useState<CrossfadeSettings>({
    enabled: true,
    duration: 3,
  });

  // Direct Hardware Audio Volume Sync
  const syncVolume = useCallback((vol: number, muted: boolean) => {
    const effectiveVol = muted ? 0 : Math.max(0, Math.min(1, vol));
    if (audioRef.current) {
      audioRef.current.volume = effectiveVol;
      audioRef.current.muted = muted;
    }
  }, []);

  useEffect(() => {
    syncVolume(volume, isMuted);
  }, [volume, isMuted, syncVolume]);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    syncVolume(clamped, isMuted);
  }, [isMuted, syncVolume]);

  const play = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !el.src || el.src === window.location.href) return;
    userWantsPlaybackRef.current = true;
    syncVolume(volume, isMuted);
    el.autoplay = true;

    // If already playing smoothly, avoid re-triggering play
    if (!el.paused && el.currentTime > 0) {
      setIsPlaying(true);
      setIsBuffering(false);
      isTransitioningRef.current = false;
      isLoadingSourceRef.current = false;
      hasTriggeredEndedRef.current = false;
      return;
    }

    // Keep UI responsive in active play mode with buffering spinner
    setIsPlaying(true);
    setIsBuffering(true);

    try {
      const p = el.play();
      pendingPlayRef.current = p;
      await p;
      pendingPlayRef.current = null;
      setIsPlaying(true);
      setIsBuffering(false);
      isTransitioningRef.current = false;
      isLoadingSourceRef.current = false;
      hasTriggeredEndedRef.current = false;
    } catch (err: any) {
      pendingPlayRef.current = null;
      console.warn('[MobileAudioEngine] Play notice:', err?.name, err?.message);
      if (el.paused && !userWantsPlaybackRef.current) {
        setIsPlaying(false);
        setIsBuffering(false);
        isTransitioningRef.current = false;
        isLoadingSourceRef.current = false;
      }
    }
  }, [syncVolume, volume, isMuted]);

  const pause = useCallback(() => {
    userWantsPlaybackRef.current = false;
    isTransitioningRef.current = false;
    isLoadingSourceRef.current = false;
    hasTriggeredEndedRef.current = false;
    if (pendingPlayRef.current) {
      pendingPlayRef.current = null;
    }
    const el = audioRef.current;
    if (el) {
      el.autoplay = false;
      el.pause();
    }
    setIsPlaying(false);
    setIsBuffering(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) pause();
    else play();
  }, [isPlaying, pause, play]);

  const seek = useCallback((time: number) => {
    const el = audioRef.current;
    if (el && isFinite(time)) {
      try {
        const clamped = Math.max(0, Math.min(time, el.duration || time));
        el.currentTime = clamped;
        setCurrentTime(clamped);
      } catch (err) {
        console.warn('[MobileAudioEngine] Seek error:', err);
      }
      hasTriggeredEndedRef.current = false;
    }
  }, []);

  const prepareTrackChange = useCallback((track?: Track | null) => {
    userWantsPlaybackRef.current = true;
    isLoadingSourceRef.current = true;
    isTransitioningRef.current = true;
    hasTriggeredEndedRef.current = true;

    const el = audioRef.current;
    if (el) {
      try {
        el.pause();
      } catch {}
    }

    setCurrentTime(0);
    const initialDuration = track?.duration && track.duration > 0 ? track.duration : 0;
    setDuration(initialDuration);
    setIsBuffering(true);
    setIsPlaying(true);
  }, []);

  const preloadStandbySource = useCallback((_src: string) => {
    // Single-deck architecture: pre-warming is performed at network/stream cache level
  }, []);

  const loadSource = useCallback((src: string) => {
    if (!src) return;
    const el = audioRef.current;
    if (!el) return;

    userWantsPlaybackRef.current = true;
    hasTriggeredEndedRef.current = true;
    isLoadingSourceRef.current = true;
    isTransitioningRef.current = true;
    setIsBuffering(true);
    setIsPlaying(true);
    setCurrentTime(0);

    syncVolume(volume, isMuted);
    el.autoplay = true;

    try {
      if (el.src !== src) {
        el.src = src;
      }
    } catch (loadErr) {
      console.warn('[MobileAudioEngine] loadSource notice:', loadErr);
    }
  }, [syncVolume, volume, isMuted]);

  const setBandGain = useCallback((index: number, gainDb: number) => {
    const clamped = Math.max(-12, Math.min(12, gainDb));
    setBands((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], gain: clamped };
      return copy;
    });
    setCurrentPreset('custom');
  }, []);

  const applyPreset = useCallback((presetId: string) => {
    const p = EQ_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setBands((prev) =>
      prev.map((band, idx) => {
        const gain = p.gains[idx] ?? 0;
        return { ...band, gain };
      })
    );
    setCurrentPreset(presetId);
  }, []);

  const resetEQ = useCallback(() => {
    applyPreset('flat');
  }, [applyPreset]);

  // Audio Event Listeners for Single Deck
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    let stallTimer: number | null = null;
    const clearStallTimer = () => {
      if (stallTimer !== null) {
        clearTimeout(stallTimer);
        stallTimer = null;
      }
    };

    const handleEnded = () => {
      clearStallTimer();
      if (isTransitioningRef.current || isLoadingSourceRef.current) return;
      if (!hasTriggeredEndedRef.current) {
        userWantsPlaybackRef.current = true;
        hasTriggeredEndedRef.current = true;
        isTransitioningRef.current = true;
        setIsBuffering(true);
        onTrackEndedRef.current?.();
      }
    };

    const handleTime = () => {
      // Do not update currentTime while actively switching tracks or loading a new source!
      if (isLoadingSourceRef.current || isTransitioningRef.current) {
        return;
      }
      if (typeof el.currentTime === 'number' && isFinite(el.currentTime)) {
        if (el.currentTime > 0) {
          hasTriggeredEndedRef.current = false;
        }
        setCurrentTime(el.currentTime);
        onPlaybackProgressRef.current?.(el.currentTime, el.duration);
      }
    };

    const handleDur = () => {
      if (isLoadingSourceRef.current && (!el.duration || !isFinite(el.duration) || el.duration <= 0)) return;
      if (el.duration && isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    };

    const handleWait = () => {
      setIsBuffering(true);
    };

    const handlePlaying = () => {
      clearStallTimer();
      hasTriggeredEndedRef.current = false;
      isLoadingSourceRef.current = false;
      isTransitioningRef.current = false;
      setIsBuffering(false);
      setIsPlaying(true);
    };

    const handleCanPlay = () => {
      isLoadingSourceRef.current = false;
      setIsBuffering(false);
      syncVolume(volume, isMuted);
      if (userWantsPlaybackRef.current || isTransitioningRef.current || isPlayingRef.current) {
        if (el.paused) {
          const p = el.play();
          pendingPlayRef.current = p;
          p.then(() => {
            pendingPlayRef.current = null;
            setIsPlaying(true);
            setIsBuffering(false);
            isTransitioningRef.current = false;
            hasTriggeredEndedRef.current = false;
          }).catch((err) => {
            pendingPlayRef.current = null;
            console.warn('[MobileAudioEngine] CanPlay play notice:', err?.name);
          });
        } else {
          setIsPlaying(true);
          setIsBuffering(false);
          isTransitioningRef.current = false;
          hasTriggeredEndedRef.current = false;
        }
      }
    };

    const handlePause = () => {
      clearStallTimer();
      // Ignore transient pause events strictly while actively switching tracks or loading source
      if (isTransitioningRef.current || isLoadingSourceRef.current) {
        return;
      }
      setIsPlaying(false);
    };

    const handleError = async () => {
      clearStallTimer();
      const err = el.error;
      if (!el.src || el.src === window.location.href || !err || err.code === 1) {
        return;
      }

      // If failing URL was from the server proxy, automatically failover to direct Innertube
      if (el.src.includes('/api/stream/proxy/')) {
        const match = el.src.match(/\/api\/stream\/proxy\/([a-zA-Z0-9_-]{11})/);
        if (match && match[1]) {
          console.log('[MobileAudio] Server proxy failed, performing autonomous direct stream failover...');
          try {
            const { MobileYoutubeService } = await import('../services/mobileYoutubeService');
            const directUrl = await MobileYoutubeService.resolveStreamUrl(match[1], true);
            if (directUrl && directUrl !== el.src) {
              el.src = directUrl;
              el.load();
              el.play().catch(() => {});
              return;
            }
          } catch (failoverErr) {
            console.warn('[MobileAudio] Autonomous direct failover notice:', failoverErr);
          }
        }
      }

      // If direct stream URL failed (code 2, 3 or 4), attempt fresh re-resolution
      if (currentTrack && (err.code === 2 || err.code === 3 || err.code === 4)) {
        try {
          const { MobileYoutubeService } = await import('../services/mobileYoutubeService');
          MobileYoutubeService.clearStreamCache(currentTrack.id);
          const freshUrl = await MobileYoutubeService.resolveStreamUrl(
            currentTrack.id,
            true,
            currentTrack.title,
            currentTrack.artist
          );
          if (freshUrl && freshUrl !== el.src) {
            console.log('[MobileAudio] Autonomous fresh re-resolution succeeded, reloading stream...');
            el.src = freshUrl;
            el.load();
            el.play().catch(() => {});
            return;
          }
        } catch (retryErr) {
          console.warn('[MobileAudio] Direct re-resolution notice:', retryErr);
        }
      }

      const msg = `Audio error code ${err.code}`;
      console.warn('[MobileAudio] Error detected:', msg);
      isTransitioningRef.current = false;
      isLoadingSourceRef.current = false;
      setIsBuffering(false);
      setIsPlaying(false);
      onPlaybackErrorRef.current?.(msg);
    };

    el.addEventListener('timeupdate', handleTime);
    el.addEventListener('durationchange', handleDur);
    el.addEventListener('loadedmetadata', handleDur);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('waiting', handleWait);
    el.addEventListener('stalled', handleWait);
    el.addEventListener('playing', handlePlaying);
    el.addEventListener('canplay', handleCanPlay);
    el.addEventListener('canplaythrough', handleCanPlay);
    el.addEventListener('loadeddata', handleCanPlay);
    el.addEventListener('pause', handlePause);
    el.addEventListener('error', handleError);

    return () => {
      clearStallTimer();
      el.removeEventListener('timeupdate', handleTime);
      el.removeEventListener('durationchange', handleDur);
      el.removeEventListener('loadedmetadata', handleDur);
      el.removeEventListener('ended', handleEnded);
      el.removeEventListener('waiting', handleWait);
      el.removeEventListener('stalled', handleWait);
      el.removeEventListener('playing', handlePlaying);
      el.removeEventListener('canplay', handleCanPlay);
      el.removeEventListener('canplaythrough', handleCanPlay);
      el.removeEventListener('loadeddata', handleCanPlay);
      el.removeEventListener('pause', handlePause);
      el.removeEventListener('error', handleError);
    };
  }, [syncVolume, volume, isMuted]);

  // Stable Refs for MediaSession Handlers
  const playHandlerRef = useRef(play);
  const pauseHandlerRef = useRef(pause);
  const seekHandlerRef = useRef(seek);
  useEffect(() => {
    playHandlerRef.current = play;
    pauseHandlerRef.current = pause;
    seekHandlerRef.current = seek;
  });

  // Native Android MediaNotification & Dynamic Island Action Listener
  useEffect(() => {
    let removeListener: (() => void) | null = null;
    try {
      const listenerPromise = MediaNotification.addListener('mediaAction', (data: { action: string; position?: number }) => {
        if (!data || !data.action) return;
        if (data.action === 'play') {
          playHandlerRef.current();
        } else if (data.action === 'pause') {
          if (isTransitioningRef.current || isLoadingSourceRef.current) {
            return;
          }
          pauseHandlerRef.current();
        } else if (data.action === 'next') {
          onNextRef.current?.();
        } else if (data.action === 'prev') {
          onPrevRef.current?.();
        } else if (data.action === 'seek' && typeof data.position === 'number') {
          seekHandlerRef.current(data.position);
        }
      });
      listenerPromise.then((handle: any) => {
        removeListener = () => handle.remove();
      });
    } catch {}

    return () => {
      if (removeListener) removeListener();
    };
  }, []);

  // 1. Android MediaSession Notification Action Handlers
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    try {
      navigator.mediaSession.setActionHandler('play', () => {
        playHandlerRef.current();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (isTransitioningRef.current || isLoadingSourceRef.current) {
          return;
        }
        pauseHandlerRef.current();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        onNextRef.current?.();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        onPrevRef.current?.();
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (details.seekTime !== undefined && details.seekTime !== null) {
          seekHandlerRef.current(details.seekTime);
        }
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        if (isTransitioningRef.current || isLoadingSourceRef.current) {
          return;
        }
        pauseHandlerRef.current();
      });
    } catch (e) {
      console.warn('[MediaSession] Action handler setup notice:', e);
    }
  }, []);

  // 2. Android MediaSession Notification Widget Metadata
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;

    const thumb = currentTrack.thumbnailUrl || (currentTrack.id ? `https://i.ytimg.com/vi/${currentTrack.id}/hqdefault.jpg` : '');
    const artworks: MediaImage[] = thumb
      ? [
          { src: thumb, sizes: '96x96' },
          { src: thumb, sizes: '128x128' },
          { src: thumb, sizes: '192x192' },
          { src: thumb, sizes: '256x256' },
          { src: thumb, sizes: '512x512' },
        ]
      : [];

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title || 'Lagu',
        artist: currentTrack.artist || 'Simple Music',
        album: currentTrack.album || 'Simple Music',
        artwork: artworks,
      });
    } catch (e) {
      console.warn('[MediaSession] Metadata setup notice:', e);
    }

    try {
      MediaNotification.updateMetadata({
        title: currentTrack.title || 'Simple Music',
        artist: currentTrack.artist || 'Simple Music',
        coverUrl: thumb,
        duration: duration || currentTrack.duration || 0,
        isPlaying,
        position: currentTime,
      }).catch(() => {});
    } catch {}
  }, [currentTrack]);

  // 3. Android MediaSession Notification Playback State
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {}

    try {
      MediaNotification.updatePlaybackState({
        isPlaying,
        position: currentTime,
      }).catch(() => {});
    } catch {}
  }, [isPlaying]);

  // 4. Android MediaSession Timeline Position
  useEffect(() => {
    if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return;
    if (duration > 0 && isFinite(duration)) {
      try {
        navigator.mediaSession.setPositionState({
          duration: Math.max(0, duration),
          playbackRate: 1,
          position: Math.min(Math.max(0, currentTime), duration),
        });
      } catch {}
    }
  }, [duration, isPlaying]);

  return {
    audioRef,
    audioRefA: audioRef,
    audioRefB: audioRef,
    activeDeck: 'A' as const,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    isMuted,
    bands,
    currentPreset,
    crossfadeSettings,
    analyserRef,
    play,
    pause,
    togglePlay,
    seek,
    setVolume,
    prepareTrackChange,
    loadSource,
    preloadStandbySource,
    setBandGain,
    applyPreset,
    resetEQ,
    setCrossfadeSettings,
  };
}
