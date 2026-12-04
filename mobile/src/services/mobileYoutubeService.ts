import { YTMusicTrackItem, Track } from '../types/music';
import { MobileAudioCache } from './mobileAudioCache';
import { ApiClient, HomeFeedData, ArtistDetail, VideoItem } from './apiClient';
import { Innertube, ClientType } from 'youtubei.js/web';

export class MobileYoutubeService {
  private static cache = new Map<string, { timestamp: number; tracks: YTMusicTrackItem[] }>();
  private static streamCache = new Map<string, { url: string; expiresAt: number }>();
  private static albumCache = new Map<string, { timestamp: number; detail: any }>();
  private static pendingResolutions = new Map<string, Promise<string>>();

  private static visionClientPromise: Promise<Innertube> | null = null;
  private static iosClientPromise: Promise<Innertube> | null = null;
  private static vrClientPromise: Promise<Innertube> | null = null;

  public static async getVisionClient(): Promise<Innertube> {
    if (!this.visionClientPromise) {
      this.visionClientPromise = Innertube.create({ client_type: ClientType.VISIONOS });
    }
    return this.visionClientPromise;
  }

  public static async getIosClient(): Promise<Innertube> {
    if (!this.iosClientPromise) {
      this.iosClientPromise = Innertube.create({ client_type: ClientType.IOS });
    }
    return this.iosClientPromise;
  }

  public static async getVrClient(): Promise<Innertube> {
    if (!this.vrClientPromise) {
      this.vrClientPromise = Innertube.create({ client_type: ClientType.ANDROID_VR });
    }
    return this.vrClientPromise;
  }

  public static async getInnertube(): Promise<Innertube> {
    return this.getVisionClient();
  }

