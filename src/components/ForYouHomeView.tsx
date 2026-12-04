import React, { useState, useEffect } from 'react';
import { Track, CustomPlaylist } from '../types/music';
import {
  Play,
  Pause,
  Download,
  Star,
  MoreHorizontal,
  ChevronRight,
  Disc,
  Loader2,
  CornerDownRight,
  ListMusic,
  Plus,
} from 'lucide-react';

export type ForYouSubTab = 'foryou' | 'new' | 'charts' | 'radio' | 'videos' | 'spatial';

interface ForYouHomeViewProps {
  tracks: Track[];
  currentTrack: Track | null;
  isPlaying: boolean;
  onPlayTrack: (track: Track) => void;
  onPlayPlaylist?: (tracks: Track[], startIndex?: number) => void;
  onStartDownload?: (track: Track) => void;
  onNavigateToSongs?: () => void;
  onNavigateToStage?: () => void;
  onOpenEqualizer?: () => void;
  activeSubTab: ForYouSubTab;
  onSelectSubTab: (tab: ForYouSubTab) => void;
  customPlaylists?: CustomPlaylist[];
  onSelectAlbum?: (album: any) => void;
  onSelectArtist?: (artistName: string, artistBrowseId?: string) => void;
  onOpenAddToPlaylistModal?: (trackIds: string[], tracks?: Track[]) => void;
  onPlayNext?: (track: Track) => void;
  onAddTracksToQueue?: (tracks: Track[]) => void;
}

