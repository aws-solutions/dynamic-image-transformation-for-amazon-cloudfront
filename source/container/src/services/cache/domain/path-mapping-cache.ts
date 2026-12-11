// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: Apache-2.0

import { TrieCache } from '../implementations/trie-cache';
import { PATH_MAPPING_CACHE_CONFIG } from '../config/cache-defaults';
import { normalizePath } from '../utils/simplified-cache-key';
import { DDBDriver } from '../../database/ddb-driver.interface';
import { ddbDriver } from '../../database';

/**
 * Path mapping cache manager.
 * Startup-only snapshot loaded by warmCache(); a miss returns null and never reads DynamoDB.
 * Changes arrive only via DDB stream -> utility-lambda -> ECS force-new-deployment (new tasks re-warm).
 * Uses trie structure for efficient hierarchical path-based lookups.
 * Handles caching of path-to-policy/origin mappings for request routing.
 */
export class PathMappingCache {
  private cache: TrieCache<PathMapping>;
  private ddbDriver: DDBDriver;

  constructor() {
    this.cache = new TrieCache<PathMapping>(PATH_MAPPING_CACHE_CONFIG);
    this.ddbDriver = ddbDriver.instance;
  }

  /**
   * Find the best matching path mapping using longest prefix matching
   * This is the primary method for request routing
   */
  async findBestMatch(requestPath: string): Promise<PathMapping | null> {
    // Patterns are stored lower-cased and slash-collapsed; the requested path must
    // be normalized the same way or an uppercase segment never matches its pattern.
    return await this.cache.findLongestPrefix(normalizePath(requestPath));
  }

  /**
   * Manually cache a path mapping
   */
  async cachePathMapping(mapping: PathMapping): Promise<void> {
    const cacheKey = normalizePath(mapping.pathPattern);
    await this.cache.set(cacheKey, mapping);
  }

  /**
   * Remove path mapping from cache
   */
  async invalidatePathMapping(pathPattern: string): Promise<void> {
    const cacheKey = normalizePath(pathPattern);
    await this.cache.delete(cacheKey);
  }

  /**
   * Bulk cache path mappings (useful for warming cache)
   */
  async bulkCachePathMappings(mappings: PathMapping[]): Promise<void> {
    for (const mapping of mappings) {
      await this.cachePathMapping(mapping);
    }
  }

  async getContents(): Promise<PathMapping[]> {
    return await this.cache.getAll();
  }

  async size(): Promise<number> {
    return await this.cache.size();
  }

  async warmCache(): Promise<void> {
    const mappings = await this.ddbDriver.getAllPathMappings();
    for (const mapping of mappings) {
      await this.cachePathMapping(mapping);
    }
  }


}

/**
 * Path mapping configuration for request routing
 */
export interface PathMapping {
  pathPattern: string;
  originId: string;
  policyId?: string;
}
