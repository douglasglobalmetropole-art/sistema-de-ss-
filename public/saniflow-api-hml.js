'use strict';

(() => {
  const FRONTEND_HML = 'hml.saniflow.app';
  const API_ORIGIN = 'https://api.saniflow.app';
  const DIVISOES = new Set([
    'recepcao', 'campo', 'baixar', 'encerradas', 'tramitacao'
  ]);

  if (window.location.hostname !== FRONTEND_HML) return;

  const originalFetch = window.fetch.bind(window);

  function apiUrl(input) {
    if (typeof input !== 'string' && !(input instanceof URL)) return null;

    const url = new URL(String(input), window.location.href);
    if (url.origin !== window.location.origin) return null;

    const parts = url.pathname.split('/').filter(Boolean);
    const isApi = parts[0] === 'api';
    const isApiDivisao =
      parts.length >= 2 &&
      DIVISOES.has(parts[0]) &&
      parts[1] === 'api';

    if (!isApi && !isApiDivisao) return null;

    url.protocol = 'https:';
    url.host = 'api.saniflow.app';
    return url.toString();
  }

  window.fetch = function saniflowHmlFetch(input, init) {
    const target = apiUrl(input);

    if (!target) {
      return originalFetch(input, init);
    }

    return originalFetch(target, {
      ...init,
      credentials: 'include'
    });
  };


  const originalXhrOpen = XMLHttpRequest.prototype.open;

  XMLHttpRequest.prototype.open = function saniflowHmlXhrOpen(
    method,
    url,
    ...rest
  ) {
    return originalXhrOpen.call(this, method, apiUrl(url) || url, ...rest);
  };

  console.info('[Saniflow HML] API direcionada para api.saniflow.app');
})();
