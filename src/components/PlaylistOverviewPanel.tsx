import React, { useState, useMemo, useRef, memo } from 'react';
import {
  Track,
  UserProfile,
  LyricsRomanizeMode,
  MiniLyricAnimationStyle,
  FullLyricAnimationStyle,
} from '../types/music';
import { useTrackCover } from '../utils/coverArt';
import { useCoverColors } from '../hooks/useCoverColors';
import { useLyrics } from '../hooks/useLyrics';
import { useArtistAvatar } from '../hooks/useArtistAvatar';
import { LyricLine } from '../services/lyricsService';
import { getMiniLyricAnimClasses, getFullLyricRowMotionClasses } from '../utils/lyricAnimations';
import {
  X,
  Disc,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Airplay,
  Star,
  MoreHorizontal,
  Maximize2,
  ListMusic,
  User,
  Music2,
  MessageSquareText,
  PanelRightClose,
  Download,
  ListPlus,
  Plus,
  Languages,
} from 'lucide-react';
import { useFavorites } from '../hooks/useFavorites';

interface PlaylistOverviewPanelProps {
  currentTrack: Track | null;
  activePlaylistTitle?: string;
  userProfile?: UserProfile;
  isOpen?: boolean;
  onClose?: () => void;
  trackCount?: number;
  dynamicLighting?: {
    enabled: boolean;
    intensity: 'subtle' | 'medium' | 'vibrant';
  };
  upcomingTrack?: Track | null;
  queue?: Track[];
  currentTrackIndex?: number | null;
  onSelectTrackIndex?: (index: number) => void;
  onPlayUpcoming?: () => void;
  onOpenQueue?: () => void;
  liveDuration?: number;
  onStartDownload?: (track: Track) => void;
  onOpenAddToPlaylistModal?: () => void;
  onNavigateToArtist?: (artist: string) => void;
  // Playback control bindings
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  currentTime?: number;
  duration?: number;
  onSeek?: (time: number) => void;
  isShuffle?: boolean;
  onToggleShuffle?: () => void;
  onToggleFullscreen?: () => void;
  romanizeLyrics?: boolean;
  romanizeMode?: LyricsRomanizeMode;
  miniLyricAnimation?: MiniLyricAnimationStyle;
  fullLyricAnimation?: FullLyricAnimationStyle;
  onToggleRomanize?: () => void;
}

interface SidebarLyricRowProps {
  line: LyricLine;
  index: number;
  isActive: boolean;
  isPast: boolean;
  romanizeLyrics: boolean;
  romanizeMode: LyricsRomanizeMode;
  fullAnimation: FullLyricAnimationStyle;
  onSelect: (line: LyricLine, index: number) => void;
  registerRef: (index: number, el: HTMLDivElement | null) => void;
}

