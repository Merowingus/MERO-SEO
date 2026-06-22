const ENTITY_MAP = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};

export function decodeHtml(value = '') {
  return String(value)
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (match) => ENTITY_MAP[match] || match)
    .replace(/\s+/g, ' ')
    .trim();
}

export function stripHtml(html = '') {
  return decodeHtml(
    String(html)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  );
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return decodeHtml(match?.[2] || match?.[3] || match?.[4] || '');
}

function tagText(html, tagName) {
  const match = html.match(new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i'));
  return decodeHtml(stripHtml(match?.[1] || ''));
}

export function parseRobotsTxt(text = '', userAgent = 'MEROSeoBot') {
  const groups = [];
  let current = null;

  String(text)
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*/, '').trim())
    .filter(Boolean)
    .forEach((line) => {
      const index = line.indexOf(':');
      if (index === -1) return;
      const key = line.slice(0, index).trim().toLowerCase();
      const value = line.slice(index + 1).trim();

      if (key === 'user-agent') {
        current = { agents: [value.toLowerCase()], allow: [], disallow: [], crawlDelay: 0 };
        groups.push(current);
        return;
      }

      if (!current) return;
      if (key === 'allow') current.allow.push(value);
      if (key === 'disallow' && value) current.disallow.push(value);
      if (key === 'crawl-delay') current.crawlDelay = Number(value) || 0;
    });

  const target = userAgent.toLowerCase();
  const exact = groups.find((group) => group.agents.some((agent) => target.includes(agent) && agent !== '*'));
  const wildcard = groups.find((group) => group.agents.includes('*'));
  return exact || wildcard || { allow: [], disallow: [], crawlDelay: 0 };
}

