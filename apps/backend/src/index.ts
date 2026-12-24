import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import http from 'http';
import https from 'https';
import { config } from './config';
import { authMiddleware } from './middleware/auth';
import { createRateLimiter } from './middleware/rateLimit';
import { sanitizeInputMiddleware } from './middleware/sanitize';
import projectsRouter from './routes/projects';
import generationRouter from './routes/generation';
import publishingRouter from './routes/publishing';
import creditsRouter from './routes/credits';
import socialRouter, { handleYouTubeCallback } from './routes/social';
import analyticsRouter from './routes/analytics';
import adminRouter, { deviceTrackerMiddleware } from './routes/admin';
import trendsRouter from './routes/trends';
import authRouter from './routes/auth';
import automationsRouter from './routes/automations';
import legalRouter from './routes/legal';
import { AIOrchestrator } from './services/aiOrchestrator';

const app = express();
app.disable('x-powered-by');

const allowedOrigins = (process.env.CORS_ORIGINS || `${config.frontendUrl},http://localhost:5173,http://127.0.0.1:5173`)
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// Security and utility middleware
app.use(
  helmet({
    frameguard: { action: 'deny' },
    noSniff: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origine non autorisée par la politique CORS.'));
    },
    credentials: true,
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'x-admin-token',
      'x-device-id',
      'x-user-email',
      'x-youtube-account-id',
      'x-youtube-title',
      'x-youtube-description',
      'x-youtube-tags',
      'x-youtube-privacy',
      'x-youtube-format'
    ]
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(sanitizeInputMiddleware);

const generalLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 120,
  message: 'Trop de requêtes API. Veuillez patienter une minute.'
});
const aiGenerationLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 20,
  message: 'Limite de génération IA atteinte (20/min). Veuillez patienter.'
});

app.use('/api', generalLimiter, deviceTrackerMiddleware);

// Public health check route
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CreatorFlow AI Backend API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Public authentication, legal & OAuth 2.0 callback routes
app.use('/', legalRouter);
app.use('/api/auth', authRouter);
app.get('/api/social/youtube/callback', handleYouTubeCallback);

// Public single feature allowed without login: Nouvelles tendances
app.use('/api/trends', aiGenerationLimiter, trendsRouter);

// Authenticated API routes (strictly require valid Bearer JWT)
app.use('/api/projects', authMiddleware, projectsRouter);
app.use('/api/generation', authMiddleware, aiGenerationLimiter, generationRouter);
app.use('/api/publishing', authMiddleware, publishingRouter);
app.use('/api/credits', authMiddleware, creditsRouter);
app.use('/api/social', authMiddleware, socialRouter);
app.use('/api/analytics', authMiddleware, analyticsRouter);
app.use('/api/automations', authMiddleware, aiGenerationLimiter, automationsRouter);
app.use('/api/admin', adminRouter);

// ─── Voice generation — Chatterbox TTS (proxy vers microservice Python) ─────
const TTS_SERVICE_URL = process.env.TTS_SERVICE_URL || 'http://localhost:5500';

/**
 * Proxies a POST request to the local Chatterbox TTS microservice without
 * undici's 300s HeadersTimeoutError (first-run model download + CPU synthesis can take >5 min).
 */
