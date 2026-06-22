import { DatabaseSync } from 'node:sqlite';

export function createSearchIndex(dbPath = 'data/seo-index.db') {
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS pages (
      url TEXT PRIMARY KEY,
      status INTEGER NOT NULL,
      depth INTEGER NOT NULL,
      title TEXT NOT NULL,
      meta_description TEXT NOT NULL,
      h1 TEXT NOT NULL,
      h2_count INTEGER NOT NULL,
      canonical TEXT NOT NULL,
      internal_links INTEGER NOT NULL,
      external_links INTEGER NOT NULL,
      image_count INTEGER NOT NULL,
      images_with_alt INTEGER NOT NULL,
      schema_types TEXT NOT NULL,
      word_count INTEGER NOT NULL,
      text TEXT NOT NULL,
      crawled_at TEXT NOT NULL
    );
    CREATE VIRTUAL TABLE IF NOT EXISTS page_search USING fts5(
      url UNINDEXED,
      title,
      meta_description,
      h1,
      text
    );
  `);

  const upsertPage = db.prepare(`
    INSERT INTO pages (
      url, status, depth, title, meta_description, h1, h2_count, canonical,
      internal_links, external_links, image_count, images_with_alt, schema_types,
      word_count, text, crawled_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(url) DO UPDATE SET
      status = excluded.status,
      depth = excluded.depth,
      title = excluded.title,
      meta_description = excluded.meta_description,
      h1 = excluded.h1,
      h2_count = excluded.h2_count,
      canonical = excluded.canonical,
      internal_links = excluded.internal_links,
      external_links = excluded.external_links,
      image_count = excluded.image_count,
      images_with_alt = excluded.images_with_alt,
      schema_types = excluded.schema_types,
      word_count = excluded.word_count,
      text = excluded.text,
      crawled_at = excluded.crawled_at
  `);
  const deleteSearch = db.prepare('DELETE FROM page_search WHERE url = ?');
  const insertSearch = db.prepare('INSERT INTO page_search (url, title, meta_description, h1, text) VALUES (?, ?, ?, ?, ?)');

  function mapPage(row) {
    return {
      url: row.url,
      status: row.status,
      depth: row.depth,
      title: row.title,
      metaDescription: row.meta_description,
      h1: row.h1,
      h2Count: row.h2_count,
      canonical: row.canonical,
      internalLinks: row.internal_links,
      externalLinks: row.external_links,
      imageCount: row.image_count,
      imagesWithAlt: row.images_with_alt,
      schemaTypes: JSON.parse(row.schema_types || '[]'),
      wordCount: row.word_count,
      text: row.text,
      crawledAt: row.crawled_at,
    };
  }

  return {
    savePage(page) {
      db.exec('BEGIN');
      try {
        upsertPage.run(
          page.url,
          page.status || 200,
          page.depth || 0,
          page.title || '',
          page.metaDescription || '',
          page.h1 || '',
          page.h2Count || 0,
          page.canonical || '',
          page.internalLinks || 0,
          page.externalLinks || 0,
          page.imageCount || 0,
          page.imagesWithAlt || 0,
          JSON.stringify(page.schemaTypes || []),
          page.wordCount || 0,
          page.text || '',
          page.crawledAt || new Date().toISOString(),
        );
        deleteSearch.run(page.url);
        insertSearch.run(page.url, page.title || '', page.metaDescription || '', page.h1 || '', page.text || '');
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    listPages(limit = 100) {
      return db
        .prepare('SELECT * FROM pages ORDER BY crawled_at DESC LIMIT ?')
        .all(limit)
        .map(mapPage);
    },
    search(query, limit = 25) {
      const safeQuery = String(query || '')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((token) => token.replace(/["']/g, ''))
        .join(' AND ');
      if (!safeQuery) return [];

      return db
        .prepare(`
          SELECT pages.*, bm25(page_search) AS rank
          FROM page_search
          JOIN pages ON pages.url = page_search.url
          WHERE page_search MATCH ?
          ORDER BY rank
          LIMIT ?
        `)
        .all(safeQuery, limit)
        .map((row) => ({ ...mapPage(row), rank: row.rank }));
    },
    clear() {
      db.exec('DELETE FROM page_search; DELETE FROM pages;');
    },
    close() {
      db.close();
    },
  };
}
