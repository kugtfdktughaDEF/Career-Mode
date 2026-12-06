import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

interface FirebaseAppletConfig {
  projectId: string;
}

function loadFirebaseProjectId(): string {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    return parsed.projectId || '';
  } catch {
    return '';
  }
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase auth certificates (${resp.status}).`);
  }

  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  certsExpiresAt = now + Math.max(60, maxAgeSeconds) * 1000;
  cachedCerts = (await resp.json()) as Record<string, string>;
  return cachedCerts;
}

function base64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

async function verifyFirebaseBearerToken(authHeader: string | undefined): Promise<{ uid: string; email?: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing Authorization Bearer token.');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(base64UrlToBuffer(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(base64UrlToBuffer(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token signature algorithm.');
  }

  const certs = await getGoogleSecureTokenCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Token signing key not recognized.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isValidSig = verifier.verify(certPem, base64UrlToBuffer(sigB64));
  if (!isValidSig) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!FIREBASE_PROJECT_ID || payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Token subject missing.');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Firebase ID token expired.');
  }
  if (payload.iat && payload.iat > nowSec + 300) {
    throw new Error('Firebase ID token issued in the future.');
  }

  return { uid: payload.sub, email: payload.email };
}

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const BOX_SCORE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    playerNameFound: { type: Type.STRING, nullable: true },
    gameDate: { type: Type.STRING, nullable: true },
    opponent: { type: Type.STRING, nullable: true },
    teamName: { type: Type.STRING, nullable: true },
    competition: { type: Type.STRING, nullable: true },
    homeAway: { type: Type.STRING, nullable: true },
    result: { type: Type.STRING, nullable: true },
    teamScore: { type: Type.INTEGER, nullable: true },
    opponentScore: { type: Type.INTEGER, nullable: true },
    minutes: { type: Type.INTEGER, nullable: true },
    points: { type: Type.INTEGER, nullable: true },
    offRebounds: { type: Type.INTEGER, nullable: true },
    defRebounds: { type: Type.INTEGER, nullable: true },
    totalRebounds: { type: Type.INTEGER, nullable: true },
    assists: { type: Type.INTEGER, nullable: true },
    steals: { type: Type.INTEGER, nullable: true },
    blocks: { type: Type.INTEGER, nullable: true },
    turnovers: { type: Type.INTEGER, nullable: true },
    fouls: { type: Type.INTEGER, nullable: true },
    fgm: { type: Type.INTEGER, nullable: true },
    fga: { type: Type.INTEGER, nullable: true },
    tpm: { type: Type.INTEGER, nullable: true },
    tpa: { type: Type.INTEGER, nullable: true },
    ftm: { type: Type.INTEGER, nullable: true },
    fta: { type: Type.INTEGER, nullable: true },
    notes: { type: Type.STRING, nullable: true },
  },
};

function sanitizeExtractedString(val: unknown, maxLen: number): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizeExtractedInt(val: unknown, min: number, max: number): number | null {
  if (typeof val !== 'number' || !Number.isFinite(val)) return null;
  const rounded = Math.round(val);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'career-mode',
      geminiReady: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/boxscore/extract', async (req, res) => {
    try {
      await verifyFirebaseBearerToken(req.headers.authorization);
    } catch (authErr) {
      res.status(401).json({
        error: authErr instanceof Error ? authErr.message : 'Unauthorized request.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const { imageBase64, mimeType, targetPlayerName } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      targetPlayerName?: string;
    };

    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Missing imageBase64 payload.' });
      return;
    }
    if (!mimeType || !ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
      res.status(400).json({ error: 'Unsupported image MIME type. Use PNG, JPEG, or WebP.' });
      return;
    }
    if (imageBase64.length > 7_500_000) {
      res.status(413).json({ error: 'Screenshot payload is too large (max ~5 MB image).' });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const cleanTargetName =
      typeof targetPlayerName === 'string' ? targetPlayerName.trim().slice(0, 80) : '';

    const systemInstruction = [
      'You are an accurate NBA 2K and basketball box score optical extraction engine.',
      'Extract ONLY statistics and game details that are clearly visible in the screenshot.',
      'CRITICAL RULE: If any field is cropped, blurry, ambiguous, or not visible in the image, return null for that field. NEVER invent, guess, or extrapolate missing numbers.',
      'For made/attempted columns formatted like "9-15" or "9/15", extract fgm=9 and fga=15 (likewise tpm/tpa for 3PM-3PA and ftm/fta for FTM-FTA).',
      'If only total rebounds (REB) is shown without ORB/DRB, set totalRebounds and leave offRebounds and defRebounds as null.',
      'Return homeAway only as "Home", "Away", or null. Return result only as "W", "L", or null. Format gameDate as YYYY-MM-DD only if clearly shown, otherwise null.',
    ].join(' ');

    const promptText = cleanTargetName
      ? `Extract the box score row and visible game context for player "${cleanTargetName}" (or the highlighted/primary player row if "${cleanTargetName}" is not explicitly matched).`
      : 'Extract the primary or highlighted player box score row and any visible game header information.';

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
            {
              text: promptText,
            },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: BOX_SCORE_SCHEMA,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response for this image.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      const homeAwayRaw = sanitizeExtractedString(parsed.homeAway, 10);
      const resultRaw = sanitizeExtractedString(parsed.result, 5);
      const dateRaw = sanitizeExtractedString(parsed.gameDate, 20);

      const extracted = {
        playerNameFound: sanitizeExtractedString(parsed.playerNameFound, 80),
        gameDate: dateRaw && /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : null,
        opponent: sanitizeExtractedString(parsed.opponent, 80),
        teamName: sanitizeExtractedString(parsed.teamName, 80),
        competition: sanitizeExtractedString(parsed.competition, 40),
        homeAway: homeAwayRaw === 'Home' || homeAwayRaw === 'Away' ? homeAwayRaw : null,
        result: resultRaw === 'W' || resultRaw === 'L' ? resultRaw : null,
        teamScore: sanitizeExtractedInt(parsed.teamScore, 0, 250),
        opponentScore: sanitizeExtractedInt(parsed.opponentScore, 0, 250),
        minutes: sanitizeExtractedInt(parsed.minutes, 0, 70),
        points: sanitizeExtractedInt(parsed.points, 0, 150),
        offRebounds: sanitizeExtractedInt(parsed.offRebounds, 0, 30),
        defRebounds: sanitizeExtractedInt(parsed.defRebounds, 0, 40),
        totalRebounds: sanitizeExtractedInt(parsed.totalRebounds, 0, 60),
        assists: sanitizeExtractedInt(parsed.assists, 0, 50),
        steals: sanitizeExtractedInt(parsed.steals, 0, 25),
        blocks: sanitizeExtractedInt(parsed.blocks, 0, 25),
        turnovers: sanitizeExtractedInt(parsed.turnovers, 0, 25),
        fouls: sanitizeExtractedInt(parsed.fouls, 0, 6),
        fgm: sanitizeExtractedInt(parsed.fgm, 0, 80),
        fga: sanitizeExtractedInt(parsed.fga, 0, 100),
        tpm: sanitizeExtractedInt(parsed.tpm, 0, 40),
        tpa: sanitizeExtractedInt(parsed.tpa, 0, 60),
        ftm: sanitizeExtractedInt(parsed.ftm, 0, 50),
        fta: sanitizeExtractedInt(parsed.fta, 0, 60),
        notes: sanitizeExtractedString(parsed.notes, 200),
      };

      res.json({ extracted });
    } catch (err) {
      console.error('Gemini box score extraction error:', err);
      res.status(502).json({
        error:
          err instanceof Error
            ? `Failed to analyze screenshot: ${err.message}`
            : 'Failed to analyze screenshot.',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));

    app.use((_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Career Mode server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Career Mode server:', err);
  process.exit(1);
});
