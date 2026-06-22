import test from 'node:test';
import assert from 'node:assert/strict';
import {
  collectLinks,
  extractSeoSignals,
  isAllowedByRobots,
  normalizeUrl,
  parseRobotsTxt,
} from '../src/crawler-core.js';

test('parseRobotsTxt reads user-agent disallow and crawl-delay rules', () => {
  const rules = parseRobotsTxt(`
    User-agent: *
    Disallow: /private
    Disallow: /tmp/
    Crawl-delay: 2

    User-agent: OtherBot
    Disallow: /
  `);

  assert.deepEqual(rules.disallow, ['/private', '/tmp/']);
  assert.equal(rules.crawlDelay, 2);
});

test('isAllowedByRobots blocks disallowed paths but allows other paths', () => {
  const rules = parseRobotsTxt('User-agent: *\nDisallow: /admin\nAllow: /admin/public');

  assert.equal(isAllowedByRobots('https://example.com/admin/settings', rules), false);
  assert.equal(isAllowedByRobots('https://example.com/admin/public/help', rules), true);
  assert.equal(isAllowedByRobots('https://example.com/blog', rules), true);
});

test('normalizeUrl removes hash, resolves relatives, and keeps same-origin URLs', () => {
  assert.equal(normalizeUrl('/services#pricing', 'https://example.com/about', 'https://example.com'), 'https://example.com/services');
  assert.equal(normalizeUrl('https://other.com/page', 'https://example.com/about', 'https://example.com'), null);
  assert.equal(normalizeUrl('mailto:hello@example.com', 'https://example.com/about', 'https://example.com'), null);
});

test('collectLinks returns unique crawlable same-origin links', () => {
  const html = `
    <a href="/services">Services</a>
    <a href="/services#top">Services duplicate</a>
    <a href="https://example.com/blog">Blog</a>
    <a href="https://external.com/page">External</a>
  `;

  assert.deepEqual(collectLinks(html, 'https://example.com/', 'https://example.com'), [
    'https://example.com/services',
    'https://example.com/blog',
  ]);
});

test('extractSeoSignals extracts tags, links, images, schema, and text metrics', () => {
  const html = `
    <!doctype html>
    <html>
      <head>
        <title>Technical SEO Audit Services for SaaS Teams</title>
        <meta name="description" content="Find crawl, indexation, content, and internal linking issues before competitors outrank you.">
        <link rel="canonical" href="https://example.com/services">
        <script type="application/ld+json">{"@type":"Service","name":"SEO Audit"}</script>
      </head>
      <body>
        <h1>Technical SEO Audit</h1>
        <h2>Crawl health</h2>
        <a href="/pricing">Pricing</a>
        <a href="https://external.com/source">Source</a>
        <img src="/chart.png" alt="SEO chart">
        <img src="/empty.png">
        <p>Technical SEO audits reveal indexation errors, weak internal links, and metadata problems.</p>
      </body>
    </html>
  `;

  const page = extractSeoSignals(html, 'https://example.com/services', 'https://example.com');

  assert.equal(page.title, 'Technical SEO Audit Services for SaaS Teams');
  assert.equal(page.metaDescription.startsWith('Find crawl'), true);
  assert.equal(page.h1, 'Technical SEO Audit');
  assert.equal(page.h2Count, 1);
  assert.equal(page.canonical, 'https://example.com/services');
  assert.equal(page.internalLinks, 1);
  assert.equal(page.externalLinks, 1);
  assert.equal(page.imageCount, 2);
  assert.equal(page.imagesWithAlt, 1);
  assert.deepEqual(page.schemaTypes, ['Service']);
  assert.ok(page.wordCount > 8);
  assert.ok(page.text.includes('Technical SEO audits'));
});
