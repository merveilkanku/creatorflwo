import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { supabase } from '../lib/supabase';
import { encryptToken, decryptToken } from '../utils/tokenCrypto';

export interface YouTubeUploadParams {
  accountId: string;
  workspaceId: string;
  videoBuffer: Buffer;
  mimeType: string;
  title: string;
  description: string;
  tags: string[];
  privacyStatus: 'private' | 'unlisted' | 'public';
  format: 'short' | 'video';
}

export interface YouTubeUploadResult {
  videoId: string;
  url: string;
  title: string;
  privacyStatus: string;
  format: 'short' | 'video';
}

/**
 * Returns a valid YouTube OAuth 2.0 access token for the given social_account,
 * automatically refreshing it via refresh_token if expired or close to expiry.
 */
export async function getValidYouTubeAccessToken(accountId: string): Promise<{
  accessToken: string;
  account: Record<string, any>;
}> {
  const { data: account, error: accErr } = await supabase
    .from('social_accounts')
    .select('*')
    .eq('id', accountId)
    .eq('platform', 'youtube')
    .maybeSingle();

  if (accErr || !account) {
    throw new Error('Compte YouTube introuvable.');
  }
  if (account.status === 'revoked') {
    throw new Error('Ce compte YouTube a été déconnecté. Veuillez le reconnecter.');
  }

  const { data: tokenRow, error: tokErr } = await supabase
    .from('social_tokens')
    .select('access_token_encrypted, refresh_token_encrypted')
    .eq('account_id', account.id)
    .maybeSingle();

  if (tokErr || !tokenRow?.access_token_encrypted) {
    throw new Error('Jeton d’accès YouTube introuvable. Veuillez reconnecter votre chaîne.');
  }

  const expiresAtMs = account.expires_at ? new Date(account.expires_at).getTime() : 0;
  const needsRefresh = !expiresAtMs || expiresAtMs - Date.now() < 90_000;

  if (!needsRefresh) {
    return {
      accessToken: decryptToken(tokenRow.access_token_encrypted),
      account,
    };
  }

  if (!tokenRow.refresh_token_encrypted) {
    // Fallback to current token if no refresh token exists
    return {
      accessToken: decryptToken(tokenRow.access_token_encrypted),
      account,
    };
  }

  if (!config.oauth.youtube.clientId || !config.oauth.youtube.clientSecret) {
    throw new Error('Identifiants OAuth YouTube manquants côté serveur.');
  }

  const refreshToken = decryptToken(tokenRow.refresh_token_encrypted);
  const refreshRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.oauth.youtube.clientId,
      client_secret: config.oauth.youtube.clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }).toString(),
  });

  const refreshJson: any = await refreshRes.json().catch(() => ({}));
  if (!refreshRes.ok || !refreshJson.access_token) {
    await supabase
      .from('social_accounts')
      .update({ status: 'expired', updated_at: new Date().toISOString() })
      .eq('id', account.id);
    throw new Error(
      refreshJson.error_description || 'Session YouTube expirée. Veuillez reconnecter votre compte.'
    );
  }

  const expiresInSec = Number(refreshJson.expires_in) || 3600;
  const nextExpiresAt = new Date(Date.now() + expiresInSec * 1000).toISOString();

  await supabase
    .from('social_accounts')
    .update({ status: 'connected', expires_at: nextExpiresAt, updated_at: new Date().toISOString() })
    .eq('id', account.id);

  await supabase
    .from('social_tokens')
    .update({
      access_token_encrypted: encryptToken(refreshJson.access_token),
      updated_at: new Date().toISOString(),
    })
    .eq('account_id', account.id);

  return {
    accessToken: refreshJson.access_token,
    account: { ...account, status: 'connected', expires_at: nextExpiresAt },
  };
}

/**
 * Synchronizes live YouTube channel metadata and statistics with Supabase.
 */
