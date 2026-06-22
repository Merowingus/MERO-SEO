import {
  auditBacklinks,
  auditPage,
  buildDashboardStats,
  clusterKeywords,
  parseCsvRows,
  rankCompetitors,
  scoreKeyword,
} from './app-core.js';
import { sampleData } from './sample-data.js';

const translations = {
  en: {
    workspace: 'Workspace',
    overview: 'Overview',
    keywords: 'Keywords',
    competitors: 'Competitors',
    links: 'Link Profile',
    onpage: 'On-page Audit',
    crawler: 'Crawler',
    language: 'Language',
    instrument: 'SEO instrument',
    title: 'Search growth dashboard',
    site: 'Website',
    focusMap: 'Focus map',
    whatToDo: 'What to work on now',
    keywordTool: 'Keyword tool',
    keyword: 'Keyword',
    volume: 'Volume',
    difficulty: 'Difficulty',
    position: 'Position',
    cpc: 'CPC',
    addKeyword: 'Add keyword',
    csvKeywords: 'CSV import: keyword, volume, difficulty, position, cpc',
    import: 'Import CSV',
    keywordClusters: 'Keyword clusters',
    reset: 'Reset sample',
    intent: 'Intent',
    opportunity: 'Opportunity',
    competitorAnalyzer: 'Competitor analyzer',
    domain: 'Domain',
    traffic: 'Traffic',
    overlap: 'Keyword overlap',
    refDomains: 'Ref. domains',
    contentScore: 'Content score',
    addCompetitor: 'Add competitor',
    competitiveMap: 'Competitive map',
    linkProfile: 'Link profile',
    backlinks: 'Backlinks',
    dofollow: 'Dofollow %',
    toxic: 'Toxic links',
    authority: 'Authority links',
    updateProfile: 'Update profile',
    profileHealth: 'Profile health',
    internalOptimization: 'Internal optimization',
    titleTag: 'Title tag',
    meta: 'Meta description',
    images: 'Images',
    altImages: 'Alt images',
    internalLinks: 'Internal links',
    externalLinks: 'External links',
    canonical: 'Canonical',
    indexable: 'Indexable',
    schema: 'Schema types',
    runAudit: 'Run audit',
    auditResults: 'Audit results',
    crawlerRobot: 'Crawler robot',
    startUrl: 'Start URL',
    maxPages: 'Max pages',
    maxDepth: 'Max depth',
    startCrawl: 'Start crawl',
    searchIndex: 'Search index',
    search: 'Search',
    indexedPages: 'Indexed pages',
    crawlerIdle: 'Crawler is ready.',
    refresh: 'Refresh',
    wordCount: 'Words',
  },
  uk: {
    workspace: 'Робочий простір',
    overview: 'Огляд',
    keywords: 'Ключі',
    competitors: 'Конкуренти',
    links: 'Посилання',
    onpage: 'On-page аудит',
    crawler: 'Краулер',
    language: 'Мова',
    instrument: 'SEO інструмент',
    title: 'Панель росту пошуку',
    site: 'Веб-сайт',
    focusMap: 'Карта фокусу',
    whatToDo: 'Що робити зараз',
    keywordTool: 'Інструмент ключів',
    keyword: 'Ключове слово',
    volume: 'Обсяг',
    difficulty: 'Складність',
    position: 'Позиція',
    cpc: 'CPC',
    addKeyword: 'Додати ключ',
    csvKeywords: 'CSV імпорт: keyword, volume, difficulty, position, cpc',
    import: 'Імпортувати CSV',
    keywordClusters: 'Кластери ключів',
    reset: 'Скинути приклад',
    intent: 'Намір',
    opportunity: 'Можливість',
    competitorAnalyzer: 'Аналіз конкурентів',
    domain: 'Домен',
    traffic: 'Трафік',
    overlap: 'Перетин ключів',
    refDomains: 'Ref. домени',
    contentScore: 'Оцінка контенту',
    addCompetitor: 'Додати конкурента',
    competitiveMap: 'Карта конкурентів',
    linkProfile: 'Профіль посилань',
    backlinks: 'Беклінки',
    dofollow: 'Dofollow %',
    toxic: 'Токсичні посилання',
    authority: 'Авторитетні посилання',
    updateProfile: 'Оновити профіль',
    profileHealth: 'Стан профілю',
    internalOptimization: 'Внутрішня оптимізація',
    titleTag: 'Title тег',
    meta: 'Meta description',
    images: 'Зображення',
    altImages: 'Alt зображення',
    internalLinks: 'Внутрішні лінки',
    externalLinks: 'Зовнішні лінки',
    canonical: 'Canonical',
    indexable: 'Індексується',
    schema: 'Типи schema',
    runAudit: 'Запустити аудит',
    auditResults: 'Результати аудиту',
    crawlerRobot: 'Робот-краулер',
    startUrl: 'Стартовий URL',
    maxPages: 'Макс. сторінок',
    maxDepth: 'Макс. глибина',
    startCrawl: 'Почати сканування',
    searchIndex: 'Пошук в індексі',
    search: 'Пошук',
    indexedPages: 'Проіндексовані сторінки',
    crawlerIdle: 'Краулер готовий.',
    refresh: 'Оновити',
    wordCount: 'Слова',
  },
};