function postToTTS(
  path: string,
  headers: Record<string, string>,
  body: Buffer
): Promise<{ status: number; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const target = new URL(`${TTS_SERVICE_URL}${path}`);
    const client = target.protocol === 'https:' ? https : http;
    const req = client.request(
      target,
      {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Length': String(body.length)
        },
        timeout: 15 * 60 * 1000
      },
      (upstreamRes) => {
        const chunks: Buffer[] = [];
        upstreamRes.on('data', (chunk: Buffer) => chunks.push(chunk));
        upstreamRes.on('end', () => {
          resolve({
            status: upstreamRes.statusCode || 500,
            body: Buffer.concat(chunks)
          });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('Délai dépassé lors de la génération média.'));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

async function ensureTTSHealthy(res: express.Response): Promise<boolean> {
  const healthCheck = await fetch(`${TTS_SERVICE_URL}/health`).catch(() => null);
  if (!healthCheck || !healthCheck.ok) {
    res.status(503).json({
      error: 'Le service de génération média est momentanément indisponible. Veuillez réessayer.'
    });
    return false;
  }
  return true;
}

function forwardTTSResponse(
  res: express.Response,
  ttsRes: { status: number; body: Buffer },
  filename: string,
  fallbackError: string,
  contentType: string = 'audio/wav'
) {
  if (ttsRes.status < 200 || ttsRes.status >= 300) {
    let detail = fallbackError;
    try {
      const errJson = JSON.parse(ttsRes.body.toString('utf-8'));
      if (errJson?.detail) detail = errJson.detail;
    } catch {
      // ignore non-JSON error body
    }
    return res.status(ttsRes.status).json({ error: detail });
  }

  res.set({
    'Content-Type': contentType,
    'Content-Length': String(ttsRes.body.length),
    'Content-Disposition': `attachment; filename="${filename}"`
  });
  return res.send(ttsRes.body);
}

app.post('/api/voice/generate', authMiddleware, aiGenerationLimiter, async (req, res) => {
  const { text, exaggeration, cfg_weight, temperature } = req.body || {};

  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Le texte à synthétiser est requis.' });
  }
  if (text.length > 5000) {
    return res.status(400).json({ error: 'Le texte dépasse la limite autorisée (5000 caractères).' });
  }

  try {
    if (!(await ensureTTSHealthy(res))) return;

    const payload = Buffer.from(
      JSON.stringify({
        text: text.trim(),
        exaggeration: Number(exaggeration) || 0.5,
        cfg_weight: Number(cfg_weight) || 0.5,
        temperature: Number(temperature) || 0.8
      }),
      'utf-8'
    );

    const ttsRes = await postToTTS('/tts', { 'Content-Type': 'application/json' }, payload);
    return forwardTTSResponse(res, ttsRes, 'speech.wav', 'Erreur lors de la synthèse vocale.');
  } catch (err: any) {
    console.error('[Voice generation error]:', err);
    res.status(502).json({ error: 'Erreur lors de la synthèse vocale. Veuillez réessayer.' });
  }
});

app.post('/api/video/generate', authMiddleware, aiGenerationLimiter, async (req, res) => {
  const { prompt, script, negative_prompt, width, height, duration } = req.body || {};
  const sourceText = (typeof prompt === 'string' && prompt.trim()) ? prompt.trim() : (typeof script === 'string' ? script.trim() : '');

  if (!sourceText) {
    return res.status(400).json({ error: 'Le prompt ou le script audio est requis.' });
  }
  if (sourceText.length > 1500) {
    return res.status(400).json({ error: 'Le texte dépasse 1500 caractères.' });
  }

  try {
    if (!(await ensureTTSHealthy(res))) return;

    const visualPrompt = await AIOrchestrator.buildVisualVideoPrompt(sourceText);

    const payload = Buffer.from(
      JSON.stringify({
        prompt: visualPrompt,
        negative_prompt: negative_prompt || 'worst quality, inconsistent motion, blurry, jittery, distorted',
        width: Number(width) || 512,
        height: Number(height) || 704,
        duration: Number(duration) || 3
      }),
      'utf-8'
    );

    const videoRes = await postToTTS('/video/generate', { 'Content-Type': 'application/json' }, payload);
    return forwardTTSResponse(
      res,
      videoRes,
      'scene-video.mp4',
      'Erreur lors de la génération vidéo.',
      'video/mp4'
    );
  } catch (err: any) {
    console.error('[Video generation error]:', err);
    res.status(502).json({ error: 'Erreur lors de la génération vidéo. Veuillez réessayer.' });
  }
});

app.post('/api/image/generate', authMiddleware, aiGenerationLimiter, async (req, res) => {
  const { prompt, ratio } = req.body || {};
  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'Le prompt visuel est requis.' });
  }
  if (prompt.length > 1000) {
    return res.status(400).json({ error: 'Le prompt visuel dépasse 1000 caractères.' });
  }
  try {
    const result = await AIOrchestrator.generateImage(prompt.trim(), ratio);
    res.json({ success: true, data: result });
  } catch (err: any) {
    console.error('[Image generation error]:', err);
    res.status(502).json({ error: 'Erreur lors de la génération visuelle. Veuillez réessayer.' });
  }
});

// ─── Voice clone — proxy multipart sécurisé (max 15 Mo) ─────────────────────
const MAX_AUDIO_UPLOAD_BYTES = 15 * 1024 * 1024;
app.post('/api/voice/clone', authMiddleware, aiGenerationLimiter, async (req, res) => {
  try {
    if (!(await ensureTTSHealthy(res))) return;

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let aborted = false;

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_AUDIO_UPLOAD_BYTES) {
        aborted = true;
        res.status(413).json({ error: 'Fichier audio trop volumineux (max 15 Mo).' });
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', async () => {
      if (aborted) return;
      try {
        const body = Buffer.concat(chunks);
        const ttsRes = await postToTTS(
          '/tts/clone',
          { 'Content-Type': req.headers['content-type'] || 'multipart/form-data' },
          body
        );
        return forwardTTSResponse(res, ttsRes, 'speech_cloned.wav', 'Erreur lors du clonage vocal.');
      } catch (err: any) {
        console.error('[Voice clone error]:', err);
        res.status(502).json({ error: 'Erreur lors du clonage vocal. Veuillez réessayer.' });
      }
    });
  } catch (err: any) {
    res.status(502).json({ error: 'Erreur lors du clonage vocal. Veuillez réessayer.' });
  }
});

// Global error handler (sanitized)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[API Error]:', err);
  const status = err.status || 500;
  res.status(status).json({
    error: status >= 500 ? 'Erreur interne du serveur.' : err.message || 'Requête invalide.'
  });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(config.port, () => {
    console.log(`[CreatorFlow AI API] Running on http://localhost:${config.port}`);
  });
}

export default app;
