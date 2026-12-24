import { ContentProject, ContentVariant, PostFormat, SocialPlatform } from '@creatorflow/shared';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';

export interface GeneratedScene {
  order: number;
  timeRange: string;
  hookType: 'visual_hook' | 'problem_statement' | 'solution' | 'call_to_action';
  visualDescription: string;
  narrationScript: string;
  onScreenText: string;
  suggestedMusicStyle: string;
}

export interface GeneratedPlan {
  projectId: string;
  title: string;
  hook: string;
  scenes: GeneratedScene[];
  variants: ContentVariant[];
  estimatedVoiceDurationSec: number;
  totalCreditsCost: number;
  sourceProvider: 'gemini';
}

export interface DirectScriptParams {
  title: string;
  brief: string;
  audience?: string;
  objective?: string;
  duration?: number;
  brandTone?: string;
  forbiddenWords?: string[];
}

export class AIOrchestrator {
  /**
   * Generates complete storyboard and script using Gemini.
   */
  static async orchestrateContent(
    project: ContentProject,
    brandTone: string = 'Dynamique, percutant et sobre'
  ): Promise<GeneratedPlan> {
    return this.generateScriptDirect({
      title: project.title,
      brief: project.brief || project.title,
      audience: 'Créateurs et professionnels',
      objective: project.objective || 'engagement',
      duration: project.targetDurationSeconds || 60,
      brandTone
    }, project.id);
  }