const storageKey = 'sci-seo-dashboard-state';
let state = loadState();
let language = localStorage.getItem('sci-seo-language') || 'en';

const formatNumber = new Intl.NumberFormat('en-US');
const $ = (selector) => document.querySelector(selector);

function loadState() {
  const saved = localStorage.getItem(storageKey);
  return saved ? JSON.parse(saved) : structuredClone(sampleData);
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function t(key) {
  return translations[language][key] || translations.en[key] || key;
}

function setLanguage(nextLanguage) {
  language = nextLanguage;
  localStorage.setItem('sci-seo-language', language);
  document.documentElement.lang = language;
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  document.querySelectorAll('.lang-button').forEach((button) => {
    button.classList.toggle('active', button.dataset.lang === language);
  });
  render();
}

function statCard(label, value, note = '') {
  return `<article class="stat-card"><span class="pill">${label}</span><strong>${value}</strong><small>${note}</small></article>`;
}

function renderStats() {
  const stats = buildDashboardStats(state);
  $('#statsGrid').innerHTML = [
    statCard(t('keywords'), stats.keywordCount, `${stats.highPriorityKeywords} high priority`),
    statCard(t('opportunity'), stats.avgOpportunity, 'average score'),
    statCard(t('competitors'), state.competitors.length, `top: ${stats.topCompetitor}`),
    statCard(t('links'), stats.backlinkHealth, `${formatNumber.format(state.backlinkProfile.referringDomains)} domains`),
    statCard(t('onpage'), `${stats.seoScore}%`, 'internal optimization'),
    statCard(t('site'), state.site, 'active project'),
  ].join('');
}

function renderOverview() {
  const clusters = clusterKeywords(state.keywords).slice(0, 3);
  const competitors = rankCompetitors(state.competitors).slice(0, 2);
  const backlink = auditBacklinks(state.backlinkProfile);
  const page = auditPage(state.pageAudit);
  const items = [
    ...clusters.map((cluster) => ({
      title: cluster.topic,
      tag: `${cluster.avgOpportunity}/100`,
      body: `${cluster.keywords.length} keywords, ${formatNumber.format(cluster.totalVolume)} monthly searches.`,
    })),
    ...competitors.map((competitor) => ({
      title: competitor.domain,
      tag: `${competitor.threatScore}/100`,
      body: `${competitor.keywordOverlap}% overlap, ${formatNumber.format(competitor.referringDomains)} referring domains.`,
    })),
    {
      title: t('profileHealth'),
      tag: backlink.health,
      body: backlink.risks[0] || 'Backlink profile is balanced enough for active growth.',
    },
    {
      title: t('auditResults'),
      tag: `${page.score}/100`,
      body: page.recommendations[0] || 'Internal optimization is in good condition.',
    },
  ];

  $('#actionGrid').innerHTML = items
    .map((item) => `<article class="action-card"><span class="pill">${item.tag}</span><strong>${item.title}</strong><p>${item.body}</p></article>`)
    .join('');
}

function renderKeywords() {
  const clusters = clusterKeywords(state.keywords);
  const scored = state.keywords.map(scoreKeyword).sort((a, b) => b.opportunity - a.opportunity);
  $('#keywordClusters').innerHTML = `<div class="cluster-grid">${clusters
    .map(
      (cluster) => `<article class="cluster-card">
        <span class="pill ${cluster.avgOpportunity >= 70 ? 'high' : cluster.avgOpportunity >= 45 ? 'medium' : 'low'}">${cluster.avgOpportunity}/100</span>
        <strong>${cluster.topic}</strong>
        <p>${cluster.keywords.map((row) => row.keyword).slice(0, 3).join(', ')}</p>
        <small>${formatNumber.format(cluster.totalVolume)} volume · ${cluster.avgDifficulty} KD</small>
      </article>`,
    )
    .join('')}</div>`;
  $('#keywordTable').innerHTML = scored
    .map(
      (row) => `<tr>
        <td>${row.keyword}</td>
        <td>${row.intent}</td>
        <td>${row.position}</td>
        <td><span class="pill ${row.priority}">${row.opportunity}</span></td>
      </tr>`,
    )
    .join('');
}

function renderCompetitors() {
  $('#competitorCards').innerHTML = rankCompetitors(state.competitors)
    .map(
      (competitor) => `<article class="competitor-card">
        <span class="pill ${competitor.focus === 'Defend' ? 'high' : competitor.focus === 'Track' ? 'medium' : 'low'}">${competitor.focus}</span>
        <strong>${competitor.domain}</strong>
        <div class="meter"><span style="width:${competitor.threatScore}%"></span></div>
        <p>${formatNumber.format(competitor.traffic)} traffic · ${competitor.keywordOverlap}% overlap</p>
        <small>${formatNumber.format(competitor.referringDomains)} referring domains · content ${competitor.contentScore}</small>
      </article>`,
    )
    .join('');
}

function renderBacklinks() {
  const profile = auditBacklinks(state.backlinkProfile);
  $('#backlinkHealth').innerHTML = `<article class="health-card">
    <span class="pill ${profile.health}">${profile.health}</span>
    <h3>${profile.score}/100</h3>
    <div class="meter"><span style="width:${profile.score}%"></span></div>
    <p>${formatNumber.format(profile.backlinks)} backlinks from ${formatNumber.format(profile.referringDomains)} referring domains.</p>
    <div class="risk-list">${
      profile.risks.length
        ? profile.risks.map((risk) => `<div class="check-card"><span>${risk}</span><span class="pill risk">Risk</span></div>`).join('')
        : '<div class="check-card"><span>No major link risks detected.</span><span class="pill pass">OK</span></div>'
    }</div>
  </article>`;
}

function renderPageAudit() {
  const audit = auditPage(state.pageAudit);
  $('#pageAudit').innerHTML = `<article class="health-card">
    <span class="pill ${audit.score >= 80 ? 'strong' : audit.score >= 55 ? 'watch' : 'risk'}">${audit.score}/100</span>
    <div class="meter"><span style="width:${audit.score}%"></span></div>
    <div class="check-list">${audit.checks
      .map((check) => `<div class="check-card"><span>${check.label}<br><small>${check.detail}</small></span><span class="pill ${check.status}">${check.status}</span></div>`)
      .join('')}</div>
    <div class="risk-list">${audit.recommendations.map((item) => `<div class="check-card"><span>${item}</span></div>`).join('')}</div>
  </article>`;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Request failed');
  return body;
}

function renderIndexedPages(pages) {
  $('#indexedPagesTable').innerHTML = pages.length
    ? pages
        .map(
          (page) => `<tr>
            <td><a href="${page.url}" target="_blank" rel="noreferrer">${page.url}</a></td>
            <td>${page.title || 'Missing'}</td>
            <td>${page.internalLinks}</td>
            <td>${page.wordCount}</td>
          </tr>`,
        )
        .join('')
    : `<tr><td colspan="4">${language === 'uk' ? 'Ще немає сторінок.' : 'No indexed pages yet.'}</td></tr>`;
}

function renderSearchResults(results) {
  $('#searchResults').innerHTML = results
    .map(
      (page) => `<article class="result-card">
        <a href="${page.url}" target="_blank" rel="noreferrer">${page.title || page.url}</a>
        <p>${page.excerpt || page.metaDescription || ''}</p>
      </article>`,
    )
    .join('');
}

async function loadIndexedPages() {
  try {
    const pages = await api('/api/pages');
    renderIndexedPages(pages);
  } catch (error) {
    $('#crawlStatus').textContent = error.message;
  }
}

function fillForms() {
  $('#siteInput').value = state.site;
  Object.entries(state.backlinkProfile).forEach(([key, value]) => {
    const input = $(`#backlinkForm [name="${key}"]`);
    if (input) input.value = value;
  });
  Object.entries(state.pageAudit).forEach(([key, value]) => {
    const input = $(`#pageForm [name="${key}"]`);
    if (!input) return;
    if (input.type === 'checkbox') input.checked = Boolean(value);
    else input.value = Array.isArray(value) ? value.join(', ') : value;
  });
}

function render() {
  renderStats();
  renderOverview();
  renderKeywords();
  renderCompetitors();
  renderBacklinks();
  renderPageAudit();
}

function formDataNumber(form, key) {
  return Number(new FormData(form).get(key)) || 0;
}

document.querySelectorAll('.nav-item').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach((item) => item.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((panel) => panel.classList.remove('active'));
    button.classList.add('active');
    $(`#${button.dataset.tab}`).classList.add('active');
  });
});

