import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

/**
 * Finds a preview picture (and a title) for a link the user saves.
 * YouTube needs no request: the thumbnail address comes from the video id.
 * Anything else is fetched once, with guards so a user-supplied URL can't make
 * the server reach internal addresses: http/https only, public IPs only (checked
 * again on every redirect), a short timeout, and only the first 512 KB is read.
 */

const TIMEOUT_MS = 4000;
const MAX_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;

export interface LinkPreview {
  image: string | null;
  title: string | null;
}

/** The video id of a YouTube watch, short, embed or shorts link. */
export function youtubeId(raw: string): string | null {
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^(www\.|m\.|music\.)/, '');
    let id: string | null = null;
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0] ?? null;
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/)?.[1] ?? null;
    }
    return id && /^[\w-]{6,20}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** True for loopback, private, link-local, CGNAT, multicast and other non-public addresses. */
function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a = 0, b = 0] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  const v6 = ip.toLowerCase();
  const mapped = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped?.[1]) return isPrivateIp(mapped[1]);
  return v6 === '::' || v6 === '::1' || /^f[cd]/.test(v6) || /^fe[89ab]/.test(v6) || v6.startsWith('ff');
}

/** Throws unless the URL is http(s) and every address its host resolves to is public. */
async function assertPublicUrl(url: URL): Promise<void> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('bad protocol');
  if (url.username || url.password) throw new Error('credentials in url');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) throw new Error('private address');
}

/** Reads at most MAX_BYTES of the body as text. */
async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.byteLength;
  }
  reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks).subarray(0, MAX_BYTES));
}

const decodeEntities = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();

/** content of the first <meta> whose property/name is one of `keys`. */
function metaContent(html: string, keys: string[]): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    if (key && keys.includes(key)) {
      const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1];
      if (content) return decodeEntities(content);
    }
  }
  return null;
}

/** Keeps only absolute http(s) image addresses, resolved against the page. */
function absoluteImage(src: string | null, base: URL): string | null {
  if (!src) return null;
  try {
    const u = new URL(src, base);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.href.length <= 2000 ? u.href : null;
  } catch {
    return null;
  }
}

/** Video title from YouTube's public oEmbed endpoint (a fixed host, so no address checks needed). */
async function youtubeTitle(id: string): Promise<string | null> {
  try {
    const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${watch}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return null;
    const data = (await res.json()) as { title?: unknown };
    return typeof data.title === 'string' ? data.title.slice(0, 255) : null;
  } catch {
    return null;
  }
}

export async function getLinkPreview(raw: string): Promise<LinkPreview> {
  const yt = youtubeId(raw);
  if (yt) return { image: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, title: await youtubeTitle(yt) };

  try {
    let url = new URL(raw);
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicUrl(url);
      const res = await fetch(url, {
        redirect: 'manual',
        signal,
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)', accept: 'text/html' },
      });
      const next = res.headers.get('location');
      if (res.status >= 300 && res.status < 400 && next) {
        res.body?.cancel().catch(() => {});
        url = new URL(next, url);
        continue;
      }
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) {
        res.body?.cancel().catch(() => {});
        return { image: null, title: null };
      }
      const html = await readCapped(res);
      const title =
        metaContent(html, ['og:title', 'twitter:title']) ??
        (html.match(/<title[^>]*>([^<]{1,300})<\/title>/i)?.[1] ? decodeEntities(html.match(/<title[^>]*>([^<]{1,300})<\/title>/i)![1]!) : null);
      return {
        image: absoluteImage(metaContent(html, ['og:image', 'og:image:url', 'og:image:secure_url', 'twitter:image', 'twitter:image:src']), url),
        title: title ? title.slice(0, 255) : null,
      };
    }
  } catch {
    // Unreachable, private, too slow or not a page: just no preview.
  }
  return { image: null, title: null };
}
