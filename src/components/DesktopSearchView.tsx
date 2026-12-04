import React, { useState, useEffect, useRef } from 'react';
import { Track, YTMusicSearchCategorized } from '../types/music';
import {
  Search,
  X,
  Play,
  Pause,
  Download,
  Star,
  MoreHorizontal,
  ChevronRight,
  Disc,
  User,
  ArrowUpDown,
  SlidersHorizontal,
  Loader2,
  CornerDownRight,
  ListMusic,
  Plus,
  CheckCircle2,
} from 'lucide-react';
import { CircularDownloadProgress } from './CircularDownloadProgress';

// Static bundled imports for 1:1 Figma desktop categories
import genreChill from '../assets/genres/genre-chill.png';
import genrePop from '../assets/genres/genre-pop.png';
import genreRock from '../assets/genres/genre-rock.png';
import genreElectronic from '../assets/genres/genre-electronic.png';
import genreAnime from '../assets/genres/genre-anime.png';
import genreSummertime from '../assets/genres/genre-summertime.png';
import genreMotivational from '../assets/genres/genre-motivational.png';

import genreAcoustic from '../assets/genres/genre-acoustic.png';
import genreAfrican from '../assets/genres/genre-african.png';
import genreAfrikaans from '../assets/genres/genre-afrikaans.png';
import genreAlphaWomen from '../assets/genres/genre-alphawomen.png';
import genreAlternative from '../assets/genres/genre-alternative.png';
import genreAmapiano from '../assets/genres/genre-amapiano.png';
import genreAmericana from '../assets/genres/genre-americana.png';

import moodAfterHours from '../assets/genres/mood-afterhours.png';
import moodAloneTime from '../assets/genres/mood-alonetime.png';
import moodChill from '../assets/genres/mood-chill.png';
import moodCommuting from '../assets/genres/mood-commuting.png';
import moodCooking from '../assets/genres/mood-cooking.png';
import moodEvening from '../assets/genres/mood-evening.png';
import moodFeelGood from '../assets/genres/mood-feelgood.png';

// In-memory cache for instant snappy back-navigation without reload/flicker
const searchResultsCache = new Map<string, { categorized: YTMusicSearchCategorized; songs: Track[] }>();

interface DesktopSearchViewProps {
  onPlayTrack: (track: Track) => void;
  onPlayPlaylist?: (tracks: Track[], startIndex?: number) => void;
  onStartDownload?: (track: Track) => void;
  onSelectAlbum?: (album: any, originQuery?: string) => void;
  onSelectArtist?: (artistName: string, artistBrowseId?: string, thumbnailUrl?: string, originQuery?: string) => void;
  initialQuery?: string;
  onQueryChange?: (query: string) => void;
  onOpenAddToPlaylistModal?: (trackIds: string[], tracks?: Track[]) => void;
  onPlayNext?: (track: Track) => void;
  onAddTracksToQueue?: (tracks: Track[]) => void;
}

