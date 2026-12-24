import { Router, Request, Response } from 'express';
import { config } from '../config';
import net from 'net';

const router = Router();

async function callGeminiJson(prompt: string, maxTokens = 3072) {
  if (!config.ai.geminiApiKey) {
    throw new Error('Moteur IA non configuré côté serveur.');
  }

  const models = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
  let lastError = new Error('Moteur indisponible.');

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': config.ai.geminiApiKey,
          },
          signal: AbortSignal.timeout(28000),
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.75,
              maxOutputTokens: maxTokens,
              responseMimeType: 'application/json',
            },
          }),
        }
      );

      if (!res.ok) {
        if (res.status === 503 || res.status === 404) {
          lastError = new Error(`Modèle indisponible (${res.status})`);
          continue;
        }
        throw new Error(`Erreur génération (${res.status})`);
      }

      const data: any = await res.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!content) throw new Error('Réponse vide.');
      const clean = content.replace(/```json/gi, '').replace(/```/g, '').trim();
      return JSON.parse(clean);
    } catch (err: any) {
      if (err.message?.includes('indisponible') || err.name === 'TimeoutError' || err.name === 'AbortError') {
        lastError = err;
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function isSafeExternalWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return false;
    }
    if (net.isIPv4(host)) {
      const parts = host.split('.').map(Number);
      if (
        parts[0] === 10 ||
        parts[0] === 127 ||
        (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) ||
        (parts[0] === 192 && parts[1] === 168) ||
        (parts[0] === 169 && parts[1] === 254)
      ) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

// 1. Recyclage multi-format (1 contenu long -> Shorts, Carrousel, Thread, Newsletter)
router.post('/repurpose', async (req: Request, res: Response) => {
  const sourceContent = String(req.body?.sourceContent || '').trim();
  const targetTone = String(req.body?.tone || 'Professionnel et percutant').trim();

  if (sourceContent.length < 20) {
    return res.status(400).json({ error: 'Veuillez fournir un texte ou transcription d’au moins 20 caractères.' });
  }

  const prompt = `Tu es un expert en recyclage de contenu multi-plateformes (Content Repurposing).
À partir du contenu source ci-dessous, génère une déclinaison complète en français (SANS AUCUN EMOJI).
Ton souhaité : ${targetTone}
Contenu source :
"""
${sourceContent.slice(0, 6000)}
"""
Réponds UNIQUEMENT en JSON valide avec les clés exactes :
{
  "shorts": [
    { "title": "Titre du Short", "viralityScore": 92, "hook": "Accroche 0-3s", "script": "Texte voix-off 15-30s" }
  ],
  "carousel": [
    { "slide": 1, "headline": "Titre court", "body": "Texte concis de la slide" }
  ],
  "thread": ["Post 1 du fil", "Post 2 du fil", "Post 3 du fil", "Post 4 conclusion"],
  "newsletter": { "subject": "Objet email", "summary": "Résumé structuré prêt à envoyer" }
}
Génère exactement 3 shorts et 5 slides de carrousel.`;

  try {
    const data = await callGeminiJson(prompt, 3500);
    return res.json({ success: true, data });
  } catch (err: any) {
    console.error('[Repurpose error]:', err);
    return res.status(502).json({ error: 'Impossible de recycler ce contenu pour le moment.' });
  }
});

// 2. Traduction & adaptation culturelle pour diffusion internationale
router.post('/translate', async (req: Request, res: Response) => {
  const text = String(req.body?.text || '').trim();
  const targetLang = String(req.body?.targetLang || 'Anglais').trim();

  if (!text) {
    return res.status(400).json({ error: 'Le texte à traduire est requis.' });
  }

  const prompt = `Traduis et adapte naturellement ce script vidéo en "${targetLang}" pour qu'il sonne natif sur les réseaux sociaux (SANS AUCUN EMOJI).
Texte source :
"""
${text.slice(0, 3500)}
"""
Réponds UNIQUEMENT en JSON valide :
{
  "language": "${targetLang}",
  "translatedText": "Script traduit et adapté",
  "localizedTitle": "Titre adapté dans la langue cible",
  "hashtags": ["#tag1", "#tag2", "#tag3"]
}`;

  try {
    const data = await callGeminiJson(prompt, 2048);
    return res.json({ success: true, data });
  } catch (err: any) {
    console.error('[Translate error]:', err);
    return res.status(502).json({ error: 'Impossible de traduire ce contenu pour le moment.' });
  }
});

// 3. Déclencheur Webhook sécurisé (compatible n8n, Make, Zapier, Discord, Slack)
router.post('/webhook-test', async (req: Request, res: Response) => {
  const webhookUrl = String(req.body?.webhookUrl || '').trim();
  const eventName = String(req.body?.eventName || 'creatorflow.automation.triggered').slice(0, 80);
  const payloadData = req.body?.payload || {};

  if (!isSafeExternalWebhookUrl(webhookUrl)) {
    return res.status(400).json({
      error: 'URL Webhook invalide ou non autorisée (les adresses locales/privées sont bloquées).',
    });
  }

  try {
    const whRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'CreatorFlow-Automation/1.0',
      },
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        event: eventName,
        timestamp: new Date().toISOString(),
        workspaceId: req.user?.workspaceId || '',
        data: payloadData,
      }),
    });

    return res.json({
      success: whRes.ok,
      statusCode: whRes.status,
      message: whRes.ok
        ? `Webhook envoyé avec succès (HTTP ${whRes.status}).`
        : `Le serveur distant a répondu HTTP ${whRes.status}.`,
    });
  } catch {
    return res.status(502).json({ error: 'Impossible de joindre l’URL Webhook cible.' });
  }
});

export default router;
