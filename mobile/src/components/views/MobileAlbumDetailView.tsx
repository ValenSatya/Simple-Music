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
import { ApiClient } from '../../services/apiClient';
import { MobileYoutubeService } from '../../services/mobileYoutubeService';

interface MobileAlbumDetailViewProps {
  album: {
    id?: string;
    title: string;
    artist: string;
    artistId?: string;
    year?: string;
    genre?: string;
    coverUrl?: string;
    tracks: Track[];
    copyright?: string;
  };
  currentTrack?: Track | null;
  isPlaying?: boolean;
  onBack: () => void;
  onPlayTrack: (track: Track) => void;
  onPlayAll: (tracks: Track[], startIndex?: number) => void;
  onShuffle: (tracks: Track[]) => void;
  onSelectArtist?: (artistName: string, artistId?: string) => void;
  onOpenSongInfo?: (track: Track) => void;
}

export const MobileAlbumDetailView: React.FC<MobileAlbumDetailViewProps> = ({
  album,
  currentTrack,
  isPlaying = false,
  onBack,
  onPlayTrack,
  onPlayAll,
  onShuffle,
  onSelectArtist,
  onOpenSongInfo,
}) => {
  const [tracks, setTracks] = useState<Track[]>(album.tracks || []);
  const [isLoadingTracks, setIsLoadingTracks] = useState<boolean>((album.tracks || []).length === 0);
  const [albumMeta, setAlbumMeta] = useState({
    title: album.title,
    artist: album.artist,
    artistId: album.artistId,
    year: album.year,
    coverUrl: album.coverUrl,
  });
  const [downloadedIds, setDownloadedIds] = useState<Set<string>>(new Set());
  const [downloadingMap, setDownloadingMap] = useState<Map<string, number>>(new Map());
  const [actionMenuTrack, setActionMenuTrack] = useState<Track | null>(null);
  const [addToPlaylistTrack, setAddToPlaylistTrack] = useState<Track | null>(null);

  // Fetch album tracklist instantly if empty (optimistic navigation)
  useEffect(() => {
    if (album.tracks && album.tracks.length > 0) {
      setTracks(album.tracks);
      setIsLoadingTracks(false);
      setAlbumMeta({
        title: album.title,
        artist: album.artist,
        artistId: album.artistId,
        year: album.year,
        coverUrl: album.coverUrl,
      });
      return;
    }

    if (!album.id) {
      setIsLoadingTracks(false);
      return;
    }

    let active = true;
    setIsLoadingTracks(true);

    (async () => {
      try {
        let detail: any = null;
        const isServerLive = await ApiClient.isServerAvailable();
        if (isServerLive) {
          try {
            detail = await ApiClient.getAlbumDetail(album.id!);
          } catch {}
        }

        if (!detail || !detail.tracks || detail.tracks.length === 0) {
          detail = await MobileYoutubeService.getAlbumDetail(album.id!);
        }

        if (active && detail && detail.tracks && detail.tracks.length > 0) {
          setTracks(detail.tracks);
          setAlbumMeta({
            title: detail.title || album.title,
            artist: detail.artist || album.artist,
            artistId: detail.artistId || album.artistId,
            year: detail.year || album.year,
            coverUrl: detail.coverUrl || album.coverUrl,
          });
          setIsLoadingTracks(false);
          return;
        }
      } catch (e) {
        console.warn('Error loading album details:', e);
      }

      // Fallback search by title if getAlbumDetail yielded empty
      try {
        const searchTracks = await MobileYoutubeService.search(album.title || album.id!);
        if (active && searchTracks.length > 0) {
          const mapped: Track[] = searchTracks.map((t) => ({
            id: t.id,
            title: t.title,
            artist: t.artist,
            duration: t.duration,
            thumbnailUrl: t.thumbnailUrl,
            url: `https://www.youtube.com/watch?v=${t.id}`,
            sourceType: 'youtube',
            dateAdded: Date.now(),
          }));
          setTracks(mapped);
        }
      } catch {}

      if (active) {
        setIsLoadingTracks(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [album.id, album.tracks]);

  useEffect(() => {
    const updateDownloads = () => {
      MobileDownloadService.getDownloadedTracks().then((list) => {
        setDownloadedIds(new Set(list.map((t) => t.id)));
      });
      const nextMap = new Map<string, number>();
      tracks.forEach((t) => {
        const pct = MobileDownloadService.getProgress(t.id);
        if (pct !== null) nextMap.set(t.id, pct);
      });
      setDownloadingMap(nextMap);
    };

    updateDownloads();
    const unsub = MobileDownloadService.subscribe(updateDownloads);
    return () => unsub();
  }, [tracks]);

  // Intercept hardware back button when local modal is open
  useEffect(() => {
    const handleHardwareBack = (e: Event) => {
      if (actionMenuTrack) {
        e.preventDefault();
        setActionMenuTrack(null);
      } else if (addToPlaylistTrack) {
        e.preventDefault();
        setAddToPlaylistTrack(null);
      }
    };
    window.addEventListener('hardwareBack', handleHardwareBack);
    return () => window.removeEventListener('hardwareBack', handleHardwareBack);
  }, [actionMenuTrack, addToPlaylistTrack]);

  const triggerHaptic = (ms: number = 8) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(ms);
      }
    } catch {}
  };

  useEffect(() => {
    MobileDownloadService.getDownloadedTracks().then((list) => {
      setDownloadedIds(new Set(list.map((t) => t.id)));
    });
  }, []);

  const totalDuration = tracks.reduce((acc, t) => acc + (t.duration || 210), 0);
  const totalMinutes = Math.floor(totalDuration / 60);
  const cover = albumMeta.coverUrl || tracks[0]?.thumbnailUrl || '/assets/cover748_0643063b.png';

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${mins}:${s < 10 ? `0${s}` : s}`;
  };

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
          <span>Kembali</span>
        </button>
        <span className="text-xs font-semibold text-neutral-400 uppercase tracking-widest">Album</span>
      </div>

      {/* Hero Section */}
      <div className="flex flex-col items-center text-center pt-4 pb-6">
        {/* Large Album Artwork */}
        <div className="w-[230px] h-[230px] rounded-[20px] overflow-hidden bg-neutral-900 shadow-[0_20px_50px_rgba(0,0,0,0.85)] border border-white/10 relative mb-5 flex items-center justify-center">
          <img
            src={cover}
            alt={albumMeta.title}
            className="w-full h-full object-cover"
            onError={(e) => {
              const t = e.currentTarget;
              const firstVid = tracks[0]?.id;
              if (firstVid && !t.src.includes(firstVid)) {
                t.src = `https://i.ytimg.com/vi/${firstVid}/hqdefault.jpg`;
              } else {
                t.style.display = 'none';
              }
            }}
          />
        </div>

        {/* Title */}
        <h1 className="text-[24px] font-bold text-white tracking-tight leading-tight px-4 line-clamp-2">
          {albumMeta.title}
        </h1>

        {/* Clickable Artist Name */}
        <button
          onClick={() => onSelectArtist && onSelectArtist(albumMeta.artist, albumMeta.artistId)}
          className="text-[16px] font-semibold text-neutral-300 hover:text-white mt-1 active:opacity-75 transition-colors"
        >
          {albumMeta.artist}
        </button>

        {/* Metadata subline */}
        <p className="text-xs text-neutral-500 mt-1 font-medium tracking-wide">
          {albumMeta.year ? `${albumMeta.year} • ` : ''}Album
        </p>

        {/* Play & Shuffle Action Buttons */}
        <div className="flex items-center gap-3 w-full max-w-[320px] mt-6">
          <button
            disabled={isLoadingTracks || tracks.length === 0}
            onClick={() => {
              triggerHaptic(10);
              if (tracks.length > 0) {
                onPlayAll(tracks, 0);
              }
            }}
            className={`flex-1 h-11 rounded-full bg-white text-black font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 shadow-md transition-transform ${
              isLoadingTracks || tracks.length === 0 ? 'opacity-40 cursor-not-allowed' : ''
            }`}
          >
            <SFPlayFill size={15} fill="#000000" />
            Play
          </button>
          <button
            disabled={isLoadingTracks || tracks.length === 0}
            onClick={() => {
              triggerHaptic(10);
              if (tracks.length > 0) {
                onShuffle(tracks);
              }
            }}
            className={`flex-1 h-11 rounded-full bg-white/10 hover:bg-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-95 border border-white/10 transition-transform ${
              isLoadingTracks || tracks.length === 0 ? 'opacity-40 cursor-not-allowed' : ''
            }`}
          >
            <SFShuffle size={15} fill="#FFFFFF" />
            Shuffle
          </button>
        </div>
      </div>

      {/* Numbered Tracklist */}
      <div className="divide-y divide-white/[0.06] pt-2 border-t border-white/[0.08]">
        {isLoadingTracks ? (
          <div className="space-y-3 pt-3">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="flex items-center justify-between py-2.5 px-2.5">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div className="w-5 h-4 bg-white/10 rounded animate-pulse" />
                  <div className="flex-1 space-y-2">
                    <div className="w-3/5 h-3.5 bg-white/15 rounded animate-pulse" />
                    <div className="w-1/4 h-2.5 bg-white/10 rounded animate-pulse" />
                  </div>
                </div>
                <div className="w-8 h-3 bg-white/10 rounded animate-pulse" />
              </div>
            ))}
          </div>
        ) : (
          tracks.map((track, idx) => {
            const isDownloaded = downloadedIds.has(track.id);
            const currentPct = downloadingMap.get(track.id);
            const isDownloadingThis = currentPct !== undefined && currentPct !== null;

            const isCurrent =
              !!currentTrack &&
              (currentTrack.id === track.id ||
                (currentTrack.title.toLowerCase() === track.title.toLowerCase() &&
                  currentTrack.artist.toLowerCase() === track.artist.toLowerCase()));

            const trackNo = idx + 1 < 10 ? `0${idx + 1}` : `${idx + 1}`;
            return (
              <div
                key={`${track.id}-${idx}`}
                onClick={() => {
                  triggerHaptic(8);
                  if (onPlayAll) {
                    onPlayAll(tracks, idx);
                  } else {
                    onPlayTrack(track);
                  }
                }}
                className={`flex items-center justify-between py-2.5 px-2.5 rounded-xl cursor-pointer transition-colors ${
                  isCurrent
                    ? 'bg-white/[0.08]'
                    : 'hover:bg-white/[0.04] active:bg-white/[0.08]'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  {/* Track Status / Animated Equalizer */}
                  <div className="w-5 flex items-center justify-center flex-shrink-0">
                    {isCurrent ? (
                      isPlaying ? (
                        <div className="flex items-end justify-center gap-0.5 h-3.5 w-3.5">
                          <span className="w-0.5 bg-white rounded-full animate-[pulse_0.6s_ease-in-out_infinite] h-full" />
                          <span className="w-0.5 bg-white rounded-full animate-[pulse_0.8s_ease-in-out_infinite_0.2s] h-2/3" />
                          <span className="w-0.5 bg-white rounded-full animate-[pulse_0.5s_ease-in-out_infinite_0.4s] h-4/5" />
                        </div>
                      ) : (
                        <SFPlayFill size={10} fill="#FFFFFF" />
                      )
                    ) : (
                      <span className="text-xs font-medium tabular-nums text-neutral-500">
                        {trackNo}
                      </span>
                    )}
                  </div>

                  {/* Title & Artist */}
                  <div className="min-w-0 flex-1 pr-2">
                    <h4
                      className={`text-[14.5px] font-medium truncate tracking-tight ${
                        isCurrent ? 'text-white font-semibold' : 'text-neutral-100'
                      }`}
                    >
                      {track.title}
                    </h4>
                    <p className="text-[12.5px] text-neutral-400 truncate mt-0.5">
                      {track.artist}
                    </p>
                  </div>
                </div>

                {/* Duration & Trailing Action Buttons */}
                <div className="flex items-center gap-2.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                  <span className="text-xs font-normal tabular-nums text-neutral-500">
                    {formatSeconds(track.duration || 210)}
                  </span>

                  {isDownloadingThis ? (
                    <div className="w-7 h-7 flex items-center justify-center">
                      <CircularDownloadProgress progress={currentPct || 0} size={18} strokeWidth={2} />
                    </div>
                  ) : (
                    <button
                      onClick={async () => {
                        triggerHaptic(8);
                        if (!isDownloaded) {
                          await MobileDownloadService.downloadTrack(track);
                          setDownloadedIds((prev) => new Set([...prev, track.id]));
                        }
                      }}
                      className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                        isDownloaded ? 'text-white' : 'text-neutral-500 hover:text-white'
                      }`}
                      title={isDownloaded ? 'Tersimpan Offline' : 'Unduh'}
                    >
                      {isDownloaded ? (
                        <SFCheckmark size={14} fill="#FFFFFF" />
                      ) : (
                        <SFArrowDownCircle size={16} fill="currentColor" />
                      )}
                    </button>
                  )}

                  <button
                    onClick={() => {
                      triggerHaptic(6);
                      setActionMenuTrack(track);
                    }}
                    className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-500 hover:text-white"
                    title="Opsi Lagu"
                  >
                    <SFEllipsis size={15} fill="currentColor" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Album Footer Info */}
      <div className="mt-8 pt-4 border-t border-white/[0.08] text-xs text-neutral-500 space-y-1">
        <p>{tracks.length} Songs • {totalMinutes} Minutes</p>
        <p className="text-[11px] text-neutral-600">
          {album.copyright || `℗ ${albumMeta.year || '2024'} Record Recordings LLC`}
        </p>
      </div>

      {/* Song Action Menu */}
      <MobileSongActionMenu
        isOpen={!!actionMenuTrack}
        onClose={() => setActionMenuTrack(null)}
        track={actionMenuTrack}
        onAddToPlaylist={(t) => setAddToPlaylistTrack(t)}
        onPlayNext={(t) => onPlayTrack(t)}
        onDownload={async (t) => {
          await MobileDownloadService.downloadTrack(t);
          setDownloadedIds((prev) => new Set([...prev, t.id]));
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