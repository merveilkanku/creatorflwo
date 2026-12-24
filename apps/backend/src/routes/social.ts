import express, { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';
import { config } from '../config';
import { supabase } from '../lib/supabase';
import { encryptToken, decryptToken } from '../utils/tokenCrypto';
import { syncYouTubeChannel, uploadVideoToYouTube } from '../services/youtubeService';

const router = Router();

const YOUTUBE_SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.readonly'
];

// CSRF state store (en mémoire, 10 min TTL — pas besoin de persister)
const oauthStateStore = new Map<string, { workspaceId: string; createdAt: number }>();

function isYouTubeConfigured(): boolean {
  return Boolean(config.oauth.youtube.clientId && config.oauth.youtube.clientSecret);
}

function pruneExpiredStates(): void {
  const tenMinAgo = Date.now() - 10 * 60 * 1000;
  for (const [k, v] of oauthStateStore.entries()) {
    if (v.createdAt < tenMinAgo) oauthStateStore.delete(k);
  }
}

// ─── Helpers Supabase ───────────────────────────────────────────────────────

async function upsertSocialAccount(data: {
  id?: string;
  workspaceId: string;
  platform: string;
  accountExternalId: string;
  accountName: string;
  accountHandle?: string;
  avatarUrl?: string;
  status: string;
  permissions: string[];
  expiresAt?: string;
}) {
  const row = {
    id: data.id || uuidv4(),
    workspace_id: data.workspaceId,
    platform: data.platform,
    account_external_id: data.accountExternalId,
    account_name: data.accountName,
    account_handle: data.accountHandle || null,
    avatar_url: data.avatarUrl || null,
    status: data.status,
    permissions: data.permissions,
    expires_at: data.expiresAt || null,
    updated_at: new Date().toISOString()
  };

  const { data: result, error } = await supabase
    .from('social_accounts')
    .upsert(row, { onConflict: 'workspace_id,platform,account_external_id' })
    .select()
    .single();

  if (error) throw new Error(`Supabase upsert social_account: ${error.message}`);
  return result;
}

async function upsertSocialTokens(accountId: string, accessTokenEncrypted: string, refreshTokenEncrypted?: string) {
  const existing = await supabase
    .from('social_tokens')
    .select('refresh_token_encrypted')
    .eq('account_id', accountId)
    .maybeSingle();

  const row: Record<string, string> = {
    account_id: accountId,
    access_token_encrypted: accessTokenEncrypted,
    updated_at: new Date().toISOString()
  };

  // Conserver l'ancien refresh token si aucun nouveau n'est fourni
  const finalRefresh = refreshTokenEncrypted || existing.data?.refresh_token_encrypted;
  if (finalRefresh) row['refresh_token_encrypted'] = finalRefresh;

  const { error } = await supabase
    .from('social_tokens')
    .upsert(row, { onConflict: 'account_id' });

  if (error) throw new Error(`Supabase upsert social_tokens: ${error.message}`);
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

// ─── Routes ────────────────────────────────────────────────────────────────

function isTikTokConfigured(): boolean {
  return Boolean(process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET);
}

// État de configuration des providers
router.get('/providers', (_req: Request, res: Response) => {
  res.json({
    data: {
      youtube: {
        configured: isYouTubeConfigured(),
        scopes: YOUTUBE_SCOPES
      },
      tiktok: {
        configured: isTikTokConfigured(),
        scopes: ['user.info.basic', 'video.upload', 'video.publish']
      },
      bluesky: {
        configured: true,
        scopes: ['atproto:session', 'atproto:repo.createRecord']
      },
      threads: {
        configured: Boolean(process.env.THREADS_CLIENT_ID && process.env.THREADS_CLIENT_SECRET),
        status: 'ready_for_keys'
      },
      pinterest: {
        configured: Boolean(process.env.PINTEREST_CLIENT_ID && process.env.PINTEREST_CLIENT_SECRET),
        status: 'ready_for_keys'
      },
      whatsapp: {
        configured: Boolean(process.env.WHATSAPP_TOKEN),
        status: 'ready_for_keys'
      },
      instagram: { configured: false, status: 'unconfigured' },
      facebook: { configured: false, status: 'unconfigured' },
      linkedin: { configured: false, status: 'unconfigured' },
      twitter: { configured: false, status: 'unconfigured' }
    }
  });
});

// Liste des comptes connectés (depuis Supabase)
router.get('/', async (req: Request, res: Response) => {
  const workspaceId = req.user?.workspaceId || '11111111-1111-1111-1111-111111111111';

  const { data, error } = await supabase
    .from('social_accounts')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false });

  if (error) {
    return res.status(500).json({ error: 'Impossible de charger les comptes connectés.' });
  }

  res.json({ data: (data || []).map(dbRowToAccount) });
});

