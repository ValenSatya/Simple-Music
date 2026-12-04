import { MobileYoutubeService } from './mobileYoutubeService';

/**
 * Simple Music Stream Resolver
 * Unified façade delegating to the optimized MobileYoutubeService engine.
 */
export class MobileStreamResolver {
  public static extractVideoId(videoIdOrQuery: string): string | null {
    return MobileYoutubeService.extractVideoId(videoIdOrQuery);
  }

  public static hasCache(_videoId: string): boolean {
    return false;
  }

  public static clearCache(videoId?: string): void {
    MobileYoutubeService.clearStreamCache(videoId);
  }

  public static async preWarmStream(videoId: string): Promise<void> {
    MobileYoutubeService.preWarmTrack(videoId);
  }

  public static async resolveStreamUrl(
    videoIdOrQuery: string,
    _highQuality: boolean = true
  ): Promise<string> {
    return MobileYoutubeService.resolveStreamUrl(videoIdOrQuery, true);
  }
}
