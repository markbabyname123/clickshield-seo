// GET /api/fetch?url=https://example.com/page  ->  { url, status, html }
const MAX_BYTES = 1500000;
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;
const UA = 'Mozilla/5.0 (compatible; ClickShieldBot/1.0; +https://clickshield-seo.pages.dev/)';
const BLOCKED_TLDS = /^(localhost|local|internal|intranet|lan|home|corp|test|invalid|example|onion|arpa)$/i;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
  });
}

// Returns a URL object or throws an Error with a user-safe message.
export function checkTarget(input) {
  let u;
  try { u = new URL(String(input || '').trim()); } catch { throw new Error('Enter a valid page URL.'); }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error('Only http and https URLs are supported.');
  if (u.username || u.password) throw new Error('URLs with credentials are not allowed.');
  if (u.port && u.port !== '80' && u.port !== '443') throw new Error('Custom ports are not allowed.');
  const h = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!h || h.includes(':') || h.startsWith('[')) throw new Error('IP addresses are not allowed.');
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h)) throw new Error('Enter a public website address.');
  const tld = h.split('.').pop();
  if (/^\d+$/.test(tld) || /^0x/i.test(tld) || BLOCKED_TLDS.test(tld) || !(/^[a-z]{2,}$/.test(tld) || tld.startsWith('xn--'))) throw new Error('Enter a public website address.');
  u.hash = '';
  return u;
}

export async function onRequestGet({ request }) {
  const origin = request.headers.get('origin');
  if (origin) {
    try { if (new URL(origin).host !== new URL(request.url).host) return json({ error: 'Cross-origin requests are not allowed.', status: 0 }, 403); } catch { return json({ error: 'Bad origin.', status: 0 }, 403); }
  }
  let target;
  try { target = checkTarget(new URL(request.url).searchParams.get('url')); }
  catch (e) { return json({ error: e.message, status: 0 }, 400); }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    let res, current = target;
    for (let hop = 0; ; hop++) {
      res = await fetch(current.href, {
        method: 'GET', redirect: 'manual', signal: ctrl.signal,
        headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', 'accept-language': 'en-US,en;q=0.8' },
      });
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        if (hop >= MAX_REDIRECTS) return json({ error: 'Too many redirects.', status: res.status }, 502);
        try { current = checkTarget(new URL(res.headers.get('location'), current).href); }
        catch { return json({ error: 'The page redirected somewhere that can’t be fetched.', status: res.status }, 502); }
        try { await res.body?.cancel(); } catch {}
        continue;
      }
      break;
    }
    const type = res.headers.get('content-type') || '';
    if (!res.ok) { try { await res.body?.cancel(); } catch {} return json({ error: 'The site returned HTTP ' + res.status + '.', status: res.status }, 502); }
    if (!/text\/html|application\/xhtml\+xml/i.test(type)) { try { await res.body?.cancel(); } catch {} return json({ error: 'That URL is not an HTML page.', status: res.status }, 502); }
    const reader = res.body.getReader();
    const chunks = []; let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) { try { await reader.cancel(); } catch {} break; }
      chunks.push(value);
    }
    const all = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
    let off = 0; for (const c of chunks) { all.set(c, off); off += c.byteLength; }
    const cs = (/charset=([\w-]+)/i.exec(type) || [])[1] || 'utf-8';
    let html;
    try { html = new TextDecoder(cs).decode(all); } catch { html = new TextDecoder('utf-8').decode(all); }
    if (!html.trim()) return json({ error: 'The page was empty.', status: res.status }, 502);
    return json({ url: current.href, status: res.status, html });
  } catch (e) {
    if (e && e.name === 'AbortError') return json({ error: 'The site took too long to respond.', status: 0 }, 504);
    return json({ error: 'Couldn’t reach that site.', status: 0 }, 502);
  } finally { clearTimeout(timer); }
}
