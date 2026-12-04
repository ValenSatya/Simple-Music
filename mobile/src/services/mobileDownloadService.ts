/**
 * AuraAudio Mobile Download Service
 * Manages permanent offline downloads in IndexedDB
 * Allows 100% offline audio playback (0ms latency & 0MB data usage)
 * Real-time download progress tracking (0% - 100%)
 */

import { Track } from '../types/music';

const DOWNLOAD_DB_NAME = 'AuraAudioDownloadsDB';
const DOWNLOAD_DB_VERSION = 1;
const DOWNLOAD_STORE = 'aura_downloads';

export interface DownloadedTrackRecord {
  id: string;
  track: Track;
  audioBlob: Blob;
  sizeBytes: number;
  downloadedAt: number;
}

type DownloadListener = () => void;

export class MobileDownloadService {
  private static dbPromise: Promise<IDBDatabase> | null = null;
  private static listeners: Set<DownloadListener> = new Set();
  private static downloadingIds: Set<string> = new Set();
  private static progressMap = new Map<string, number>(); // trackId -> percent (0-100)

  public static subscribe(listener: DownloadListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private static notify() {
    for (const l of this.listeners) {
      try {
        l();
      } catch {}
    }
  }

  private static setProgress(trackId: string, pct: number) {
    this.progressMap.set(trackId, Math.max(0, Math.min(100, pct)));
    this.notify();
  }

  public static getProgress(trackId: string): number | null {
    return this.progressMap.get(trackId) ?? null;
  }

  private static getDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DOWNLOAD_DB_NAME, DOWNLOAD_DB_VERSION);