export const ForYouHomeView: React.FC<ForYouHomeViewProps> = ({
  tracks,
  currentTrack,
  isPlaying,
  onPlayTrack,
  onPlayPlaylist,
  onStartDownload,
  onNavigateToSongs,
  customPlaylists = [],
  onSelectAlbum,
  onSelectArtist,
  onOpenAddToPlaylistModal,
  onPlayNext,
  onAddTracksToQueue,
}) => {
  const [likedMap, setLikedMap] = useState<Record<string, boolean>>({});
  const [activeMenuTrackId, setActiveMenuTrackId] = useState<string | null>(null);
  const [liveSongs, setLiveSongs] = useState<Track[]>([]);
  const [liveAlbums, setLiveAlbums] = useState<{ id: string; name: string; artist: string; cover: string }[]>([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(false);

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

  const toggleLike = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setLikedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderTrackActions = (track: Track) => {
    const isLiked = likedMap[track.id];
    const isMenuOpen = activeMenuTrackId === track.id;

    return (
      <div className="relative flex items-center gap-2 text-[#8E8E93]">
        <span className="text-xs font-sans font-medium text-[#8E8E93] tabular-nums tracking-tight">
          {Math.floor((track.duration || 180) / 60)}:
          {((track.duration || 180) % 60).toString().padStart(2, '0')}
        </span>

        {onStartDownload && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onStartDownload(track);
            }}
            className="p-1 hover:text-white transition-colors cursor-pointer"
            title="Unduh"
          >
            <Download size={14} />
          </button>
        )}

        <button
          onClick={(e) => toggleLike(track.id, e)}
          className={`p-1 hover:text-white transition-colors cursor-pointer ${
            isLiked ? 'text-red-500' : ''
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
              isMenuOpen ? 'text-white bg-white/10' : ''
            }`}
            title="Opsi Lainnya"
          >
            <MoreHorizontal size={15} />
          </button>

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

  const isBannedOrJunkSong = (title: string, artist: string): boolean => {
    const t = (title || '').toLowerCase();
    const a = (artist || '').toLowerCase();
    const bannedPattern =
      /\b(reaction|reacting|review|interview|vlog|sped up|nightcore|slowed|reverb|karaoke|parody|meme|tiktok remix|audition|podcast|dangdut|koplo|remix|dj\s|jedag|jedug|tribute|acoustic cover|cover|india|indian|bollywood|hindi|punjabi|tamil|telugu|bhojpuri|malayalam|bengali|marathi|kannada|urdu|haryana|gujarati|batak|sunda|jawa|tarling|campursari|kendang|sawer|pantura|top\s*100|top\s*50|top\s*40|top\s*30|top\s*25|top\s*20|top\s*10|best of|compilation|greatest hits|nonstop|medley|full album|1 hour|10 hour|mashup|tribute band|soundtrack version|songs collection|top songs|top hits|top tracks|hits collection|collection)\b/i;
    if (bannedPattern.test(t) || bannedPattern.test(a)) return true;
    if (t.includes('top 100') || t.includes('top 50') || t.includes('top 25') || t.includes('top 20') || t.includes('top 10')) return true;
    if (t.includes('collection') || t.includes('songs collection') || t.includes('top songs') || t.includes('top hits') || t.includes('top tracks')) return true;
    return false;
  };

  // Fetch real live music & albums from backend
  useEffect(() => {
    let isCancelled = false;

    const fetchRealData = async () => {
      try {
        setIsLoadingFeed(true);
        if (window.electronAPI?.getForYouFeed) {
          const feed = await window.electronAPI.getForYouFeed();
          if (isCancelled || !feed) return;

          if (feed.newReleases && feed.newReleases.length > 0) {
            const parsedSongs: Track[] = feed.newReleases
              .filter((t: any) => t && t.id && !isBannedOrJunkSong(t.title, t.artist))
              .map((t: any) => ({
                id: t.id,
                title: t.title,
                artist: t.artist,
                duration: t.duration || 180,
                url: `https://www.youtube.com/watch?v=${t.id}`,
                thumbnailUrl: t.thumbnailUrl,
                sourceType: 'youtube' as const,
                isOffline: false,
                dateAdded: Date.now(),
              }));
            setLiveSongs(parsedSongs);
          }

          if (feed.latestAlbums && feed.latestAlbums.length > 0) {
            const validAlbums = feed.latestAlbums.filter(
              (a: any) => a && a.name && !isBannedOrJunkSong(a.name, a.artist)
            );
            setLiveAlbums(validAlbums);
          }
        }
      } catch (err) {
        console.warn('Could not load live for you feed:', err);
      } finally {
        if (!isCancelled) setIsLoadingFeed(false);
      }
    };

    fetchRealData();
    return () => {
      isCancelled = true;
    };
  }, []);

  // Verified authentic global tracks with real YouTube playback IDs
  const fallbackCuratedTracks: Track[] = [
    {
      id: 'dxytyRy-O1k',
      title: 'BURN IT DOWN',
      artist: 'LINKIN PARK',
      duration: 231,
      thumbnailUrl: 'https://i.ytimg.com/vi/dxytyRy-O1k/hqdefault.jpg',
      sourceType: 'youtube',
      url: 'https://www.youtube.com/watch?v=dxytyRy-O1k',
      dateAdded: Date.now(),
    },
    {
      id: 'eVli-tstM5E',
      title: 'Espresso',
      artist: 'Sabrina Carpenter',
      duration: 175,
      thumbnailUrl: 'https://i.ytimg.com/vi/eVli-tstM5E/hqdefault.jpg',
      sourceType: 'youtube',
      url: 'https://www.youtube.com/watch?v=eVli-tstM5E',
      dateAdded: Date.now(),
    },
    {
      id: 'V9PVRfjEBTI',
      title: 'Birds of a Feather',
      artist: 'Billie Eilish',
      duration: 198,
      thumbnailUrl: 'https://i.ytimg.com/vi/V9PVRfjEBTI/hqdefault.jpg',
      sourceType: 'youtube',
      url: 'https://www.youtube.com/watch?v=V9PVRfjEBTI',
      dateAdded: Date.now(),
    },
    {
      id: '4NRXx6U8ABQ',
      title: 'Blinding Lights',
      artist: 'The Weeknd',
      duration: 200,
      thumbnailUrl: 'https://i.ytimg.com/vi/4NRXx6U8ABQ/hqdefault.jpg',
      sourceType: 'youtube',
      url: 'https://www.youtube.com/watch?v=4NRXx6U8ABQ',
      dateAdded: Date.now(),
    },
    {
      id: 'kPa7bsKwL-8',
      title: 'Die With A Smile',
      artist: 'Lady Gaga & Bruno Mars',
      duration: 251,
      thumbnailUrl: 'https://i.ytimg.com/vi/kPa7bsKwL-8/hqdefault.jpg',
      sourceType: 'youtube',
      url: 'https://www.youtube.com/watch?v=kPa7bsKwL-8',
      dateAdded: Date.now(),
    },
    {
      id: 'TUVcZfQe-Kw',
      title: 'Levitating',
      artist: 'Dua Lipa',
      duration: 203,
      thumbnailUrl: 'https://i.ytimg.com/vi/TUVcZfQe-Kw/hqdefault.jpg',
      sourceType: 'youtube',
      url: 'https://www.youtube.com/watch?v=TUVcZfQe-Kw',
      dateAdded: Date.now(),
    },
    {
      id: 'q3zqJs7JUCQ',
      title: 'Fortnight',
      artist: 'Taylor Swift',
      duration: 228,
      thumbnailUrl: 'https://i.ytimg.com/vi/q3zqJs7JUCQ/hqdefault.jpg',
      sourceType: 'youtube',
      url: 'https://www.youtube.com/watch?v=q3zqJs7JUCQ',
      dateAdded: Date.now(),
    },
    {
      id: '1bF_qP5_b6Q',
      title: 'Good Luck, Babe!',
      artist: 'Chappell Roan',
      duration: 218,
      thumbnailUrl: 'https://i.ytimg.com/vi/1bF_qP5_b6Q/hqdefault.jpg',
      sourceType: 'youtube',
      url: 'https://www.youtube.com/watch?v=1bF_qP5_b6Q',
      dateAdded: Date.now(),
    },
  ];

  // Curated hero banners matching Figma Frame 150
  const heroBanners = [
    {
      id: 'hero-1',
      tag: 'PRE-ADD NOW',
      title: 'Cloud 9',
      subtitle: 'Megan Moroney',
      image: './assets/hero-cloud9.png',
      sampleTrack: fallbackCuratedTracks[0],
    },
    {
      id: 'hero-2',
      tag: 'UPDATED PLAYLIST',
      title: 'Pop Deluxe',
      subtitle: 'Simple Music Pop',
      image: './assets/hero-popdeluxe.png',
      sampleTrack: fallbackCuratedTracks[1],
    },
  ];

  // Active display tracks (Real YouTube Music songs take priority, strictly filtered)
  const cleanUserTracks = (tracks || []).filter(
    (t) => t && t.title && t.url && !isBannedOrJunkSong(t.title, t.artist)
  );

  const displayTracks =
    liveSongs.length >= 8
      ? liveSongs.slice(0, 8)
      : cleanUserTracks.length >= 8
      ? cleanUserTracks.slice(0, 8)
      : [...liveSongs, ...cleanUserTracks, ...fallbackCuratedTracks].slice(0, 8);

  const leftColumnTracks = displayTracks.slice(0, 4);
  const rightColumnTracks = displayTracks.slice(4, 8);

  // Fallback curated albums
  const fallbackAlbums = [
    {
      id: 'alb-livingthings',
      name: 'LIVING THINGS',
      artist: 'LINKIN PARK',
      cover: 'https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=500&q=80',
    },
    {
      id: 'alb-meteora',
      name: 'Meteora',
      artist: 'LINKIN PARK',
      cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&q=80',
    },
    {
      id: 'alb-starboy',
      name: 'Starboy',
      artist: 'The Weeknd',
      cover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&q=80',
    },
    {
      id: 'alb-shortnsweet',
      name: "Short n' Sweet",
      artist: 'Sabrina Carpenter',
      cover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&q=80',
    },
    {
      id: 'alb-hitmehard',
      name: 'HIT ME HARD AND SOFT',
      artist: 'Billie Eilish',
      cover: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=500&q=80',
    },
    {
      id: 'alb-afterhours',
      name: 'After Hours',
      artist: 'The Weeknd',
      cover: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=500&q=80',
    },
    {
      id: 'alb-minutes',
      name: 'Minutes to Midnight',
      artist: 'LINKIN PARK',
      cover: 'https://images.unsplash.com/photo-1487180144351-b8472da7d491?w=500&q=80',
    },
    {
      id: 'alb-radical',
      name: 'Radical Optimism',
      artist: 'Dua Lipa',
      cover: 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=500&q=80',
    },
  ];

  // Active display albums (Live real YouTube Music albums take priority!)
  const displayAlbums =
    liveAlbums.length > 0
      ? liveAlbums.slice(0, 8)
      : customPlaylists.length > 0
      ? [
          ...customPlaylists.map((p) => ({
            id: p.id,
            name: p.name,
            artist: 'Playlist Pribadi',
            cover: p.tracks?.[0]?.thumbnailUrl || '',
          })),
          ...fallbackAlbums,
        ].slice(0, 8)
      : fallbackAlbums;

  return (
    <div className="flex-1 overflow-y-auto px-8 md:px-12 pt-6 pb-12 space-y-10 scrollbar-none select-none">
      {/* 1. Hero Featured Banners (1:1 with Figma desktop - for you Frame 150) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {heroBanners.map((hero) => (
          <div key={hero.id} className="group relative">
            <div className="mb-2">
              <span className="text-[11px] font-semibold text-white/50 tracking-wider uppercase block">
                {hero.tag}
              </span>
              <h2 className="text-xl font-bold text-white tracking-tight leading-tight">
                {hero.title}
              </h2>
              <p className="text-sm font-medium text-white/70">
                {hero.subtitle}
              </p>
            </div>

            {/* Banner Card with Photographic / 3D Artwork */}
            <div
              onClick={() => onPlayTrack(hero.sampleTrack as Track)}
              className="relative h-[270px] lg:h-[310px] rounded-[20px] overflow-hidden shadow-2xl cursor-pointer group transition-transform duration-300 hover:scale-[1.01] bg-[#18181B]"
            >
              <img
                src={hero.image}
                alt={hero.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />

              <div className="absolute inset-0 bg-black/15 group-hover:bg-black/30 transition-colors" />

              {/* Centered Hover Play Button */}
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center shadow-2xl transform scale-90 group-hover:scale-100 active:scale-95 transition-transform">
                  <Play size={28} className="fill-current ml-1" />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 2. New Releases For You (1:1 with Figma desktop - for you Frame 78) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div
            onClick={onNavigateToSongs}
            className="flex items-center gap-1.5 cursor-pointer group w-fit"
          >
            <h3 className="text-lg font-bold text-white tracking-tight group-hover:text-zinc-200 transition-colors">
              New Releases For You
            </h3>
            <ChevronRight size={18} className="text-[#8E8E93] group-hover:text-white transition-colors mt-0.5" />
          </div>

          {isLoadingFeed && (
            <div className="flex items-center gap-1.5 text-xs text-[#8E8E93]">
              <Loader2 size={13} className="animate-spin" />
              <span>Memuat rilisan langsung...</span>
            </div>
          )}
        </div>

        {/* 2-Column Split Track Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-1">
          {/* Left Column */}
          <div className="space-y-1">
            {leftColumnTracks.map((track) => {
              const isThisPlaying = currentTrack?.id === track.id && isPlaying;
              const isLiked = likedMap[track.id];

              return (
                <div
                  key={track.id}
                  onClick={() => onPlayTrack(track)}
                  className={`flex items-center justify-between p-2 rounded-[12px] transition-all cursor-pointer group ${
                    currentTrack?.id === track.id
                      ? 'bg-white/[0.08]'
                      : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1 pr-3">
                    <div className="relative w-10 h-10 rounded-[8px] overflow-hidden bg-[#242428] flex-shrink-0">
                      {track.thumbnailUrl ? (
                        <img src={track.thumbnailUrl} alt={track.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#52525B]">
                          <Disc size={16} />
                        </div>
                      )}
                      <div
                        className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${
                          isThisPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {isThisPlaying ? (
                          <Pause size={14} className="text-white fill-current" />
                        ) : (
                          <Play size={14} className="text-white fill-current ml-0.5" />
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white tracking-tight truncate group-hover:underline">
                        {track.title}
                      </p>
                      <p
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectArtist?.(track.artist);
                        }}
                        className="text-[11px] text-[#8E8E93] hover:text-white hover:underline truncate mt-0.5 cursor-pointer transition-colors"
                      >
                        {track.artist}
                      </p>
                    </div>
                  </div>

                  {renderTrackActions(track)}
                </div>
              );
            })}
          </div>

          {/* Right Column */}
          <div className="space-y-1">
            {rightColumnTracks.map((track) => {
              const isThisPlaying = currentTrack?.id === track.id && isPlaying;
              const isLiked = likedMap[track.id];

              return (
                <div
                  key={track.id}
                  onClick={() => onPlayTrack(track)}
                  className={`flex items-center justify-between p-2 rounded-[12px] transition-all cursor-pointer group ${
                    currentTrack?.id === track.id
                      ? 'bg-white/[0.08]'
                      : 'hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1 pr-3">
                    <div className="relative w-10 h-10 rounded-[8px] overflow-hidden bg-[#242428] flex-shrink-0">
                      {track.thumbnailUrl ? (
                        <img src={track.thumbnailUrl} alt={track.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#52525B]">
                          <Disc size={16} />
                        </div>
                      )}
                      <div
                        className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${
                          isThisPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                        }`}
                      >
                        {isThisPlaying ? (
                          <Pause size={14} className="text-white fill-current" />
                        ) : (
                          <Play size={14} className="text-white fill-current ml-0.5" />
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-white tracking-tight truncate group-hover:underline">
                        {track.title}
                      </p>
                      <p
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectArtist?.(track.artist);
                        }}
                        className="text-[11px] text-[#8E8E93] hover:text-white hover:underline truncate mt-0.5 cursor-pointer transition-colors"
                      >
                        {track.artist}
                      </p>
                    </div>
                  </div>

                  {renderTrackActions(track)}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Latest Albums For You (1:1 with Figma desktop - for you Frame 76) */}
      <div className="space-y-4">
        <div
          onClick={onNavigateToSongs}
          className="flex items-center gap-1.5 cursor-pointer group w-fit"
        >
          <h3 className="text-lg font-bold text-white tracking-tight group-hover:text-zinc-200 transition-colors">
            Latest Albums For You
          </h3>
          <ChevronRight size={18} className="text-[#8E8E93] group-hover:text-white transition-colors mt-0.5" />
        </div>

        {/* Horizontal Grid of Albums */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-4">
          {displayAlbums.map((item, i) => (
            <div
              key={item.id || i}
              onClick={() => {
                if (onSelectAlbum) {
                  onSelectAlbum({
                    id: item.id,
                    title: item.name,
                    artist: item.artist,
                    coverUrl: item.cover,
                  });
                } else if (onPlayPlaylist && displayTracks.length > 0) {
                  onPlayPlaylist(displayTracks, i % displayTracks.length);
                } else if (onNavigateToSongs) {
                  onNavigateToSongs();
                }
              }}
              className="group cursor-pointer space-y-2"
            >
              <div className="relative aspect-square w-full rounded-[14px] overflow-hidden bg-[#18181B] shadow-md transition-transform duration-300 group-hover:scale-105">
                {item.cover ? (
                  <img src={item.cover} alt="" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#242428] to-[#121214] text-[#8E8E93]">
                    <Disc size={32} />
                  </div>
                )}
                <div className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <div className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center shadow-xl transform scale-90 group-hover:scale-100 transition-transform">
                    <Play size={18} className="fill-current ml-0.5" />
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-white truncate group-hover:underline">
                  {item.name}
                </h4>
                <p className="text-[11px] text-[#8E8E93] truncate">
                  {item.artist}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
