import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Track, RepeatMode } from '../types/music';
import { useTrackCover } from '../utils/coverArt';
import { useFavorites } from '../hooks/useFavorites';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  Volume1,
  VolumeX,
  Sliders,
  Music,
  CheckCircle2,
  Loader2,
  ListMusic,
  Moon,
  PictureInPicture2,
  Heart,
  Star,
  MoreHorizontal,
  MessageSquareText,
  Download,
} from 'lucide-react';

interface PlayerBarProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  isBuffering?: boolean;
  currentTime: number;
  duration: number;
  bufferedTime?: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: RepeatMode;
  isEqualizerOpen: boolean;
  isQueueOpen?: boolean;
  sleepTimerActive?: boolean;
  sleepTimerFormatted?: string;
  onSetSleepTimer?: (mode: '15' | '30' | '45' | '60' | 'end_of_track' | null) => void;
  onCancelSleepTimer?: () => void;
  onToggleMiniPlayer?: () => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onToggleEqualizer: () => void;
  onToggleQueue?: () => void;
  isOverviewOpen?: boolean;
  onToggleOverview?: () => void;
  onSelectArtist?: (artist: string) => void;
  onStartDownload?: (track: Track) => void;
}

function formatTime(seconds: number): string {
  if (isNaN(seconds) || seconds < 0 || !isFinite(seconds)) return '0:00';
  const totalSecs = Math.floor(seconds);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  const formattedSecs = secs < 10 ? `0${secs}` : `${secs}`;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    const formattedMins = remMins < 10 ? `0${remMins}` : `${remMins}`;
    return `${hrs}:${formattedMins}:${formattedSecs}`;
  }
  return `${mins}:${formattedSecs}`;
}

function formatRemainingTime(currentSecs: number, totalDuration: number): string {
  if (isNaN(totalDuration) || totalDuration <= 0 || !isFinite(totalDuration)) return '-0:00';
  const remaining = Math.max(0, Math.floor(totalDuration - currentSecs));
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const formattedSecs = secs < 10 ? `0${secs}` : `${secs}`;
  return `-${mins}:${formattedSecs}`;
}

