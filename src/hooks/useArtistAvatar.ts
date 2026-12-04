import { useState, useEffect } from 'react';

// In-memory cache for ultra-fast instant rendering
const avatarCache = new Map<string, string>();
const STORAGE_KEY = 'aura_artist_avatar_cache';

// Load from persistent localStorage
try {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const parsed = JSON.parse(saved);
    Object.entries(parsed).forEach(([key, val]) => {
      if (typeof val === 'string' && val.startsWith('http')) {
        avatarCache.set(key, val);
      }
    });
  }
} catch {
  // ignore
}

function saveCache() {
  try {
    const obj: Record<string, string> = {};
    let count = 0;
    for (const [k, v] of avatarCache.entries()) {
      if (count++ > 300) break;
      obj[k] = v;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore
  }
}

/**
 * Extracts the primary artist name from collaborative or featured strings.
 * e.g. "Rosa Walton & Hallie Coggins" -> "Rosa Walton"
 * e.g. "Steve Lacy feat. Fousheé" -> "Steve Lacy"
 */
function extractPrimaryArtist(artistString: string): string {
  if (!artistString) return '';
  return artistString
    .split(/[,&/]|feat\.|ft\./i)[0]
    .replace(/[()]/g, '')
    .trim();
}

/**
 * Fetches the real official artist avatar photo (via Electron YTMusic or Deezer).
 * NEVER returns the album cover image.
 */
export async function fetchArtistAvatar(artistName: string): Promise<string | null> {
  const cleanName = (artistName || '').trim();
  if (!cleanName) return null;

  const primary = extractPrimaryArtist(cleanName);
  const cacheKey = primary.toLowerCase();

  if (avatarCache.has(cacheKey)) {
    return avatarCache.get(cacheKey)!;
  }

  // 1. Try Electron API if available
  if (window.electronAPI?.getArtistDetails) {
    try {
      const details = await window.electronAPI.getArtistDetails('', primary);
      if (details?.thumbnailUrl && !details.thumbnailUrl.includes('default_artist')) {
        avatarCache.set(cacheKey, details.thumbnailUrl);
        saveCache();
        return details.thumbnailUrl;
      }
      if (details?.bannerUrl) {
        avatarCache.set(cacheKey, details.bannerUrl);
        saveCache();
        return details.bannerUrl;
      }
    } catch {
      // ignore
    }
  }

  // 2. Fetch official artist profile picture from Deezer Artist API
  try {
    const res = await fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(primary)}`);
    if (res.ok) {
      const json = await res.json();
      const pic = json.data?.[0]?.picture_medium || json.data?.[0]?.picture_big;
      if (pic && typeof pic === 'string') {
        avatarCache.set(cacheKey, pic);
        saveCache();
        return pic;
      }
    }
  } catch {
    // ignore
  }

  return null;
}

export function useArtistAvatar(artistName?: string): {
  avatarUrl: string | null;
  primaryArtist: string;
} {
  const primary = extractPrimaryArtist(artistName || '');
  const cacheKey = primary.toLowerCase();
  const cached = avatarCache.get(cacheKey) || null;

  const [avatarUrl, setAvatarUrl] = useState<string | null>(cached);

  useEffect(() => {
    let isMounted = true;
    if (!primary) {
      setAvatarUrl(null);
      return;
    }

    const currentCached = avatarCache.get(cacheKey);
    if (currentCached) {
      setAvatarUrl(currentCached);
      return;
    }

    fetchArtistAvatar(primary).then((url) => {
      if (isMounted && url) {
        setAvatarUrl(url);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [primary, cacheKey]);

  return { avatarUrl, primaryArtist: primary };
}
