import React, { useState, useCallback, useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Track, MobileTab } from './types/music';
import { useMobilePlaylist } from './hooks/useMobilePlaylist';
import { useMobileAudioEngine } from './hooks/useMobileAudioEngine';
import { MobileYoutubeService } from './services/mobileYoutubeService';
import { MobileDownloadService } from './services/mobileDownloadService';
import { MobilePersonalizationService } from './services/mobilePersonalizationService';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MobileMiniPlayer } from './components/MobileMiniPlayer';
import { MobileNowPlayingModal } from './components/MobileNowPlayingModal';
import { MobileEqualizerModal } from './components/MobileEqualizerModal';
import { MobileAuthModal } from './components/MobileAuthModal';
import { MobileHomeView } from './components/views/MobileHomeView';
import { MobileLibraryView } from './components/views/MobileLibraryView';
import { MobileSearchView } from './components/views/MobileSearchView';
import { MobileProfileView } from './components/views/MobileProfileView';
import { MobileAlbumDetailView } from './components/views/MobileAlbumDetailView';
import { MobileArtistDetailView } from './components/views/MobileArtistDetailView';
import { MobileAuthView } from './components/views/MobileAuthView';
import { AuraSyncService } from './services/auraSyncService';
import { ApiClient, UserProfile } from './services/apiClient';

function getTrackVideoId(track?: Track | null): string | null {
  if (!track) return null;
  if (track.id && /^[a-zA-Z0-9_-]{11}$/.test(track.id)) return track.id;
  if (track.url) {
    const match = track.url.match(/(?:v=|\/shorts\/|\/embed\/|youtu\.be\/|\/v\/)([a-zA-Z0-9_-]{11})/);
    if (match) return match[1];
  }
  return null;
}

