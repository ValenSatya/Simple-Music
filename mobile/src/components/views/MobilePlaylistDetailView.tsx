import React, { useState, useEffect } from 'react';
import { Track } from '../../types/music';
import {
  SFChevronLeft,
  SFPlayFill,
  SFShuffle,
  SFArrowDownCircle,
  SFEllipsis,
  SFCheckmark,
} from '../common/AppleIcons';
import { CircularDownloadProgress } from '../common/CircularDownloadProgress';
import { MobileDownloadService } from '../../services/mobileDownloadService';
import { MobileSongActionMenu } from '../MobileSongActionMenu';
import { MobileAddToPlaylistModal } from '../MobileAddToPlaylistModal';

interface MobilePlaylistDetailViewProps {
  playlist: {
    id: string;
    name: string;
    description?: string;
    curator?: string;
    coverUrl?: string;
    tracks: Track[];
  };
  currentTrack?: Track | null;
  isPlaying?: boolean;
  onBack: () => void;
  onPlayTrack: (track: Track) => void;
  onPlayAll: (tracks: Track[], startIndex?: number) => void;
  onShuffle: (tracks: Track[]) => void;
  onOpenSongInfo?: (track: Track) => void;
}

export const MobilePlaylistDetailView: React.FC<MobilePlaylistDetailViewProps> = ({
  playlist,
  currentTrack,
  isPlaying = false,
  onBack,
  onPlayTrack,
  onPlayAll,
  onShuffle,
  onOpenSongInfo,
}) => {
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(new Set());
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    completed: number;
    total: number;
    currentTrackTitle?: string;
    percent?: number;
  } | null>(null);

  const [downloadingMap, setDownloadingMap] = useState<Map<string, number>>(new Map());
  const [actionMenuTrack, setActionMenuTrack] = useState<Track | null>(null);
  const [addToPlaylistTrack, setAddToPlaylistTrack] = useState<Track | null>(null);

  const triggerHaptic = (ms: number = 8) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(ms);
      }
    } catch {}
  };

  // Sync Downloaded tracks and active download percentages
  useEffect(() => {
    const updateDownloads = () => {
      MobileDownloadService.getDownloadedTracks().then((list) => {
        setDownloadedIds(new Set(list.map((t) => t.id)));
      });

      const nextMap = new Map<string, number>();
      playlist.tracks.forEach((t) => {
        const pct = MobileDownloadService.getProgress(t.id);
        if (pct !== null) {
          nextMap.set(t.id, pct);
        }
      });
      setDownloadingMap(nextMap);
    };

    updateDownloads();
    const unsubscribe = MobileDownloadService.subscribe(updateDownloads);
    return () => unsubscribe();
  }, [playlist.tracks]);

  const isAllDownloaded = playlist.tracks.length > 0 && playlist.tracks.every((t) => downloadedIds.has(t.id));

  // 1-Click Batch Playlist Download with exact track percentages
  const handleDownloadAll = async (force = false) => {
    if (isDownloadingAll || playlist.tracks.length === 0) return;
    triggerHaptic(12);
    setIsDownloadingAll(true);
    setBatchProgress({ completed: 0, total: playlist.tracks.length, percent: 0 });

    await MobileDownloadService.downloadPlaylist(
      playlist.tracks,
      (info) => {
        setBatchProgress(info);
      },
      force || isAllDownloaded
    );

    const list = await MobileDownloadService.getDownloadedTracks();
    setDownloadedIds(new Set(list.map((t) => t.id)));
    setIsDownloadingAll(false);
    setBatchProgress(null);
  };

  const handleDownloadSingleTrack = async (track: Track) => {
    triggerHaptic(10);
    await MobileDownloadService.downloadTrack(track);
    const list = await MobileDownloadService.getDownloadedTracks();
    setDownloadedIds(new Set(list.map((t) => t.id)));
  };

  const totalDuration = playlist.tracks.reduce((acc, t) => acc + (t.duration || 210), 0);
  const totalMinutes = Math.floor(totalDuration / 60);

  const heroCover = playlist.coverUrl || playlist.tracks[0]?.thumbnailUrl || '/assets/cover747_e84f19dd.png';

  return (
    <div className="flex-1 overflow-y-auto px-5 select-none pb-44 text-white font-sans animate-in fade-in duration-200">
      {/* Top Floating Back Bar */}
      <div className="sticky top-0 z-30 pt-3 pb-2 -mx-5 px-5 flex items-center justify-between bg-black/60 backdrop-blur-xl border-b border-white/[0.06]">
        <button
          onClick={() => {
            triggerHaptic(6);
            onBack();
          }}
          className="flex items-center gap-1 text-white text-[15px] font-semibold active:opacity-70 transition-opacity"
        >
          <SFChevronLeft size={20} fill="#FFFFFF" />
          <span>Library</span>
        </button>
        <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest">Playlist</span>
      </div>

      {/* Hero Section */}
      <div className="flex flex-col items-center text-center pt-4 pb-6">
        {/* Large Square Cover (230x230) with Drop Shadow */}
        <div className="w-[230px] h-[230px] rounded-[20px] overflow-hidden bg-neutral-900 shadow-[0_20px_50px_rgba(0,0,0,0.85)] border border-white/10 relative mb-5 flex items-center justify-center">
          <img
            src={heroCover}
            alt={playlist.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              const t = e.currentTarget;
              const firstVid = playlist.tracks[0]?.id;
              if (firstVid && !t.src.includes(firstVid)) {
                t.src = `https://i.ytimg.com/vi/${firstVid}/hqdefault.jpg`;
              } else {
                t.style.display = 'none';
                if (t.parentElement) {
                  t.parentElement.innerHTML = '<div class=\"w-full h-full flex items-center justify-center text-neutral-500\"><svg width=\"48\" height=\"48\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\"><path d=\"M9 18V5l12-2v13\"></path><circle cx=\"6\" cy=\"18\" r=\"3\"></circle><circle cx=\"18\" cy=\"16\" r=\"3\"></circle></svg></div>';
                }
              }
            }}
          />
        </div>

        {/* Title & Metadata */}
        <h1 className="text-[24px] font-bold text-white tracking-tight leading-tight px-4 line-clamp-2">
          {playlist.name}
        </h1>
        <p className="text-[13px] font-medium text-neutral-400 mt-1">
          {playlist.curator || 'Aura Curated'}
        </p>
        <p className="text-[11px] text-neutral-500 mt-0.5">
          {playlist.tracks.length} Songs • {totalMinutes} Minutes
        </p>

        {playlist.description && (
          <p className="text-xs text-neutral-400/90 max-w-[310px] mt-2 leading-relaxed">
            {playlist.description}
          </p>
        )}

        {/* 2-Button Action Row: Play & Shuffle */}
        <div className="flex flex-col gap-2.5 w-full max-w-[330px] mt-5">
          <div className="flex gap-3 w-full">
            <button
              onClick={() => {
                triggerHaptic(10);
                onPlayAll(playlist.tracks, 0);
              }}
              className="flex-1 h-11 rounded-full bg-white text-black font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 shadow-md transition-transform"
            >
              <SFPlayFill size={15} fill="#000000" />
              Play
            </button>
            <button
              onClick={() => {
                triggerHaptic(10);
                onShuffle(playlist.tracks);
              }}
              className="flex-1 h-11 rounded-full bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 border border-white/10 transition-transform"
            >
              <SFShuffle size={15} fill="#FFFFFF" />
              Shuffle
            </button>
          </div>

          {/* Batch Download Button with real-time percentage progress */}
          <div className="w-full flex flex-col gap-1.5">
            <button
              onClick={() => handleDownloadAll(isAllDownloaded)}
              disabled={isDownloadingAll}
              className="w-full h-11 rounded-full bg-white/5 hover:bg-white/10 text-white font-medium text-xs flex flex-col items-center justify-center active:scale-95 border border-white/10 transition-transform disabled:opacity-75 overflow-hidden relative"
            >
              {isDownloadingAll && batchProgress ? (
                <div className="flex items-center gap-2 z-10">
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin flex-shrink-0" />
                  <span>
                    Mengunduh ({batchProgress.completed}/{batchProgress.total}) • {batchProgress.percent ?? 0}%
                  </span>
                </div>
              ) : isAllDownloaded ? (
                <div className="flex items-center gap-2 z-10">
                  <SFCheckmark size={14} fill="#FFFFFF" />
                  <span>Unduh Ulang Playlist ({playlist.tracks.length} Lagu)</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 z-10">
                  <SFArrowDownCircle size={16} fill="#FFFFFF" />
                  <span>Unduh Seluruh Playlist ({playlist.tracks.length} Lagu)</span>
                </div>
              )}

              {/* Animated Progress Bar under button */}
              {isDownloadingAll && batchProgress && (
                <div
                  className="absolute left-0 bottom-0 top-0 bg-white/20 transition-all duration-300 pointer-events-none"
                  style={{
                    width: `${((batchProgress.completed + (batchProgress.percent || 0) / 100) / batchProgress.total) * 100}%`,
                  }}
                />
              )}
            </button>

            {isDownloadingAll && batchProgress?.currentTrackTitle && (
              <p className="text-[11px] text-neutral-400 text-center truncate">
                Lagu aktif: <span className="text-white font-medium">{batchProgress.currentTrackTitle}</span> ({batchProgress.percent || 0}%)
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Tracklist */}
      <div className="space-y-1.5 pt-2 border-t border-white/[0.08]">
        {playlist.tracks.map((track, idx) => {
          const isDownloaded = downloadedIds.has(track.id);
          const currentPct = downloadingMap.get(track.id);
          const isDownloadingThis = currentPct !== undefined && currentPct !== null;

          // Check if this track is currently playing
          const isCurrent =
            !!currentTrack &&
            (currentTrack.id === track.id ||
              (currentTrack.title.toLowerCase() === track.title.toLowerCase() &&
                currentTrack.artist.toLowerCase() === track.artist.toLowerCase()));

          return (
            <div
              key={`${track.id}-${idx}`}
              onClick={() => {
                triggerHaptic(8);
                if (onPlayAll) {
                  onPlayAll(playlist.tracks, idx);
                } else {
                  onPlayTrack(track);
                }
              }}
              className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition-colors ${
                isCurrent
                  ? 'bg-white/[0.08]'
                  : 'hover:bg-white/[0.04] active:bg-white/[0.08]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {/* Track Status / Animated Equalizer Bars when playing */}
                <div className="w-5 flex items-center justify-center flex-shrink-0">
                  {isCurrent ? (
                    isPlaying ? (
                      <div className="flex items-end justify-center gap-0.5 h-3.5 w-3.5" title="Sedang diputar">
                        <span className="w-0.5 bg-white rounded-full animate-[pulse_0.6s_ease-in-out_infinite] h-full" />
                        <span className="w-0.5 bg-white rounded-full animate-[pulse_0.8s_ease-in-out_infinite_0.2s] h-2/3" />
                        <span className="w-0.5 bg-white rounded-full animate-[pulse_0.5s_ease-in-out_infinite_0.4s] h-4/5" />
                      </div>
                    ) : (
                      <SFPlayFill size={10} fill="#FFFFFF" />
                    )
                  ) : (
                    <span className="text-xs font-medium tabular-nums text-neutral-500">
                      {idx + 1}
                    </span>
                  )}
                </div>

                {/* Thumbnail */}
                <div className="w-11 h-11 rounded-[8px] overflow-hidden bg-neutral-900 border border-white/5 flex-shrink-0 flex items-center justify-center relative">
                  <img
                    src={track.thumbnailUrl || (track.id ? `https://i.ytimg.com/vi/${track.id}/mqdefault.jpg` : '')}
                    alt=""
                    className="w-full h-full object-cover"
                    loading="lazy"
                    onError={(e) => {
                      const t = e.currentTarget;
                      const vid = track.id || track.url?.match(/(?:v=|\/)([a-zA-Z0-9_-]{11})/)?.[1];
                      if (vid && !t.src.includes(vid)) {
                        t.src = `https://i.ytimg.com/vi/${vid}/mqdefault.jpg`;
                      } else {
                        t.style.display = 'none';
                        if (t.parentElement) {
                          t.parentElement.innerHTML = '<div class=\"w-full h-full flex items-center justify-center text-neutral-500\"><svg width=\"12\" height=\"12\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"><path d=\"M9 18V5l12-2v13\"></path><circle cx=\"6\" cy=\"18\" r=\"3\"></circle><circle cx=\"18\" cy=\"16\" r=\"3\"></circle></svg></div>';
                        }
                      }
                    }}
                  />
                </div>

                {/* Title & Artist */}
                <div className="min-w-0 flex-1">
                  <h4
                    className={`text-[14.5px] truncate tracking-tight ${
                      isCurrent ? 'font-semibold text-white' : 'font-normal text-neutral-200'
                    }`}
                  >
                    {track.title}
                  </h4>
                  <p className="text-[12px] truncate mt-0.5 text-neutral-400">
                    {track.artist}
                  </p>
                </div>
              </div>

              {/* Action Buttons: Live Download Percentage Indicator & Ellipsis */}
              <div className="flex items-center gap-2 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                {/* Download Progress / Action Button */}
                {isDownloadingThis ? (
                  <CircularDownloadProgress progress={currentPct} size={28} />
                ) : (
                  <button
                    onClick={() => handleDownloadSingleTrack(track)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors active:scale-90 ${
                      isDownloaded ? 'text-white' : 'text-neutral-500 hover:text-white'
                    }`}
                    title={isDownloaded ? 'Sudah Diunduh' : 'Unduh Offline'}
                  >
                    {isDownloaded ? (
                      <SFCheckmark size={15} fill="#FFFFFF" />
                    ) : (
                      <SFArrowDownCircle size={18} fill="currentColor" />
                    )}
                  </button>
                )}

                {/* 3-dots Menu */}
                <button
                  onClick={() => {
                    triggerHaptic(6);
                    setActionMenuTrack(track);
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500 hover:text-white active:scale-90"
                  title="Opsi Lagu"
                >
                  <SFEllipsis size={16} fill="currentColor" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Song Action Menu */}
      <MobileSongActionMenu
        isOpen={!!actionMenuTrack}
        onClose={() => setActionMenuTrack(null)}
        track={actionMenuTrack}
        onAddToPlaylist={(t) => setAddToPlaylistTrack(t)}
        onPlayNext={(t) => onPlayTrack(t)}
        onDownload={async (t) => {
          await handleDownloadSingleTrack(t);
        }}
        onOpenSongInfo={(t) => {
          if (onOpenSongInfo) onOpenSongInfo(t);
        }}
      />

      {/* Add To Playlist Modal */}
      <MobileAddToPlaylistModal
        isOpen={!!addToPlaylistTrack}
        onClose={() => setAddToPlaylistTrack(null)}
        track={addToPlaylistTrack}
      />
    </div>
  );
};
