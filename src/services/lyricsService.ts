/**
 * Simple Music Desktop Lyrics Service
 * Multi-Tier Real Lyrics Architecture:
 * Tier 0: IndexedDB + In-Memory Cache (0ms Instant Offline Response)
 * Tier 1: LyricsPlus API (Time-synced lyrics with millisecond accuracy from Apple Music / Musixmatch)
 * Tier 2: LRCLIB API (Open LRC synchronized database exact match & fuzzy search)
 * Tier 3: YouTube Music Innertube API via Electron IPC (Plain lyrics auto-converted to fluid kinetic lines)
 */

export interface LyricLine {
  time: number; // in seconds (e.g. 14.25)
  text: string;
  romanized?: string;
  duration?: number; // in seconds (optional)
}

export interface LyricsData {
  id: string;
  title: string;
  artist: string;
  synced: boolean;
  isEstimated?: boolean;
  lines: LyricLine[];
  plain?: string;
  source: 'lyricsplus' | 'lrclib' | 'ytmusic' | 'none';
  fetchedAt: number;
}

const DB_NAME = 'SimpleMusicLyricsCacheDB';
const DB_VERSION = 1;
const STORE_NAME = 'lyrics_cache';

export class LyricsService {
  private static dbPromise: Promise<IDBDatabase> | null = null;
  private static inMemoryCache = new Map<string, LyricsData>();

