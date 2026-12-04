import React, { useRef, useEffect, useState } from 'react';
import { Track } from '../../types/music';
import { UserProfile, HomeFeedData } from '../../services/apiClient';
import { MobileYoutubeService } from '../../services/mobileYoutubeService';
import { MobilePersonalizationService } from '../../services/mobilePersonalizationService';
import { upgradeThumbnailUrl } from '../../utils/imageUtils';
import {
  SFPlayFill,
  SFChevronRight,
  SFStar,
  SFEllipsis,
  SFArrowDownCircle,
  SFPersonCropCircle,
} from '../common/AppleIcons';
import { animateViewEntrance } from '../../utils/animations';

interface MobileHomeViewProps {
  tracks: Track[];
  onPlayTrack: (track: Track) => void;
  onPlayPlaylist: (tracks: Track[], startIndex?: number) => void;
  onOpenProfile?: () => void;
  onOpenAuth?: (mode?: 'login' | 'register') => void;
  onSelectAlbum?: (
    albumId: string,
    albumTitle?: string,
    artistId?: string,
    coverUrl?: string,
    artistName?: string,
    year?: string
  ) => void;
  onSelectArtist?: (artistId?: string, artistName?: string) => void;
  user?: UserProfile | null;
}

export const MobileHomeView: React.FC<MobileHomeViewProps> = ({
  tracks,
  onPlayTrack,
  onPlayPlaylist,
  onOpenProfile,
  onOpenAuth,
  onSelectAlbum,
  onSelectArtist,
  user,
}) => {
  const viewRef = useRef<HTMLDivElement>(null);
  const [homeFeed, setHomeFeed] = useState<HomeFeedData | null>(null);
  const [personalizedReleases, setPersonalizedReleases] = useState<Track[]>([]);

  useEffect(() => {
    if (viewRef.current) {
      animateViewEntrance(viewRef.current);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    // Load personalized recommendations without jitter
    MobilePersonalizationService.getPersonalizedRecommendations().then((recs) => {
      if (isMounted && recs && recs.length > 0) {
        setPersonalizedReleases(recs);
      }
    });

    // 1. Instant 0ms cache load
    try {
      const cached = localStorage.getItem('aura_mobile_cached_home_feed_v1');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && (parsed.newReleases?.length > 0 || parsed.latestAlbums?.length > 0)) {
          setHomeFeed(parsed);
        }
      }
    } catch {}

    // 2. Fetch fresh dynamic live feed via MobileYoutubeService
    MobileYoutubeService.getHomeFeed()
      .then((data) => {
        if (isMounted && data && (data.newReleases?.length > 0 || data.latestAlbums?.length > 0)) {
          setHomeFeed(data);
          try {
            localStorage.setItem('aura_mobile_cached_home_feed_v1', JSON.stringify(data));
          } catch {}
        }
      })
      .catch((err) => {
        console.warn('Failed to load dynamic home feed:', err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const triggerHaptic = (ms: number = 8) => {
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(ms);
      }
    } catch {}
  };

  // Curated Fallback Top Hit Songs (100% Full Top Lagu Asli with real YouTube IDs)
  const fallbackTopSongs: {
    id: string;
    tag: string;
    title: string;
    artist: string;
    album: string;
    thumbnailUrl: string;
    rawTrack?: Track;
  }[] = [
    {
      id: 'eVli-tstM5E',
      tag: 'Top Hit',
      title: 'Espresso',
      artist: 'Sabrina Carpenter',
      album: 'Short n’ Sweet',
      thumbnailUrl: 'https://lh3.googleusercontent.com/FMh1mOI0ufvUCAkbUM6aUmU5WK7O5PnndyyXKP1-DCEip20SQz5eeYn3lZ29p-ASb-19ZfBVc_NKe5Ko=w544-h544-l90-rj',
    },
    {
      id: '4NRXx6U8ABQ',
      tag: 'Global Hit',
      title: 'Blinding Lights',
      artist: 'The Weeknd',
      album: 'After Hours',
      thumbnailUrl: 'https://lh3.googleusercontent.com/U-SAmNOu4TynE818gLCfKsuHZ0U5YNEtO9mrjSI9WCCKERs98LzrCal5kajBBTQNwdcisoB2Bn-pHp4=w544-h544-l90-rj',
    },
    {
      id: 'd5gf9dXbPi0',
      tag: 'Trending Song',
      title: 'Birds of a Feather',
      artist: 'Billie Eilish',
      album: 'HIT ME HARD AND SOFT',
      thumbnailUrl: 'https://lh3.googleusercontent.com/tQC4rOL6xz6FhmFr0ggQExxyGbYSOsyveXVSnPBh2WjEyIzQ9pMHablLJ-0GlMBrLBlBrbWQGmzrV6KN=w544-h544-l90-rj',
    },
    {
      id: 'kPa7bsKwL-8',
      tag: 'Popular Hit',
      title: 'Die With A Smile',
      artist: 'Lady Gaga & Bruno Mars',
      album: 'Single • 2024',
      thumbnailUrl: 'https://lh3.googleusercontent.com/LGakWMVZWC03VdfhpQmXbEci5o6B1e6NqvElGbEY0vMP5wCJhIZHwgFQoWCkX5WQDWly9JCNRRABmGm2=w544-h544-l90-rj',
    },
    {
      id: 'ekr2nIex040',
      tag: 'Viral Hit',
      title: 'APT.',
      artist: 'ROSÉ & Bruno Mars',
      album: 'rosie • 2024',
      thumbnailUrl: 'https://yt3.googleusercontent.com/-MtYkhdYuOvj8YWHA4afh-OUYMYHNpBpkk047QgGAxLJMLE570Pj0-LQjA2PW1ltedqTusKOjzXvuS8=w544-h544-l90-rj',
    },
    {
      id: 'Tffw8ZhnZNE',
      tag: 'Hot Track',
      title: 'Taste',
      artist: 'Sabrina Carpenter',
      album: 'Short n’ Sweet',
      thumbnailUrl: 'https://lh3.googleusercontent.com/FMh1mOI0ufvUCAkbUM6aUmU5WK7O5PnndyyXKP1-DCEip20SQz5eeYn3lZ29p-ASb-19ZfBVc_NKe5Ko=w544-h544-l90-rj',
    },
    {
      id: '34Na4j8AVgA',
      tag: 'Chart Leader',
      title: 'Starboy',
      artist: 'The Weeknd',
      album: 'Starboy',
      thumbnailUrl: 'https://yt3.googleusercontent.com/dcxXIIlest09vnvKznWM9VWQXu1EL7lKxBzXGzwgmVjmMNBm1dEWT_0qn1xrEZYyKF_qRE1TLq8P_JY_mQ=w544-h544-l90-rj',
    },
    {
      id: 'Vd9s0Z4dJ-c',
      tag: 'Dance Pop',
      title: 'Training Season',
      artist: 'Dua Lipa',
      album: 'Radical Optimism',
      thumbnailUrl: 'https://yt3.googleusercontent.com/5d51ZlGjNP_Gss3Z3RKP7B98ASQ7pxvp4XI3IAQ3kniFFjgLPDPnR6_K3tYZGoMVvfJYXBtu3awwsTI=w544-h544-l90-rj',
    },
  ];

  // Natural variety of tags for Top Songs (No repetitive text)
  const SONG_TAGS = ['Top Hit', 'Trending Song', 'Global Hit', 'Viral Hit', 'Hot Track', 'Popular Hit', 'New Single', 'Chart Leader'];

  const displayedTopSongs =
    homeFeed?.newReleases && homeFeed.newReleases.length > 0
      ? homeFeed.newReleases.map((t, idx) => ({
          id: t.id,
          tag: SONG_TAGS[idx % SONG_TAGS.length],
          title: t.title,
          artist: t.artist,
          album: t.album || 'Single',
          thumbnailUrl: t.thumbnailUrl || '/assets/cover748_0643063b.png',
          rawTrack: t,
        }))
      : fallbackTopSongs;

  // Fallback for New Releases (Real tracks with valid YouTube IDs)
  const fallbackNewReleases: Track[] = [
    {
      id: 'kPa7bsKwL-8',
      title: 'Die With A Smile',
      artist: 'Lady Gaga & Bruno Mars',
      album: 'Single • 2024',
      duration: 251,
      thumbnailUrl: 'https://lh3.googleusercontent.com/LGakWMVZWC03VdfhpQmXbEci5o6B1e6NqvElGbEY0vMP5wCJhIZHwgFQoWCkX5WQDWly9JCNRRABmGm2=w544-h544-l90-rj',
      url: 'https://www.youtube.com/watch?v=kPa7bsKwL-8',
      sourceType: 'youtube',
      dateAdded: Date.now(),
    },
    {
      id: 'ekr2nIex040',
      title: 'APT.',
      artist: 'ROSÉ & Bruno Mars',
      album: 'rosie • 2024',
      duration: 170,
      thumbnailUrl: 'https://yt3.googleusercontent.com/-MtYkhdYuOvj8YWHA4afh-OUYMYHNpBpkk047QgGAxLJMLE570Pj0-LQjA2PW1ltedqTusKOjzXvuS8=w544-h544-l90-rj',
      url: 'https://www.youtube.com/watch?v=ekr2nIex040',
      sourceType: 'youtube',
      dateAdded: Date.now(),
    },
    {
      id: 'Tffw8ZhnZNE',
      title: 'Taste',
      artist: 'Sabrina Carpenter',
      album: 'Short n’ Sweet',
      duration: 157,
      thumbnailUrl: 'https://lh3.googleusercontent.com/FMh1mOI0ufvUCAkbUM6aUmU5WK7O5PnndyyXKP1-DCEip20SQz5eeYn3lZ29p-ASb-19ZfBVc_NKe5Ko=w544-h544-l90-rj',
      url: 'https://www.youtube.com/watch?v=Tffw8ZhnZNE',
      sourceType: 'youtube',
      dateAdded: Date.now(),
    },
    {
      id: 'Vd9s0Z4dJ-c',
      title: 'Training Season',
      artist: 'Dua Lipa',
      album: 'Radical Optimism',
      duration: 209,
      thumbnailUrl: 'https://yt3.googleusercontent.com/5d51ZlGjNP_Gss3Z3RKP7B98ASQ7pxvp4XI3IAQ3kniFFjgLPDPnR6_K3tYZGoMVvfJYXBtu3awwsTI=w544-h544-l90-rj',
      url: 'https://www.youtube.com/watch?v=Vd9s0Z4dJ-c',
      sourceType: 'youtube',
      dateAdded: Date.now(),
    },
  ];

  // Fallback for Latest Albums
  const fallbackLatestAlbums = [
    {
      id: 'MPREb_HImvx7YKs7L',
      title: 'HELIKOPTER TURUN KE PADANG',
      artist: 'Ade Astrid',
      year: '2025',
      thumbnailUrl: 'https://yt3.googleusercontent.com/DHHcl77m3IrMfv7dgjhDNlrEUqyqDHwJZhIEgZ1iSo4O5EqDbIGdXPaKwa34Bytf9BifVW5Cp68Jni7q4w=w544-h544-l90-rj',
    },
    {
      id: 'MPREb_RVAbNZdUasD',
      title: 'Teh Hijau',
      artist: 'Tulus',
      year: '2024',
      thumbnailUrl: 'https://yt3.googleusercontent.com/h8P1jEIZLM8lkMxNA6Nbq98b43wcqllJSNmcZTCRPAB-F6rG_0Nqw5w7fwou0PN1QGwSW5viwWD5NV0=w544-h544-l90-rj',
    },
    {
      id: 'MPREb_45zXw6JklMn',
      title: 'Short n’ Sweet',
      artist: 'Sabrina Carpenter',
      year: '2024',
      thumbnailUrl: 'https://lh3.googleusercontent.com/FMh1mOI0ufvUCAkbUM6aUmU5WK7O5PnndyyXKP1-DCEip20SQz5eeYn3lZ29p-ASb-19ZfBVc_NKe5Ko=w544-h544-l90-rj',
    },
    {
      id: 'MPREb_89aBcDefGhi',
      title: 'After Hours',
      artist: 'The Weeknd',
      year: '2024',
      thumbnailUrl: 'https://lh3.googleusercontent.com/U-SAmNOu4TynE818gLCfKsuHZ0U5YNEtO9mrjSI9WCCKERs98LzrCal5kajBBTQNwdcisoB2Bn-pHp4=w544-h544-l90-rj',
    },
  ];

  // Fallback for Music Videos
  const fallbackMusicVideos = [
    {
      id: 'mv-1',
      title: 'Past Won’t Leave My Bed',
      artistYear: 'Joji • 2025',
      cover: '/assets/cover_daft_punk.png',
      trackIdx: 2,
    },
    {
      id: 'mv-2',
      title: 'Dandelion',
      artistYear: 'Ella Langley • 2025',
      cover: '/assets/cover741_73375ae3.png',
      trackIdx: 3,
    },
    {
      id: 'mv-3',
      title: 'Let You Fade',
      artistYear: 'LINKIN PARK • 2025',
      cover: '/assets/cover748_0643063b.png',
      trackIdx: 2,
    },
  ];

  return (
    <div
      ref={viewRef}
      className="flex-1 overflow-y-auto px-5 select-none pb-40 will-change-transform bg-black scrollbar-none"
    >
      {/* iOS Large Title Header: Home + Profile Avatar (Static, scrolls with content) */}
      <div className="pt-6 sm:pt-8 mb-6 flex items-center justify-between">
        <h1 className="text-[34px] font-bold text-white tracking-tight leading-none">
          Home
        </h1>

        <button
          onClick={() => {
            triggerHaptic(8);
            if (!user && onOpenAuth) {
              onOpenAuth('login');
            } else {
              onOpenProfile?.();
            }
          }}
          className="w-10 h-10 rounded-full bg-gradient-to-br from-neutral-800 to-neutral-900 border border-white/15 flex items-center justify-center text-white font-semibold text-[15px] shadow-sm active:scale-95 transition-transform"
          aria-label="Open Profile"
        >
          {user ? (
            (user.name || user.email || 'Pengguna').charAt(0).toUpperCase()
          ) : (
            <SFPersonCropCircle size={22} fill="#FFFFFF" />
          )}
        </button>
      </div>

      {/* Section 1: Top Picks for You (100% Full Top Lagu, Clean Edge without Glass Effect) */}
      <div className="space-y-3">
        {/* Section Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-[20px] font-bold text-white tracking-tight">Top Picks for You</h2>
        </div>

        {/* Horizontal Snap Shelf of Top Hit Songs */}
        <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none snap-x">
          {displayedTopSongs.map((song, songIdx) => (
            <div
              key={song.id}
              onClick={() => {
                triggerHaptic(8);
                const allSongs: Track[] = displayedTopSongs.map((s) => s.rawTrack || {
                  id: s.id,
                  title: s.title,
                  artist: s.artist,
                  album: s.album,
                  duration: 210,
                  thumbnailUrl: s.thumbnailUrl,
                  sourceType: 'youtube' as const,
                  url: `https://www.youtube.com/watch?v=${s.id}`,
                  dateAdded: Date.now(),
                });
                if (onPlayPlaylist) {
                  onPlayPlaylist(allSongs, songIdx);
                } else {
                  onPlayTrack(allSongs[songIdx]);
                }
              }}
              className="flex-shrink-0 w-[185px] cursor-pointer group snap-start active:scale-[0.98] transition-all duration-150"
            >
              {/* Category Tag above card */}
              <p className="text-[12px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5 text-left">
                {song.tag}
              </p>

              {/* Clean Artwork Card (Natural edge, No forced glass border) */}
              <div className="w-[185px] h-[220px] rounded-[16px] overflow-hidden relative shadow-[0_6px_20px_rgba(0,0,0,0.7)] bg-neutral-900 border-0">
                <img
                  src={upgradeThumbnailUrl(song.thumbnailUrl, song.id)}
                  alt={song.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/assets/cover748_0643063b.png';
                  }}
                />

                {/* Subtle vignette gradient for readable text */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent flex flex-col justify-end p-3 pointer-events-none" />

                {/* Bottom Song Title & Artist Inside Card */}
                <div className="absolute bottom-3 left-3 right-3 z-10 text-left pointer-events-none">
                  <h3 className="text-[15px] font-bold text-white tracking-tight leading-tight truncate drop-shadow-md">
                    {song.title}
                  </h3>
                  <p className="text-[12px] text-white/70 truncate mt-0.5">
                    {song.artist}
                  </p>
                </div>

                {/* Floating Play Indicator */}
                <div className="absolute bottom-3 right-3 z-10 w-8 h-8 rounded-full bg-white text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                  <SFPlayFill size={13} fill="#000000" className="translate-x-0.5" />
                </div>
              </div>

              {/* Text Below Card */}
              <div className="mt-2 text-left">
                <h4 className="text-[14px] font-semibold text-white truncate leading-tight">
                  {song.title}
                </h4>
                <p className="text-[13px] text-neutral-400 truncate leading-tight mt-0.5">
                  {song.artist} {song.album ? `• ${song.album}` : ''}
                </p>
              </div>
            </div>
          ))}

          <div className="w-2 flex-shrink-0" />
        </div>
      </div>

      {/* Section 2: New Releases For You (Figma Frame 32 - 40px gap from Frame 150) */}
      <div className="mt-10 space-y-3">
        {/* Section Header with Chevron (Figma Frame 43) */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 cursor-pointer active:opacity-70 transition-opacity">
            <h2 className="text-[18px] font-bold text-white tracking-tight">
              {personalizedReleases.length >= 4 ? 'Disarankan Untuk Anda' : 'New Releases For You'}
            </h2>
            <SFChevronRight size={14} className="text-white/60" />
          </div>
        </div>

        {/* Minimal 1:1 Song List (Figma Song Mobile 360x42) */}
        <div className="divide-y divide-white/[0.04]">
          {(() => {
            const list = personalizedReleases.length >= 4
              ? personalizedReleases.slice(0, 5)
              : homeFeed?.newReleases && homeFeed.newReleases.length > 4
              ? homeFeed.newReleases.slice(4, 9)
              : fallbackNewReleases;
            return list.map((song, songIdx) => (
              <div
                key={song.id}
                onClick={() => {
                  triggerHaptic(8);
                  if (onPlayPlaylist) {
                    onPlayPlaylist(list, songIdx);
                  } else {
                    onPlayTrack(song);
                  }
                }}
                className="h-[48px] py-1 flex items-center justify-between cursor-pointer active:bg-white/[0.04] transition-colors rounded-md group"
              >
              <div className="flex items-center gap-3 min-w-0 pr-3">
                <img
                  src={upgradeThumbnailUrl(song.thumbnailUrl, song.id) || '/assets/cover748_0643063b.png'}
                  alt={song.title}
                  className="w-[34px] h-[34px] rounded-[6px] object-cover bg-neutral-800 flex-shrink-0 border border-white/5"
                  loading="lazy"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/assets/cover748_0643063b.png';
                  }}
                />
                <div className="min-w-0">
                  <h3 className="text-[14px] font-medium text-white truncate leading-tight group-hover:text-white">
                    {song.title}
                  </h3>
                  <p className="text-[13px] text-white/50 truncate mt-0.5 leading-tight">
                    {song.artist} {song.album ? `• ${song.album}` : ''}
                  </p>
                </div>
              </div>

              <div
                className="flex items-center gap-3.5 flex-shrink-0 text-white/60"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => triggerHaptic(6)}
                  className="hover:text-white active:scale-90 transition-transform"
                  aria-label="Download"
                >
                  <SFArrowDownCircle size={18} fill="#FFFFFF" />
                </button>
                <button
                  onClick={() => triggerHaptic(6)}
                  className="hover:text-white active:scale-90 transition-transform"
                  aria-label="Favorite"
                >
                  <SFStar size={18} className="text-white/70" />
                </button>
                <button
                  onClick={() => triggerHaptic(6)}
                  className="hover:text-white active:scale-90 transition-transform"
                  aria-label="More"
                >
                  <SFEllipsis size={18} fill="#FFFFFF" />
                </button>
              </div>
            </div>
            ));
          })()}
        </div>
      </div>

      {/* Section 3: Latest Albums For You (Figma Frame 78 - 40px gap from Frame 32) */}
      <div className="mt-10 space-y-3">
        {/* Section Header with Chevron */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 cursor-pointer active:opacity-70 transition-opacity">
            <h2 className="text-[18px] font-bold text-white tracking-tight">Latest Albums For You</h2>
            <SFChevronRight size={14} className="text-white/60" />
          </div>
        </div>

        {/* Horizontal Snap Shelf (160x160 Square Cards) */}
        <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none snap-x">
          {(homeFeed?.latestAlbums && homeFeed.latestAlbums.length > 0
            ? homeFeed.latestAlbums
            : fallbackLatestAlbums
          ).map((album) => (
            <div
              key={album.id}
              onClick={() => {
                triggerHaptic(8);
                if (onSelectAlbum) {
                  onSelectAlbum(album.id, album.title, undefined, album.thumbnailUrl, album.artist, album.year);
                }
              }}
              className="flex-shrink-0 w-[160px] cursor-pointer group snap-start active:scale-95 transition-all duration-150"
            >
              <div className="w-[160px] h-[160px] rounded-[8px] overflow-hidden relative shadow-md bg-neutral-900 border border-white/5">
                <img
                  src={album.thumbnailUrl || '/assets/cover276.png'}
                  alt={album.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/assets/cover748_0643063b.png';
                  }}
                />
                <div className="absolute bottom-2.5 right-2.5 w-8 h-8 rounded-full bg-white text-black flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg">
                  <SFPlayFill size={14} fill="#000000" className="translate-x-0.5" />
                </div>
              </div>
              <div className="mt-2 text-left">
                <h3 className="text-[14px] font-medium text-white truncate">{album.title}</h3>
                <p className="text-[13px] text-white/50 truncate mt-0.5">
                  {album.artist} {album.year ? `• ${album.year}` : ''}
                </p>
              </div>
            </div>
          ))}
          <div className="w-2 flex-shrink-0" />
        </div>
      </div>

      {/* Section 4: Top Artists For You (Dynamic Live Artists Shelf) */}
      {homeFeed?.topArtists && homeFeed.topArtists.length > 0 && (
        <div className="mt-10 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 cursor-pointer active:opacity-70 transition-opacity">
              <h2 className="text-[18px] font-bold text-white tracking-tight">Top Artists For You</h2>
              <SFChevronRight size={14} className="text-white/60" />
            </div>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none snap-x">
            {homeFeed.topArtists.map((artist) => (
              <div
                key={artist.id || artist.name}
                onClick={() => {
                  triggerHaptic(8);
                  if (onSelectArtist) {
                    onSelectArtist(artist.id, artist.name);
                  }
                }}
                className="flex-shrink-0 flex flex-col items-center w-[92px] cursor-pointer group snap-start active:scale-95 transition-all duration-150"
              >
                <div className="w-[84px] h-[84px] rounded-full overflow-hidden relative shadow-md bg-neutral-900 border border-white/10 flex items-center justify-center">
                  {artist.thumbnailUrl ? (
                    <img
                      src={artist.thumbnailUrl}
                      alt={artist.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = '/assets/cover748_0643063b.png';
                      }}
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-neutral-800 to-neutral-900 flex items-center justify-center text-white font-bold text-lg">
                      {artist.name.charAt(0)}
                    </div>
                  )}
                </div>
                <p className="mt-2 text-[13px] font-medium text-white text-center truncate w-full">
                  {artist.name}
                </p>
                <p className="text-[11px] text-white/40 text-center truncate w-full">
                  Artist
                </p>
              </div>
            ))}
            <div className="w-2 flex-shrink-0" />
          </div>
        </div>
      )}

      {/* Section 4: New Music Videos For You (Figma Frame 76 - 40px gap from Frame 78) */}
      <div className="mt-10 space-y-3">
        {/* Section Header with Chevron */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 cursor-pointer active:opacity-70 transition-opacity">
            <h2 className="text-[18px] font-bold text-white tracking-tight">New Music Videos For You</h2>
            <SFChevronRight size={14} className="text-white/60" />
          </div>
        </div>

        {/* Horizontal Snap Shelf (284x160 16:9 Landscape Video Cards) */}
        <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-none snap-x">
          {homeFeed && homeFeed.musicVideos && homeFeed.musicVideos.length > 0
            ? homeFeed.musicVideos.map((video, vIdx) => (
                <div
                  key={video.id}
                  onClick={() => {
                    triggerHaptic(8);
                    const allVids: Track[] = (homeFeed.musicVideos || []).map((v) => ({
                      id: v.id,
                      title: v.title,
                      artist: v.artist,
                      album: 'Music Video',
                      duration: v.duration || 210,
                      thumbnailUrl: v.thumbnailUrl,
                      sourceType: 'youtube' as const,
                      url: `https://www.youtube.com/watch?v=${v.id}`,
                      dateAdded: Date.now(),
                    }));
                    if (onPlayPlaylist) {
                      onPlayPlaylist(allVids, vIdx);
                    } else {
                      onPlayTrack(allVids[vIdx]);
                    }
                  }}
                  className="flex-shrink-0 w-[284px] cursor-pointer group snap-start active:scale-95 transition-all duration-150"
                >
                  <div className="w-[284px] h-[160px] rounded-[10px] overflow-hidden relative shadow-md bg-neutral-900 border border-white/5">
                    <img
                      src={video.thumbnailUrl || '/assets/cover_daft_punk.png'}
                      alt={video.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = '/assets/cover748_0643063b.png';
                      }}
                    />
                    {/* Center Play Button for Video */}
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shadow-lg group-hover:scale-110 active:scale-95 transition-transform">
                        <SFPlayFill size={16} fill="#FFFFFF" className="translate-x-0.5" />
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 text-left">
                    <h3 className="text-[14px] font-medium text-white truncate">{video.title}</h3>
                    <p className="text-[13px] text-white/50 truncate mt-0.5">
                      {video.artist} {video.year ? `• ${video.year}` : ''}
                    </p>
                  </div>
                </div>
              ))
            : fallbackMusicVideos.map((video) => (
                <div
                  key={video.id}
                  onClick={() => {
                    triggerHaptic(8);
                    if (tracks[video.trackIdx % tracks.length]) {
                      onPlayPlaylist(tracks, video.trackIdx % tracks.length);
                    }
                  }}
                  className="flex-shrink-0 w-[284px] cursor-pointer group snap-start active:scale-95 transition-all duration-150"
                >
                  <div className="w-[284px] h-[160px] rounded-[10px] overflow-hidden relative shadow-md bg-neutral-900 border border-white/5">
                    <img
                      src={video.cover}
                      alt={video.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                    {/* Center Play Button for Video */}
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center justify-center text-white shadow-lg group-hover:scale-110 active:scale-95 transition-transform">
                        <SFPlayFill size={16} fill="#FFFFFF" className="translate-x-0.5" />
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 text-left">
                    <h3 className="text-[14px] font-medium text-white truncate">{video.title}</h3>
                    <p className="text-[13px] text-white/50 truncate mt-0.5">{video.artistYear}</p>
                  </div>
                </div>
              ))}
          <div className="w-2 flex-shrink-0" />
        </div>
      </div>
    </div>
  );
};
