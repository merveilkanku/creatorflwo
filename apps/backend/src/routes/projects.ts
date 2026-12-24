import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '../lib/supabase';

const router = Router();

// ─── Helpers ────────────────────────────────────────────────────────────────

function dbRowToProject(row: Record<string, any>) {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    description: row.description,
    platform: row.platform,
    format: row.format,
    script: row.script,
    status: row.status,
    tags: row.tags || [],
    metadata: row.metadata || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

// ─── Routes ─────────────────────────────────────────────────────────────────

// Lister les projets du workspace
router.get('/', async (req: Request, res: Response) => {
  const workspaceId = req.user?.workspaceId || '11111111-1111-1111-1111-111111111111';

  const { data, error } = await supabase
    .from('content_projects')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (error) {
    return res.status(500).json({ error: `Erreur Supabase : ${error.message}` });
  }

  res.json({ data: (data || []).map(dbRowToProject) });
});

// Récupérer un projet
router.get('/:id', async (req: Request, res: Response) => {
  const { data, error } = await supabase
    .from('content_projects')
    .select('*')
    .eq('id', req.params.id)
    .maybeSingle();

  if (error || !data) {
    return res.status(404).json({ error: 'Projet introuvable' });
  }

  res.json({ data: dbRowToProject(data) });
});

// Créer un nouveau projet
router.post('/', async (req: Request, res: Response) => {
  const { title, description, platform, format, script, tags } = req.body;

  if (!title) {
    return res.status(400).json({ error: 'Le titre est obligatoire' });
  }

  const workspaceId = req.user?.workspaceId || '11111111-1111-1111-1111-111111111111';

  const { data, error } = await supabase
    .from('content_projects')
    .insert({
      id: uuidv4(),
      workspace_id: workspaceId,
      title,
      description: description || null,
      platform: platform || null,
      format: format || null,
      script: script || null,
      status: 'draft',
      tags: tags || []
    })
    .select()
    .single();

  if (error) {
    return res.status(500).json({ error: `Erreur Supabase : ${error.message}` });
  }

  res.status(201).json({ data: dbRowToProject(data) });
});

// Mettre à jour le statut d'un projet
router.patch('/:id/status', async (req: Request, res: Response) => {
  const { status } = req.body;
  if (!status) return res.status(400).json({ error: 'Statut requis' });

  const { data, error } = await supabase
    .from('content_projects')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', req.params.id)
    .select()
    .single();

  if (error || !data) {
    return res.status(404).json({ error: 'Projet introuvable ou mise à jour échouée' });
  }

  res.json({ data: dbRowToProject(data) });
});

// Mettre à jour un projet (titre, script, etc.)
router.patch('/:id', async (req: Request, res: Response) => {
  const allowed = ['title', 'description', 'platform', 'format', 'script', 'status', 'tags'];
  const updates: Record<string, any> = { updated_at: new Date().toISOString() };

  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      // Convertir camelCase vers snake_case pour Supabase
      const dbKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
      updates[dbKey] = req.body[key];
    }
  }

  const { data, error } = await supabase
    .from('content_projects')
    .update(updates)
    .eq('id', req.params.id)
    .select()
    .single();

  if (error || !data) {
    return res.status(404).json({ error: 'Projet introuvable' });
  }

  res.json({ data: dbRowToProject(data) });
});

// Supprimer un projet
router.delete('/:id', async (req: Request, res: Response) => {
  const { error } = await supabase
    .from('content_projects')
    .delete()
    .eq('id', req.params.id);

  if (error) {
    return res.status(500).json({ error: `Erreur suppression : ${error.message}` });
  }

  res.json({ success: true });
});

export default router;
