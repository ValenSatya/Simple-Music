import React, { useState, useEffect, useMemo } from 'react';
import { Track } from '../types/music';
import { useTrackCover } from '../utils/coverArt';
import { useCoverColors } from '../hooks/useCoverColors';
import {
  ArrowLeft,
  Play,
  Pause,
  Shuffle,
  Download,
  Check,
  Star,
  MoreHorizontal,
  Clock,
  Disc,
  User,
  Plus,
  Loader2,
  Volume2,
  CornerDownRight,
  ListMusic,
  CheckCircle2,
} from 'lucide-react';
import { CircularDownloadProgress } from './CircularDownloadProgress';

export interface AlbumData {
  id?: string;
  browseId?: string;
  title: string;
  artist: string;
  artistId?: string;
  year?: string;
  genre?: string;
  coverUrl?: string;
  tracks?: Track[];
  copyright?: string;
  description?: string;
}

interface DesktopAlbumViewProps {
  album: AlbumData;
  currentTrack?: Track | null;
  isPlaying?: boolean;
  onBack: () => void;
  onPlayTrack: (track: Track) => void;
  onPlayAll: (tracks: Track[], startIndex?: number) => void;
  onShuffle: (tracks: Track[]) => void;
  onSelectArtist?: (artistName: string, artistId?: string) => void;
  onSelectAlbum?: (album: AlbumData) => void;
  onStartDownload?: (track: Track) => void;
  onDownloadBatch?: (tracks: Track[]) => void;
  onOpenAddToPlaylistModal?: (trackIds: string[], tracks?: Track[]) => void;
  onPlayNext?: (track: Track) => void;
  onAddTracksToQueue?: (tracks: Track[]) => void;
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0 || isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const DesktopAlbumView: React.FC<DesktopAlbumViewProps> = ({
  album,
  currentTrack,
  isPlaying = false,
  onBack,
  onPlayTrack,
  onPlayAll,
  onShuffle,
  onSelectArtist,
  onSelectAlbum,
  onStartDownload,
  onDownloadBatch,
  onOpenAddToPlaylistModal,
  onPlayNext,
  onAddTracksToQueue,
}) => {
  const [tracks, setTracks] = useState<Track[]>(album.tracks || []);
  const [isLoading, setIsLoading] = useState<boolean>((album.tracks || []).length === 0);
  const [isLikedAlbum, setIsLikedAlbum] = useState(false);
  const [likedTrackIds, setLikedTrackIds] = useState<Set<string>>(new Set());
  const [meta, setMeta] = useState({
    title: album.title,
    artist: album.artist,
    artistBrowseId: album.artistId,
    year: album.year || '2024',
    genre: album.genre || 'Album Studio',
    coverUrl: album.coverUrl || '',
    copyright: album.copyright || '',
    description: album.description || '',
    otherAlbums: [] as any[],
  });

  const officialCover = useTrackCover(album.title, album.artist, album.coverUrl);
  const displayCover = officialCover || meta.coverUrl || album.coverUrl || '';
  const colors = useCoverColors(displayCover);

  // Fetch full album details via Electron API if tracks are not pre-populated
  useEffect(() => {
    if (album.tracks && album.tracks.length > 0) {
      setTracks(album.tracks);
      setIsLoading(false);
      return;
    }

    let isMounted = true;
    setIsLoading(true);

    (async () => {
      try {
        if (window.electronAPI?.getAlbumDetails) {
          const detail = await window.electronAPI.getAlbumDetails(
            album.browseId || album.id || '',
            album.title,
            album.artist
          );
          if (isMounted && detail) {
            if (detail.tracks && detail.tracks.length > 0) {
              const formatted: Track[] = detail.tracks.map((t: any) => ({
                id: t.id,
                title: t.title,
                artist: t.artist || album.artist,
                duration: t.duration || 180,
                thumbnailUrl: t.thumbnailUrl || displayCover,
                url: t.url || `https://www.youtube.com/watch?v=${t.id}`,
              }));
              setTracks(formatted);
            }
            setMeta((prev) => ({
              ...prev,
              title: detail.title || prev.title,
              artist: detail.artist || prev.artist,
              artistBrowseId: detail.artistBrowseId || prev.artistBrowseId,
              year: detail.year || prev.year,
              genre: detail.genre || prev.genre,
              coverUrl: detail.thumbnailUrl || prev.coverUrl,
              copyright: detail.copyright || prev.copyright,
              description: detail.description || prev.description,
              otherAlbums: detail.otherAlbums || [],
            }));
          }
        }
      } catch (err) {
        console.warn('Failed to load album details:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [album.id, album.browseId, album.title, album.artist]);

  const totalDurationSeconds = useMemo(() => {
    return tracks.reduce((acc, t) => acc + (t.duration || 0), 0);
  }, [tracks]);

  const totalDurationFormatted = useMemo(() => {
    const mins = Math.floor(totalDurationSeconds / 60);
    if (mins >= 60) {
      const hrs = Math.floor(mins / 60);
      const remMins = mins % 60;
      return `${hrs} jam ${remMins} menit`;
    }
    return `${mins} menit`;
  }, [totalDurationSeconds]);

  const toggleLikeTrack = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setLikedTrackIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isCurrentAlbumActive = currentTrack && tracks.some((t) => t.id === currentTrack.id);

  return (
    <div className="flex-1 h-full overflow-y-auto select-none relative font-sans scroll-smooth pb-16 bg-[#000000] isolate">
      {/* 1. Ambient Cover Art Radiant Glow (Figma desktop - album Node 5244:10939) */}
      <div className="absolute top-0 left-0 right-0 h-96 overflow-hidden pointer-events-none z-0">
        <div
          className="absolute -top-32 -left-20 -right-20 h-[480px] rounded-full blur-[100px] opacity-45 transition-all duration-700"
          style={{
            background: `radial-gradient(circle at 50% 20%, ${colors.primary} 0%, ${colors.secondary} 60%, transparent 100%)`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#000000]/80 to-[#000000]" />
      </div>

      {/* 2. Top Navigation Bar with Back Button */}
      <div className="px-8 pt-6 pb-2 relative z-10 flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#18181B]/80 hover:bg-[#242428] text-[#8E8E93] hover:text-white text-xs font-medium transition-all cursor-pointer backdrop-blur-md"
        >
          <ArrowLeft size={14} />
          <span>Kembali</span>
        </button>
      </div>

      {/* 3. Hero Header Section (Cover + Album Details) */}
      <div className="px-8 pt-4 pb-8 flex flex-col md:flex-row md:items-end gap-7 relative z-10">
        <div className="relative w-48 h-48 sm:w-56 sm:h-56 md:w-60 md:h-60 rounded-[20px] overflow-hidden bg-[#18181B] shadow-[0_24px_48px_rgba(0,0,0,0.85)] flex-shrink-0 group">
          {displayCover ? (
            <img
              src={displayCover}
              alt={meta.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-[#52525B]">
              <Disc size={64} strokeWidth={1.5} />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <span className="text-xs font-bold tracking-widest text-[#8E8E93] uppercase block mb-1.5">
            Album
          </span>
          <h1
            className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight line-clamp-2"
            title={meta.title}
          >
            {meta.title}
          </h1>

          <div className="flex items-center gap-2 mt-3 flex-wrap">
            <span
              onClick={() => onSelectArtist?.(meta.artist, meta.artistBrowseId)}
              className="text-sm font-semibold text-white hover:underline cursor-pointer transition-colors"
            >
              {meta.artist}
            </span>
            <span className="text-xs text-[#52525B]">•</span>
            <span className="text-xs font-medium text-[#8E8E93]">{meta.year}</span>
            <span className="text-xs text-[#52525B]">•</span>
            <span className="text-xs font-medium text-[#8E8E93]">{tracks.length} lagu</span>
            {totalDurationSeconds > 0 && (
              <>
                <span className="text-xs text-[#52525B]">•</span>
                <span className="text-xs font-medium text-[#8E8E93]">{totalDurationFormatted}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 4. Sticky Action Bar */}
      <div className="h-16 px-8 flex items-center justify-between gap-4 sticky top-0 bg-[#000000] z-30 shadow-md">
        <div className="flex items-center gap-4">
          {/* Primary 44px Circular Play Button */}
          {tracks.length > 0 && (
            <button
              onClick={() => {
                if (isCurrentAlbumActive && isPlaying) {
                  if (currentTrack) onPlayTrack(currentTrack);
                } else if (onPlayAll) {
                  onPlayAll(tracks, 0);
                } else if (tracks[0]) {
                  onPlayTrack(tracks[0]);
                }
              }}
              className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center shadow-lg transition-all hover:scale-105 active:scale-95 cursor-pointer flex-shrink-0"
              title={isCurrentAlbumActive && isPlaying ? 'Jeda' : 'Putar Album'}
            >
              {isCurrentAlbumActive && isPlaying ? (
                <Pause size={20} className="fill-current" />
              ) : (
                <Play size={20} className="fill-current ml-0.5" />
              )}
            </button>
          )}

          {/* Shuffle Button */}
          {tracks.length > 0 && (
            <button
              onClick={() => onShuffle(tracks)}
              className="px-4 py-2 rounded-full bg-[#18181B] hover:bg-[#242428] text-white text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer active:scale-95"
              title="Acak Album"
            >
              <Shuffle size={15} />
              <span>Acak</span>
            </button>
          )}

          {/* Download Entire Album */}
          {tracks.length > 0 && onDownloadBatch && (
            <button
              onClick={() => onDownloadBatch(tracks)}
              className="p-2.5 rounded-full bg-[#18181B] hover:bg-[#242428] text-[#8E8E93] hover:text-white transition-all cursor-pointer active:scale-95"
              title={`Unduh Album (${tracks.length} lagu)`}
            >
              <Download size={17} />
            </button>
          )}

          {/* Star Favorite Album */}
          <button
            onClick={() => setIsLikedAlbum((prev) => !prev)}
            className={`p-2.5 rounded-full transition-all cursor-pointer ${
              isLikedAlbum
                ? 'bg-amber-400/20 text-amber-400'
                : 'bg-[#18181B] hover:bg-[#242428] text-[#8E8E93] hover:text-white'
            }`}
            title={isLikedAlbum ? 'Hapus dari Favorit' : 'Sukai Album'}
          >
            <Star size={17} className={isLikedAlbum ? 'fill-current' : ''} />
          </button>
        </div>
      </div>

      {/* 5. Track List Table */}
      <div className="px-8 mt-2">
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-[#8E8E93]">
            <Loader2 size={28} className="animate-spin text-white" />
            <p className="text-xs font-medium">Memuat daftar lagu album...</p>
          </div>
        ) : tracks.length === 0 ? (
          <div className="py-20 text-center text-[#52525B] text-xs">
            Tidak ada trek lagu yang ditemukan untuk album ini.
          </div>
        ) : (
          <table className="w-full text-left border-collapse select-none">
            <thead className="sticky top-16 bg-[#000000] z-20">
              <tr className="text-xs font-semibold text-[#52525B] border-b border-white/[0.04]">
                <th className="py-3 px-3 w-12 text-center">#</th>
                <th className="py-3 px-3">Judul</th>
                <th className="py-3 px-3 hidden sm:table-cell">Artis</th>
                <th className="py-3 px-3 w-28 text-center">Aksi</th>
                <th className="py-3 px-3 w-16 text-right">
                  <Clock size={14} className="inline ml-auto" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.02]">
              {tracks.map((t, idx) => {
                const isThisTrackPlaying = currentTrack?.id === t.id && isPlaying;
                const isThisTrackCurrent = currentTrack?.id === t.id;
                const isLiked = likedTrackIds.has(t.id);

                return (
                  <tr
                    key={t.id || idx}
                    onClick={() => onPlayAll(tracks, idx)}
                    className={`group transition-colors duration-150 cursor-pointer rounded-xl ${
                      isThisTrackCurrent
                        ? 'bg-white/[0.08] text-white'
                        : 'hover:bg-white/[0.04] text-white/90'
                    }`}
                  >
                    {/* # Index / Play State */}
                    <td className="py-3.5 px-3 text-center text-xs font-mono text-[#8E8E93] group-hover:text-white w-12">
                      {isThisTrackPlaying ? (
                        <Volume2 size={15} className="text-white animate-pulse mx-auto" />
                      ) : (
                        <span className="group-hover:hidden">{idx + 1}</span>
                      )}
                      <Play
                        size={14}
                        className={`hidden ${!isThisTrackPlaying ? 'group-hover:block mx-auto fill-current text-white' : ''}`}
                      />
                    </td>

                    {/* Title */}
                    <td className="py-3.5 px-3">
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold truncate ${
                            isThisTrackCurrent ? 'text-white' : 'text-white/95 group-hover:text-white'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-xs text-[#8E8E93] truncate sm:hidden mt-0.5">
                          {t.artist || meta.artist}
                        </p>
                      </div>
                    </td>

                    {/* Artist */}
                    <td className="py-3.5 px-3 hidden sm:table-cell">
                      <p
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectArtist?.(t.artist || meta.artist, meta.artistBrowseId);
                        }}
                        className="text-xs text-[#8E8E93] hover:text-white hover:underline truncate cursor-pointer transition-colors"
                      >
                        {t.artist || meta.artist}
                      </p>
                    </td>

                    {/* Action Buttons */}
                    <td className="py-3.5 px-3 text-center">
                      <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {onStartDownload && (
                          t.isOffline || t.downloadStatus === 'completed' ? (
                            <span
                              title="Tersimpan Offline"
                              className="p-1.5 text-zinc-300 flex items-center justify-center cursor-default"
                            >
                              <CheckCircle2 size={15} />
                            </span>
                          ) : t.downloadStatus === 'downloading' ? (
                            <div className="flex items-center justify-center">
                              <CircularDownloadProgress progress={t.downloadProgress || 0} size={18} strokeWidth={2} showText={false} />
                            </div>
                          ) : (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onStartDownload(t);
                              }}
                              className="p-1.5 rounded-full hover:bg-white/10 text-[#8E8E93] hover:text-white transition-colors cursor-pointer"
                              title="Unduh Trek"
                            >
                              <Download size={14} />
                            </button>
                          )
                        )}
                        <button
                          onClick={(e) => toggleLikeTrack(t.id, e)}
                          className={`p-1.5 rounded-full hover:bg-white/10 transition-colors cursor-pointer ${
                            isLiked ? 'text-amber-400' : 'text-[#8E8E93] hover:text-white'
                          }`}
                          title={isLiked ? 'Batal Suka' : 'Suka'}
                        >
                          <Star size={14} className={isLiked ? 'fill-current' : ''} />
                        </button>
                        {onPlayNext && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onPlayNext(t);
                            }}
                            className="p-1.5 rounded-full hover:bg-white/10 text-[#8E8E93] hover:text-white transition-colors cursor-pointer"
                            title="Putar Berikutnya"
                          >
                            <CornerDownRight size={14} />
                          </button>
                        )}
                        {onAddTracksToQueue && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddTracksToQueue([t]);
                            }}
                            className="p-1.5 rounded-full hover:bg-white/10 text-[#8E8E93] hover:text-white transition-colors cursor-pointer"
                            title="Tambahkan ke Antrean"
                          >
                            <ListMusic size={14} />
                          </button>
                        )}
                        {onOpenAddToPlaylistModal && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenAddToPlaylistModal([t.id], [t]);
                            }}
                            className="p-1.5 rounded-full hover:bg-white/10 text-[#8E8E93] hover:text-white transition-colors cursor-pointer"
                            title="Tambah ke Playlist"
                          >
                            <Plus size={14} />
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Duration */}
                    <td className="py-3.5 px-3 text-right text-xs font-mono text-[#8E8E93] tabular-nums tracking-tight">
                      {formatDuration(t.duration)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* 6. Release Date & Copyright */}
        <div className="pt-10 pb-6 text-xs text-[#52525B] space-y-1">
          <p>{meta.year ? `Rilis: ${meta.year}` : 'Rilis Resmi Simple Music'}</p>
          <p>{meta.copyright || `© ${meta.year || '2024'} ${meta.artist}`}</p>
        </div>
      </div>
    </div>
  );
};