function pathMatches(pathname, rule) {
  if (!rule) return false;
  const escaped = rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}`).test(pathname);
}

export function isAllowedByRobots(url, rules) {
  const pathname = new URL(url).pathname;
  const allowMatch = [...(rules.allow || [])].sort((a, b) => b.length - a.length).find((rule) => pathMatches(pathname, rule));
  const disallowMatch = [...(rules.disallow || [])].sort((a, b) => b.length - a.length).find((rule) => pathMatches(pathname, rule));

  if (!disallowMatch) return true;
  if (allowMatch && allowMatch.length >= disallowMatch.length) return true;
  return false;
}

export function normalizeUrl(href, baseUrl, origin) {
  try {
    const url = new URL(href, baseUrl);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    if (url.origin !== origin) return null;
    url.hash = '';
    url.searchParams.sort();
    const normalized = url.toString();
    return normalized.endsWith('/') && url.pathname !== '/' ? normalized.slice(0, -1) : normalized;
  } catch {
    return null;
  }
}

export function collectLinks(html, pageUrl, origin) {
  const links = new Set();
  for (const match of String(html).matchAll(/<a\b[^>]*href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi)) {
    const href = match[2] || match[3] || match[4] || '';
    const normalized = normalizeUrl(href, pageUrl, origin);
    if (normalized) links.add(normalized);
  }
  return [...links];
}

function extractMetaDescription(html) {
  for (const match of String(html).matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    if (attr(tag, 'name').toLowerCase() === 'description') return attr(tag, 'content');
  }
  return '';
}

function extractCanonical(html, pageUrl) {
  for (const match of String(html).matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    if (attr(tag, 'rel').toLowerCase().split(/\s+/).includes('canonical')) {
      try {
        return new URL(attr(tag, 'href'), pageUrl).toString();
      } catch {
        return attr(tag, 'href');
      }
    }
  }
  return '';
}

function extractSchemaTypes(html) {
  const types = new Set();
  for (const match of String(html).matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    const raw = match[1].trim();
    try {
      const parsed = JSON.parse(raw);
      const nodes = Array.isArray(parsed) ? parsed : [parsed, ...(Array.isArray(parsed['@graph']) ? parsed['@graph'] : [])];
      nodes.forEach((node) => {
        const type = node?.['@type'];
        if (Array.isArray(type)) type.forEach((item) => types.add(String(item)));
        else if (type) types.add(String(type));
      });
    } catch {
      const typeMatch = raw.match(/"@type"\s*:\s*"([^"]+)"/i);
      if (typeMatch) types.add(typeMatch[1]);
    }
  }
  return [...types];
}

export function extractSeoSignals(html, pageUrl, origin) {
  const text = stripHtml(html);
  const anchors = [...String(html).matchAll(/<a\b[^>]*href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi)];
  const images = [...String(html).matchAll(/<img\b[^>]*>/gi)];
  const h2s = [...String(html).matchAll(/<h2\b[^>]*>/gi)];
  let internalLinks = 0;
  let externalLinks = 0;

  anchors.forEach((match) => {
    const href = match[2] || match[3] || match[4] || '';
    try {
      const url = new URL(href, pageUrl);
      if (!['http:', 'https:'].includes(url.protocol)) return;
      if (url.origin === origin) internalLinks += 1;
      else externalLinks += 1;
    } catch {
      // Ignore malformed links.
    }
  });

  return {
    url: pageUrl,
    status: 200,
    depth: 0,
    title: tagText(html, 'title'),
    metaDescription: extractMetaDescription(html),
    h1: tagText(html, 'h1'),
    h2Count: h2s.length,
    canonical: extractCanonical(html, pageUrl),
    internalLinks,
    externalLinks,
    imageCount: images.length,
    imagesWithAlt: images.filter((image) => attr(image[0], 'alt')).length,
    schemaTypes: extractSchemaTypes(html),
    wordCount: text ? text.split(/\s+/).filter(Boolean).length : 0,
    text,
    crawledAt: new Date().toISOString(),
  };
}

export async function fetchRobotsRules(origin, fetchImpl = fetch) {
  try {
    const response = await fetchImpl(new URL('/robots.txt', origin).toString(), {
      headers: { 'User-Agent': 'MEROSeoBot/1.0' },
    });
    if (!response.ok) return parseRobotsTxt('');
    return parseRobotsTxt(await response.text());
  } catch {
    return parseRobotsTxt('');
  }
}

export async function crawlSite({ startUrl, maxPages = 25, maxDepth = 2, fetchImpl = fetch, onPage }) {
  const start = new URL(startUrl);
  const origin = start.origin;
  const rules = await fetchRobotsRules(origin, fetchImpl);
  const queue = [{ url: normalizeUrl(start.toString(), start.toString(), origin) || start.toString(), depth: 0 }];
  const visited = new Set();
  const pages = [];
  const errors = [];

  while (queue.length && pages.length < maxPages) {
    const item = queue.shift();
    if (!item || visited.has(item.url) || item.depth > maxDepth) continue;
    visited.add(item.url);

    if (!isAllowedByRobots(item.url, rules)) {
      errors.push({ url: item.url, reason: 'Blocked by robots.txt' });
      continue;
    }

    try {
      const response = await fetchImpl(item.url, { headers: { 'User-Agent': 'MEROSeoBot/1.0' } });
      const contentType = response.headers?.get?.('content-type') || '';
      if (!response.ok) {
        errors.push({ url: item.url, reason: `HTTP ${response.status}` });
        continue;
      }
      if (contentType && !contentType.includes('text/html')) continue;

      const html = await response.text();
      const page = { ...extractSeoSignals(html, item.url, origin), status: response.status || 200, depth: item.depth };
      pages.push(page);
      if (onPage) onPage(page);

      if (item.depth < maxDepth) {
        collectLinks(html, item.url, origin).forEach((url) => {
          if (!visited.has(url) && queue.length + pages.length < maxPages * 3) queue.push({ url, depth: item.depth + 1 });
        });
      }
    } catch (error) {
      errors.push({ url: item.url, reason: error.message });
    }
  }

  return { origin, pages, errors, rules };
}
