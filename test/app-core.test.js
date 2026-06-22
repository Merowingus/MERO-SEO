import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditBacklinks,
  auditPage,
  buildDashboardStats,
  clusterKeywords,
  rankCompetitors,
  scoreKeyword,
} from '../src/app-core.js';

test('scoreKeyword rewards opportunity and penalizes difficulty', () => {
  const highOpportunity = scoreKeyword({
    keyword: 'technical seo audit',
    position: 12,
    volume: 1900,
    difficulty: 34,
    cpc: 8,
  });
  const lowOpportunity = scoreKeyword({
    keyword: 'seo',
    position: 2,
    volume: 25000,
    difficulty: 91,
    cpc: 2,
  });

  assert.equal(highOpportunity.intent, 'commercial');
  assert.ok(highOpportunity.opportunity > lowOpportunity.opportunity);
  assert.equal(highOpportunity.priority, 'high');
});

test('clusterKeywords groups related terms by normalized topic', () => {
  const clusters = clusterKeywords([
    { keyword: 'seo audit checklist', volume: 900, difficulty: 44 },
    { keyword: 'seo audit tool', volume: 1300, difficulty: 51 },
    { keyword: 'backlink profile analysis', volume: 700, difficulty: 62 },
  ]);

  assert.equal(clusters.length, 2);
  assert.equal(clusters[0].topic, 'seo audit');
  assert.equal(clusters[0].keywords.length, 2);
  assert.equal(clusters[0].totalVolume, 2200);
});

test('rankCompetitors combines traffic, keyword overlap and authority signals', () => {
  const ranked = rankCompetitors([
    { domain: 'alpha.test', traffic: 12000, keywordOverlap: 41, referringDomains: 190, contentScore: 78 },
    { domain: 'beta.test', traffic: 42000, keywordOverlap: 62, referringDomains: 410, contentScore: 84 },
  ]);

  assert.equal(ranked[0].domain, 'beta.test');
  assert.ok(ranked[0].threatScore > ranked[1].threatScore);
  assert.equal(ranked[0].focus, 'Defend');
});

test('auditPage identifies internal optimization issues and score', () => {
  const audit = auditPage({
    title: 'SEO Dashboard for Competitive Research and Website Audits',
    metaDescription: 'Analyze keywords, competitors, backlinks, tags, internal links, and website optimization issues from one practical dashboard.',
    h1: 'SEO Dashboard',
    h2Count: 6,
    canonical: true,
    indexable: true,
    imageCount: 8,
    imagesWithAlt: 6,
    internalLinks: 22,
    externalLinks: 4,
    schemaTypes: ['Organization', 'BreadcrumbList'],
  });

  assert.ok(audit.score >= 80);
  assert.equal(audit.checks.filter((check) => check.status === 'fail').length, 0);
  assert.ok(audit.recommendations.some((item) => item.includes('alt text')));
});

test('auditBacklinks flags toxic ratio and domain quality', () => {
  const profile = auditBacklinks({
    backlinks: 4200,
    referringDomains: 160,
    dofollowPercent: 73,
    toxicLinks: 410,
    authorityLinks: 34,
  });

  assert.equal(profile.health, 'watch');
  assert.ok(profile.risks.some((risk) => risk.includes('toxic')));
});

test('buildDashboardStats summarizes the whole workspace', () => {
  const stats = buildDashboardStats({
    keywords: [
      { keyword: 'seo audit tool', volume: 1300, difficulty: 51, position: 14 },
      { keyword: 'technical seo', volume: 900, difficulty: 48, position: 7 },
    ],
    competitors: [
      { domain: 'beta.test', traffic: 42000, keywordOverlap: 62, referringDomains: 410, contentScore: 84 },
    ],
    backlinkProfile: {
      backlinks: 4200,
      referringDomains: 160,
      dofollowPercent: 73,
      toxicLinks: 40,
      authorityLinks: 34,
    },
    pageAudit: {
      title: 'SEO Dashboard for Competitive Research and Website Audits',
      metaDescription: 'Analyze keywords, competitors, backlinks, tags, internal links, and website optimization issues from one practical dashboard.',
      h1: 'SEO Dashboard',
      h2Count: 6,
      canonical: true,
      indexable: true,
      imageCount: 8,
      imagesWithAlt: 6,
      internalLinks: 22,
      externalLinks: 4,
      schemaTypes: ['Organization'],
    },
  });

  assert.equal(stats.keywordCount, 2);
  assert.ok(stats.avgOpportunity > 0);
  assert.equal(stats.topCompetitor, 'beta.test');
  assert.ok(stats.seoScore > 0);
});
