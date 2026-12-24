import React, { useEffect, useRef, useState } from 'react';
import { PageId } from '../components/Sidebar';
import { apiFetch } from '../lib/api';
import { loadMediaBlobUrl } from '../lib/mediaDb';
import { WORKSPACE_CHANGED_EVENT } from '../lib/studioBridge';
import {
  GeneratedMediaItem,
  HISTORY_UPDATED_EVENT,
  addGeneratedHistoryItem,
  loadGeneratedHistory,
  markHistoryItemPublished,
  removeGeneratedHistoryItem,
  setPendingStudioEdit,
} from '../lib/generatedHistory';

interface MediaLibraryPageProps {
  onNavigate?: (page: PageId) => void;
}

interface ConnectedAccount {
  id: string;
  platform: string;
  accountName?: string;
  accountHandle?: string;
  account_name?: string;
  account_handle?: string;
  status: string;
}

export const MediaLibraryPage: React.FC<MediaLibraryPageProps> = ({ onNavigate }) => {
  const [items, setItems] = useState<GeneratedMediaItem[]>(() => loadGeneratedHistory());
  const [blobUrls, setBlobUrls] = useState<Record<string, string>>({});
  const [filterType, setFilterType] = useState<'all' | 'video' | 'audio'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [connectedAccounts, setConnectedAccounts] = useState<ConnectedAccount[]>([]);
  const [republishItem, setRepublishItem] = useState<GeneratedMediaItem | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [ytFormat, setYtFormat] = useState<'short' | 'video'>('short');
  const [ytPrivacy, setYtPrivacy] = useState<'private' | 'unlisted' | 'public'>('private');
  const [pubTitle, setPubTitle] = useState('');
  const [pubDesc, setPubDesc] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [pubResultUrl, setPubResultUrl] = useState<string | null>(null);

  const refreshHistory = () => {
    setItems(loadGeneratedHistory());
  };

  useEffect(() => {
    const loadAccounts = async () => {
      try {
        const res = await apiFetch('/api/social');
        if (!res.ok) return;
        const json = await res.json();
        const connected = (json.data || []).filter((a: any) => a.status === 'connected');
        setConnectedAccounts(connected);
        if (connected.length > 0) {
          setSelectedAccountId((prev) =>
            prev && connected.some((c: any) => c.id === prev) ? prev : connected[0].id
          );
        }
      } catch {
        // Ignore when unauthenticated
      }
    };
    void loadAccounts();

    window.addEventListener(HISTORY_UPDATED_EVENT, refreshHistory);
    window.addEventListener(WORKSPACE_CHANGED_EVENT, refreshHistory);
    return () => {
      window.removeEventListener(HISTORY_UPDATED_EVENT, refreshHistory);
      window.removeEventListener(WORKSPACE_CHANGED_EVENT, refreshHistory);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      const next: Record<string, string> = {};
      for (const item of items) {
        if (item.mediaId) {
          const url = await loadMediaBlobUrl(item.mediaId);
          if (url) next[item.id] = url;
        } else if (item.remoteUrl) {
          next[item.id] = item.remoteUrl;
        }
      }
      if (!cancelled) setBlobUrls(next);
    };
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [items]);

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isAudio = file.type.startsWith('audio/');
    const isVideo = file.type.startsWith('video/');
    if (!isAudio && !isVideo) {
      setNotice({ type: 'error', text: 'Veuillez sélectionner un fichier vidéo ou audio.' });
      return;
    }

    await addGeneratedHistoryItem(
      {
        type: isAudio ? 'audio' : 'video',
        title: file.name.replace(/\.[^/.]+$/, ''),
        description: `Fichier importé (${file.name})`,
        durationSec: 15,
      },
      file
    );
    setNotice({ type: 'success', text: `« ${file.name} » ajouté à votre historique.` });
    e.target.value = '';
  };

  const handleEditInStudio = (item: GeneratedMediaItem) => {
    setPendingStudioEdit(item);
    onNavigate?.('video-studio');
  };

  const handleOpenRepublish = (item: GeneratedMediaItem) => {
    setRepublishItem(item);
    setPubTitle(item.title);
    setPubDesc(item.description || item.title);
    setPubResultUrl(null);
    setNotice(null);
  };

  const handleConfirmRepublish = async () => {
    if (!republishItem) return;
    const account = connectedAccounts.find((a) => a.id === selectedAccountId);
    if (!account) {
      setNotice({ type: 'error', text: 'Sélectionnez un compte social connecté.' });
      return;
    }

    setIsPublishing(true);
    setNotice(null);
    setPubResultUrl(null);

    try {
      if (account.platform === 'youtube') {
        const mediaUrl = blobUrls[republishItem.id];
        if (!mediaUrl) {
          throw new Error('Fichier vidéo introuvable localement pour l’envoi YouTube.');
        }
        const blob = await fetch(mediaUrl).then((r) => r.blob());
        const res = await apiFetch('/api/social/youtube/upload', {
          method: 'POST',
          headers: {
            'Content-Type': blob.type || 'video/webm',
            'x-youtube-account-id': account.id,
            'x-youtube-title': encodeURIComponent(pubTitle.trim() || republishItem.title),
            'x-youtube-description': encodeURIComponent(pubDesc.trim()),
            'x-youtube-tags': encodeURIComponent('CreatorFlow, IA'),
            'x-youtube-privacy': ytPrivacy,
            'x-youtube-format': ytFormat,
          },
          body: blob,
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Échec de la republication sur YouTube.');
        }
        markHistoryItemPublished(republishItem.id, 'youtube', data.data?.url);
        setPubResultUrl(data.data?.url || null);
        setNotice({ type: 'success', text: 'Vidéo republiée sur YouTube avec succès.' });
      } else {
        const res = await apiFetch('/api/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            platform: account.platform,
            accountId: account.id,
            title: pubTitle.trim() || republishItem.title,
            description: pubDesc.trim() || republishItem.title,
            scheduledAt: null,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Échec de la republication sur ${account.platform}.`);
        }
        markHistoryItemPublished(republishItem.id, account.platform);
        setNotice({
          type: 'success',
          text: `Contenu republié sur ${account.accountName || account.account_name || account.platform}.`,
        });
      }
      refreshHistory();
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Erreur lors de la republication.' });
    } finally {
      setIsPublishing(false);
    }
  };

  const filteredItems = items.filter((item) => {
    if (filterType !== 'all' && item.type !== filterType) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const formatSize = (bytes?: number) => {
    if (!bytes) return '';
    return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Historique des vidéos & audios
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Retrouvez toutes vos créations générées, réécoutez ou visionnez-les, remodifiez-les au studio ou republiez-les sur vos comptes connectés.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-sm transition-all self-start sm:self-auto shadow-sm"
        >
          Importer vidéo / audio
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="video/*,audio/*"
          className="hidden"
          onChange={(e) => void handleImportFile(e)}
        />
      </div>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
            notice.type === 'error'
              ? 'border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
              : 'border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200'
          }`}
        >
          <span>{notice.text}</span>
          {pubResultUrl && (
            <a
              href={pubResultUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold shrink-0"
            >
              Ouvrir sur YouTube
            </a>
          )}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
        <input
          type="text"
          placeholder="Rechercher une vidéo ou un audio..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full sm:w-72 px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-sm focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
        />

        <div className="flex gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/60 w-full sm:w-auto">
          {[
            { id: 'all', label: `Tous (${items.length})` },
            { id: 'video', label: `Vidéos (${items.filter((i) => i.type === 'video').length})` },
            { id: 'audio', label: `Audios (${items.filter((i) => i.type === 'audio').length})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterType(f.id as 'all' | 'video' | 'audio')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex-1 sm:flex-initial ${
                filterType === f.id
                  ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Republish Drawer */}
      {republishItem && (
        <div className="p-4 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Republier : {republishItem.title}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Choisissez l’un de vos comptes connectés pour diffuser à nouveau ce média.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRepublishItem(null)}
              className="px-2.5 py-1 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs text-zinc-600 dark:text-zinc-300"
            >
              Fermer
            </button>
          </div>

          {connectedAccounts.length === 0 ? (
            <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex items-center justify-between gap-3 text-xs">
              <span className="text-zinc-600 dark:text-zinc-400">
                Aucun compte social connecté pour le moment.
              </span>
              <button
                type="button"
                onClick={() => onNavigate?.('social-accounts')}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold"
              >
                Connecter un compte
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Compte connecté
                </label>
                <select
                  value={selectedAccountId}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white"
                >
                  {connectedAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      [{acc.platform.toUpperCase()}] {acc.accountName || acc.account_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Titre
                </label>
                <input
                  type="text"
                  value={pubTitle}
                  onChange={(e) => setPubTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white"
                />
              </div>

              {connectedAccounts.find((a) => a.id === selectedAccountId)?.platform === 'youtube' && (
                <>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                      Format YouTube
                    </label>
                    <select
                      value={ytFormat}
                      onChange={(e) => setYtFormat(e.target.value as 'short' | 'video')}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white"
                    >
                      <option value="short">YouTube Shorts</option>
                      <option value="video">Vidéo complète</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                      Visibilité
                    </label>
                    <select
                      value={ytPrivacy}
                      onChange={(e) => setYtPrivacy(e.target.value as 'private' | 'unlisted' | 'public')}
                      className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white"
                    >
                      <option value="private">Privée</option>
                      <option value="unlisted">Non répertoriée</option>
                      <option value="public">Publique</option>
                    </select>
                  </div>
                </>
              )}

              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={pubDesc}
                  onChange={(e) => setPubDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white resize-none"
                />
              </div>

              <div className="md:col-span-2 flex justify-end">
                <button
                  type="button"
                  disabled={isPublishing}
                  onClick={() => void handleConfirmRepublish()}
                  className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-100 disabled:opacity-50"
                >
                  {isPublishing ? 'Publication en cours...' : 'Publier maintenant'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* History Grid */}
      {filteredItems.length === 0 ? (
        <div className="p-12 text-center rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 space-y-3">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Aucune vidéo ni aucun audio généré enregistré pour ce studio pour le moment.
          </p>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate?.('image-voice-studio')}
              className="px-3.5 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              Générer un audio
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.('video-studio')}
              className="px-3.5 py-2 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold"
            >
              Ouvrir le Studio vidéo
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const mediaUrl = blobUrls[item.id];
            return (
              <div
                key={item.id}
                className="rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col shadow-sm"
              >
                <div className="bg-zinc-950 p-2 flex items-center justify-center min-h-[150px]">
                  {item.type === 'video' ? (
                    mediaUrl ? (
                      <video controls src={mediaUrl} className="max-h-52 w-full rounded-lg bg-black" />
                    ) : (
                      <span className="text-xs text-zinc-400">Chargement de la vidéo...</span>
                    )
                  ) : mediaUrl ? (
                    <div className="w-full px-3 py-6 space-y-2">
                      <div className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                        Audio voix off
                      </div>
                      <audio controls src={mediaUrl} className="w-full" />
                    </div>
                  ) : (
                    <span className="text-xs text-zinc-400">Chargement de l’audio...</span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[10px] font-semibold uppercase text-zinc-700 dark:text-zinc-300">
                        {item.type === 'video' ? 'Vidéo' : 'Audio'}
                      </span>
                      <span className="text-[11px] text-zinc-400">
                        {item.durationSec}s {item.sizeBytes ? `• ${formatSize(item.sizeBytes)}` : ''}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-white line-clamp-1">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {new Date(item.createdAt).toLocaleString('fr-FR')}
                    </p>
                    {item.publishedTo && item.publishedTo.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {item.publishedTo.map((p, idx) => (
                          <span
                            key={idx}
                            className="px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 text-[10px] text-zinc-600 dark:text-zinc-300 uppercase"
                          >
                            Publié : {p.platform}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => handleEditInStudio(item)}
                      className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                    >
                      Remodifier
                    </button>
                    {item.type === 'video' ? (
                      <button
                        type="button"
                        onClick={() => handleOpenRepublish(item)}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-100 transition-colors"
                      >
                        Republier
                      </button>
                    ) : (
                      <a
                        href={mediaUrl || '#'}
                        download={`${item.title || 'audio'}.wav`}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-center text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      >
                        Télécharger
                      </a>
                    )}
                    {mediaUrl && item.type === 'video' && (
                      <a
                        href={mediaUrl}
                        download={`${item.title || 'video'}.webm`}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-center text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        Télécharger
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => removeGeneratedHistoryItem(item.id)}
                      className={`px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500 hover:text-red-600 dark:hover:text-red-400 ${
                        item.type === 'audio' ? 'col-span-2' : ''
                      }`}
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
