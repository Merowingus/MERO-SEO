# SEO Crawler Index Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a real local crawler that can crawl a website, extract SEO signals, store pages in SQLite, and search indexed content from the dashboard.

**Architecture:** Keep crawler logic in focused backend modules and expose it through the existing Node server. The frontend calls `/api/crawl`, `/api/pages`, and `/api/search`, while the crawler respects same-origin scope and simple robots.txt disallow rules.

**Tech Stack:** Node.js built-ins, `node:sqlite`, native `fetch`, static HTML/CSS/JS, Node test runner.

---

### Task 1: Crawler Core

**Files:**
- Create: `src/crawler-core.js`
- Test: `test/crawler-core.test.js`

- [x] Write failing tests for robots parsing, page SEO extraction, URL normalization, and crawl queue limits.
- [x] Run `npm.cmd test` and confirm the new tests fail because `src/crawler-core.js` is missing.
- [x] Implement `parseRobotsTxt`, `isAllowedByRobots`, `extractSeoSignals`, `normalizeUrl`, and `collectLinks`.
- [x] Run `npm.cmd test` and confirm crawler core tests pass.

### Task 2: SQLite Search Index

**Files:**
- Create: `src/search-index.js`
- Test: `test/search-index.test.js`

- [x] Write failing tests for creating the database, saving pages, listing pages, and searching indexed text.
- [x] Run `npm.cmd test` and confirm the new tests fail because `src/search-index.js` is missing.
- [x] Implement SQLite schema with `pages` and `page_search` FTS5 tables.
- [x] Run `npm.cmd test` and confirm search index tests pass.

### Task 3: Server API

**Files:**
- Modify: `server.js`

- [x] Add JSON body parsing and API routing.
- [x] Add `POST /api/crawl` to crawl a site and index pages.
- [x] Add `GET /api/pages` to list indexed pages.
- [x] Add `GET /api/search?q=` to query indexed content.
- [x] Keep static file serving intact.

### Task 4: Dashboard UI

**Files:**
- Modify: `index.html`
- Modify: `src/app.js`
- Modify: `src/styles.css`

- [x] Add a Crawler section to navigation.
- [x] Add URL/depth/limit controls.
- [x] Render indexed pages, crawl status, and search results.
- [x] Add English and Ukrainian text for the crawler workflow.

### Task 5: Verification

**Files:**
- Verify all changed files.

- [x] Run `npm.cmd test`.
- [x] Run `node --check server.js`.
- [x] Run `node --check src/app.js`.
- [x] Start the server and verify the app responds over HTTP.
