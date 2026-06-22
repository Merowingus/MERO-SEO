const STOP_WORDS = new Set([
  'a',
  'and',
  'best',
  'for',
  'free',
  'how',
  'in',
  'of',
  'online',
  'the',
  'to',
  'tool',
  'tools',
  'with',
]);

export function clamp(value, min = 0, max = 100) {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : 0));
}

export function inferIntent(keyword = '') {
  const text = keyword.toLowerCase();
  if (/(audit|price|pricing|service|services|agency|company|consultant|buy|software|platform|dashboard|tool)/.test(text)) {
    return 'commercial';
  }
  if (/(what|how|guide|checklist|learn|example|template|definition)/.test(text)) {
    return 'informational';
  }
  if (/(near me|login|contact|brand|website)/.test(text)) {
    return 'navigational';
  }
  return 'mixed';
}

export function scoreKeyword(keywordRow) {
  const volume = Number(keywordRow.volume) || 0;
  const difficulty = Number(keywordRow.difficulty) || 0;
  const position = Number(keywordRow.position) || 100;
  const cpc = Number(keywordRow.cpc) || 0;
  const positionGap = position <= 3 ? 12 : position <= 10 ? 45 : position <= 30 ? 88 : 55;
  const volumeScore = clamp(Math.log10(volume + 1) * 24);
  const valueScore = clamp(Math.log10(cpc + 1) * 22);
  const intent = inferIntent(keywordRow.keyword);
  const intentBoost = intent === 'commercial' ? 12 : intent === 'informational' ? 7 : 4;
  const opportunity = Math.round(clamp(volumeScore + positionGap + valueScore + intentBoost - difficulty * 0.55));

  return {
    ...keywordRow,
    volume,
    difficulty,
    position,
    cpc,
    intent,
    opportunity,
    priority: opportunity >= 70 ? 'high' : opportunity >= 45 ? 'medium' : 'low',
  };
}

function normalizeTopic(keyword = '') {
  const tokens = keyword
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token && !STOP_WORDS.has(token));

  if (tokens.includes('seo') && tokens.includes('audit')) return 'seo audit';
  if (tokens.some((token) => token.includes('backlink') || token === 'link')) return 'backlinks';
  if (tokens.some((token) => token.includes('competitor') || token.includes('competitive'))) return 'competitors';
  if (tokens.some((token) => token.includes('technical') || token.includes('schema') || token.includes('tag'))) return 'technical seo';
  return tokens.slice(0, 2).join(' ') || 'general';
}

export function clusterKeywords(keywords) {
  const groups = new Map();
  keywords.map(scoreKeyword).forEach((keyword) => {
    const topic = normalizeTopic(keyword.keyword);
    const current = groups.get(topic) || [];
    current.push(keyword);
    groups.set(topic, current);
  });

  return [...groups.entries()]
    .map(([topic, rows]) => ({
      topic,
      keywords: rows.sort((a, b) => b.opportunity - a.opportunity),
      totalVolume: rows.reduce((sum, row) => sum + row.volume, 0),
      avgDifficulty: Math.round(rows.reduce((sum, row) => sum + row.difficulty, 0) / rows.length),
      avgOpportunity: Math.round(rows.reduce((sum, row) => sum + row.opportunity, 0) / rows.length),
    }))
    .sort((a, b) => b.avgOpportunity - a.avgOpportunity || b.totalVolume - a.totalVolume);
}

export function rankCompetitors(competitors) {
  return competitors
    .map((competitor) => {
      const trafficScore = clamp(Math.log10((Number(competitor.traffic) || 0) + 1) * 17);
      const overlapScore = clamp(Number(competitor.keywordOverlap) || 0);
      const authorityScore = clamp(Math.log10((Number(competitor.referringDomains) || 0) + 1) * 24);
      const contentScore = clamp(Number(competitor.contentScore) || 0);
      const threatScore = Math.round(clamp(trafficScore * 0.26 + overlapScore * 0.3 + authorityScore * 0.24 + contentScore * 0.2));

      return {
        ...competitor,
        traffic: Number(competitor.traffic) || 0,
        keywordOverlap: Number(competitor.keywordOverlap) || 0,
        referringDomains: Number(competitor.referringDomains) || 0,
        contentScore: Number(competitor.contentScore) || 0,
        threatScore,
        focus: threatScore >= 70 ? 'Defend' : threatScore >= 45 ? 'Track' : 'Explore',
      };
    })
    .sort((a, b) => b.threatScore - a.threatScore);
}

