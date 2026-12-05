import React, { useState, useEffect, useCallback, useRef } from 'react';
import { AlertCircle, X, Download, CheckCircle2 } from 'lucide-react';
import { useAudioEngine } from './hooks/useAudioEngine';
import { usePlaylist } from './hooks/usePlaylist';
import { useDownloads } from './hooks/useDownloads';
import { useSleepTimer } from './hooks/useSleepTimer';
import { useListeningHistory } from './hooks/useListeningHistory';
import { PlayerBar } from './components/PlayerBar';
import { Sidebar, DesktopNavPage } from './components/Sidebar';
import { TrackList } from './components/TrackList';
import { Equalizer } from './components/Equalizer';
import { QueueDrawer } from './components/QueueDrawer';
import { ImportModal } from './components/ImportModal';
import { AuthModal } from './components/AuthModal';
import { YTMusicView } from './components/YTMusicView';
import { UserProfile, Track, CustomPlaylist, AppSettings, CrossfadeSettings } from './types/music';
import { useCustomPlaylists } from './hooks/useCustomPlaylists';
import { PlaylistModal } from './components/PlaylistModal';
import { PlaylistOverviewPanel } from './components/PlaylistOverviewPanel';
import { LiveStageView } from './components/LiveStageView';
import { TopBar } from './components/TopBar';
import { ForYouHomeView, ForYouSubTab } from './components/ForYouHomeView';
import { FullscreenPlayer } from './components/FullscreenPlayer';
import { SettingsModal } from './components/SettingsModal';
import { SyncQrModal } from './components/SyncQrModal';
import { LibraryGridView } from './components/LibraryGridView';
import { DesktopSearchView } from './components/DesktopSearchView';
import { DesktopAlbumView, AlbumData } from './components/DesktopAlbumView';
import { DesktopArtistView } from './components/DesktopArtistView';
import { useCoverColors } from './hooks/useCoverColors';
import { useTrackCover } from './utils/coverArt';

