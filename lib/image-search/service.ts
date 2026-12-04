import { ImageCandidate, ImageSearchOptions, ImageSearchProvider } from './types';
import { GoogleCustomSearchProvider } from './providers/google-custom-search.provider';
import { SerpSearchProvider } from './providers/serp-search.provider';
import { MockSearchProvider } from './providers/mock-search.provider';

export interface IImageSearchService {
  search(query: string, options?: ImageSearchOptions): Promise<ImageCandidate[]>;
  getProviderName(): string;
}

export class ImageSearchService implements IImageSearchService {
  private readonly customProvider?: ImageSearchProvider;

  constructor(customProvider?: ImageSearchProvider) {
    this.customProvider = customProvider;
  }

  private resolveProvider(): ImageSearchProvider {
    if (this.customProvider) {
      return this.customProvider;
    }
    if (process.env.GOOGLE_SEARCH_API_KEY && process.env.GOOGLE_SEARCH_CX) {
      return new GoogleCustomSearchProvider();
    }
    if (
      process.env.SERPAPI_API_KEY?.trim() ||
      process.env.SERP_API_KEY?.trim() ||
      process.env.SERPER_API_KEY?.trim()
    ) {
      return new SerpSearchProvider();
    }
    if (process.env.VITEST === 'true') {
      return new MockSearchProvider();
    }
    // In production without keys, SerpSearchProvider throws a clear missing-key error
    return new SerpSearchProvider();
  }

  getProviderName(): string {
    return this.resolveProvider().name;
  }

  async search(query: string, options?: ImageSearchOptions): Promise<ImageCandidate[]> {
    if (!query || !query.trim()) {
      return [];
    }

    return await this.resolveProvider().search(query.trim(), options);
  }
}

export const defaultImageSearchService = new ImageSearchService();