document.querySelectorAll('.lang-button').forEach((button) => {
  button.addEventListener('click', () => setLanguage(button.dataset.lang));
});

$('#siteInput').addEventListener('input', (event) => {
  state.site = event.target.value;
  saveState();
  renderStats();
});

$('#keywordForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  state.keywords.push({
    keyword: String(data.get('keyword')).trim(),
    volume: formDataNumber(form, 'volume'),
    difficulty: formDataNumber(form, 'difficulty'),
    position: formDataNumber(form, 'position'),
    cpc: formDataNumber(form, 'cpc'),
  });
  form.reset();
  saveState();
  render();
});

$('#importKeywords').addEventListener('click', () => {
  const rows = parseCsvRows($('#keywordCsv').value, ['keyword', 'volume', 'difficulty', 'position', 'cpc']);
  state.keywords.push(...rows.filter((row) => row.keyword));
  $('#keywordCsv').value = '';
  saveState();
  render();
});

$('#resetData').addEventListener('click', () => {
  state = structuredClone(sampleData);
  saveState();
  fillForms();
  render();
});

$('#competitorForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  state.competitors.push({
    domain: String(data.get('domain')).trim(),
    traffic: formDataNumber(form, 'traffic'),
    keywordOverlap: formDataNumber(form, 'keywordOverlap'),
    referringDomains: formDataNumber(form, 'referringDomains'),
    contentScore: formDataNumber(form, 'contentScore'),
  });
  form.reset();
  saveState();
  render();
});

