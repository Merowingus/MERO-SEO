import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createSearchIndex } from '../src/search-index.js';

test('search index stores pages and returns searchable results', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sci-seo-index-'));
  const dbPath = join(dir, 'index.db');
  const index = createSearchIndex(dbPath);

  try {
    index.savePage({
      url: 'https://example.com/services',
      status: 200,
      depth: 1,
      title: 'Technical SEO Audit Services',
      metaDescription: 'Find crawl and indexation problems.',
      h1: 'Technical SEO Audit',
      h2Count: 3,
      canonical: 'https://example.com/services',
      internalLinks: 12,
      externalLinks: 3,
      imageCount: 4,
      imagesWithAlt: 3,
      schemaTypes: ['Service'],
      wordCount: 640,
      text: 'Technical SEO audit for crawl health, links, tags, and indexation.',
      crawledAt: '2026-06-11T00:00:00.000Z',
    });

    index.savePage({
      url: 'https://example.com/blog',
      status: 200,
      depth: 1,
      title: 'Content Marketing Blog',
      metaDescription: 'Articles about growth.',
      h1: 'Blog',
      h2Count: 2,
      canonical: 'https://example.com/blog',
      internalLinks: 8,
      externalLinks: 5,
      imageCount: 1,
      imagesWithAlt: 1,
      schemaTypes: ['Blog'],
      wordCount: 420,
      text: 'Growth articles and marketing notes.',
      crawledAt: '2026-06-11T00:01:00.000Z',
    });

    const pages = index.listPages();
    const results = index.search('indexation');

    assert.equal(pages.length, 2);
    assert.equal(pages[0].url, 'https://example.com/blog');
    assert.equal(results.length, 1);
    assert.equal(results[0].url, 'https://example.com/services');
    assert.equal(results[0].title, 'Technical SEO Audit Services');
  } finally {
    index.close();
    await rm(dir, { recursive: true, force: true });
  }
});