export async function syncYouTubeChannel(accountId: string) {
  const { accessToken, account } = await getValidYouTubeAccessToken(accountId);

  const channelRes = await fetch(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  const channelJson: any = await channelRes.json().catch(() => ({}));
  const channel = channelJson?.items?.[0];

  if (!channelRes.ok || !channel) {
    throw new Error(
      channelJson?.error?.message || 'Impossible de synchroniser les informations de la chaîne YouTube.'
    );
  }

  const avatarThumb =
    channel.snippet?.thumbnails?.high?.url ||
    channel.snippet?.thumbnails?.medium?.url ||
    channel.snippet?.thumbnails?.default?.url ||
    account.avatar_url;

  const updates = {
    account_name: channel.snippet?.title || account.account_name,
    account_handle: channel.snippet?.customUrl || account.account_handle,
    avatar_url: avatarThumb,
    status: 'connected',
    updated_at: new Date().toISOString(),
  };

  const { data: updated } = await supabase
    .from('social_accounts')
    .update(updates)
    .eq('id', account.id)
    .select()
    .single();

  return {
    account: updated || { ...account, ...updates },
    statistics: {
      subscriberCount: Number(channel.statistics?.subscriberCount || 0),
      videoCount: Number(channel.statistics?.videoCount || 0),
      viewCount: Number(channel.statistics?.viewCount || 0),
    },
  };
}

/**
 * Uploads a video buffer directly to YouTube via Data API v3 Resumable Upload.
 * Supports both YouTube Shorts and full-length YouTube videos.
 */
export async function uploadVideoToYouTube(params: YouTubeUploadParams): Promise<YouTubeUploadResult> {
  const { accessToken, account } = await getValidYouTubeAccessToken(params.accountId);

  const isShort = params.format === 'short';
  let finalTitle = (params.title || 'Création CreatorFlow').trim().slice(0, 100);
  let finalDesc = (params.description || '').trim().slice(0, 5000);

  if (isShort) {
    if (!/#shorts\b/i.test(finalTitle) && !/#shorts\b/i.test(finalDesc)) {
      if (finalTitle.length + 8 <= 100) {
        finalTitle = `${finalTitle} #Shorts`;
      } else {
        finalDesc = `${finalDesc}\n\n#Shorts`.trim();
      }
    }
  }

  const cleanTags = Array.from(
    new Set(
      [
        ...(params.tags || []).map((t) => t.replace(/^#/, '').trim()).filter(Boolean),
        ...(isShort ? ['Shorts'] : []),
      ].slice(0, 15)
    )
  );

  const metadata = {
    snippet: {
      title: finalTitle,
      description: finalDesc,
      tags: cleanTags,
      categoryId: '22',
    },
    status: {
      privacyStatus: params.privacyStatus || 'private',
      selfDeclaredMadeForKids: false,
    },
  };

  // Step 1: Initialize resumable upload session
  const initRes = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(params.videoBuffer.length),
        'X-Upload-Content-Type': params.mimeType || 'video/webm',
      },
      body: JSON.stringify(metadata),
    }
  );

  if (!initRes.ok) {
    const errBody: any = await initRes.json().catch(() => ({}));
    throw new Error(
      errBody?.error?.message || `YouTube a refusé l’initialisation de l’envoi (HTTP ${initRes.status}).`
    );
  }

  const uploadUrl = initRes.headers.get('location');
  if (!uploadUrl) {
    throw new Error('URL d’upload YouTube introuvable dans la réponse Google.');
  }

  // Step 2: Upload binary video stream
  const putRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': params.mimeType || 'video/webm',
      'Content-Length': String(params.videoBuffer.length),
    },
    body: new Uint8Array(params.videoBuffer),
  });

  const putJson: any = await putRes.json().catch(() => ({}));
  if (!putRes.ok || !putJson?.id) {
    throw new Error(
      putJson?.error?.message || `Échec lors de l’envoi du fichier vidéo vers YouTube (HTTP ${putRes.status}).`
    );
  }

  const videoId = String(putJson.id);
  const url = isShort
    ? `https://youtube.com/shorts/${videoId}`
    : `https://www.youtube.com/watch?v=${videoId}`;

  // Record in publishing_jobs for audit/history
  try {
    await supabase.from('publishing_jobs').insert({
      id: uuidv4(),
      workspace_id: params.workspaceId || account.workspace_id,
      social_account_id: account.id,
      platform: 'youtube',
      status: 'published',
      published_at: new Date().toISOString(),
      metadata: {
        videoId,
        url,
        title: finalTitle,
        format: params.format,
        privacyStatus: params.privacyStatus,
      },
    });
  } catch {
    // Non-blocking history log
  }

  return {
    videoId,
    url,
    title: finalTitle,
    privacyStatus: params.privacyStatus,
    format: params.format,
  };
}