$('#backlinkForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  state.backlinkProfile = {
    backlinks: formDataNumber(form, 'backlinks'),
    referringDomains: formDataNumber(form, 'referringDomains'),
    dofollowPercent: formDataNumber(form, 'dofollowPercent'),
    toxicLinks: formDataNumber(form, 'toxicLinks'),
    authorityLinks: formDataNumber(form, 'authorityLinks'),
  };
  saveState();
  render();
});

$('#pageForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  state.pageAudit = {
    title: String(data.get('title')).trim(),
    metaDescription: String(data.get('metaDescription')).trim(),
    h1: String(data.get('h1')).trim(),
    h2Count: formDataNumber(form, 'h2Count'),
    canonical: data.has('canonical'),
    indexable: data.has('indexable'),
    imageCount: formDataNumber(form, 'imageCount'),
    imagesWithAlt: formDataNumber(form, 'imagesWithAlt'),
    internalLinks: formDataNumber(form, 'internalLinks'),
    externalLinks: formDataNumber(form, 'externalLinks'),
    schemaTypes: String(data.get('schemaTypes'))
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  };
  saveState();
  render();
});

$('#crawlForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  $('#crawlStatus').textContent = language === 'uk' ? 'Краулер працює...' : 'Crawler is running...';

  try {
    const result = await api('/api/crawl', {
      method: 'POST',
      body: JSON.stringify({
        startUrl: data.get('startUrl'),
        maxPages: Number(data.get('maxPages')) || 15,
        maxDepth: Number(data.get('maxDepth')) || 2,
      }),
    });
    $('#crawlStatus').textContent =
      language === 'uk'
        ? `Проіндексовано ${result.count} сторінок. Помилок: ${result.errors.length}.`
        : `Indexed ${result.count} pages. Errors: ${result.errors.length}.`;
    await loadIndexedPages();
  } catch (error) {
    $('#crawlStatus').textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

$('#refreshPages').addEventListener('click', loadIndexedPages);

$('#searchButton').addEventListener('click', async () => {
  const query = $('#indexSearch').value.trim();
  if (!query) {
    renderSearchResults([]);
    return;
  }
  try {
    renderSearchResults(await api(`/api/search?q=${encodeURIComponent(query)}`));
  } catch (error) {
    $('#crawlStatus').textContent = error.message;
  }
});

fillForms();
setLanguage(language);
loadIndexedPages();
