import { Game } from '../types';
import {
  BoardGameCatalogEntry,
  INSTANT_BOARDGAME_CATALOG,
  normalizeGameTitle
} from '../data/bggCatalog';

export interface ResolvedImportGame {
  name: string;
  genre: string;
  players: string;
  duration: string;
  libraryGameId?: string;
}

export interface SpreadsheetColumnInfo {
  index: number;
  label: string;
  sampleValues: string[];
}

export interface ParsedSpreadsheetResult {
  fileName: string;
  sheetName: string;
  columns: SpreadsheetColumnInfo[];
  detectedColumnIndex: number;
  hasHeaderRow: boolean;
  rows: string[][];
}

const IGNORED_HEADER_NAMES = new Set([
  'game',
  'games',
  'game name',
  'game names',
  'board game',
  'board games',
  'boardgame',
  'boardgames',
  'board game name',
  'game title',
  'title',
  'titles',
  'name',
  'names',
  'games played',
  'conquered games',
  'conquered game',
  'sr no',
  's no',
  'sl no',
  'serial no',
  'no',
  '#'
]);

const NEGATIVE_COLUMN_PATTERNS = [
  /\b(player|participant|user|member|person|host|volunteer|venue|cafe|location|area|city|email|mail|phone|mobile|contact|date|time|timestamp|status|price|amount|fee|rating|score|notes?|comment|remarks?|id|sr\.?|s\.?\s*no|serial)\b/i
];

const STRONG_GAME_COLUMN_PATTERNS = [
  /^board\s*game(\s*name|\s*title)?s?$/i,
  /^game(\s*name|\s*title)?s?$/i,
  /^(conquered|played|logged|favourite|favorite)\s*games?(\s*name)?$/i,
  /^games?\s*(played|conquered|list|logged)$/i,
  /^title$/i
];

const SECONDARY_GAME_COLUMN_PATTERNS = [
  /\bboard\s*game\b/i,
  /\bgame\b/i,
  /\btitle\b/i,
  /^name$/i
];

/**
 * Strip common list prefixes like "1. ", "2) ", "- ", "• ", "* " and trim.
 */
