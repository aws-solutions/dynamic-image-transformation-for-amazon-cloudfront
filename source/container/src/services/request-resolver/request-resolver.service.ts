// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: Apache-2.0

import { Request } from 'express';
import { MappingResolver } from './mapping-resolver/mapping-resolver';
import { MappingResolutionResult } from './mapping-resolver/mapping-resolver.interface';
import { OriginResolver } from './origin-resolver/origin-resolver';
import { RequestValidator } from './validation/request-validator';
import { ConnectionManager } from './connection-manager/connection-manager';
import { ValidationError } from './errors/validation.error';
import { OriginNotFoundError } from './errors/origin-not-found.error';
import { ConnectionError } from './errors/connection.error';
import { ImageProcessingError } from '../image-processing/types';
import { CacheRegistry } from '../cache/cache-registry';
import { OriginConfiguration } from '../cache/domain/origin-cache';
import { ImageProcessingRequest } from '../../types/image-processing-request';
import { UrlBuilder } from './url-builder';



export class RequestResolverService {
  // Singleton instance persists across all HTTP requests in the Node.js process
  private static instance: RequestResolverService;

  constructor(
    private mappingResolver: MappingResolver,
    private originResolver: OriginResolver,
    private requestValidator: RequestValidator,
    private connectionManager: ConnectionManager
  ) {}

  async resolve(req: Request, imageRequest: ImageProcessingRequest): Promise<void> {

    try {
      // Step 1: Validate the incoming request
      this.requestValidator.validateRequest(req);

      let originResult: OriginConfiguration;
      let policyId: string | null = null;
      // Path pattern to strip from the origin request (only set for path mappings that opt in)
      let stripPattern: string | undefined;

      // Step 1.5: Check for custom header override
      // The override skips mappings and mapping policies entirely. It is safe only because the header is in the
      // CloudFront cache key (constructs/lib/v8/stacks/image-processing-stack.ts) and UrlValidator enforces
      // https and rejects private/link-local IP literals.
      const customHeaderName = process.env.CUSTOM_ORIGIN_HEADER;
      
      if (customHeaderName && req.headers[customHeaderName]) {
        const customOriginDomain = req.headers[customHeaderName] as string;
        
        // Validate header value is a proper URL
        let customOriginUrl: URL;
        try {
          customOriginUrl = new URL(customOriginDomain);
        } catch (error) {
          throw new ValidationError(`Invalid origin override header value`, `Invalid origin override header value. ${customOriginDomain}`);
        }
        // Host only: the header is client-supplied and may carry userinfo or query tokens.
        console.log(JSON.stringify({
          requestId: imageRequest.requestId,
          component: 'RequestResolver',
          operation: 'custom_origin_override',
          headerName: customHeaderName,
          originHost: customOriginUrl.host
        }));
        
        // Create synthetic OriginConfiguration
        originResult = {
          originId: 'custom-header-override',
          originName: 'Custom Header Override',
          originDomain: customOriginDomain,
          originPath: undefined,
          originHeaders: undefined
        };
      } else {
        // Step 2: Resolve mapping using existing cache services
        const mappingResult = await this.mappingResolver.resolve(req, imageRequest);

        // Step 3: Try to resolve origin configuration (may be null for fallback)
        originResult = await this.originResolver.resolve(mappingResult.selectedMapping);
        policyId = mappingResult.selectedMapping.policyId;
        if (mappingResult.resolvedBy === 'path' && mappingResult.pathMatch?.stripPathPattern) {
          stripPattern = mappingResult.pathMatch.pathPattern;
        }
      }

      // Step 4: Build final URL
      const finalUrl = UrlBuilder.buildOriginUrl(req, originResult, stripPattern);

      // Step 5: Fetch the origin image once; validates TLS, status and content type on the way
      await this.connectionManager.fetchOriginImage(finalUrl, imageRequest, originResult?.originHeaders);
      
      // Step 6: Populate origin information in shared request object
      imageRequest.origin = {
        url: finalUrl,
        headers: originResult?.originHeaders
      };

      imageRequest.policy = policyId ? { id: policyId } : null;
    } catch (error) {
      // Re-throw known errors as-is
      if (error instanceof ValidationError || 
          error instanceof OriginNotFoundError || 
          error instanceof ConnectionError ||
          error instanceof ImageProcessingError) {
        throw error;
      }
      // Wrap unknown errors
      throw new Error(`Request resolution failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get singleton instance of RequestResolverService
   */
  static getInstance(): RequestResolverService {
    if (!RequestResolverService.instance) {
      const cacheRegistry = CacheRegistry.getInstance();
      
      const requestValidator = new RequestValidator();
      const mappingResolver = new MappingResolver(
        cacheRegistry.getPathMappingCache(),
        cacheRegistry.getHeaderMappingCache()
      );
      const originResolver = new OriginResolver(cacheRegistry.getOriginCache());
      const connectionManager = new ConnectionManager();
      
      RequestResolverService.instance = new RequestResolverService(
        mappingResolver, 
        originResolver, 
        requestValidator,
        connectionManager
      );
    }
    
    return RequestResolverService.instance;
  }
}