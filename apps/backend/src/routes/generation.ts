import { Router, Request, Response } from 'express';
import { AIOrchestrator } from '../services/aiOrchestrator';
import { CreditService } from '../services/creditService';
import { supabase } from '../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// ─── Génération directe de script ───────────────────────────────────────────

router.post('/script', async (req: Request, res: Response) => {
  const { title, brief, audience, objective, duration, brandTone, forbiddenWords } = req.body;

  try {
    const plan = await AIOrchestrator.generateScriptDirect({
      title: title || 'Nouveau sujet vidéo',
      brief: brief || title,
      audience,
      objective,
      duration: parseInt(duration, 10) || 60,
      brandTone,
      forbiddenWords: Array.isArray(forbiddenWords) ? forbiddenWords : undefined
    });

    res.json({ success: true, data: plan });
  } catch (err: any) {
    console.error('[Generation script error]:', err);
    res.status(502).json({ error: `Erreur de génération : ${err.message}` });
  }
});

// ─── Génération de scénario de court-métrage ────────────────────────────────

router.post('/short-film', async (req: Request, res: Response) => {
  const { title, pitch, genre, durationMinutes, visualStyle, aspectRatio } = req.body || {};

  if (!title && !pitch) {
    return res.status(400).json({ error: 'Un titre ou un pitch est requis pour le court-métrage.' });
  }

  try {
    const film = await AIOrchestrator.generateShortFilm({
      title: String(title || 'Court-métrage').trim(),
      pitch: String(pitch || title).trim(),
      genre: genre ? String(genre) : undefined,
      durationMinutes: Number(durationMinutes) || 2,
      visualStyle: visualStyle ? String(visualStyle) : undefined,
      aspectRatio: aspectRatio ? String(aspectRatio) : undefined,
    });

    res.json({ success: true, data: film });
  } catch (err: any) {
    console.error('[Short film generation error]:', err);
    res.status(502).json({ error: `Erreur génération court-métrage : ${err.message}` });
  }
});

// ─── Génération de Hooks & Titres Viraux ────────────────────────────────────

router.post('/hooks', async (req: Request, res: Response) => {
  const { topic, platform, tone } = req.body || {};
  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    return res.status(400).json({ error: 'Le sujet est requis pour générer des accroches.' });
  }

  try {
    const hooks = await AIOrchestrator.generateViralHooks({
      topic: topic.trim(),
      platform: platform ? String(platform) : undefined,
      tone: tone ? String(tone) : undefined,
    });
    res.json({ success: true, data: hooks });
  } catch (err: any) {
    console.error('[Viral hooks error]:', err);
    res.status(502).json({ error: `Erreur génération hooks : ${err.message}` });
  }
});

// ─── Orchestration complète d'un projet ─────────────────────────────────────

router.post('/orchestrate', async (req: Request, res: Response) => {
  const { projectId, brandTone } = req.body;
  const workspaceId = req.user?.workspaceId || '11111111-1111-1111-1111-111111111111';

  if (!projectId) {
    return res.status(400).json({ error: 'projectId est requis' });
  }

  // Récupérer le projet depuis Supabase
  const { data: project, error: projErr } = await supabase
    .from('content_projects')
    .select('*')
    .eq('id', projectId)
    .maybeSingle();

  if (projErr || !project) {
    return res.status(404).json({ error: 'Projet introuvable pour la génération' });
  }

  const estimatedCredits = 15;
  const idempotencyKey = `orch-${projectId}-${Date.now()}`;

  // Vérification des crédits
  const reserved = CreditService.reserveCredits(workspaceId, estimatedCredits, projectId, idempotencyKey);
  if (!reserved) {
    return res.status(402).json({
      error: 'Solde de crédits insuffisant. Veuillez recharger votre solde ou passer à un abonnement supérieur.'
    });
  }

  // Marquer le projet en traitement
  await supabase
    .from('content_projects')
    .update({ status: 'processing', updated_at: new Date().toISOString() })
    .eq('id', projectId);

  try {
    // Adapter le format pour l'orchestrateur (ContentProject-like)
    const projectData = {
      id: project.id,
      workspaceId: project.workspace_id,
      title: project.title,
      brief: project.description || project.title,
      targetAudience: 'Audience générale',
      objective: 'engagement' as 'awareness' | 'conversion' | 'engagement' | 'education',
      language: 'fr',
      targetDurationSeconds: 60,
      targetFormats: ['9:16'] as ('9:16' | '16:9' | '1:1')[],
      status: 'processing' as const,
      createdById: '',
      createdAt: project.created_at,
      updatedAt: project.updated_at
    };

    const plan = await AIOrchestrator.orchestrateContent(projectData, brandTone);

    // Consommer les crédits et mettre à jour le statut
    CreditService.settleCredits(workspaceId, estimatedCredits, projectId);

    await supabase
      .from('content_projects')
      .update({
        status: 'ready',
        script: JSON.stringify(plan),
        updated_at: new Date().toISOString()
      })
      .eq('id', projectId);

    res.json({
      success: true,
      data: plan,
      creditsDeducted: estimatedCredits,
      wallet: CreditService.getWallet(workspaceId)
    });
  } catch (err: any) {
    CreditService.refundCredits(workspaceId, estimatedCredits, projectId, err.message || 'Generation error');

    await supabase
      .from('content_projects')
      .update({ status: 'failed', updated_at: new Date().toISOString() })
      .eq('id', projectId);

    res.status(500).json({ error: `Erreur lors de la génération IA : ${err.message}` });
  }
});

export default router;
