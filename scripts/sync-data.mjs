#!/usr/bin/env node
/**
 * Builds src/data/wiki-data.json from the local gta6wikia repository.
 * Usage: node scripts/sync-data.mjs [path-to-gta6wikia-repo]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const sourceRepo = path.resolve(process.argv[2] || path.join(repoRoot, '..', 'gta6wikia'));

function readJsonFrontmatter(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const match = raw.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!match) throw new Error(`Missing JSON frontmatter in ${filePath}`);
  return JSON.parse(match[1]);
}

function decodeHtml(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCheats(cheatsHtmlPath) {
  const html = fs.readFileSync(cheatsHtmlPath, 'utf8');
  const rows = [...html.matchAll(/<tr[^>]*data-search-row="([^"]+)"[^>]*>([\s\S]*?)<\/tr>/gi)];
  return rows.map((m) => {
    const category = m[1].trim();
    const rowHtml = m[2];
    const nameMatch = rowHtml.match(/<th[^>]*>([\s\S]*?)<br/i);
    const seqMatch = rowHtml.match(/<span class="inner-sr">([\s\S]*?)<\/span>/i);
    const unlockCell = rowHtml.match(/<td[^>]*class="unlock-cell"[^>]*>([\s\S]*?)<\/td>/i)?.[1] || '';
    const effectMatch = unlockCell.match(/<small>([\s\S]*?)<\/small>/i);
    const unlockText = decodeHtml(
      unlockCell
        .replace(/<span class="field-caption"[^>]*>[\s\S]*?<\/span>/gi, '')
        .replace(/<small>[\s\S]*?<\/small>/gi, '')
    );
    return {
      name: decodeHtml(nameMatch?.[1] || ''),
      category,
      dpad: decodeHtml(seqMatch?.[1] || ''),
      unlock: unlockText,
      effect: decodeHtml(effectMatch?.[1] || ''),
      activation: 'Open phone (D-pad Up), hold L1+R1 (PS5) or LB+RB (Xbox), then enter the D-pad sequence.',
      url: 'https://gta6wikia.app/gta-6/cheats',
    };
  });
}

function parseChapterNumber(label) {
  const m = String(label || '').match(/Chapter\s*(\d+)/i);
  return m ? Number(m[1]) : null;
}

// Standalone mission pages that have their own dedicated URL
const standaloneMissionPaths = new Set();
const missionsDir = path.join(sourceRepo, 'pages', 'gta-6', 'missions');
if (fs.existsSync(missionsDir)) {
  for (const file of fs.readdirSync(missionsDir)) {
    if (file.endsWith('.md') && !file.startsWith('chapter-')) {
      standaloneMissionPaths.add(file.replace(/\.md$/, ''));
    }
  }
}

// 1. Read catalog-v1.json
const catalog = JSON.parse(
  fs.readFileSync(path.join(sourceRepo, 'data', 'wiki-search', 'catalog-v1.json'), 'utf8')
);

// 2. Missions (91)
const missions = (catalog.missions || []).map((row, idx) => {
  const [name, slug, chapterLabel = ''] = row;
  const chapter = parseChapterNumber(chapterLabel);
  const shortSlug = String(slug || '').replace(/^mission-/, '');
  const url = standaloneMissionPaths.has(shortSlug)
    ? `https://gta6wikia.app/gta-6/missions/${shortSlug}`
    : chapter
      ? `https://gta6wikia.app/gta-6/missions/chapter-${chapter}#${slug}`
      : `https://gta6wikia.app/gta-6/missions#${slug}`;
  return {
    order: idx + 1,
    name,
    slug,
    chapter,
    chapterLabel,
    url,
  };
});

// 3. Map locations (978)
const mapLocations = (catalog.map || []).map((row) => {
  const [name, id, region = '', tags = ''] = row;
  return {
    name,
    id,
    region,
    tags,
    url: `https://gta6wikia.app/gta-6/map?place=${encodeURIComponent(id)}#atlas-map`,
  };
});

// 4. Safe codes (22 structured from safe-codes.md)
const safeMeta = readJsonFrontmatter(path.join(sourceRepo, 'pages', 'gta-6', 'safe-codes.md'));
const safeCodes = (safeMeta.content?.codes || []).map((c) => ({
  id: c.id,
  name: c.name,
  code: c.code,
  area: c.area || '',
  region: c.region || '',
  notes: c.notes || '',
  url: `https://gta6wikia.app/gta-6/safe-codes#${c.id}`,
}));

// 5. Cheats (10 with full D-pad inputs from theme/wikia-cheats.html)
const cheats = parseCheats(path.join(sourceRepo, 'theme', 'wikia-cheats.html'));

// 6. Trophies (all 55 from trophies.md)
const trophyMeta = readJsonFrontmatter(path.join(sourceRepo, 'pages', 'gta-6', 'trophies.md'));
const allTrophies = [
  ...(trophyMeta.content?.visibleTrophies || []),
  ...(trophyMeta.content?.hiddenTrophies || []),
].map((t) => {
  const unlock = t.unlock || '';
  const missable = /\bmissable\b/i.test(unlock) && !/\bunmissable\b/i.test(unlock);
  return {
    name: t.name,
    grade: t.grade,
    hidden: Boolean(t.hidden),
    missable,
    unlock,
    url: 'https://gta6wikia.app/gta-6/trophies',
  };
});

// 7. General guide entries (money, tips, weapons, vehicles, secrets, endings, etc.)
const categoryPageMap = {
  characters: '/gta-6/characters',
  relationship: '/gta-6/relationship',
  tips: '/gta-6/tips',
  money: '/gta-6/money',
  arsenal: '/gta-6/weapons-vehicles',
  vehicles: '/gta-6/vehicles',
  weapons: '/gta-6/weapons',
  secrets: '/gta-6/easter-eggs',
  pc: '/gta-6/pc',
  cloner: '/gta-6/key-cloner',
  profile: '/gta-6/criminal-profile',
  endings: '/gta-6/endings',
  strangers: '/gta-6/strangers-and-freaks',
  collectibles: '/gta-6/collectibles',
  outfits: '/gta-6/outfits-hairstyles',
  radio: '/gta-6/radio-stations',
  patches: '/gta-6/patch-notes',
  atm: '/gta-6/atm-robbery',
  heists: '/gta-6/bank-robbery',
  locations: '/gta-6/secret-locations',
};

const guides = [];
for (const [cat, pagePath] of Object.entries(categoryPageMap)) {
  for (const row of catalog[cat] || []) {
    const title = row[0] || '';
    const detail = row.slice(1).filter(Boolean).join(' · ');
    const anchor = row[1] && /^[a-z0-9-]+$/i.test(row[1]) ? `#${row[1]}` : '';
    guides.push({
      category: cat,
      title,
      detail,
      url: `https://gta6wikia.app${pagePath}${anchor}`,
    });
  }
}

const output = {
  meta: {
    source: 'https://gta6wikia.app',
    generatedAt: new Date().toISOString().slice(0, 10),
    counts: {
      missions: missions.length,
      mapLocations: mapLocations.length,
      safeCodes: safeCodes.length,
      cheats: cheats.length,
      trophies: allTrophies.length,
      guides: guides.length,
    },
  },
  missions,
  mapLocations,
  safeCodes,
  cheats,
  trophies: allTrophies,
  guides,
};

const outPath = path.join(repoRoot, 'src', 'data', 'wiki-data.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(output), 'utf8');

console.log(`Wrote ${outPath} (${(fs.statSync(outPath).size / 1024).toFixed(1)} KB)`);
console.log('Counts:', output.meta.counts);
