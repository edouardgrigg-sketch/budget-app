(function initialiseServiceWorkerPolicy(global) {
  'use strict';

  const SENSITIVE_PREFIX = /^\/(?:api|auth|login|logout|oauth|oidc|cdr|callback|callbacks|consent|redirect|provider|providers|webhook|webhooks|financial-data|accounts|transactions|tokens?)(?:\/|$)/i;
  const DATA_EXTENSION = /\.(?:json|csv)(?:$|\?)/i;
  const DATA_CONTENT_TYPE = /(?:application\/(?:[a-z0-9.-]+\+)?json|text\/csv|application\/csv)/i;

  function requestUrl(request, origin) {
    try {
      return new URL(request.url, origin);
    } catch {
      return null;
    }
  }

  function isSameOrigin(request, origin) {
    const url = requestUrl(request, origin);
    return Boolean(url && url.origin === origin);
  }

  function isSensitiveRequest(request, origin) {
    const url = requestUrl(request, origin);
    if (!url || url.origin !== origin) return true;
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname).replace(/\/{2,}/g, '/');
    } catch {
      return true;
    }
    if (/%[0-9a-f]{2}/i.test(pathname)) return true;
    const sensitiveQuery = [...url.searchParams.keys()]
      .some(key => /^(?:code|state|.*token.*|consent|account|transaction|redirect(?:_uri)?)$/i.test(key));
    return SENSITIVE_PREFIX.test(pathname) || DATA_EXTENSION.test(pathname) || sensitiveQuery;
  }

  function canCacheResponse(response) {
    if (!response || !response.ok || response.type === 'opaque') return false;
    const cacheControl = response.headers?.get?.('Cache-Control') || '';
    const contentType = response.headers?.get?.('Content-Type') || '';
    return !/(?:^|,)\s*(?:no-store|private)\b/i.test(cacheControl) && !DATA_CONTENT_TYPE.test(contentType);
  }

  function canUseNavigationFallback(request, origin) {
    if (!request || request.method !== 'GET' || !isSameOrigin(request, origin) || isSensitiveRequest(request, origin)) return false;
    const accept = request.headers?.get?.('Accept') || '';
    return request.mode === 'navigate' && request.destination === 'document' && /text\/html/i.test(accept);
  }

  const api = Object.freeze({
    canCacheResponse,
    canUseNavigationFallback,
    isSameOrigin,
    isSensitiveRequest,
  });

  Object.defineProperty(global, 'WealthSWPolicy', {
    configurable: false,
    enumerable: true,
    value: api,
    writable: false,
  });
})(typeof globalThis === 'object' ? globalThis : self);