export function auditBacklinks(profile) {
  const backlinks = Number(profile.backlinks) || 0;
  const referringDomains = Number(profile.referringDomains) || 0;
  const dofollowPercent = Number(profile.dofollowPercent) || 0;
  const toxicLinks = Number(profile.toxicLinks) || 0;
  const authorityLinks = Number(profile.authorityLinks) || 0;
  const toxicRatio = backlinks ? toxicLinks / backlinks : 0;
  const linksPerDomain = referringDomains ? backlinks / referringDomains : 0;
  const authorityRatio = backlinks ? authorityLinks / backlinks : 0;
  const risks = [];

  if (toxicRatio > 0.08) risks.push('High toxic link ratio needs review or disavow workflow.');
  if (linksPerDomain > 45) risks.push('Backlinks are concentrated across too few referring domains.');
  if (dofollowPercent < 45) risks.push('Dofollow share is low compared with editorial link profiles.');
  if (authorityRatio < 0.01) risks.push('Authority links are too thin for competitive queries.');

  const score = Math.round(clamp(72 - toxicRatio * 230 - Math.max(0, linksPerDomain - 25) * 0.65 + dofollowPercent * 0.18 + authorityRatio * 500));

  return {
    backlinks,
    referringDomains,
    dofollowPercent,
    toxicLinks,
    authorityLinks,
    toxicRatio,
    linksPerDomain,
    score,
    health: score >= 75 ? 'strong' : score >= 50 ? 'watch' : 'risk',
    risks,
  };
}

function addCheck(checks, label, pass, weight, detail) {
  checks.push({
    label,
    status: pass ? 'pass' : 'fail',
    weight,
    detail,
  });
}

export function auditPage(page) {
  const titleLength = (page.title || '').trim().length;
  const metaLength = (page.metaDescription || '').trim().length;
  const imageCount = Number(page.imageCount) || 0;
  const imagesWithAlt = Number(page.imagesWithAlt) || 0;
  const altCoverage = imageCount ? imagesWithAlt / imageCount : 1;
  const internalLinks = Number(page.internalLinks) || 0;
  const externalLinks = Number(page.externalLinks) || 0;
  const h2Count = Number(page.h2Count) || 0;
  const schemaTypes = Array.isArray(page.schemaTypes) ? page.schemaTypes : [];
  const checks = [];

  addCheck(checks, 'Title tag length', titleLength >= 35 && titleLength <= 65, 14, `${titleLength} characters`);
  addCheck(checks, 'Meta description length', metaLength >= 90 && metaLength <= 160, 12, `${metaLength} characters`);
  addCheck(checks, 'Single clear H1', Boolean((page.h1 || '').trim()), 12, page.h1 || 'Missing');
  addCheck(checks, 'Helpful H2 structure', h2Count >= 3, 9, `${h2Count} H2 tags`);
  addCheck(checks, 'Canonical tag', Boolean(page.canonical), 10, page.canonical ? 'Present' : 'Missing');
  addCheck(checks, 'Indexable page', Boolean(page.indexable), 12, page.indexable ? 'Indexable' : 'Blocked');
  addCheck(checks, 'Image alt coverage', altCoverage >= 0.75, 9, `${Math.round(altCoverage * 100)}% covered`);
  addCheck(checks, 'Internal links', internalLinks >= 8, 8, `${internalLinks} links`);
  addCheck(checks, 'External citations', externalLinks >= 2, 6, `${externalLinks} links`);
  addCheck(checks, 'Structured data', schemaTypes.length > 0, 8, schemaTypes.join(', ') || 'Missing');

  const possible = checks.reduce((sum, check) => sum + check.weight, 0);
  const earned = checks.filter((check) => check.status === 'pass').reduce((sum, check) => sum + check.weight, 0);
  const recommendations = [];
  if (titleLength < 35 || titleLength > 65) recommendations.push('Rewrite the title tag to stay between 35 and 65 characters.');
  if (metaLength < 90 || metaLength > 160) recommendations.push('Tune the meta description to 90-160 characters with a clear click reason.');
  if (altCoverage < 1) recommendations.push('Add descriptive alt text to every meaningful image.');
  if (internalLinks < 8) recommendations.push('Add contextual internal links to related pages and conversion pages.');
  if (!schemaTypes.length) recommendations.push('Add relevant structured data such as Organization, BreadcrumbList, Article, or Product.');

  return {
    score: Math.round((earned / possible) * 100),
    checks,
    recommendations,
  };
}

export function buildDashboardStats({ keywords, competitors, backlinkProfile, pageAudit }) {
  const scoredKeywords = keywords.map(scoreKeyword);
  const rankedCompetitors = rankCompetitors(competitors);
  const backlinkAudit = auditBacklinks(backlinkProfile);
  const page = auditPage(pageAudit);

  return {
    keywordCount: scoredKeywords.length,
    avgOpportunity: Math.round(scoredKeywords.reduce((sum, item) => sum + item.opportunity, 0) / Math.max(scoredKeywords.length, 1)),
    highPriorityKeywords: scoredKeywords.filter((item) => item.priority === 'high').length,
    topCompetitor: rankedCompetitors[0]?.domain || 'No competitor',
    backlinkHealth: backlinkAudit.health,
    seoScore: page.score,
  };
}

export function parseCsvRows(text, columns) {
  return text
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const values = line.split(',').map((value) => value.trim());
      return columns.reduce((row, column, index) => {
        row[column] = values[index] ?? '';
        return row;
      }, {});
    });
}
