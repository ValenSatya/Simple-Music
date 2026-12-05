import React, { useState, useCallback, memo } from 'react';
import { motion } from 'motion/react';
import { Track, LyricsRomanizeMode, FullLyricAnimationStyle } from '../types/music';
import { useTrackCover } from '../utils/coverArt';
import { useLyrics } from '../hooks/useLyrics';
import { LyricLine } from '../services/lyricsService';
import { getFullLyricMotionProps } from '../utils/lyricAnimations';
import {
  Minimize2,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Star,
  MoreHorizontal,
  Airplay,
  MessageSquare,
  Music2,
  ListMusic,
  Disc,
  MessageSquareText,
  Languages,
} from 'lucide-react';

interface FullscreenPlayerProps {
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSeek: (time: number) => void;
  isShuffle: boolean;
  onToggleShuffle: () => void;
  isLiked?: boolean;
  onToggleLike?: () => void;
  onClose: () => void;
  queue?: Track[];
  onSelectTrack?: (track: Track) => void;
  romanizeLyrics?: boolean;
  romanizeMode?: LyricsRomanizeMode;
  fullLyricAnimation?: FullLyricAnimationStyle;
  onToggleRomanize?: () => void;
}

interface FullscreenLyricRowProps {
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

const FullscreenLyricRow = memo<FullscreenLyricRowProps>(
  ({ line, index, isActive, isPast, romanizeLyrics, romanizeMode, fullAnimation, onSelect, registerRef }) => {
    const showSubRomanized = Boolean(romanizeLyrics && line.romanized && romanizeMode === 'sub');
    const primaryText =
      romanizeLyrics && line.romanized && romanizeMode === 'replace' ? line.romanized : line.text;
    const motionCfg = getFullLyricMotionProps(fullAnimation, isActive, isPast, 0.34);

    return (
      <motion.div
        ref={(el) => registerRef(index, el)}
        onClick={() => onSelect(line, index)}
        initial={false}
        animate={motionCfg.animate}
        transition={motionCfg.transition}
        className="cursor-pointer origin-left text-white will-change-transform hover:opacity-85"
        style={
          isActive
            ? {
                textShadow:
                  fullAnimation === 'spotlight_glow'
                    ? '0 0 36px rgba(255,255,255,0.6)'
                    : '0 4px 24px rgba(255,255,255,0.32)',
              }
            : undefined
        }
      >
        <p className="text-3xl md:text-4xl lg:text-[42px] font-bold leading-tight tracking-tight">
          {primaryText}
        </p>
        {showSubRomanized && (
          <p className="text-base md:text-lg font-medium text-white/75 mt-1.5 tracking-normal">
            {line.romanized}
          </p>
        )}
      </motion.div>
    );
  }
);
FullscreenLyricRow.displayName = 'FullscreenLyricRow';

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0 || isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const FullscreenPlayer: React.FC<FullscreenPlayerProps> = ({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  onTogglePlay,
  onNext,
  onPrev,
  onSeek,
  isShuffle,
  onToggleShuffle,
  isLiked = false,
  onToggleLike,
  onClose,
  queue = [],
  onSelectTrack,
  romanizeLyrics = true,
  romanizeMode = 'sub',
  fullLyricAnimation = 'kinetic_scale',
  onToggleRomanize,
}) => {
  const [activeTab, setActiveTab] = useState<'lyrics' | 'main' | 'queue'>('lyrics');

  const {
    activeLines,
    hasNonLatinLyrics,
    isLoading: isLyricsLoading,
    activeIndex,
    containerRef: lyricsContainerRef,
    lineRefs: lyricsLineRefs,
    handleLineClick,
    handleUserInteraction,
  } = useLyrics(currentTrack, currentTime, onSeek, duration, romanizeLyrics);

  const registerLineRef = useCallback(
    (index: number, el: HTMLDivElement | null) => {
      if (el) {
        lyricsLineRefs.current.set(index, el);
      } else {
        lyricsLineRefs.current.delete(index);
      }
    },
    [lyricsLineRefs]
  );

  const coverUrl = useTrackCover(
    currentTrack?.title || '',
    currentTrack?.artist || '',
    currentTrack?.thumbnailUrl
  );

  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-50 bg-[#000000] overflow-hidden select-none flex flex-col animate-in fade-in duration-300">
      {/* Dynamic Ambient Blur Backdrop (GPU-isolated) */}
      {coverUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center filter blur-[80px] opacity-30 scale-125 pointer-events-none transition-opacity duration-700 -z-10 will-change-transform"
          style={{ backgroundImage: `url(${coverUrl})`, transform: 'translateZ(0) scale(1.25)' }}
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/90 pointer-events-none -z-10" />

      {/* Top Header Bar */}
      <div className="h-16 px-8 flex items-center justify-between flex-shrink-0 z-20">
        {/* Left Branding */}
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/80">
            <Disc size={15} />
          </div>
          <span className="text-xs font-semibold tracking-wider uppercase text-white/70">Simple Music</span>
        </div>

        {/* Center Pill Switcher: [ Lyrics | Song | Queue ] */}
        <div className="flex items-center bg-black/40 backdrop-blur-xl rounded-full p-1 shadow-lg">
          <button
            onClick={() => setActiveTab('lyrics')}
            className={`w-9 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              activeTab === 'lyrics' ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
            }`}
            title="Lirik"
          >
            <MessageSquare size={14} />
          </button>
          <button
            onClick={() => setActiveTab('main')}
            className={`w-9 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              activeTab === 'main' ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
            }`}
            title="Info Lagu"
          >
            <Music2 size={14} />
          </button>
          <button
            onClick={() => setActiveTab('queue')}
            className={`w-9 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
              activeTab === 'queue' ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'
            }`}
            title="Antrean"
          >
            <ListMusic size={14} />
          </button>
        </div>

        {/* Right Exit Fullscreen Button */}
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-all cursor-pointer active:scale-95"
          title="Keluar Layar Penuh"
        >
          <Minimize2 size={16} />
        </button>
      </div>

      {/* Main 2-Column Split Content */}
      <div className="flex-1 flex items-center px-16 py-8 gap-16 overflow-hidden">
        {/* Left Column: Artwork & Playback Controls */}
        <div className="w-[420px] flex-shrink-0 flex flex-col justify-center space-y-6">
          {/* Large Square Artwork */}
          <div className="w-[360px] h-[360px] mx-auto rounded-[24px] overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.8)] bg-[#18181B] flex items-center justify-center">
            {coverUrl ? (
              <img
                src={coverUrl}
                alt={currentTrack?.title || 'Cover'}
                className="w-full h-full object-cover"
              />
            ) : (
              <Music2 size={64} className="text-white/20" />
            )}
          </div>

          {/* Title & Artist */}
          <div className="flex items-center justify-between px-2">
            <div className="min-w-0 flex-1 pr-4">
              <h1 className="text-2xl font-bold text-white tracking-tight truncate">
                {currentTrack?.title || 'Tidak ada lagu'}
              </h1>
              <p className="text-base text-white/70 font-medium truncate mt-1">
                {currentTrack?.artist || 'Simple Music'}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={onToggleLike}
                className={`p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer ${
                  isLiked ? 'text-red-500' : 'text-white/70 hover:text-white'
                }`}
              >
                <Star size={18} className={isLiked ? 'fill-current' : ''} />
              </button>
              <button className="p-2 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer">
                <MoreHorizontal size={18} />
              </button>
            </div>
          </div>

          {/* Scrubber Progress Bar */}
          <div className="space-y-2 px-2">
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const pos = (e.clientX - rect.left) / rect.width;
                onSeek(pos * duration);
              }}
              className="w-full h-1.5 bg-white/20 hover:h-2 rounded-full overflow-hidden transition-all cursor-pointer relative"
            >
              <div
                className="h-full bg-white rounded-full transition-all duration-150"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs font-sans font-medium tabular-nums tracking-tight text-white/60">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Controls Bar */}
          <div className="flex items-center justify-between px-4 pt-2">
            <button className="text-white/70 hover:text-white p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer">
              <Airplay size={20} />
            </button>
            <div className="flex items-center gap-6">
              <button
                onClick={onPrev}
                className="text-white hover:scale-110 active:scale-95 transition-all cursor-pointer"
              >
                <SkipBack size={24} className="fill-current" />
              </button>
              <button
                onClick={onTogglePlay}
                className="w-14 h-14 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 shadow-2xl transition-all cursor-pointer"
              >
                {isPlaying ? (
                  <Pause size={24} className="fill-current" />
                ) : (
                  <Play size={24} className="fill-current ml-1" />
                )}
              </button>
              <button
                onClick={onNext}
                className="text-white hover:scale-110 active:scale-95 transition-all cursor-pointer"
              >
                <SkipForward size={24} className="fill-current" />
              </button>
            </div>
            <button
              onClick={onToggleShuffle}
              className={`p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer ${
                isShuffle ? 'text-white' : 'text-white/60 hover:text-white'
              }`}
            >
              <Shuffle size={20} />
            </button>
          </div>
        </div>

        {/* Right Column: Dynamic Content (Lyrics / Info / Queue) */}
        <div
          ref={activeTab === 'lyrics' ? lyricsContainerRef : undefined}
          onWheel={activeTab === 'lyrics' ? handleUserInteraction : undefined}
          onTouchMove={activeTab === 'lyrics' ? handleUserInteraction : undefined}
          className="flex-1 h-full flex flex-col justify-start pl-8 overflow-y-auto scrollbar-none select-none"
          style={activeTab === 'lyrics' ? { contain: 'layout style', transform: 'translateZ(0)' } : undefined}
        >
          {activeTab === 'lyrics' ? (
            isLyricsLoading ? (
              <div className="h-full flex flex-col items-center justify-center space-y-4 text-white/50">
                <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                <p className="text-sm">Mencari lirik lagu...</p>
              </div>
            ) : activeLines.length > 0 ? (
              <div className="space-y-6 py-32">
                {hasNonLatinLyrics && onToggleRomanize && (
                  <div className="flex items-center justify-end pb-2 -mt-20">
                    <button
                      onClick={onToggleRomanize}
                      className={`p-2 rounded-full transition-colors cursor-pointer ${
                        romanizeLyrics
                          ? 'bg-white/20 text-white'
                          : 'bg-white/[0.08] text-white/55 hover:text-white'
                      }`}
                      title={romanizeLyrics ? 'Matikan Romanisasi Lirik' : 'Aktifkan Romanisasi Lirik'}
                    >
                      <Languages size={16} />
                    </button>
                  </div>
                )}
                {activeLines.map((line, idx) => (
                  <FullscreenLyricRow
                    key={`${idx}-${line.time}`}
                    line={line}
                    index={idx}
                    isActive={idx === activeIndex}
                    isPast={activeIndex !== -1 && idx < activeIndex}
                    romanizeLyrics={romanizeLyrics}
                    romanizeMode={romanizeMode}
                    fullAnimation={fullLyricAnimation}
                    onSelect={handleLineClick}
                    registerRef={registerLineRef}
                  />
                ))}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center space-y-3 text-white/40">
                <MessageSquareText size={36} className="opacity-40" />
                <p className="text-sm">Lirik belum tersedia untuk lagu ini</p>
              </div>
            )
          ) : activeTab === 'queue' ? (
            <div className="space-y-3 max-w-lg">
              <h3 className="text-xs font-semibold text-white/60 uppercase tracking-wider mb-4">
                Berikutnya Dalam Antrean
              </h3>
              {queue.map((track, i) => (
                <div
                  key={track.id || i}
                  onClick={() => onSelectTrack?.(track)}
                  className="flex items-center gap-4 p-3 rounded-2xl bg-white/5 hover:bg-white/10 transition-all cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-xl overflow-hidden bg-white/10 flex-shrink-0">
                    {track.thumbnailUrl && (
                      <img src={track.thumbnailUrl} alt={track.title} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-white truncate">{track.title}</p>
                    <p className="text-xs text-white/60 truncate mt-0.5">{track.artist}</p>
                  </div>
                  <span className="text-xs font-mono text-white/50">{formatDuration(track.duration)}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-6 max-w-md bg-black/40 backdrop-blur-xl p-8 rounded-3xl">
              <h2 className="text-xl font-bold text-white">Detail Lagu</h2>
              <div className="space-y-4 text-sm">
                <div>
                  <span className="text-white/50 block text-xs">Judul</span>
                  <span className="text-white font-medium">{currentTrack?.title}</span>
                </div>
                <div>
                  <span className="text-white/50 block text-xs">Artis</span>
                  <span className="text-white font-medium">{currentTrack?.artist}</span>
                </div>
                <div>
                  <span className="text-white/50 block text-xs">Album</span>
                  <span className="text-white font-medium">{currentTrack?.album || 'Single'}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