// Génère l'URL d'autorisation OAuth 2.0 Google/YouTube
router.get('/youtube/auth-url', (req: Request, res: Response) => {
  if (!isYouTubeConfigured()) {
    return res.status(400).json({
      error: 'Connexion YouTube non configurée côté serveur.'
    });
  }

  const workspaceId = req.user?.workspaceId || '11111111-1111-1111-1111-111111111111';
  const state = crypto.randomBytes(24).toString('hex');
  pruneExpiredStates();
  oauthStateStore.set(state, { workspaceId, createdAt: Date.now() });

  const params = new URLSearchParams({
    client_id: config.oauth.youtube.clientId,
    redirect_uri: config.oauth.youtube.redirectUri,
    response_type: 'code',
    scope: YOUTUBE_SCOPES.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state
  });

  res.json({
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  });
});

// Génère l'URL d'autorisation OAuth 2.0 TikTok
router.get('/tiktok/auth-url', (req: Request, res: Response) => {
  if (!isTikTokConfigured()) {
    return res.status(400).json({
      error: 'Connexion TikTok non configurée côté serveur.'
    });
  }

  const workspaceId = req.user?.workspaceId || '11111111-1111-1111-1111-111111111111';
  const state = crypto.randomBytes(24).toString('hex');
  pruneExpiredStates();
  oauthStateStore.set(state, { workspaceId, createdAt: Date.now() });

  const redirectUri =
    process.env.TIKTOK_REDIRECT_URI ||
    `${config.frontendUrl.replace(':5173', ':4000')}/api/social/tiktok/callback`;

  const params = new URLSearchParams({
    client_key: process.env.TIKTOK_CLIENT_KEY || '',
    scope: 'user.info.basic,video.upload,video.publish',
    response_type: 'code',
    redirect_uri: redirectUri,
    state
  });

  res.json({
    url: `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`
  });
});

// Connexion réelle Bluesky via AT Protocol (handle + App Password, aucune clé API requise)
router.post('/bluesky/connect', async (req: Request, res: Response) => {
  const handle = String(req.body?.handle || '').trim().replace(/^@/, '');
  const appPassword = String(req.body?.appPassword || '').trim();

  if (!handle || !appPassword) {
    return res.status(400).json({ error: 'Identifiant Bluesky et mot de passe d’application requis.' });
  }

  try {
    const bskyRes = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: handle, password: appPassword })
    });
    const session: any = await bskyRes.json().catch(() => ({}));
    if (!bskyRes.ok || !session?.accessJwt || !session?.did) {
      return res.status(401).json({ error: session?.message || 'Identifiants Bluesky invalides.' });
    }

    const workspaceId = req.user?.workspaceId || '11111111-1111-1111-1111-111111111111';
    const saved = await upsertSocialAccount({
      workspaceId,
      platform: 'bluesky',
      accountExternalId: session.did,
      accountName: session.handle || handle,
      accountHandle: `@${session.handle || handle}`,
      status: 'connected',
      permissions: ['atproto:repo.createRecord', 'atproto:session'],
    });

    await upsertSocialTokens(
      saved.id,
      encryptToken(session.accessJwt),
      session.refreshJwt ? encryptToken(session.refreshJwt) : undefined
    );

    return res.json({ success: true, data: dbRowToAccount(saved) });
  } catch {
    return res.status(502).json({ error: 'Impossible de joindre le réseau Bluesky.' });
  }
});

// Rafraîchir un token YouTube expiré
router.post('/youtube/refresh/:id', async (req: Request, res: Response) => {
  const { data: account, error: accErr } = await supabase
    .from('social_accounts')
    .select('*')
    .eq('id', req.params.id)
    .eq('platform', 'youtube')
    .maybeSingle();

  if (accErr || !account) {
    return res.status(404).json({ error: 'Compte YouTube introuvable' });
  }

  const { data: tokenRow, error: tokErr } = await supabase
    .from('social_tokens')
    .select('refresh_token_encrypted')
    .eq('account_id', account.id)
    .maybeSingle();

  if (tokErr || !tokenRow?.refresh_token_encrypted) {
    return res.status(400).json({ error: 'Aucun refresh_token enregistré. Veuillez reconnecter le compte via OAuth.' });
  }

  if (!isYouTubeConfigured()) {
    return res.status(400).json({ error: 'Identifiants OAuth YouTube manquants côté serveur.' });
  }

  try {
    const refreshToken = decryptToken(tokenRow.refresh_token_encrypted);
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: config.oauth.youtube.clientId,
        client_secret: config.oauth.youtube.clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      }).toString()
    });

    const tokenJson: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenJson.access_token) {
      return res.status(502).json({ error: tokenJson.error_description || 'Échec du rafraîchissement du jeton Google.' });
    }

    const expiresInSec = Number(tokenJson.expires_in) || 3600;
    const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();

    await supabase
      .from('social_accounts')
      .update({ status: 'connected', expires_at: expiresAt, updated_at: new Date().toISOString() })
      .eq('id', account.id);

    await upsertSocialTokens(account.id, encryptToken(tokenJson.access_token));

    const { data: updated } = await supabase
      .from('social_accounts')
      .select('*')
      .eq('id', account.id)
      .single();

    res.json({ success: true, data: updated ? dbRowToAccount(updated) : null });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Synchroniser les données d'une chaîne YouTube connectée
