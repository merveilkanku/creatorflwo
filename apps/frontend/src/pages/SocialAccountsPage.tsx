import React, { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../lib/api';

interface BackendSocialAccount {
  id: string;
  platform: string;
  accountName: string;
  accountHandle: string;
  avatarUrl?: string;
  status: 'connected' | 'expired' | 'revoked';
  permissions: string[];
  expiresAt?: string;
}

interface ProviderStatus {
  youtube: {
    configured: boolean;
    scopes: string[];
  };
  tiktok?: {
    configured: boolean;
    scopes: string[];
  };
}

interface PendingOAuthConsent {
  platform: 'youtube' | 'tiktok';
  label: string;
  authUrl: string;
  scopes: string[];
}

const OTHER_PLATFORMS = [
  { id: 'tiktok', name: 'TikTok Video', iconLabel: 'TK' },
  { id: 'bluesky', name: 'Bluesky (AT Protocol)', iconLabel: 'BS' },
  { id: 'threads', name: 'Threads (Meta)', iconLabel: 'TH' },
  { id: 'pinterest', name: 'Pinterest', iconLabel: 'PI' },
  { id: 'whatsapp', name: 'WhatsApp Business', iconLabel: 'WA' },
  { id: 'instagram', name: 'Instagram Reels', iconLabel: 'IG' },
  { id: 'facebook', name: 'Facebook Pages', iconLabel: 'FB' },
  { id: 'linkedin', name: 'LinkedIn Professional', iconLabel: 'IN' },
  { id: 'twitter', name: 'X (Twitter)', iconLabel: 'X' },
];

export const SocialAccountsPage: React.FC = () => {
  const [accounts, setAccounts] = useState<BackendSocialAccount[]>([]);
  const [providers, setProviders] = useState<ProviderStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null);
  const [pendingConsent, setPendingConsent] = useState<PendingOAuthConsent | null>(null);
  const [showBlueskyModal, setShowBlueskyModal] = useState(false);
  const [bskyHandle, setBskyHandle] = useState('');
  const [bskyPassword, setBskyPassword] = useState('');
  const [connectingBsky, setConnectingBsky] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, provRes] = await Promise.all([
        apiFetch('/api/social'),
        apiFetch('/api/social/providers'),
      ]);

      if (accRes.ok) {
        const accJson = await accRes.json();
        const list: BackendSocialAccount[] = accJson.data || [];
        setAccounts(list);
        try {
          localStorage.setItem(
            'cf_social_accounts',
            JSON.stringify(
              list.map((a) => ({
                id: a.id,
                platform: a.platform,
                displayName: a.accountName,
                handle: a.accountHandle,
                status: a.status,
              }))
            )
          );
        } catch {}
      }

      if (provRes.ok) {
        const provJson = await provRes.json();
        setProviders(provJson.data || null);
      }
    } catch {
      setNotice({
        type: 'error',
        text: 'Impossible de charger les comptes connectés.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthStatus = params.get('youtube_oauth');
    if (oauthStatus === 'success') {
      const channel = params.get('channel') || 'YouTube';
      setNotice({
        type: 'success',
        text: `Chaîne YouTube « ${channel} » autorisée et connectée avec succès.`,
      });
      window.history.replaceState({}, '', window.location.pathname);
    } else if (oauthStatus === 'error') {
      const msg = params.get('message') || 'Échec de l’autorisation YouTube.';
      setNotice({ type: 'error', text: msg });
      window.history.replaceState({}, '', window.location.pathname);
    }

    fetchData();
  }, [fetchData]);

  const handleRequestOAuthLink = async (platform: 'youtube' | 'tiktok', label: string) => {
    setNotice(null);
    setConnectingPlatform(platform);
    try {
      const res = await apiFetch(`/api/social/${platform}/auth-url`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.url) {
        setNotice({
          type: 'error',
          text: json?.error || `Impossible d’initialiser la connexion ${label}.`,
        });
        return;
      }
      const scopes =
        platform === 'youtube'
          ? providers?.youtube?.scopes || ['Lecture chaîne YouTube', 'Mise en ligne de vidéos']
          : providers?.tiktok?.scopes || ['Profil TikTok', 'Publication vidéo'];

      setPendingConsent({
        platform,
        label,
        authUrl: json.url,
        scopes,
      });
    } catch {
      setNotice({
        type: 'error',
        text: 'Impossible de contacter le serveur pour générer le lien d’autorisation.',
      });
    } finally {
      setConnectingPlatform(null);
    }
  };

  const handleConnectBluesky = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setConnectingBsky(true);
    try {
      const res = await apiFetch('/api/social/bluesky/connect', {
        method: 'POST',
        body: JSON.stringify({ handle: bskyHandle.trim(), appPassword: bskyPassword.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ type: 'error', text: json?.error || 'Impossible de connecter ce compte Bluesky.' });
        return;
      }
      setShowBlueskyModal(false);
      setBskyHandle('');
      setBskyPassword('');
      setNotice({ type: 'success', text: 'Compte Bluesky autorisé et connecté avec succès.' });
      await fetchData();
    } catch {
      setNotice({ type: 'error', text: 'Erreur réseau lors de la connexion Bluesky.' });
    } finally {
      setConnectingBsky(false);
    }
  };

  const handleRevoke = async (id: string) => {
    setNotice(null);
    try {
      const res = await apiFetch(`/api/social/${id}/revoke`, { method: 'POST' });
      if (res.ok) {
        await fetchData();
      } else {
        const json = await res.json().catch(() => null);
        setNotice({ type: 'error', text: json?.error || 'Erreur lors de la révocation du compte.' });
      }
    } catch {
      setNotice({ type: 'error', text: 'Erreur réseau lors de la révocation.' });
    }
  };

  const handleSyncYouTube = async (id: string) => {
    setNotice(null);
    try {
      const res = await apiFetch(`/api/social/youtube/sync/${id}`, { method: 'POST' });
      const json = await res.json().catch(() => null);
      if (res.ok) {
        const stats = json?.statistics;
        const statsMsg = stats
          ? ` (${stats.subscriberCount} abonnés, ${stats.videoCount} vidéos)`
          : '';
        setNotice({ type: 'success', text: `Chaîne YouTube synchronisée avec succès${statsMsg}.` });
        await fetchData();
      } else {
        setNotice({ type: 'error', text: json?.error || 'Impossible de synchroniser la chaîne.' });
      }
    } catch {
      setNotice({ type: 'error', text: 'Erreur réseau lors de la synchronisation.' });
    }
  };

  const handleRefreshYouTube = async (id: string) => {
    setNotice(null);
    try {
      const res = await apiFetch(`/api/social/youtube/refresh/${id}`, { method: 'POST' });
      const json = await res.json().catch(() => null);
      if (res.ok) {
        setNotice({ type: 'success', text: 'Jeton d’accès YouTube rafraîchi avec succès.' });
        await fetchData();
      } else {
        setNotice({ type: 'error', text: json?.error || 'Impossible de rafraîchir le jeton.' });
      }
    } catch {
      setNotice({ type: 'error', text: 'Erreur réseau lors du rafraîchissement.' });
    }
  };

  const handleDelete = async (id: string) => {
    setNotice(null);
    try {
      const res = await apiFetch(`/api/social/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setConfirmDeleteId(null);
        await fetchData();
      }
    } catch {
      setNotice({ type: 'error', text: 'Erreur réseau lors de la suppression.' });
    }
  };

  const youtubeConfigured = providers?.youtube?.configured ?? false;
  const tiktokConfigured = providers?.tiktok?.configured ?? false;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Comptes connectés
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Autorisez CreatorFlow à accéder à vos comptes de diffusion via les liens officiels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => handleRequestOAuthLink('youtube', 'YouTube')}
            disabled={connectingPlatform === 'youtube'}
            className="px-4 py-2.5 rounded-xl studio-accent-bg hover:opacity-90 text-white font-semibold text-xs transition-opacity shadow-xs disabled:opacity-50"
          >
            {connectingPlatform === 'youtube' ? 'Préparation du lien...' : '+ Connecter YouTube'}
          </button>
          {tiktokConfigured && (
            <button
              onClick={() => handleRequestOAuthLink('tiktok', 'TikTok')}
              disabled={connectingPlatform === 'tiktok'}
              className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-900 dark:text-white font-semibold text-xs transition-colors shadow-xs disabled:opacity-50"
            >
              {connectingPlatform === 'tiktok' ? 'Préparation du lien...' : '+ Connecter TikTok'}
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`p-4 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
            notice.type === 'success'
              ? 'bg-zinc-100 dark:bg-zinc-800/80 border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-200'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-semibold opacity-70 hover:opacity-100 shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* YouTube Status (Clean, no internal env/path leaks) */}
      <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center font-bold text-xs text-zinc-900 dark:text-white">
            YT
          </span>
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">YouTube</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Connexion sécurisée avec demande d’autorisation explicite de votre compte Google.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium self-start sm:self-auto ${
            youtubeConfigured
              ? 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700'
              : 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700'
          }`}
        >
          {youtubeConfigured ? 'Prêt pour autorisation' : 'Indisponible'}
        </span>
      </div>

      {/* Connected Accounts List */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
          Chaînes et comptes authentifiés
        </h2>

        {loading ? (
          <div className="p-8 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
            Chargement des comptes...
          </div>
        ) : accounts.length > 0 ? (
          accounts.map((acc) => (
            <div
              key={acc.id}
              className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
            >
              <div className="flex items-center gap-3.5">
                {acc.avatarUrl && !failedAvatars[acc.id] ? (
                  <img
                    src={acc.avatarUrl}
                    alt={acc.accountName}
                    referrerPolicy="no-referrer"
                    onError={() => setFailedAvatars((prev) => ({ ...prev, [acc.id]: true }))}
                    className="w-10 h-10 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center font-bold text-zinc-900 dark:text-white text-xs">
                    {(acc.platform || 'YT').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-zinc-900 dark:text-white text-sm">{acc.accountName}</span>
                    <span className="text-zinc-500 dark:text-zinc-400 text-xs">{acc.accountHandle}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span>Plateforme : <strong className="text-zinc-700 dark:text-zinc-300 font-medium uppercase">{acc.platform}</strong></span>
                    {acc.expiresAt && (
                      <>
                        <span>•</span>
                        <span>Expiration jeton : {new Date(acc.expiresAt).toLocaleString('fr-FR')}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                {acc.status === 'connected' ? (
                  <>
                    <span className="text-xs text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 px-2.5 py-1 rounded-md font-medium">
                      Connecté
                    </span>
                    {acc.platform === 'youtube' && (
                      <button
                        onClick={() => handleSyncYouTube(acc.id)}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors text-xs font-medium"
                      >
                        Synchroniser
                      </button>
                    )}
                    <button
                      onClick={() => handleRefreshYouTube(acc.id)}
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors text-xs font-medium"
                    >
                      Rafraîchir
                    </button>
                    <button
                      onClick={() => handleRevoke(acc.id)}
                      className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-300 transition-colors text-xs font-medium"
                    >
                      Déconnecter
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-1 rounded-lg font-medium">
                      Révoqué
                    </span>
                    <button
                      onClick={() => handleRequestOAuthLink('youtube', 'YouTube')}
                      className="px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 font-medium text-xs"
                    >
                      Reconnecter
                    </button>
                  </>
                )}

                {confirmDeleteId === acc.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleDelete(acc.id)}
                      className="px-2 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold"
                    >
                      Confirmer
                    </button>
                    <button
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2 py-1 rounded-md text-zinc-500 hover:text-zinc-900 dark:hover:text-white text-[11px]"
                    >
                      Annuler
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteId(acc.id)}
                    title="Supprimer"
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="p-8 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 text-xs space-y-2">
            <p className="text-sm font-medium text-zinc-900 dark:text-white">Aucun compte social connecté</p>
            <p>Cliquez sur « + Connecter YouTube » pour générer le lien et autoriser votre première chaîne.</p>
          </div>
        )}
      </div>

      {/* Other Platforms */}
      <div className="space-y-3 pt-2">
        <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
          Autres plateformes
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {OTHER_PLATFORMS.map((p) => {
            const isTikTokReady = p.id === 'tiktok' && tiktokConfigured;
            const isBlueskyReady = p.id === 'bluesky';
            return (
              <div
                key={p.id}
                className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs gap-2"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center font-bold text-zinc-700 dark:text-zinc-300">
                    {p.iconLabel}
                  </div>
                  <div>
                    <span className="font-semibold text-zinc-900 dark:text-white block">{p.name}</span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {isTikTokReady || isBlueskyReady ? 'Autorisation requise' : 'Connexion bientôt disponible'}
                    </span>
                  </div>
                </div>
                {isTikTokReady ? (
                  <button
                    type="button"
                    onClick={() => handleRequestOAuthLink('tiktok', 'TikTok')}
                    className="px-2.5 py-1 rounded-md bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[11px] font-semibold"
                  >
                    Connecter
                  </button>
                ) : isBlueskyReady ? (
                  <button
                    type="button"
                    onClick={() => setShowBlueskyModal(true)}
                    className="px-2.5 py-1 rounded-md bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[11px] font-semibold"
                  >
                    Connecter
                  </button>
                ) : (
                  <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 text-[11px]">
                    À venir
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal d'autorisation Bluesky */}
      {showBlueskyModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleConnectBluesky}
            className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                Autoriser un compte Bluesky
              </h3>
              <button
                type="button"
                onClick={() => setShowBlueskyModal(false)}
                className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-sm"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              Créez un mot de passe d’application dédié sur{' '}
              <a
                href="https://bsky.app/settings/app-passwords"
                target="_blank"
                rel="noreferrer"
                className="underline font-semibold text-zinc-900 dark:text-white"
              >
                bsky.app/settings/app-passwords
              </a>{' '}
              pour autoriser CreatorFlow à publier en votre nom.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Identifiant Bluesky (Handle)
                </label>
                <input
                  type="text"
                  required
                  value={bskyHandle}
                  onChange={(e) => setBskyHandle(e.target.value)}
                  placeholder="pseudo.bsky.social"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                  Mot de passe d’application
                </label>
                <input
                  type="password"
                  required
                  value={bskyPassword}
                  onChange={(e) => setBskyPassword(e.target.value)}
                  placeholder="xxxx-xxxx-xxxx-xxxx"
                  className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBlueskyModal(false)}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-600 dark:text-zinc-300"
              >
                Refuser
              </button>
              <button
                type="submit"
                disabled={connectingBsky}
                className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold disabled:opacity-50"
              >
                {connectingBsky ? 'Vérification...' : 'Autoriser et connecter'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal d'autorisation explicite avant redirection OAuth */}
      {pendingConsent && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
                Demande d’autorisation — {pendingConsent.label}
              </h3>
              <button
                type="button"
                onClick={() => setPendingConsent(null)}
                className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-sm"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
              CreatorFlow demande votre autorisation pour connecter votre compte <strong>{pendingConsent.label}</strong> avec les permissions suivantes :
            </p>

            <ul className="space-y-1.5 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700 text-[11px] text-zinc-700 dark:text-zinc-300">
              {pendingConsent.scopes.map((sc, i) => (
                <li key={i} className="truncate">• {sc}</li>
              ))}
            </ul>

            <div className="space-y-1">
              <span className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                Lien d’autorisation officiel :
              </span>
              <a
                href={pendingConsent.authUrl}
                className="block p-2.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[11px] font-mono text-zinc-800 dark:text-zinc-200 truncate hover:underline"
              >
                {pendingConsent.authUrl}
              </a>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingConsent(null)}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-600 dark:text-zinc-300"
              >
                Refuser
              </button>
              <a
                href={pendingConsent.authUrl}
                className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold"
              >
                Autoriser et connecter
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
