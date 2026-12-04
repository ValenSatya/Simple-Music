import { Track } from '../types/music';
import { MobilePlaylistStorage } from './mobilePlaylistStorage';

const DEFAULT_CLOUD_URL = 'http://192.168.1.75:4000';
export const FALLBACK_SERVERS = [
  'http://192.168.1.75:4000',
  'http://10.111.4.146:4000',
  'http://192.168.18.107:4000',
  'http://localhost:4000',
];
const SERVER_URL_KEY = 'aura_custom_server_url';

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const custom = localStorage.getItem(SERVER_URL_KEY);
    if (custom && custom.trim()) {
      return custom.trim().replace(/\/$/, '');
    }
    if ((window as any)?.Capacitor?.isNativePlatform?.()) {
      return DEFAULT_CLOUD_URL;
    }
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
      return 'http://localhost:4000';
    }
    return DEFAULT_CLOUD_URL;
  }
  return 'http://localhost:4000';
}

const API_BASE_URL = getApiBaseUrl();

export interface VideoItem {
  id: string;
  title: string;
  artist: string;
  year?: string;
  thumbnailUrl: string;
  duration?: number;
}

export interface ArtistDetail {
  id: string;
  name: string;
  description?: string;
  subscribers?: string;
  bannerUrl?: string;
  topSongs: Track[];
  albums: { id: string; title: string; artist: string; year?: string; thumbnailUrl: string }[];
  singles: { id: string; title: string; artist: string; year?: string; thumbnailUrl: string }[];
  videos: VideoItem[];
  relatedArtists: { id: string; name: string; subscribers?: string; thumbnailUrl: string }[];
}

export interface HomeFeedData {
  newReleases: Track[];
  latestAlbums: { id: string; title: string; artist: string; year?: string; thumbnailUrl: string }[];
  musicVideos: VideoItem[];
  topArtists?: { id: string; name: string; subscribers?: string; thumbnailUrl: string }[];
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
}

export class ApiClient {
  private static tokenKey = 'aura_auth_token';
  private static userKey = 'aura_auth_user';
  private static serverStatusCache: { isOnline: boolean; checkedAt: number } | null = null;

  public static getBaseUrl(): string {
    return getApiBaseUrl();
  }

  public static setCustomServerUrl(url: string): void {
    if (typeof window !== 'undefined') {
      if (!url || !url.trim()) {
        localStorage.removeItem(SERVER_URL_KEY);
      } else {
        localStorage.setItem(SERVER_URL_KEY, url.trim().replace(/\/$/, ''));
      }
    }
  }

  public static getCustomServerUrl(): string {
    if (typeof window === 'undefined') return '';
    return localStorage.getItem(SERVER_URL_KEY) || '';
  }