export const DesktopSearchView: React.FC<DesktopSearchViewProps> = ({
  onPlayTrack,
  onPlayPlaylist,
  onStartDownload,
  onSelectAlbum,
  onSelectArtist,
  initialQuery = '',
  onQueryChange,
  onOpenAddToPlaylistModal,
  onPlayNext,
  onAddTracksToQueue,
}) => {
  const [query, setQuery] = useState(initialQuery);
  const [activeMenuTrackId, setActiveMenuTrackId] = useState<string | null>(null);

  const [likedTrackIds, setLikedTrackIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem('aura_liked_track_ids');
      if (saved) return new Set(JSON.parse(saved));
    } catch {}
    return new Set();
  });

  const toggleLikeTrack = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setLikedTrackIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem('aura_liked_track_ids', JSON.stringify([...next]));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (!activeMenuTrackId) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-track-menu]')) return;
      setActiveMenuTrackId(null);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [activeMenuTrackId]);

  const renderTrackActions = (track: Track) => {
    const isLiked = likedTrackIds.has(track.id);
    const isMenuOpen = activeMenuTrackId === track.id;

    return (
      <div className="relative flex items-center gap-3 text-[#8E8E93] flex-shrink-0">
        <span className="text-xs font-sans font-medium text-[#8E8E93] tabular-nums tracking-tight">
          {Math.floor((track.duration || 180) / 60)}:
          {((track.duration || 180) % 60).toString().padStart(2, '0')}
        </span>

        {onStartDownload && (
          track.isOffline || track.downloadStatus === 'completed' ? (
            <span
              title="Tersimpan Offline"
              className="p-1 text-zinc-300 flex items-center justify-center cursor-default"
            >
              <CheckCircle2 size={14} />
            </span>
          ) : track.downloadStatus === 'downloading' ? (
            <div className="flex items-center justify-center">
              <CircularDownloadProgress progress={track.downloadProgress || 0} size={18} strokeWidth={2} showText={false} />
            </div>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onStartDownload(track);
              }}
              className="p-1 hover:text-white transition-colors cursor-pointer rounded-[4px]"
              title="Unduh Trek"
            >
              <Download size={14} />
            </button>
          )
        )}

        <button
          onClick={(e) => toggleLikeTrack(track.id, e)}
          className={`p-1 hover:text-white transition-colors cursor-pointer rounded-[4px] ${
            isLiked ? 'text-amber-400' : 'text-[#8E8E93]'
          }`}
          title={isLiked ? 'Batal Suka' : 'Suka'}
        >
          <Star size={14} className={isLiked ? 'fill-current' : ''} />
        </button>

        <div className="relative" data-track-menu="true">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setActiveMenuTrackId((prev) => (prev === track.id ? null : track.id));
            }}
            className={`p-1 hover:text-white transition-colors cursor-pointer rounded-[4px] ${
              isMenuOpen ? 'text-white bg-white/10' : 'text-[#8E8E93]'
            }`}
            title="Opsi Lainnya"
          >
            <MoreHorizontal size={15} />
          </button>

          {/* Floating Context Dropdown Menu */}
          {isMenuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 bottom-full mb-1.5 w-48 py-1 bg-[#1C1C1E] rounded-[8px] shadow-[0_12px_32px_rgba(0,0,0,0.85)] z-50 select-none animate-in fade-in zoom-in-95 duration-100"
            >
              {onPlayNext && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveMenuTrackId(null);
                    onPlayNext(track);
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer rounded-[6px]"
                >
                  <CornerDownRight size={14} className="text-[#8E8E93]" />
                  <span>Putar Berikutnya</span>
                </button>
              )}

              {onAddTracksToQueue && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveMenuTrackId(null);
                    onAddTracksToQueue([track]);
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer rounded-[6px]"
                >
                  <ListMusic size={14} className="text-[#8E8E93]" />
                  <span>Tambahkan ke Antrean</span>
                </button>
              )}

              {onOpenAddToPlaylistModal && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveMenuTrackId(null);
                    onOpenAddToPlaylistModal([track.id], [track]);
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer rounded-[6px]"
                >
                  <Plus size={14} className="text-[#8E8E93]" />
                  <span>Tambah ke Playlist</span>
                </button>
              )}

              {onStartDownload && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveMenuTrackId(null);
                    onStartDownload(track);
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer rounded-[6px]"
                >
                  <Download size={14} className="text-[#8E8E93]" />
                  <span>Unduh Lagu</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (initialQuery !== undefined && initialQuery !== query) {
      setQuery(initialQuery);
    }
  }, [initialQuery]);

  const handleQueryChange = (newVal: string) => {
    setQuery(newVal);
    onQueryChange?.(newVal);
  };
  const [categorizedResults, setCategorizedResults] = useState<YTMusicSearchCategorized | null>(null);
  const [songResults, setSongResults] = useState<Track[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [filterMode, setFilterMode] = useState<'all' | 'songs' | 'artists' | 'albums'>('all');

  const searchTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 1:1 Genre categories extracted directly from Figma (Node 5246:22494)
  const yourGenres = [
    { name: 'Chill', image: genreChill },
    { name: 'Pop', image: genrePop },
    { name: 'Rock', image: genreRock },
    { name: 'Electronic', image: genreElectronic },
    { name: 'Anime', image: genreAnime },
    { name: 'Summertime Sounds', image: genreSummertime },
    { name: 'Motivational', image: genreMotivational },
  ];

  const browseGenres = [
    { name: 'Acoustic', image: genreAcoustic },
    { name: 'African', image: genreAfrican },
    { name: 'Afrikaans', image: genreAfrikaans },
    { name: 'Alpha Women', image: genreAlphaWomen },
    { name: 'Alternative', image: genreAlternative },
    { name: 'Amapiano', image: genreAmapiano },
    { name: 'Americana', image: genreAmericana },
  ];

  const moodsAndActivities = [
    { name: 'After Hours', image: moodAfterHours },
    { name: 'Alone Time', image: moodAloneTime },
    { name: 'Chill', image: moodChill },
    { name: 'Commuting', image: moodCommuting },
    { name: 'Eating & Cooking', image: moodCooking },
    { name: 'Evening', image: moodEvening },
    { name: 'Feel Good', image: moodFeelGood },
  ];

  // Perform live search when query changes
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setCategorizedResults(null);
      setSongResults([]);
      setIsLoading(false);
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = searchResultsCache.get(cacheKey);
    if (cached) {
      setCategorizedResults(cached.categorized);
      setSongResults(cached.songs);
      setIsLoading(false);
    } else {
      setIsLoading(true);
    }

    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);

    searchTimerRef.current = setTimeout(async () => {
      try {
        let catRes = cached?.categorized || null;
        let songRes = cached?.songs || [];

        if (window.electronAPI?.searchYouTubeMusicCategorized) {
          const cat = await window.electronAPI.searchYouTubeMusicCategorized(trimmed);
          if (cat) {
            catRes = cat;
            setCategorizedResults(cat);
          }
        }
        if (window.electronAPI?.searchYouTubeMusic) {
          const songs = await window.electronAPI.searchYouTubeMusic(trimmed);
          const formattedTracks: Track[] = (songs || []).map((s: any) => ({
            id: s.id,
            title: s.title,
            artist: s.artist,
            duration: s.duration,
            url: `https://www.youtube.com/watch?v=${s.id}`,
            thumbnailUrl: s.thumbnailUrl,
            sourceType: 'youtube',
            isOffline: false,
            dateAdded: Date.now(),
          }));
          songRes = formattedTracks;
          setSongResults(formattedTracks);
        }

        if (catRes) {
          searchResultsCache.set(cacheKey, { categorized: catRes, songs: songRes });
        }
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setIsLoading(false);
      }
    }, cached ? 1000 : 300);

    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, [query]);

  return (
    <div className="flex-1 overflow-y-auto px-10 pt-6 pb-12 space-y-10 scrollbar-none select-none bg-[#000000]">
      {/* Top Search Capsule Header (Figma desktop - browse & search Node 5246:22494) */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative w-full max-w-xl">
          <div className="w-full h-11 rounded-full bg-[#1C1C1E] flex items-center px-4 gap-3 shadow-inner">
            <Search size={18} className="text-[#8E8E93] flex-shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Search..."
              className="bg-transparent text-sm font-medium text-white placeholder-[#52525B] focus:outline-none w-full"
              autoFocus
            />
            {isLoading && <Loader2 size={16} className="animate-spin text-[#8E8E93]" />}
            {query && (
              <button
                onClick={() => handleQueryChange('')}
                className="p-1 rounded-full text-[#8E8E93] hover:text-white transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills when results are active (Figma node All Results) */}
        {query.trim() && (
          <div className="flex items-center gap-2">
            <div className="flex items-center bg-[#18181B] rounded-full p-1 text-xs">
              {(['all', 'songs', 'artists', 'albums'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setFilterMode(mode)}
                  className={`px-3 py-1.5 rounded-full capitalize font-semibold transition-all cursor-pointer ${
                    filterMode === mode ? 'bg-white/20 text-white' : 'text-[#8E8E93] hover:text-white'
                  }`}
                >
                  {mode === 'all' ? 'All Results' : mode}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Case 1: Active Search Results (Figma desktop - search results Node 5246:24016) */}
      {query.trim() ? (
        <div className="space-y-10">
          {/* Top Result Hero Card */}
          {(categorizedResults?.topResult || songResults.length > 0) && (
            <div className="p-6 rounded-[22px] bg-[#141416] space-y-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <div
                  onClick={() => {
                    const topType = (categorizedResults?.topResult?.type || '').toLowerCase();
                    const topThumb = categorizedResults?.topResult?.thumbnailUrl || songResults[0]?.thumbnailUrl;
                    const isAlbum = topType.includes('album') || topType.includes('singel') || topType.includes('ep');
                    if (isAlbum) {
                      onSelectAlbum?.({
                        id: categorizedResults?.topResult?.browseId,
                        browseId: categorizedResults?.topResult?.browseId,
                        title: categorizedResults?.topResult?.title || query,
                        artist: categorizedResults?.topResult?.artist || '',
                        coverUrl: topThumb,
                      }, query);
                    } else {
                      onSelectArtist?.(
                        categorizedResults?.topResult?.title || songResults[0]?.artist || query,
                        categorizedResults?.topResult?.browseId,
                        topThumb,
                        query
                      );
                    }
                  }}
                  className="flex items-center gap-3 cursor-pointer group/hero transition-opacity hover:opacity-90"
                  title="Buka profil artis / album"
                >
                  <div className="w-12 h-12 rounded-full overflow-hidden bg-white/10 flex items-center justify-center font-bold text-lg group-hover/hero:scale-105 transition-transform">
                    {categorizedResults?.topResult?.thumbnailUrl || songResults[0]?.thumbnailUrl ? (
                      <img
                        src={categorizedResults?.topResult?.thumbnailUrl || songResults[0]?.thumbnailUrl}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User size={22} />
                    )}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white tracking-tight group-hover/hero:underline">
                      {categorizedResults?.topResult?.title || songResults[0]?.artist || query}
                    </h2>
                    <p className="text-xs text-[#8E8E93] font-medium capitalize">
                      {categorizedResults?.topResult?.type || 'Artist'}
                    </p>
                  </div>
                </div>

                <div className="relative flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (songResults.length > 0) onPlayTrack(songResults[0]);
                    }}
                    className="px-5 py-2 rounded-full bg-white text-black font-semibold text-xs flex items-center gap-2 shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer"
                  >
                    <Play size={14} className="fill-current" />
                    <span>Play</span>
                  </button>
                  {songResults.length > 0 && (
                    <>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuTrackId(activeMenuTrackId === 'top_hero' ? null : 'top_hero');
                        }}
                        className={`p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer ${
                          activeMenuTrackId === 'top_hero' ? 'bg-white/10 text-white' : 'text-[#8E8E93] hover:text-white'
                        }`}
                        title="Opsi Lainnya"
                      >
                        <MoreHorizontal size={18} />
                      </button>

                      {activeMenuTrackId === 'top_hero' && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 top-full mt-2 w-48 py-1 bg-[#1C1C1E] rounded-[8px] shadow-[0_12px_32px_rgba(0,0,0,0.85)] z-50 select-none animate-in fade-in zoom-in-95 duration-100"
                        >
                          {onPlayNext && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuTrackId(null);
                                onPlayNext(songResults[0]);
                              }}
                              className="w-full px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer rounded-[6px]"
                            >
                              <CornerDownRight size={14} className="text-[#8E8E93]" />
                              <span>Putar Berikutnya</span>
                            </button>
                          )}
                          {onAddTracksToQueue && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuTrackId(null);
                                onAddTracksToQueue([songResults[0]]);
                              }}
                              className="w-full px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer rounded-[6px]"
                            >
                              <ListMusic size={14} className="text-[#8E8E93]" />
                              <span>Tambahkan ke Antrean</span>
                            </button>
                          )}
                          {onOpenAddToPlaylistModal && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuTrackId(null);
                                onOpenAddToPlaylistModal([songResults[0].id], [songResults[0]]);
                              }}
                              className="w-full px-3 py-2 text-left text-xs font-medium text-white hover:bg-white/10 transition-colors flex items-center gap-2.5 cursor-pointer rounded-[6px]"
                            >
                              <Plus size={14} className="text-[#8E8E93]" />
                              <span>Tambah ke Playlist</span>
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* 2-Column Split of Top Songs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 pt-2">
                {songResults.slice(0, 6).map((track) => (
                  <div
                    key={track.id}
                    onClick={() => onPlayTrack(track)}
                    className="flex items-center justify-between p-2 rounded-xl hover:bg-white/[0.06] transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
                      <div className="w-10 h-10 rounded-[8px] overflow-hidden bg-[#242428] flex-shrink-0">
                        {track.thumbnailUrl ? (
                          <img src={track.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Disc size={16} className="text-[#8E8E93] m-auto mt-2" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate group-hover:underline">
                          {track.title}
                        </p>
                        <p
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectArtist?.(track.artist, undefined, undefined, query);
                          }}
                          className="text-xs text-[#8E8E93] truncate hover:text-white hover:underline cursor-pointer"
                        >
                          {track.artist}
                        </p>
                      </div>
                    </div>
                    {renderTrackActions(track)}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section: Artists > */}
          {categorizedResults?.artists && categorizedResults.artists.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-1.5 cursor-pointer">
                <span>Artists</span>
                <ChevronRight size={18} className="text-[#8E8E93]" />
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6">
                {categorizedResults.artists.slice(0, 6).map((art) => (
                  <div
                    key={art.id}
                    onClick={() => {
                      if (onSelectArtist) {
                        onSelectArtist(art.name, art.browseId, art.thumbnailUrl, query);
                      } else {
                        handleQueryChange(art.name);
                      }
                    }}
                    className="flex flex-col items-center text-center space-y-2 group cursor-pointer"
                  >
                    <div className="w-32 h-32 rounded-full overflow-hidden bg-[#18181B] shadow-xl group-hover:scale-105 transition-transform duration-300">
                      {art.thumbnailUrl ? (
                        <img src={art.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <User size={40} className="text-[#8E8E93] m-auto mt-8" />
                      )}
                    </div>
                    <p className="text-xs font-semibold text-white truncate w-full group-hover:underline">
                      {art.name}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section: Albums > */}
          {categorizedResults?.albums && categorizedResults.albums.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-1.5 cursor-pointer">
                <span>Albums</span>
                <ChevronRight size={18} className="text-[#8E8E93]" />
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-5">
                {categorizedResults.albums.slice(0, 6).map((alb) => (
                  <div
                    key={alb.id}
                    onClick={() => {
                      if (onSelectAlbum) {
                        onSelectAlbum({
                          id: alb.id,
                          browseId: alb.browseId,
                          title: alb.title,
                          artist: alb.artist,
                          coverUrl: alb.thumbnailUrl,
                          year: alb.year,
                        }, query);
                      } else {
                        handleQueryChange(alb.title);
                      }
                    }}
                    className="space-y-2 group cursor-pointer"
                  >
                    <div className="aspect-square w-full rounded-[16px] overflow-hidden bg-[#18181B] shadow-lg group-hover:scale-105 transition-transform duration-300">
                      {alb.thumbnailUrl ? (
                        <img src={alb.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Disc size={36} className="text-[#8E8E93] m-auto mt-12" />
                      )}
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-white truncate group-hover:underline">
                        {alb.title}
                      </h4>
                      <p className="text-[11px] text-[#8E8E93] truncate">{alb.artist}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* All Songs Results */}
          <div className="space-y-3">
            <h3 className="text-lg font-bold text-white">Songs</h3>
            <div className="space-y-1">
              {songResults.map((t) => (
                <div
                  key={t.id}
                  onClick={() => onPlayTrack(t)}
                  className="flex items-center justify-between p-2.5 rounded-xl hover:bg-white/[0.05] transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1 pr-4">
                    <div className="w-10 h-10 rounded-[8px] overflow-hidden bg-[#242428] flex-shrink-0">
                      {t.thumbnailUrl ? (
                        <img src={t.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Disc size={16} className="text-[#8E8E93] m-auto mt-2" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate group-hover:underline">
                        {t.title}
                      </p>
                      <p
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectArtist?.(t.artist, undefined, undefined, query);
                        }}
                        className="text-xs text-[#8E8E93] truncate hover:text-white hover:underline cursor-pointer"
                      >
                        {t.artist}
                      </p>
                    </div>
                  </div>
                  {renderTrackActions(t)}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Case 2: Browse Categories (Figma desktop - browse & search Node 5246:22494) */
        <div className="space-y-10">
          {/* 1. Your Genres */}
          <div className="space-y-3">
            <h3 className="text-base font-bold text-white tracking-tight">Your Genres</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-4">
              {yourGenres.map((g) => (
                <div
                  key={g.name}
                  onClick={() => handleQueryChange(g.name)}
                  className="group cursor-pointer space-y-1.5"
                >
                  <div className="relative aspect-square w-full rounded-[10px] overflow-hidden bg-[#18181B] shadow-md group-hover:scale-105 transition-transform duration-200">
                    <img
                      src={g.image}
                      alt={g.name}
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.opacity = '0';
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-xs font-medium text-white/90 truncate text-left group-hover:text-white">
                    {g.name}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Browse by Genre > */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 cursor-pointer group w-fit">
              <h3 className="text-base font-bold text-white tracking-tight group-hover:text-zinc-200">
                Browse by Genre
              </h3>
              <ChevronRight size={16} className="text-[#8E8E93] group-hover:text-white" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-4">
              {browseGenres.map((g) => (
                <div
                  key={g.name}
                  onClick={() => handleQueryChange(g.name)}
                  className="group cursor-pointer space-y-1.5"
                >
                  <div className="relative aspect-square w-full rounded-[10px] overflow-hidden bg-[#18181B] shadow-md group-hover:scale-105 transition-transform duration-200">
                    <img
                      src={g.image}
                      alt={g.name}
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.opacity = '0';
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-xs font-medium text-white/90 truncate text-left group-hover:text-white">
                    {g.name}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Moods and Activities > */}
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 cursor-pointer group w-fit">
              <h3 className="text-base font-bold text-white tracking-tight group-hover:text-zinc-200">
                Moods and Activities
              </h3>
              <ChevronRight size={16} className="text-[#8E8E93] group-hover:text-white" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-4">
              {moodsAndActivities.map((m) => (
                <div
                  key={m.name}
                  onClick={() => handleQueryChange(m.name)}
                  className="group cursor-pointer space-y-1.5"
                >
                  <div className="relative aspect-square w-full rounded-[10px] overflow-hidden bg-[#18181B] shadow-md group-hover:scale-105 transition-transform duration-200">
                    <img
                      src={m.image}
                      alt={m.name}
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.opacity = '0';
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <p className="text-xs font-medium text-white/90 truncate text-left group-hover:text-white">
                    {m.name}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
