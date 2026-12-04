import { Track } from '../types/music';
import { MobileYoutubeService } from './mobileYoutubeService';

const HISTORY_KEY = 'simple_music_user_history_v1';
const RECOMMENDATIONS_CACHE_KEY = 'simple_music_personalized_feed_v1';
const CACHE_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours cache TTL
const PLAY_THRESHOLD_FOR_REFRESH = 4; // At least 4 new distinct tracks before invalidating recommendations

export interface PlayHistoryItem {
  id: string;
  title: string;
  artist: string;
  album?: string;
  thumbnailUrl?: string;
  timestamp: number;
  playCount: number;
}

interface RecommendationsCache {
  tracks: Track[];
  timestamp: number;
  historyLengthAtCache: number;
}

export class MobilePersonalizationService {
  private static memoryHistory: PlayHistoryItem[] | null = null;
  private static isGenerating = false;

  /**
   * Retrieves user play history from storage
   */
  public static getHistory(): PlayHistoryItem[] {
    if (this.memoryHistory) return this.memoryHistory;
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.memoryHistory = parsed;
          return parsed;
        }
      }
    } catch {}
    this.memoryHistory = [];
    return [];
  }

  /**
   * Records a track playback event into history and updates play counts
   */
  public static recordPlay(track: Track): void {
    if (!track || !track.id || !track.title) return;
    try {
      const history = [...this.getHistory()];
      const existingIdx = history.findIndex((h) => h.id === track.id);

      if (existingIdx >= 0) {
        const existing = history[existingIdx];
        history.splice(existingIdx, 1);
        history.unshift({
          id: track.id,
          title: track.title,
          artist: track.artist || 'Unknown Artist',
          album: track.album,
          thumbnailUrl: track.thumbnailUrl,
          timestamp: Date.now(),
          playCount: (existing.playCount || 1) + 1,
        });
      } else {
        history.unshift({
          id: track.id,
          title: track.title,
          artist: track.artist || 'Unknown Artist',
          album: track.album,
          thumbnailUrl: track.thumbnailUrl,
          timestamp: Date.now(),
          playCount: 1,
        });
      }

      // Cap history at 50 tracks
      const trimmed = history.slice(0, 50);
      this.memoryHistory = trimmed;
      localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
    } catch {}
  }

  /**
   * Extracts user's top listened artists
   */
  public static getTopArtists(limit = 4): string[] {
    const history = this.getHistory();
    if (history.length === 0) return [];

    const artistScores = new Map<string, number>();
    for (const item of history) {
      if (!item.artist || item.artist === 'Unknown Artist') continue;
      const current = artistScores.get(item.artist) || 0;
      artistScores.set(item.artist, current + (item.playCount || 1));
    }

    const sorted = Array.from(artistScores.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([artist]) => artist);

    return sorted.slice(0, limit);
  }

  /**
   * Fetches personalized recommendations based on listening taste.
   * Guarantees stability: will NOT recalculate/jitter on every song switch.
   */
  public static async getPersonalizedRecommendations(fallbackTracks: Track[] = []): Promise<Track[]> {
    const history = this.getHistory();
    if (history.length === 0) {
      return fallbackTracks;
    }

    // 1. Check existing recommendations cache
    try {
      const rawCache = localStorage.getItem(RECOMMENDATIONS_CACHE_KEY);
      if (rawCache) {
        const cached: RecommendationsCache = JSON.parse(rawCache);
        const age = Date.now() - cached.timestamp;
        const newPlaysSinceCache = Math.abs(history.length - (cached.historyLengthAtCache || 0));

        // Use cache if within TTL and not enough new plays have occurred
        if (
          age < CACHE_TTL_MS &&
          newPlaysSinceCache < PLAY_THRESHOLD_FOR_REFRESH &&
          Array.isArray(cached.tracks) &&
          cached.tracks.length > 0
        ) {
          return cached.tracks;
        }
      }
    } catch {}

    if (this.isGenerating) {
      return fallbackTracks;
    }

    this.isGenerating = true;

    try {
      const topArtists = this.getTopArtists(3);
      const recentTrack = history[0];
      const recommended: Track[] = [];
      const seenIds = new Set<string>();

      // A. Try getting radio/up-next tracks from the user's most recent favorite track
      if (recentTrack?.id) {
        try {
          const upNext = await MobileYoutubeService.getUpNextTracks(recentTrack.id);
          for (const t of upNext) {
            if (t.id && !seenIds.has(t.id) && t.id !== recentTrack.id) {
              seenIds.add(t.id);
              recommended.push(t);
            }
          }
        } catch {}
      }

      // B. If we need more tracks, search top artist songs
      for (const artist of topArtists) {
        if (recommended.length >= 10) break;
        try {
          const searchResults = await MobileYoutubeService.search(`${artist} hits`);
          for (const item of searchResults) {
            if (item.id && !seenIds.has(item.id)) {
              seenIds.add(item.id);
              recommended.push({
                id: item.id,
                title: item.title,
                artist: item.artist,
                duration: item.duration || 210,
                thumbnailUrl: item.thumbnailUrl,
                url: item.url || `https://www.youtube.com/watch?v=${item.id}`,
                album: 'Single',
                sourceType: 'youtube',
                dateAdded: Date.now(),
              });
              if (recommended.length >= 12) break;
            }
          }
        } catch {}
      }

      // If we found good personalized recommendations, cache and return them
      if (recommended.length >= 4) {
        const cacheObj: RecommendationsCache = {
          tracks: recommended,
          timestamp: Date.now(),
          historyLengthAtCache: history.length,
        };
        try {
          localStorage.setItem(RECOMMENDATIONS_CACHE_KEY, JSON.stringify(cacheObj));
        } catch {}
        return recommended;
      }
    } catch (e) {
      console.warn('[Personalization] Failed to generate recommendations:', e);
    } finally {
      this.isGenerating = false;
    }

    return fallbackTracks;
  }

  /**
   * Clears the recommendation cache for explicit manual refresh
   */
  public static clearCache(): void {
    try {
      localStorage.removeItem(RECOMMENDATIONS_CACHE_KEY);
    } catch {}
  }
}
