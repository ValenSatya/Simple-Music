import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Track } from '../types/music';
import { LyricsService, LyricsData, LyricLine } from '../services/lyricsService';
import { needsRomanization, hasKanjiOrHanzi, romanizeLineOffline } from '../utils/romanize';

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function useLyrics(
  currentTrack: Track | null,
  currentTime: number = 0,
  onSeek?: (seconds: number) => void,
  duration: number = 0,
  romanizeEnabled: boolean = true
) {
  const [lyricsData, setLyricsData] = useState<LyricsData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUserScrolling, setIsUserScrolling] = useState<boolean>(false);
  const [remoteRomanizedMap, setRemoteRomanizedMap] = useState<Record<number, string>>({});

  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Map<number, HTMLElement>>(new Map());
  const userScrollTimerRef = useRef<number | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const lastActiveIndexRef = useRef<number>(-1);
  const romanizeFetchedTrackRef = useRef<string | null>(null);

  // Cancel any active rAF scroll animation cleanly
  const cancelScrollAnim = useCallback(() => {
    if (scrollRafRef.current !== null) {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
  }, []);

  // Fetch lyrics whenever current track changes
  useEffect(() => {
    if (!currentTrack || (!currentTrack.title && !currentTrack.id)) {
      setLyricsData(null);
      setIsLoading(false);
      setRemoteRomanizedMap({});
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setIsUserScrolling(false);
    setRemoteRomanizedMap({});
    lastActiveIndexRef.current = -1;
    romanizeFetchedTrackRef.current = null;
    cancelScrollAnim();

    LyricsService.getLyrics(
      currentTrack.title,
      currentTrack.artist,
      currentTrack.duration,
      currentTrack.id
    )
      .then((data) => {
        if (isMounted) {
          setLyricsData(data);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.warn('[useLyrics] Fetch error:', err);
        if (isMounted) {
          setLyricsData({
            id: currentTrack.id,
            title: currentTrack.title,
            artist: currentTrack.artist,
            synced: false,
            lines: [],
            source: 'none',
            fetchedAt: Date.now(),
          });
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
      cancelScrollAnim();
      if (userScrollTimerRef.current !== null) {
        window.clearTimeout(userScrollTimerRef.current);
      }
    };
  }, [currentTrack?.id, currentTrack?.title, currentTrack?.artist, cancelScrollAnim]);

  // Base active lines list: either real synced lines or estimated generated lines
  const baseLines = useMemo(() => {
    if (!lyricsData) return [];
    if (lyricsData.lines && lyricsData.lines.length > 0) return lyricsData.lines;
    if (lyricsData.plain) {
      const effectiveDuration = duration > 0 ? duration : currentTrack?.duration || 180;
      return LyricsService.generateEstimatedSyncedLyrics(lyricsData.plain, effectiveDuration);
    }
    return [];
  }, [lyricsData, duration, currentTrack?.duration]);

  // Background IPC transliteration upgrade when lyrics contain Kanji/Hanzi and aren't cached yet
  useEffect(() => {
    if (!romanizeEnabled || !lyricsData || baseLines.length === 0) return;
    if (romanizeFetchedTrackRef.current === lyricsData.id) return;

    const indicesToFetch: number[] = [];
    const textsToFetch: string[] = [];

    for (let i = 0; i < baseLines.length; i++) {
      const line = baseLines[i];
      if (!line.romanized && hasKanjiOrHanzi(line.text)) {
        indicesToFetch.push(i);
        textsToFetch.push(line.text);
      }
    }

    if (indicesToFetch.length === 0) return;
    romanizeFetchedTrackRef.current = lyricsData.id;

    let cancelled = false;
    if (window.electronAPI?.romanizeLyrics) {
      window.electronAPI
        .romanizeLyrics(textsToFetch)
        .then((results) => {
          if (cancelled || !Array.isArray(results)) return;
          const updates: Record<number, string> = {};
          let hasAny = false;
          for (let j = 0; j < results.length; j++) {
            const val = results[j];
            if (val && typeof val === 'string' && val.trim()) {
              updates[indicesToFetch[j]] = val.trim();
              hasAny = true;
            }
          }
          if (hasAny) {
            setRemoteRomanizedMap(updates);
            // Persist romanized lines to IndexedDB cache for instant 0ms offline reuse
            if (lyricsData.lines && lyricsData.lines.length === baseLines.length) {
              const updatedData: LyricsData = {
                ...lyricsData,
                lines: lyricsData.lines.map((l, idx) =>
                  updates[idx] ? { ...l, romanized: updates[idx] } : l
                ),
              };
              LyricsService.saveToCache(updatedData).catch(() => {});
            }
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [romanizeEnabled, lyricsData, baseLines]);

  // Active lines enriched with romanized text when romanizeEnabled is true
  const activeLines = useMemo(() => {
    if (!romanizeEnabled) return baseLines;
    return baseLines.map((line, idx) => {
      if (line.romanized) return line;
      if (remoteRomanizedMap[idx]) {
        return { ...line, romanized: remoteRomanizedMap[idx] };
      }
      if (needsRomanization(line.text)) {
        const rom = romanizeLineOffline(line.text);
        if (rom && rom !== line.text) {
          return { ...line, romanized: rom };
        }
      }
      return line;
    });
  }, [baseLines, romanizeEnabled, remoteRomanizedMap]);

  const hasNonLatinLyrics = useMemo(() => {
    return baseLines.some((l) => needsRomanization(l.text));
  }, [baseLines]);

  // Find active line index based on current playback time (+0.15s offset for natural singing pace)
  const activeIndex = useMemo(() => {
    if (activeLines.length === 0) return -1;

    let found = -1;
    for (let i = 0; i < activeLines.length; i++) {
      if (activeLines[i].time <= currentTime + 0.15) {
        found = i;
      } else {
        break;
      }
    }
    return found;
  }, [activeLines, currentTime]);

  // High-refresh-rate 60/120fps GPU-friendly rAF ease-out scroll (eliminates Chromium smooth scroll stutter)
  const scrollToLine = useCallback(
    (index: number, smooth: boolean = true) => {
      const container = containerRef.current;
      const targetEl = lineRefs.current.get(index);
      if (!container || !targetEl) return;

      const containerHeight = container.clientHeight;
      const targetTop = targetEl.offsetTop;
      const targetHeight = targetEl.clientHeight;
      const desiredScrollTop = Math.max(0, targetTop - containerHeight * 0.35 + targetHeight / 2);

      cancelScrollAnim();

      if (!smooth) {
        container.scrollTop = desiredScrollTop;
        return;
      }

      const startTop = container.scrollTop;
      const delta = desiredScrollTop - startTop;
      if (Math.abs(delta) < 1) return;

      const durationMs = 400;
      const startTime = performance.now();

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / durationMs);
        container.scrollTop = startTop + delta * easeOutCubic(progress);
        if (progress < 1) {
          scrollRafRef.current = requestAnimationFrame(step);
        } else {
          scrollRafRef.current = null;
        }
      };

      scrollRafRef.current = requestAnimationFrame(step);
    },
    [cancelScrollAnim]
  );

  // Synchronize auto-scroll with active line
  useEffect(() => {
    if (isUserScrolling || activeIndex === -1) return;
    if (activeIndex !== lastActiveIndexRef.current) {
      lastActiveIndexRef.current = activeIndex;
      scrollToLine(activeIndex, true);
    }
  }, [activeIndex, isUserScrolling, scrollToLine]);

  // Handle user manual scroll interaction (pauses auto-scroll for 3.5s)
  const handleUserInteraction = useCallback(() => {
    cancelScrollAnim();
    setIsUserScrolling(true);
    if (userScrollTimerRef.current !== null) {
      window.clearTimeout(userScrollTimerRef.current);
    }
    userScrollTimerRef.current = window.setTimeout(() => {
      setIsUserScrolling(false);
      if (lastActiveIndexRef.current >= 0) {
        scrollToLine(lastActiveIndexRef.current, true);
      }
    }, 3500);
  }, [scrollToLine, cancelScrollAnim]);

  // Click line to seek audio
  const handleLineClick = useCallback(
    (line: LyricLine, index: number) => {
      setIsUserScrolling(false);
      lastActiveIndexRef.current = index;
      if (onSeek) {
        onSeek(line.time);
      }
      scrollToLine(index, true);
    },
    [onSeek, scrollToLine]
  );

  return {
    lyricsData,
    activeLines,
    hasNonLatinLyrics,
    isLoading,
    activeIndex,
    isUserScrolling,
    containerRef,
    lineRefs,
    scrollToLine,
    handleLineClick,
    handleUserInteraction,
  };
}