export function App() {
  const [activeTab, setActiveTab] = useState<MobileTab>('home');
  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);
  const [isEQOpen, setIsEQOpen] = useState(false);
  const [authUser, setAuthUser] = useState<UserProfile | null>(() => ApiClient.getUser());
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  
  // Unified Navigation History Stack: enables step-by-step back popping without jumping too far
  type NavItem =
    | { type: 'artist'; id?: string; name: string }
    | {
        type: 'album';
        album: {
          id: string;
          title: string;
          artist: string;
          artistId?: string;
          year?: string;
          coverUrl?: string;
          tracks: Track[];
        };
      };

  const [navStack, setNavStack] = useState<NavItem[]>([]);
  const [syncData, setSyncData] = useState<{ isConnected: boolean; user: any | null }>({
    isConnected: false,
    user: null,
  });

  const pushNav = useCallback((item: NavItem) => {
    setNavStack((prev) => [...prev, item]);
  }, []);

  const popNav = useCallback(() => {
    setNavStack((prev) => {
      if (prev.length === 0) return prev;
      return prev.slice(0, -1);
    });
  }, []);

  const clearNav = useCallback(() => {
    setNavStack([]);
  }, []);

  const handleSelectArtist = useCallback((artistId?: string, artistName?: string) => {
    if (!artistName && !artistId) return;
    pushNav({
      type: 'artist',
      id: artistId,
      name: artistName || 'Artist',
    });
  }, [pushNav]);

  const handleSelectAlbum = useCallback(
    (
      albumId: string,
      albumTitle?: string,
      artistId?: string,
      coverUrl?: string,
      artistName?: string,
      year?: string
    ) => {
      if (!albumId && !albumTitle) return;
      pushNav({
        type: 'album',
        album: {
          id: albumId,
          title: albumTitle || 'Album',
          artist: artistName || 'Artist',
          artistId,
          year,
          coverUrl,
          tracks: [],
        },
      });
    },
    [pushNav]
  );

  // Synchronized state refs for Capacitor native back button listener
  const isNowPlayingOpenRef = useRef(isNowPlayingOpen);
  const isEQOpenRef = useRef(isEQOpen);
  const isAuthOpenRef = useRef(isAuthOpen);
  const isAuthModalOpenRef = useRef(isAuthModalOpen);
  const navStackRef = useRef(navStack);
  const activeTabRef = useRef(activeTab);

  useEffect(() => { isNowPlayingOpenRef.current = isNowPlayingOpen; }, [isNowPlayingOpen]);
  useEffect(() => { isEQOpenRef.current = isEQOpen; }, [isEQOpen]);
  useEffect(() => { isAuthOpenRef.current = isAuthOpen; }, [isAuthOpen]);
  useEffect(() => { isAuthModalOpenRef.current = isAuthModalOpen; }, [isAuthModalOpen]);
  useEffect(() => { navStackRef.current = navStack; }, [navStack]);
  useEffect(() => { activeTabRef.current = activeTab; }, [activeTab]);

  // Android Native Gesture & Hardware Back Button Integration
  useEffect(() => {
    let removeListener: (() => void) | null = null;

    try {
      const listenerPromise = CapApp.addListener('backButton', () => {
        // 1. Dispatch custom event for child modals/views that might intercept back button
        const hwEvent = new CustomEvent('hardwareBack', { cancelable: true });
        const dispatched = window.dispatchEvent(hwEvent);
        if (!dispatched) {
          // Inner child handled back button
          return;
        }

        // 2. Fullscreen Player or Equalizer modal
        if (isNowPlayingOpenRef.current) {
          setIsNowPlayingOpen(false);
          return;
        }
        if (isEQOpenRef.current) {
          setIsEQOpen(false);
          return;
        }

        // 3. Auth view / modal
        if (isAuthModalOpenRef.current) {
          setIsAuthModalOpen(false);
          return;
        }
        if (isAuthOpenRef.current) {
          setIsAuthOpen(false);
          return;
        }

        // 4. Hierarchical Navigation Stack (Artist -> Album -> Search etc.)
        if (navStackRef.current.length > 0) {
          popNav();
          return;
        }

        // 5. If on another tab, return to 'home'
        if (activeTabRef.current !== 'home') {
          setActiveTab('home');
          return;
        }

        // 6. At root 'home' screen: minimize/exit app
        CapApp.exitApp();
      });

      listenerPromise.then((handle) => {
        removeListener = () => handle.remove();
      });
    } catch (e) {
      console.warn('[Capacitor] backButton listener setup error:', e);
    }

    return () => {
      if (removeListener) removeListener();
    };
  }, [popNav]);

  const handleOpenAuth = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthOpen(true);
  }, []);

  const handleLogout = useCallback(() => {
    ApiClient.logout();
    setAuthUser(null);
  }, []);

  const handleAuthSuccess = useCallback((user: UserProfile) => {
    setAuthUser(user);
    setIsAuthOpen(false);
    setIsAuthModalOpen(false);
    ApiClient.syncAll().catch(() => {});
  }, []);

  const playRequestIdRef = useRef(0);

  const {
    tracks,
    queue,
    queueRef,
    currentTrack,
    currentTrackIndex,
    currentTrackIndexRef,
    setCurrentTrackIndex,
    isShuffle,
    repeatMode,
    playQueue,
    playInQueue,
    playTrackAtomic,
    addToQueue,
    importTracksToLibrary,
    getNextIndex,
    getPrevIndex,
    toggleShuffle,
    toggleRepeat,
  } = useMobilePlaylist();

  // Connect to AuraSync server on local Wi-Fi
  useEffect(() => {
    AuraSyncService.connect();
    const unsub = AuraSyncService.subscribe((data) => {
      setSyncData({ isConnected: data.isConnected, user: data.user });
    });
    if (ApiClient.isAuthenticated()) {
      ApiClient.syncAll().catch(() => {});
    }
    return () => {
      unsub();
    };
  }, []);

  const consecutiveErrorsRef = useRef(0);
  const skipTimerRef = useRef<number | null>(null);
  const isTransitioningRef = useRef(false);
  const isFetchingUpNextRef = useRef(false);
  const playTrackAtIndexRef = useRef<(index: number, queueOverride?: Track[]) => Promise<void>>(async () => {});
  const handleNextRef = useRef<() => void>(() => {});

  const handleNext = useCallback(async () => {
    let nextIdx = getNextIndex();
    let q = queueRef.current;

    // Continuous Autoplay: If end of queue reached or only 1 track in queue,
    // fetch Up Next / Radio automix from YouTube Music so playback continues indefinitely!
    if ((nextIdx === null || nextIdx >= q.length || q.length <= 1) && q.length > 0 && !isFetchingUpNextRef.current) {
      const curIdx = currentTrackIndexRef.current ?? (q.length - 1);
      const curTrack = q[curIdx] || q[q.length - 1];
      const curVid = getTrackVideoId(curTrack) || curTrack?.id;
      if (curVid) {
        try {
          isFetchingUpNextRef.current = true;
          const upNext = await MobileYoutubeService.getUpNextTracks(curVid);
          if (upNext.length > 0) {
            addToQueue(upNext);
            q = queueRef.current;
            if (curIdx + 1 < q.length) {
              nextIdx = curIdx + 1;
            }
          }
        } catch (e) {
          console.warn('[Mobile] UpNext fetch notice:', e);
        } finally {
          isFetchingUpNextRef.current = false;
        }
      }
    }

    if (nextIdx !== null && nextIdx >= 0 && nextIdx < q.length) {
      // Release event loop to let ending audio element finish teardown in Chromium/Android OS
      await new Promise((r) => setTimeout(r, 100));
      await playTrackAtIndexRef.current(nextIdx, q);
    }
  }, [getNextIndex, queueRef, addToQueue]);
  handleNextRef.current = handleNext;

  const handlePrev = useCallback(() => {
    const prevIdx = getPrevIndex();
    const q = queueRef.current;
    if (prevIdx !== null && prevIdx >= 0 && prevIdx < q.length) {
      playTrackAtIndexRef.current(prevIdx, q);
    }
  }, [getPrevIndex, queueRef]);

  const handlePlaybackFailure = useCallback((errorMsg?: string) => {
    console.warn('[Mobile] Audio playback issue detected:', errorMsg);
    consecutiveErrorsRef.current += 1;
    if (skipTimerRef.current) {
      clearTimeout(skipTimerRef.current);
      skipTimerRef.current = null;
    }
  }, []);

  const hasPrewarmedNextRef = useRef(false);

  const {
    audioRefA,
    audioRefB,
    activeDeck,
    isPlaying,
    currentTime,
    duration,
    bands,
    currentPreset,
    crossfadeSettings,
    play,
    pause,
    togglePlay,
    seek,
    prepareTrackChange,
    loadSource,
    preloadStandbySource,
    setBandGain,
    applyPreset,
    resetEQ,
    setCrossfadeSettings,
  } = useMobileAudioEngine({
    currentTrack,
    onTrackEnded: () => handleNextRef.current(),
    onPlaybackProgress: (cur, dur) => {
      // At 60% through current song, pre-warm next track stream into memory cache
      if (dur > 20 && cur / dur >= 0.6 && !hasPrewarmedNextRef.current) {
        hasPrewarmedNextRef.current = true;
        const nextIdx = getNextIndex();
        const q = queueRef.current;
        if (nextIdx !== null && q[nextIdx]) {
          const nextTrack = q[nextIdx];
          const nextVid = getTrackVideoId(nextTrack) || nextTrack.id;
          if (nextVid) MobileYoutubeService.preWarmTrack(nextVid, nextTrack.title, nextTrack.artist);
        }
      }
    },
    onPlaybackError: (err) => handlePlaybackFailure(err),
    onNext: () => handleNextRef.current(),
    onPrev: () => handlePrev(),
  });

  const playTrackAtIndex = useCallback(
    async (index: number, queueOverride?: Track[]) => {
      const activeQ = queueOverride || queueRef.current;
      if (!activeQ || index < 0 || index >= activeQ.length) return;
      const target = activeQ[index];
      if (!target) return;

      hasPrewarmedNextRef.current = false;
      // 1. Instantly silence old song and reset duration/timeline (0ms)
      prepareTrackChange(target);
      setCurrentTrackIndex(index);
      const reqId = ++playRequestIdRef.current;

      try {
        let streamUrl = target.url;

        // Check if track is downloaded locally for 0ms offline playback!
        const localUrl = await MobileDownloadService.getDownloadedAudioUrl(target.id);
        const targetVideoId = getTrackVideoId(target);

        if (localUrl) {
          streamUrl = localUrl;
        } else {
          streamUrl = await MobileYoutubeService.resolveStreamUrl(
            targetVideoId || target.url || target.id,
            true,
            target.title,
            target.artist
          );
        }

        // Validate that streamUrl is a playable stream (CDN or proxy) and not an unplayable raw youtube webpage URL
        if (!streamUrl || streamUrl.startsWith('https://youtube.com/watch') || streamUrl.startsWith('https://www.youtube.com/watch')) {
          streamUrl = await MobileYoutubeService.resolveStreamUrl(
            targetVideoId || target.title,
            true,
            target.title,
            target.artist
          );
        }

        if (reqId !== playRequestIdRef.current) return;
        if (!streamUrl) throw new Error('Sumber audio tidak dapat diputar');

        loadSource(streamUrl);
        await play();
        consecutiveErrorsRef.current = 0;
        MobilePersonalizationService.recordPlay(target);

        // 2. Pre-warm next track immediately in background
        if (activeQ.length > 1) {
          const nextIdx = (index + 1) % activeQ.length;
          const nextTrack = activeQ[nextIdx];
          const nextVid = getTrackVideoId(nextTrack) || nextTrack?.id;
          if (nextVid) {
            MobileYoutubeService.preWarmTrack(nextVid, nextTrack.title, nextTrack.artist);
          }
        }
      } catch (e: any) {
        console.warn('Mobile play error:', e);
        pause();
        handlePlaybackFailure(e?.message || 'Gagal memutar audio');
      }
    },
    [queueRef, prepareTrackChange, loadSource, play, pause, setCurrentTrackIndex, handlePlaybackFailure]
  );
  playTrackAtIndexRef.current = playTrackAtIndex;

  const handlePlaySingle = useCallback(
    async (track: Track) => {
      const newIdx = playTrackAtomic(track);
      const targetQ = queueRef.current;
      playTrackAtIndexRef.current(newIdx, targetQ);

      // In the background, pre-fetch Up Next tracks to populate the queue for continuous autoplay
      const targetVid = getTrackVideoId(track) || track.id;
      if (targetVid) {
        MobileYoutubeService.getUpNextTracks(targetVid).then((upNext) => {
          if (upNext.length > 0 && queueRef.current.length <= 1) {
            addToQueue(upNext);
          }
        }).catch(() => {});
      }
    },
    [playTrackAtomic, queueRef, addToQueue]
  );

  const handlePlayPlaylist = useCallback(
    (playlistTracks: Track[], startIndex: number = 0) => {
      if (!playlistTracks || playlistTracks.length === 0) return;
      playQueue(playlistTracks, startIndex);
      playTrackAtIndexRef.current(startIndex, playlistTracks);
    },
    [playQueue]
  );

  const handleTogglePlay = useCallback(async () => {
    if (isPlaying) {
      pause();
      return;
    }
    const activeEl = audioRefA.current;
    if (
      (!activeEl ||
        !activeEl.src ||
        activeEl.src === window.location.href ||
        activeEl.src === '' ||
        activeEl.error !== null ||
        activeEl.readyState === 0 ||
        (activeEl.currentTime === 0 && activeEl.paused)) &&
      currentTrack
    ) {
      if (currentTrackIndexRef.current !== null && queueRef.current.length > 0) {
        await playTrackAtIndexRef.current(currentTrackIndexRef.current, queueRef.current);
      } else {
        await handlePlaySingle(currentTrack);
      }
      return;
    }
    await play();
  }, [isPlaying, pause, play, currentTrack, handlePlaySingle, audioRefA]);

  return (
    <div
      className="h-full w-full max-w-[430px] mx-auto bg-black text-white flex flex-col justify-between overflow-hidden relative select-none shadow-[0_0_80px_rgba(0,0,0,0.95)] sm:border-x sm:border-white/10"
      style={{
        paddingTop: 'var(--sat)',
      }}
    >
      {/* Hidden Mobile Audio Element */}
      <audio ref={audioRefA} preload="auto" playsInline />

      {/* Main Tab Content */}
      <main className="flex-1 overflow-hidden flex flex-col">
        {isAuthOpen ? (
          <MobileAuthView
            initialMode={authModalMode}
            onBack={() => setIsAuthOpen(false)}
            onSuccess={handleAuthSuccess}
          />
        ) : navStack.length > 0 ? (
          (() => {
            const currentScreen = navStack[navStack.length - 1];
            if (currentScreen.type === 'artist') {
              return (
                <MobileArtistDetailView
                  key={`artist-${currentScreen.id || currentScreen.name}`}
                  artistId={currentScreen.id}
                  artistName={currentScreen.name}
                  onBack={popNav}
                  onPlayTrack={handlePlaySingle}
                  onPlayPlaylist={handlePlayPlaylist}
                  onSelectAlbum={(albId, title, artistId, coverUrl, artistName, year) =>
                    handleSelectAlbum(albId, title, artistId, coverUrl, artistName, year)
                  }
                  onSelectArtist={(id, name) => handleSelectArtist(id, name)}
                />
              );
            }
            if (currentScreen.type === 'album') {
              return (
                <MobileAlbumDetailView
                  key={`album-${currentScreen.album.id}`}
                  album={currentScreen.album}
                  currentTrack={currentTrack}
                  isPlaying={isPlaying}
                  onBack={popNav}
                  onPlayTrack={handlePlaySingle}
                  onPlayAll={(albumTracks, startIndex) => handlePlayPlaylist(albumTracks, startIndex ?? 0)}
                  onShuffle={(albumTracks) => {
                    const shuffled = [...albumTracks].sort(() => Math.random() - 0.5);
                    handlePlayPlaylist(shuffled, 0);
                  }}
                  onSelectArtist={(name, id) => handleSelectArtist(id || currentScreen.album.artistId, name)}
                />
              );
            }
            return null;
          })()
        ) : (
          <>
            {activeTab === 'home' && (
              <MobileHomeView
                tracks={tracks}
                onPlayTrack={handlePlaySingle}
                onPlayPlaylist={handlePlayPlaylist}
                onOpenProfile={() => setActiveTab('profile')}
                onOpenAuth={handleOpenAuth}
                onSelectAlbum={handleSelectAlbum}
                onSelectArtist={handleSelectArtist}
                user={authUser}
              />
            )}

            {activeTab === 'search' && (
              <MobileSearchView
                onPlayTrack={handlePlaySingle}
                onPlayPlaylist={handlePlayPlaylist}
                onAddToQueue={addToQueue}
                onSelectAlbum={handleSelectAlbum}
                onSelectArtist={handleSelectArtist}
              />
            )}

            {activeTab === 'library' && (
              <MobileLibraryView
                tracks={tracks}
                currentTrack={currentTrack}
                isPlaying={isPlaying}
                onPlayTrack={handlePlaySingle}
                onPlayPlaylist={handlePlayPlaylist}
                onImportTracks={(newTracks) => {
                  importTracksToLibrary(newTracks);
                  handlePlayPlaylist(newTracks, 0);
                }}
              />
            )}

            {activeTab === 'profile' && (
              <div className="flex-1 overflow-y-auto">
                <MobileProfileView
                  currentPreset={currentPreset}
                  crossfadeSettings={crossfadeSettings}
                  onOpenEQ={() => setIsEQOpen(true)}
                  onSetCrossfadeSettings={setCrossfadeSettings}
                  onNavigateToLibraryDownloads={() => setActiveTab('library')}
                  syncData={syncData}
                  user={authUser}
                  onOpenAuth={handleOpenAuth}
                  onLogout={handleLogout}
                  onUserUpdated={setAuthUser}
                />
              </div>
            )}
          </>
        )}
      </main>

      {/* Floating Mini Player */}
      <MobileMiniPlayer
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        onTogglePlay={handleTogglePlay}
        onNext={handleNext}
        onOpenNowPlaying={() => setIsNowPlayingOpen(true)}
      />

      {/* 4-Tab Floating Dock */}
      <MobileBottomNav
        activeTab={activeTab}
        onTabChange={(tab) => {
          clearNav();
          setActiveTab(tab);
        }}
      />

      {/* Fullscreen Now Playing Modal (Clean 1:1, No Lyrics) */}
      <MobileNowPlayingModal
        isOpen={isNowPlayingOpen}
        onClose={() => setIsNowPlayingOpen(false)}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        isShuffle={isShuffle}
        repeatMode={repeatMode}
        queue={queue}
        onTogglePlay={handleTogglePlay}
        onNext={handleNext}
        onPrev={handlePrev}
        onSeek={seek}
        onToggleShuffle={toggleShuffle}
        onToggleRepeat={toggleRepeat}
        onOpenEQ={() => setIsEQOpen(true)}
        onPlayTrack={(track, index) => {
          if (typeof index === 'number') {
            playTrackAtIndexRef.current(index, queueRef.current);
          } else {
            handlePlaySingle(track);
          }
        }}
      />

      {/* 8-Band Equalizer Modal */}
      <MobileEqualizerModal
        isOpen={isEQOpen}
        onClose={() => setIsEQOpen(false)}
        bands={bands}
        currentPreset={currentPreset}
        onBandChange={setBandGain}
        onPresetSelect={applyPreset}
        onReset={resetEQ}
      />

      {/* Auth Modal (Login / Register) */}
      <MobileAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
        initialMode={authModalMode}
      />
    </div>
  );
}

export default App;