const SidebarLyricRow = memo<SidebarLyricRowProps>(
  ({
    line,
    index,
    isActive,
    isPast,
    romanizeLyrics,
    romanizeMode,
    fullAnimation,
    onSelect,
    registerRef,
  }) => {
    const showSubRomanized = Boolean(romanizeLyrics && line.romanized && romanizeMode === 'sub');
    const primaryText =
      romanizeLyrics && line.romanized && romanizeMode === 'replace' ? line.romanized : line.text;
    const motionClasses = getFullLyricRowMotionClasses(fullAnimation, isActive, isPast, 'hover:opacity-80');

    return (
      <div
        ref={(el) => registerRef(index, el)}
        onClick={() => onSelect(line, index)}
        className={`cursor-pointer py-1 leading-snug select-none origin-left text-white ${motionClasses}`}
        style={
          isActive
            ? {
                textShadow:
                  fullAnimation === 'spotlight_glow'
                    ? '0 0 28px rgba(255,255,255,0.55)'
                    : '0 2px 18px rgba(255,255,255,0.28)',
              }
            : undefined
        }
      >
        <p className="text-[21px] font-bold tracking-tight">{primaryText}</p>
        {showSubRomanized && (
          <p className="text-[12px] font-medium text-white/75 mt-0.5 tracking-normal leading-snug">
            {line.romanized}
          </p>
        )}
      </div>
    );
  }
);
SidebarLyricRow.displayName = 'SidebarLyricRow';

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0 || isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const PlaylistOverviewPanel: React.FC<PlaylistOverviewPanelProps> = ({
  currentTrack,
  activePlaylistTitle = 'Koleksi Musik',
  isOpen = true,
  onClose,
  trackCount = 0,
  upcomingTrack,
  queue = [],
  currentTrackIndex = -1,
  onSelectTrackIndex,
  onPlayUpcoming,
  onOpenQueue,
  onStartDownload,
  onOpenAddToPlaylistModal,
  onNavigateToArtist,
  isPlaying = false,
  onTogglePlay,
  onNext,
  onPrev,
  currentTime = 0,
  duration = 0,
  onSeek,
  isShuffle = false,
  onToggleShuffle,
  onToggleFullscreen,
  romanizeLyrics = true,
  romanizeMode = 'sub',
  miniLyricAnimation = 'slide_up',
  fullLyricAnimation = 'kinetic_scale',
  onToggleRomanize,
}) => {
  const miniAnim = getMiniLyricAnimClasses(miniLyricAnimation);
  // 3-Mode switcher matching Figma (Lyrics / Main / Queue)
  const [activeTab, setActiveTab] = useState<'lyrics' | 'main' | 'queue'>('main');
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();
  const isLiked = isFavorite(currentTrack?.id);

  React.useEffect(() => {
    if (!isMoreMenuOpen) return;
    const handleClose = () => setIsMoreMenuOpen(false);
    window.addEventListener('click', handleClose);
    return () => window.removeEventListener('click', handleClose);
  }, [isMoreMenuOpen]);

  const effectiveDuration = duration > 0 ? duration : currentTrack?.duration || 0;

  const {
    activeLines,
    hasNonLatinLyrics,
    isLoading: isLyricsLoading,
    activeIndex,
    containerRef: lyricsContainerRef,
    lineRefs: lyricsLineRefs,
    handleLineClick,
    handleUserInteraction,
  } = useLyrics(currentTrack, currentTime, onSeek, effectiveDuration, romanizeLyrics);

  const registerLineRef = React.useCallback(
    (index: number, el: HTMLDivElement | null) => {
      if (el) {
        lyricsLineRefs.current.set(index, el);
      } else {
        lyricsLineRefs.current.delete(index);
      }
    },
    [lyricsLineRefs]
  );

  // Track exiting line for smooth single-line lyric swap in Main side-player view
  const currentLiveLine = activeIndex >= 0 && activeLines[activeIndex] ? activeLines[activeIndex] : null;
  const [exitingLine, setExitingLine] = useState<{ key: string; text: string; romanized?: string } | null>(null);
  const prevLiveRef = useRef<{ index: number; line: LyricLine | null; trackId?: string }>({
    index: -1,
    line: null,
    trackId: undefined,
  });

  React.useEffect(() => {
    const prev = prevLiveRef.current;
    if (prev.trackId !== currentTrack?.id) {
      setExitingLine(null);
      prevLiveRef.current = { index: activeIndex, line: currentLiveLine, trackId: currentTrack?.id };
      return;
    }
    if (prev.index !== activeIndex && prev.line) {
      setExitingLine({
        key: `${prev.index}-${prev.line.time}`,
        text: prev.line.text,
        romanized: prev.line.romanized,
      });
      const timer = window.setTimeout(() => setExitingLine(null), 260);
      prevLiveRef.current = { index: activeIndex, line: currentLiveLine, trackId: currentTrack?.id };
      return () => window.clearTimeout(timer);
    }
    prevLiveRef.current = { index: activeIndex, line: currentLiveLine, trackId: currentTrack?.id };
  }, [activeIndex, currentLiveLine, currentTrack?.id]);

  const { avatarUrl: artistAvatarUrl, primaryArtist } = useArtistAvatar(currentTrack?.artist);

  const coverUrl = useTrackCover(
    currentTrack?.title || '',
    currentTrack?.artist || '',
    currentTrack?.thumbnailUrl
  );
  const colors = useCoverColors(coverUrl);

  // Interactive scrubber state
  const progressBarRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragTime, setDragTime] = useState(0);

  const calculateSeekTime = (e: React.MouseEvent | MouseEvent) => {
    if (!progressBarRef.current || effectiveDuration <= 0) return 0;
    const rect = progressBarRef.current.getBoundingClientRect();
    const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    return pos * effectiveDuration;
  };

  const handleProgressBarClick = (e: React.MouseEvent) => {
    const newTime = calculateSeekTime(e);
    onSeek?.(newTime);
  };

  const handleProgressBarMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragTime(calculateSeekTime(e));

    const handleMouseMove = (moveEvent: MouseEvent) => {
      setDragTime(calculateSeekTime(moveEvent));
    };

    const handleMouseUp = (upEvent: MouseEvent) => {
      setIsDragging(false);
      const finalTime = calculateSeekTime(upEvent);
      onSeek?.(finalTime);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  const currentDisplayTime = isDragging ? dragTime : currentTime;
  const progressPercent =
    effectiveDuration > 0
      ? Math.min(100, Math.max(0, (currentDisplayTime / effectiveDuration) * 100))
      : 0;

  // Compute up next queue items for Tab 3
  const displayQueueTracks = useMemo(() => {
    if (!queue || queue.length === 0) return [];
    const validIndex = currentTrackIndex !== null && currentTrackIndex !== undefined ? currentTrackIndex : -1;
    const startIndex = validIndex >= 0 ? validIndex + 1 : 0;
    const upcoming = queue.slice(startIndex).map((track, i) => ({
      ...track,
      originalIndex: startIndex + i,
    }));
    if (upcoming.length > 0) return upcoming;
    return queue.map((track, i) => ({ ...track, originalIndex: i }));
  }, [queue, currentTrackIndex]);

  if (!isOpen) return null;

  return (
    <aside className="w-[358px] flex-shrink-0 bg-[#000000] flex flex-col h-full overflow-hidden select-none relative z-20 transition-all duration-300 shadow-2xl">
      {/* 1. GPU-Isolated Living Ambient Aura (pre-feathered radial mesh — zero heavy backdrop blur thrash) */}
      <div
        className="absolute inset-0 pointer-events-none -z-10 overflow-hidden"
        style={{ contain: 'strict', transform: 'translateZ(0)' }}
      >
        {/* Soft Cover Art Color Wash */}
        {coverUrl && (
          <div
            className="absolute inset-0 bg-cover bg-center blur-[36px] opacity-40 animate-aura-backdrop scale-125"
            style={{ backgroundImage: `url("${coverUrl}")` }}
          />
        )}

        {/* Full-height atmospheric wash for radiant, non-muddy luminescence */}
        <div
          className="absolute inset-0 opacity-85 transition-colors duration-700"
          style={{
            background: `linear-gradient(170deg, ${colors.primary}c8 0%, ${colors.secondary}a0 45%, ${colors.primary}68 80%, #06060a 100%)`,
          }}
        />

        {/* Pre-feathered Floating Aura Orb 1 - Top Left Primary */}
        <div
          className="absolute -top-24 -left-20 w-[440px] h-[540px] rounded-full opacity-75 animate-aura-1"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${colors.primary}cc 0%, ${colors.primary}44 40%, transparent 72%)`,
          }}
        />

        {/* Pre-feathered Floating Aura Orb 2 - Right Mid Secondary */}
        <div
          className="absolute top-1/4 -right-24 w-[420px] h-[520px] rounded-full opacity-70 animate-aura-2"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${colors.secondary}cc 0%, ${colors.secondary}44 40%, transparent 72%)`,
          }}
        />

        {/* Pre-feathered Floating Aura Orb 3 - Lower Ambient Pool */}
        <div
          className="absolute bottom-0 -left-16 w-[400px] h-[440px] rounded-full opacity-65 animate-aura-3"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${colors.primary}bb 0%, ${colors.secondary}55 42%, transparent 72%)`,
          }}
        />

        {/* Subtle Dark Legibility Tint (zero per-frame backdrop-blur copy) */}
        <div className="absolute inset-0 bg-black/22" />
      </div>

      {/* 2. Top Header Bar with Liquid Glass 3-Mode Switcher */}
      <div className="h-14 px-4 flex items-center justify-between flex-shrink-0 relative z-10">
        {/* Fullscreen Expand Icon */}
        <button
          onClick={onToggleFullscreen}
          className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 active:scale-90 transition-all duration-200 apple-spring cursor-pointer"
          title="Layar Penuh"
        >
          <Maximize2 size={16} />
        </button>

        {/* Figma Liquid Glass 3-Mode Switcher Capsule */}
        <div className="flex items-center bg-white/10 backdrop-blur-xl rounded-full p-1 gap-1 shadow-inner">
          <button
            onClick={() => setActiveTab('lyrics')}
            className={`apple-tab-press w-8 h-7 rounded-full flex items-center justify-center transition-all duration-200 apple-spring cursor-pointer ${
              activeTab === 'lyrics'
                ? 'bg-white/25 text-white shadow-sm scale-[1.02]'
                : 'text-white/60 hover:text-white'
            }`}
            title="Lirik"
          >
            <MessageSquareText size={15} />
          </button>
          <button
            onClick={() => setActiveTab('main')}
            className={`apple-tab-press w-8 h-7 rounded-full flex items-center justify-center transition-all duration-200 apple-spring cursor-pointer ${
              activeTab === 'main'
                ? 'bg-white/25 text-white shadow-sm scale-[1.02]'
                : 'text-white/60 hover:text-white'
            }`}
            title="Lagu"
          >
            <Music2 size={15} />
          </button>
          <button
            onClick={() => setActiveTab('queue')}
            className={`apple-tab-press w-8 h-7 rounded-full flex items-center justify-center transition-all duration-200 apple-spring cursor-pointer ${
              activeTab === 'queue'
                ? 'bg-white/25 text-white shadow-sm scale-[1.02]'
                : 'text-white/60 hover:text-white'
            }`}
            title="Antrean"
          >
            <ListMusic size={15} />
          </button>
        </div>

        {/* Sidebar Close / Collapse Button */}
        {onClose && (
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 active:scale-90 transition-all duration-200 apple-spring cursor-pointer"
            title="Tutup Panel"
          >
            <PanelRightClose size={18} />
          </button>
        )}
      </div>

      {/* 3. Scrollable Middle Body */}
      {/* Mode 1: Main (Now Playing View with Liquid Bleed Artwork + Single-Line Live Lyric Spotlight) */}
      {activeTab === 'main' && (
        <div className="animate-tab-enter flex-1 overflow-y-auto px-5 pb-2 flex flex-col justify-between scrollbar-none relative z-10">
          {/* Edge-to-Edge Artwork with Downward Gradient Melt */}
          <div className="relative w-full flex flex-col items-center pt-1">
            <div
              className="relative w-full aspect-square max-h-[296px] overflow-hidden rounded-2xl shadow-[0_20px_40px_rgba(0,0,0,0.6)] animate-apple-glow group cursor-pointer transition-transform duration-500 apple-spring hover:scale-[1.02] active:scale-[0.98]"
              style={{
                WebkitMaskImage:
                  'linear-gradient(to bottom, rgba(0,0,0,1) 65%, rgba(0,0,0,0) 100%)',
                maskImage:
                  'linear-gradient(to bottom, rgba(0,0,0,1) 65%, rgba(0,0,0,0) 100%)',
              }}
            >
              {coverUrl ? (
                <img
                  src={coverUrl}
                  alt={currentTrack?.title || 'Cover'}
                  className="w-full h-full object-cover select-none transition-transform duration-700 apple-spring group-hover:scale-105"
                />
              ) : (
                <div className="w-full h-full bg-[#18181B] flex flex-col items-center justify-center gap-2 text-white/40">
                  <Disc size={48} className="animate-spin-slow opacity-50" />
                  <span className="text-xs font-medium">Simple Music</span>
                </div>
              )}
            </div>
          </div>

          {/* Single-Line Live Lyric Spotlight sitting directly above track title */}
          <div
            onClick={() => activeLines.length > 0 && setActiveTab('lyrics')}
            className={`w-full pt-4 pb-1 px-0.5 min-h-[76px] flex flex-col justify-end relative overflow-hidden ${
              activeLines.length > 0 ? 'cursor-pointer group' : ''
            }`}
            title={activeLines.length > 0 ? 'Lihat semua lirik' : undefined}
          >
            {exitingLine && (
              <div
                key={`exit-${exitingLine.key}`}
                className={`${miniAnim.exitClass} pointer-events-none absolute inset-x-0.5 bottom-1`}
              >
                <p className="text-[17px] font-bold text-white leading-snug line-clamp-2">
                  {romanizeLyrics && exitingLine.romanized && romanizeMode === 'replace'
                    ? exitingLine.romanized
                    : exitingLine.text}
                </p>
                {romanizeLyrics && exitingLine.romanized && romanizeMode === 'sub' && (
                  <p className="text-[11px] font-medium text-white/65 mt-0.5 line-clamp-1">
                    {exitingLine.romanized}
                  </p>
                )}
              </div>
            )}

            {currentLiveLine ? (
              <div key={`live-${activeIndex}-${currentLiveLine.time}`} className={miniAnim.enterClass}>
                <p
                  className="text-[17px] font-bold text-white leading-snug line-clamp-2 group-hover:text-white/90 transition-colors"
                  style={{ textShadow: '0 2px 16px rgba(0,0,0,0.55)' }}
                >
                  {romanizeLyrics && currentLiveLine.romanized && romanizeMode === 'replace'
                    ? currentLiveLine.romanized
                    : currentLiveLine.text}
                </p>
                {romanizeLyrics && currentLiveLine.romanized && romanizeMode === 'sub' && (
                  <p className="text-[11px] font-medium text-white/75 mt-0.5 line-clamp-1">
                    {currentLiveLine.romanized}
                  </p>
                )}
              </div>
            ) : !isLyricsLoading && activeLines.length > 0 ? (
              <p className="text-sm font-medium text-white/40 truncate animate-pulse">
                {romanizeLyrics && activeLines[0].romanized && romanizeMode === 'replace'
                  ? activeLines[0].romanized
                  : activeLines[0].text}
              </p>
            ) : null}
          </div>
        </div>
      )}

      {/* Mode 2: Kinetic Lyrics */}
      {activeTab === 'lyrics' && (
        <div
          ref={lyricsContainerRef}
          onWheel={handleUserInteraction}
          onTouchMove={handleUserInteraction}
          className="animate-tab-enter flex-1 overflow-y-auto px-5 py-4 space-y-4 scrollbar-none text-left select-none relative z-10"
          style={{ contain: 'layout style', transform: 'translateZ(0)' }}
        >
          {!isLyricsLoading && activeLines.length > 0 && hasNonLatinLyrics && onToggleRomanize && (
            <div className="flex items-center justify-end pb-1">
              <button
                onClick={onToggleRomanize}
                className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                  romanizeLyrics
                    ? 'bg-white/20 text-white'
                    : 'bg-white/[0.06] text-white/50 hover:text-white'
                }`}
                title={romanizeLyrics ? 'Matikan Romanisasi Lirik' : 'Aktifkan Romanisasi Lirik'}
              >
                <Languages size={14} />
              </button>
            </div>
          )}

          {isLyricsLoading ? (
            <div className="pt-24 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-6 h-6 border-2 border-white/20 border-t-white rounded-full animate-spin" />
              <p className="text-xs text-white/70">Mencari lirik lagu...</p>
            </div>
          ) : activeLines.length > 0 ? (
            <div className="pt-2 space-y-3.5 pb-36">
              {activeLines.map((line, index) => (
                <SidebarLyricRow
                  key={`${index}-${line.time}`}
                  line={line}
                  index={index}
                  isActive={index === activeIndex}
                  isPast={activeIndex !== -1 && index < activeIndex}
                  romanizeLyrics={romanizeLyrics}
                  romanizeMode={romanizeMode}
                  fullAnimation={fullLyricAnimation}
                  onSelect={handleLineClick}
                  registerRef={registerLineRef}
                />
              ))}
            </div>
          ) : (
            <div className="pt-24 flex flex-col items-center justify-center text-center space-y-2 text-white/40">
              <MessageSquareText size={28} className="opacity-40" />
              <p className="text-xs">Lirik belum tersedia untuk lagu ini</p>
            </div>
          )}
        </div>
      )}

      {/* Mode 3: Queue (Up Next matching Figma) */}
      {activeTab === 'queue' && (
        <div className="animate-tab-enter flex-1 overflow-y-auto px-5 py-3 space-y-3 scrollbar-none relative z-10">
          {/* Playing from Playlist Header Card */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.08] backdrop-blur-md shadow-sm">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-rose-500/90 flex items-center justify-center text-white flex-shrink-0 shadow-md">
                <Star size={15} className="fill-current" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-white/60">Playing from</p>
                <p className="text-xs font-bold text-white truncate">
                  {activePlaylistTitle}
                </p>
              </div>
            </div>
            {/* Animated Equalizer Waveform Indicator */}
            <div className="flex items-end gap-1 h-4 px-1 flex-shrink-0">
              <span
                className={`w-0.5 rounded-full bg-white transition-all duration-300 ${
                  isPlaying ? 'animate-eq-1' : 'h-1.5'
                }`}
              />
              <span
                className={`w-0.5 rounded-full bg-white transition-all duration-300 ${
                  isPlaying ? 'animate-eq-2' : 'h-3'
                }`}
              />
              <span
                className={`w-0.5 rounded-full bg-white transition-all duration-300 ${
                  isPlaying ? 'animate-eq-3' : 'h-2'
                }`}
              />
              <span
                className={`w-0.5 rounded-full bg-white transition-all duration-300 ${
                  isPlaying ? 'animate-eq-4' : 'h-2.5'
                }`}
              />
            </div>
          </div>

          {/* Up Next List */}
          <div className="space-y-1 pt-1">
            {displayQueueTracks.length > 0 ? (
              displayQueueTracks.map((track, idx) => {
                const isCurrent = track.id === currentTrack?.id;
                return (
                  <div
                    key={`${track.id}-${idx}`}
                    onClick={() =>
                      onSelectTrackIndex
                        ? onSelectTrackIndex(track.originalIndex)
                        : onPlayUpcoming?.()
                    }
                    className={`flex items-center gap-3 p-2 rounded-xl transition-all duration-200 apple-spring cursor-pointer group hover:translate-x-1 active:scale-[0.98] ${
                      isCurrent
                        ? 'bg-white/15'
                        : 'hover:bg-white/10 active:bg-white/15'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-white/10 flex-shrink-0 shadow-sm relative group-hover:scale-105 transition-transform duration-200 apple-spring">
                      {track.thumbnailUrl ? (
                        <img
                          src={track.thumbnailUrl}
                          alt={track.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Disc size={18} className="text-white/50 m-auto mt-2.5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-semibold truncate group-hover:underline ${
                          isCurrent ? 'text-white' : 'text-white/90'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-[11px] text-white/60 truncate mt-0.5">
                        {track.artist}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                      <ListMusic size={14} className="text-white/70" />
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onOpenAddToPlaylistModal) onOpenAddToPlaylistModal();
                        }}
                        className="p-1 hover:text-white text-white/70 active:scale-90 transition-transform"
                        title="Pilihan"
                      >
                        <MoreHorizontal size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : upcomingTrack ? (
              <div
                onClick={onPlayUpcoming}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.05] hover:bg-white/10 transition-all duration-200 apple-spring cursor-pointer group active:scale-[0.98]"
              >
                <div className="w-10 h-10 rounded-lg overflow-hidden bg-white/10 flex-shrink-0">
                  {upcomingTrack.thumbnailUrl ? (
                    <img
                      src={upcomingTrack.thumbnailUrl}
                      alt={upcomingTrack.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Disc size={18} className="text-white/40 m-auto mt-2.5" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate group-hover:underline">
                    {upcomingTrack.title}
                  </p>
                  <p className="text-[11px] text-white/60 truncate">
                    {upcomingTrack.artist}
                  </p>
                </div>
                <span className="text-[11px] font-mono text-white/60 tabular-nums">
                  {formatDuration(upcomingTrack.duration)}
                </span>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-white/40">
                Antrean putar kosong
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Pinned Bottom Playback Controller matching Figma across ALL tabs */}
      <div className="flex-shrink-0 px-5 pt-3 pb-5 bg-gradient-to-t from-black/80 via-black/40 to-transparent backdrop-blur-md relative z-10 select-none">
        {/* Row 1: Track Info & Actions */}
        <div className="flex items-center justify-between mb-2.5">
          <div className="min-w-0 flex-1 pr-3">
            <h3
              className="text-sm font-bold text-white truncate leading-tight hover:underline cursor-pointer"
              title={currentTrack?.title}
            >
              {currentTrack ? currentTrack.title : 'Simple Music'}
            </h3>
            <p
              onClick={() =>
                currentTrack && onNavigateToArtist?.(currentTrack.artist)
              }
              className="text-xs text-white/70 truncate mt-0.5 font-medium hover:text-white cursor-pointer transition-colors"
              title={currentTrack?.artist}
            >
              {currentTrack ? currentTrack.artist : 'Pilih lagu untuk memutar'}
            </p>
          </div>
          <div className="flex items-center gap-1 flex-shrink-0 relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (currentTrack) toggleFavorite(currentTrack);
              }}
              className={`p-1.5 rounded-full hover:bg-white/10 active:scale-75 transition-all duration-200 apple-spring cursor-pointer ${
                isLiked ? 'text-amber-400' : 'text-white/70 hover:text-white'
              }`}
              title={isLiked ? 'Batal Suka' : 'Suka'}
            >
              <Star size={17} className={isLiked ? 'fill-current' : ''} />
            </button>
            <div className="relative">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMoreMenuOpen((prev) => !prev);
                }}
                className={`p-1.5 rounded-full hover:bg-white/10 active:scale-90 transition-all duration-200 apple-spring cursor-pointer ${
                  isMoreMenuOpen ? 'bg-white/20 text-white' : 'text-white/70 hover:text-white'
                }`}
                title="Pilihan Lainnya"
              >
                <MoreHorizontal size={17} />
              </button>

              {isMoreMenuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 bottom-full mb-2 w-52 py-1.5 bg-[#1F1F23] rounded-xl shadow-[0_16px_40px_rgba(0,0,0,0.85)] z-50 animate-in fade-in zoom-in-95 duration-150 text-left border-0"
                >
                  {onOpenAddToPlaylistModal && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMoreMenuOpen(false);
                        onOpenAddToPlaylistModal();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <ListPlus size={14} className="text-[#8E8E93]" />
                      <span>Tambahkan ke Playlist</span>
                    </button>
                  )}

                  {currentTrack && !currentTrack.isOffline && onStartDownload && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMoreMenuOpen(false);
                        onStartDownload(currentTrack);
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <Download size={14} className="text-[#8E8E93]" />
                      <span>Download Lagu Ini</span>
                    </button>
                  )}

                  {onOpenQueue && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMoreMenuOpen(false);
                        onOpenQueue();
                      }}
                      className="w-full px-3.5 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer"
                    >
                      <ListMusic size={14} className="text-[#8E8E93]" />
                      <span>Buka Antrean</span>
                    </button>
                  )}

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (currentTrack) toggleFavorite(currentTrack);
                      setIsMoreMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer"
                  >
                    <Star
                      size={14}
                      className={isLiked ? 'fill-amber-400 text-amber-400' : 'text-[#8E8E93]'}
                    />
                    <span>{isLiked ? 'Hapus dari Disukai' : 'Sukai Lagu'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Scrubber Progress Bar with Apple Spring thumb */}
        <div className="space-y-1 mb-2">
          <div
            ref={progressBarRef}
            onClick={handleProgressBarClick}
            onMouseDown={handleProgressBarMouseDown}
            className="group relative h-1 hover:h-2 bg-white/20 rounded-full cursor-pointer transition-all duration-150 flex items-center"
          >
            <div
              className="h-full bg-white rounded-full relative transition-all duration-75"
              style={{ width: `${progressPercent}%` }}
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-white rounded-full shadow-md scale-0 group-hover:scale-100 transition-transform duration-200 apple-spring" />
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-white/70 tabular-nums">
            <span>{formatDuration(currentDisplayTime)}</span>
            <span>{formatDuration(effectiveDuration)}</span>
          </div>
        </div>

        {/* Row 3: Playback Controls matching Figma with Apple Springs */}
        <div className="flex items-center justify-between px-1">
          {/* Airplay / Device Output */}
          <button
            className="p-1.5 text-white/70 hover:text-white hover:scale-110 active:scale-90 transition-all duration-200 apple-spring cursor-pointer"
            title="Keluaran Audio"
          >
            <Airplay size={18} />
          </button>

          {/* Previous Track */}
          <button
            onClick={onPrev}
            className="p-1.5 text-white/90 hover:text-white hover:scale-110 active:scale-85 transition-all duration-200 apple-spring cursor-pointer"
            title="Sebelumnya"
          >
            <SkipBack size={19} className="fill-current" />
          </button>

          {/* Play / Pause Toggle (Large glyph with spring) */}
          <button
            onClick={onTogglePlay}
            className="p-1 text-white hover:scale-110 active:scale-90 transition-all duration-250 apple-spring cursor-pointer"
            title={isPlaying ? 'Jeda' : 'Putar'}
          >
            {isPlaying ? (
              <Pause size={30} className="fill-current" />
            ) : (
              <Play size={30} className="fill-current ml-0.5" />
            )}
          </button>

          {/* Next Track */}
          <button
            onClick={onNext}
            className="p-1.5 text-white/90 hover:text-white hover:scale-110 active:scale-85 transition-all duration-200 apple-spring cursor-pointer"
            title="Berikutnya"
          >
            <SkipForward size={19} className="fill-current" />
          </button>

          {/* Shuffle Toggle */}
          <button
            onClick={onToggleShuffle}
            className={`p-1.5 hover:scale-110 active:scale-85 transition-all duration-200 apple-spring cursor-pointer ${
              isShuffle ? 'text-white' : 'text-white/40 hover:text-white'
            }`}
            title={isShuffle ? 'Acak Aktif' : 'Acak Nonaktif'}
          >
            <Shuffle size={18} />
          </button>
        </div>

        {/* Compact Featured Artists Footer (relocated below playback controls in Main view) */}
        {activeTab === 'main' && currentTrack?.artist && (
          <div
            onClick={() => onNavigateToArtist?.(primaryArtist || currentTrack.artist)}
            className="mt-3 pt-2.5 flex items-center justify-between cursor-pointer group"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-full overflow-hidden bg-white/10 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                {artistAvatarUrl ? (
                  <img
                    src={artistAvatarUrl}
                    alt={primaryArtist || currentTrack.artist}
                    className="w-full h-full object-cover select-none"
                  />
                ) : (
                  <span className="text-[11px] font-bold text-white/85">
                    {primaryArtist ? primaryArtist.charAt(0).toUpperCase() : <User size={13} className="text-white/80" />}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-white/45 leading-none">Featured Artists</p>
                <p className="text-xs font-medium text-white/85 group-hover:underline truncate mt-0.5">
                  {primaryArtist || currentTrack.artist}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
