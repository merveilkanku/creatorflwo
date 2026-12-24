import React, { useState, useEffect, useRef } from 'react';
import { apiFetch } from '../lib/api';
import { saveMediaBlob, loadMediaBlobUrl } from '../lib/mediaDb';
import { PageId } from '../components/Sidebar';
import {
  addGeneratedHistoryItem,
  markHistoryItemPublished,
  consumePendingStudioEdit,
  STUDIO_EDIT_REQUESTED_EVENT,
} from '../lib/generatedHistory';
import {
  StudioAudioScene,
  loadVideoStudioScenes,
  saveVideoStudioScenes,
  STUDIO_UPDATED_EVENT,
  WORKSPACE_CHANGED_EVENT,
} from '../lib/studioBridge';

interface VideoStudioPageProps {
  onNavigate: (page: PageId) => void;
  deductCredits: (amount: number, desc?: string, reason?: string) => boolean;
  isFreePlan?: boolean;
}

const DEFAULT_SCENES: StudioAudioScene[] = [
  {
    id: 'default-1',
    order: 1,
    name: 'Scène  — Accroche',
    duration: '00:00 - 00:15',
    durationSec: 15,
    narration: 'Comment rationaliser votre production hebdomadaire sans sacrifier la qualité technique.',
    subtitles: 'OPTIMISER SON TEMPS DE CRÉATION',
    visualUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&h=1000&fit=crop',
    transition: 'Coupe franche',
    audioUrl: '',
    createdAt: '',
  },
  {
    id: 'default-2',
    order: 2,
    name: 'Scène  — Problématique',
    duration: '00:15 - 00:30',
    durationSec: 15,
    narration: "Décliner manuellement une vidéo sur 4 plateformes différentes consomme l'essentiel de votre temps utile.",
    subtitles: 'LE GOULOT DE LA DISTRIBUTION',
    visualUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?w=600&h=1000&fit=crop',
    transition: 'Fondu enchaîné',
    audioUrl: '',
    createdAt: '',
  },
  {
    id: 'default-3',
    order: 3,
    name: 'Scène  — Méthode',
    duration: '00:30 - 00:45',
    durationSec: 15,
    narration: "À partir d'une intention unique, le pipeline génère le scénario, synchronise les sous-titres et calibre les formats.",
    subtitles: '1 INTENTION 5 CANAUX',
    visualUrl: 'https://images.unsplash.com/photo-1618172193763-c511deb635ca?w=600&h=1000&fit=crop',
    transition: 'Glissement horizontal',
    audioUrl: '',
    createdAt: '',
  },
  {
    id: 'default-4',
    order: 4,
    name: 'Scène  — Conclusion & CTA',
    duration: '00:45 - 01:00',
    durationSec: 15,
    narration: "Adoptez une méthode de travail structurée dès aujourd'hui pour vos prochains contenus.",
    subtitles: 'LIEN DISPONIBLE EN DESCRIPTION',
    visualUrl: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=600&h=1000&fit=crop',
    transition: 'Fondu au noir',
    audioUrl: '',
    createdAt: '',
  },
];