  private static getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        return reject(new Error('IndexedDB not supported'));
      }
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = (e) => {
          const db = (e.target as IDBOpenDBRequest).result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      } catch (err) {
        reject(err);
      }
    });

    return this.dbPromise;
  }

  /**
   * Cleans title string from YouTube Music and video clutter
   * e.g. "Grand Escape (feat. Toko Miura) [Official Music Video]" -> "Grand Escape"
   */
  public static cleanTitle(title: string): string {
    if (!title) return '';
    return title
      .replace(/\s*[\(\[](?:Official\s*(?:Music\s*)?Video|MV|Audio|Visualizer|Lyric\s*Video|Music\s*Video|Full\s*Audio|Official|Video|Lyrics|Remastered|Live|from\s+[^)\]]+|feat\.?\s+[^)\]]+|ft\.?\s+[^)\]]+).*?[\)\]]/gi, '')
      .replace(/\s*-\s*(?:Official\s*Video|MV|Audio|Visualizer|Lyric\s*Video).*$/gi, '')
      .replace(/["“”]/g, '')
      .trim();
  }

  /**
   * Cleans artist string
   * e.g. "RADWIMPS - Topic" -> "RADWIMPS"
   */
  public static cleanArtist(artist: string): string {
    if (!artist) return '';
    return artist
      .replace(/\s*-\s*Topic$/gi, '')
      .replace(/["“”]/g, '')
      .trim();
  }

  /**
   * Extracts artist candidates: [Full Artist, Primary Artist]
   * e.g. "Rosa Walton & Hallie Coggins" -> ["Rosa Walton & Hallie Coggins", "Rosa Walton"]
   */
  public static getArtistCandidates(artist: string): string[] {
    if (!artist) return [];
    const clean = this.cleanArtist(artist);
    const primary = clean.split(/\s*(?:&|,|\bfeat\.?|\bft\.?|\bwith\b|\/)\s*/i)[0].trim();
    const list = [clean];
    if (primary && primary.toLowerCase() !== clean.toLowerCase()) {
      list.push(primary);
    }
    return list;
  }

  /**
   * Generates a stable unique cache key for a track
   */
  public static getCacheKey(videoId?: string, title?: string, artist?: string): string {
    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return `yt_${videoId}`;
    }
    const cleanT = this.cleanTitle(title || '').toLowerCase();
    const cleanA = this.cleanArtist(artist || '').toLowerCase();
    return `meta_${cleanA}_${cleanT}`;
  }

  /**
   * Parses standard LRC timestamped string into chronological LyricLine[]
   * Example: [01:23.45] Hello world
   */
  public static parseLrc(lrcText: string): LyricLine[] {
    if (!lrcText) return [];
    const lines = lrcText.split(/\r?\n/);
    const result: LyricLine[] = [];
    const timeRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      if (!trimmed) continue;

      // Skip metadata tags like [ar: Singer], [ti: Title], [al: Album]
      if (/^\[(ar|ti|al|by|offset|length|re|ve):/i.test(trimmed)) {
        continue;
      }

      timeRegex.lastIndex = 0;
      const timestamps: number[] = [];
      let match: RegExpExecArray | null;

      while ((match = timeRegex.exec(trimmed)) !== null) {
        const mins = parseInt(match[1], 10) || 0;
        const secs = parseInt(match[2], 10) || 0;
        const msStr = match[3] || '0';
        const ms = msStr.length === 3 ? parseInt(msStr, 10) / 1000 : parseInt(msStr, 10) / 100;
        timestamps.push(mins * 60 + secs + ms);
      }

      if (timestamps.length > 0) {
        const textContent = trimmed.replace(timeRegex, '').trim();
        if (textContent) {
          for (const t of timestamps) {
            result.push({
              time: Math.round(t * 100) / 100,
              text: textContent,
            });
          }
        }
      }
    }

    result.sort((a, b) => a.time - b.time);
    return result;
  }

  /**
   * Parses LyricsPlus JSON response into LyricLine[]
   * Format: { lyrics: [ { time: 26913, duration: 12020, text: "..." } ] }
   */
  public static parseLyricsPlus(data: any): LyricLine[] {
    if (!data || !Array.isArray(data.lyrics)) return [];
    const lines: LyricLine[] = [];

    for (const item of data.lyrics) {
      if (typeof item.time === 'number' && typeof item.text === 'string') {
        const text = item.text.trim();
        if (text) {
          lines.push({
            time: Math.round((item.time / 1000) * 100) / 100,
            text,
            duration: typeof item.duration === 'number' ? Math.round((item.duration / 1000) * 100) / 100 : undefined,
          });
        }
      }
    }

    lines.sort((a, b) => a.time - b.time);
    return lines;
  }

  /**
   * Converts plain un-timestamped lyrics into fluid kinetic lines
   * interpolated across the song duration, ensuring EVERY track gets
   * an animated auto-scrolling experience instead of static text.
   */
  public static generateEstimatedSyncedLyrics(plainText: string, duration?: number): LyricLine[] {
    if (!plainText) return [];
    const rawLines = plainText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !/^\[.*?\]$/.test(l));

    if (rawLines.length === 0) return [];

    const totalDur = duration && duration > 10 ? duration : rawLines.length * 4;
    const startOffset = Math.min(12, totalDur * 0.08);
    const endOffset = Math.max(startOffset + 10, totalDur - Math.min(15, totalDur * 0.1));
    const availableSpan = endOffset - startOffset;

    return rawLines.map((text, idx) => {
      const fraction = idx / Math.max(1, rawLines.length - 1);
      const time = Math.round((startOffset + fraction * availableSpan) * 100) / 100;
      return {
        time,
        text,
      };
    });
  }

  /**
   * Retrieves lyrics from IndexedDB cache
   */
  public static async getFromCache(cacheKey: string): Promise<LyricsData | null> {
    const memory = this.inMemoryCache.get(cacheKey);
    if (memory) return memory;

    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(cacheKey);
        req.onsuccess = () => {
          const res: LyricsData | undefined = req.result;
          if (res) {
            this.inMemoryCache.set(cacheKey, res);
            resolve(res);
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  /**
   * Saves lyrics to IndexedDB cache
   */
  public static async saveToCache(data: LyricsData): Promise<void> {
    this.inMemoryCache.set(data.id, data);
    try {
      const db = await this.getDB();
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data);
    } catch (e) {
      console.warn('[LyricsService] Cache save notice:', e);
    }
  }

  /**
   * Multi-tier lyrics fetcher with guaranteed kinetic animation:
   * 1. IndexedDB Offline Cache (0ms)
   * 2. LyricsPlus API (Exact / Primary artist, Time-synced Apple Music & Musixmatch)
   * 3. LRCLIB API Exact Match & Search Fallback (Timestamped LRC)
   * 4. YouTube Music Innertube API via Electron IPC (Converted to dynamic kinetic lines)
   */
  public static async getLyrics(
    title: string,
    artist: string,
    duration?: number,
    videoId?: string
  ): Promise<LyricsData> {
    const cacheKey = this.getCacheKey(videoId, title, artist);

    // 1. Check local cache first
    const cached = await this.getFromCache(cacheKey);
    if (cached) {
      return cached;
    }

    const cleanT = this.cleanTitle(title);
    const cleanA = this.cleanArtist(artist);
    const artistCandidates = this.getArtistCandidates(artist);
    const titleCandidates = Array.from(new Set([cleanT, title.trim()].filter(Boolean)));
    const durSecs = duration && duration > 0 ? Math.round(duration) : undefined;

    // 2. Tier 1: LyricsPlus API (Apple Music / Musixmatch synced)
    const lyricsPlusMirrors = [
      'https://lyricsplus.binimum.org/v2/lyrics/get',
      'https://lyricsplus.atomix.one/v2/lyrics/get',
    ];

    for (const mirror of lyricsPlusMirrors) {
      for (const t of titleCandidates) {
        for (const a of artistCandidates) {
          try {
            let url = `${mirror}?title=${encodeURIComponent(t)}&artist=${encodeURIComponent(a)}`;
            if (durSecs) {
              url += `&duration=${durSecs * 1000}`;
            }

            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 4000);

            const res = await fetch(url, { signal: controller.signal });
            clearTimeout(timeout);

            if (res.ok) {
              const data = await res.json();
              const lines = this.parseLyricsPlus(data);
              if (lines.length > 0) {
                const result: LyricsData = {
                  id: cacheKey,
                  title: cleanT,
                  artist: cleanA,
                  synced: true,
                  lines,
                  source: 'lyricsplus',
                  fetchedAt: Date.now(),
                };
                this.saveToCache(result).catch(() => {});
                return result;
              }
            }
          } catch {
            // Continue
          }
        }
      }
    }

    // 3. Tier 2: LRCLIB API Exact Match
    for (const t of titleCandidates) {
      for (const a of artistCandidates) {
        try {
          let lrclibUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(t)}&artist_name=${encodeURIComponent(a)}`;
          if (durSecs) {
            lrclibUrl += `&duration=${durSecs}`;
          }

          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 3500);

          const res = await fetch(lrclibUrl, {
            headers: {
              'L-User-Agent': 'SimpleMusicDesktop/1.0.0 (https://github.com/valen/apkmusik)',
            },
            signal: controller.signal,
          });
          clearTimeout(timeout);

          if (res.ok) {
            const data = await res.json();
            if (data.syncedLyrics) {
              const lines = this.parseLrc(data.syncedLyrics);
              if (lines.length > 0) {
                const result: LyricsData = {
                  id: cacheKey,
                  title: cleanT,
                  artist: cleanA,
                  synced: true,
                  lines,
                  plain: data.plainLyrics || undefined,
                  source: 'lrclib',
                  fetchedAt: Date.now(),
                };
                this.saveToCache(result).catch(() => {});
                return result;
              }
            }
          }
        } catch {
          // Continue
        }
      }
    }

    // 4. Tier 3: LRCLIB Search Fallback (Fuzzy search)
    try {
      const searchArtist = artistCandidates[1] || artistCandidates[0] || '';
      const searchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanT} ${searchArtist}`.trim())}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);

      const res = await fetch(searchUrl, {
        headers: {
          'L-User-Agent': 'SimpleMusicDesktop/1.0.0 (https://github.com/valen/apkmusik)',
        },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (res.ok) {
        const items = await res.json();
        if (Array.isArray(items)) {
          const matchWithSync = items.find((x: any) => x.syncedLyrics);
          if (matchWithSync && matchWithSync.syncedLyrics) {
            const lines = this.parseLrc(matchWithSync.syncedLyrics);
            if (lines.length > 0) {
              const result: LyricsData = {
                id: cacheKey,
                title: cleanT,
                artist: cleanA,
                synced: true,
                lines,
                plain: matchWithSync.plainLyrics || undefined,
                source: 'lrclib',
                fetchedAt: Date.now(),
              };
              this.saveToCache(result).catch(() => {});
              return result;
            }
          }
        }
      }
    } catch {
      // Continue
    }

    // 5. Tier 4: YouTube Music Innertube API via Electron IPC (Auto-converted to animated kinetic lines)
    if (videoId && typeof window !== 'undefined' && window.electronAPI?.getYTMusicLyrics) {
      try {
        const ytLyrics = await window.electronAPI.getYTMusicLyrics(videoId);
        if (ytLyrics && ytLyrics.lyrics) {
          const estimatedLines = this.generateEstimatedSyncedLyrics(ytLyrics.lyrics, durSecs);
          const result: LyricsData = {
            id: cacheKey,
            title: cleanT,
            artist: cleanA,
            synced: true, // Auto-synced for uniform animated experience!
            isEstimated: true,
            lines: estimatedLines,
            plain: ytLyrics.lyrics,
            source: 'ytmusic',
            fetchedAt: Date.now(),
          };
          this.saveToCache(result).catch(() => {});
          return result;
        }
      } catch (err) {
        console.warn('[LyricsService] YTMusic lyrics fallback notice:', err);
      }
    }

    // 6. Empty result fallback
    const emptyResult: LyricsData = {
      id: cacheKey,
      title: cleanT,
      artist: cleanA,
      synced: false,
      lines: [],
      source: 'none',
      fetchedAt: Date.now(),
    };
    return emptyResult;
  }
}
