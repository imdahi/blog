/**
 * whour.worker.js — visitor card edge API for dahi.icu
 *
 * Deploy target: a Cloudflare Worker route such as capi.example.com/whour
 * (the blog's footer calls it through params.footApi.whour).
 *
 *   GET /whour  ->  {
 *     connectionInfo, cfInfo, headers, utcTime
 *   }
 *
 * Everything is served from the request itself; nothing is stored. Client IPs
 * are masked by default (MASK_IP=true) so the endpoint never echoes a full
 * address back into page HTML.
 */

const ALLOWED_ORIGINS = ['*'];

function cors(origin) {
  const allow = ALLOWED_ORIGINS.includes('*') ? '*' : origin || '';
  return {
    'access-control-allow-origin': allow,
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

function maskIp(ip) {
  if (!ip) return '';

  if (ip.includes(':')) {
    // IPv6: keep the first two hextets.
    return ip.split(':').slice(0, 2).join(':') + '::';
  }

  const parts = ip.split('.');
  if (parts.length !== 4) return ip;
  return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
}

function jsonResponse(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...cors(origin),
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('origin') || '';
    const mask = String(env?.MASK_IP ?? 'true') !== 'false';

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors(origin) });
    }

    if (url.pathname !== '/whour' && url.pathname !== '/') {
      return jsonResponse({ error: 'not_found' }, 404, origin);
    }

    if (request.method !== 'GET') {
      return jsonResponse({ error: 'method_not_allowed' }, 405, origin);
    }

    const cf = request.cf || {};
    const headers = request.headers;
    const clientIp = headers.get('cf-connecting-ip') || '';

    const body = {
      connectionInfo: {
        hostname: url.hostname,
        pathname: url.pathname,
        protocol: cf.httpProtocol || '',
        tlsVersion: cf.tlsVersion || '',
        tlsCipher: cf.tlsCipher || '',
      },
      cfInfo: {
        clientTcpRtt: cf.clientTcpRtt ?? null,
        latitude: cf.latitude || '',
        longitude: cf.longitude || '',
        continent: cf.continent || '',
        country: cf.country || '',
        region: cf.region || '',
        city: cf.city || '',
        timezone: cf.timezone || '',
        asn: cf.asn ?? '',
        asOrganization: cf.asOrganization || '',
        colo: cf.colo || '',
        httpProtocol: cf.httpProtocol || '',
        isHTTP2: String(cf.httpProtocol || '').startsWith('HTTP/2'),
        isQUIC: String(cf.httpProtocol || '') === 'HTTP/3',
      },
      headers: {
        accept: headers.get('accept') || '',
        'accept-encoding': headers.get('accept-encoding') || '',
        'accept-language': headers.get('accept-language') || '',
        'cf-connecting-ip': mask ? maskIp(clientIp) : clientIp,
        'cf-ipcountry': headers.get('cf-ipcountry') || '',
        'cf-ray': headers.get('cf-ray') || '',
        referer: headers.get('referer') || '',
        'user-agent': headers.get('user-agent') || '',
        'x-real-ip': mask ? maskIp(headers.get('x-real-ip') || '') : headers.get('x-real-ip') || '',
      },
      utcTime: new Date().toISOString(),
    };

    return jsonResponse(body, 200, origin);
  },
};
