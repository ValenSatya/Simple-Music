import React, { useState, useEffect } from 'react';
import { Track } from '../types/music';
import {
  ArrowLeft,
  Play,
  Pause,
  Star,
  MoreHorizontal,
  Download,
  Plus,
  Clock,
  Disc,
  User,
  Check,
  ChevronRight,
  Loader2,
  Volume2,
  CornerDownRight,
  ListMusic,
  CheckCircle2,
} from 'lucide-react';
import { CircularDownloadProgress } from './CircularDownloadProgress';

interface DesktopArtistViewProps {
  artistName: string;
  artistBrowseId?: string;
  artistThumbnailUrl?: string;
  currentTrack?: Track | null;
  isPlaying?: boolean;
  onBack: () => void;
  onPlayTrack: (track: Track) => void;
  onPlayAll: (tracks: Track[], startIndex?: number) => void;
  onSelectAlbum: (album: {
    id?: string;
    browseId?: string;
    title: string;
    artist: string;
    year?: string;
    coverUrl?: string;
    tracks?: Track[];
  }) => void;
  onSelectArtist: (artistName: string, artistBrowseId?: string, thumbnailUrl?: string) => void;
  onStartDownload?: (track: Track) => void;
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

export const DesktopArtistView: React.FC<DesktopArtistViewProps> = ({
  artistName,
  artistBrowseId,
  artistThumbnailUrl,
  currentTrack,
  isPlaying = false,
  onBack,
  onPlayTrack,
  onPlayAll,
  onSelectAlbum,
  onSelectArtist,
  onStartDownload,
  onOpenAddToPlaylistModal,
  onPlayNext,
  onAddTracksToQueue,
}) => {
  const [profile, setProfile] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isFollowing, setIsFollowing] = useState<boolean>(false);
  const [likedTrackIds, setLikedTrackIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);

