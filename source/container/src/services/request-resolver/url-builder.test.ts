// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: Apache-2.0

import { UrlBuilder } from './url-builder';
import { OriginConfiguration } from '../cache/domain/origin-cache';

describe('UrlBuilder.resolvePath', () => {
  const DOMAIN = 'https://example.com';
  const mockReq = (path: string) => ({ path } as any);

  describe('without originPath', () => {
    const origin: OriginConfiguration = {
      originDomain: DOMAIN,
      originPath: ''
    } as OriginConfiguration;

    it('should handle /path/image.png', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/path/image.png'), origin);
      expect(result).toBe(`${DOMAIN}/path/image.png`);
    });

    it('should handle /image.png', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/image.png'), origin);
      expect(result).toBe(`${DOMAIN}/image.png`);
    });
  });

  describe('with originPath having leading slash', () => {
    const origin: OriginConfiguration = {
      originDomain: DOMAIN,
      originPath: '/origin'
    } as OriginConfiguration;

    it('should handle /path/image.png with /origin', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/path/image.png'), origin);
      expect(result).toBe(`${DOMAIN}/origin/path/image.png`);
    });

    it('should handle /image.png with /origin', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/image.png'), origin);
      expect(result).toBe(`${DOMAIN}/origin/image.png`);
    });
  });

  describe('with originPath having trailing slash', () => {
    const origin: OriginConfiguration = {
      originDomain: DOMAIN,
      originPath: 'origin/'
    } as OriginConfiguration;

    it('should handle /path/image.png with origin/', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/path/image.png'), origin);
      expect(result).toBe(`${DOMAIN}/origin/path/image.png`);
    });

    it('should handle /image.png with origin/', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/image.png'), origin);
      expect(result).toBe(`${DOMAIN}/origin/image.png`);
    });
  });

  describe('with originPath having both leading and trailing slash', () => {
    const origin: OriginConfiguration = {
      originDomain: DOMAIN,
      originPath: '/origin/'
    } as OriginConfiguration;

    it('should handle /path/image.png with /origin/', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/path/image.png'), origin);
      expect(result).toBe(`${DOMAIN}/origin/path/image.png`);
    });

    it('should handle /image.png with /origin/', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/image.png'), origin);
      expect(result).toBe(`${DOMAIN}/origin/image.png`);
    });
  });

  describe('with originPath having no slashes', () => {
    const origin: OriginConfiguration = {
      originDomain: DOMAIN,
      originPath: 'origin'
    } as OriginConfiguration;

    it('should handle /path/image.png with origin', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/path/image.png'), origin);
      expect(result).toBe(`${DOMAIN}/origin/path/image.png`);
    });

    it('should handle /image.png with origin', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/image.png'), origin);
      expect(result).toBe(`${DOMAIN}/origin/image.png`);
    });
  });

  describe('edge cases', () => {
    it('should handle root path with no originPath', () => {
      const origin: OriginConfiguration = {
        originDomain: DOMAIN,
        originPath: ''
      } as OriginConfiguration;
      const result = UrlBuilder.buildOriginUrl(mockReq('/'), origin);
      expect(result).toBe(`${DOMAIN}/`);
    });

    it('should handle root path with originPath', () => {
      const origin: OriginConfiguration = {
        originDomain: DOMAIN,
        originPath: '/origin'
      } as OriginConfiguration;
      const result = UrlBuilder.buildOriginUrl(mockReq('/'), origin);
      expect(result).toBe(`${DOMAIN}/origin`);
    });
  });

  describe('originPath is prepended to the whole request path', () => {
    const origin: OriginConfiguration = {
      originDomain: DOMAIN,
      originPath: '/base/path/'
    } as OriginConfiguration;

    // The origin path is the base location on the origin; every directory of the request path
    // belongs below it, not in front of it.
    it('should place a multi-level request path below the originPath', () => {
      const result = UrlBuilder.buildOriginUrl(mockReq('/a/b/c/image.jpg'), origin);
      expect(result).toBe(`${DOMAIN}/base/path/a/b/c/image.jpg`);
    });
  });
});