router.post('/youtube/sync/:id', async (req: Request, res: Response) => {
  try {
    const result = await syncYouTubeChannel(req.params.id);
    res.json({
      success: true,
      data: dbRowToAccount(result.account),
      statistics: result.statistics,
    });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Échec de la synchronisation YouTube.' });
  }
});

// Publier directement une vidéo compilée (Shorts ou Vidéo complète) vers YouTube
router.post(
  '/youtube/upload',
  express.raw({ type: ['video/*', 'application/octet-stream'], limit: '250mb' }),
  async (req: Request, res: Response) => {
    const accountId = String(req.headers['x-youtube-account-id'] || '').trim();
    const rawTitle = String(req.headers['x-youtube-title'] || '');
    const rawDesc = String(req.headers['x-youtube-description'] || '');
    const rawTags = String(req.headers['x-youtube-tags'] || '');
    const privacyRaw = String(req.headers['x-youtube-privacy'] || 'private').toLowerCase();
    const formatRaw = String(req.headers['x-youtube-format'] || 'short').toLowerCase();

    if (!accountId) {
      return res.status(400).json({ error: 'Veuillez sélectionner une chaîne YouTube connectée.' });
    }
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'Fichier vidéo manquant ou vide.' });
    }

    const decodeSafe = (val: string) => {
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    };

    const title = decodeSafe(rawTitle) || 'Création CreatorFlow';
    const description = decodeSafe(rawDesc) || '';
    const tags = decodeSafe(rawTags)
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const privacyStatus: 'private' | 'unlisted' | 'public' =
      privacyRaw === 'public' || privacyRaw === 'unlisted' ? privacyRaw : 'private';
    const format: 'short' | 'video' = formatRaw === 'video' ? 'video' : 'short';
    const mimeType = String(req.headers['content-type'] || 'video/webm').split(';')[0].trim();

    try {
      const uploaded = await uploadVideoToYouTube({
        accountId,
        workspaceId: req.user?.workspaceId || '11111111-1111-1111-1111-111111111111',
        videoBuffer: req.body,
        mimeType,
        title,
        description,
        tags,
        privacyStatus,
        format,
      });

      return res.json({
        success: true,
        data: uploaded,
        message:
          format === 'short'
            ? 'Short publié avec succès sur votre chaîne YouTube.'
            : 'Vidéo complète publiée avec succès sur votre chaîne YouTube.',
      });
    } catch (err: any) {
      console.error('[YouTube Upload Error]:', err);
      return res.status(502).json({
        error: err?.message || 'Erreur lors de la publication sur YouTube.',
      });
    }
  }
);

