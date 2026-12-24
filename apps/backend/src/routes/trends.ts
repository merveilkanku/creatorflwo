import { Router, Request, Response } from 'express';
import { config } from '../config';

const router = Router();

export interface TrendItem {
  id: string;
  title: string;
  platform: 'TikTok' | 'YouTube Shorts' | 'Instagram Reels' | 'LinkedIn';
  format: '9:16' | '16:9' | '1:1';
  category: string;
  viralityScore: number;
  whyTrending: string;
  suggestedHook: string;
  briefForScript: string;
  hashtags: string[];
}

interface CacheEntry {
  items: TrendItem[];
  updatedAt: string;
  expiresAt: number;
}

const trendsCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 30 * 60 * 1000;

async function fetchTrendsFromAI(category: string, platform: string): Promise<TrendItem[]> {
  if (!config.ai.geminiApiKey) {
    throw new Error('Service de tendances indisponible.');
  }

  const prompt = `Tu es un analyste des tendances vidéo et réseaux sociaux en francophonie.
Génère exactement 6 tendances actuelles et concrètes pour la catégorie "${category}" et la plateforme "${platform}".
RÈGLES :
- Rédige en français professionnel, percutant, SANS AUCUN EMOJI.
- Réponds UNIQUEMENT en JSON valide sous forme d'un tableau de 6 objets avec exactement les clés :
  "id" (string court unique),
  "title" (titre accrocheur de la tendance),
  "platform" ("TikTok", "YouTube Shorts", "Instagram Reels", ou "LinkedIn"),
  "format" ("9:16", "16:9", ou "1:1"),
  "category" ("${category}"),
  "viralityScore" (nombre entier entre 75 et 99),
  "whyTrending" (explication concise en 1-2 phrases),
  "suggestedHook" (phrase d'accroche 0-3s prête à dire en voix-off),
  "briefForScript" (brief éditorial détaillé de 2 phrases pour générer un script complet),
  "hashtags" (tableau de 3 à 4 hashtags pertinents).`;

  const models = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
  let lastError: Error = new Error('Aucun moteur disponible.');

  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': config.ai.geminiApiKey,
          },
          signal: AbortSignal.timeout(25000),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.75,
              maxOutputTokens: 3072,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!response.ok) {
        if (response.status === 503 || response.status === 404) {
          lastError = new Error(`Modèle indisponible (${response.status})`);
          continue;
        }
        throw new Error(`Erreur génération tendances (${response.status})`);
      }

      const data: any = await response.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!content) throw new Error('Réponse vide.');

      const clean = content.replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(clean);
      const list = Array.isArray(parsed) ? parsed : parsed.trends;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error('Format de tendances invalide.');
      }
      return list;
    } catch (err: any) {
      if (
        err.message?.includes('indisponible') ||
        err.name === 'TimeoutError' ||
        err.name === 'AbortError'
      ) {
        lastError = err;
        continue;
      }
      throw err;
    }
  }

  throw lastError;
}

router.get('/', async (req: Request, res: Response) => {
  const category = String(req.query.category || 'IA & Tech').slice(0, 50);
  const platform = String(req.query.platform || 'Toutes').slice(0, 30);
  const forceRefresh = req.query.refresh === '1';
  const cacheKey = `${category}::${platform}`;

  const cached = trendsCache.get(cacheKey);
  if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
    return res.json({
      success: true,
      data: cached.items,
      updatedAt: cached.updatedAt,
      cached: true,
    });
  }

  try {
    const items = await fetchTrendsFromAI(category, platform);
    const updatedAt = new Date().toISOString();
    trendsCache.set(cacheKey, {
      items,
      updatedAt,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return res.json({
      success: true,
      data: items,
      updatedAt,
      cached: false,
    });
  } catch (err: any) {
    console.error('[Trends error]:', err);
    return res.status(502).json({
      error: 'Impossible de charger les tendances pour le moment. Veuillez réessayer.',
    });
  }
});

export default router;