  public static getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(this.tokenKey);
  }

  public static setToken(token: string): void {
    if (typeof window !== 'undefined') {
      localStorage.setItem(this.tokenKey, token);
    }
  }

  public static isAuthenticated(): boolean {
    return !!this.getToken();
  }

  public static getUser(): UserProfile | null {
    if (typeof window === 'undefined') return null;
    const token = this.getToken();
    if (!token) {
      return null;
    }
    const raw = localStorage.getItem(this.userKey);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (!parsed.name && parsed.email) {
        parsed.name = parsed.email.split('@')[0];
      }
      if (!parsed.name) {
        parsed.name = 'Pengguna';
      }
      return parsed;
    } catch {
      return null;
    }
  }

  public static setUser(user: UserProfile): void {
    if (typeof window !== 'undefined') {
      const safeName = user.name || (user.email ? user.email.split('@')[0] : 'Pengguna');
      const safeUser = { ...user, name: safeName };
      localStorage.setItem(this.userKey, JSON.stringify(safeUser));
      localStorage.setItem('aura_profile_name', safeName);
      localStorage.setItem('aura_profile_email', user.email || '');
    }
  }

  public static logout(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(this.tokenKey);
      localStorage.removeItem(this.userKey);
      localStorage.removeItem('aura_profile_name');
      localStorage.removeItem('aura_profile_email');
    }
  }

  private static getHeaders(): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'bypass-tunnel-reminder': 'true',
      'Bypass-Tunnel-Reminder': 'true',
    };
    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  // Health check with auto server failover and smart cache (prevents 4.5s freeze when offline)
  public static async isServerAvailable(forceRecheck = false): Promise<boolean> {
    const now = Date.now();
    if (!forceRecheck && this.serverStatusCache) {
      const cacheTtl = this.serverStatusCache.isOnline ? 15000 : 45000;
      if (now - this.serverStatusCache.checkedAt < cacheTtl) {
        return this.serverStatusCache.isOnline;
      }
    }

    const current = getApiBaseUrl();
    try {
      const res = await fetch(`${current}/api/health`, {
        headers: { 'bypass-tunnel-reminder': 'true' },
        signal: AbortSignal.timeout(600),
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data && (data.status === 'ok' || data.status === 'healthy' || data.success)) {
          this.serverStatusCache = { isOnline: true, checkedAt: now };
          return true;
        }
      }
    } catch {}

    // Auto-failover across fallback servers in parallel with 600ms timeout
    const candidateUrls = FALLBACK_SERVERS.filter((u) => u !== current);
    try {
      const checkPromises = candidateUrls.map(async (url) => {
        const res = await fetch(`${url}/api/health`, {
          headers: { 'bypass-tunnel-reminder': 'true' },
          signal: AbortSignal.timeout(600),
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data && (data.status === 'ok' || data.status === 'healthy' || data.success)) {
            return url;
          }
        }
        throw new Error('Offline');
      });

      const liveUrl = await Promise.any(checkPromises);
      if (liveUrl) {
        this.setCustomServerUrl(liveUrl);
        this.serverStatusCache = { isOnline: true, checkedAt: now };
        return true;
      }
    } catch {}

    this.serverStatusCache = { isOnline: false, checkedAt: now };
    return false;
  }

  // Auth
  public static async login(email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const urls = [
      getApiBaseUrl(),
      ...FALLBACK_SERVERS,
    ];
    const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));
    let lastError = null;

    for (const baseUrl of uniqueUrls) {
      try {
        const res = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'bypass-tunnel-reminder': 'true' },
          body: JSON.stringify({ email, password }),
          signal: AbortSignal.timeout(2000),
        });

        if (res.ok) {
          const data = await res.json();
          const userObj = data.user || {};
          if (!userObj.name && userObj.email) {
            userObj.name = userObj.email.split('@')[0];
          }
          this.setToken(data.token);
          this.setUser(userObj);
          this.setCustomServerUrl(baseUrl);
          return { token: data.token, user: userObj };
        } else {
          const err = await res.json().catch(() => ({}));
          lastError = new Error(err.error || 'Login gagal.');
        }
      } catch (e) {
        lastError = e;
      }
    }

    // Offline Resilience Login Fallback:
    // If backend server on laptop is turned off or laptop is not on the same network,
    // allow offline login so the user is never stuck with black screen or login block!
    const namePart = email.split('@')[0] || 'Pengguna';
    const cleanName = namePart.charAt(0).toUpperCase() + namePart.slice(1);
    const offlineUser: UserProfile = {
      id: 'offline_' + Math.random().toString(36).substring(2, 9),
      email: email.trim(),
      name: cleanName,
    };
    const offlineToken = 'offline_token_' + Date.now();
    this.setToken(offlineToken);
    this.setUser(offlineUser);
    return { token: offlineToken, user: offlineUser };
  }

  public static async register(name: string, email: string, password: string): Promise<{ token: string; user: UserProfile }> {
    const urls = [
      getApiBaseUrl(),
      ...FALLBACK_SERVERS,
    ];
    const uniqueUrls = Array.from(new Set(urls.filter(Boolean)));

    for (const baseUrl of uniqueUrls) {
      try {
        const res = await fetch(`${baseUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'bypass-tunnel-reminder': 'true' },
          body: JSON.stringify({ name, email, password }),
          signal: AbortSignal.timeout(2000),
        });

        if (res.ok) {
          const data = await res.json();
          this.setToken(data.token);
          this.setUser(data.user);
          this.setCustomServerUrl(baseUrl);
          return data;
        }
      } catch {}
    }

    // Offline Register Fallback
    const cleanName = name.trim() || email.split('@')[0] || 'Pengguna';
    const offlineUser: UserProfile = {
      id: 'offline_' + Math.random().toString(36).substring(2, 9),
      email: email.trim(),
      name: cleanName,
    };
    const offlineToken = 'offline_token_' + Date.now();
    this.setToken(offlineToken);
    this.setUser(offlineUser);
    return { token: offlineToken, user: offlineUser };
  }

  // Cloud Sync
  public static async syncAll(): Promise<{ playlists: any[]; favorites: Track[]; history: Track[] } | null> {
    const token = this.getToken();
    if (!token) return null;

    try {
      const res = await fetch(`${getApiBaseUrl()}/api/sync/all`, {
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(4000),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.playlists) && data.playlists.length > 0) {
          MobilePlaylistStorage.mergeCloudPlaylists(data.playlists);
        } else {
          // If cloud has no playlists, push local playlists to cloud!
          const current = MobilePlaylistStorage.getPlaylists();
          if (current.length > 0) {
            this.syncPlaylists(current).catch(() => {});
          }
        }
        return data;
      }
    } catch (e) {
      console.warn('[ApiClient] syncAll failed (offline mode):', e);
    }
    return null;
  }

  public static async syncPlaylists(playlists: any[]): Promise<boolean> {
    const token = this.getToken();
    if (!token) return false;

    try {
      const res = await fetch(`${getApiBaseUrl()}/api/sync/playlists`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ playlists }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public static async addFavorite(track: Track): Promise<boolean> {
    const token = this.getToken();
    if (!token) return false;

    try {
      const res = await fetch(`${getApiBaseUrl()}/api/sync/favorites`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ track }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public static async removeFavorite(trackId: string): Promise<boolean> {
    const token = this.getToken();
    if (!token) return false;

    try {
      const res = await fetch(`${getApiBaseUrl()}/api/sync/favorites/${trackId}`, {
        method: 'DELETE',
        headers: this.getHeaders(),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  public static async recordHistory(track: Track): Promise<void> {
    const token = this.getToken();
    if (!token) return;

    try {
      await fetch(`${getApiBaseUrl()}/api/sync/history`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({ track }),
      });
    } catch {}
  }

  // Live YouTube Music Search via Backend
  public static async searchMusic(query: string): Promise<Track[]> {
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/search?q=${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) throw new Error('Search failed');
      return await res.json();
    } catch (e) {
      console.warn('[ApiClient] searchMusic error:', e);
      return [];
    }
  }

  // Unified Search: Songs, Real Albums, Artists from YouTube Music
  public static async searchAll(query: string): Promise<{
    songs: Track[];
    albums: { id: string; title: string; artist: string; year?: string; thumbnailUrl: string }[];
    artists: { id: string; name: string; subscribers?: string; thumbnailUrl: string }[];
  }> {
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/search/all?q=${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) throw new Error('Search all failed');
      return await res.json();
    } catch (e) {
      console.warn('[ApiClient] searchAll error:', e);
      return { songs: [], albums: [], artists: [] };
    }
  }

  // Fetch Real Album Details & Tracklist from YouTube Music
  public static async getAlbumDetail(browseId: string): Promise<{
    id: string;
    title: string;
    artist: string;
    artistId?: string;
    year?: string;
    description?: string;
    coverUrl: string;
    trackCount: number;
    tracks: Track[];
  } | null> {
    try {
      const isLive = await this.isServerAvailable();
      if (!isLive) return null;

      const res = await fetch(`${getApiBaseUrl()}/api/search/album/${encodeURIComponent(browseId)}`, {
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) throw new Error('Get album failed');
      return await res.json();
    } catch (e) {
      console.warn(`[ApiClient] getAlbumDetail error for ${browseId}:`, e);
      return null;
    }
  }

  // Fetch Real Artist Detail
  public static async getArtistDetail(artistIdOrName: string): Promise<ArtistDetail | null> {
    try {
      const isLive = await this.isServerAvailable();
      if (!isLive) return null;

      const res = await fetch(`${getApiBaseUrl()}/api/search/artist/${encodeURIComponent(artistIdOrName)}`, {
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) throw new Error('Get artist failed');
      return await res.json();
    } catch (e) {
      console.warn(`[ApiClient] getArtistDetail error for ${artistIdOrName}:`, e);
      return null;
    }
  }

  // Fetch Real Dynamic Home Feed (Popular releases, Studio Albums, Music Videos)
  public static async getHomeFeed(): Promise<HomeFeedData> {
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/search/home-feed`, {
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok) throw new Error('Get home feed failed');
      return await res.json();
    } catch (e) {
      console.warn('[ApiClient] getHomeFeed error:', e);
      return { newReleases: [], latestAlbums: [], musicVideos: [] };
    }
  }

  // Fetch Real Music Videos
  public static async getMusicVideos(): Promise<VideoItem[]> {
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/search/videos`, {
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error('Get videos failed');
      return await res.json();
    } catch (e) {
      console.warn('[ApiClient] getMusicVideos error:', e);
      return [];
    }
  }

  // Pre-resolve stream on backend to warm up server cache
  public static async resolveAudioStream(videoId: string): Promise<{ url: string; duration?: number } | null> {
    try {
      const res = await fetch(`${getApiBaseUrl()}/api/stream/resolve/${videoId}`, {
        headers: { 'bypass-tunnel-reminder': 'true' },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.url) return { url: data.url, duration: data.duration };
      }
      return null;
    } catch {
      return null;
    }
  }

  // Pre-warm multiple upcoming tracks in background (0ms server latency on skip)
  public static async prewarmStreams(videoIds: string[]): Promise<void> {
    if (!videoIds || videoIds.length === 0) return;
    try {
      await fetch(`${getApiBaseUrl()}/api/stream/prewarm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoIds }),
      });
    } catch {}
  }

  // Streaming Proxy URL
  public static getAudioStreamProxyUrl(videoId: string): string {
    return `${getApiBaseUrl()}/api/stream/proxy/${videoId}`;
  }
}