      request.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(DOWNLOAD_STORE)) {
          const store = db.createObjectStore(DOWNLOAD_STORE, { keyPath: 'id' });
          store.createIndex('downloadedAt', 'downloadedAt', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    return this.dbPromise;
  }

  public static isDownloading(trackId: string): boolean {
    return this.downloadingIds.has(trackId);
  }

  public static async isDownloaded(trackId: string): Promise<boolean> {
    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const tx = db.transaction(DOWNLOAD_STORE, 'readonly');
        const store = tx.objectStore(DOWNLOAD_STORE);
        const req = store.get(trackId);
        req.onsuccess = () => resolve(!!req.result);
        req.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  public static async getDownloadedAudioUrl(trackId: string): Promise<string | null> {
    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const tx = db.transaction(DOWNLOAD_STORE, 'readonly');
        const store = tx.objectStore(DOWNLOAD_STORE);
        const req = store.get(trackId);
        req.onsuccess = () => {
          const record: DownloadedTrackRecord | undefined = req.result;
          if (record && record.audioBlob) {
            resolve(URL.createObjectURL(record.audioBlob));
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

  public static async getDownloadedTracks(): Promise<Track[]> {
    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const tx = db.transaction(DOWNLOAD_STORE, 'readonly');
        const store = tx.objectStore(DOWNLOAD_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
          const records: DownloadedTrackRecord[] = req.result || [];
          const tracks = records
            .sort((a, b) => b.downloadedAt - a.downloadedAt)
            .map((r) => ({
              ...r.track,
              isDownloaded: true,
            }));
          resolve(tracks);
        };
        req.onerror = () => resolve([]);
      });
    } catch {
      return [];
    }
  }

  /**
   * Download a track with real-time percentage progress (0 - 100%)
   */
  public static async downloadTrack(
    track: Track,
    resolvedStreamUrl?: string,
    onProgress?: (percent: number) => void
  ): Promise<boolean> {
    if (this.downloadingIds.has(track.id)) return false;

    this.downloadingIds.add(track.id);
    this.setProgress(track.id, 0);
    onProgress?.(0);
    this.notify();

    try {
      let fetchUrl = resolvedStreamUrl;
      const videoId = track.id && /^[a-zA-Z0-9_-]{11}$/.test(track.id)
        ? track.id
        : track.url?.match(/(?:v=|\/)([a-zA-Z0-9_-]{11})/)?.[1] || track.id;

      // 1. Resolve direct Google Video CDN stream URL (Max speed, direct from Google CDN)
      if (!fetchUrl || fetchUrl.includes('youtube.com/watch') || fetchUrl.includes('youtu.be/')) {
        const { MobileYoutubeService } = await import('./mobileYoutubeService');
        // Passing true forces direct client-side Innertube resolution straight from Google Video CDN
        fetchUrl = await MobileYoutubeService.resolveStreamUrl(videoId || track.url || track.id, true);
      }

      let blob: Blob | null = null;

      // 2. High-speed stream fetch with throttled progress updates to keep thread 100% responsive
      try {
        const response = await fetch(fetchUrl);
        if (response.ok) {
          if (response.body) {
            const contentLength = response.headers.get('content-length');
            const totalBytes = contentLength ? parseInt(contentLength, 10) : 0;
            const reader = response.body.getReader();
            const chunks: BlobPart[] = [];
            let receivedBytes = 0;
            let lastReportedPct = -1;
            let lastReportedTime = 0;

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) {
                chunks.push(value);
                receivedBytes += value.length;
                const now = Date.now();
                const pct = totalBytes > 0
                  ? Math.min(99, Math.round((receivedBytes / totalBytes) * 100))
                  : Math.min(99, Math.round((receivedBytes / (3.5 * 1024 * 1024)) * 100));

                // Throttled notification (max 15 times/sec) avoids freezing the JS event loop
                if (pct !== lastReportedPct && (now - lastReportedTime > 65 || pct === 99)) {
                  lastReportedPct = pct;
                  lastReportedTime = now;
                  this.setProgress(track.id, pct);
                  onProgress?.(pct);
                }
              }
            }
            blob = new Blob(chunks, { type: 'audio/mp4' });
            this.setProgress(track.id, 100);
            onProgress?.(100);
          } else {
            blob = await response.blob();
            this.setProgress(track.id, 100);
            onProgress?.(100);
          }
        }
      } catch (fetchErr) {
        console.warn('[MobileDownloadService] High-speed direct stream fetch notice:', fetchErr);
      }

      // 3. Fallback: Try backend proxy if direct fetch failed
      if (!blob && !fetchUrl.includes('/api/stream/proxy/')) {
        try {
          const { ApiClient } = await import('./apiClient');
          const proxyUrl = ApiClient.getAudioStreamProxyUrl(videoId || track.id);
          const proxyRes = await fetch(proxyUrl);
          if (proxyRes.ok) {
            blob = await proxyRes.blob();
            this.setProgress(track.id, 100);
            onProgress?.(100);
          }
        } catch (proxyFallbackErr) {
          console.warn('[MobileDownloadService] Proxy fallback notice:', proxyFallbackErr);
        }
      }

      // 4. Fallback: Native CapacitorHttp if standard fetch failed
      if (!blob && typeof window !== 'undefined' && (window as any).Capacitor?.isNativePlatform?.()) {
        try {
          const { CapacitorHttp } = await import('@capacitor/core');
          this.setProgress(track.id, 50);
          onProgress?.(50);
          const capRes = await CapacitorHttp.get({
            url: fetchUrl,
            responseType: 'blob',
          });
          if (capRes.data) {
            blob = new Blob([capRes.data], { type: 'audio/mp4' });
            this.setProgress(track.id, 100);
            onProgress?.(100);
          }
        } catch (capErr) {
          console.warn('[MobileDownloadService] Native CapacitorHttp download notice:', capErr);
        }
      }

      if (!blob || blob.size === 0) {
        throw new Error('Gagal mengunduh berkas audio.');
      }

      // 4. Save into IndexedDB
      const db = await this.getDB();
      const record: DownloadedTrackRecord = {
        id: track.id,
        track: { ...track, isDownloaded: true },
        audioBlob: blob,
        sizeBytes: blob.size,
        downloadedAt: Date.now(),
      };

      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(DOWNLOAD_STORE, 'readwrite');
        const store = tx.objectStore(DOWNLOAD_STORE);
        const req = store.put(record);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });

      this.downloadingIds.delete(track.id);
      this.progressMap.delete(track.id);
      this.notify();

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([15, 30, 15]);
        } catch {}
      }

      return true;
    } catch (e) {
      console.warn('[MobileDownloadService] Download failed for track:', track.title, e);
      this.downloadingIds.delete(track.id);
      this.progressMap.delete(track.id);
      this.notify();
      return false;
    }
  }

  /**
   * High-Speed Pipelined Batch Download for an entire playlist
   */
  public static async downloadPlaylist(
    tracks: Track[],
    onProgress?: (info: { completed: number; total: number; currentTrackTitle?: string; percent?: number }) => void,
    forceRedownload = false
  ): Promise<{ success: number; failed: number }> {
    let success = 0;
    let failed = 0;
    const { MobileYoutubeService } = await import('./mobileYoutubeService');

    // Pipeline: hold the pre-resolved stream promise for the current track
    let currentStreamPromise: Promise<string> | null = null;

    for (let i = 0; i < tracks.length; i++) {
      const t = tracks[i];
      try {
        if (!forceRedownload) {
          const already = await this.isDownloaded(t.id);
          if (already) {
            success++;
            onProgress?.({ completed: i + 1, total: tracks.length, currentTrackTitle: t.title, percent: 100 });
            currentStreamPromise = null;
            continue;
          }
        }

        // 1. Resolve current track stream (use pre-resolved promise if available for THIS track, otherwise resolve now)
        const targetVid = t.url || t.id;
        const streamPromise = currentStreamPromise || MobileYoutubeService.resolveStreamUrl(targetVid, true);

        // 2. Pre-warm next track stream in background while current track is downloading
        if (i + 1 < tracks.length) {
          const nextTrack = tracks[i + 1];
          const nextVid = nextTrack.url || nextTrack.id;
          currentStreamPromise = MobileYoutubeService.resolveStreamUrl(nextVid, true);
        } else {
          currentStreamPromise = null;
        }

        const resolvedUrl = await streamPromise.catch(() => undefined);

        onProgress?.({ completed: i, total: tracks.length, currentTrackTitle: t.title, percent: 0 });
        const ok = await this.downloadTrack(t, resolvedUrl, (trackPct) => {
          onProgress?.({ completed: i, total: tracks.length, currentTrackTitle: t.title, percent: trackPct });
        });
        if (ok) success++;
        else failed++;
        onProgress?.({ completed: i + 1, total: tracks.length, currentTrackTitle: t.title, percent: 100 });
      } catch {
        failed++;
        currentStreamPromise = null;
      }
    }
    this.notify();
    return { success, failed };
  }

  public static async removeDownload(trackId: string): Promise<boolean> {
    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(DOWNLOAD_STORE, 'readwrite');
        const store = tx.objectStore(DOWNLOAD_STORE);
        const req = store.delete(trackId);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      this.notify();
      return true;
    } catch {
      return false;
    }
  }

  public static async clearAllDownloads(): Promise<boolean> {
    try {
      const db = await this.getDB();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(DOWNLOAD_STORE, 'readwrite');
        const store = tx.objectStore(DOWNLOAD_STORE);
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
      this.notify();
      return true;
    } catch {
      return false;
    }
  }

  public static async getTotalDownloadedBytes(): Promise<number> {
    try {
      const db = await this.getDB();
      return new Promise((resolve) => {
        const tx = db.transaction(DOWNLOAD_STORE, 'readonly');
        const store = tx.objectStore(DOWNLOAD_STORE);
        const req = store.getAll();
        req.onsuccess = () => {
          const records: DownloadedTrackRecord[] = req.result || [];
          const total = records.reduce((acc, r) => acc + (r.sizeBytes || 0), 0);
          resolve(total);
        };
        req.onerror = () => resolve(0);
      });
    } catch {
      return 0;
    }
  }
}