export function cleanRawGameInput(raw: string): string {
  return String(raw || '')
    .replace(/^\s*(?:[-*•–—]+|\d+\s*[.)\-:]\s*)+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Normalize to a spaceless alphanumeric key for catching missing/extra spaces.
 */
function toCompactKey(value: string): string {
  return normalizeGameTitle(value).replace(/\s+/g, '');
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) distance:
 * handles substitutions, insertions, deletions, and adjacent transpositions.
 */
export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (a === b) return 0;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

function maxAllowedDistance(len: number): number {
  if (len <= 3) return 0;
  if (len <= 5) return 1;
  if (len <= 9) return 2;
  if (len <= 15) return 3;
  return Math.min(4, Math.floor(len * 0.24));
}

function formatFallbackTitle(raw: string): string {
  const cleaned = cleanRawGameInput(raw);
  if (!cleaned) return '';
  // If user typed entirely lowercase or entirely uppercase (e.g. "custom game"), apply clean title casing
  const hasLower = /[a-z]/.test(cleaned);
  const hasUpper = /[A-Z]/.test(cleaned);
  if (hasLower && hasUpper) return cleaned;
  const minorWords = new Set(['of', 'the', 'and', 'in', 'to', 'for', 'on', 'at', 'a', 'an', 'de', 'la']);
  return cleaned
    .toLowerCase()
    .split(' ')
    .map((word, idx) => {
      if (!word) return word;
      if (idx > 0 && minorWords.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

interface CandidateEntry {
  name: string;
  norm: string;
  compact: string;
  genre: string;
  players: string;
  duration: string;
  libraryGameId?: string;
  priority: number; // higher is preferred on ties
}

function buildCandidates(
  libraryGames: Game[],
  extraCatalog: BoardGameCatalogEntry[]
): {
  list: CandidateEntry[];
  byNorm: Map<string, CandidateEntry>;
  byCompact: Map<string, CandidateEntry>;
} {
  const byNorm = new Map<string, CandidateEntry>();
  const byCompact = new Map<string, CandidateEntry>();
  const list: CandidateEntry[] = [];

  const register = (entry: Omit<CandidateEntry, 'norm' | 'compact'>) => {
    const norm = normalizeGameTitle(entry.name);
    if (!norm) return;
    const compact = norm.replace(/\s+/g, '');
    const existing = byNorm.get(norm);
    if (existing) {
      if (entry.priority > existing.priority) {
        existing.name = entry.name;
        existing.genre = entry.genre || existing.genre;
        existing.players = entry.players || existing.players;
        existing.duration = entry.duration || existing.duration;
        existing.libraryGameId = entry.libraryGameId || existing.libraryGameId;
        existing.priority = entry.priority;
      }
      return;
    }
    const item: CandidateEntry = { ...entry, norm, compact };
    byNorm.set(norm, item);
    if (!byCompact.has(compact)) {
      byCompact.set(compact, item);
    }
    list.push(item);
  };

  libraryGames.forEach((g, idx) => {
    register({
      name: g.name,
      genre: g.category || 'Strategy',
      players: g.players || '2-4 Players',
      duration: g.duration || '45-60 mins',
      libraryGameId: g.id,
      priority: 10000 - idx
    });
  });

  INSTANT_BOARDGAME_CATALOG.forEach((item, idx) => {
    register({
      name: item.name,
      genre: item.genre || 'Strategy',
      players: item.players || '2-4 Players',
      duration: item.duration || '45-60 mins',
      priority: 5000 - idx
    });
  });

  extraCatalog.forEach((item, idx) => {
    register({
      name: item.name,
      genre: item.genre || 'Strategy',
      players: item.players || '2-4 Players',
      duration: item.duration || '45-60 mins',
      libraryGameId: item.libraryGameId,
      priority: 2000 - Math.min(idx, 1999)
    });
  });

  return { list, byNorm, byCompact };
}

function fuzzyMatchCandidate(
  cleaned: string,
  candidates: ReturnType<typeof buildCandidates>
): CandidateEntry | null {
  const norm = normalizeGameTitle(cleaned);
  if (!norm) return null;

  // 1. Exact case-insensitive / punctuation-insensitive match
  const exact = candidates.byNorm.get(norm);
  if (exact) return exact;

  // 2. Spaceless exact match (e.g. "tickettoride" -> "Ticket to Ride")
  const compact = norm.replace(/\s+/g, '');
  const compactExact = candidates.byCompact.get(compact);
  if (compactExact) return compactExact;

  // 3. Fuzzy autocorrect via Damerau-Levenshtein
  const allowed = maxAllowedDistance(norm.length);
  if (allowed <= 0) {
    // Allow 1-character deletion match for 3-char inputs like "azl" -> "azul" only against high-priority titles of length 4
    if (norm.length === 3) {
      let shortBest: { entry: CandidateEntry; score: number } | null = null;
      for (const entry of candidates.list) {
        if (entry.priority < 4500) continue;
        if (entry.norm.length !== 4) continue;
        if (entry.norm[0] !== norm[0]) continue;
        if (damerauLevenshtein(norm, entry.norm) === 1) {
          if (!shortBest || entry.priority > shortBest.score) {
            shortBest = { entry, score: entry.priority };
          }
        }
      }
      return shortBest ? shortBest.entry : null;
    }
    return null;
  }

  let best: { entry: CandidateEntry; dist: number; similarity: number } | null = null;

  for (const entry of candidates.list) {
    const lenDiff = Math.abs(entry.norm.length - norm.length);
    const compactLenDiff = Math.abs(entry.compact.length - compact.length);
    if (lenDiff > allowed && compactLenDiff > allowed) continue;

    // Require same starting character for short 4-5 letter words unless transposition of first 2 letters
    if (norm.length <= 5) {
      const sameFirst = entry.norm[0] === norm[0];
      const transposedFirstTwo =
        norm.length >= 2 &&
        entry.norm.length >= 2 &&
        entry.norm[0] === norm[1] &&
        entry.norm[1] === norm[0];
      if (!sameFirst && !transposedFirstTwo) continue;
    }

    const dNorm = lenDiff <= allowed ? damerauLevenshtein(norm, entry.norm) : allowed + 1;
    const dCompact =
      compactLenDiff <= allowed ? damerauLevenshtein(compact, entry.compact) : allowed + 1;
    const dist = Math.min(dNorm, dCompact);

    if (dist > allowed) continue;

    const maxLen = Math.max(norm.length, entry.norm.length);
    const similarity = 1 - dist / maxLen;
    if (similarity < 0.72) continue;

    if (
      !best ||
      dist < best.dist ||
      (dist === best.dist && similarity > best.similarity) ||
      (dist === best.dist && Math.abs(similarity - best.similarity) < 0.001 && entry.priority > best.entry.priority)
    ) {
      best = { entry, dist, similarity };
    }
  }

  return best ? best.entry : null;
}

/**
 * Local fallback resolver mirroring the backend resolution logic:
 * case-insensitive matching, spelling autocorrection, and deduplication.
 */
export function resolveImportedGamesLocally(
  rawNames: string[],
  libraryGames: Game[],
  existingNames: string[],
  extraCatalog: BoardGameCatalogEntry[] = []
): ResolvedImportGame[] {
  const candidates = buildCandidates(libraryGames, extraCatalog);
  const seenKeys = new Set<string>();

  existingNames.forEach(name => {
    const norm = normalizeGameTitle(name);
    if (norm) seenKeys.add(norm);
    const compact = toCompactKey(name);
    if (compact) seenKeys.add(`c:${compact}`);
  });

  const resolved: ResolvedImportGame[] = [];

  for (const raw of rawNames) {
    const cleaned = cleanRawGameInput(raw);
    if (!cleaned) continue;
    const rawNorm = normalizeGameTitle(cleaned);
    if (!rawNorm || IGNORED_HEADER_NAMES.has(rawNorm)) continue;

    const matched = fuzzyMatchCandidate(cleaned, candidates);
    const finalName = matched ? matched.name : formatFallbackTitle(cleaned);
    const finalNorm = normalizeGameTitle(finalName);
    const finalCompact = toCompactKey(finalName);

    if (!finalNorm || seenKeys.has(finalNorm) || seenKeys.has(`c:${finalCompact}`)) {
      continue;
    }

    seenKeys.add(finalNorm);
    seenKeys.add(`c:${finalCompact}`);

    resolved.push({
      name: finalName,
      genre: matched?.genre || 'Strategy',
      players: matched?.players || '2-4 Players',
      duration: matched?.duration || '45-60 mins',
      libraryGameId: matched?.libraryGameId
    });
  }

  return resolved;
}

/**
 * Calls the backend resolver endpoint (which checks the full 25,000+ BGG catalog
 * alongside the Social Shuffle library) and falls back cleanly to local resolution.
 */
export async function resolveImportedGamesWithBackend(
  rawNames: string[],
  libraryGames: Game[],
  existingNames: string[],
  extraCatalog: BoardGameCatalogEntry[] = []
): Promise<ResolvedImportGame[]> {
  const cleanedList = rawNames.map(cleanRawGameInput).filter(Boolean);
  if (cleanedList.length === 0) return [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('/api/catalog/boardgames/resolve-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rawNames: cleanedList,
        existingNames,
        libraryGames: libraryGames.map(g => ({
          id: g.id,
          name: g.name,
          category: g.category,
          players: g.players,
          duration: g.duration
        }))
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data?.games)) {
        return data.games as ResolvedImportGame[];
      }
    }
  } catch {
    // Fall through to local resolution
  }

  return resolveImportedGamesLocally(cleanedList, libraryGames, existingNames, extraCatalog);
}

/**
 * Parse game names pasted into a textarea (newline-separated, or comma/semicolon-separated).
 * Preserves known titles that legitimately contain commas (e.g. "Air, Land, and Sea").
 */
export function parseGameNamesFromText(
  text: string,
  libraryGames: Game[] = []
): string[] {
  const knownNorms = new Set<string>();
  libraryGames.forEach(g => knownNorms.add(normalizeGameTitle(g.name)));
  INSTANT_BOARDGAME_CATALOG.forEach(g => knownNorms.add(normalizeGameTitle(g.name)));

  const lines = text.split(/\r?\n/);
  const result: string[] = [];

  for (const rawLine of lines) {
    const trimmed = cleanRawGameInput(rawLine);
    if (!trimmed) continue;

    // If the entire line matches a known title as-is, do not split on commas
    if (knownNorms.has(normalizeGameTitle(trimmed))) {
      result.push(trimmed);
      continue;
    }

    if (/[;,\t]/.test(trimmed)) {
      const parts = trimmed
        .split(/[;,\t]+/)
        .map(cleanRawGameInput)
        .filter(Boolean);
      result.push(...parts);
    } else {
      result.push(trimmed);
    }
  }

  return result;
}

function isLikelyNonGameValue(value: string): boolean {
  const v = value.trim();
  if (!v) return true;
  if (/^\d+(?:\.\d+)?$/.test(v)) return true; // pure number / serial no
  if (/^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}$/.test(v)) return true; // date
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return true; // email
  if (/^\+?\d[\d\s\-()]{7,}$/.test(v)) return true; // phone number
  if (/^https?:\/\//i.test(v)) return true; // URL
  return false;
}

function columnLetter(index: number): string {
  let col = '';
  let n = index;
  while (n >= 0) {
    col = String.fromCharCode((n % 26) + 65) + col;
    n = Math.floor(n / 26) - 1;
  }
  return col;
}

/**
 * Parse an uploaded Excel (.xlsx, .xls) or CSV file and auto-identify
 * the column containing board game names.
 */
export async function parseSpreadsheetForGames(
  file: File,
  libraryGames: Game[] = []
): Promise<ParsedSpreadsheetResult> {
  const XLSX = await import('xlsx');
  const isCsv = file.name.toLowerCase().endsWith('.csv') || file.name.toLowerCase().endsWith('.txt');

  let workbook: import('xlsx').WorkBook;
  if (isCsv) {
    const text = await file.text();
    workbook = XLSX.read(text, { type: 'string', raw: false });
  } else {
    const buffer = await file.arrayBuffer();
    workbook = XLSX.read(buffer, { type: 'array', raw: false });
  }

  const sheetName =
    workbook.SheetNames.find(name => {
      const sheet = workbook.Sheets[name];
      const rows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });
      return rows.some(r => Array.isArray(r) && r.some(c => String(c ?? '').trim() !== ''));
    }) || workbook.SheetNames[0];

  if (!sheetName) {
    throw new Error('The uploaded file appears to be empty.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });
  const nonEmptyRows = rawMatrix
    .map(row => (Array.isArray(row) ? row.map(cell => String(cell ?? '').trim()) : []))
    .filter(row => row.some(cell => cell.length > 0));

  if (nonEmptyRows.length === 0) {
    throw new Error('No rows found in the uploaded file.');
  }

  const maxCols = nonEmptyRows.reduce((max, row) => Math.max(max, row.length), 0);
  const normalizedRows = nonEmptyRows.map(row => {
    const padded = [...row];
    while (padded.length < maxCols) padded.push('');
    return padded;
  });

  const firstRow = normalizedRows[0];
  const knownNorms = new Set<string>();
  libraryGames.forEach(g => knownNorms.add(normalizeGameTitle(g.name)));
  INSTANT_BOARDGAME_CATALOG.forEach(g => knownNorms.add(normalizeGameTitle(g.name)));

  // Determine whether row 0 is a header row
  let headerSignals = 0;
  let knownGameInFirstRow = 0;
  firstRow.forEach(cell => {
    const clean = cell.trim();
    const norm = normalizeGameTitle(clean);
    if (!clean) return;
    if (
      STRONG_GAME_COLUMN_PATTERNS.some(re => re.test(clean)) ||
      SECONDARY_GAME_COLUMN_PATTERNS.some(re => re.test(clean)) ||
      NEGATIVE_COLUMN_PATTERNS.some(re => re.test(clean)) ||
      IGNORED_HEADER_NAMES.has(norm)
    ) {
      headerSignals++;
    }
    if (knownNorms.has(norm) && !IGNORED_HEADER_NAMES.has(norm)) {
      knownGameInFirstRow++;
    }
  });

  const hasHeaderRow =
    normalizedRows.length > 1 &&
    (headerSignals > 0 || (maxCols > 1 && knownGameInFirstRow === 0 && firstRow.every(c => !/^\d+$/.test(c))));

  const dataRows = hasHeaderRow ? normalizedRows.slice(1) : normalizedRows;

  // Score every column to auto-identify the game name column
  const columns: SpreadsheetColumnInfo[] = [];
  let bestColIdx = 0;
  let bestScore = -Infinity;

  for (let colIdx = 0; colIdx < maxCols; colIdx++) {
    const headerText = hasHeaderRow ? firstRow[colIdx] : '';
    const colValues = dataRows.map(r => r[colIdx] || '').filter(Boolean);
    const sampleValues = colValues.slice(0, 3);

    let score = 0;

    if (headerText) {
      if (STRONG_GAME_COLUMN_PATTERNS.some(re => re.test(headerText))) {
        score += 120;
      } else if (
        SECONDARY_GAME_COLUMN_PATTERNS.some(re => re.test(headerText)) &&
        !NEGATIVE_COLUMN_PATTERNS.some(re => re.test(headerText))
      ) {
        score += 60;
      }
      if (NEGATIVE_COLUMN_PATTERNS.some(re => re.test(headerText))) {
        score -= 80;
      }
    }

    if (colValues.length > 0) {
      let knownMatches = 0;
      let validTextCount = 0;
      colValues.slice(0, 80).forEach(val => {
        if (!isLikelyNonGameValue(val)) validTextCount++;
        if (knownNorms.has(normalizeGameTitle(val))) knownMatches++;
      });
      const sampleCount = Math.min(colValues.length, 80);
      score += (knownMatches / sampleCount) * 100;
      score += (validTextCount / sampleCount) * 25;
      if (validTextCount === 0) score -= 50;
    } else {
      score -= 100;
    }

    const label = headerText
      ? headerText
      : `Column ${columnLetter(colIdx)}`;

    columns.push({
      index: colIdx,
      label,
      sampleValues
    });

    if (score > bestScore) {
      bestScore = score;
      bestColIdx = colIdx;
    }
  }

  return {
    fileName: file.name,
    sheetName,
    columns,
    detectedColumnIndex: bestColIdx,
    hasHeaderRow,
    rows: dataRows
  };
}

/**
 * Extract raw game names from a chosen spreadsheet column.
 */
export function extractGamesFromSpreadsheetColumn(
  parsed: ParsedSpreadsheetResult,
  columnIndex: number
): string[] {
  return parsed.rows
    .map(row => cleanRawGameInput(row[columnIndex] || ''))
    .filter(Boolean);
}