    (async () => {
      try {
        if (window.electronAPI?.getArtistDetails) {
          const res = await window.electronAPI.getArtistDetails(
            artistBrowseId || '',
            artistName
          );
          if (isMounted && res) {
            setProfile(res);
          }
        }
      } catch (err) {
        console.warn('Failed to load artist details:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [artistName, artistBrowseId]);

  const toggleLikeTrack = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setLikedTrackIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const topSongs: Track[] = (profile?.topSongs || []).map((t: any) => ({
    id: t.id,
    title: t.title,
    artist: t.artist || artistName,
    duration: t.duration || 180,
    thumbnailUrl: t.thumbnailUrl,
    url: t.url || `https://www.youtube.com/watch?v=${t.id}`,
  }));

  const albums = profile?.albums || [];
  const singles = profile?.singles || [];
  const avatarImage = profile?.thumbnailUrl || artistThumbnailUrl || profile?.bannerUrl || topSongs[0]?.thumbnailUrl || '';
  const backdropImage = profile?.bannerUrl || profile?.thumbnailUrl || artistThumbnailUrl || albums[0]?.thumbnailUrl || topSongs[0]?.thumbnailUrl || '';
  const displayName = profile?.name || artistName;

  return (
    <div className="flex-1 h-full overflow-y-auto select-none relative font-sans scroll-smooth pb-16 bg-[#000000]">
      {/* 1. Immersive Artist Hero Header (Figma desktop - artist Node 5244:12798) */}
      <div className="relative w-full min-h-[360px] md:min-h-[420px] overflow-hidden flex flex-col justify-between p-8 md:p-10 select-none isolate">
        {/* Layer 0: Background Picture (Never plain, rich with backdrop image + blur ambient) */}
        {backdropImage ? (
          <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
            <img
              src={backdropImage}
              alt=""
              className="absolute inset-0 w-full h-full object-cover object-center scale-105 filter brightness-[0.55] contrast-[1.1]"
            />
            {/* Ambient deep blur in background */}
            <img
              src={backdropImage}
              alt=""
              className="absolute -inset-10 w-[calc(100%+80px)] h-[calc(100%+80px)] object-cover filter blur-3xl opacity-40"
            />
          </div>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#242428] via-[#161618] to-[#0A0A0C] z-0 pointer-events-none" />
        )}

        {/* Layer 1: True Monolith Gradients & Vignette to pure OLED black */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#000000] via-[#000000]/65 to-black/20 z-[1] pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#000000]/85 via-transparent to-[#000000]/40 z-[1] pointer-events-none" />

        {/* Back Button */}
        <div className="relative z-10">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/60 hover:bg-white/15 text-[#D4D4D8] hover:text-white text-xs font-semibold transition-all cursor-pointer backdrop-blur-md border border-white/10 shadow-lg active:scale-95"
          >
            <ArrowLeft size={14} />
            <span>Kembali</span>
          </button>
        </div>

        {/* Hero Row: Circular Profile Avatar + Artist Identity */}
        <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-end gap-6 md:gap-8 pt-6">
          {/* Circular Profile Avatar (Profil di depan, background gambar di belakang) */}
          <div className="relative w-32 h-32 sm:w-40 sm:h-40 md:w-44 md:h-44 rounded-full overflow-hidden bg-[#18181B] shadow-[0_16px_40px_rgba(0,0,0,0.8)] border-4 border-black/50 ring-1 ring-white/15 flex-shrink-0 group">
            {avatarImage ? (
              <img
                src={avatarImage}
                alt={displayName}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-zinc-800 text-zinc-400">
                <User size={56} strokeWidth={1.5} />
              </div>
            )}
          </div>

          {/* Artist Identity */}
          <div className="flex-1 min-w-0 space-y-2.5 pb-1">
            {/* Verified Micro Badge */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md text-[11px] font-semibold text-white/90">
              <div className="w-3.5 h-3.5 rounded-full bg-blue-500 text-white flex items-center justify-center">
                <Check size={9} strokeWidth={3} />
              </div>
              <span>Artis Terverifikasi</span>
            </div>

            {/* Giant Artist Name */}
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-black text-white tracking-tight leading-tight truncate drop-shadow-md">
              {displayName}
            </h1>

            {/* Subscribers / Listeners */}
            <p className="text-xs sm:text-sm text-zinc-300 font-medium drop-shadow">
              {profile?.subscribers ? `${profile.subscribers} pendengar bulanan` : 'Artis Terverifikasi'}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Action Controls Bar */}
      <div className="px-8 py-5 flex items-center gap-4 sticky top-0 bg-[#000000] z-30 shadow-md">
        {topSongs.length > 0 && (
          <button
            onClick={() => onPlayAll(topSongs, 0)}
            className="w-12 h-12 rounded-full bg-white text-black flex items-center justify-center shadow-lg transition-all hover:scale-105 active:scale-95 cursor-pointer flex-shrink-0"
            title="Putar Populer"
          >
            <Play size={20} className="fill-current ml-0.5" />
          </button>
        )}

        {/* Follow Button */}
        <button
          onClick={() => setIsFollowing((prev) => !prev)}
          className={`px-5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            isFollowing
              ? 'bg-white/20 text-white hover:bg-white/30'
              : 'bg-[#18181B] hover:bg-[#242428] text-white'
          }`}
        >
          {isFollowing ? 'Mengikuti' : 'Ikuti'}
        </button>

        <button
          className="p-2.5 rounded-full bg-[#18181B] hover:bg-[#242428] text-[#8E8E93] hover:text-white transition-all cursor-pointer"
          title="Opsi Lainnya"
        >
          <MoreHorizontal size={18} />
        </button>
      </div>

      {isLoading ? (
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-[#8E8E93]">
          <Loader2 size={32} className="animate-spin text-white" />
          <p className="text-xs font-medium">Memuat data artis...</p>
        </div>
      ) : (
        <div className="px-8 space-y-12 mt-2">
          {/* 3. Populer (Top Songs) */}
          <div className="space-y-4">
            <h2 className="text-xl font-bold text-white tracking-tight">Populer</h2>
            <div className="space-y-1">
              {topSongs.slice(0, 10).map((t, idx) => {
                const isThisPlaying = currentTrack?.id === t.id && isPlaying;
                const isThisCurrent = currentTrack?.id === t.id;
                const isLiked = likedTrackIds.has(t.id);

                return (
                  <div
                    key={t.id || idx}
                    onClick={() => onPlayAll(topSongs, idx)}
                    className={`flex items-center justify-between p-2.5 rounded-xl transition-all cursor-pointer group ${
                      isThisCurrent ? 'bg-white/[0.08]' : 'hover:bg-white/[0.04]'
                    }`}
                  >
                    {/* Left: Rank / Play + Thumbnail + Title */}
                    <div className="flex items-center gap-3.5 min-w-0 flex-1 pr-4">
                      <span className="w-6 text-center text-xs font-mono text-[#8E8E93] flex-shrink-0">
                        {isThisPlaying ? (
                          <Volume2 size={15} className="text-white animate-pulse mx-auto" />
                        ) : (
                          <span className="group-hover:hidden">{idx + 1}</span>
                        )}
                        <Play
                          size={13}
                          className={`hidden ${!isThisPlaying ? 'group-hover:block mx-auto fill-current text-white' : ''}`}
                        />
                      </span>

                      <div className="w-10 h-10 rounded-[8px] overflow-hidden bg-[#18181B] flex-shrink-0">
                        {t.thumbnailUrl ? (
                          <img src={t.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Disc size={18} className="text-[#8E8E93] m-auto mt-2.5" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold truncate ${
                            isThisCurrent ? 'text-white' : 'text-white/95 group-hover:text-white'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-xs text-[#8E8E93] truncate">{displayName}</p>
                      </div>
                    </div>

                    {/* Right: Actions + Duration */}
                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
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
                              title="Unduh"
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

                      <span className="text-xs font-mono text-[#8E8E93] tabular-nums w-10 text-right">
                        {formatDuration(t.duration)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 4. Diskografi / Album (Discography) */}
          {albums.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white tracking-tight">Album</h2>
                <span className="text-xs text-[#8E8E93] font-medium">{albums.length} rilis</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                {albums.map((alb: any) => (
                  <div
                    key={alb.id || alb.browseId || alb.title}
                    onClick={() =>
                      onSelectAlbum({
                        id: alb.id,
                        browseId: alb.browseId,
                        title: alb.title,
                        artist: displayName,
                        year: alb.year,
                        coverUrl: alb.thumbnailUrl,
                      })
                    }
                    className="space-y-2 group cursor-pointer"
                  >
                    <div className="aspect-square w-full rounded-[16px] overflow-hidden bg-[#18181B] shadow-lg group-hover:scale-105 transition-transform duration-300">
                      {alb.thumbnailUrl ? (
                        <img src={alb.thumbnailUrl} alt={alb.title} className="w-full h-full object-cover" />
                      ) : (
                        <Disc size={36} className="text-[#8E8E93] m-auto mt-12" />
                      )}
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-white truncate group-hover:underline">
                        {alb.title}
                      </h4>
                      <p className="text-[11px] text-[#8E8E93] truncate">{alb.year || 'Album'}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. Singles & EPs */}
          {singles.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white tracking-tight">Singel & EP</h2>
                <span className="text-xs text-[#8E8E93] font-medium">{singles.length} rilis</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                {singles.map((sgl: any) => (
                  <div
                    key={sgl.id || sgl.browseId || sgl.title}
                    onClick={() =>
                      onSelectAlbum({
                        id: sgl.id,
                        browseId: sgl.browseId,
                        title: sgl.title,
                        artist: displayName,
                        year: sgl.year,
                        coverUrl: sgl.thumbnailUrl,
                      })
                    }
                    className="space-y-2 group cursor-pointer"
                  >
                    <div className="aspect-square w-full rounded-[16px] overflow-hidden bg-[#18181B] shadow-lg group-hover:scale-105 transition-transform duration-300">
                      {sgl.thumbnailUrl ? (
                        <img src={sgl.thumbnailUrl} alt={sgl.title} className="w-full h-full object-cover" />
                      ) : (
                        <Disc size={36} className="text-[#8E8E93] m-auto mt-12" />
                      )}
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-white truncate group-hover:underline">
                        {sgl.title}
                      </h4>
                      <p className="text-[11px] text-[#8E8E93] truncate">{sgl.year || 'Single'}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. Tentang Artis (About Section - Figma Node 5244:12798) */}
          {profile?.description && (
            <div className="space-y-3 pt-2">
              <h2 className="text-xl font-bold text-white tracking-tight">
                Tentang {displayName}
              </h2>
              <div className="p-6 rounded-[22px] bg-[#121214] max-w-3xl space-y-4 shadow-md">
                <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed whitespace-pre-line font-normal">
                  {profile.description}
                </p>
                <div className="pt-2 text-xs text-[#52525B] flex items-center gap-3">
                  <span>Profil Resmi Artis</span>
                  <span>•</span>
                  <span>Simple Music Catalog</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