function fmtTime(sec: number): string {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

function recalcDurations(list: StudioAudioScene[]): StudioAudioScene[] {
  let cursor = 0;
  return list.map((sc, idx) => {
    const dur = Math.max(2, Math.round(sc.durationSec || 15));
    const start = cursor;
    cursor += dur;
    return {
      ...sc,
      order: idx + 1,
      duration: `${fmtTime(start)} - ${fmtTime(cursor)}`,
    };
  });
}

function readFileAsUrl(file: File, maxDataUrlBytes = 2_000_000): Promise<string> {
  if (file.size <= maxDataUrlBytes) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else resolve(URL.createObjectURL(file));
      };
      reader.onerror = () => resolve(URL.createObjectURL(file));
      reader.readAsDataURL(file);
    });
  }
  return Promise.resolve(URL.createObjectURL(file));
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  media: HTMLImageElement | HTMLVideoElement,
  mw: number,
  mh: number,
  cw: number,
  ch: number
) {
  if (!mw || !mh) return;
  const scale = Math.max(cw / mw, ch / mh);
  const w = mw * scale;
  const h = mh * scale;
  const x = (cw - w) / 2;
  const y = (ch - h) / 2;
  ctx.drawImage(media, x, y, w, h);
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2;
  const arrayBuffer = new ArrayBuffer(44 + length);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + length, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, length, true);

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export const VideoStudioPage: React.FC<VideoStudioPageProps> = ({
  onNavigate,
  deductCredits,
  isFreePlan = false,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [playAllMode, setPlayAllMode] = useState(false);
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgress, setRenderProgress] = useState(0);
  const [renderComplete, setRenderComplete] = useState(false);
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null);
  const [renderedVideoBlob, setRenderedVideoBlob] = useState<Blob | null>(null);
  const [renderedExt, setRenderedExt] = useState<'mp4' | 'webm'>('webm');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [showWatermark, setShowWatermark] = useState(true);

  const [connectedAccounts, setConnectedAccounts] = useState<
    Array<{
      id: string;
      platform: string;
      accountName?: string;
      accountHandle?: string;
      account_name?: string;
      account_handle?: string;
      avatarUrl?: string;
      status: string;
    }>
  >([]);
  const [selectedPublishAccountId, setSelectedPublishAccountId] = useState('');
  const [lastCompiledHistoryId, setLastCompiledHistoryId] = useState<string | null>(null);
  const [otherPublishResult, setOtherPublishResult] = useState<string | null>(null);
  const [ytFormat, setYtFormat] = useState<'short' | 'video'>('short');
  const [ytTitle, setYtTitle] = useState('');
  const [ytDescription, setYtDescription] = useState('');
  const [ytTags, setYtTags] = useState('CreatorFlow, IA');
  const [ytPrivacy, setYtPrivacy] = useState<'private' | 'unlisted' | 'public'>('private');
  const [ytUploading, setYtUploading] = useState(false);
  const [ytUploadError, setYtUploadError] = useState<string | null>(null);
  const [ytUploadResult, setYtUploadResult] = useState<{
    videoId: string;
    url: string;
    title: string;
    privacyStatus: string;
    format: 'short' | 'video';
  } | null>(null);

  const loadConnectedAccounts = async () => {
    try {
      const res = await apiFetch('/api/social');
      if (!res.ok) return;
      const json = await res.json();
      const connected = (json.data || []).filter((acc: any) => acc.status === 'connected');
      setConnectedAccounts(connected);
      if (connected.length > 0) {
        setSelectedPublishAccountId((prev) =>
          prev && connected.some((a: any) => a.id === prev) ? prev : connected[0].id
        );
      } else {
        setSelectedPublishAccountId('');
      }
    } catch {
      // Ignore silent load errors when unauthenticated
    }
  };

  useEffect(() => {
    void loadConnectedAccounts();

    const applyPendingEdit = () => {
      const pending = consumePendingStudioEdit();
      if (!pending) return;
      if (pending.type === 'video' && pending.scenes && pending.scenes.length > 0) {
        saveVideoStudioScenes(pending.scenes);
        setCustomScenes(pending.scenes);
        setActiveSceneIndex(0);
        setRenderComplete(false);
        setRenderedVideoUrl(null);
      } else if (pending.type === 'audio') {
        const audioScene: StudioAudioScene = {
          id: `hist-audio-${Date.now()}`,
          order: 1,
          name: pending.title.slice(0, 40) || 'Audio importé',
          duration: `00:00 - 00:${String(Math.min(59, pending.durationSec || 15)).padStart(2, '0')}`,
          durationSec: pending.durationSec || 15,
          narration: pending.description || pending.title,
          subtitles: (pending.title || '').toUpperCase().slice(0, 45),
          audioUrl: pending.remoteUrl || '',
          audioMediaId: pending.mediaId,
          visualUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&h=1000&fit=crop',
          transition: 'Coupe franche',
          createdAt: new Date().toISOString(),
        };
        const existing = loadVideoStudioScenes();
        const next = existing.length > 0 ? [...existing, { ...audioScene, order: existing.length + 1 }] : [audioScene];
        saveVideoStudioScenes(next);
        setCustomScenes(next);
        setActiveSceneIndex(next.length - 1);
      }
    };

    window.addEventListener(STUDIO_EDIT_REQUESTED_EVENT, applyPendingEdit);
    return () => window.removeEventListener(STUDIO_EDIT_REQUESTED_EVENT, applyPendingEdit);
  }, []);

  const selectedPublishAccount =
    connectedAccounts.find((a) => a.id === selectedPublishAccountId) || null;

  const handlePublishToYouTube = async () => {
    if (!renderedVideoBlob) {
      setYtUploadError('Veuillez d’abord compiler la vidéo.');
      return;
    }
    if (!selectedPublishAccount || selectedPublishAccount.platform !== 'youtube') {
      setYtUploadError('Veuillez connecter et sélectionner un compte YouTube.');
      return;
    }
    const cleanTitle = (ytTitle || 'Vidéo CreatorFlow AI').trim();
    setYtUploading(true);
    setYtUploadError(null);
    setYtUploadResult(null);
    setOtherPublishResult(null);

    try {
      const res = await apiFetch('/api/social/youtube/upload', {
        method: 'POST',
        headers: {
          'Content-Type': renderedVideoBlob.type || 'video/webm',
          'x-youtube-account-id': selectedPublishAccount.id,
          'x-youtube-title': encodeURIComponent(cleanTitle),
          'x-youtube-description': encodeURIComponent(ytDescription.trim()),
          'x-youtube-tags': encodeURIComponent(ytTags.trim()),
          'x-youtube-privacy': ytPrivacy,
          'x-youtube-format': ytFormat,
        },
        body: renderedVideoBlob,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Échec de l’envoi sur YouTube.');
      }
      setYtUploadResult(data.data);
      if (lastCompiledHistoryId) {
        markHistoryItemPublished(lastCompiledHistoryId, 'youtube', data.data?.url);
      }
    } catch (err: any) {
      setYtUploadError(err?.message || 'Erreur lors de la publication sur YouTube.');
    } finally {
      setYtUploading(false);
    }
  };

  const handlePublishToOtherNetwork = async () => {
    if (!selectedPublishAccount) {
      setYtUploadError('Veuillez sélectionner un compte connecté.');
      return;
    }
    const cleanTitle = (ytTitle || 'Vidéo CreatorFlow AI').trim();
    setYtUploading(true);
    setYtUploadError(null);
    setOtherPublishResult(null);
    setYtUploadResult(null);

    try {
      const res = await apiFetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: selectedPublishAccount.platform,
          accountId: selectedPublishAccount.id,
          title: cleanTitle,
          description: ytDescription.trim() || cleanTitle,
          scheduledAt: null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Échec de la publication sur ${selectedPublishAccount.platform}.`);
      }
      setOtherPublishResult(
        `Publication envoyée vers ${selectedPublishAccount.accountName || selectedPublishAccount.account_name || selectedPublishAccount.platform} (${selectedPublishAccount.platform.toUpperCase()}).`
      );
      if (lastCompiledHistoryId) {
        markHistoryItemPublished(lastCompiledHistoryId, selectedPublishAccount.platform);
      }
    } catch (err: any) {
      setYtUploadError(err?.message || 'Erreur lors de la publication.');
    } finally {
      setYtUploading(false);
    }
  };

  const [aiVideoPrompt, setAiVideoPrompt] = useState('');
  const [aiVideoDuration, setAiVideoDuration] = useState(3);
  const [isGeneratingAiVideo, setIsGeneratingAiVideo] = useState(false);
  const [isBatchGeneratingVideos, setIsBatchGeneratingVideos] = useState(false);
  const [batchProgress, setBatchProgress] = useState<string | null>(null);
  const [aiVideoError, setAiVideoError] = useState<string | null>(null);
  const [mergedAudioUrl, setMergedAudioUrl] = useState<string | null>(null);
  const [isMergingAudio, setIsMergingAudio] = useState(false);

  const [customScenes, setCustomScenes] = useState<StudioAudioScene[]>(() => {
    const pending = consumePendingStudioEdit();
    if (pending) {
      if (pending.type === 'video' && pending.scenes && pending.scenes.length > 0) {
        saveVideoStudioScenes(pending.scenes, undefined, true);
        return pending.scenes;
      }
      if (pending.type === 'audio') {
        const audioScene: StudioAudioScene = {
          id: `hist-audio-${Date.now()}`,
          order: 1,
          name: pending.title.slice(0, 40) || 'Audio importé',
          duration: `00:00 - 00:${String(Math.min(59, pending.durationSec || 15)).padStart(2, '0')}`,
          durationSec: pending.durationSec || 15,
          narration: pending.description || pending.title,
          subtitles: (pending.title || '').toUpperCase().slice(0, 45),
          audioUrl: pending.remoteUrl || '',
          audioMediaId: pending.mediaId,
          visualUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&h=1000&fit=crop',
          transition: 'Coupe franche',
          createdAt: new Date().toISOString(),
        };
        const existing = loadVideoStudioScenes();
        const next = existing.length > 0 ? [...existing, { ...audioScene, order: existing.length + 1 }] : [audioScene];
        saveVideoStudioScenes(next, undefined, true);
        return next;
      }
    }
    return loadVideoStudioScenes();
  });
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const silentTimerRef = useRef<number | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const rehydrateScenes = async (rawScenes: StudioAudioScene[]) => {
      if (rawScenes.length === 0) return;
      let changed = false;
      const hydrated = await Promise.all(
        rawScenes.map(async (sc) => {
          const updated = { ...sc };
          if (sc.visualMediaId) {
            const url = await loadMediaBlobUrl(sc.visualMediaId);
            if (url) {
              updated.visualUrl = url;
              changed = true;
            }
          }
          if (sc.videoMediaId) {
            const url = await loadMediaBlobUrl(sc.videoMediaId);
            if (url) {
              updated.videoUrl = url;
              changed = true;
            }
          }
          if (sc.audioMediaId) {
            const url = await loadMediaBlobUrl(sc.audioMediaId);
            if (url) {
              updated.audioUrl = url;
              changed = true;
            }
          }
          return updated;
        })
      );
      if (changed) {
        setCustomScenes(hydrated);
      }
    };

    rehydrateScenes(loadVideoStudioScenes());

    const syncScenes = () => {
      const loaded = loadVideoStudioScenes();
      setCustomScenes(loaded);
      setActiveSceneIndex((prev) => (loaded.length > 0 && prev >= loaded.length ? loaded.length - 1 : prev));
      rehydrateScenes(loaded);
    };
    window.addEventListener(STUDIO_UPDATED_EVENT, syncScenes);

    const handleWorkspaceChange = () => {
      stopPlayback();
      const loaded = loadVideoStudioScenes();
      setCustomScenes(loaded);
      setActiveSceneIndex(0);
      setRenderComplete(false);
      setRenderedVideoUrl(null);
      setRenderError(null);
      rehydrateScenes(loaded);
    };
    window.addEventListener(WORKSPACE_CHANGED_EVENT, handleWorkspaceChange);

    return () => {
      window.removeEventListener(STUDIO_UPDATED_EVENT, syncScenes);
      window.removeEventListener(WORKSPACE_CHANGED_EVENT, handleWorkspaceChange);
    };
  }, []);

  const hasCustomAudio = customScenes.length > 0;
  const scenes = hasCustomAudio ? customScenes : DEFAULT_SCENES;
  const currentScene = scenes[activeSceneIndex] || scenes[0];
  const totalDurationSec = scenes.reduce((acc, s) => acc + (s.durationSec || 15), 0);

  // Persist helper when editing scenes (silent=true avoids overwriting in-memory state via event loop)
  const updateScenesList = (updater: (prev: StudioAudioScene[]) => StudioAudioScene[]) => {
    setCustomScenes((prevCustom) => {
      const base = prevCustom.length > 0 ? prevCustom : DEFAULT_SCENES.map((s) => ({ ...s }));
      const next = recalcDurations(updater(base));
      saveVideoStudioScenes(next, undefined, true);
      return next;
    });
  };

  const stopPlayback = () => {
    if (silentTimerRef.current) {
      window.clearTimeout(silentTimerRef.current);
      silentTimerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    if (previewVideoRef.current) {
      previewVideoRef.current.pause();
    }
    setIsPlaying(false);
    setPlayAllMode(false);
  };

  // Auto-play audio/video whenever activeSceneIndex changes during PlayAll mode
  useEffect(() => {
    if (silentTimerRef.current) {
      window.clearTimeout(silentTimerRef.current);
      silentTimerRef.current = null;
    }

    if (!isPlaying || !currentScene) return;

    if (previewVideoRef.current && currentScene.videoUrl) {
      previewVideoRef.current.currentTime = 0;
      previewVideoRef.current.play().catch(() => {});
    }

    if (currentScene.audioUrl && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    } else if (playAllMode) {
      // Scene without audio: advance after 4s preview in PlayAll mode
      silentTimerRef.current = window.setTimeout(() => {
        handleScenePlaybackEnded();
      }, 4000);
    }

    return () => {
      if (silentTimerRef.current) {
        window.clearTimeout(silentTimerRef.current);
        silentTimerRef.current = null;
      }
    };
  }, [activeSceneIndex, isPlaying, playAllMode]);

  const handleScenePlaybackEnded = () => {
    if (playAllMode && activeSceneIndex < scenes.length - 1) {
      setActiveSceneIndex((prev) => prev + 1);
    } else {
      setIsPlaying(false);
      setPlayAllMode(false);
      if (previewVideoRef.current) previewVideoRef.current.pause();
    }
  };

  const handleTogglePlayCurrent = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }
    setPlayAllMode(false);
    setIsPlaying(true);
  };

  const handlePlayAll = () => {
    if (isPlaying && playAllMode) {
      stopPlayback();
      return;
    }
    setActiveSceneIndex(0);
    setPlayAllMode(true);
    setIsPlaying(true);
  };

  // ── Media Imports ───────────────────────────────────────────────────────────

  const handleImportImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const targetIdx = activeSceneIndex;
    const mediaId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await saveMediaBlob(mediaId, file);
    const url = URL.createObjectURL(file);
    updateScenesList((prev) =>
      prev.map((sc, idx) =>
        idx === targetIdx
          ? { ...sc, visualUrl: url, visualMediaId: mediaId, videoUrl: undefined, videoMediaId: undefined, mediaType: 'image' }
          : sc
      )
    );
  };

  const handleImportVideo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const targetIdx = activeSceneIndex;
    const mediaId = `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await saveMediaBlob(mediaId, file);
    const url = URL.createObjectURL(file);

    // Appliquer immédiatement la vidéo à la scène
    updateScenesList((prev) =>
      prev.map((sc, idx) =>
        idx === targetIdx ? { ...sc, videoUrl: url, videoMediaId: mediaId, mediaType: 'video' } : sc
      )
    );

    // Ajuster la durée automatiquement dès que les métadonnées sont prêtes
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.src = url;
    probe.onloadedmetadata = () => {
      const dur = Number.isFinite(probe.duration) && probe.duration > 1 ? Math.round(probe.duration) : 0;
      if (dur > 0) {
        updateScenesList((prev) =>
          prev.map((sc, idx) =>
            idx === targetIdx && !sc.audioUrl ? { ...sc, durationSec: dur } : sc
          )
        );
      }
    };
  };

  const handleImportAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const targetIdx = activeSceneIndex;
    const mediaId = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await saveMediaBlob(mediaId, file);
    const url = URL.createObjectURL(file);

    // Appliquer immédiatement l'audio à la scène
    updateScenesList((prev) =>
      prev.map((sc, idx) =>
        idx === targetIdx ? { ...sc, audioUrl: url, audioMediaId: mediaId } : sc
      )
    );

    const probe = new Audio(url);
    probe.onloadedmetadata = () => {
      const dur = Number.isFinite(probe.duration) && probe.duration > 0 ? Math.max(2, Math.round(probe.duration)) : 0;
      if (dur > 0) {
        updateScenesList((prev) =>
          prev.map((sc, idx) => (idx === targetIdx ? { ...sc, durationSec: dur } : sc))
        );
      }
    };
  };

  const handleAddScene = () => {
    const newScene: StudioAudioScene = {
      id: `custom-${Date.now()}`,
      order: scenes.length + 1,
      name: `Scène ${String(scenes.length + 1).padStart(2, '0')} — Média`,
      duration: '00:00 - 00:10',
      durationSec: 10,
      narration: 'Nouvelle scène personnalisée',
      subtitles: 'NOUVELLE SCÈNE',
      visualUrl: DEFAULT_SCENES[scenes.length % DEFAULT_SCENES.length].visualUrl,
      transition: 'Coupe franche',
      audioUrl: '',
      createdAt: new Date().toISOString(),
    };
    updateScenesList((prev) => [...prev, newScene]);
    setActiveSceneIndex(scenes.length);
  };

  const handleDeleteCurrentScene = () => {
    if (scenes.length <= 1) return;
    stopPlayback();
    updateScenesList((prev) => prev.filter((_, idx) => idx !== activeSceneIndex));
    setActiveSceneIndex((prev) => Math.max(0, prev - 1));
  };

  const handleClearCustomScenes = () => {
    stopPlayback();
    saveVideoStudioScenes([]);
    setCustomScenes([]);
    setActiveSceneIndex(0);
  };

  const handleGenerateAiVideo = async () => {
    setAiVideoError(null);
    const promptToUse = (aiVideoPrompt.trim() || currentScene?.narration || '').trim();
    if (!promptToUse) {
      setAiVideoError('Saisissez un prompt vidéo ou utilisez le script de la scène.');
      return;
    }
    if (!deductCredits(20, 'Génération clip vidéo IA', 'Studio Vidéo')) {
      setAiVideoError('Crédits insuffisants (20 crédits requis). Rechargez votre compte dans Facturation.');
      return;
    }

    setIsGeneratingAiVideo(true);
    try {
      const res = await apiFetch('/api/video/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptToUse,
          script: currentScene?.narration || '',
          width: 512,
          height: 704,
          duration: aiVideoDuration,
        }),
      });

      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as Record<string, string>;
        setAiVideoError(errJson.error || `Erreur serveur (${res.status}).`);
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      updateScenesList((prev) =>
        prev.map((sc, idx) =>
          idx === activeSceneIndex
            ? { ...sc, videoUrl: url, mediaType: 'video' }
            : sc
        )
      );
    } catch {
      setAiVideoError('Impossible de joindre le service de génération vidéo. Veuillez réessayer.');
    } finally {
      setIsGeneratingAiVideo(false);
    }
  };

  const handleGenerateAllVideosFromAudio = async () => {
    if (isBatchGeneratingVideos || isGeneratingAiVideo) return;
    const targets = scenes.filter((s) => (s.narration || '').trim().length > 0);
    if (targets.length === 0) {
      setRenderError('Aucune scène avec script ou audio à transformer en vidéo.');
      return;
    }
    const totalCost = targets.length * 20;
    if (!deductCredits(totalCost, `Génération vidéo IA (${targets.length} scènes)`, 'Studio Vidéo')) {
      setRenderError(`Crédits insuffisants (${totalCost} crédits requis pour ${targets.length} scènes).`);
      return;
    }

    setRenderError(null);
    setAiVideoError(null);
    setIsBatchGeneratingVideos(true);

    try {
      for (let i = 0; i < scenes.length; i++) {
        const sc = scenes[i];
        if (!sc.narration?.trim()) continue;
        setBatchProgress(`Génération vidéo scène ${i + 1}/${scenes.length}...`);

        const res = await apiFetch('/api/video/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            script: sc.narration,
            width: 512,
            height: 704,
            duration: aiVideoDuration,
          }),
        });

        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          updateScenesList((prev) =>
            prev.map((item, idx) => (idx === i ? { ...item, videoUrl: url, mediaType: 'video' } : item))
          );
        }
      }
      setBatchProgress(null);
    } catch {
      setBatchProgress(null);
      setRenderError('Erreur lors de la génération vidéo automatique des scènes.');
    } finally {
      setIsBatchGeneratingVideos(false);
    }
  };

  const handleMergeAllAudio = async () => {
    const audioScenes = scenes.filter((s) => Boolean(s.audioUrl));
    if (audioScenes.length === 0) {
      setRenderError('Aucune piste audio disponible à assembler dans ce studio.');
      return;
    }

    setIsMergingAudio(true);
    setRenderError(null);
    if (mergedAudioUrl) {
      URL.revokeObjectURL(mergedAudioUrl);
      setMergedAudioUrl(null);
    }

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const decoded: AudioBuffer[] = [];

      for (const sc of audioScenes) {
        const resp = await fetch(sc.audioUrl);
        const buf = await resp.arrayBuffer();
        decoded.push(await ctx.decodeAudioData(buf));
      }

      const sampleRate = decoded[0].sampleRate;
      const channels = Math.max(...decoded.map((b) => b.numberOfChannels));
      const totalSamples = decoded.reduce((acc, b) => acc + b.length, 0);

      const merged = ctx.createBuffer(channels, totalSamples, sampleRate);
      let offset = 0;
      for (const buf of decoded) {
        for (let ch = 0; ch < channels; ch++) {
          const srcData = buf.getChannelData(Math.min(ch, buf.numberOfChannels - 1));
          merged.getChannelData(ch).set(srcData, offset);
        }
        offset += buf.length;
      }

      const wavBlob = audioBufferToWavBlob(merged);
      setMergedAudioUrl(URL.createObjectURL(wavBlob));
      await ctx.close().catch(() => {});
    } catch {
      setRenderError('Impossible de coller les pistes audio. Vérifiez les fichiers audio.');
    } finally {
      setIsMergingAudio(false);
    }
  };

  // ── Real Client-Side Video Compilation (Canvas + WebAudio + MediaRecorder) ─

  const handleStartRender = async () => {
    if (isRendering) return;
    if (!deductCredits(25)) {
      setRenderError('Solde de crédits insuffisant pour le montage. 25 crédits requis.');
      return;
    }

    stopPlayback();
    if (renderedVideoUrl) {
      URL.revokeObjectURL(renderedVideoUrl);
      setRenderedVideoUrl(null);
    }

    setIsRendering(true);
    setRenderProgress(2);
    setRenderComplete(false);
    setRenderError(null);

    try {
      const width = 720;
      const height = 1280;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D indisponible dans ce navigateur.');

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx();
      const audioDest = audioCtx.createMediaStreamDestination();

      // Preload audio buffers & visuals for each scene
      const prepared = await Promise.all(
        scenes.map(async (sc) => {
          let audioBuffer: AudioBuffer | null = null;
          if (sc.audioUrl) {
            try {
              const resp = await fetch(sc.audioUrl);
              const buf = await resp.arrayBuffer();
              audioBuffer = await audioCtx.decodeAudioData(buf);
            } catch {
              audioBuffer = null;
            }
          }

          let imgEl: HTMLImageElement | null = null;
          let videoEl: HTMLVideoElement | null = null;

          if (sc.videoUrl) {
            videoEl = await new Promise<HTMLVideoElement | null>((resolve) => {
              const v = document.createElement('video');
              v.src = sc.videoUrl!;
              v.muted = true;
              v.loop = true;
              v.playsInline = true;
              v.onloadeddata = () => resolve(v);
              v.onerror = () => resolve(null);
            });
          } else if (sc.visualUrl) {
            imgEl = await new Promise<HTMLImageElement | null>((resolve) => {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.onload = () => resolve(img);
              img.onerror = () => resolve(null);
              img.src = sc.visualUrl;
            });
          }

          const durationSec = audioBuffer
            ? Math.max(1.5, audioBuffer.duration)
            : Math.max(2, sc.durationSec || 5);

          return { scene: sc, audioBuffer, imgEl, videoEl, durationSec };
        })
      );

      const canvasStream = canvas.captureStream(30);
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...audioDest.stream.getAudioTracks(),
      ]);

      const mimeCandidates = [
        { mime: 'video/mp4', ext: 'mp4' as const },
        { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' as const },
        { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' as const },
        { mime: 'video/webm', ext: 'webm' as const },
      ];
      const chosen = mimeCandidates.find((c) => MediaRecorder.isTypeSupported(c.mime)) || {
        mime: '',
        ext: 'webm' as const,
      };
      setRenderedExt(chosen.ext);

      const recorder = chosen.mime
        ? new MediaRecorder(combinedStream, { mimeType: chosen.mime, videoBitsPerSecond: 2_500_000 })
        : new MediaRecorder(combinedStream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const recordingDone = new Promise<Blob>((resolve) => {
        recorder.onstop = () => {
          resolve(new Blob(chunks, { type: chosen.mime || 'video/webm' }));
        };
      });

      recorder.start(250);
      const totalMs = prepared.reduce((acc, p) => acc + p.durationSec * 1000, 0);
      let elapsedMs = 0;

      for (let i = 0; i < prepared.length; i++) {
        const item = prepared[i];
        const sceneMs = item.durationSec * 1000;
        const startPerf = performance.now();

        let sourceNode: AudioBufferSourceNode | null = null;
        if (item.audioBuffer) {
          sourceNode = audioCtx.createBufferSource();
          sourceNode.buffer = item.audioBuffer;
          sourceNode.connect(audioDest);
          sourceNode.start();
        }
        if (item.videoEl) {
          item.videoEl.currentTime = 0;
          await item.videoEl.play().catch(() => {});
        }

        await new Promise<void>((resolveScene) => {
          const drawFrame = () => {
            const now = performance.now();
            const localElapsed = now - startPerf;

            // Background
            ctx.fillStyle = '#09090b';
            ctx.fillRect(0, 0, width, height);

            if (item.videoEl && item.videoEl.readyState >= 2) {
              drawCover(ctx, item.videoEl, item.videoEl.videoWidth, item.videoEl.videoHeight, width, height);
            } else if (item.imgEl) {
              drawCover(ctx, item.imgEl, item.imgEl.naturalWidth, item.imgEl.naturalHeight, width, height);
            } else {
              const grad = ctx.createLinearGradient(0, 0, width, height);
              grad.addColorStop(0, '#18181b');
              grad.addColorStop(1, '#27272a');
              ctx.fillStyle = grad;
              ctx.fillRect(0, 0, width, height);
            }

            // Dark gradient overlay for readability
            const overlay = ctx.createLinearGradient(0, 0, 0, height);
            overlay.addColorStop(0, 'rgba(0,0,0,0.45)');
            overlay.addColorStop(0.5, 'rgba(0,0,0,0.12)');
            overlay.addColorStop(1, 'rgba(0,0,0,0.75)');
            ctx.fillStyle = overlay;
            ctx.fillRect(0, 0, width, height);

            // Watermark (obligatoire en offre Free)
            if (isFreePlan || showWatermark) {
              ctx.font = '600 22px sans-serif';
              ctx.fillStyle = 'rgba(255,255,255,0.65)';
              ctx.textAlign = 'right';
              ctx.fillText('CreatorFlow AI', width - 36, 56);
            }

            // Subtitles pill
            const subText = (item.scene.subtitles || '').trim();
            if (subText) {
              ctx.font = 'bold 34px sans-serif';
              ctx.textAlign = 'center';
              const lines = wrapTextLines(ctx, subText, width - 110);
              const lineHeight = 46;
              const boxH = lines.length * lineHeight + 36;
              const boxY = height - 220 - boxH / 2;

              ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
              ctx.beginPath();
              ctx.roundRect(44, boxY, width - 88, boxH, 18);
              ctx.fill();

              ctx.fillStyle = '#ffffff';
              lines.forEach((ln, li) => {
                ctx.fillText(ln, width / 2, boxY + 46 + li * lineHeight);
              });
            }

            const overallPct = Math.min(99, Math.round(((elapsedMs + localElapsed) / totalMs) * 100));
            setRenderProgress(overallPct);

            if (localElapsed >= sceneMs) {
              if (item.videoEl) item.videoEl.pause();
              if (sourceNode) {
                try { sourceNode.stop(); } catch {}
              }
              resolveScene();
              return;
            }
            requestAnimationFrame(drawFrame);
          };
          requestAnimationFrame(drawFrame);
        });

        elapsedMs += sceneMs;
      }

      recorder.stop();
      const videoBlob = await recordingDone;
      await audioCtx.close().catch(() => {});

      const finalUrl = URL.createObjectURL(videoBlob);
      setRenderedVideoBlob(videoBlob);
      setRenderedVideoUrl(finalUrl);
      setYtUploadResult(null);
      setYtUploadError(null);
      setOtherPublishResult(null);

      const autoTitle =
        ytTitle.trim() ||
        (scenes[0]?.subtitles?.trim() || scenes[0]?.name?.trim() || 'Vidéo CreatorFlow AI').slice(0, 95);
      const autoDesc =
        ytDescription.trim() ||
        scenes
          .map((s) => s.narration?.trim())
          .filter(Boolean)
          .join('\n\n')
          .slice(0, 4500);

      setYtTitle(autoTitle);
      setYtDescription(autoDesc);

      void addGeneratedHistoryItem(
        {
          type: 'video',
          title: autoTitle,
          description: autoDesc,
          durationSec: totalDurationSec,
          scenes,
        },
        videoBlob
      ).then((savedItem) => {
        setLastCompiledHistoryId(savedItem.id);
      });

      setRenderProgress(100);
      setIsRendering(false);
      setRenderComplete(true);
    } catch (err: any) {
      setIsRendering(false);
      setRenderError(err?.message || 'Erreur lors de la compilation vidéo.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Studio vidéo & montage
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Lecture continue, import d’images/vidéos/audio et compilation vidéo 9:16 réelle.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handlePlayAll}
            disabled={isRendering}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
              isPlaying && playAllMode
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-600 dark:bg-white dark:text-zinc-900'
                : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            {isPlaying && playAllMode ? 'Arrêter' : `Tout lire (1 ${scenes.length})`}
          </button>
          <button
            type="button"
            onClick={handleGenerateAllVideosFromAudio}
            disabled={isBatchGeneratingVideos || isRendering}
            className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold disabled:opacity-50"
          >
            {isBatchGeneratingVideos ? (batchProgress || 'Génération...') : 'Vidéos depuis audio/script'}
          </button>
          <button
            type="button"
            onClick={handleMergeAllAudio}
            disabled={isMergingAudio}
            className="px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold disabled:opacity-50"
          >
            {isMergingAudio ? 'Assemblage audio...' : 'Coller tout l’audio (.wav)'}
          </button>
          <button
            onClick={handleStartRender}
            disabled={isRendering}
            className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-xs transition-colors disabled:opacity-50 shadow-sm"
          >
            {isRendering ? `Assemblage (${renderProgress}%)` : 'Assembler tout en 1 vidéo — 25 cr.'}
          </button>
        </div>
      </div>

      {mergedAudioUrl && (
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1 flex-1">
            <span className="text-xs font-semibold text-zinc-900 dark:text-white block">
              Piste audio complète assemblée (.wav)
            </span>
            <audio controls src={mergedAudioUrl} className="w-full h-9" />
          </div>
          <a
            href={mergedAudioUrl}
            download="creatorflow-audio-complet.wav"
            className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold shrink-0 text-center"
          >
            Télécharger Audio (.wav)
          </a>
        </div>
      )}

      {renderError && (
        <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 text-sm text-red-700 dark:text-red-400">
          {renderError}
        </div>
      )}

      {isRendering && (
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2">
          <div className="flex items-center justify-between text-sm text-zinc-700 dark:text-zinc-300">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-zinc-900 dark:bg-white animate-pulse" />
              Assemblage réel des scènes, sous-titres et pistes audio en cours...
            </span>
            <span className="font-bold text-zinc-900 dark:text-white">{renderProgress}%</span>
          </div>
          <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
            <div
              className="bg-zinc-900 dark:bg-white h-full transition-all duration-300 rounded-full"
              style={{ width: `${renderProgress}%` }}
            />
          </div>
        </div>
      )}

      {renderComplete && renderedVideoUrl && (
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
            <span className="text-zinc-800 dark:text-zinc-200 font-medium">
              Vidéo 9:16 (720×1280, {renderedExt.toUpperCase()}) compilée avec succès.
            </span>
            <div className="flex items-center gap-2">
              <a
                href={renderedVideoUrl}
                download={`creatorflow-video.${renderedExt}`}
                className="px-3.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-200 dark:hover:bg-zinc-800 text-xs font-semibold transition-colors"
              >
                Télécharger ({renderedExt.toUpperCase()})
              </a>
              <button
                onClick={() => onNavigate('publisher')}
                className="px-4 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold text-xs hover:bg-zinc-800 dark:hover:bg-zinc-100 transition-colors"
              >
                Diffuser maintenant
              </button>
            </div>
          </div>
          <video controls src={renderedVideoUrl} className="max-h-72 mx-auto rounded-xl border border-zinc-200 dark:border-zinc-800 bg-black" />

          {/* Publication directe sur vos réseaux connectés */}
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                  Publier directement sur vos réseaux connectés
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Cette vidéo a été ajoutée à votre historique. Choisissez un compte connecté (YouTube, Facebook, TikTok, etc.) pour la publier immédiatement.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('media-library')}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                >
                  Voir l’historique
                </button>
                <button
                  type="button"
                  onClick={() => void loadConnectedAccounts()}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                >
                  Actualiser
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('social-accounts')}
                  className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800 transition-colors"
                >
                  Gérer les comptes
                </button>
              </div>
            </div>

            {connectedAccounts.length === 0 ? (
              <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs text-zinc-600 dark:text-zinc-400">
                  Aucun compte social connecté pour le moment. Connectez YouTube, Facebook, TikTok ou Bluesky pour publier en un clic.
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('social-accounts')}
                  className="px-3.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-100 transition-colors shrink-0"
                >
                  Connecter un compte
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {connectedAccounts.map((acc) => {
                    const isSelected = acc.id === selectedPublishAccountId;
                    const name = acc.accountName || acc.account_name || acc.platform;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => {
                          setSelectedPublishAccountId(acc.id);
                          setYtUploadError(null);
                          setOtherPublishResult(null);
                        }}
                        className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors flex items-center gap-2 ${
                          isSelected
                            ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                            : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                        }`}
                      >
                        <span className="uppercase text-[10px] opacity-75">{acc.platform}</span>
                        <span>{name}</span>
                      </button>
                    );
                  })}
                </div>

                {selectedPublishAccount && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedPublishAccount.platform === 'youtube' && (
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                          Format de publication YouTube
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setYtFormat('short')}
                            className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                              ytFormat === 'short'
                                ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                                : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            YouTube Shorts
                          </button>
                          <button
                            type="button"
                            onClick={() => setYtFormat('video')}
                            className={`px-3 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                              ytFormat === 'video'
                                ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                                : 'border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            Vidéo complète
                          </button>
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                        Titre de la publication
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={ytTitle}
                        onChange={(e) => setYtTitle(e.target.value)}
                        placeholder="Titre accrocheur..."
                        className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white"
                      />
                    </div>

                    {selectedPublishAccount.platform === 'youtube' && (
                      <div className="grid grid-cols-2 gap-2">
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
                        <div>
                          <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                            Tags (séparés par virgule)
                          </label>
                          <input
                            type="text"
                            value={ytTags}
                            onChange={(e) => setYtTags(e.target.value)}
                            placeholder="IA, Création, Vidéo"
                            className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white"
                          />
                        </div>
                      </div>
                    )}

                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mb-1">
                        Description{' '}
                        {selectedPublishAccount.platform === 'youtube' && ytFormat === 'short'
                          ? '(#Shorts ajouté automatiquement si absent)'
                          : ''}
                      </label>
                      <textarea
                        rows={2}
                        value={ytDescription}
                        onChange={(e) => setYtDescription(e.target.value)}
                        placeholder="Description ou légende de la vidéo..."
                        className="w-full px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white resize-none"
                      />
                    </div>

                    <div className="md:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-zinc-500 dark:text-zinc-400">
                        {selectedPublishAccount.platform === 'youtube'
                          ? ytFormat === 'short'
                            ? 'Envoi direct vers YouTube en format vertical Shorts.'
                            : 'Envoi direct vers YouTube en format vidéo complète.'
                          : `Publication directe vers ${selectedPublishAccount.accountName || selectedPublishAccount.account_name || selectedPublishAccount.platform}.`}
                      </div>
                      <button
                        type="button"
                        disabled={ytUploading || (selectedPublishAccount.platform === 'youtube' && !renderedVideoBlob)}
                        onClick={() =>
                          selectedPublishAccount.platform === 'youtube'
                            ? void handlePublishToYouTube()
                            : void handlePublishToOtherNetwork()
                        }
                        className="px-4 py-2 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-100 disabled:opacity-50 transition-colors"
                      >
                        {ytUploading
                          ? 'Publication en cours...'
                          : selectedPublishAccount.platform === 'youtube'
                          ? ytFormat === 'short'
                            ? 'Envoyer en YouTube Shorts'
                            : 'Envoyer en vidéo complète'
                          : `Publier sur ${selectedPublishAccount.platform.toUpperCase()}`}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {ytUploadError && (
              <div className="p-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300">
                {ytUploadError}
              </div>
            )}

            {otherPublishResult && (
              <div className="p-3.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-800 dark:text-zinc-200 font-medium">
                {otherPublishResult}
              </div>
            )}

            {ytUploadResult && (
              <div className="p-3.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="text-zinc-800 dark:text-zinc-200 font-medium">
                  Vidéo envoyée sur YouTube ({ytUploadResult.format === 'short' ? 'Shorts' : 'Vidéo complète'} — {ytUploadResult.privacyStatus}).
                </div>
                <a
                  href={ytUploadResult.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-100 transition-colors shrink-0"
                >
                  Ouvrir sur YouTube
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Studio Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Storyboard */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Scènes ({scenes.length}){hasCustomAudio ? ' — Studio' : ''}
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-xs text-zinc-400">{totalDurationSec}s</span>
              <button
                type="button"
                onClick={handleAddScene}
                className="px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                + Scène
              </button>
              {hasCustomAudio && (
                <button
                  type="button"
                  onClick={handleClearCustomScenes}
                  className="text-[11px] text-red-500 hover:underline"
                >
                  Réinit.
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {scenes.map((scene, idx) => (
              <div
                key={scene.id}
                onClick={() => {
                  stopPlayback();
                  setActiveSceneIndex(idx);
                }}
                className={`p-4 rounded-xl border cursor-pointer transition-colors ${
                  activeSceneIndex === idx
                    ? 'border-zinc-400 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className={`font-semibold ${activeSceneIndex === idx ? 'text-zinc-900 dark:text-white' : 'text-zinc-600 dark:text-zinc-400'}`}>
                    {scene.name}
                  </span>
                  <span className="text-zinc-400 font-mono">{scene.duration}</span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                  « {scene.narration} »
                </p>
                <div className="flex items-center gap-2 mt-2 text-[10px] text-zinc-400">
                  <span>{scene.audioUrl ? 'Audio prêt' : 'Sans audio'}</span>
                  <span>•</span>
                  <span>{scene.videoUrl ? 'Vidéo importée' : 'Image'}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Video Preview */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative w-64 md:w-72 h-[480px] bg-black rounded-2xl overflow-hidden border border-zinc-800 shadow-2xl flex flex-col justify-between p-4">
            {currentScene.videoUrl ? (
              <video
                ref={previewVideoRef}
                src={currentScene.videoUrl}
                muted
                loop
                playsInline
                className="absolute inset-0 w-full h-full object-cover opacity-85 pointer-events-none"
              />
            ) : (
              <img
                src={currentScene.visualUrl}
                alt="Aperçu de la scène"
                className="absolute inset-0 w-full h-full object-cover opacity-80 pointer-events-none"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between text-xs font-mono text-white">
              <span className="px-2 py-0.5 rounded-md bg-black/70 border border-zinc-700/60">{currentScene.duration}</span>
              <span className="px-2 py-0.5 rounded-md bg-black/70 border border-zinc-700/60 text-[10px]">
                {activeSceneIndex + 1}/{scenes.length} • 9:16
              </span>
            </div>

            <div className="relative z-10 text-center px-2">
              <span className="inline-block px-3 py-1.5 rounded-lg bg-black/90 text-white font-mono font-bold text-xs tracking-wider uppercase border border-zinc-700/60">
                {currentScene.subtitles}
              </span>
            </div>

            <div className="relative z-10 flex items-center justify-between pt-2 border-t border-zinc-700/60">
              <button
                onClick={handleTogglePlayCurrent}
                className="px-3 py-1 rounded-lg bg-white text-zinc-900 font-bold text-xs hover:bg-zinc-200 transition-colors"
              >
                {isPlaying ? 'Pause' : 'Lecture'}
              </button>
              <span className="text-[10px] text-zinc-300">
                {playAllMode && isPlaying
                  ? `Lecture continue (${activeSceneIndex + 1}/${scenes.length})`
                  : currentScene.audioUrl
                    ? 'Audio HD synchro'
                    : 'Aperçu visuel'}
              </span>
            </div>

            {currentScene.audioUrl && (
              <audio
                ref={audioRef}
                src={currentScene.audioUrl}
                onEnded={handleScenePlaybackEnded}
                className="hidden"
              />
            )}
          </div>
        </div>

        {/* Scene Config & Media Import */}
        <div className="lg:col-span-3 space-y-4">
          <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                Paramètres de scène
              </h3>
              {scenes.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteCurrentScene}
                  className="text-[11px] text-red-500 hover:underline"
                >
                  Supprimer
                </button>
              )}
            </div>

            {/* Import Média (Image / Vidéo / Audio) */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Importer un média pour cette scène
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="py-2 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-[11px] font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 transition-colors"
                >
                  + Image
                </button>
                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="py-2 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-[11px] font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 transition-colors"
                >
                  + Vidéo
                </button>
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="py-2 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-[11px] font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 transition-colors"
                >
                  + Audio
                </button>
              </div>
              <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImportImage} />
              <input ref={videoInputRef} type="file" accept="video/*" className="hidden" onChange={handleImportVideo} />
              <input ref={audioInputRef} type="file" accept="audio/*" className="hidden" onChange={handleImportAudio} />
            </div>

            {/* Génération Vidéo IA */}
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Générer vidéo IA
                </label>
                <button
                  type="button"
                  onClick={() => setAiVideoPrompt(currentScene.narration || '')}
                  className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white underline"
                >
                  Depuis script
                </button>
              </div>
              <textarea
                rows={2}
                value={aiVideoPrompt}
                onChange={(e) => setAiVideoPrompt(e.target.value)}
                placeholder="Décrivez la scène vidéo souhaitée..."
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400"
              />
              <div className="flex items-center gap-2">
                <select
                  value={aiVideoDuration}
                  onChange={(e) => setAiVideoDuration(Number(e.target.value))}
                  className="px-2 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
                >
                  <option value={2}>2s</option>
                  <option value={3}>3s</option>
                  <option value={4}>4s</option>
                  <option value={5}>5s</option>
                </select>
                <button
                  type="button"
                  onClick={handleGenerateAiVideo}
                  disabled={isGeneratingAiVideo}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-[11px] font-semibold disabled:opacity-50 transition-colors"
                >
                  {isGeneratingAiVideo ? 'Génération...' : 'Générer clip (20 cr.)'}
                </button>
              </div>
              {aiVideoError && (
                <p className="text-[11px] text-red-600 dark:text-red-400">{aiVideoError}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Texte des sous-titres</label>
              <input
                type="text"
                value={currentScene.subtitles}
                onChange={(e) =>
                  updateScenesList((prev) =>
                    prev.map((sc, idx) => (idx === activeSceneIndex ? { ...sc, subtitles: e.target.value } : sc))
                  )
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Type de transition</label>
              <select
                value={currentScene.transition}
                onChange={(e) =>
                  updateScenesList((prev) =>
                    prev.map((sc, idx) => (idx === activeSceneIndex ? { ...sc, transition: e.target.value } : sc))
                  )
                }
                className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
              >
                <option>Coupe franche</option>
                <option>Fondu enchaîné</option>
                <option>Glissement horizontal</option>
                <option>Fondu au noir</option>
              </select>
            </div>

            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={isFreePlan ? true : showWatermark}
                  disabled={isFreePlan}
                  onChange={(e) => setShowWatermark(e.target.checked)}
                  className="rounded accent-zinc-900 dark:accent-zinc-100"
                />
                <span>Incruster le filigrane de marque</span>
              </label>
              {isFreePlan && (
                <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Offre Free : filigrane obligatoire.{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('billing')}
                    className="underline font-semibold"
                  >
                    Passer Pro
                  </button>
                </p>
              )}
            </div>

            {currentScene.audioUrl && (
              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-1.5">
                <span className="block text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Piste audio de ce segment
                </span>
                <audio controls src={currentScene.audioUrl} className="w-full h-8" />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
