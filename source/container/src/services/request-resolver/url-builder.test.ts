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
      expect(result).toBe(`${DOMAIN}/path/origin/image.png`);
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
      expect(result).toBe(`${DOMAIN}/path/origin/image.png`);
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
      expect(result).toBe(`${DOMAIN}/path/origin/image.png`);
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
      expect(result).toBe(`${DOMAIN}/path/origin/image.png`);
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

  describe('stripPattern removes the matched path pattern', () => {
    const plain = { originDomain: DOMAIN, originPath: '' } as OriginConfiguration;
    const withPath = { originDomain: DOMAIN, originPath: '/origin' } as OriginConfiguration;

    it('keeps the full path without a stripPattern', () => {
      expect(UrlBuilder.buildOriginUrl(mockReq('/api/x/img.png'), plain)).toBe(`${DOMAIN}/api/x/img.png`);
    });

    it('strips a wildcard pattern prefix', () => {
      expect(UrlBuilder.buildOriginUrl(mockReq('/api/x/img.png'), plain, '/api/*')).toBe(`${DOMAIN}/x/img.png`);
    });

    it('strips a multi-segment pattern', () => {
      expect(UrlBuilder.buildOriginUrl(mockReq('/media/images/a/b.jpg'), plain, '/media/images/*')).toBe(
        `${DOMAIN}/a/b.jpg`
      );
    });

    it('matches case-insensitively and keeps the case of the rest', () => {
      expect(UrlBuilder.buildOriginUrl(mockReq('/API/X/Img.PNG'), plain, '/api/*')).toBe(`${DOMAIN}/X/Img.PNG`);
    });

    it('consumes one segment per inner wildcard', () => {
      expect(UrlBuilder.buildOriginUrl(mockReq('/a/b/c/img.png'), plain, '/a/*/c/*')).toBe(`${DOMAIN}/img.png`);
    });

    it('reduces an exact pattern match to the root', () => {
      expect(UrlBuilder.buildOriginUrl(mockReq('/logo.png'), plain, '/logo.png')).toBe(`${DOMAIN}/`);
      expect(UrlBuilder.buildOriginUrl(mockReq('/logo.png'), withPath, '/logo.png')).toBe(`${DOMAIN}/origin`);
    });

    it('accepts a pattern with a trailing slash', () => {
      expect(UrlBuilder.buildOriginUrl(mockReq('/api/img.png'), plain, '/api/')).toBe(`${DOMAIN}/img.png`);
    });

    it('keeps a trailing slash of the remaining path', () => {
      expect(UrlBuilder.stripPathPattern('/api/dir/', '/api/*')).toBe('/dir/');
    });

    it('leaves the path unchanged when the prefix does not match', () => {
      expect(UrlBuilder.stripPathPattern('/other/img.png', '/api/*')).toBe('/other/img.png');
      expect(UrlBuilder.stripPathPattern('/api', '/api/images/*')).toBe('/api');
    });

    it('does nothing for the catch-all pattern', () => {
      expect(UrlBuilder.stripPathPattern('/a/img.png', '/*')).toBe('/a/img.png');
    });
  });
});