  public static extractVideoId(url: string): string | null {
    if (!url) return null;
    const trimmed = url.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(/(?:v=|\/shorts\/|\/embed\/|youtu\.be\/|\/v\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  }

  /**
   * Optimize and upgrade thumbnail URLs so they load crisp HD without letterboxing on mobile
   */
  public static cleanThumbnailUrl(url: string, videoId?: string): string {
    if (!url) {
      return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';
    }

    // Google User Content (YouTube Music high quality crisp square thumbnails)
    if (url.includes('googleusercontent.com')) {
      if (/=w\d+-h\d+[^?#]*/.test(url)) {
        return url.replace(/=w\d+-h\d+[^?#]*/, '=w544-h544-l90-rj');
      }
      if (/=s\d+[^?#]*/.test(url)) {
        return url.replace(/=s\d+[^?#]*/, '=s544-c');
      }
      return `${url}=w544-h544-l90-rj`;
    }

    // Standard YouTube CDN - upgrade mqdefault to hqdefault
    if (url.includes('i.ytimg.com')) {
      if (url.includes('mqdefault.jpg') || (url.includes('default.jpg') && !url.includes('hqdefault.jpg') && !url.includes('maxresdefault.jpg'))) {
        return url.replace(/(?:default|mqdefault|sddefault)\.jpg/, 'hqdefault.jpg');
      }
    }

    return url;
  }

  /**
   * Safely extracts the highest-resolution thumbnail URL from any Innertube item structure
   */
  public static extractThumbnailUrl(item: any, videoId?: string): string {
    if (!item) return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : '';

    const list = Array.isArray(item?.thumbnail?.contents)
      ? item.thumbnail.contents
      : Array.isArray(item?.thumbnails)
      ? item.thumbnails
      : Array.isArray(item?.thumbnail)
      ? item.thumbnail
      : Array.isArray(item?.header?.thumbnail?.contents)
      ? item.header.thumbnail.contents
      : [];

    let rawUrl = '';
    if (list.length > 0) {
      // Pick highest resolution available (typically the last element)
      rawUrl = list[list.length - 1]?.url || list[0]?.url || '';
    } else if (typeof item === 'string') {
      rawUrl = item;
    } else if (typeof item?.url === 'string') {
      rawUrl = item.url;
    }

    return this.cleanThumbnailUrl(rawUrl, videoId);
  }

  /**
   * Robust multi-tier extraction of artist name from any YouTube / Innertube music item.
   * Never falls back to a literal generic string like 'Artis'.
   */
  public static extractArtist(item: any, fallbackQuery?: string): string {
    if (!item) return fallbackQuery?.trim() || 'YouTube Music';

    // 1. Direct artists array from Innertube MusicResponsiveListItem
    if (Array.isArray(item.artists) && item.artists.length > 0) {
      const a = item.artists[0];
      const name = typeof a === 'string' ? a : (a?.name || a?.text);
      if (name && typeof name === 'string' && name.trim() && name.trim().toLowerCase() !== 'artis') {
        return name.trim();
      }
    }

    // 2. Direct author object
    if (item.author) {
      const name = typeof item.author === 'string' ? item.author : (item.author?.name || item.author?.text);
      if (name && typeof name === 'string' && name.trim() && name.trim().toLowerCase() !== 'artis') {
        return name.trim();
      }
    }

    // 3. Authors array (common on video items)
    if (Array.isArray(item.authors) && item.authors.length > 0) {
      const a = item.authors[0];
      const name = typeof a === 'string' ? a : (a?.name || a?.text);
      if (name && typeof name === 'string' && name.trim() && name.trim().toLowerCase() !== 'artis') {
        return name.trim();
      }
    }

    // 4. Flex Columns inspection (Innertube MusicResponsiveListItem column 1 holds artist/album/duration)
    const flexCols = item.flex_columns || item.flexColumns || [];
    if (flexCols.length > 1) {
      const col1 = flexCols[1];
      const titleObj = col1?.title || col1?.musicResponsiveListItemFlexColumnRenderer?.text;

      // 4a. Check structured text runs
      const runs = titleObj?.runs;
      if (Array.isArray(runs) && runs.length > 0) {
        for (const r of runs) {
          const txt = (r.text || '').trim();
          if (!txt || txt === '•' || txt === '&' || txt === '/' || /^\d+(?::[0-5]\d)+$/.test(txt) || /views|plays|putar|tayang/i.test(txt)) {
            continue;
          }
          if (txt.toLowerCase() !== 'artis') {
            return txt;
          }
        }
      }

      // 4b. Check plain string with bullet delimiters (e.g. "Toby Fox • UNDERTALE • 0:57")
      const fullText = titleObj?.text || (typeof titleObj === 'string' ? titleObj : '');
      if (fullText && fullText.includes('•')) {
        const parts = fullText.split('•').map((p: string) => p.trim()).filter(Boolean);
        const cleanParts = parts.filter((p: string) => !/^(album|single|ep|koleksi|compilation)$/i.test(p) && !/^\d+(?::[0-5]\d)+$/.test(p) && !/^\d{4}$/.test(p));
        if (cleanParts[0] && cleanParts[0].toLowerCase() !== 'artis') {
          return cleanParts[0];
        }
      }
    }

    // 5. Subtitle property (e.g. Invidious or WebRemix item)
    if (item.subtitle) {
      if (Array.isArray(item.subtitle.runs)) {
        for (const r of item.subtitle.runs) {
          const txt = (r.text || '').trim();
          if (txt && txt !== '•' && !/^\d+(?::[0-5]\d)+$/.test(txt) && txt.toLowerCase() !== 'artis') {
            return txt;
          }
        }
      }
      const subText = typeof item.subtitle === 'string' ? item.subtitle : (item.subtitle?.text || '');
      if (subText && subText.includes('•')) {
        const parts = subText.split('•').map((p: string) => p.trim()).filter(Boolean);
        if (parts[0] && parts[0].toLowerCase() !== 'artis') {
          return parts[0];
        }
      }
    }

    // 6. Check if title is formatted as "Artist - Title"
    const rawTitle = typeof item.title === 'string' ? item.title : (item.title?.text || '');
    if (rawTitle && rawTitle.includes(' - ')) {
      const parts = rawTitle.split(' - ');
      if (parts[0] && parts[0].trim().length > 1 && parts[0].trim().toLowerCase() !== 'artis') {
        return parts[0].trim();
      }
    }

    // 7. Contextual search query fallback (e.g. user searched "toby fox")
    if (fallbackQuery && fallbackQuery.trim()) {
      return fallbackQuery.trim();
    }

    return 'YouTube Music';
  }

  /**
   * Unified Search for client-side standalone mode:
   * Returns songs, real albums, and real artists.
   */
  public static async searchAll(query: string): Promise<{
    songs: Track[];
    albums: { id: string; title: string; artist: string; year?: string; thumbnailUrl: string }[];
    artists: { id: string; name: string; subscribers?: string; thumbnailUrl: string }[];
  }> {
    const q = query.trim();
    if (!q) {
      return { songs: [], albums: [], artists: [] };
    }

    // 1. Try Backend Server if reachable
    try {
      const isServerLive = await ApiClient.isServerAvailable();
      if (isServerLive) {
        const backendData = await ApiClient.searchAll(q);
        if (backendData && (backendData.songs.length > 0 || backendData.albums.length > 0)) {
          return backendData;
        }
      }
    } catch {}

    // 2. Client-Side Standalone Innertube Search (parallel songs, albums, artists)
    try {
      const yt = await this.getInnertube();
      const [songsRes, albumsRes, artistsRes] = await Promise.allSettled([
        yt.music.search(q, { type: 'song' }),
        yt.music.search(q, { type: 'album' }),
        yt.music.search(q, { type: 'artist' }),
      ]);

      const songs: Track[] = [];
      if (songsRes.status === 'fulfilled') {
        const rawSongs = (songsRes.value.songs?.contents || []) as any[];
        for (const it of rawSongs) {
          if (!it.id) continue;
          const title = typeof it.title === 'string' ? it.title : (it.title?.text || 'Lagu');
          const artist = this.extractArtist(it, q);
          const rawThumb = it.thumbnails?.[0]?.url || it.thumbnails?.[it.thumbnails.length - 1]?.url || it.thumbnail?.contents?.[0]?.url || '';
          songs.push({
            id: it.id,
            title,
            artist,
            duration: it.duration?.seconds || 210,
            url: `https://www.youtube.com/watch?v=${it.id}`,
            thumbnailUrl: this.cleanThumbnailUrl(rawThumb, it.id),
            sourceType: 'youtube',
            dateAdded: Date.now(),
          });
        }
      }

      // If songs were empty, fallback to this.search(q)
      if (songs.length === 0) {
        const fallbackSearch = await this.search(q);
        for (const t of fallbackSearch) {
          songs.push({
            id: t.id,
            title: t.title,
            artist: t.artist,
            duration: t.duration,
            url: t.url,
            thumbnailUrl: t.thumbnailUrl,
            sourceType: 'youtube',
            dateAdded: Date.now(),
          });
        }
      }

      const albums: { id: string; title: string; artist: string; year?: string; thumbnailUrl: string }[] = [];
      if (albumsRes.status === 'fulfilled') {
        const rawAlbums = (albumsRes.value.albums?.contents || []) as any[];
        for (const it of rawAlbums) {
          const albId = it.id || it.endpoint?.payload?.browseId;
          if (!albId) continue;
          const title = typeof it.title === 'string' ? it.title : (it.title?.text || 'Album');
          const artist = this.extractArtist(it, q);
          const rawThumb = it.thumbnails?.[0]?.url || it.thumbnails?.[it.thumbnails.length - 1]?.url || it.thumbnail?.contents?.[0]?.url || '';
          let year: string | undefined = undefined;
          if (it.year) {
            year = typeof it.year === 'string' ? it.year : it.year?.text;
          }
          if (!year && it.flex_columns?.[1]?.title?.text) {
            const match = it.flex_columns[1].title.text.match(/\b(19\d\d|20\d\d)\b/);
            if (match) year = match[1];
          }
          albums.push({
            id: albId,
            title,
            artist,
            year,
            thumbnailUrl: this.cleanThumbnailUrl(rawThumb),
          });
        }
      }

      const artists: { id: string; name: string; subscribers?: string; thumbnailUrl: string }[] = [];
      if (artistsRes.status === 'fulfilled') {
        const rawArtists = (artistsRes.value.artists?.contents || []) as any[];
        for (const it of rawArtists) {
          const artId = it.id || it.endpoint?.payload?.browseId;
          const name = typeof it.name === 'string' ? it.name : (it.name?.text || (typeof it.title === 'string' ? it.title : it.title?.text));
          if (!artId || !name) continue;
          const rawThumb = it.thumbnails?.[0]?.url || it.thumbnails?.[it.thumbnails.length - 1]?.url || it.thumbnail?.contents?.[0]?.url || '';
          let subscribers: string | undefined = undefined;
          if (it.subscribers) {
            subscribers = typeof it.subscribers === 'string' ? it.subscribers : it.subscribers?.text;
          }
          artists.push({
            id: artId,
            name,
            subscribers,
            thumbnailUrl: this.cleanThumbnailUrl(rawThumb),
          });
        }
      }

      return { songs, albums, artists };
    } catch (e) {
      console.warn('[MobileYoutubeService] searchAll fallback:', e);
      // Final fallback to plain search
      const plainSongs = await this.search(q);
      return {
        songs: plainSongs.map((t) => ({
          id: t.id,
          title: t.title,
          artist: t.artist,
          duration: t.duration,
          url: t.url,
          thumbnailUrl: t.thumbnailUrl,
          sourceType: 'youtube' as const,
          dateAdded: Date.now(),
        })),
        albums: [],
        artists: [],
      };
    }
  }

  /**
   * Client-side YouTube Music Search running inside mobile (CapacitorHttp enabled)
   */
  public static async search(query: string): Promise<YTMusicTrackItem[]> {
    const q = query.trim();
    if (!q) return [];

    const cacheKey = q.toLowerCase();
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < 10 * 60 * 1000) {
      return cached.tracks;
    }

    // 1. Priority #1: Dedicated AuraAudio Backend Server (if connected)
    try {
      const isBackendLive = await ApiClient.isServerAvailable();
      if (isBackendLive) {
        const backendResults = await ApiClient.searchMusic(q);
        if (backendResults && backendResults.length > 0) {
          const ytTracks: YTMusicTrackItem[] = backendResults.map((t) => ({
            id: t.id,
            title: t.title,
            artist: t.artist,
            duration: t.duration,
            thumbnailUrl: this.cleanThumbnailUrl(t.thumbnailUrl || '', t.id),
            url: t.url || `https://www.youtube.com/watch?v=${t.id}`,
          }));
          this.cache.set(cacheKey, { timestamp: Date.now(), tracks: ytTracks });
          return ytTracks;
        }
      }
    } catch {}

    // 2. Priority #2: Direct Innertube Music Client Search (Metrolist-Style)
    try {
      const yt = await this.getInnertube();
      const res = await yt.music.search(q, { type: 'song' });
      const songs = (res.songs?.contents || []) as any[];
      if (songs.length > 0) {
        const ytTracks: YTMusicTrackItem[] = songs
          .filter((item: any) => item.id && item.title)
          .map((item: any) => ({
            id: item.id,
            title: typeof item.title === 'string' ? item.title : (item.title?.text || 'Lagu'),
            artist: this.extractArtist(item, q),
            duration: item.duration?.seconds || 210,
            thumbnailUrl: this.cleanThumbnailUrl(item.thumbnails?.[0]?.url || item.thumbnails?.[item.thumbnails.length - 1]?.url || item.thumbnail?.contents?.[0]?.url || '', item.id),
            url: `https://www.youtube.com/watch?v=${item.id}`,
          }));
        if (ytTracks.length > 0) {
          this.cache.set(cacheKey, { timestamp: Date.now(), tracks: ytTracks });
          return ytTracks;
        }
      }
    } catch (innertubeSearchErr) {
      console.warn('[MobileYoutubeService] Innertube client search notice:', innertubeSearchErr);
    }

    // 3. Priority #3: Direct YouTube Music Innertube WEB_REMIX API
    try {
      const res = await fetch('https://music.youtube.com/youtubei/v1/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: 'WEB_REMIX',
              clientVersion: '1.20240101.01.00',
              hl: 'id',
              gl: 'ID',
            },
          },
          query: q,
          params: 'EgWKAQIIAWoQEAMQBBAJEAoQBRAREBAQFQ%3D%3D', // Songs filter
        }),
        signal: AbortSignal.timeout(4500),
      });

      if (res.ok) {
        const data = await res.json();
        const parsed = this.parseWebRemixSearch(data);
        if (parsed.length > 0) {
          this.cache.set(cacheKey, { timestamp: Date.now(), tracks: parsed });
          return parsed;
        }
      }
    } catch (e) {
      console.warn('[MobileYoutubeService] Direct WEB_REMIX search error:', e);
    }

    // 3. Priority #3: Fallback YouTube Music General Search (without filter params)
    try {
      const res = await fetch('https://music.youtube.com/youtubei/v1/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: 'WEB_REMIX',
              clientVersion: '1.20240101.01.00',
              hl: 'id',
              gl: 'ID',
            },
          },
          query: q,
        }),
        signal: AbortSignal.timeout(4000),
      });

      if (res.ok) {
        const data = await res.json();
        const parsed = this.parseWebRemixSearch(data);
        if (parsed.length > 0) {
          this.cache.set(cacheKey, { timestamp: Date.now(), tracks: parsed });
          return parsed;
        }
      }
    } catch {}

    // 4. Priority #4: Active Invidious mirror search
    try {
      const res = await fetch(`https://yt.chocolatemoo53.com/api/v1/search?q=${encodeURIComponent(q)}&type=video`, {
        signal: AbortSignal.timeout(3500),
      });
      if (res.ok) {
        const items = await res.json();
        if (Array.isArray(items) && items.length > 0) {
          const parsed: YTMusicTrackItem[] = items.slice(0, 15).map((it: any) => ({
            id: it.videoId,
            title: it.title,
            artist: it.author || q || 'YouTube Music',
            duration: it.lengthSeconds || 210,
            thumbnailUrl: `https://i.ytimg.com/vi/${it.videoId}/mqdefault.jpg`,
            url: `https://www.youtube.com/watch?v=${it.videoId}`,
          }));
          this.cache.set(cacheKey, { timestamp: Date.now(), tracks: parsed });
          return parsed;
        }
      }
    } catch {}

    return [];
  }

  private static parseWebRemixSearch(data: any): YTMusicTrackItem[] {
    const tracks: YTMusicTrackItem[] = [];
    try {
      const contents = data?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer?.contents;
      if (!Array.isArray(contents)) return tracks;

      for (const section of contents) {
        const shelf = section?.musicShelfRenderer?.contents || section?.itemSectionRenderer?.contents;
        if (!Array.isArray(shelf)) continue;

        for (const it of shelf) {
          const item = it?.musicResponsiveListItemRenderer || it?.musicTwoColumnItemRenderer;
          if (!item) continue;

          const title =
            item.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.map((r: any) => r.text).join('') ||
            item.title?.runs?.map((r: any) => r.text).join('');

          const artistRuns =
            item.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ||
            item.subtitle?.runs;
          let artist = 'YouTube Music';
          if (Array.isArray(artistRuns) && artistRuns.length > 0) {
            for (const r of artistRuns) {
              const txt = (r.text || '').trim();
              if (!txt || txt === '•' || txt === '&' || txt === '/' || /^\d+(?::[0-5]\d)+$/.test(txt) || /views|plays|putar/i.test(txt)) continue;
              if (txt.toLowerCase() !== 'artis') {
                artist = txt;
                break;
              }
            }
          }

          const videoId =
            item.playlistItemData?.videoId ||
            item.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId ||
            item.navigationEndpoint?.watchEndpoint?.videoId;

          if (!videoId || !title) continue;

          // Parse duration if present
          let duration = 210;
          if (artistRuns && artistRuns.length > 0) {
            const timeStr = artistRuns[artistRuns.length - 1]?.text;
            if (timeStr && timeStr.includes(':')) {
              const parts = timeStr.split(':');
              if (parts.length === 2) {
                duration = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
              }
            }
          }

          const rawThumb = item.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.pop()?.url;
          const thumbnailUrl = this.cleanThumbnailUrl(rawThumb || '', videoId);

          tracks.push({
            id: videoId,
            title,
            artist,
            duration: duration || 210,
            thumbnailUrl,
            url: `https://www.youtube.com/watch?v=${videoId}`,
          });
        }
      }
    } catch (e) {
      console.warn('parseWebRemixSearch error:', e);
    }
    return tracks;
  }

  /**
   * Helper: extract direct playable HTTPS audio URL without signature cipher delays
   */
  private static async extractDirectAudioUrl(info: any, ytClient: Innertube): Promise<string | null> {
    if (!info) return null;
    let format: any = null;
    try {
      format = info.chooseFormat({ type: 'audio', quality: 'best' });
    } catch {
      try {
        format = info.chooseFormat({ type: 'video+audio', quality: 'best' });
      } catch {}
    }

    if (!format && info.streaming_data?.adaptive_formats) {
      const audioOnly = info.streaming_data.adaptive_formats.filter((f: any) => f.has_audio);
      if (audioOnly.length > 0) {
        audioOnly.sort((a: any, b: any) => (b.bitrate || 0) - (a.bitrate || 0));
        format = audioOnly[0];
      }
    }

    let finalUrl = format?.url;
    if (!finalUrl && format && format.decipher) {
      try {
        finalUrl = await format.decipher(ytClient.session.player);
      } catch {}
    }
    return finalUrl && finalUrl.startsWith('https://') ? finalUrl : null;
  }

  /**
   * Autonomous Multi-Tier Stream Resolver (Metrolist-Style Innertube Direct Resolution)
   * Cascade: IndexedDB Offline Cache -> In-Memory Cache -> VISIONOS -> iOS -> ANDROID_VR -> Alternate Search -> Backend Proxy
   */
  public static async resolveStreamUrl(
    videoUrlOrId: string,
    forceClientOnly = false,
    trackTitle?: string,
    trackArtist?: string
  ): Promise<string> {
    let videoId = this.extractVideoId(videoUrlOrId) || videoUrlOrId;

    // 1. If ID is not an 11-character YouTube video ID, search YouTube Music dynamically by title/artist or query
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      const query = trackTitle ? `${trackTitle} ${trackArtist || ''}`.trim() : (videoUrlOrId || '');
      if (query) {
        try {
          const results = await this.search(query);
          if (results && results.length > 0 && results[0].id) {
            videoId = results[0].id;
          }
        } catch (err) {
          console.warn('[MobileYoutubeService] Dynamic search for track query notice:', err);
        }
      }
    }

    if (!videoId) return '';

    // 2. Check offline local cache (IndexedDB) for instant 0ms playback
    try {
      if (typeof window !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const cachedBlob = await MobileAudioCache.getAudio(videoId);
        if (cachedBlob) {
          return URL.createObjectURL(cachedBlob);
        }
      }
    } catch {}

    // 3. Check in-memory stream cache (0ms latency, direct HTTPS stream)
    const cached = this.streamCache.get(videoId);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.url;
    }

    // 4. Return in-flight resolution promise if one is already pending (De-duplication)
    const pending = this.pendingResolutions.get(videoId);
    if (pending) {
      return pending;
    }

    // 5. If local backend server is available and not forced client-only, use server proxy
    if (!forceClientOnly) {
      try {
        const isBackendLive = await ApiClient.isServerAvailable();
        if (isBackendLive) {
          const proxyUrl = ApiClient.getAudioStreamProxyUrl(videoId);
          ApiClient.prewarmStreams([videoId]);
          return proxyUrl;
        }
      } catch {}
    }

    // 6. Multi-tier unthrottled resolution cascade
    const resolutionPromise = (async () => {
      // Tier A: VISIONOS client (Default, unthrottled direct googlevideo)
      try {
        const yt = await this.getVisionClient();
        const info = await yt.getBasicInfo(videoId);
        const directUrl = await this.extractDirectAudioUrl(info, yt);
        if (directUrl) {
          this.streamCache.set(videoId, {
            url: directUrl,
            expiresAt: Date.now() + 4 * 60 * 60 * 1000,
          });
          return directUrl;
        }
      } catch (visionErr) {
        console.warn(`[MobileYoutubeService] VISIONOS notice for ${videoId}:`, visionErr);
      }

      // Tier B: iOS client (Fallback 1, unthrottled direct googlevideo)
      try {
        const ytIos = await this.getIosClient();
        const infoIos = await ytIos.getBasicInfo(videoId);
        const directUrlIos = await this.extractDirectAudioUrl(infoIos, ytIos);
        if (directUrlIos) {
          this.streamCache.set(videoId, {
            url: directUrlIos,
            expiresAt: Date.now() + 4 * 60 * 60 * 1000,
          });
          return directUrlIos;
        }
      } catch (iosErr) {
        console.warn(`[MobileYoutubeService] iOS notice for ${videoId}:`, iosErr);
      }

      // Tier C: ANDROID_VR client (Fallback 2, unthrottled direct googlevideo)
      try {
        const ytVr = await this.getVrClient();
        const infoVr = await ytVr.getBasicInfo(videoId);
        const directUrlVr = await this.extractDirectAudioUrl(infoVr, ytVr);
        if (directUrlVr) {
          this.streamCache.set(videoId, {
            url: directUrlVr,
            expiresAt: Date.now() + 4 * 60 * 60 * 1000,
          });
          return directUrlVr;
        }
      } catch (vrErr) {
        console.warn(`[MobileYoutubeService] ANDROID_VR notice for ${videoId}:`, vrErr);
      }

      // Tier D: Alternate Track Search if upload is geo-restricted
      if (trackTitle) {
        try {
          const altQuery = `${trackTitle} ${trackArtist || ''}`.trim();
          const altList = await this.search(altQuery);
          for (const item of altList.slice(0, 3)) {
            if (item.id && item.id !== videoId) {
              try {
                const yt = await this.getVisionClient();
                const altInfo = await yt.getBasicInfo(item.id);
                const altUrl = await this.extractDirectAudioUrl(altInfo, yt);
                if (altUrl) {
                  this.streamCache.set(videoId, {
                    url: altUrl,
                    expiresAt: Date.now() + 4 * 60 * 60 * 1000,
                  });
                  return altUrl;
                }
              } catch {}
            }
          }
        } catch (altSearchErr) {
          console.warn('[MobileYoutubeService] Alternate upload search notice:', altSearchErr);
        }
      }

      // Tier E: Last resort backend proxy check
      try {
        const isLive = await ApiClient.isServerAvailable();
        if (isLive) {
          return ApiClient.getAudioStreamProxyUrl(videoId);
        }
      } catch {}

      return '';
    })().finally(() => {
      this.pendingResolutions.delete(videoId);
    });

    this.pendingResolutions.set(videoId, resolutionPromise);
    return resolutionPromise;
  }

  public static clearStreamCache(videoId?: string): void {
    if (videoId) {
      this.streamCache.delete(videoId);
      this.pendingResolutions.delete(videoId);
    } else {
      this.streamCache.clear();
      this.pendingResolutions.clear();
    }
  }

  public static preWarmTrack(videoId: string, title?: string, artist?: string): void {
    if (!videoId) return;
    const cached = this.streamCache.get(videoId);
    if (cached && cached.expiresAt > Date.now()) return;
    this.resolveStreamUrl(videoId, true, title, artist).catch(() => {});
  }


  private static homeFeedCache: { data: HomeFeedData; expiresAt: number } | null = null;

  public static async getHomeFeed(): Promise<HomeFeedData> {
    const now = Date.now();
    if (this.homeFeedCache && this.homeFeedCache.expiresAt > now) {
      return this.homeFeedCache.data;
    }

    // 1. Try laptop backend if live
    try {
      const isBackendLive = await ApiClient.isServerAvailable();
      if (isBackendLive) {
        const feed = await ApiClient.getHomeFeed();
        if (feed && (feed.newReleases?.length > 0 || feed.latestAlbums?.length > 0)) {
          this.homeFeedCache = { data: feed, expiresAt: now + 15 * 60 * 1000 };
          return feed;
        }
      }
    } catch {}

    // 2. Standalone Client-Side Innertube Dynamic Home Feed
    try {
      const yt = await this.getInnertube();
      const [homeResult, exploreResult] = await Promise.allSettled([
        yt.music.getHomeFeed(),
        yt.music.getExplore(),
      ]);

      const newReleases: Track[] = [];
      const latestAlbums: { id: string; title: string; artist: string; year?: string; thumbnailUrl: string }[] = [];
      const musicVideos: VideoItem[] = [];
      const artistMap = new Map<string, { id: string; name: string; subscribers?: string; thumbnailUrl: string }>();

      const getTitle = (item: any): string => {
        return item?.title?.text || (typeof item?.title === 'string' ? item.title : '') || '';
      };

      const getArtist = (item: any): string => {
        return this.extractArtist(item);
      };

      // Extract from Home (Quick picks)
      if (homeResult.status === 'fulfilled' && homeResult.value?.sections) {
        const quickPicks = (homeResult.value.sections[0] as any)?.contents || [];
        for (const it of quickPicks as any[]) {
          const id = it.id;
          const title = getTitle(it);
          const artist = getArtist(it);
          const thumb = this.extractThumbnailUrl(it, id);
          if (id && title) {
            newReleases.push({
              id,
              title,
              artist,
              album: it.album?.name || 'Single',
              duration: 210,
              url: `https://www.youtube.com/watch?v=${id}`,
              thumbnailUrl: thumb,
              sourceType: 'youtube',
              dateAdded: Date.now(),
            });
            if (it.artists?.[0]?.channel_id) {
              artistMap.set(artist, {
                id: it.artists[0].channel_id,
                name: artist,
                thumbnailUrl: thumb,
              });
            }
          }
        }
      }

      // Extract from Explore sections
      if (exploreResult.status === 'fulfilled' && exploreResult.value?.sections) {
        for (const sec of exploreResult.value.sections as any[]) {
          const headerTitle = sec.header?.title?.text || '';
          if (headerTitle.toLowerCase().includes('album')) {
            for (const it of (sec.contents || []) as any[]) {
              const id = it.id;
              const title = getTitle(it);
              const artist = getArtist(it);
              const thumb = this.extractThumbnailUrl(it, id);
              if (id && title) {
                latestAlbums.push({
                  id,
                  title,
                  artist,
                  year: it.subtitle?.text?.includes('20') ? '2025' : undefined,
                  thumbnailUrl: thumb,
                });
                if (it.artists?.[0]?.channel_id) {
                  artistMap.set(artist, {
                    id: it.artists[0].channel_id,
                    name: artist,
                    thumbnailUrl: thumb,
                  });
                }
              }
            }
          } else if (headerTitle.toLowerCase().includes('video')) {
            for (const it of (sec.contents || []) as any[]) {
              const id = it.id;
              const title = getTitle(it);
              const artist = getArtist(it);
              const thumb = this.extractThumbnailUrl(it, id);
              if (id && title) {
                musicVideos.push({
                  id,
                  title,
                  artist,
                  thumbnailUrl: thumb,
                  duration: 210,
                });
              }
            }
          } else if (headerTitle.toLowerCase().includes('trending')) {
            for (const it of (sec.contents || []) as any[]) {
              const id = it.id;
              const title = getTitle(it);
              const artist = getArtist(it);
              const thumb = this.extractThumbnailUrl(it, id);
              if (id && title && !newReleases.some((r) => r.id === id)) {
                newReleases.push({
                  id,
                  title,
                  artist,
                  album: 'Trending',
                  duration: 210,
                  url: `https://www.youtube.com/watch?v=${id}`,
                  thumbnailUrl: thumb,
                  sourceType: 'youtube',
                  dateAdded: Date.now(),
                });
                if (it.artists?.[0]?.channel_id) {
                  artistMap.set(artist, {
                    id: it.artists[0].channel_id,
                    name: artist,
                    thumbnailUrl: thumb,
                  });
                }
              }
            }
          }
        }
      }

      const topArtists = Array.from(artistMap.values()).slice(0, 15);
      const feedData: HomeFeedData = {
        newReleases,
        latestAlbums,
        musicVideos,
        topArtists,
      };

      if (newReleases.length > 0 || latestAlbums.length > 0) {
        this.homeFeedCache = { data: feedData, expiresAt: now + 15 * 60 * 1000 };
      }
      return feedData;
    } catch (e) {
      console.warn('[MobileYoutubeService] getHomeFeed error:', e);
      return { newReleases: [], latestAlbums: [], musicVideos: [], topArtists: [] };
    }
  }

  public static async getArtistDetail(artistIdOrName: string): Promise<ArtistDetail | null> {
    try {
      const isBackendLive = await ApiClient.isServerAvailable();
      if (isBackendLive) {
        const detail = await ApiClient.getArtistDetail(artistIdOrName);
        if (detail && detail.topSongs?.length > 0) return detail;
      }
    } catch {}

    try {
      const yt = await this.getInnertube();
      let channelId = artistIdOrName;

      // If not channelId format, search artist first
      if (!channelId.startsWith('UC')) {
        const searchRes = await yt.music.search(artistIdOrName, { type: 'artist' });
        const firstArtist = searchRes.artists?.contents?.[0] as any;
        if (firstArtist?.id) {
          channelId = firstArtist.id;
        }
      }

      const artist = await yt.music.getArtist(channelId);
      const name = artist.header?.title?.text || artistIdOrName;
      const bannerUrl = (artist.header as any)?.thumbnail?.contents?.[0]?.url || '';
      const subscribers = (artist.header as any)?.subscribers?.text || '';

      const topSongs: Track[] = [];
      const albums: { id: string; title: string; artist: string; year?: string; thumbnailUrl: string }[] = [];
      const singles: { id: string; title: string; artist: string; year?: string; thumbnailUrl: string }[] = [];
      const videos: VideoItem[] = [];
      const relatedArtists: { id: string; name: string; subscribers?: string; thumbnailUrl: string }[] = [];

      for (const sec of (artist.sections || []) as any[]) {
        const title = (sec.title?.text || sec.header?.title?.text || '').toLowerCase();
        const contents = (sec.contents || []) as any[];

        if (title.includes('top song') || title.includes('songs')) {
          for (const it of contents) {
            if (it.id) {
              const thumb = this.cleanThumbnailUrl(it.thumbnail?.[0]?.url || '', it.id);
              topSongs.push({
                id: it.id,
                title: it.title?.text || it.title || '',
                artist: it.artists?.[0]?.name || name,
                album: it.album?.name || 'Single',
                duration: it.duration?.seconds || 210,
                thumbnailUrl: thumb,
                url: `https://www.youtube.com/watch?v=${it.id}`,
                sourceType: 'youtube',
                dateAdded: Date.now(),
              });
            }
          }
        } else if (title.includes('album')) {
          for (const it of contents) {
            if (it.id) {
              albums.push({
                id: it.id,
                title: it.title?.text || it.title || '',
                artist: it.artists?.[0]?.name || name,
                year: it.year?.text || '2024',
                thumbnailUrl: this.cleanThumbnailUrl(it.thumbnail?.[0]?.url || ''),
              });
            }
          }
        } else if (title.includes('single')) {
          for (const it of contents) {
            if (it.id) {
              singles.push({
                id: it.id,
                title: it.title?.text || it.title || '',
                artist: it.artists?.[0]?.name || name,
                year: it.year?.text || '2024',
                thumbnailUrl: this.cleanThumbnailUrl(it.thumbnail?.[0]?.url || ''),
              });
            }
          }
        } else if (title.includes('video')) {
          for (const it of contents) {
            if (it.id) {
              videos.push({
                id: it.id,
                title: it.title?.text || it.title || '',
                artist: it.artists?.[0]?.name || name,
                thumbnailUrl: this.cleanThumbnailUrl(it.thumbnail?.[0]?.url || '', it.id),
                duration: 210,
              });
            }
          }
        } else if (title.includes('fans') || title.includes('like')) {
          for (const it of contents) {
            if (it.id || it.channel_id) {
              relatedArtists.push({
                id: it.id || it.channel_id,
                name: it.title?.text || it.title || '',
                subscribers: it.subscribers?.text || '',
                thumbnailUrl: this.cleanThumbnailUrl(it.thumbnail?.[0]?.url || ''),
              });
            }
          }
        }
      }

      return {
        id: channelId,
        name,
        bannerUrl: this.cleanThumbnailUrl(bannerUrl),
        subscribers,
        topSongs,
        albums,
        singles,
        videos,
        relatedArtists,
      };
    } catch (e) {
      console.warn('[MobileYoutubeService] getArtistDetail error:', e);
      return null;
    }
  }

  public static async getAlbumDetail(browseId: string): Promise<{
    id: string;
    title: string;
    artist: string;
    year?: string;
    coverUrl: string;
    trackCount: number;
    tracks: Track[];
  } | null> {
    const cached = this.albumCache.get(browseId);
    if (cached && Date.now() - cached.timestamp < 30 * 60 * 1000) {
      return cached.detail;
    }

    try {
      const yt = await this.getInnertube();
      const alb = await yt.music.getAlbum(browseId);
      const title = alb.header?.title?.text || 'Album';
      const artist = (alb.header as any)?.strapline_text_one?.text || (alb.header as any)?.author?.name || 'Various Artists';
      const rawCover = (alb.header as any)?.thumbnail?.contents?.[0]?.url || '';
      const coverUrl = this.cleanThumbnailUrl(rawCover);

      const tracks: Track[] = (alb.contents || []).map((t: any, idx: number) => {
        const id = t.id || `trk-${idx}`;
        return {
          id,
          title: t.title?.text || t.title || 'Lagu',
          artist: t.artists?.[0]?.name || artist,
          album: title,
          duration: t.duration?.seconds || 210,
          url: `https://www.youtube.com/watch?v=${id}`,
          thumbnailUrl: coverUrl,
          sourceType: 'youtube' as const,
          dateAdded: Date.now(),
        };
      });

      const result = {
        id: browseId,
        title,
        artist,
        coverUrl,
        trackCount: tracks.length,
        tracks,
      };

      this.albumCache.set(browseId, { timestamp: Date.now(), detail: result });
      return result;
    } catch (e) {
      console.warn('[MobileYoutubeService] getAlbumDetail error:', e);
      return null;
    }
  }

  /**
   * Retrieves Up Next / Radio automix tracks for continuous autoplay
   */
  public static async getUpNextTracks(videoId: string): Promise<Track[]> {
    if (!videoId) return [];
    try {
      const yt = await this.getInnertube();
      const res = await yt.music.getUpNext(videoId, true);
      const rawContents = (res?.contents || []) as any[];
      const tracks: Track[] = [];

      for (const item of rawContents) {
        const vid = item?.primary || item;
        const id = vid?.video_id || vid?.id;
        if (!id || id === videoId) continue;

        const title = typeof vid.title === 'string' ? vid.title : (vid.title?.text || 'Lagu');
        let artist = 'YouTube Music';
        if (Array.isArray(vid.artists) && vid.artists.length > 0) {
          artist = vid.artists[0]?.name || artist;
        } else if (vid.author) {
          artist = typeof vid.author === 'string' ? vid.author : (vid.author?.name || artist);
        }

        const rawThumb = vid.thumbnail?.[0]?.url || vid.thumbnails?.[0]?.url || '';
        const thumb = this.cleanThumbnailUrl(rawThumb, id);
        const dur = vid.duration?.seconds || 210;

        tracks.push({
          id,
          title,
          artist,
          album: vid.album?.name || 'Up Next',
          duration: dur,
          thumbnailUrl: thumb,
          sourceType: 'youtube',
          url: `https://www.youtube.com/watch?v=${id}`,
          dateAdded: Date.now(),
        });
      }

      return tracks;
    } catch (e) {
      console.warn('[MobileYoutubeService] getUpNextTracks notice:', e);
      return [];
    }
  }

  /**
   * Fetches official lyrics from YouTube Music via Innertube
   */
  public static async getLyrics(
    videoId: string,
    _title?: string,
    _artist?: string
  ): Promise<{ synced: boolean; lines: { time: number; text: string }[]; plain?: string } | null> {
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

    try {
      const yt = await this.getInnertube();
      const info = await yt.music.getInfo(videoId);
      if (info && typeof (info as any).getLyrics === 'function') {
        const lyricsShelf = await (info as any).getLyrics();
        const plainText = lyricsShelf?.description?.text;
        if (plainText && typeof plainText === 'string' && plainText.trim().length > 0) {
          return {
            synced: false,
            lines: [],
            plain: plainText.trim(),
          };
        }
      }
    } catch (e) {
      console.warn('[MobileYoutubeService] getLyrics notice:', e);
    }
    return null;
  }
}
