import wikiData from './data/wiki-data.json' with { type: 'json' };

const SITE_URL = wikiData.meta.source || 'https://gta6wikia.app';

function normalize(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/(?<=\d),(?=\d)/g, '')
    .trim();
}

function tokenize(query) {
  return normalize(query)
    .split(/[^a-z0-9$]+/)
    .filter((t) => t.length > 0);
}

function scoreFields(tokens, fields) {
  if (!tokens.length) return 1;
  let score = 0;
  for (const token of tokens) {
    let matched = false;
    for (const [text, weight] of fields) {
      const hay = normalize(text);
      if (!hay) continue;
      if (hay === token) {
        score += weight * 4;
        matched = true;
      } else if (hay.startsWith(token)) {
        score += weight * 2.5;
        matched = true;
      } else if (hay.includes(token)) {
        score += weight;
        matched = true;
      }
    }
    if (!matched) return 0;
  }
  return score;
}

function clampLimit(limit, fallback = 8, max = 25) {
  const n = Number(limit);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.floor(n), max);
}

export function getStats() {
  return wikiData.meta;
}

export function getSafeCode({ query = '', limit = 10 } = {}) {
  const tokens = tokenize(query);
  const maxItems = clampLimit(limit, 10, 22);
  const matches = wikiData.safeCodes
    .map((item) => ({
      item,
      score: scoreFields(tokens, [
        [item.name, 5],
        [item.code, 5],
        [item.area, 3],
        [item.region, 3],
        [item.notes, 2],
      ]),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems)
    .map((x) => x.item);

  return {
    totalMatched: matches.length,
    codes: matches,
    guideUrl: `${SITE_URL}/gta-6/safe-codes`,
  };
}

export function getCheatCode({ query = '', category = '', platform = 'all' } = {}) {
  const tokens = tokenize(query);
  const catFilter = normalize(category);
  const matches = wikiData.cheats
    .filter((c) => !catFilter || normalize(c.category) === catFilter)
    .map((item) => ({
      item,
      score: scoreFields(tokens, [
        [item.name, 5],
        [item.category, 3],
        [item.effect, 3],
        [item.unlock, 2],
      ]),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);

  const activationNote =
    normalize(platform) === 'ps5'
      ? 'PS5: Open phone (D-pad Up), hold L1 + press R1, then input the D-pad sequence.'
      : normalize(platform).includes('xbox')
        ? 'Xbox Series X|S: Open phone (D-pad Up), hold LB + press RB, then input the D-pad sequence.'
        : 'Open phone (D-pad Up), hold L1+R1 (PS5) or LB+RB (Xbox Series X|S), then input the D-pad sequence.';

  return {
    totalMatched: matches.length,
    warning:
      'Cheats unlock only after beating the main story (91 missions) and disable saving/trophies for the active session. Make a manual save first.',
    activation: activationNote,
    cheats: matches,
    guideUrl: `${SITE_URL}/gta-6/cheats`,
  };
}

export function getMissionGuide({ query = '', chapter = null, max_chapter = null, limit = 10 } = {}) {
  const tokens = tokenize(query);
  const maxItems = clampLimit(limit, 10, 30);
  const chapterNum = chapter != null ? Number(chapter) : null;
  const spoilerCap = max_chapter != null ? Number(max_chapter) : null;

  let pool = wikiData.missions;
  let hiddenBySpoilerGuard = 0;

  if (Number.isFinite(spoilerCap) && spoilerCap >= 1 && spoilerCap <= 5) {
    const before = pool.length;
    pool = pool.filter((m) => !m.chapter || m.chapter <= spoilerCap);
    hiddenBySpoilerGuard = before - pool.length;
  }

  if (Number.isFinite(chapterNum) && chapterNum >= 1 && chapterNum <= 5) {
    pool = pool.filter((m) => m.chapter === chapterNum);
  }

  const matches = pool
    .map((item) => ({
      item,
      score: scoreFields(tokens, [
        [item.name, 5],
        [String(item.order), 4],
        [item.chapterLabel, 2],
        [item.slug, 2],
      ]),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => (tokens.length ? b.score - a.score : a.item.order - b.item.order))
    .slice(0, maxItems)
    .map((x) => x.item);

  return {
    totalMatched: matches.length,
    spoilerFilterActive: Number.isFinite(spoilerCap) ? `Max Chapter ${spoilerCap}` : null,
    hiddenBySpoilerGuard,
    missions: matches,
    guideUrl:
      Number.isFinite(chapterNum) && chapterNum >= 1 && chapterNum <= 5
        ? `${SITE_URL}/gta-6/missions/chapter-${chapterNum}`
        : `${SITE_URL}/gta-6/missions`,
  };
}

export function findMapLocation({ query = '', region = '', limit = 10 } = {}) {
  const tokens = tokenize(query);
  const regionFilter = normalize(region);
  const maxItems = clampLimit(limit, 10, 25);

  const matches = wikiData.mapLocations
    .filter((loc) => !regionFilter || normalize(loc.region).includes(regionFilter))
    .map((item) => ({
      item,
      score: scoreFields(tokens, [
        [item.name, 5],
        [item.region, 3],
        [item.tags, 2],
        [item.id, 2],
      ]),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems)
    .map((x) => x.item);

  return {
    totalMatched: matches.length,
    totalIndexedLocations: wikiData.mapLocations.length,
    locations: matches,
    interactiveMapUrl: `${SITE_URL}/gta-6/map`,
  };
}

export function getTrophyGuide({
  query = '',
  grade = '',
  missable_only = false,
  include_hidden = true,
  limit = 15,
} = {}) {
  const tokens = tokenize(query);
  const gradeFilter = normalize(grade);
  const maxItems = clampLimit(limit, 15, 55);

  const matches = wikiData.trophies
    .filter((t) => (!gradeFilter || normalize(t.grade) === gradeFilter))
    .filter((t) => (!missable_only || t.missable))
    .filter((t) => (include_hidden || !t.hidden))
    .map((item) => ({
      item,
      score: scoreFields(tokens, [
        [item.name, 5],
        [item.grade, 2],
        [item.unlock, 3],
      ]),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems)
    .map((x) => x.item);

  return {
    totalMatched: matches.length,
    totalTrophies: wikiData.trophies.length,
    trophies: matches,
    guideUrl: `${SITE_URL}/gta-6/trophies`,
  };
}

export function searchWiki({ query = '', category = '', max_chapter = null, limit = 10 } = {}) {
  const tokens = tokenize(query);
  const catFilter = normalize(category);
  const maxItems = clampLimit(limit, 10, 20);
  const spoilerCap = max_chapter != null ? Number(max_chapter) : null;

  const results = [];

  const add = (type, title, summary, url, score) => {
    if (score > 0) results.push({ type, title, summary, url, _score: score });
  };

  if (!catFilter || catFilter === 'missions') {
    for (const m of wikiData.missions) {
      if (Number.isFinite(spoilerCap) && m.chapter && m.chapter > spoilerCap) continue;
      const s = scoreFields(tokens, [
        [m.name, 5],
        [m.chapterLabel, 2],
      ]);
      add('mission', `#${m.order} ${m.name}`, m.chapterLabel, m.url, s);
    }
  }

  if (!catFilter || catFilter === 'safecodes') {
    for (const c of wikiData.safeCodes) {
      const s = scoreFields(tokens, [
        [c.name, 5],
        [c.code, 5],
        [c.area, 3],
        [c.notes, 2],
      ]);
      add('safe_code', `${c.name} (Code: ${c.code})`, `${c.area} — ${c.notes}`, c.url, s);
    }
  }

  if (!catFilter || catFilter === 'cheats') {
    for (const c of wikiData.cheats) {
      const s = scoreFields(tokens, [
        [c.name, 5],
        [c.effect, 3],
        [c.category, 2],
      ]);
      add('cheat', `${c.name} (${c.category})`, `${c.dpad} — ${c.effect}`, c.url, s);
    }
  }

  if (!catFilter || catFilter === 'trophies') {
    for (const t of wikiData.trophies) {
      const s = scoreFields(tokens, [
        [t.name, 5],
        [t.unlock, 3],
      ]);
      add(
        'trophy',
        `${t.name} (${t.grade}${t.missable ? ', Missable' : ''})`,
        t.unlock,
        t.url,
        s
      );
    }
  }

  if (!catFilter || catFilter === 'map') {
    for (const loc of wikiData.mapLocations) {
      const s = scoreFields(tokens, [
        [loc.name, 4],
        [loc.region, 2],
        [loc.tags, 2],
      ]);
      add('map_location', loc.name, loc.region || 'Leonida', loc.url, s);
    }
  }

  for (const g of wikiData.guides) {
    if (catFilter && normalize(g.category) !== catFilter) continue;
    if (Number.isFinite(spoilerCap) && spoilerCap < 5 && g.category === 'endings') continue;
    const s = scoreFields(tokens, [
      [g.title, 5],
      [g.category, 3],
      [g.detail, 2],
    ]);
    add(g.category, g.title, g.detail, g.url, s);
  }

  results.sort((a, b) => b._score - a._score);
  const top = results.slice(0, maxItems).map(({ _score, ...rest }) => rest);

  return {
    query,
    totalMatched: top.length,
    spoilerFilterActive: Number.isFinite(spoilerCap) ? `Max Chapter ${spoilerCap}` : null,
    results: top,
    siteUrl: SITE_URL,
  };
}