export const PlayerBar: React.FC<PlayerBarProps> = ({
  currentTrack,
  isPlaying,
  isBuffering = false,
  currentTime,
  duration,
  bufferedTime = 0,
  volume,
  isMuted,
  isShuffle,
  repeatMode,
  isEqualizerOpen,
  isQueueOpen = false,
  isOverviewOpen = false,
  sleepTimerActive = false,
  sleepTimerFormatted = '',
  onSetSleepTimer,
  onCancelSleepTimer,
  onToggleMiniPlayer,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onToggleRepeat,
  onToggleEqualizer,
  onToggleQueue,
  onToggleOverview,
  onSelectArtist,
  onStartDownload,
}) => {
  const { isFavorite, toggleFavorite } = useFavorites();
  const isLiked = isFavorite(currentTrack?.id);
  const [isSleepTimerMenuOpen, setIsSleepTimerMenuOpen] = useState(false);
  const sleepMenuRef = useRef<HTMLDivElement | null>(null);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [showRemaining, setShowRemaining] = useState(true);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const lastSyncTimeRef = useRef<number>(currentTime);
  const lastSyncTimestampRef = useRef<number>(performance.now());

  const [isDragging, setIsDragging] = useState(false);
  const [dragTime, setDragTime] = useState(0);
  const [isHovering, setIsHovering] = useState(false);
  const [hoverTime, setHoverTime] = useState(0);
  const [hoverRatio, setHoverRatio] = useState(0);

  // Close Sleep Timer & More menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (sleepMenuRef.current && !sleepMenuRef.current.contains(event.target as Node)) {
        setIsSleepTimerMenuOpen(false);
      }
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setIsMoreMenuOpen(false);
      }
    }
    if (isSleepTimerMenuOpen || isMoreMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isSleepTimerMenuOpen, isMoreMenuOpen]);

  const effectiveDuration = duration > 0 ? duration : currentTrack?.duration || 0;
  const displayTime = isDragging ? dragTime : currentTime;
  const progressPercent =
    effectiveDuration > 0
      ? Math.min(100, Math.max(0, (displayTime / effectiveDuration) * 100))
      : 0;
  const bufferedPercent =
    effectiveDuration > 0
      ? Math.min(100, Math.max(0, (bufferedTime / effectiveDuration) * 100))
      : 0;

  // Track latest time and sync base timestamp
  useEffect(() => {
    lastSyncTimeRef.current = currentTime;
    lastSyncTimestampRef.current = performance.now();
    if (!isPlaying && !isDragging) {
      const ratio = effectiveDuration > 0 ? Math.min(1, Math.max(0, currentTime / effectiveDuration)) : 0;
      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${ratio})`;
      }
      if (thumbRef.current) {
        thumbRef.current.style.left = `${(ratio * 100).toFixed(3)}%`;
      }
    }
  }, [currentTime, isPlaying, isDragging, effectiveDuration]);

  // Butter-smooth 60/120fps progress interpolation via requestAnimationFrame
  useEffect(() => {
    if (!isPlaying || isDragging || isBuffering || effectiveDuration <= 0) {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      return;
    }

    const updateFrame = () => {
      const elapsed = (performance.now() - lastSyncTimestampRef.current) / 1000;
      const estimatedTime = Math.min(effectiveDuration, Math.max(0, lastSyncTimeRef.current + elapsed));
      const ratio = effectiveDuration > 0 ? Math.min(1, Math.max(0, estimatedTime / effectiveDuration)) : 0;

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${ratio})`;
      }
      if (thumbRef.current) {
        thumbRef.current.style.left = `${(ratio * 100).toFixed(3)}%`;
      }

      rafIdRef.current = requestAnimationFrame(updateFrame);
    };

    rafIdRef.current = requestAnimationFrame(updateFrame);
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [isPlaying, isDragging, isBuffering, effectiveDuration]);

  const calculateTimeFromEvent = useCallback(
    (e: MouseEvent | React.MouseEvent<HTMLDivElement>): number => {
      if (!progressBarRef.current || effectiveDuration <= 0) return 0;
      const rect = progressBarRef.current.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const ratio = Math.max(0, Math.min(1, clickX / rect.width));
      return ratio * effectiveDuration;
    },
    [effectiveDuration]
  );

  const handleBarMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || effectiveDuration <= 0) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    setHoverRatio(ratio);
    setHoverTime(ratio * effectiveDuration);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!currentTrack || effectiveDuration <= 0) return;
    setIsDragging(true);
    const newTime = calculateTimeFromEvent(e);
    setDragTime(newTime);
    const ratio = Math.min(1, Math.max(0, newTime / effectiveDuration));
    if (progressFillRef.current) {
      progressFillRef.current.style.transform = `scaleX(${ratio})`;
    }
    if (thumbRef.current) {
      thumbRef.current.style.left = `${(ratio * 100).toFixed(3)}%`;
    }
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newTime = calculateTimeFromEvent(e);
      setDragTime(newTime);
      const ratio = effectiveDuration > 0 ? Math.min(1, Math.max(0, newTime / effectiveDuration)) : 0;
      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${ratio})`;
      }
      if (thumbRef.current) {
        thumbRef.current.style.left = `${(ratio * 100).toFixed(3)}%`;
      }
    };

    const handleMouseUp = (e: MouseEvent) => {
      const finalTime = calculateTimeFromEvent(e);
      setIsDragging(false);
      onSeek(finalTime);
      lastSyncTimeRef.current = finalTime;
      lastSyncTimestampRef.current = performance.now();
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, calculateTimeFromEvent, onSeek, effectiveDuration]);

  // Volume Bar Dragging
  const volumeBarRef = useRef<HTMLDivElement | null>(null);
  const [isDraggingVol, setIsDraggingVol] = useState(false);

  const calculateVolumeFromEvent = useCallback(
    (e: MouseEvent | React.MouseEvent<HTMLDivElement>): number => {
      if (!volumeBarRef.current) return volume;
      const rect = volumeBarRef.current.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      return Math.max(0, Math.min(1, clickX / rect.width));
    },
    [volume]
  );

  const handleVolMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsDraggingVol(true);
    const newVol = calculateVolumeFromEvent(e);
    onVolumeChange(newVol);
  };

  useEffect(() => {
    if (!isDraggingVol) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newVol = calculateVolumeFromEvent(e);
      onVolumeChange(newVol);
    };

    const handleMouseUp = () => {
      setIsDraggingVol(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingVol, calculateVolumeFromEvent, onVolumeChange]);

  const officialCover = useTrackCover(
    currentTrack?.title || '',
    currentTrack?.artist || '',
    currentTrack?.thumbnailUrl
  );

  const effectiveVolume = isMuted ? 0 : volume;

  return (
    <footer
      className="w-full h-[76px] bg-[#000000] shadow-[0_-4px_24px_rgba(0,0,0,0.95)] flex items-center justify-between px-6 select-none flex-shrink-0 z-30 relative"
      aria-label="Pemutar Audio"
    >
      {/* 1. KIRI (30%): Cover 56x56 + Judul & Artis (2 baris) + Bintang Favorit */}
      <div className="flex items-center gap-3.5 w-[30%] min-w-[200px] max-w-[340px] flex-shrink-0">
        <div
          onClick={onToggleOverview}
          className="relative w-14 h-14 rounded-[8px] overflow-hidden flex-shrink-0 bg-[#18181B] flex items-center justify-center cursor-pointer group shadow-md"
          title="Buka tampilan sedang diputar"
        >
          {currentTrack && (officialCover || currentTrack.thumbnailUrl) ? (
            <img
              src={officialCover || currentTrack.thumbnailUrl}
              alt={currentTrack.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <Music size={22} strokeWidth={1.8} className="text-[#8E8E93]" />
          )}
        </div>

        <div className="min-w-0 flex-1 flex flex-col justify-center">
          <div
            onClick={onToggleOverview}
            className="text-sm font-semibold text-white tracking-tight truncate hover:underline transition-colors cursor-pointer leading-snug"
            title={currentTrack ? `${currentTrack.title} • ${currentTrack.artist}` : undefined}
          >
            {currentTrack ? currentTrack.title : 'Simple Music'}
          </div>

          <div
            onClick={() => {
              if (currentTrack && onSelectArtist) {
                onSelectArtist(currentTrack.artist);
              }
            }}
            className="text-xs text-[#8E8E93] truncate hover:text-white transition-colors cursor-pointer leading-tight mt-0.5 hover:underline"
            title={currentTrack ? `Buka profil artis ${currentTrack.artist}` : undefined}
          >
            {currentTrack ? currentTrack.artist : 'Pilih lagu untuk memutar'}
          </div>
        </div>

        {/* Bintang Favorit */}
        {currentTrack && (
          <button
            onClick={() => currentTrack && toggleFavorite(currentTrack)}
            aria-label={isLiked ? 'Batal Suka' : 'Suka'}
            title={isLiked ? 'Batal Suka' : 'Suka'}
            className={`p-1.5 rounded-full transition-all duration-200 apple-spring cursor-pointer flex-shrink-0 active:scale-75 ${
              isLiked ? 'text-amber-400' : 'text-[#8E8E93] hover:text-white hover:bg-white/10'
            }`}
          >
            <Star size={17} strokeWidth={1.8} className={isLiked ? 'fill-current' : ''} />
          </button>
        )}
      </div>

      {/* 2. TENGAH: Gaya Spotify Desktop (Row 1: Playback Buttons, Row 2: Full-length Scrubber with Timestamps) */}
      <div className="flex-1 max-w-[680px] flex flex-col items-center justify-center gap-1.5 px-4">
        {/* Row 1: Tombol Playback */}
        <div className="flex items-center justify-center gap-5">
          {/* Acak */}
          <button
            onClick={onToggleShuffle}
            aria-label={`Acak ${isShuffle ? 'Aktif' : 'Nonaktif'}`}
            title={`Acak: ${isShuffle ? 'Aktif' : 'Nonaktif'}`}
            className={`p-1.5 rounded-full transition-all cursor-pointer ${
              isShuffle ? 'text-white' : 'text-[#8E8E93] hover:text-white'
            }`}
          >
            <Shuffle size={15} strokeWidth={isShuffle ? 2.2 : 1.8} />
          </button>

          {/* Sebelumnya */}
          <button
            onClick={onPrev}
            disabled={!currentTrack}
            aria-label="Lagu Sebelumnya"
            title="Sebelumnya"
            className="p-1 text-zinc-300 hover:text-white disabled:opacity-30 transition-all duration-150 apple-spring cursor-pointer hover:scale-110 active:scale-85"
          >
            <SkipBack size={18} strokeWidth={1.8} className="fill-current" />
          </button>

          {/* Putar / Jeda (Tombol Putar Bulat Putih ala Spotify Desktop) */}
          <button
            onClick={onTogglePlay}
            disabled={!currentTrack}
            aria-label={isPlaying ? 'Jeda' : 'Putar'}
            title={isPlaying ? 'Jeda (Spasi)' : 'Putar (Spasi)'}
            className={`w-8 h-8 rounded-full bg-white text-black flex items-center justify-center transition-all duration-200 apple-spring cursor-pointer hover:scale-110 active:scale-90 shadow-md ${
              !currentTrack ? 'opacity-30 cursor-not-allowed' : ''
            }`}
          >
            {isBuffering ? (
              <Loader2 size={16} strokeWidth={2.4} className="animate-spin text-black" />
            ) : isPlaying ? (
              <Pause size={16} strokeWidth={2.4} className="fill-current" />
            ) : (
              <Play size={16} strokeWidth={2.4} className="fill-current ml-0.5" />
            )}
          </button>

          {/* Berikutnya */}
          <button
            onClick={onNext}
            disabled={!currentTrack}
            aria-label="Lagu Berikutnya"
            title="Berikutnya"
            className="p-1 text-zinc-300 hover:text-white disabled:opacity-30 transition-all duration-150 apple-spring cursor-pointer hover:scale-110 active:scale-85"
          >
            <SkipForward size={18} strokeWidth={1.8} className="fill-current" />
          </button>

          {/* Ulangi */}
          <button
            onClick={onToggleRepeat}
            aria-label={`Ulangi: ${repeatMode}`}
            title={`Ulangi: ${repeatMode === 'one' ? 'Satu Lagu' : repeatMode === 'all' ? 'Semua' : 'Nonaktif'}`}
            className={`p-1.5 rounded-full transition-all cursor-pointer ${
              repeatMode !== 'off' ? 'text-white' : 'text-[#8E8E93] hover:text-white'
            }`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 size={15} strokeWidth={2.2} />
            ) : (
              <Repeat size={15} strokeWidth={repeatMode !== 'off' ? 2.2 : 1.8} />
            )}
          </button>
        </div>

        {/* Row 2: Full Scrubber Bar with Left & Right Timestamps */}
        <div className="w-full flex items-center gap-2.5">
          <span className="text-[11px] font-sans font-medium text-[#8E8E93] tabular-nums w-9 text-right select-none flex-shrink-0">
            {formatTime(displayTime)}
          </span>

          <div
            ref={progressBarRef}
            onMouseDown={handleMouseDown}
            onMouseEnter={() => setIsHovering(true)}
            onMouseMove={handleBarMouseMove}
            onMouseLeave={() => setIsHovering(false)}
            className="flex-1 h-3 flex items-center cursor-pointer group/seek relative"
          >
            {/* Hover Tooltip */}
            {isHovering && !isDragging && effectiveDuration > 0 && (
              <div
                className="absolute -top-7 -translate-x-1/2 bg-[#18181B] text-white text-[10px] font-sans font-medium tabular-nums py-0.5 px-2 rounded-[6px] shadow-xl pointer-events-none z-50 whitespace-nowrap"
                style={{ left: `${Math.max(4, Math.min(96, hoverRatio * 100))}%` }}
              >
                {formatTime(hoverTime)}
              </div>
            )}

            {/* Track Line */}
            <div className="w-full h-1 group-hover/seek:h-1.5 bg-white/20 rounded-full overflow-hidden transition-all relative">
              {/* Buffered progress */}
              <div
                className="h-full bg-white/30 absolute inset-0 origin-left"
                style={{ transform: `scaleX(${bufferedPercent / 100})` }}
              />
              {/* Playback progress */}
              <div
                ref={progressFillRef}
                className="h-full bg-white group-hover/seek:bg-white absolute inset-0 origin-left will-change-transform"
                style={{ transform: `scaleX(${progressPercent / 100})` }}
              />
            </div>

            {/* Thumb Dot (muncul saat hover) */}
            <div
              ref={thumbRef}
              className="w-3 h-3 bg-white rounded-full absolute top-1/2 -translate-y-1/2 -translate-x-1/2 opacity-0 group-hover/seek:opacity-100 transition-opacity shadow-md pointer-events-none"
              style={{ left: `${progressPercent}%` }}
            />
          </div>

          <span
            onClick={() => setShowRemaining((prev) => !prev)}
            className="text-[11px] font-sans font-medium text-[#8E8E93] tabular-nums w-10 text-left select-none flex-shrink-0 cursor-pointer hover:text-white transition-colors"
            title="Klik untuk beralih antara waktu tersisa dan total"
          >
            {showRemaining ? formatRemainingTime(displayTime, effectiveDuration) : formatTime(effectiveDuration)}
          </span>
        </div>
      </div>

      {/* 3. KANAN (30%): Lirik + Antrean + Volume Slider + More Menu */}
      <div className="flex items-center justify-end gap-3 w-[30%] min-w-[200px] max-w-[340px] flex-shrink-0">
        {/* Lyrics Button */}
        {onToggleOverview && (
          <button
            onClick={onToggleOverview}
            className={`p-2 rounded-xl transition-all cursor-pointer ${
              isOverviewOpen
                ? 'bg-white/20 text-white shadow-sm'
                : 'text-[#8E8E93] hover:text-white hover:bg-white/10'
            }`}
            title="Lirik Kinetik & Info"
          >
            <MessageSquareText size={17} strokeWidth={1.8} />
          </button>
        )}

        {/* Antrean Button */}
        {onToggleQueue && (
          <button
            onClick={onToggleQueue}
            aria-label="Antrean Putar"
            title="Antrean Putar"
            className={`p-2 rounded-xl transition-all cursor-pointer ${
              isQueueOpen
                ? 'bg-white/20 text-white shadow-sm'
                : 'text-[#8E8E93] hover:text-white hover:bg-white/10'
            }`}
          >
            <ListMusic size={17} strokeWidth={1.8} />
          </button>
        )}

        {/* Volume Group */}
        <div className="flex items-center gap-2 group/vol">
          <button
            onClick={onToggleMute}
            aria-label={isMuted || volume === 0 ? 'Batal Bisukan' : 'Bisukan'}
            title={isMuted || volume === 0 ? 'Batal Bisukan' : 'Bisukan'}
            className="text-[#8E8E93] hover:text-white transition-colors cursor-pointer"
          >
            {isMuted || volume === 0 ? (
              <VolumeX size={17} strokeWidth={1.8} />
            ) : volume < 0.5 ? (
              <Volume1 size={17} strokeWidth={1.8} />
            ) : (
              <Volume2 size={17} strokeWidth={1.8} />
            )}
          </button>

          <div
            ref={volumeBarRef}
            onMouseDown={handleVolMouseDown}
            className="w-20 h-1 group-hover/vol:h-1.5 bg-white/20 hover:bg-white/30 rounded-full overflow-hidden relative cursor-pointer transition-all"
          >
            <div
              className="h-full bg-white rounded-full transition-all"
              style={{ width: `${effectiveVolume * 100}%` }}
            />
          </div>
        </div>

        {/* More Menu Dropdown Popover */}
        <div className="relative" ref={moreMenuRef}>
          <button
            onClick={() => setIsMoreMenuOpen((prev) => !prev)}
            className={`p-2 rounded-xl transition-all cursor-pointer ${
              isMoreMenuOpen
                ? 'bg-white/20 text-white'
                : 'text-[#8E8E93] hover:text-white hover:bg-white/10'
            }`}
            title="Opsi Lainnya"
          >
            <MoreHorizontal size={18} />
          </button>

          {isMoreMenuOpen && (
            <div className="absolute right-0 bottom-12 mb-2 w-52 bg-[#18181B] border border-white/10 rounded-2xl p-1.5 shadow-2xl backdrop-blur-xl z-50 animate-in fade-in zoom-in-95 duration-150">
              <button
                onClick={() => {
                  onToggleEqualizer();
                  setIsMoreMenuOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl flex items-center gap-3 text-xs font-medium text-white/90 hover:bg-white/10 transition-colors text-left cursor-pointer"
              >
                <Sliders size={15} className="text-[#8E8E93]" />
                <span>Equalizer 8-Band</span>
              </button>

              {onToggleMiniPlayer && (
                <button
                  onClick={() => {
                    onToggleMiniPlayer();
                    setIsMoreMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-3 text-xs font-medium text-white/90 hover:bg-white/10 transition-colors text-left cursor-pointer"
                >
                  <PictureInPicture2 size={15} className="text-[#8E8E93]" />
                  <span>Mini Player Melayang</span>
                </button>
              )}

              {onSetSleepTimer && (
                <button
                  onClick={() => {
                    setIsSleepTimerMenuOpen(true);
                    setIsMoreMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center justify-between text-xs font-medium text-white/90 hover:bg-white/10 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <Moon size={15} className="text-[#8E8E93]" />
                    <span>Pengatur Waktu Tidur</span>
                  </div>
                  {sleepTimerActive && (
                    <span className="text-[10px] text-emerald-400 font-mono">{sleepTimerFormatted}</span>
                  )}
                </button>
              )}

              {currentTrack && onStartDownload && (
                <button
                  onClick={() => {
                    onStartDownload(currentTrack);
                    setIsMoreMenuOpen(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl flex items-center gap-3 text-xs font-medium text-white/90 hover:bg-white/10 transition-colors text-left cursor-pointer"
                >
                  <Download size={15} className="text-[#8E8E93]" />
                  <span>Unduh Lagu Ini</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
};
