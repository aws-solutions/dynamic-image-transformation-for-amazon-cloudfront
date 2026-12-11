// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: Apache-2.0

import { Request } from 'express';
import { OriginConfiguration } from '../cache/domain/origin-cache';

export class UrlBuilder {
  static buildOriginUrl(req: Request, originResult: OriginConfiguration): string {
    const path = this.buildFullPath(req.path, originResult);
    return originResult.originDomain + path;
  }

  // originPath is the base location on the origin, so it is prepended to the whole request path
  // (/a/img.png + /o -> /o/a/img.png), matching the Admin UI's "path to append to the origin domain name".
  private static buildFullPath(requestPath: string, originResult: OriginConfiguration): string {
    const startsWithSlash = requestPath.startsWith('/');
    // A bare "/" request adds nothing below the origin path.
    const resourcePath = requestPath === '/' && originResult.originPath ? '' : requestPath;

    const result = this.joinPathSegments(originResult.originPath ?? '', resourcePath);
    return startsWithSlash && !result.startsWith('/') ? '/' + result : result;
  }

  private static joinPathSegments(...segments: string[]): string {
    const filtered = segments.filter(s => s.length > 0);
    if (filtered.length === 0) return '';
    
    const normalized = filtered.map((segment, index) => {
      let result = segment;
      if (index > 0 && result.startsWith('/')) {
        result = result.substring(1);
      }
      if (index < filtered.length - 1 && result.endsWith('/')) {
        result = result.slice(0, -1);
      }
      return result;
    });
    
    return normalized.join('/');
  }
}