// Révoquer / déconnecter un compte
router.post('/:id/revoke', async (req: Request, res: Response) => {
  const { data: account, error } = await supabase
    .from('social_accounts')
    .select('*')
    .eq('id', req.params.id)
    .maybeSingle();

  if (error || !account) {
    return res.status(404).json({ error: 'Compte introuvable' });
  }

  // Révoquer le token Google côté API
  if (account.platform === 'youtube') {
    const { data: tokenRow } = await supabase
      .from('social_tokens')
      .select('access_token_encrypted')
      .eq('account_id', account.id)
      .maybeSingle();

    if (tokenRow?.access_token_encrypted) {
      try {
        const accessToken = decryptToken(tokenRow.access_token_encrypted);
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(accessToken)}`, { method: 'POST' });
      } catch {
        // Continuer même si la révocation Google échoue
      }
    }
  }

  // Supprimer les tokens (cascade depuis social_tokens)
  await supabase.from('social_tokens').delete().eq('account_id', account.id);

  // Marquer le compte comme révoqué
  await supabase
    .from('social_accounts')
    .update({ status: 'revoked', updated_at: new Date().toISOString() })
    .eq('id', account.id);

  res.json({ success: true, message: `Compte ${account.account_name} révoqué et déconnecté.` });
});

// Supprimer définitivement un compte
router.delete('/:id', async (req: Request, res: Response) => {
  const { data: account, error } = await supabase
    .from('social_accounts')
    .select('id, account_name')
    .eq('id', req.params.id)
    .maybeSingle();

  if (error || !account) {
    return res.status(404).json({ error: 'Compte introuvable' });
  }

  await supabase.from('social_tokens').delete().eq('account_id', account.id);
  await supabase.from('social_accounts').delete().eq('id', account.id);

  res.json({ success: true });
});

export default router;

// ─── Callback OAuth YouTube (route publique dans index.ts) ─────────────────

export async function handleYouTubeCallback(req: Request, res: Response) {
  const frontendBase = config.frontendUrl.replace(/\/$/, '');
  const { code, state, error } = req.query as Record<string, string | undefined>;

  if (error) {
    return res.redirect(`${frontendBase}/?youtube_oauth=error&message=${encodeURIComponent(`Autorisation refusée par Google : ${error}`)}`);
  }

  if (!code || !state) {
    return res.redirect(`${frontendBase}/?youtube_oauth=error&message=${encodeURIComponent('Paramètres OAuth manquants (code ou state).')}`);
  }

  const stateEntry = oauthStateStore.get(state);
  if (!stateEntry || Date.now() - stateEntry.createdAt > 10 * 60 * 1000) {
    oauthStateStore.delete(state);
    return res.redirect(`${frontendBase}/?youtube_oauth=error&message=${encodeURIComponent('Session OAuth expirée ou invalide. Veuillez réessayer.')}`);
  }
  oauthStateStore.delete(state);

  if (!isYouTubeConfigured()) {
    return res.redirect(`${frontendBase}/?youtube_oauth=error&message=${encodeURIComponent('Identifiants YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET manquants.')}`);
  }

  try {
    // 1. Échange du code d'autorisation contre les tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: config.oauth.youtube.clientId,
        client_secret: config.oauth.youtube.clientSecret,
        redirect_uri: config.oauth.youtube.redirectUri,
        grant_type: 'authorization_code'
      }).toString()
    });

    const tokenJson: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenJson.access_token) {
      const msg = tokenJson.error_description || tokenJson.error || 'Échange de code OAuth échoué.';
      return res.redirect(`${frontendBase}/?youtube_oauth=error&message=${encodeURIComponent(msg)}`);
    }

    // 2. Récupérer les infos de la chaîne YouTube
    const channelRes = await fetch(
      'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
      { headers: { Authorization: `Bearer ${tokenJson.access_token}` } }
    );
    const channelJson: any = await channelRes.json().catch(() => ({}));
    const channel = channelJson?.items?.[0];

    if (!channel) {
      return res.redirect(`${frontendBase}/?youtube_oauth=error&message=${encodeURIComponent('Impossible de récupérer les informations de la chaîne YouTube. Vérifiez que le compte Google possède une chaîne YouTube.')}`);
    }

    const channelId = channel.id;
    const channelTitle = channel.snippet?.title || 'Chaîne YouTube';
    const customUrl = channel.snippet?.customUrl || '';
    const avatarUrl =
      channel.snippet?.thumbnails?.high?.url ||
      channel.snippet?.thumbnails?.medium?.url ||
      channel.snippet?.thumbnails?.default?.url ||
      '';
    const expiresInSec = Number(tokenJson.expires_in) || 3600;
    const expiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();

    // 3. Persister dans Supabase (upsert)
    const savedAccount = await upsertSocialAccount({
      workspaceId: stateEntry.workspaceId,
      platform: 'youtube',
      accountExternalId: channelId,
      accountName: channelTitle,
      accountHandle: customUrl,
      avatarUrl,
      status: 'connected',
      permissions: YOUTUBE_SCOPES,
      expiresAt
    });

    await upsertSocialTokens(
      savedAccount.id,
      encryptToken(tokenJson.access_token),
      tokenJson.refresh_token ? encryptToken(tokenJson.refresh_token) : undefined
    );

    return res.redirect(`${frontendBase}/?youtube_oauth=success&channel=${encodeURIComponent(channelTitle)}`);
  } catch (err: any) {
    console.error('[YouTube OAuth Callback Error]:', err);
    return res.redirect(`${frontendBase}/?youtube_oauth=error&message=${encodeURIComponent(err.message || 'Erreur interne OAuth YouTube')}`);
  }
}
