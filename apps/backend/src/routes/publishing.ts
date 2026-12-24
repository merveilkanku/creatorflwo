import { Router, Request, Response } from 'express';
import { PublishingEngine } from '../services/publishingEngine';
import { supabase } from '../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// ─── Helpers ────────────────────────────────────────────────────────────────

function dbRowToJob(row: Record<string, any>) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    projectId: row.project_id,
    socialAccountId: row.social_account_id,
    platform: row.platform,
    status: row.status,
    scheduledAt: row.scheduled_at,
    publishedAt: row.published_at,
    errorMessage: row.error_message,
    metadata: row.metadata || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function dbRowToAccount(row: Record<string, any>) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    platform: row.platform,
    accountExternalId: row.account_external_id,
    accountName: row.account_name,
    accountHandle: row.account_handle,
    avatarUrl: row.avatar_url,
    status: row.status,
    permissions: row.permissions || [],
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

// ─── Routes ─────────────────────────────────────────────────────────────────

// Lister les jobs de publication du workspace
router.get('/', async (req: Request, res: Response) => {
  const workspaceId = req.user?.workspaceId || '11111111-1111-1111-1111-111111111111';

  const { data, error } = await supabase
    .from('publishing_jobs')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (error) {
    return res.status(500).json({ error: `Erreur Supabase : ${error.message}` });
  }

  res.json({ data: (data || []).map(dbRowToJob) });
});

// Vérification preflight avant publication
router.post('/preflight', async (req: Request, res: Response) => {
  const { socialAccountId, postText } = req.body;

  const { data: account, error } = await supabase
    .from('social_accounts')
    .select('*')
    .eq('id', socialAccountId)
    .maybeSingle();

  if (error || !account) {
    return res.status(404).json({ error: 'Compte social introuvable' });
  }

  const dummyJob = {
    id: 'temp-job',
    projectId: 'temp',
    variantId: 'temp',
    socialAccountId,
    status: 'queued' as const,
    idempotencyKey: 'temp',
    retryCount: 0
  };

  const check = PublishingEngine.validatePreflight(dbRowToAccount(account), dummyJob, (postText || '').length);
  res.json({ data: check });
});

// Publier immédiatement ou programmer
router.post('/publish', async (req: Request, res: Response) => {
  const { projectId, socialAccountId, postText, scheduledAt } = req.body;

  if (!socialAccountId) {
    return res.status(400).json({ error: 'socialAccountId est requis' });
  }

  // Récupérer le compte social depuis Supabase
  const { data: account, error: accErr } = await supabase
    .from('social_accounts')
    .select('*')
    .eq('id', socialAccountId)
    .maybeSingle();

  if (accErr || !account) {
    return res.status(404).json({ error: 'Compte social introuvable' });
  }

  const workspaceId = req.user?.workspaceId || account.workspace_id;

  // Créer le job en BDD
  const { data: job, error: jobErr } = await supabase
    .from('publishing_jobs')
    .insert({
      id: uuidv4(),
      workspace_id: workspaceId,
      project_id: projectId || null,
      social_account_id: socialAccountId,
      platform: account.platform,
      status: scheduledAt ? 'queued' : 'processing',
      scheduled_at: scheduledAt || null,
      metadata: { postText: postText || '' }
    })
    .select()
    .single();

  if (jobErr || !job) {
    return res.status(500).json({ error: `Erreur création job : ${jobErr?.message}` });
  }

  // Publication programmée
  if (scheduledAt) {
    return res.status(201).json({
      success: true,
      scheduled: true,
      data: dbRowToJob(job),
      message: `Publication programmée pour le ${new Date(scheduledAt).toLocaleString('fr-FR')}`
    });
  }

  // Publication immédiate
  const dummyJob = {
    id: job.id,
    projectId: projectId || '',
    variantId: '',
    socialAccountId,
    status: 'publishing' as const,
    idempotencyKey: `pub-${job.id}`,
    retryCount: 0
  };

  const result = await PublishingEngine.publishVariant(dbRowToAccount(account), dummyJob, postText || '');

  if (result.success) {
    await supabase
      .from('publishing_jobs')
      .update({
        status: 'published',
        published_at: new Date().toISOString(),
        metadata: {
          postText: postText || '',
          externalId: result.externalId,
          postUrl: result.postUrl
        },
        updated_at: new Date().toISOString()
      })
      .eq('id', job.id);

    return res.json({
      success: true,
      data: { ...dbRowToJob(job), status: 'published' },
      message: `Contenu publié avec succès sur ${account.platform}`
    });
  } else {
    await supabase
      .from('publishing_jobs')
      .update({
        status: 'failed',
        error_message: result.error,
        updated_at: new Date().toISOString()
      })
      .eq('id', job.id);

    return res.status(400).json({
      success: false,
      error: result.error,
      data: { ...dbRowToJob(job), status: 'failed' }
    });
  }
});

export default router;
