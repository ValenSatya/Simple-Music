import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Track } from '../types/music';
import { MobileLyricsService, LyricsData, LyricLine } from '../services/mobileLyricsService';
import { SFMusicNote, SFRadioFill } from './common/AppleIcons';
import { ExtractedColors, toRgba } from '../utils/colorExtractor';

interface MobileLyricsViewProps {
  currentTrack: Track | null;
  currentTime: number;
  onSeek: (seconds: number) => void;
  ambientColor?: string;
  dominantColors?: ExtractedColors | null;
}

export const MobileLyricsView: React.FC<MobileLyricsViewProps> = ({
  currentTrack,
  currentTime,
  onSeek,
  ambientColor,
  dominantColors,
}) => {
  const [lyricsData, setLyricsData] = useState<LyricsData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUserScrolling, setIsUserScrolling] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const userScrollTimerRef = useRef<number | null>(null);
  const lastActiveIndexRef = useRef<number>(-1);

  const activeAmbient = ambientColor || dominantColors?.primary;

  // Fetch lyrics when track changes
  useEffect(() => {
    if (!currentTrack) {
      setLyricsData(null);
      setIsLoading(false);
      return;
    }

    let isMounted = true;
    setIsLoading(true);
    setIsUserScrolling(false);
    lastActiveIndexRef.current = -1;

    MobileLyricsService.getLyrics(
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
      .catch(() => {
        if (isMounted) {
          setLyricsData({
            id: currentTrack.id,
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
      if (userScrollTimerRef.current !== null) {
        window.clearTimeout(userScrollTimerRef.current);
      }
    };
  }, [currentTrack?.id, currentTrack?.title, currentTrack?.artist]);

  // Active lines: either real synced lines or auto-converted kinetic lines
  const activeLines = useMemo(() => {
    if (lyricsData?.lines && lyricsData.lines.length > 0) {
      return lyricsData.lines;
    }
    if (lyricsData?.plain) {
      return MobileLyricsService.generateEstimatedSyncedLyrics(lyricsData.plain, currentTrack?.duration);
    }
    return [];
  }, [lyricsData, currentTrack?.duration]);

  // Find active line index based on current playback time
  const activeIndex = useMemo(() => {
    if (activeLines.length === 0) {
      return -1;
    }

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

  // Scroll to line smoothly
  const scrollToLine = useCallback((index: number, smooth: boolean = true) => {
    const container = containerRef.current;
    const targetEl = lineRefs.current.get(index);
    if (!container || !targetEl) return;

    const containerHeight = container.clientHeight;
    const targetTop = targetEl.offsetTop;
    const targetHeight = targetEl.clientHeight;

    const desiredScrollTop = Math.max(0, targetTop - containerHeight * 0.35 + targetHeight / 2);

    container.scrollTo({
      top: desiredScrollTop,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }, []);

  // Synchronize auto-scroll with active line
  useEffect(() => {
    if (isUserScrolling || activeIndex === -1) return;
    if (activeIndex !== lastActiveIndexRef.current) {
      lastActiveIndexRef.current = activeIndex;
      scrollToLine(activeIndex, true);
    }
  }, [activeIndex, isUserScrolling, scrollToLine]);

  // Handle user manual scroll interaction
  const handleUserInteraction = useCallback(() => {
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
  }, [scrollToLine]);

  // Tap line to seek
  const handleLineClick = (line: LyricLine, index: number) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(10);
      }
    } catch {}

    setIsUserScrolling(false);
    lastActiveIndexRef.current = index;
    onSeek(line.time);
    scrollToLine(index, true);
  };

  const handleReturnToCurrent = () => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(8);
      }
    } catch {}
    setIsUserScrolling(false);
    if (activeIndex >= 0) {
      scrollToLine(activeIndex, true);
    }
  };

  // 1. Loading State
  if (isLoading) {
    return (
      <div className="w-full h-full flex flex-col justify-center px-6 py-8 space-y-5 animate-pulse select-none bg-transparent">
        <div className="h-5 bg-white/[0.08] rounded-full w-3/4" />
        <div className="h-7 bg-white/[0.14] rounded-full w-4/5" />
        <div className="h-5 bg-white/[0.08] rounded-full w-2/3" />
        <div className="h-5 bg-white/[0.05] rounded-full w-3/5" />
        <div className="h-5 bg-white/[0.05] rounded-full w-4/6" />
      </div>
    );
  }

  // 2. No Lyrics Available State
  if (!lyricsData || activeLines.length === 0) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center select-none bg-transparent">
        <div className="w-12 h-12 rounded-full bg-white/[0.04] flex items-center justify-center mb-3 text-neutral-400">
          <SFMusicNote size={22} fill="currentColor" />
        </div>
        <p className="text-sm font-medium text-white mb-1">
          Lirik belum tersedia
        </p>
        <p className="text-xs text-neutral-500 max-w-[220px] leading-relaxed">
          Lagu ini mungkin berupa trek instrumental atau belum terdaftar di basis data.
        </p>
      </div>
    );
  }

  // 3. Kinetic Synced Lyrics State (Auto-scrolled, highlighting active vocal lines)
  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-transparent">
      {/* Floating Re-sync to Current Line Button */}
      {isUserScrolling && activeIndex >= 0 && (
        <button
          onClick={handleReturnToCurrent}
          className="absolute right-4 bottom-5 z-20 w-9 h-9 rounded-full bg-neutral-900/90 backdrop-blur-md text-white flex items-center justify-center shadow-lg active:scale-90 transition-transform"
          aria-label="Kembali ke lirik yang sedang berputar"
        >
          <SFRadioFill size={15} fill="#FFFFFF" />
        </button>
      )}

      {/* Scrollable Synced Lyrics Container (Floating seamlessly without box borders) */}
      <div
        ref={containerRef}
        onWheel={handleUserInteraction}
        onTouchStart={handleUserInteraction}
        className="w-full h-full overflow-y-auto px-6 pt-10 pb-28 scroll-smooth scrollbar-none bg-transparent"
        style={{
          maskImage: 'linear-gradient(to bottom, transparent 0%, black 8%, black 90%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 8%, black 90%, transparent 100%)',
        }}
      >
        <div className="space-y-6">
          {activeLines.map((line, idx) => {
            const isActive = idx === activeIndex;
            const distance = Math.abs(idx - activeIndex);

            return (
              <div
                key={`line-${idx}-${line.time}`}
                ref={(el) => {
                  if (el) lineRefs.current.set(idx, el);
                  else lineRefs.current.delete(idx);
                }}
                onClick={() => handleLineClick(line, idx)}
                className={`cursor-pointer transition-all duration-300 ease-out origin-left will-change-transform ${
                  isActive
                    ? 'text-white font-bold text-[22px] leading-snug scale-[1.03] drop-shadow-[0_2px_14px_rgba(255,255,255,0.35)] opacity-100'
                    : distance === 1
                    ? 'text-neutral-400 font-semibold text-[19px] leading-snug scale-[0.98] opacity-60 hover:opacity-90'
                    : 'text-neutral-500 font-medium text-[18px] leading-snug scale-[0.96] opacity-35 hover:opacity-80'
                }`}
              >
                {line.text || '•••'}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