  /**
   * Direct script generation from parameters via Gemini (no fake fallback).
   */
  static async generateScriptDirect(
    params: DirectScriptParams,
    projectId: string = uuidv4()
  ): Promise<GeneratedPlan> {
    if (!config.ai.geminiApiKey) {
      throw new Error('Clé API Gemini non configurée côté serveur (GEMINI_API_KEY manquant).');
    }

    const duration = params.duration || 60;
    const title = params.title || 'Contenu sans titre';
    const brief = params.brief || title;

    const scenes = await this.callGemini(
      title,
      brief,
      params.audience,
      params.objective,
      duration,
      params.brandTone,
      params.forbiddenWords
    );

    if (!scenes || scenes.length === 0) {
      throw new Error("Gemini n'a retourné aucune scène exploitable.");
    }

    const projectStub: ContentProject = {
      id: projectId,
      workspaceId: '11111111-1111-1111-1111-111111111111',
      title,
      brief,
      targetAudience: params.audience || 'Créateurs et professionnels',
      objective: (params.objective as any) || 'engagement',
      language: 'fr',
      targetDurationSeconds: duration,
      targetFormats: ['9:16'],
      status: 'ready',
      createdById: '00000000-0000-0000-0000-000000000001',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const platforms: SocialPlatform[] = ['tiktok', 'instagram', 'youtube', 'linkedin', 'twitter'];
    const variants: ContentVariant[] = platforms.map((platform) =>
      this.generatePlatformVariant(projectStub, platform)
    );

    return {
      projectId,
      title,
      hook: scenes[0]?.narrationScript || title,
      scenes,
      variants,
      estimatedVoiceDurationSec: duration,
      totalCreditsCost: 15,
      sourceProvider: 'gemini'
    };
  }

  /**
   * Calls Google Gemini API with strict JSON schema instructions.
   * Uses gemini-3.8-flash with retry on 503 (model overloaded).
   */
  private static async callGemini(
    title: string,
    brief: string,
    audience?: string,
    objective?: string,
    duration?: number,
    brandTone?: string,
    forbiddenWords?: string[]
  ): Promise<GeneratedScene[]> {
    const exclusionRule =
      forbiddenWords && forbiddenWords.length > 0
        ? `\n- Mots ou expressions strictement interdits : ${forbiddenWords.join(', ')}.`
        : '';

    const systemPrompt = `Tu es un scénariste d'élite et réalisateur pour vidéos courtes multi-plateformes (Shorts, TikTok, Reels, LinkedIn).
RÈGLES IMPÉRATIVES :
- Rédige en français direct, professionnel, percutant et mémorable.
- STRICTEMENT AUCUN EMOJI (pas d'émoticônes, pas d'icônes). Reste sobre et percutant.${exclusionRule}
- Structure le découpage en 4 scènes chronométrées couvrant la durée cible.
- Réponds UNIQUEMENT sous forme d'un tableau JSON d'objets avec les clés exactes :
  "order" (nombre 1 à 4),
  "timeRange" (ex: "00:00 - 00:04"),
  "hookType" ("visual_hook", "problem_statement", "solution", ou "call_to_action"),
  "visualDescription" (description précise du cadrage et de l'action caméra),
  "narrationScript" (texte exact dit par la voix-off),
  "onScreenText" (court texte clé affiché à l'écran),
  "suggestedMusicStyle" (genre musical recommandé).`;

    const userPrompt = `Titre : ${title}
Brief éditorial : ${brief}
Audience cible : ${audience || 'Créateurs et décideurs'}
Objectif : ${objective || 'Engagement et conversion'}
Durée totale : ${duration || 60} secondes
Ton recherché : ${brandTone || 'Rythmé, percutant, professionnel'}`;

    const combinedPrompt = `${systemPrompt}\n\n---\n\n${userPrompt}`;

    // Try models in order, fallback on 503 (overloaded), 404 (unavailable), or network/timeout errors
    const models = ['gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-3.1-flash-lite'];
    let lastError: Error = new Error('Aucun modèle Gemini disponible.');

    for (const model of models) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': config.ai.geminiApiKey
            },
            signal: AbortSignal.timeout(30000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: combinedPrompt }] }],
              generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 4096,
                responseMimeType: 'application/json'
              }
            })
          }
        );

        if (!response.ok) {
          const errorData: any = await response.json().catch(() => ({}));
          const msg = errorData.error?.message || `Gemini HTTP ${response.status}`;
          // On 503 (overloaded) or 404 (model unavailable), try next model
          if (response.status === 503 || response.status === 404) {
            lastError = new Error(`${model} indisponible (${response.status}) : ${msg}`);
            continue;
          }
          throw new Error(msg);
        }

        const data: any = await response.json();
        const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!content) {
          throw new Error('Réponse vide reçue depuis Gemini.');
        }

        const cleanJson = content.replace(/```json/gi, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleanJson);
        const scenes = Array.isArray(parsed) ? parsed : parsed.scenes;
        if (!Array.isArray(scenes)) {
          throw new Error('Format JSON inattendu renvoyé par Gemini.');
        }
        return scenes;
      } catch (err: any) {
        const isRetryable =
          err.message?.includes('indisponible') ||
          err.name === 'TimeoutError' ||
          err.name === 'AbortError' ||
          err.message?.includes('fetch failed');
        if (isRetryable) {
          lastError = err;
          continue;
        }
        throw err;
      }
    }

    throw lastError;
  }

  /**
   * Converts a French/general script narration or brief into a concise cinematic English visual prompt
   * optimized for text-to-video generation models.
   */
  static async buildVisualVideoPrompt(scriptOrPrompt: string): Promise<string> {
    const raw = (scriptOrPrompt || '').trim();
    if (!raw) return 'Cinematic creator studio, warm lighting, smooth camera movement, 4k';
    if (!config.ai.geminiApiKey) return raw;

    const instruction = `Convert the following video script/narration into ONE concise visual scene prompt in English (max 35 words) for a text-to-video AI model.
Describe only what the camera sees: subject, action, environment, lighting, camera movement. Do NOT include spoken dialogue, quotes, or on-screen text.
Input: "${raw.slice(0, 500)}"
Output only the English visual prompt:`;

    for (const model of ['gemini-3.5-flash', 'gemini-3.1-flash-lite']) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': config.ai.geminiApiKey
            },
            signal: AbortSignal.timeout(12000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: instruction }] }],
              generationConfig: { temperature: 0.5, maxOutputTokens: 120 }
            })
          }
        );
        if (!res.ok) continue;
        const data: any = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text && text.length > 8) {
          return text.replace(/^["']|["']$/g, '');
        }
      } catch {
        continue;
      }
    }
    return raw;
  }

  /**
   * Generates a complete short film screenplay (logline, synopsis, characters, and 6 cinematic scenes).
   */
  static async generateShortFilm(params: {
    title: string;
    pitch: string;
    genre?: string;
    durationMinutes?: number;
    visualStyle?: string;
    aspectRatio?: string;
  }) {
    if (!config.ai.geminiApiKey) {
      throw new Error('Service de génération non configuré.');
    }

    const title = params.title || 'Court-métrage sans titre';
    const pitch = params.pitch || title;
    const genre = params.genre || 'Drame';
    const durationMinutes = Math.max(1, Math.min(10, Number(params.durationMinutes) || 2));
    const visualStyle = params.visualStyle || 'Cinématographique réaliste, lumière naturelle contrastée';
    const aspectRatio = params.aspectRatio || '16:9';

    const prompt = `Tu es un scénariste et réalisateur de cinéma primé.
Conçois un scénario complet de court-métrage en français.
RÈGLES IMPÉRATIVES :
- STRICTEMENT AUCUN EMOJI.
- Réponds UNIQUEMENT en JSON valide avec les clés exactes :
  "title": "${title}",
  "genre": "${genre}",
  "aspectRatio": "${aspectRatio}",
  "durationMinutes": ${durationMinutes},
  "logline": "Phrase d'accroche dramatique en 1 phrase",
  "synopsis": "Résumé structuré de l'histoire en 3-4 phrases",
  "characters": [
    { "name": "Prénom", "role": "Protagoniste / Antagoniste / Secondaire", "description": "Psychologie et objectif" }
  ],
  "scenes": [
    {
      "order": 1,
      "act": "Acte I - Exposition",
      "timeRange": "00:00 - 00:20",
      "location": "INT./EXT. LIEU - JOUR/NUIT",
      "cameraShot": "Plan large / Travellings / Gros plan",
      "visualDescription": "Description cinématographique précise de la mise en scène",
      "narrationOrDialogue": "Dialogue ou narration voix-off exacte de la scène",
      "soundDesign": "Ambiance sonore et musique",
      "onScreenText": "Sous-titre ou carton court (max 6 mots)"
    }
  ]
Génère exactement 6 scènes couvrant les 3 actes (Exposition, Confrontation, Résolution) pour une durée totale de ${durationMinutes} minute(s).
Titre : ${title}
Pitch : ${pitch}
Genre : ${genre}
Style visuel : ${visualStyle}`;

    const models = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
    let lastError: Error = new Error('Moteur de génération indisponible.');

    for (const model of models) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': config.ai.geminiApiKey
            },
            signal: AbortSignal.timeout(30000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.8,
                maxOutputTokens: 4096,
                responseMimeType: 'application/json'
              }
            })
          }
        );

        if (!response.ok) {
          if (response.status === 503 || response.status === 404) {
            lastError = new Error(`Modèle indisponible (${response.status})`);
            continue;
          }
          throw new Error(`Erreur génération (${response.status})`);
        }

        const data: any = await response.json();
        const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!content) throw new Error('Réponse vide.');

        const cleanJson = content.replace(/```json/gi, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(cleanJson);
        if (!parsed || !Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
          throw new Error('Format de scénario invalide.');
        }
        return parsed;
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

  /**
   * Generates 8 high-retention viral hooks (0-3s), CTR titles, and thumbnail concepts.
   */
  static async generateViralHooks(params: {
    topic: string;
    platform?: string;
    tone?: string;
  }) {
    if (!config.ai.geminiApiKey) {
      throw new Error('Service de génération non configuré.');
    }

    const topic = params.topic.trim();
    const platform = params.platform || 'TikTok / Reels / Shorts';
    const tone = params.tone || 'Percutant et curieux';

    const prompt = `Tu es un stratège de croissance vidéo spécialisé en rétention (0-3 secondes) et CTR.
Sujet : "${topic}"
Plateforme : "${platform}"
Ton : "${tone}"
RÈGLES :
- Rédige en français direct, SANS AUCUN EMOJI.
- Réponds UNIQUEMENT en JSON valide sous forme d'un tableau de 8 objets avec exactement les clés :
  "id" (nombre 1 à 8),
  "angle" ("Curiosité" | "Contre-intuitif" | "Erreur à éviter" | "Résultat chiffré" | "Storytelling" | "Comparaison"),
  "hook" (phrase d'accroche 0-3s exacte à dire face caméra ou en voix-off),
  "title" (titre optimisé pour le clic),
  "thumbnailIdea" (concept visuel simple de miniature ou premier plan),
  "retentionScore" (entier entre 78 et 98).`;

    const models = ['gemini-3.5-flash', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
    let lastError: Error = new Error('Moteur indisponible.');

    for (const model of models) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': config.ai.geminiApiKey
            },
            signal: AbortSignal.timeout(25000),
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.85,
                maxOutputTokens: 2500,
                responseMimeType: 'application/json'
              }
            })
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
        const parsed = JSON.parse(clean);
        const list = Array.isArray(parsed) ? parsed : parsed.hooks;
        if (!Array.isArray(list) || list.length === 0) throw new Error('Format invalide.');
        return list;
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

  /**
   * Generates a real image via OpenAI DALL-E 3.
   * (Kept on OpenAI — Gemini does not expose an equivalent image generation API)
   */
  static async generateImage(prompt: string, ratio: string = '9:16'): Promise<{ url: string }> {
    if (!config.ai.openaiApiKey) {
      throw new Error('Clé API OpenAI non configurée côté serveur (OPENAI_API_KEY manquant).');
    }

    const sizeMap: Record<string, string> = {
      '9:16': '1024x1792',
      '16:9': '1792x1024',
      '1:1': '1024x1024'
    };
    const size = sizeMap[ratio] || '1024x1024';

    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.ai.openaiApiKey}`
      },
      body: JSON.stringify({
        model: 'dall-e-3',
        prompt,
        n: 1,
        size
      })
    });

    if (!response.ok) {
      const errorData: any = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `OpenAI Image HTTP ${response.status}`);
    }

    const data: any = await response.json();
    const url = data.data?.[0]?.url;
    if (!url) {
      throw new Error("Aucune URL d'image retournée par OpenAI.");
    }
    return { url };
  }

  /**
   * Generates real speech audio via OpenAI TTS (tts-1) and returns a base64 MP3 data URL.
   * Legacy — now superseded by Chatterbox TTS microservice on port 5500.
   */
  static async generateVoiceSpeech(
    text: string,
    voice: string = 'onyx',
    speed: number = 1.0
  ): Promise<{ audioDataUrl: string; format: string }> {
    if (!config.ai.openaiApiKey) {
      throw new Error('Clé API OpenAI non configurée côté serveur (OPENAI_API_KEY manquant).');
    }

    const voiceMap: Record<string, string> = {
      Antoine: 'onyx',
      Camille: 'nova',
      Marc: 'echo',
      Sarah: 'shimmer'
    };
    const openaiVoice = voiceMap[voice] || 'onyx';
    const clampedSpeed = Math.min(4.0, Math.max(0.25, speed));

    const response = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.ai.openaiApiKey}`
      },
      body: JSON.stringify({
        model: 'tts-1',
        input: text,
        voice: openaiVoice,
        speed: clampedSpeed,
        response_format: 'mp3'
      })
    });

    if (!response.ok) {
      const errorData: any = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `OpenAI TTS HTTP ${response.status}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    return {
      audioDataUrl: `data:audio/mpeg;base64,${base64}`,
      format: 'mp3'
    };
  }

  private static generatePlatformVariant(
    project: ContentProject,
    platform: SocialPlatform
  ): ContentVariant {
    switch (platform) {
      case 'tiktok':
        return {
          id: uuidv4(),
          projectId: project.id,
          platform: 'tiktok',
          format: '9:16',
          title: project.title,
          description: project.brief || project.title,
          hashtags: ['#creatorflow', '#shorts'],
          callToAction: 'Suivez le canal pour la suite.',
          assetIds: [],
          status: 'ready',
          createdAt: new Date().toISOString()
        };
      case 'instagram':
        return {
          id: uuidv4(),
          projectId: project.id,
          platform: 'instagram',
          format: '9:16',
          title: `${project.title} (Reels)`,
          description: project.brief || project.title,
          hashtags: ['#reels', '#contenu'],
          callToAction: 'Lien en profil.',
          assetIds: [],
          status: 'ready',
          createdAt: new Date().toISOString()
        };
      case 'youtube':
        return {
          id: uuidv4(),
          projectId: project.id,
          platform: 'youtube',
          format: '9:16',
          title: `${project.title} #Shorts`,
          description: project.brief || project.title,
          hashtags: ['#Shorts', '#Createurs'],
          callToAction: 'Abonnez-vous.',
          assetIds: [],
          status: 'ready',
          createdAt: new Date().toISOString()
        };
      case 'linkedin':
        return {
          id: uuidv4(),
          projectId: project.id,
          platform: 'linkedin',
          format: '1:1',
          title: project.title,
          description: project.brief || project.title,
          hashtags: ['#StrategieDeContenu', '#Media'],
          callToAction: 'Partagez avec votre équipe.',
          assetIds: [],
          status: 'ready',
          createdAt: new Date().toISOString()
        };
      case 'twitter':
      default:
        return {
          id: uuidv4(),
          projectId: project.id,
          platform: 'twitter',
          format: '1:1',
          title: project.title,
          description: project.brief || project.title,
          hashtags: ['#CreatorFlow'],
          callToAction: 'Fil complet ci-dessous.',
          assetIds: [],
          status: 'ready',
          createdAt: new Date().toISOString()
        };
    }
  }
}