export function App() {
  const [streamServerUrl, setStreamServerUrl] = useState('http://127.0.0.1:45454');
  const [isEqualizerOpen, setIsEqualizerOpen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isGlobalSyncQrOpen, setIsGlobalSyncQrOpen] = useState(false);
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false);
  const [playlistModalMode, setPlaylistModalMode] = useState<'create' | 'add_to'>('create');
  const [playlistModalTargetTrackIds, setPlaylistModalTargetTrackIds] = useState<string[]>([]);
  const [playlistModalTargetTracks, setPlaylistModalTargetTracks] = useState<Track[]>([]);
  const [importInitialTab, setImportInitialTab] = useState<'youtube' | 'playlist' | 'local' | 'spotify'>('youtube');
  const [activeMainView, setActiveMainView] = useState<'ytmusic' | 'library' | 'custom_playlist' | 'stage'>('ytmusic');
  const [selectedLibraryPlaylist, setSelectedLibraryPlaylist] = useState<string | null>(null);
  const [activeCustomPlaylistId, setActiveCustomPlaylistId] = useState<string | null>(null);
  const [ytSubTab, setYtSubTab] = useState<'search' | 'liked' | 'playlists'>('playlists');
  const [ytSearchQuery, setYtSearchQuery] = useState('');
  const [userProfile, setUserProfile] = useState<UserProfile>({ isLoggedIn: false });
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const raw = localStorage.getItem('aura_app_settings');
      if (raw) return JSON.parse(raw);
    } catch {}
    return {
      theme: 'dark',
      dynamicLighting: {
        enabled: true,
        intensity: 'medium',
      },
      audio: {
        preferStudioAudio: true,
        crossfadeDuration: 4,
        crossfadeEnabled: true,
        audioProfile: 'studio_clarity',
        antiClippingLimiter: true,
        streamQuality: 'high_opus',
      },
      lyrics: {
        romanize: true,
        romanizeMode: 'sub',
        miniAnimation: 'slide_up',
        fullAnimation: 'kinetic_scale',
      },
      storage: {
        autoBackupPlaylists: true,
      },
    };
  });
  const [isFullscreenPlayerOpen, setIsFullscreenPlayerOpen] = useState(false);
  const [desktopNavPage, setDesktopNavPage] = useState<DesktopNavPage>('foryou');
  const [forYouSubTab, setForYouSubTab] = useState<ForYouSubTab>('foryou');
  const [selectedAlbum, setSelectedAlbum] = useState<AlbumData | null>(null);
  const [selectedArtist, setSelectedArtist] = useState<{
    name: string;
    browseId?: string;
    thumbnailUrl?: string;
  } | null>(null);
  const [navHistory, setNavHistory] = useState<
    Array<{
      page: DesktopNavPage;
      mainView: 'ytmusic' | 'library' | 'custom_playlist' | 'stage';
      album?: AlbumData | null;
      artist?: { name: string; browseId?: string; thumbnailUrl?: string } | null;
      query?: string;
    }>
  >([]);
  const [isOverviewOpen, setIsOverviewOpen] = useState(() => {
    try {
      return localStorage.getItem('aura_is_overview_open') === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('aura_is_overview_open', String(isOverviewOpen));
    } catch {}
  }, [isOverviewOpen]);

  // Synchronize light / dark theme class on document root
  useEffect(() => {
    const isLight = settings.theme === 'light';
    if (isLight) {
      document.documentElement.classList.add('theme-light');
      document.body.classList.add('theme-light');
    } else {
      document.documentElement.classList.remove('theme-light');
      document.body.classList.remove('theme-light');
    }
  }, [settings.theme]);

  // Fetch local stream server URL and local account / YouTube Music Auth status
  useEffect(() => {
    async function initElectronData() {
      if (window.electronAPI?.getStreamServerUrl) {
        try {
          const url = await window.electronAPI.getStreamServerUrl();
          setStreamServerUrl(url);
        } catch (e) {
          console.error('Failed to get stream server url:', e);
        }
      }

      // Check persistent local account first
      if (window.electronAPI?.getCurrentAccount) {
        try {
          const localUser = await window.electronAPI.getCurrentAccount();
          if (localUser && localUser.isLoggedIn) {
            setUserProfile(localUser);
            return;
          }
        } catch (e) {
          console.error('Failed to get current local account:', e);
        }
      }

      if (window.electronAPI?.getYouTubeMusicAuthStatus) {
        try {
          const status = await window.electronAPI.getYouTubeMusicAuthStatus();
          if (status?.isLoggedIn) {
            setUserProfile(status);
          }
        } catch (e) {
          console.error('Failed to get auth status:', e);
        }
      }
    }
    initElectronData();
  }, []);

  // Track ended, playback progress, and error callback refs to avoid circular dependency
  const handleTrackEndedRef = useRef<() => void>(() => {});
  const handlePlaybackProgressRef = useRef<(curTime: number, dur: number) => void>(() => {});
  const handlePlaybackErrorRef = useRef<(errorMsg?: string) => void>(() => {});
  // Playback request ID ref to cancel stale requests when user clicks rapidly
  const playRequestIdRef = useRef<number>(0);
  // Auto crossfade tracking refs
  const hasCrossfadedThisTrackRef = useRef<boolean>(false);
  const isPrefetchingNextRef = useRef<boolean>(false);

  const {
    audioRefA,
    audioRefB,
    activeDeck,
    crossfadeSettings,
    updateCrossfadeSettings,
    crossfadeTo,
    analyserRef,
    isPlaying,
    isBuffering,
    setIsBuffering,
    playbackError,
    clearPlaybackError,
    currentTime,
    duration,
    bufferedTime,
    volume,
    isMuted,
    bands,
    currentPreset,
    play,
    pause,
    togglePlay,
    seek,
    setVolume,
    toggleMute,
    setBandGain,
    applyPreset,
    resetEQ,
    loadSource,
    preloadStandbySource,
    setAudioProfile,
    setAntiClippingEnabled,
    audioSampleRate,
  } = useAudioEngine({
    onTrackEnded: () => {
      handleTrackEndedRef.current();
    },
    onPlaybackProgress: (curTime, dur) => {
      handlePlaybackProgressRef.current(curTime, dur);
    },
    onPlaybackError: (err) => {
      handlePlaybackErrorRef.current(err);
    },
  });

  const {
    tracks,
    filteredTracks,
    queue,
    currentTrack,
    currentTrackIndex,
    filter,
    searchQuery,
    isShuffle,
    repeatMode,
    setFilter,
    setSearchQuery,
    addTracks,
    removeTrack,
    clearPlaylist,
    updateTrack,
    addOrUpdateDownloadedTrack,
    setTracks,
    selectTrack,
    playTrackAtomic,
    playPlaylistAtomic,
    playPlaylistShuffled,
    setCurrentTrackIndex,
    getNextIndex,
    getPrevIndex,
    toggleShuffle,
    toggleRepeat,
    getPlayableUrl,
    resolvePlayableUrl,
    prefetchTrackStream,
    addToQueue,
    playNextInQueue,
    removeFromQueue,
    clearQueue,
  } = usePlaylist(streamServerUrl, {
    streamQuality: settings.audio.streamQuality,
    preferStudioAudio: settings.audio.preferStudioAudio,
  });

  const [activeStreamInfo, setActiveStreamInfo] = useState<{
    formatId: string;
    acodec: string;
    abr: number;
    asr: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function refreshStreamQuality() {
      const targetUrl = currentTrack?.resolvedYtUrl || currentTrack?.url;
      if (!currentTrack || !targetUrl || currentTrack.isOffline || currentTrack.sourceType === 'local') {
        if (!cancelled) setActiveStreamInfo(null);
        return;
      }
      if (window.electronAPI?.getStreamQuality) {
        const codecPref = settings.audio.streamQuality === 'compatible_m4a' ? 'm4a' : 'opus';
        try {
          const info = await window.electronAPI.getStreamQuality(targetUrl, codecPref);
          if (!cancelled && info) setActiveStreamInfo(info);
        } catch {}
      }
    }
    const timer = window.setTimeout(refreshStreamQuality, 1200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [currentTrack, isPlaying, settings.audio.streamQuality]);

  const [downloadedTracksMap, setDownloadedTracksMap] = useState<Map<string, { localPath: string; isOffline: boolean }>>(new Map());
  const [activeDownloadProgressMap, setActiveDownloadProgressMap] = useState<Map<string, number>>(new Map());

  // Load and keep disk downloads synchronized
  useEffect(() => {
    async function syncDiskDownloads() {
      if (!window.electronAPI?.getDownloadedTracks) return;
      try {
        const diskItems = await window.electronAPI.getDownloadedTracks();
        setDownloadedTracksMap((prev) => {
          const next = new Map(prev);
          for (const item of diskItems) {
            if (item.localPath) {
              const entry = { localPath: item.localPath, isOffline: true };
              next.set(item.id, entry);
              if (item.title && item.artist) {
                const normKey = `${item.title.toLowerCase().trim()}___${item.artist.toLowerCase().trim()}`;
                next.set(normKey, entry);
              }
              if (item.url) {
                next.set(item.url, entry);
                const m = item.url.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
                if (m) next.set(m[1], entry);
              }
              if (item.id.startsWith('yt-')) {
                next.set(item.id.replace('yt-', ''), entry);
              } else {
                next.set(`yt-${item.id}`, entry);
              }
            }
          }
          return next;
        });
      } catch (e) {
        console.error('Failed to load downloaded tracks from disk:', e);
      }
    }
    syncDiskDownloads();
  }, []);

  const { batchProgress, startDownload, startBatchDownload, cancelBatchDownload, removeDownload } = useDownloads(
    (trackData) => {
      addOrUpdateDownloadedTrack(trackData);

      if (trackData.downloadStatus === 'downloading') {
        setActiveDownloadProgressMap((prev) => {
          const next = new Map(prev);
          const prog = trackData.downloadProgress || 0;
          next.set(trackData.id, prog);
          if (trackData.url) {
            next.set(trackData.url, prog);
            const m = trackData.url.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
            if (m) next.set(m[1], prog);
          }
          if (trackData.id.startsWith('yt-')) {
            next.set(trackData.id.replace('yt-', ''), prog);
          } else {
            next.set(`yt-${trackData.id}`, prog);
          }
          return next;
        });
      } else if (trackData.downloadStatus === 'completed') {
        setActiveDownloadProgressMap((prev) => {
          const next = new Map(prev);
          next.delete(trackData.id);
          if (trackData.url) {
            next.delete(trackData.url);
            const m = trackData.url.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
            if (m) next.delete(m[1]);
          }
          if (trackData.id.startsWith('yt-')) {
            next.delete(trackData.id.replace('yt-', ''));
          } else {
            next.delete(`yt-${trackData.id}`);
          }
          return next;
        });
        if (trackData.localPath) {
          updateTrackInPlaylists(trackData.id, {
            isOffline: true,
            localPath: trackData.localPath,
            downloadStatus: 'completed',
            downloadProgress: 100,
          });
          setDownloadedTracksMap((prev) => {
            const next = new Map(prev);
            const entry = { localPath: trackData.localPath!, isOffline: true };
            next.set(trackData.id, entry);
            if (trackData.title && trackData.artist) {
              const normKey = `${trackData.title.toLowerCase().trim()}___${trackData.artist.toLowerCase().trim()}`;
              next.set(normKey, entry);
            }
            if (trackData.url) {
              next.set(trackData.url, entry);
              const m = trackData.url.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
              if (m) next.set(m[1], entry);
            }
            if (trackData.id.startsWith('yt-')) {
              next.set(trackData.id.replace('yt-', ''), entry);
            } else {
              next.set(`yt-${trackData.id}`, entry);
            }
            return next;
          });
        }
      } else if (trackData.downloadStatus === 'failed') {
        setActiveDownloadProgressMap((prev) => {
          const next = new Map(prev);
          next.delete(trackData.id);
          if (trackData.url) {
            next.delete(trackData.url);
            const m = trackData.url.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
            if (m) next.delete(m[1]);
          }
          if (trackData.id.startsWith('yt-')) {
            next.delete(trackData.id.replace('yt-', ''));
          } else {
            next.delete(`yt-${trackData.id}`);
          }
          return next;
        });
      }
    }
  );

  const {
    customPlaylists,
    createPlaylist,
    deletePlaylist,
    renamePlaylist,
    setPlaylistTracks,
    addTracksToPlaylist,
    removeTrackFromPlaylist,
    removeTracksFromPlaylist,
    updateTrackInPlaylists,
  } = useCustomPlaylists();

  // Auto-backfill duration to track models if a track had 0 duration
  useEffect(() => {
    if (duration > 0 && currentTrack && (!currentTrack.duration || currentTrack.duration === 0)) {
      const liveDur = Math.round(duration);
      currentTrack.duration = liveDur;
      setTracks((prev) =>
        prev.map((t) => (t.id === currentTrack.id ? { ...t, duration: liveDur } : t))
      );
      updateTrackInPlaylists(currentTrack.id, { duration: liveDur });
    }
  }, [duration, currentTrack, updateTrackInPlaylists, setTracks]);

  const { history: listeningHistory, addToHistory } = useListeningHistory();

  // Auto-record tracks into persistent listening history when played
  useEffect(() => {
    if (currentTrack && currentTrack.title && isPlaying) {
      addToHistory(currentTrack);
    }
  }, [currentTrack, isPlaying, addToHistory]);

  // Active custom playlist and resolved tracks
  const activeCustomPlaylist = React.useMemo(() => {
    if (!activeCustomPlaylistId) return null;
    return customPlaylists.find((p: CustomPlaylist) => p.id === activeCustomPlaylistId) || null;
  }, [customPlaylists, activeCustomPlaylistId]);

  const customPlaylistTracks = React.useMemo(() => {
    if (!activeCustomPlaylist) return [];

    // Map all available tracks by ID, URL, and YouTube video ID
    const availableTracksById = new Map<string, Track>();
    const availableTracksByUrl = new Map<string, Track>();
    const availableTracksByYtId = new Map<string, Track>();

    const registerTrack = (t: Track) => {
      if (!t || !t.id) return;
      if (!availableTracksById.has(t.id)) availableTracksById.set(t.id, t);
      if (t.url) {
        if (!availableTracksByUrl.has(t.url)) availableTracksByUrl.set(t.url, t);
        const m = t.url.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
        if (m && !availableTracksByYtId.has(m[1])) availableTracksByYtId.set(m[1], t);
      }
      const rawYtMatch = t.id.match(/(?:v=|\/embed\/|youtu\.be\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
      if (rawYtMatch && !availableTracksByYtId.has(rawYtMatch[1])) availableTracksByYtId.set(rawYtMatch[1], t);
      if (/^[a-zA-Z0-9_-]{11}$/.test(t.id) && !availableTracksByYtId.has(t.id)) {
        availableTracksByYtId.set(t.id, t);
      }
    };

    // 1. Register tracks from master library
    for (const t of tracks) registerTrack(t);

    // 2. Register tracks stored directly on this playlist (so specific playlist metadata takes precedence)
    if (activeCustomPlaylist.tracks && activeCustomPlaylist.tracks.length > 0) {
      for (const t of activeCustomPlaylist.tracks) {
        availableTracksById.set(t.id, t);
        if (t.url) availableTracksByUrl.set(t.url, t);
        const m = (t.url || '').match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
        if (m) availableTracksByYtId.set(m[1], t);
        if (/^[a-zA-Z0-9_-]{11}$/.test(t.id)) availableTracksByYtId.set(t.id, t);
      }
    }

    // 3. Resolve the playlist track sequence:
    const list: Track[] = [];
    const addedTrackIds = new Set<string>();
    const addedUrls = new Set<string>();

    const trackIds = activeCustomPlaylist.trackIds || [];

    // Follow the explicit order of trackIds
    for (const id of trackIds) {
      const bare = id.replace(/^yt-/, '');
      let found =
        availableTracksById.get(id) ||
        availableTracksById.get(bare) ||
        availableTracksById.get(`yt-${bare}`);
      if (!found) {
        if (/^[a-zA-Z0-9_-]{11}$/.test(bare)) {
          found = availableTracksByYtId.get(bare);
        } else {
          const ytM = id.match(/(?:v=|\/embed\/|youtu\.be\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
          if (ytM) found = availableTracksByYtId.get(ytM[1]);
        }
      }
      if (!found) {
        found = availableTracksByUrl.get(id);
      }
      if (found && !addedTrackIds.has(found.id)) {
        list.push(found);
        addedTrackIds.add(found.id);
        addedTrackIds.add(found.id.replace(/^yt-/, ''));
        if (found.url) addedUrls.add(found.url);
      }
    }

    // 4. Also incorporate any tracks stored directly on activeCustomPlaylist.tracks that weren't in trackIds
    if (activeCustomPlaylist.tracks && activeCustomPlaylist.tracks.length > 0) {
      for (const t of activeCustomPlaylist.tracks) {
        if (!addedTrackIds.has(t.id) && (!t.url || !addedUrls.has(t.url))) {
          list.push(t);
          addedTrackIds.add(t.id);
          if (t.url) addedUrls.add(t.url);
        }
      }
    }

    // 5. Synchronize offline & download status with master library & downloads
    const resolvedList: Track[] = list.map((item): Track => {
      // 1. Check if downloaded
      let off = downloadedTracksMap.get(item.id);
      if (!off && item.url) off = downloadedTracksMap.get(item.url);
      if (!off && item.url) {
        const m = item.url.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
        if (m) off = downloadedTracksMap.get(m[1]);
      }
      if (!off && item.id.startsWith('yt-')) {
        off = downloadedTracksMap.get(item.id.replace('yt-', ''));
      }
      if (!off && !item.id.startsWith('yt-')) {
        off = downloadedTracksMap.get(`yt-${item.id}`);
      }
      if (!off && item.title && item.artist) {
        const normKey = `${item.title.toLowerCase().trim()}___${item.artist.toLowerCase().trim()}`;
        off = downloadedTracksMap.get(normKey);
      }

      // Check master library tracks if not in downloadedTracksMap
      if (!off) {
        let master = tracks.find((t) => t.id === item.id || (item.url && t.url === item.url));
        if (!master && item.url) {
          const m = item.url.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
          if (m) master = tracks.find((t) => (t.url && t.url.includes(m[1])) || t.id.includes(m[1]));
        }
        if (master && (master.isOffline || master.downloadStatus === 'completed')) {
          off = { localPath: master.localPath || '', isOffline: true };
        }
      }

      if (off) {
        return {
          ...item,
          isOffline: true,
          localPath: off.localPath || item.localPath,
          downloadStatus: 'completed' as const,
          downloadProgress: 100,
        };
      }

      // 2. Check if currently downloading
      let prog = activeDownloadProgressMap.get(item.id);
      if (prog === undefined && item.url) prog = activeDownloadProgressMap.get(item.url);
      if (prog === undefined && item.url) {
        const m = item.url.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
        if (m) prog = activeDownloadProgressMap.get(m[1]);
      }
      if (prog === undefined && item.id.startsWith('yt-')) {
        prog = activeDownloadProgressMap.get(item.id.replace('yt-', ''));
      }

      if (prog !== undefined) {
        return {
          ...item,
          isOffline: false,
          downloadStatus: 'downloading' as const,
          downloadProgress: prog,
        };
      }

      // 3. Un-downloaded streaming track
      return {
        ...item,
        isOffline: false,
        downloadStatus: (item.downloadStatus === 'failed' ? 'failed' : 'idle') as Track['downloadStatus'],
        downloadProgress: item.downloadStatus === 'failed' ? 0 : undefined,
      };
    });

    if (!searchQuery.trim()) return resolvedList;
    const q = searchQuery.toLowerCase();
    return resolvedList.filter((t: Track) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q));
  }, [activeCustomPlaylist, tracks, searchQuery, downloadedTracksMap, activeDownloadProgressMap]);

  // Memoize displayed TrackList tracks so audio currentTime ticks never trigger 500-row table re-renders
  const displayedTrackListTracks = React.useMemo(() => {
    const baseList =
      activeMainView === 'custom_playlist'
        ? customPlaylistTracks
        : selectedLibraryPlaylist === 'offline'
        ? tracks.filter((t) => t.isOffline || t.downloadStatus === 'completed' || t.sourceType === 'local')
        : filteredTracks;

    return baseList.map((item) => {
      if (item.isOffline || item.downloadStatus === 'completed') return item;
      let off = downloadedTracksMap.get(item.id);
      if (!off && item.url) off = downloadedTracksMap.get(item.url);
      if (!off && item.url) {
        const m = item.url.match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
        if (m) off = downloadedTracksMap.get(m[1]);
      }
      if (off) {
        return {
          ...item,
          isOffline: true,
          localPath: off.localPath || item.localPath,
          downloadStatus: 'completed' as const,
          downloadProgress: 100,
        };
      }
      let prog = activeDownloadProgressMap.get(item.id);
      if (prog === undefined && item.url) prog = activeDownloadProgressMap.get(item.url);
      if (prog !== undefined) {
        return {
          ...item,
          downloadStatus: 'downloading' as const,
          downloadProgress: prog,
        };
      }
      return item;
    });
  }, [
    activeMainView,
    customPlaylistTracks,
    selectedLibraryPlaylist,
    tracks,
    filteredTracks,
    downloadedTracksMap,
    activeDownloadProgressMap,
  ]);

  const upcomingTrackMemo = React.useMemo(() => {
    const nextIdx = getNextIndex();
    return nextIdx !== null ? queue[nextIdx] : null;
  }, [getNextIndex, queue]);

  const handleToggleRomanizeLyrics = useCallback(() => {
    setSettings((prev) => {
      const currentEnabled = prev.lyrics?.romanize ?? true;
      const next: AppSettings = {
        ...prev,
        lyrics: {
          romanize: !currentEnabled,
          romanizeMode: prev.lyrics?.romanizeMode || 'sub',
        },
      };
      try {
        localStorage.setItem('aura_app_settings', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  // Auto-heal custom playlists that have missing tracks or were imported earlier
  useEffect(() => {
    let isCancelled = false;
    async function healPlaylists() {
      if (!window.electronAPI?.autoHealPlaylist) return;
      for (const pl of customPlaylists) {
        if ((!pl.tracks || pl.tracks.length === 0) && (pl.trackIds.length > 0 || pl.description?.includes('Diimpor'))) {
          try {
            const rawEntries = await window.electronAPI.autoHealPlaylist(pl.name);
            if (isCancelled) return;
            if (rawEntries && rawEntries.length > 0) {
              const healedTracks: Track[] = rawEntries.map((t: any, idx: number) => {
                const ytIdMatch = (t.url || '').match(/(?:v=|\/embed\/|youtu\.be\/|\/v\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
                const ytVideoId = ytIdMatch ? ytIdMatch[1] : null;
                const trackId = ytVideoId || `m3u_${idx}_${encodeURIComponent(t.title || '')}`;
                return {
                  id: trackId,
                  title: t.title || 'Lagu Tanpa Judul',
                  artist: t.artist || 'Unknown Artist',
                  duration: t.duration || 0,
                  sourceType: (t.sourceType || 'm3u') as Track['sourceType'],
                  url: t.url || '',
                  thumbnailUrl: ytVideoId ? `https://i.ytimg.com/vi/${ytVideoId}/hqdefault.jpg` : undefined,
                  preferStudioAudio: true,
                  dateAdded: Date.now(),
                };
              });

              setPlaylistTracks(pl.id, healedTracks);
              addTracks(healedTracks);
            }
          } catch (e) {
            console.warn('Auto-heal failed for playlist:', pl.name, e);
          }
        }
      }
    }

    healPlaylists();
    return () => {
      isCancelled = true;
    };
  }, [customPlaylists, setPlaylistTracks, addTracks]);

  const {
    activeMode: sleepTimerMode,
    startTimer: setSleepTimer,
    cancelTimer: cancelSleepTimer,
    formatCountdown: sleepTimerFormatted,
    handleTrackEnded: handleSleepTrackEnded,
  } = useSleepTimer({
    isPlaying,
    onTimerExpired: () => {
      pause();
    },
    currentVolume: volume,
    onVolumeChange: setVolume,
  });

  // Track consecutive errors to prevent infinite skip loops when completely offline
  const consecutiveErrorsRef = useRef<number>(0);
  const skipTimeoutRef = useRef<number | null>(null);
  const isTransitioningRef = useRef<boolean>(false);
  const playTrackAtIndexRef = useRef<(index: number) => Promise<void>>(async () => {});
  const handleNextRef = useRef<() => void>(() => {});

  const handleNext = useCallback(() => {
    if (isTransitioningRef.current) return;
    handleSleepTrackEnded();
    const nextIdx = getNextIndex();
    if (nextIdx !== null) {
      playTrackAtIndexRef.current(nextIdx);
    } else {
      pause();
    }
  }, [handleSleepTrackEnded, getNextIndex, pause]);
  handleNextRef.current = handleNext;
  handleTrackEndedRef.current = handleNext;

  const handlePrev = useCallback(() => {
    const prevIdx = getPrevIndex();
    if (prevIdx !== null) {
      playTrackAtIndexRef.current(prevIdx);
    }
  }, [getPrevIndex]);

  // Auto-skip handler when a song stream fails or cannot be resolved
  const handlePlaybackFailure = useCallback(
    (errorMsg?: string) => {
      if (consecutiveErrorsRef.current >= 4) {
        console.warn('Terlalu banyak kegagalan beruntun, menghentikan antrean audio');
        setIsBuffering(false);
        pause();
        return;
      }
      consecutiveErrorsRef.current += 1;
      console.warn(
        `Lagu terkendala (${consecutiveErrorsRef.current}/4), otomatis melompat ke lagu berikutnya:`,
        errorMsg
      );

      if (skipTimeoutRef.current) clearTimeout(skipTimeoutRef.current);
      skipTimeoutRef.current = window.setTimeout(() => {
        handleNextRef.current();
      }, 700);
    },
    [pause, setIsBuffering]
  );
  handlePlaybackErrorRef.current = handlePlaybackFailure;

  // Reset crossfade tracking triggers whenever current track index changes
  useEffect(() => {
    hasCrossfadedThisTrackRef.current = false;
    isPrefetchingNextRef.current = false;
  }, [currentTrackIndex]);

  // Track playback logic with high performance direct CDN resolution and prefetching
  const playTrackAtIndex = useCallback(
    async (index: number) => {
      if (index < 0 || index >= queue.length) return;
      const reqId = ++playRequestIdRef.current;
      setCurrentTrackIndex(index);
      setIsBuffering(true);

      const track = queue[index];
      try {
        const playableUrl = await resolvePlayableUrl(track);
        if (reqId !== playRequestIdRef.current) return;

        loadSource(playableUrl);
        await play();
        consecutiveErrorsRef.current = 0;

        // Background pre-fetch next track relative to the newly played track and preload standby deck
        const nextIdx = getNextIndex(index);
        if (nextIdx !== null && nextIdx >= 0 && nextIdx < queue.length) {
          const nextTrack = queue[nextIdx];
          prefetchTrackStream(nextTrack)
            .then((nextUrl) => {
              if (nextUrl) {
                preloadStandbySource(nextUrl);
              }
            })
            .catch(() => {});

          const afterNextIdx = getNextIndex(nextIdx);
          if (afterNextIdx !== null && afterNextIdx >= 0 && afterNextIdx < queue.length) {
            prefetchTrackStream(queue[afterNextIdx]).catch(() => {});
          }
        }
      } catch (err: any) {
        if (reqId !== playRequestIdRef.current) return;
        console.error('Playback failed:', err);
        setIsBuffering(false);
        handlePlaybackFailure(err?.message || 'Gagal memuat URL audio');
      }
    },
    [
      queue,
      setCurrentTrackIndex,
      setIsBuffering,
      resolvePlayableUrl,
      loadSource,
      play,
      getNextIndex,
      prefetchTrackStream,
      preloadStandbySource,
      handlePlaybackFailure,
    ]
  );
  playTrackAtIndexRef.current = playTrackAtIndex;

  // Smooth Crossfade Transition to next/specific track
  const performCrossfadeToTrack = useCallback(
    async (index: number, fadeDuration: number) => {
      if (index < 0 || index >= queue.length || isTransitioningRef.current) return;
      isTransitioningRef.current = true;
      const reqId = ++playRequestIdRef.current;
      const nextTrack = queue[index];

      try {
        const playableUrl = await resolvePlayableUrl(nextTrack);
        if (reqId !== playRequestIdRef.current) return;

        // Perform audio engine dual-deck crossfade
        await crossfadeTo(playableUrl, fadeDuration);

        // Advance track index in React state immediately so UI updates
        setCurrentTrackIndex(index);
        consecutiveErrorsRef.current = 0;

        // Pre-fetch following track for subsequent smooth transitions
        const followingIdx = getNextIndex(index);
        if (followingIdx !== null && followingIdx >= 0 && followingIdx < queue.length) {
          const followingTrack = queue[followingIdx];
          prefetchTrackStream(followingTrack)
            .then((follUrl) => {
              if (follUrl) {
                preloadStandbySource(follUrl);
              }
            })
            .catch(() => {});

          const nextAfterFoll = getNextIndex(followingIdx);
          if (nextAfterFoll !== null && nextAfterFoll >= 0 && nextAfterFoll < queue.length) {
            prefetchTrackStream(queue[nextAfterFoll]).catch(() => {});
          }
        }
      } catch (err) {
        if (reqId !== playRequestIdRef.current) return;
        console.warn('Crossfade transition error, falling back to direct play:', err);
        hasCrossfadedThisTrackRef.current = false;
        playTrackAtIndex(index);
      } finally {
        isTransitioningRef.current = false;
      }
    },
    [
      queue,
      resolvePlayableUrl,
      crossfadeTo,
      setCurrentTrackIndex,
      getNextIndex,
      playTrackAtIndex,
      prefetchTrackStream,
      preloadStandbySource,
    ]
  );

  // Real-time playback progress handler for auto-crossfade triggering
  const handlePlaybackProgress = useCallback(
    (curTime: number, dur: number) => {
      if (!isPlaying || dur <= 0 || !crossfadeSettings.enabled || crossfadeSettings.duration <= 0) {
        return;
      }

      const timeLeft = dur - curTime;
      // Skip if song is very short (< 8s) or already finished
      if (dur < 8 || timeLeft <= 0) return;

      // 1. Pre-fetch / pre-resolve URL 4 seconds before crossfade threshold
      if (timeLeft <= crossfadeSettings.duration + 4 && !isPrefetchingNextRef.current) {
        isPrefetchingNextRef.current = true;
        const nextIdx = getNextIndex();
        if (nextIdx !== null && nextIdx >= 0 && nextIdx < queue.length && nextIdx !== currentTrackIndex) {
          resolvePlayableUrl(queue[nextIdx]).catch(() => {});
        }
      }

      // 2. Trigger auto-crossfade
      if (
        timeLeft <= crossfadeSettings.duration &&
        timeLeft > 0.8 &&
        !hasCrossfadedThisTrackRef.current
      ) {
        const nextIdx = getNextIndex();
        if (
          nextIdx !== null &&
          nextIdx >= 0 &&
          nextIdx < queue.length &&
          nextIdx !== currentTrackIndex
        ) {
          hasCrossfadedThisTrackRef.current = true;
          performCrossfadeToTrack(nextIdx, Math.min(crossfadeSettings.duration, timeLeft));
        }
      }
    },
    [isPlaying, crossfadeSettings, queue, getNextIndex, resolvePlayableUrl, performCrossfadeToTrack, currentTrackIndex]
  );
  handlePlaybackProgressRef.current = handlePlaybackProgress;

  const handleSelectTrack = useCallback(
    async (id: string) => {
      // Determine what list the user is currently interacting with
      const currentList = activeMainView === 'custom_playlist' ? customPlaylistTracks : filteredTracks;
      let idx = currentList.findIndex((t) => t.id === id);
      let targetTrack: Track | undefined;

      if (idx !== -1) {
        targetTrack = currentList[idx];
      } else {
        // Fallback: check in active queue
        const qIdx = queue.findIndex((t) => t.id === id);
        if (qIdx !== -1) {
          idx = qIdx;
          targetTrack = queue[qIdx];
        }
      }

      if (!targetTrack || idx === -1) return;

      // If already playing this track, toggle play/pause
      if (currentTrack?.id === targetTrack.id || (currentTrack?.url && currentTrack.url === targetTrack.url)) {
        togglePlay();
        return;
      }

      // Activate the clicked list as the active queue so subsequent Next/Prev stays inside this list
      const listToPlay = idx < currentList.length && currentList[idx]?.id === targetTrack.id ? currentList : queue;
      const targetIdx = listToPlay.findIndex((t) => t.id === targetTrack!.id);
      const safeIdx = targetIdx !== -1 ? targetIdx : 0;

      playPlaylistAtomic(listToPlay, safeIdx);
      setIsBuffering(true);
      const reqId = ++playRequestIdRef.current;

      try {
        const playableUrl = await resolvePlayableUrl(targetTrack);
        if (reqId !== playRequestIdRef.current) return;
        loadSource(playableUrl);
        await play();

        // Background prefetch next track in this list and preload standby deck
        const nextIdx = safeIdx + 1;
        if (nextIdx < listToPlay.length) {
          const nextTrack = listToPlay[nextIdx];
          prefetchTrackStream(nextTrack)
            .then((nextUrl) => {
              if (nextUrl) {
                preloadStandbySource(nextUrl);
              }
            })
            .catch(() => {});

          if (nextIdx + 1 < listToPlay.length) {
            prefetchTrackStream(listToPlay[nextIdx + 1]).catch(() => {});
          }
        }
      } catch (err) {
        if (reqId !== playRequestIdRef.current) return;
        console.error('Failed to play track:', err);
        setIsBuffering(false);
      }
    },
    [
      activeMainView,
      customPlaylistTracks,
      filteredTracks,
      queue,
      currentTrack,
      togglePlay,
      playPlaylistAtomic,
      setIsBuffering,
      resolvePlayableUrl,
      loadSource,
      play,
      prefetchTrackStream,
      preloadStandbySource,
    ]
  );

  // Play an external track directly from YouTube Music View
  const handlePlayExternalTrack = useCallback(
    async (track: Track) => {
      const reqId = ++playRequestIdRef.current;
      playTrackAtomic(track);
      setIsBuffering(true);

      try {
        const playableUrl = await resolvePlayableUrl(track);
        if (reqId !== playRequestIdRef.current) return;

        if (isPlaying && crossfadeSettings.enabled && crossfadeSettings.duration > 0) {
          await crossfadeTo(playableUrl, 0.6);
        } else {
          loadSource(playableUrl);
          await play();
        }
      } catch (err) {
        if (reqId !== playRequestIdRef.current) return;
        console.error('Failed to play external track:', err);
        setIsBuffering(false);
      }
    },
    [playTrackAtomic, setIsBuffering, resolvePlayableUrl, loadSource, play, isPlaying, crossfadeSettings, crossfadeTo]
  );

  // Global toast feedback system
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  // Play a track next in queue (Putar Berikutnya)
  const handlePlayNext = useCallback(
    (track: Track) => {
      playNextInQueue(track);
      showToast(`"${track.title}" akan diputar berikutnya`);
      prefetchTrackStream(track)
        .then((url) => {
          if (url) preloadStandbySource(url);
        })
        .catch(() => {});
    },
    [playNextInQueue, showToast, prefetchTrackStream, preloadStandbySource]
  );

  // Add tracks to queue with feedback
  const handleAddToQueue = useCallback(
    (tracksToAdd: Track[]) => {
      addToQueue(tracksToAdd);
      if (tracksToAdd.length === 1) {
        showToast(`"${tracksToAdd[0].title}" ditambahkan ke antrean`);
      } else if (tracksToAdd.length > 1) {
        showToast(`${tracksToAdd.length} lagu ditambahkan ke antrean`);
      }
      if (tracksToAdd.length > 0) {
        prefetchTrackStream(tracksToAdd[0])
          .then((url) => {
            if (url) preloadStandbySource(url);
          })
          .catch(() => {});
      }
    },
    [addToQueue, showToast, prefetchTrackStream, preloadStandbySource]
  );

  // Play an entire playlist from YouTube Music View or TrackList
  const handlePlayPlaylist = useCallback(
    async (playlistTracksToPlay: Track[], startIndex: number = 0) => {
      if (!playlistTracksToPlay || playlistTracksToPlay.length === 0) return;
      const safeStart = Math.max(0, Math.min(playlistTracksToPlay.length - 1, startIndex));
      const reqId = ++playRequestIdRef.current;
      playPlaylistAtomic(playlistTracksToPlay, safeStart);
      setIsBuffering(true);

      const targetTrack = playlistTracksToPlay[safeStart];
      try {
        const playableUrl = await resolvePlayableUrl(targetTrack);
        if (reqId !== playRequestIdRef.current) return;

        loadSource(playableUrl);
        await play();

        // Pre-fetch track + 1 and preload standby deck for zero latency continuation
        if (safeStart + 1 < playlistTracksToPlay.length) {
          const nextTrack = playlistTracksToPlay[safeStart + 1];
          prefetchTrackStream(nextTrack)
            .then((nextUrl) => {
              if (nextUrl) {
                preloadStandbySource(nextUrl);
              }
            })
            .catch(() => {});

          if (safeStart + 2 < playlistTracksToPlay.length) {
            prefetchTrackStream(playlistTracksToPlay[safeStart + 2]).catch(() => {});
          }
        }
      } catch (err) {
        if (reqId !== playRequestIdRef.current) return;
        console.error('Failed to play playlist:', err);
        setIsBuffering(false);
      }
    },
    [playPlaylistAtomic, setIsBuffering, resolvePlayableUrl, loadSource, play, prefetchTrackStream, preloadStandbySource]
  );

  // Play an entire playlist shuffled
  const handlePlayPlaylistShuffled = useCallback(
    async (playlistTracksToPlay: Track[]) => {
      if (!playlistTracksToPlay || playlistTracksToPlay.length === 0) return;
      const reqId = ++playRequestIdRef.current;

      const randomIdx = Math.floor(Math.random() * playlistTracksToPlay.length);
      const chosenTrack = playlistTracksToPlay[randomIdx];

      playPlaylistShuffled(playlistTracksToPlay, randomIdx);
      setIsBuffering(true);

      try {
        const playableUrl = await resolvePlayableUrl(chosenTrack);
        if (reqId !== playRequestIdRef.current) return;

        loadSource(playableUrl);
        await play();
      } catch (err) {
        if (reqId !== playRequestIdRef.current) return;
        console.error('Failed to play shuffled playlist:', err);
        setIsBuffering(false);
      }
    },
    [playPlaylistShuffled, setIsBuffering, resolvePlayableUrl, loadSource, play]
  );

  // Start batch download and immediately show them in the playlist / download list
  const handleStartBatchDownload = useCallback(
    (tracksToDownload: Track[]) => {
      const pendingTracks = tracksToDownload.filter(
        (t) => !t.isOffline && t.downloadStatus !== 'completed'
      );
      if (pendingTracks.length === 0) return;

      setTracks((prev) => {
        const existingMap = new Map(prev.map((t) => [t.id, t]));
        const nextList = [...prev];

        for (const t of pendingTracks) {
          if (!existingMap.has(t.id)) {
            nextList.push({
              ...t,
              isOffline: false,
              downloadStatus: 'downloading',
              downloadProgress: 0,
              dateAdded: Date.now(),
            });
          } else {
            const existing = existingMap.get(t.id)!;
            if (!existing.isOffline) {
              const idx = nextList.findIndex((item) => item.id === t.id);
              if (idx !== -1) {
                nextList[idx] = {
                  ...nextList[idx],
                  downloadStatus: 'downloading',
                  downloadProgress: 0,
                };
              }
            }
          }
        }
        return nextList;
      });

      startBatchDownload(pendingTracks);
    },
    [setTracks, startBatchDownload]
  );

  // Remove track from playlist and also delete physical file if downloaded
  const handleRemoveTrack = useCallback(
    (id: string) => {
      removeTrack(id);
      removeDownload(id);
    },
    [removeTrack, removeDownload]
  );

  const handleOpenCreatePlaylistModal = useCallback(
    (initialTracksOrIds?: (string | Track)[], targetTracks?: Track[]) => {
      const ids: string[] = [];
      const objs: Track[] = targetTracks ? [...targetTracks] : [];
      if (initialTracksOrIds) {
        for (const item of initialTracksOrIds) {
          if (typeof item === 'string') {
            ids.push(item);
            const foundInTracks = tracks.find((t) => t.id === item);
            if (foundInTracks && !objs.some((o) => o.id === item)) {
              objs.push(foundInTracks);
            }
          } else if (item && typeof item === 'object') {
            ids.push(item.id);
            if (!objs.some((o) => o.id === item.id)) objs.push(item);
          }
        }
      }
      setPlaylistModalTargetTrackIds(ids);
      setPlaylistModalTargetTracks(objs);
      setPlaylistModalMode('create');
      setIsPlaylistModalOpen(true);
    },
    [tracks]
  );

  const handleOpenAddToPlaylistModal = useCallback(
    (targetItems: (string | Track)[], targetTracks?: Track[]) => {
      const ids: string[] = [];
      const objs: Track[] = targetTracks ? [...targetTracks] : [];
      if (targetItems) {
        for (const item of targetItems) {
          if (typeof item === 'string') {
            ids.push(item);
            const foundInTracks = tracks.find((t) => t.id === item);
            if (foundInTracks && !objs.some((o) => o.id === item)) {
              objs.push(foundInTracks);
            }
          } else if (item && typeof item === 'object') {
            ids.push(item.id);
            if (!objs.some((o) => o.id === item.id)) objs.push(item);
          }
        }
      }
      setPlaylistModalTargetTrackIds(ids);
      setPlaylistModalTargetTracks(objs);
      setPlaylistModalMode('add_to');
      setIsPlaylistModalOpen(true);
    },
    [tracks]
  );

  // When adding tracks directly from YTMusicView
  const handleAddExternalTracksToPlaylist = useCallback(
    (newTracks: Track[]) => {
      addTracks(newTracks);
      setPlaylistModalTargetTrackIds(newTracks.map((t) => t.id));
      setPlaylistModalTargetTracks(newTracks);
      setPlaylistModalMode('add_to');
      setIsPlaylistModalOpen(true);
    },
    [addTracks]
  );

  const handleCreatePlaylist = useCallback(
    (name: string, description?: string, initialTrackIds?: string[], initialTracks?: Track[]) => {
      const trackMap = new Map<string, Track>();
      for (const t of tracks) trackMap.set(t.id, t);
      for (const t of playlistModalTargetTracks) trackMap.set(t.id, t);
      if (initialTracks) {
        for (const t of initialTracks) trackMap.set(t.id, t);
      }

      const resolvedTracks: Track[] = [];
      const ids = initialTrackIds && initialTrackIds.length > 0 
        ? initialTrackIds 
        : (initialTracks || []).map((t) => t.id);

      for (const id of ids) {
        const found = trackMap.get(id);
        if (found) resolvedTracks.push(found);
      }

      if (initialTracks) {
        for (const t of initialTracks) {
          if (!resolvedTracks.some((rt) => rt.id === t.id)) {
            resolvedTracks.push(t);
          }
        }
      }

      if (resolvedTracks.length > 0) {
        addTracks(resolvedTracks);
      }

      const newPlaylist = createPlaylist(name, description, resolvedTracks);
      setActiveCustomPlaylistId(newPlaylist.id);
      setActiveMainView('custom_playlist');
    },
    [createPlaylist, tracks, playlistModalTargetTracks, addTracks]
  );

  const handleImportAsPlaylist = useCallback(
    (
      playlistName: string,
      importedTracks: Track[],
      options: { createAsPlaylist: boolean; preferStudioAudio: boolean }
    ) => {
      const preparedTracks = options.preferStudioAudio
        ? importedTracks.map((t) => ({ ...t, preferStudioAudio: true }))
        : importedTracks;

      addTracks(preparedTracks);

      if (options.createAsPlaylist && playlistName.trim()) {
        const trimmedName = playlistName.trim();
        const existingPl = customPlaylists.find(
          (p) =>
            p.name.toLowerCase() === trimmedName.toLowerCase() ||
            (p.id === activeCustomPlaylistId && (!p.tracks || p.tracks.length === 0))
        );

        if (existingPl) {
          setPlaylistTracks(existingPl.id, preparedTracks);
          setActiveCustomPlaylistId(existingPl.id);
        } else {
          const newPlaylist = createPlaylist(
            trimmedName,
            `Diimpor dari file playlist (${preparedTracks.length} lagu)`,
            preparedTracks
          );
          setActiveCustomPlaylistId(newPlaylist.id);
        }
        setActiveMainView('custom_playlist');
      }
    },
    [
      addTracks,
      createPlaylist,
      setPlaylistTracks,
      customPlaylists,
      activeCustomPlaylistId,
      setActiveCustomPlaylistId,
      setActiveMainView,
    ]
  );

  const handleAddToPlaylist = useCallback(
    (playlistId: string, trackIds: string[], tracksToAdd?: Track[]) => {
      const trackMap = new Map<string, Track>();
      const register = (t: Track) => {
        if (!t || !t.id) return;
        trackMap.set(t.id, t);
        const bare = t.id.replace(/^yt-/, '');
        trackMap.set(bare, t);
        trackMap.set(`yt-${bare}`, t);
        if (t.url) trackMap.set(t.url, t);
      };

      for (const t of tracks) register(t);
      for (const t of playlistModalTargetTracks) register(t);
      if (tracksToAdd) {
        for (const t of tracksToAdd) register(t);
      }

      const trackObjects: Track[] = [];
      for (const id of trackIds) {
        const bare = id.replace(/^yt-/, '');
        let t = trackMap.get(id) || trackMap.get(bare) || trackMap.get(`yt-${bare}`);
        if (!t && tracksToAdd) {
          t = tracksToAdd.find((ta) => ta.id === id || ta.id.replace(/^yt-/, '') === bare);
        }
        if (t) {
          if (!trackObjects.some((o) => o.id === t!.id)) trackObjects.push(t);
        } else {
          // Fallback: construct safe track model so song is NEVER lost
          const isYt = /^[a-zA-Z0-9_-]{11}$/.test(bare);
          const fallbackTrack: Track = {
            id,
            title: 'Lagu Baru',
            artist: 'YouTube Music',
            duration: 180,
            sourceType: isYt ? 'youtube' : 'local',
            url: isYt ? `https://www.youtube.com/watch?v=${bare}` : '',
            thumbnailUrl: isYt ? `https://i.ytimg.com/vi/${bare}/hqdefault.jpg` : undefined,
            isOffline: false,
            dateAdded: Date.now(),
          };
          trackObjects.push(fallbackTrack);
        }
      }

      if (tracksToAdd) {
        for (const t of tracksToAdd) {
          if (!trackObjects.some((o) => o.id === t.id || (t.url && o.url === t.url))) {
            trackObjects.push(t);
          }
        }
      }

      if (trackObjects.length > 0) {
        addTracks(trackObjects);
      }

      addTracksToPlaylist(playlistId, trackIds, trackObjects);
      showToast('Berhasil menambahkan lagu ke playlist');
    },
    [addTracksToPlaylist, tracks, playlistModalTargetTracks, addTracks, showToast]
  );

  const handleDeleteCustomPlaylist = useCallback(
    (id: string) => {
      deletePlaylist(id);
      if (activeCustomPlaylistId === id) {
        setActiveCustomPlaylistId(null);
        setActiveMainView('library');
      }
    },
    [deletePlaylist, activeCustomPlaylistId]
  );

  const handleSelectCustomPlaylist = useCallback((id: string) => {
    setSearchQuery('');
    setSelectedLibraryPlaylist(null);
    setActiveCustomPlaylistId(id);
    setActiveMainView('custom_playlist');
  }, [setSearchQuery]);

  const handleRemoveTrackFromActiveView = useCallback(
    (id: string) => {
      if (activeMainView === 'custom_playlist' && activeCustomPlaylistId) {
        removeTrackFromPlaylist(activeCustomPlaylistId, id);
      } else {
        handleRemoveTrack(id);
      }
    },
    [activeMainView, activeCustomPlaylistId, removeTrackFromPlaylist, handleRemoveTrack]
  );

  const handleRemoveTracksFromActiveView = useCallback(
    (ids: string[]) => {
      if (activeMainView === 'custom_playlist' && activeCustomPlaylistId) {
        removeTracksFromPlaylist(activeCustomPlaylistId, ids);
      } else {
        ids.forEach((id) => handleRemoveTrack(id));
      }
    },
    [activeMainView, activeCustomPlaylistId, removeTracksFromPlaylist, handleRemoveTrack]
  );

  const handleTogglePlay = useCallback(() => {
    if (!currentTrack) {
      if (queue.length > 0) {
        playTrackAtIndex(0);
      } else if (tracks.length > 0) {
        handlePlayPlaylist(tracks, 0);
      }
      return;
    }
    togglePlay();
  }, [currentTrack, queue.length, tracks, playTrackAtIndex, handlePlayPlaylist, togglePlay]);

  // Global Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement?.tagName.toLowerCase();
      if (activeEl === 'input' || activeEl === 'textarea' || activeEl === 'select') {
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seek(Math.min(duration, currentTime + 5));
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seek(Math.max(0, currentTime - 5));
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setVolume(Math.min(1, volume + 0.05));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setVolume(Math.max(0, volume - 0.05));
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        toggleMute();
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        setIsEqualizerOpen((prev) => !prev);
      } else if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault();
        setIsQueueOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleTogglePlay, seek, duration, currentTime, setVolume, volume, toggleMute]);

  // Windows Media Controls (SMTC) & Physical Media Keys
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    if (currentTrack) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album || 'Simple Music',
        artwork: currentTrack.thumbnailUrl
          ? [
              { src: currentTrack.thumbnailUrl, sizes: '96x96', type: 'image/png' },
              { src: currentTrack.thumbnailUrl, sizes: '128x128', type: 'image/png' },
              { src: currentTrack.thumbnailUrl, sizes: '256x256', type: 'image/png' },
              { src: currentTrack.thumbnailUrl, sizes: '512x512', type: 'image/png' },
            ]
          : [],
      });
    }

    navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

    navigator.mediaSession.setActionHandler('play', () => {
      play();
    });
    navigator.mediaSession.setActionHandler('pause', () => {
      pause();
    });
    navigator.mediaSession.setActionHandler('previoustrack', () => {
      handlePrev();
    });
    navigator.mediaSession.setActionHandler('nexttrack', () => {
      handleNext();
    });
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime !== undefined && details.seekTime !== null) {
        seek(details.seekTime);
      }
    });

    return () => {
      try {
        navigator.mediaSession.setActionHandler('play', null);
        navigator.mediaSession.setActionHandler('pause', null);
        navigator.mediaSession.setActionHandler('previoustrack', null);
        navigator.mediaSession.setActionHandler('nexttrack', null);
        navigator.mediaSession.setActionHandler('seekto', null);
      } catch {}
    };
  }, [currentTrack, isPlaying, play, pause, handlePrev, handleNext, seek]);

  // Sync position state with MediaSession
  useEffect(() => {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    if (duration > 0 && isFinite(duration) && isFinite(currentTime)) {
      try {
        navigator.mediaSession.setPositionState({
          duration: duration,
          playbackRate: 1,
          position: Math.min(currentTime, duration),
        });
      } catch {}
    }
  }, [currentTime, duration]);

  // Mini Player State Sync
  useEffect(() => {
    if (window.electronAPI?.sendMiniState) {
      window.electronAPI.sendMiniState({
        currentTrack,
        isPlaying,
        currentTime,
        duration,
      });
    }
  }, [currentTrack, isPlaying, currentTime, duration]);

  // Mini Player Action & Tray Action Listeners
  useEffect(() => {
    const unsubMini = window.electronAPI?.onMiniAction?.((action, payload) => {
      if (action === 'play') play();
      else if (action === 'pause') pause();
      else if (action === 'next') handleNext();
      else if (action === 'prev') handlePrev();
      else if (action === 'seek' && typeof payload === 'number') seek(payload);
    });

    const unsubTray = window.electronAPI?.onTrayAction?.((action) => {
      if (action === 'play-pause') handleTogglePlay();
      else if (action === 'next') handleNext();
      else if (action === 'prev') handlePrev();
    });

    return () => {
      unsubMini?.();
      unsubTray?.();
    };
  }, [play, pause, handleNext, handlePrev, seek, handleTogglePlay]);

  const openImportModalWithTab = (tab: 'youtube' | 'playlist' | 'local' | 'spotify' = 'youtube') => {
    setImportInitialTab(tab);
    setIsImportModalOpen(true);
  };

  // Dynamic Aura Cover Colors & Lighting Opacity
  // Gradasi selalu mengikuti lagu yang sedang diputar (currentTrack), bukan playlist
  const currentTrackCoverUrl = useTrackCover(
    currentTrack?.title || '',
    currentTrack?.artist || '',
    currentTrack?.thumbnailUrl
  );
  const coverColors = useCoverColors(currentTrackCoverUrl || currentTrack?.thumbnailUrl);
  const dynamicLightOpacity = !settings.dynamicLighting.enabled
    ? 0
    : settings.dynamicLighting.intensity === 'subtle'
    ? 0.18
    : settings.dynamicLighting.intensity === 'vibrant'
    ? 0.48
    : 0.32;

  const handleUpdateSettings = useCallback(
    (newSettings: AppSettings) => {
      setSettings(newSettings);
      try {
        localStorage.setItem('aura_app_settings', JSON.stringify(newSettings));
      } catch {}

      if (
        newSettings.audio.crossfadeEnabled !== crossfadeSettings.enabled ||
        newSettings.audio.crossfadeDuration !== crossfadeSettings.duration
      ) {
        updateCrossfadeSettings({
          enabled: newSettings.audio.crossfadeEnabled,
          duration: newSettings.audio.crossfadeDuration,
        });
      }

      if (newSettings.audio.audioProfile) {
        setAudioProfile(newSettings.audio.audioProfile);
      }
      if (typeof newSettings.audio.antiClippingLimiter === 'boolean') {
        setAntiClippingEnabled(newSettings.audio.antiClippingLimiter);
      }
    },
    [crossfadeSettings, updateCrossfadeSettings, setAudioProfile, setAntiClippingEnabled]
  );

  const handleCrossfadeChangeFromEQ = useCallback(
    (newCf: Partial<CrossfadeSettings>) => {
      updateCrossfadeSettings(newCf);
      setSettings((prev) => {
        const next = {
          ...prev,
          audio: {
            ...prev.audio,
            crossfadeEnabled: newCf.enabled !== undefined ? newCf.enabled : prev.audio.crossfadeEnabled,
            crossfadeDuration: newCf.duration !== undefined ? newCf.duration : prev.audio.crossfadeDuration,
          },
        };
        try {
          localStorage.setItem('aura_app_settings', JSON.stringify(next));
        } catch {}
        return next;
      });
    },
    [updateCrossfadeSettings]
  );

  const handleSelectAlbum = (albumData: AlbumData, originQuery?: string) => {
    const q = originQuery !== undefined ? originQuery : (ytSearchQuery || searchQuery);
    setNavHistory((prev) => [
      ...prev,
      {
        page: desktopNavPage,
        mainView: activeMainView,
        album: selectedAlbum,
        artist: selectedArtist,
        query: q,
      },
    ]);
    setSelectedAlbum(albumData);
    setDesktopNavPage('album');
  };

  const handleSelectArtist = (
    artistName: string,
    artistBrowseId?: string,
    thumbnailUrl?: string,
    originQuery?: string
  ) => {
    const q = originQuery !== undefined ? originQuery : (ytSearchQuery || searchQuery);
    setNavHistory((prev) => [
      ...prev,
      {
        page: desktopNavPage,
        mainView: activeMainView,
        album: selectedAlbum,
        artist: selectedArtist,
        query: q,
      },
    ]);
    setSelectedArtist({ name: artistName, browseId: artistBrowseId, thumbnailUrl });
    setDesktopNavPage('artist');
  };

  const handleHistoryBack = () => {
    if (navHistory.length > 0) {
      const prev = navHistory[navHistory.length - 1];
      setNavHistory((h) => h.slice(0, -1));
      setDesktopNavPage(prev.page);
      setActiveMainView(prev.mainView);
      if (prev.album !== undefined) setSelectedAlbum(prev.album);
      if (prev.artist !== undefined) setSelectedArtist(prev.artist);
      if (prev.query !== undefined) {
        setYtSearchQuery(prev.query);
        setSearchQuery(prev.query);
      }
      return;
    }

    if (desktopNavPage === 'album' || desktopNavPage === 'artist') {
      setSelectedAlbum(null);
      setSelectedArtist(null);
      setDesktopNavPage('search');
    } else if (desktopNavPage !== 'foryou') {
      setActiveCustomPlaylistId(null);
      setDesktopNavPage('foryou');
      setActiveMainView('ytmusic');
    } else if (activeMainView === 'custom_playlist') {
      setActiveCustomPlaylistId(null);
      setActiveMainView('library');
      setSelectedLibraryPlaylist(null);
    } else if (activeMainView === 'library' && selectedLibraryPlaylist !== null) {
      setSelectedLibraryPlaylist(null);
    }
  };

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden bg-[#000000] text-[#FFFFFF] font-sans select-none relative ${settings.theme === 'light' ? 'theme-light' : ''}`}>
      {/* Upper Area: Sidebar + Main Content Viewport + Right Panel (Flex-1) */}
      <div className="flex-1 flex overflow-hidden relative min-h-0">
        {/* 1. Left Navigation Sidebar (Apple Music Desktop Style) */}
      <Sidebar
        navPage={desktopNavPage}
        onSelectNavPage={(page) => {
          setActiveCustomPlaylistId(null);
          setDesktopNavPage(page);
          if (page === 'foryou') {
            setActiveMainView('ytmusic');
          } else if (page === 'search') {
            setActiveMainView('ytmusic');
            setYtSubTab('search');
          } else if (page === 'songs') {
            setActiveMainView('library');
            setSelectedLibraryPlaylist('all');
            setFilter('all');
          } else if (page === 'library') {
            setActiveMainView('library');
            setSelectedLibraryPlaylist(null);
          } else if (page === 'liked') {
            setActiveMainView('ytmusic');
            setYtSubTab('liked');
          } else if (page === 'offline') {
            setActiveMainView('library');
            setSelectedLibraryPlaylist('offline');
            setFilter('offline');
          }
        }}
        activeCustomPlaylistId={activeCustomPlaylistId}
        onSelectCustomPlaylist={(id) => {
          handleSelectCustomPlaylist(id);
          setDesktopNavPage('songs');
        }}
        customPlaylists={customPlaylists}
        onOpenCreatePlaylist={() => handleOpenCreatePlaylistModal()}
        onDeleteCustomPlaylist={handleDeleteCustomPlaylist}
        tracksCount={tracks.length}
        offlineCount={tracks.filter((t) => t.isOffline || t.sourceType === 'local').length}
      />

      {/* 2. Main Right Column: TopBar + Content Area */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0 bg-[#000000]">
        {/* Global Top Header Bar with Navigation Capsule, Search Bar & Window Controls */}
        <TopBar
          activeView={activeMainView}
          navPage={desktopNavPage}
          onSelectNavPage={setDesktopNavPage}
          searchQuery={activeMainView === 'ytmusic' ? ytSearchQuery : searchQuery}
          onSearchChange={(q) => {
            if (activeMainView === 'ytmusic') {
              setYtSearchQuery(q);
            } else {
              setSearchQuery(q);
            }
          }}
          onSearchSubmit={(query) => {
            const trimmed = query.trim();
            if (trimmed) {
              setYtSearchQuery(trimmed);
              setDesktopNavPage('search');
            }
          }}
          userProfile={userProfile}
          onOpenAuthModal={() => setIsAuthModalOpen(true)}
          onOpenSettings={() => setIsSettingsModalOpen(true)}
          onOpenEqualizer={() => setIsEqualizerOpen(true)}
          onOpenSyncQr={() => setIsGlobalSyncQrOpen(true)}
          canGoBack={Boolean(
            navHistory.length > 0 ||
            desktopNavPage !== 'foryou' ||
            activeMainView === 'custom_playlist' ||
            (activeMainView === 'library' && selectedLibraryPlaylist !== null)
          )}
          onHistoryBack={handleHistoryBack}
          titleOverride={
            desktopNavPage === 'album'
              ? selectedAlbum?.title || 'Album'
              : desktopNavPage === 'artist'
              ? selectedArtist?.name || 'Artis'
              : activeMainView === 'custom_playlist'
              ? activeCustomPlaylist?.name || 'Playlist'
              : activeMainView === 'library' && selectedLibraryPlaylist === 'all'
              ? 'Semua Lagu'
              : activeMainView === 'library' && selectedLibraryPlaylist === 'offline'
              ? 'Tersimpan Offline'
              : undefined
          }
        />

        {/* Playback Error Toast Alert */}
        {playbackError && (
          <div className="fixed top-16 right-5 z-50 flex items-center gap-3 bg-[#18181B] text-[#FFFFFF] px-4 py-3 rounded-2xl shadow-2xl animate-in fade-in slide-in-from-top duration-200 max-w-md">
            <AlertCircle size={18} className="text-[#E05252] flex-shrink-0" />
            <div className="text-xs min-w-0 flex-1">
              <p className="font-semibold text-white">Gagal Memutar Lagu</p>
              <p className="text-[#8E8E93] text-[11px] truncate mt-0.5">{playbackError}</p>
            </div>
            <button
              onClick={clearPlaybackError}
              className="p-1.5 hover:bg-white/10 rounded-lg text-[#8E8E93] hover:text-white transition-colors flex-shrink-0 cursor-pointer"
              title="Tutup Pesan"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* Hidden Dual-Deck Audio Elements with CORS enabled */}
        <audio ref={audioRefA} crossOrigin="anonymous" preload="auto" />
        <audio ref={audioRefB} crossOrigin="anonymous" preload="auto" />

        {/* Canvas Body: Edge-to-Edge Pure Monolith Layout (Matching Figma Desktop) */}
        <div className="flex-1 flex overflow-hidden relative min-h-0 bg-[#000000]">
          {/* Main Content Viewport */}
          <div className="flex-1 h-full overflow-hidden flex flex-col relative min-w-0">
            <div className="flex flex-1 overflow-hidden relative">
              <div className="flex-1 overflow-hidden relative flex flex-col">
                {desktopNavPage === 'album' && selectedAlbum ? (
                  <DesktopAlbumView
                    album={selectedAlbum}
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    onBack={handleHistoryBack}
                    onPlayTrack={handlePlayExternalTrack}
                    onPlayAll={(albumTracks, startIndex) => {
                      handlePlayPlaylist(albumTracks, startIndex);
                    }}
                    onShuffle={(albumTracks) => {
                      handlePlayPlaylistShuffled(albumTracks);
                    }}
                    onSelectArtist={(artistName, artistId) => {
                      handleSelectArtist(artistName, artistId);
                    }}
                    onSelectAlbum={handleSelectAlbum}
                    onStartDownload={startDownload}
                    onDownloadBatch={handleStartBatchDownload}
                    onOpenAddToPlaylistModal={handleOpenAddToPlaylistModal}
                    onPlayNext={handlePlayNext}
                    onAddTracksToQueue={handleAddToQueue}
                  />
                ) : desktopNavPage === 'artist' && selectedArtist ? (
                  <DesktopArtistView
                    artistName={selectedArtist.name}
                    artistBrowseId={selectedArtist.browseId}
                    artistThumbnailUrl={selectedArtist.thumbnailUrl}
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    onBack={handleHistoryBack}
                    onPlayTrack={handlePlayExternalTrack}
                    onPlayAll={(artistTracks, startIndex) => {
                      handlePlayPlaylist(artistTracks, startIndex);
                    }}
                    onSelectAlbum={handleSelectAlbum}
                    onSelectArtist={(name, browseId, thumb) => {
                      handleSelectArtist(name, browseId, thumb);
                    }}
                    onStartDownload={startDownload}
                    onOpenAddToPlaylistModal={handleOpenAddToPlaylistModal}
                    onPlayNext={handlePlayNext}
                    onAddTracksToQueue={handleAddToQueue}
                  />
                ) : desktopNavPage === 'search' ? (
                  <DesktopSearchView
                    initialQuery={ytSearchQuery || searchQuery}
                    onQueryChange={(q) => {
                      setYtSearchQuery(q);
                      setSearchQuery(q);
                    }}
                    onPlayTrack={handlePlayExternalTrack}
                    onPlayPlaylist={handlePlayPlaylist}
                    onStartDownload={startDownload}
                    onSelectAlbum={(alb, originQ) => handleSelectAlbum(alb, originQ)}
                    onSelectArtist={(name, browseId, thumb, originQ) =>
                      handleSelectArtist(name, browseId, thumb, originQ)
                    }
                    onOpenAddToPlaylistModal={handleOpenAddToPlaylistModal}
                    onPlayNext={handlePlayNext}
                    onAddTracksToQueue={handleAddToQueue}
                  />
                ) : desktopNavPage === 'foryou' ? (
                  <ForYouHomeView
                    tracks={tracks}
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    onPlayTrack={handlePlayExternalTrack}
                    onPlayPlaylist={handlePlayPlaylist}
                    onStartDownload={startDownload}
                    onSelectAlbum={handleSelectAlbum}
                    onSelectArtist={handleSelectArtist}
                    onOpenAddToPlaylistModal={handleOpenAddToPlaylistModal}
                    onPlayNext={handlePlayNext}
                    onAddTracksToQueue={handleAddToQueue}
                    onNavigateToSongs={() => {
                      setDesktopNavPage('songs');
                      setActiveMainView('library');
                      setSelectedLibraryPlaylist('all');
                      setFilter('all');
                    }}
                    onNavigateToStage={() => {
                      setActiveMainView('stage');
                    }}
                    onOpenEqualizer={() => setIsEqualizerOpen(true)}
                    activeSubTab={forYouSubTab}
                    onSelectSubTab={(tab) => {
                      setForYouSubTab(tab);
                      if (tab === 'radio' || tab === 'videos') {
                        setActiveMainView('stage');
                      } else if (tab === 'spatial') {
                        setIsEqualizerOpen(true);
                      }
                    }}
                    customPlaylists={customPlaylists}
                  />
                ) : activeMainView === 'stage' ? (
                  <LiveStageView
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    onTogglePlay={handleTogglePlay}
                    onNext={handleNext}
                    onPrev={handlePrev}
                    analyserNode={analyserRef.current}
                    upcomingTrack={(() => {
                      const nextIdx = getNextIndex();
                      return nextIdx !== null ? queue[nextIdx] : null;
                    })()}
                    onOpenEqualizer={() => setIsEqualizerOpen(true)}
                    onOpenQueue={() => setIsQueueOpen(true)}
                    onStartDownload={startDownload}
                    onOpenAddToPlaylist={(t) => handleOpenAddToPlaylistModal([t.id], [t])}
                  />
                ) : desktopNavPage === 'library' && selectedLibraryPlaylist === null ? (
                  <LibraryGridView
                    tracks={tracks}
                    customPlaylists={customPlaylists}
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    onSelectPlaylist={(plId) => {
                      if (plId === 'all') {
                        setSelectedLibraryPlaylist('all');
                        setFilter('all');
                        setDesktopNavPage('songs');
                      } else if (plId === 'offline') {
                        setSelectedLibraryPlaylist('offline');
                        setFilter('offline');
                        setDesktopNavPage('songs');
                      } else {
                        handleSelectCustomPlaylist(plId);
                        setDesktopNavPage('songs');
                      }
                    }}
                    onPlayPlaylist={handlePlayPlaylist}
                    onOpenCreatePlaylist={() => handleOpenCreatePlaylistModal()}
                    onOpenImportModal={openImportModalWithTab}
                    onDeleteCustomPlaylist={handleDeleteCustomPlaylist}
                    searchQuery={searchQuery}
                  />
                ) : desktopNavPage === 'songs' || activeMainView === 'custom_playlist' || selectedLibraryPlaylist !== null ? (
                  <TrackList
                    tracks={displayedTrackListTracks}
                    batchProgress={batchProgress}
                    currentTrack={currentTrack}
                    isPlaying={isPlaying}
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    onSelectTrack={handleSelectTrack}
                    onPlayPlaylist={handlePlayPlaylist}
                    onPlayShuffled={handlePlayPlaylistShuffled}
                    onPlayNext={handlePlayNext}
                    onRemoveTrack={handleRemoveTrackFromActiveView}
                    onRemoveTracks={handleRemoveTracksFromActiveView}
                    onStartDownload={startDownload}
                    onDownloadBatch={handleStartBatchDownload}
                    onAddTracksToQueue={handleAddToQueue}
                    onOpenImportModal={openImportModalWithTab}
                    currentFilter={selectedLibraryPlaylist === 'offline' ? 'offline' : filter}
                    customPlaylist={activeCustomPlaylist}
                    onDeleteCustomPlaylist={handleDeleteCustomPlaylist}
                    onOpenAddToPlaylistModal={handleOpenAddToPlaylistModal}
                    onBackToLibrary={() => {
                      setDesktopNavPage('foryou');
                      setActiveMainView('ytmusic');
                    }}
                    onNavigateToDiscover={() => {
                      setDesktopNavPage('foryou');
                      setActiveMainView('ytmusic');
                    }}
                    onNavigateToHome={() => {
                      setDesktopNavPage('foryou');
                      setActiveMainView('ytmusic');
                    }}
                    dynamicLighting={settings.dynamicLighting}
                  />
                ) : (
                  <YTMusicView
                    userProfile={userProfile}
                    onOpenAuthModal={() => setIsAuthModalOpen(true)}
                    onPlayTrack={handlePlayExternalTrack}
                    onPlayPlaylist={handlePlayPlaylist}
                    onPlayShuffled={handlePlayPlaylistShuffled}
                    onPlayNext={handlePlayNext}
                    onAddTracksToQueue={handleAddToQueue}
                    onStartDownload={startDownload}
                    onDownloadBatch={handleStartBatchDownload}
                    onOpenAddToPlaylistModal={handleAddExternalTracksToPlaylist}
                    activeTab={ytSubTab}
                    onTabChange={setYtSubTab}
                    externalSearchQuery={ytSearchQuery}
                    onExternalSearchChange={setYtSearchQuery}
                    customPlaylists={customPlaylists}
                    libraryTracks={tracks}
                    listeningHistory={listeningHistory}
                    onSelectCustomPlaylist={handleSelectCustomPlaylist}
                    onViewChange={setActiveMainView}
                    dynamicLighting={settings.dynamicLighting}
                    activeColor={coverColors.primary}
                  />
                )}
              </div>

              {/* Right Sidebar Overview Panel (Optional / Toggleable) */}
              {isOverviewOpen && (
                <PlaylistOverviewPanel
                  currentTrack={currentTrack}
                  activePlaylistTitle={
                    activeMainView === 'custom_playlist' && activeCustomPlaylist
                      ? activeCustomPlaylist.name
                      : activeMainView === 'library'
                      ? 'Koleksi Library'
                      : 'YouTube Music'
                  }
                  userProfile={userProfile}
                  isOpen={true}
                  onClose={() => setIsOverviewOpen(false)}
                  trackCount={queue.length > 0 ? queue.length : tracks.length}
                  dynamicLighting={settings.dynamicLighting}
                  upcomingTrack={upcomingTrackMemo}
                  queue={queue}
                  currentTrackIndex={currentTrackIndex}
                  onSelectTrackIndex={(idx) => playTrackAtIndex(idx)}
                  onPlayUpcoming={handleNext}
                  onOpenQueue={() => setIsQueueOpen(true)}
                  liveDuration={duration}
                  onStartDownload={startDownload}
                  onOpenAddToPlaylistModal={() => {
                    if (currentTrack) handleOpenAddToPlaylistModal([currentTrack.id], [currentTrack]);
                  }}
                  onNavigateToArtist={(artist) => {
                    handleSelectArtist(artist);
                  }}
                  isPlaying={isPlaying}
                  onTogglePlay={handleTogglePlay}
                  onNext={handleNext}
                  onPrev={handlePrev}
                  currentTime={currentTime}
                  duration={duration}
                  onSeek={seek}
                  isShuffle={isShuffle}
                  onToggleShuffle={toggleShuffle}
                  onToggleFullscreen={() => setIsFullscreenPlayerOpen(true)}
                  romanizeLyrics={settings.lyrics?.romanize ?? true}
                  romanizeMode={settings.lyrics?.romanizeMode || 'sub'}
                  miniLyricAnimation={settings.lyrics?.miniAnimation || 'slide_up'}
                  fullLyricAnimation={settings.lyrics?.fullAnimation || 'kinetic_scale'}
                  onToggleRomanize={handleToggleRomanizeLyrics}
                />
              )}
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* 2. Bottom Static Player Bar (Spotify Desktop Style) */}
      {!isFullscreenPlayerOpen && (
        <PlayerBar
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          isBuffering={isBuffering}
          currentTime={currentTime}
          duration={duration}
          bufferedTime={bufferedTime}
          volume={volume}
          isMuted={isMuted}
          isShuffle={isShuffle}
          repeatMode={repeatMode}
          isEqualizerOpen={isEqualizerOpen}
          isQueueOpen={isQueueOpen}
          sleepTimerActive={Boolean(sleepTimerMode)}
          sleepTimerFormatted={sleepTimerFormatted()}
          onSetSleepTimer={setSleepTimer}
          onCancelSleepTimer={cancelSleepTimer}
          onToggleMiniPlayer={() => {
            if (window.electronAPI?.openMiniPlayer) {
              window.electronAPI.openMiniPlayer();
            }
          }}
          onTogglePlay={handleTogglePlay}
          onNext={handleNext}
          onPrev={handlePrev}
          onSeek={seek}
          onVolumeChange={setVolume}
          onToggleMute={toggleMute}
          onToggleShuffle={toggleShuffle}
          onToggleRepeat={toggleRepeat}
          onToggleEqualizer={() => setIsEqualizerOpen((prev) => !prev)}
          onToggleQueue={() => setIsQueueOpen((prev) => !prev)}
          isOverviewOpen={isOverviewOpen}
          onToggleOverview={() => {
            // Toggles fullscreen player or sidebar player
            setIsOverviewOpen((prev) => !prev);
          }}
          onSelectArtist={(artist) => handleSelectArtist(artist)}
          onStartDownload={startDownload}
        />
      )}

      {/* Fullscreen Karaoke Player matching Figma Node 5246:34440 */}
      {isFullscreenPlayerOpen && (
        <FullscreenPlayer
          currentTrack={currentTrack}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          onTogglePlay={handleTogglePlay}
          onNext={handleNext}
          onPrev={handlePrev}
          onSeek={seek}
          isShuffle={isShuffle}
          onToggleShuffle={toggleShuffle}
          onClose={() => setIsFullscreenPlayerOpen(false)}
          queue={queue}
          onSelectTrack={(t) => handleSelectTrack(t.id)}
          romanizeLyrics={settings.lyrics?.romanize ?? true}
          romanizeMode={settings.lyrics?.romanizeMode || 'sub'}
          fullLyricAnimation={settings.lyrics?.fullAnimation || 'kinetic_scale'}
          onToggleRomanize={handleToggleRomanizeLyrics}
        />
      )}

      {/* Slide-out Queue Drawer */}
      <QueueDrawer
        isOpen={isQueueOpen}
        onClose={() => setIsQueueOpen(false)}
        tracks={queue}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        onSelectTrack={handleSelectTrack}
        onRemoveTrack={removeFromQueue}
        onClearQueue={clearQueue}
        onStartDownload={startDownload}
      />

      {/* 8-Band Equalizer Drawer */}
      <Equalizer
        isOpen={isEqualizerOpen}
        onClose={() => setIsEqualizerOpen(false)}
        bands={bands}
        currentPreset={currentPreset}
        onBandChange={setBandGain}
        onPresetSelect={applyPreset}
        onReset={resetEQ}
        analyserNode={analyserRef.current}
        isPlaying={isPlaying}
        crossfadeSettings={crossfadeSettings}
        onCrossfadeChange={handleCrossfadeChangeFromEQ}
      />

      {/* Floating Batch Download Progress Pill */}
      {batchProgress && (
        <div className="fixed bottom-28 right-8 z-40 bg-[#18181B]/95 text-white px-4 py-3 rounded-[16px] shadow-2xl backdrop-blur-xl flex items-center gap-3.5 max-w-sm animate-in fade-in slide-in-from-bottom duration-200">
          <div className="w-9 h-9 rounded-[10px] bg-white/10 flex items-center justify-center flex-shrink-0 text-white">
            <Download size={17} className={batchProgress.active ? 'animate-bounce text-white' : ''} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold text-white truncate">
                {batchProgress.active ? 'Mengunduh Playlist...' : 'Unduhan Selesai'}
              </span>
              <span className="text-[#8E8E93] font-mono text-[11px] ml-2 flex-shrink-0">
                {batchProgress.completed}/{batchProgress.total} ({batchProgress.overallPercent}%)
              </span>
            </div>
            <div className="w-full bg-[#242428] h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-white h-full transition-all duration-300 rounded-full"
                style={{ width: `${batchProgress.overallPercent}%` }}
              />
            </div>
            {batchProgress.currentTitle && (
              <p className="text-[10px] text-[#8E8E93] truncate mt-1">
                {batchProgress.currentTitle}
              </p>
            )}
          </div>
          {batchProgress.active && (
            <button
              onClick={cancelBatchDownload}
              className="p-1.5 hover:bg-white/10 text-[#8E8E93] hover:text-white rounded-[6px] transition-colors flex-shrink-0 cursor-pointer"
              title="Batalkan Unduhan"
            >
              <X size={15} />
            </button>
          )}
        </div>
      )}

      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 z-50 bg-[#18181B]/95 text-white px-5 py-2.5 rounded-full shadow-2xl backdrop-blur-xl flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom duration-200 pointer-events-none">
          <CheckCircle2 size={16} className="text-[#8E8E93] flex-shrink-0" />
          <span className="text-xs font-semibold text-white">{toastMessage}</span>
        </div>
      )}

      {/* Import Modal */}
      <ImportModal
        isOpen={isImportModalOpen}
        initialTab={importInitialTab}
        onClose={() => setIsImportModalOpen(false)}
        onAddTracks={addTracks}
        onImportAsPlaylist={handleImportAsPlaylist}
        onStartDownload={startDownload}
      />

      {/* Auth Modal for Local Account */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        userProfile={userProfile}
        onProfileUpdated={setUserProfile}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        userProfile={userProfile}
        onOpenAuthModal={() => {
          setIsSettingsModalOpen(false);
          setIsAuthModalOpen(true);
        }}
        onOpenEqualizer={() => {
          setIsSettingsModalOpen(false);
          setIsEqualizerOpen(true);
        }}
        previewColors={{ primary: coverColors.primary, secondary: coverColors.secondary }}
        audioSampleRate={audioSampleRate}
        activeStreamInfo={activeStreamInfo}
      />

      {/* Custom Playlist Modal */}
      <PlaylistModal
        isOpen={isPlaylistModalOpen}
        onClose={() => setIsPlaylistModalOpen(false)}
        playlists={customPlaylists}
        onCreatePlaylist={handleCreatePlaylist}
        onAddToPlaylist={handleAddToPlaylist}
        selectedTrackIds={playlistModalTargetTrackIds}
        selectedTracks={playlistModalTargetTracks}
        initialMode={playlistModalMode}
      />

      {/* Direct Global Sync QR Modal */}
      <SyncQrModal
        isOpen={isGlobalSyncQrOpen}
        onClose={() => setIsGlobalSyncQrOpen(false)}
      />
    </div>
  );
}
export default App;
