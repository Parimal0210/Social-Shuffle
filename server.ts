import express from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import { resolveImportedGamesLocally } from './src/utils/conqueredGameImport';

/**
 * Frontend SPA Server + Thin Proxy to Java Spring Boot STS Backend.
 * Zero Node business/database/mailer logic: all API & Supabase operations
 * are handled exclusively by Social-Shuffle-Backend (Java Spring Boot).
 */
async function startServer() {
  const app = express();
  const PORT = 3000;

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security headers on all Express-served responses
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    next();
  });

  // Fast container/orchestrator liveness check
  app.get('/healthz', (_req, res) => {
    res.status(200).json({ ok: true, service: 'social-shuffle-frontend', timestamp: new Date().toISOString() });
  });

  // --- Daily Auto-Updated Board Game Catalog & Live Metadata Endpoint ---
  interface CachedCatalogGame {
    name: string;
    genre: string;
    players: string;
    duration: string;
    externalId?: string;
    rank?: number;
  }

  let catalogCache: CachedCatalogGame[] = [];
  let catalogCachedAt = 0;
  let catalogUpdatedDate = '';
  let catalogWarmPromise: Promise<CachedCatalogGame[]> | null = null;
  const gameDetailsCache = new Map<string, { genre: string; players: string; duration: string; cachedAt: number }>();
  const CATALOG_TTL_MS = 24 * 60 * 60 * 1000;

  const decodeHtmlEntities = (text: string): string =>
    text
      .replace(/&amp;/g, '&')
      .replace(/&#039;|&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code)))
      .trim();

  const parseCsvRow = (line: string): string[] => {
    const cols: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        cols.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    cols.push(current);
    return cols;
  };

  const fetchDailyRankedSnapshot = async (): Promise<{ games: CachedCatalogGame[]; snapshotDate: string }> => {
    const now = new Date();
    const todayIso = now.toISOString().slice(0, 10);
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayIso = yesterday.toISOString().slice(0, 10);

    const candidateFiles: Array<{ url: string; date: string }> = [
      { url: `https://raw.githubusercontent.com/beefsack/bgg-ranking-historicals/master/${todayIso}.csv`, date: todayIso },
      { url: `https://raw.githubusercontent.com/beefsack/bgg-ranking-historicals/master/${yesterdayIso}.csv`, date: yesterdayIso }
    ];

    for (const candidate of candidateFiles) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const resp = await fetch(candidate.url, { signal: controller.signal });
        if (resp.ok) {
          const text = await resp.text();
          const lines = text.split(/\r?\n/);
          const parsed: CachedCatalogGame[] = [];
          const seen = new Set<string>();
          for (let i = 1; i < lines.length && parsed.length < 26000; i++) {
            const line = lines[i];
            if (!line) continue;
            const cols = parseCsvRow(line);
            const id = (cols[0] || '').trim();
            const rawName = decodeHtmlEntities(cols[1] || '');
            const rankNum = parseInt(cols[3] || '99999', 10) || 99999;
            if (!rawName || rawName.length < 2) continue;
            const key = rawName.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            parsed.push({
              name: rawName,
              genre: 'Strategy',
              players: '2-4 Players',
              duration: '45-60 mins',
              externalId: id || undefined,
              rank: rankNum
            });
          }
          if (parsed.length > 0) {
            return { games: parsed, snapshotDate: candidate.date };
          }
        }
      } catch {
        // Continue to next candidate
      } finally {
        clearTimeout(timer);
      }
    }

    // Fallback: query latest commit filename if UTC date boundary shifted
    const commitCtrl = new AbortController();
    const commitTimer = setTimeout(() => commitCtrl.abort(), 5000);
    try {
      const commitResp = await fetch('https://api.github.com/repos/beefsack/bgg-ranking-historicals/commits/master', {
        headers: { Accept: 'application/vnd.github+json' },
        signal: commitCtrl.signal
      });
      if (commitResp.ok) {
        const commitData = (await commitResp.json()) as { files?: Array<{ filename?: string }> };
        const csvFile = (commitData.files || []).find(f => f.filename?.endsWith('.csv'))?.filename;
        if (csvFile) {
          const fileCtrl = new AbortController();
          const fileTimer = setTimeout(() => fileCtrl.abort(), 8000);
          try {
            const resp = await fetch(`https://raw.githubusercontent.com/beefsack/bgg-ranking-historicals/master/${csvFile}`, {
              signal: fileCtrl.signal
            });
            if (resp.ok) {
              const text = await resp.text();
              const lines = text.split(/\r?\n/);
              const parsed: CachedCatalogGame[] = [];
              const seen = new Set<string>();
              for (let i = 1; i < lines.length && parsed.length < 26000; i++) {
                const cols = parseCsvRow(lines[i] || '');
                const id = (cols[0] || '').trim();
                const rawName = decodeHtmlEntities(cols[1] || '');
                const rankNum = parseInt(cols[3] || '99999', 10) || 99999;
                if (!rawName || rawName.length < 2) continue;
                const key = rawName.toLowerCase();
                if (seen.has(key)) continue;
                seen.add(key);
                parsed.push({
                  name: rawName,
                  genre: 'Strategy',
                  players: '2-4 Players',
                  duration: '45-60 mins',
                  externalId: id || undefined,
                  rank: rankNum
                });
              }
              return { games: parsed, snapshotDate: csvFile.replace('.csv', '') };
            }
          } finally {
            clearTimeout(fileTimer);
          }
        }
      }
    } catch {
      // Tolerate offline fallback cleanly
    } finally {
      clearTimeout(commitTimer);
    }

    return { games: [], snapshotDate: '' };
  };

  const warmBrowseCatalog = async (forceRefresh: boolean = false): Promise<CachedCatalogGame[]> => {
    const now = Date.now();
    if (!forceRefresh && catalogCache.length > 0 && now - catalogCachedAt < CATALOG_TTL_MS) {
      return catalogCache;
    }
    if (catalogWarmPromise) return catalogWarmPromise;

    catalogWarmPromise = (async () => {
      const merged: CachedCatalogGame[] = [];
      const seen = new Set<string>();

      const [snapshotRes, hotnessRes] = await Promise.allSettled([
        fetchDailyRankedSnapshot(),
        (async () => {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 4500);
          try {
            const r = await fetch(
              'https://api.geekdo.com/api/hotness?geeksite=boardgame&objecttype=thing&showcount=50',
              { headers: { Accept: 'application/json' }, signal: ctrl.signal }
            );
            if (!r.ok) return [];
            const d = (await r.json()) as { items?: Array<{ objectid?: string; id?: string; name?: string }> };
            return (d.items || []).map(it => ({
              id: String(it.objectid || it.id || ''),
              name: decodeHtmlEntities(String(it.name || ''))
            }));
          } finally {
            clearTimeout(t);
          }
        })()
      ]);

      if (snapshotRes.status === 'fulfilled' && snapshotRes.value.games.length > 0) {
        catalogUpdatedDate = snapshotRes.value.snapshotDate;
        for (const item of snapshotRes.value.games) {
          const key = item.name.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
          }
        }
      }

      if (hotnessRes.status === 'fulfilled') {
        for (const item of hotnessRes.value) {
          if (!item.name || item.name.length < 2) continue;
          const key = item.name.toLowerCase();
          if (!seen.has(key)) {
            seen.add(key);
            merged.unshift({
              name: item.name,
              genre: 'Strategy',
              players: '2-4 Players',
              duration: '45-60 mins',
              externalId: item.id || undefined,
              rank: 0
            });
          }
        }
      }

      if (merged.length > 0) {
        catalogCache = merged;
        catalogCachedAt = Date.now();
        console.log(`[Catalog] Synced ${merged.length} board games (snapshot: ${catalogUpdatedDate || 'live'})`);
      }
      catalogWarmPromise = null;
      return catalogCache;
    })();

    return catalogWarmPromise;
  };

  const mapExternalGenre = (categories: string[], subdomains: string[]): string => {
    const joined = [...categories, ...subdomains].join(' ').toLowerCase();
    if (joined.includes('social deduction') || joined.includes('hidden identity') || joined.includes('mafia') || joined.includes('werewolf')) return 'Social Deduction';
    if (joined.includes('bluff') || joined.includes('negotiation')) return 'Bluffing';
    if (joined.includes('party')) return 'Party';
    if (joined.includes('abstract')) return 'Abstract';
    if (joined.includes('cooperative') || joined.includes('co-op')) return 'Co-op';
    if (joined.includes('dexterity') || joined.includes('action / dexterity')) return 'Dexterity';
    if (joined.includes('card game')) return 'Card Games';
    if (joined.includes('family')) return 'Family';
    if (joined.includes('thematic')) return 'Thematic';
    if (joined.includes('eurogame')) return 'Euro';
    if (joined.includes('strategy')) return 'Strategy';
    if (categories[0]) return categories[0];
    return 'Strategy';
  };

  // Initial background sync + daily 24-hour auto-update timer
  setTimeout(() => {
    warmBrowseCatalog(true).catch(() => {});
  }, 400);

  setInterval(() => {
    warmBrowseCatalog(true).catch(() => {});
  }, CATALOG_TTL_MS);

  app.get('/api/catalog/boardgames', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim().toLowerCase();
      const catalog = await Promise.race([
        warmBrowseCatalog(false),
        new Promise<CachedCatalogGame[]>(resolve => setTimeout(() => resolve(catalogCache), 1800))
      ]);

      if (!q) {
        return res.json({
          games: catalog.slice(0, 120),
          totalCached: catalog.length,
          lastUpdated: catalogUpdatedDate
        });
      }

      const prefixMatches: CachedCatalogGame[] = [];
      const wordMatches: CachedCatalogGame[] = [];
      const substringMatches: CachedCatalogGame[] = [];

      for (const item of catalog) {
        const lower = item.name.toLowerCase();
        if (lower.startsWith(q)) {
          prefixMatches.push(item);
          if (prefixMatches.length >= 25) break;
        } else if (lower.includes(` ${q}`)) {
          if (wordMatches.length < 20) wordMatches.push(item);
        } else if (lower.includes(q)) {
          if (substringMatches.length < 20) substringMatches.push(item);
        }
      }

      const results = [...prefixMatches, ...wordMatches, ...substringMatches].slice(0, 20);
      return res.json({
        games: results,
        totalCached: catalog.length,
        lastUpdated: catalogUpdatedDate
      });
    } catch {
      return res.json({ games: catalogCache.slice(0, 25), totalCached: catalogCache.length });
    }
  });

  app.get('/api/catalog/boardgames/:externalId', async (req, res) => {
    const externalId = String(req.params.externalId || '').replace(/[^0-9]/g, '');
    if (!externalId) {
      return res.status(400).json({ error: 'Invalid game identifier' });
    }

    const cached = gameDetailsCache.get(externalId);
    if (cached && Date.now() - cached.cachedAt < CATALOG_TTL_MS) {
      return res.json(cached);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(
        `https://api.geekdo.com/api/geekitems?objectid=${encodeURIComponent(externalId)}&objecttype=thing`,
        { headers: { Accept: 'application/json' }, signal: controller.signal }
      );
      if (!resp.ok) {
        return res.json({ genre: 'Strategy', players: '2-4 Players', duration: '45-60 mins' });
      }
      const data = (await resp.json()) as {
        item?: {
          minplayers?: string | number;
          maxplayers?: string | number;
          minplaytime?: string | number;
          maxplaytime?: string | number;
          links?: {
            boardgamecategory?: Array<{ name?: string }>;
            boardgamesubdomain?: Array<{ name?: string }>;
          };
        };
      };
      const item = data?.item;
      if (!item) {
        return res.json({ genre: 'Strategy', players: '2-4 Players', duration: '45-60 mins' });
      }

      const minP = parseInt(String(item.minplayers || '2'), 10) || 2;
      const maxP = parseInt(String(item.maxplayers || minP), 10) || minP;
      const players = minP === maxP ? `${minP} Players` : `${minP}-${maxP} Players`;

      const minT = parseInt(String(item.minplaytime || '45'), 10) || 45;
      const maxT = parseInt(String(item.maxplaytime || minT), 10) || minT;
      const duration = minT === maxT ? `${minT} mins` : `${minT}-${maxT} mins`;

      const cats = (item.links?.boardgamecategory || []).map(c => c.name || '').filter(Boolean);
      const subs = (item.links?.boardgamesubdomain || []).map(s => s.name || '').filter(Boolean);
      const genre = mapExternalGenre(cats, subs);

      const resolved = { genre, players, duration, cachedAt: Date.now() };
      gameDetailsCache.set(externalId, resolved);
      return res.json({ genre, players, duration });
    } catch {
      return res.json({ genre: 'Strategy', players: '2-4 Players', duration: '45-60 mins' });
    } finally {
      clearTimeout(timer);
    }
  });

  // Backend conquered game import resolver:
  // Handles case-insensitive matching, spelling autocorrection, and duplicate removal.
  app.post('/api/catalog/boardgames/resolve-import', express.json({ limit: '2mb' }), async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const rawNames: string[] = Array.isArray(body.rawNames)
        ? body.rawNames.map((v: unknown) => String(v ?? '')).slice(0, 1000)
        : [];
      const existingNames: string[] = Array.isArray(body.existingNames)
        ? body.existingNames.map((v: unknown) => String(v ?? ''))
        : [];
      const libraryGames = Array.isArray(body.libraryGames)
        ? body.libraryGames.map((g: any) => ({
            id: String(g?.id || ''),
            name: String(g?.name || ''),
            category: String(g?.category || 'Strategy'),
            players: String(g?.players || '2-4 Players'),
            duration: String(g?.duration || '45-60 mins'),
            difficulty: 'Medium' as const,
            playsCount: 0,
            active: true
          }))
        : [];

      const catalog = await Promise.race([
        warmBrowseCatalog(false),
        new Promise<CachedCatalogGame[]>(resolve => setTimeout(() => resolve(catalogCache), 1200))
      ]);

      // Use top 4,000 ranked BGG games for fast fuzzy matching while exact lookups cover the full cache
      const topCatalog = catalog.slice(0, 4000);
      const games = resolveImportedGamesLocally(rawNames, libraryGames, existingNames, topCatalog);

      return res.json({ games });
    } catch {
      return res.status(500).json({ error: 'Unable to process game list' });
    }
  });

  const DEFAULT_REMOTE_BACKEND_ORIGIN = 'https://social-shuffle-backend.onrender.com';
  const rawTarget = (process.env.JAVA_BACKEND_URL || '').trim();
  const configuredOrigin = rawTarget
    ? rawTarget.replace(/\/api\/?$/i, '').replace(/\/+$/, '')
    : '';
  const isLocalConfigured =
    Boolean(configuredOrigin) &&
    (configuredOrigin.includes('127.0.0.1') || configuredOrigin.includes('localhost'));
  const remoteOrigin =
    configuredOrigin && !isLocalConfigured
      ? configuredOrigin
      : DEFAULT_REMOTE_BACKEND_ORIGIN;
  const isPreviewNginxOn8080 =
    process.env.NGINX_PORT === '8080' || process.env.PORT === '8080';

  // Keep remote backend (Render) warm while this server is active
  if (remoteOrigin) {
    const pingRemoteBackend = () => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 30000);
      fetch(`${remoteOrigin}/api/system/ping`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: ctrl.signal
      })
        .catch(() => {})
        .finally(() => clearTimeout(t));
    };
    setTimeout(pingRemoteBackend, 1000);
    setInterval(pingRemoteBackend, 10 * 60 * 1000);
  }

  // Proxy all /api/* traffic to Java Spring Boot STS backend
  app.use('/api', express.raw({ type: '*/*', limit: '15mb' }), async (req, res) => {
    if (req.headers['x-ss-proxy-hop']) {
      return res.status(500).json({
        success: false,
        error: 'Java Spring Boot STS backend is not running on target port.',
        message: 'Proxy loop detected on port 8080 (occupied by preview proxy). Run Java STS backend on port 8081 or set JAVA_BACKEND_URL.',
        target: configuredOrigin || remoteOrigin
      });
    }

    const candidates: string[] = [];
    const addCandidate = (origin: string) => {
      if (!origin) return;
      if (isPreviewNginxOn8080 && /^https?:\/\/(127\.0\.0\.1|localhost):8080$/i.test(origin)) {
        return;
      }
      if (!candidates.includes(origin)) {
        candidates.push(origin);
      }
    };

    if (configuredOrigin && isLocalConfigured) {
      // Explicit local Java STS target configured: try local first, then fall back to Render
      addCandidate(configuredOrigin);
      addCandidate('http://127.0.0.1:8081');
      addCandidate('http://127.0.0.1:8080');
      addCandidate(remoteOrigin);
    } else {
      // Cloud/preview default: route directly to live Render Java Spring Boot backend, with local fallback
      addCandidate(remoteOrigin);
      addCandidate('http://127.0.0.1:8081');
    }

    const forwardHeaders: Record<string, string> = {
      'x-ss-proxy-hop': '1'
    };
    for (const [key, value] of Object.entries(req.headers)) {
      const lower = key.toLowerCase();
      if (lower === 'host' || lower === 'connection' || lower === 'content-length' || lower === 'transfer-encoding') continue;
      if (typeof value === 'string') {
        forwardHeaders[key] = value;
      } else if (Array.isArray(value)) {
        forwardHeaders[key] = value.join(', ');
      }
    }

    const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase())
      && Buffer.isBuffer(req.body)
      && req.body.length > 0;

    let lastError: any = null;
    for (const origin of candidates) {
      const targetUrl = `${origin}${req.originalUrl}`;
      const isLocalOrigin = /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin);
      const maxAttempts = isLocalOrigin ? 1 : 2;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), isLocalOrigin ? 12000 : 75000);
        try {
          const upstream = await fetch(targetUrl, {
            method: req.method,
            headers: forwardHeaders,
            body: hasBody ? new Uint8Array(req.body) : undefined,
            signal: controller.signal
          });

          const contentType = upstream.headers.get('content-type') || '';
          const isHtmlWarmup = contentType.includes('text/html') && !req.originalUrl.includes('email-preview');
          const isTransientGateway = upstream.status === 502 || upstream.status === 503 || upstream.status === 504;

          if ((isHtmlWarmup || isTransientGateway) && attempt < maxAttempts) {
            lastError = new Error(`${upstream.status} warmup from ${origin}`);
            await new Promise(resolve => setTimeout(resolve, 2000));
            continue;
          }
          if (isHtmlWarmup) {
            lastError = new Error(`Received HTML from ${origin}`);
            break;
          }
          if (isTransientGateway && origin !== candidates[candidates.length - 1]) {
            lastError = new Error(`${upstream.status} from ${origin}`);
            break;
          }

          // Preview nginx intercepts 502/503/504 and replaces JSON with HTTP 200 warmup.html
          const safeStatus = isTransientGateway ? 500 : upstream.status;

          res.status(safeStatus);
          upstream.headers.forEach((value, key) => {
            const lower = key.toLowerCase();
            if (lower === 'transfer-encoding' || lower === 'connection' || lower === 'content-encoding') return;
            res.setHeader(key, value);
          });

          const buf = Buffer.from(await upstream.arrayBuffer());
          return res.send(buf);
        } catch (err: any) {
          lastError = err;
          if (attempt < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 1500));
          }
        } finally {
          clearTimeout(timer);
        }
      }
    }

    const isTimeout = lastError?.name === 'AbortError';
    const effectiveTarget = configuredOrigin || remoteOrigin;
    return res.status(500).json({
      success: false,
      error: isTimeout ? 'Java backend request timed out.' : 'Java Spring Boot STS backend is offline or unreachable.',
      message: isTimeout
        ? 'Java backend took too long to respond. Please try again.'
        : `Java STS backend is currently unreachable (${effectiveTarget}). Please try again in a moment.`,
      target: effectiveTarget
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '365d',
        immutable: true
      })
    );
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Frontend build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Frontend Proxy] Listening on http://0.0.0.0:${PORT} -> Java STS API at ${configuredOrigin || remoteOrigin}/api`);
  });
}

startServer().catch((err) => {
  console.error('[Frontend Proxy] Failed to start:', err);
  process.exit(1);
});
