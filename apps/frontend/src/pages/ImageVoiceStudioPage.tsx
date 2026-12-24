import React, { useState, useRef, useEffect } from 'react';
import { apiFetch } from '../lib/api';
import { PageId } from '../components/Sidebar';
import { addGeneratedHistoryItem } from '../lib/generatedHistory';
import {
  VoiceSegmentItem,
  loadVoiceQueue,
  saveVoiceQueue,
  splitTextInto15sSegments,
  appendAudioSceneToVideoStudio,
  loadVideoStudioScenes,
  STUDIO_UPDATED_EVENT,
  WORKSPACE_CHANGED_EVENT,
  getScopedKey,
} from '../lib/studioBridge';

const STUDIO_STORAGE_KEY = 'cf_image_voice_draft';

interface ImageVoiceDraft {
  activeTab?: 'voice' | 'image';
  voiceText?: string;
  exaggeration?: number;
  cfgWeight?: number;
  temperature?: number;
  cloneMode?: boolean;
  generatedAudioUrl?: string | null;
  imagePrompt?: string;
  imageRatio?: string;
  generatedImageUrl?: string | null;
}

function loadStudioDraft(): ImageVoiceDraft {
  try {
    const raw = localStorage.getItem(getScopedKey(STUDIO_STORAGE_KEY));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Conversion DataURL impossible'));
    };
    reader.onerror = () => reject(reader.error || new Error('Erreur lecture audio'));
    reader.readAsDataURL(blob);
  });
}

interface ImageVoiceStudioPageProps {
  onNavigate?: (page: PageId) => void;
  deductCredits: (amount: number) => boolean;
}

export const ImageVoiceStudioPage: React.FC<ImageVoiceStudioPageProps> = ({ onNavigate, deductCredits }) => {
  const initialDraft = useRef<ImageVoiceDraft>(loadStudioDraft()).current;
  const initialQueue = useRef(loadVoiceQueue()).current;
  const [activeTab, setActiveTab] = useState<'voice' | 'image'>(initialDraft.activeTab || 'voice');

  // ── Voice segment queue (15s pipeline) ────────────────────────────────────
  const [segmentQueue, setSegmentQueue] = useState<VoiceSegmentItem[]>(initialQueue.queue);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number>(initialQueue.activeIndex);
  const [videoScenesCount, setVideoScenesCount] = useState<number>(() => loadVideoStudioScenes().length);
  const [confirmNotice, setConfirmNotice] = useState<string | null>(null);

  // ── Voice states ──────────────────────────────────────────────────────────
  const [voiceText, setVoiceText] = useState(() => {
    if (initialDraft.voiceText) return initialDraft.voiceText;
    const seg = initialQueue.queue[initialQueue.activeIndex];
    return seg ? seg.text : '';
  });
  const [exaggeration, setExaggeration] = useState(initialDraft.exaggeration ?? 0.5);
  const [cfgWeight, setCfgWeight] = useState(initialDraft.cfgWeight ?? 0.5);
  const [temperature, setTemperature] = useState(initialDraft.temperature ?? 0.8);
  const [isGeneratingVoice, setIsGeneratingVoice] = useState(false);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState<string | null>(
    initialDraft.generatedAudioUrl && initialDraft.generatedAudioUrl.startsWith('data:')
      ? initialDraft.generatedAudioUrl
      : null
  );
  const [voiceError, setVoiceError] = useState<string | null>(null);

  // Clonage vocal
  const [cloneMode, setCloneMode] = useState(initialDraft.cloneMode ?? false);
  const [voiceFile, setVoiceFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Image states ──────────────────────────────────────────────────────────
  const [imagePrompt, setImagePrompt] = useState(initialDraft.imagePrompt || '');
  const [imageRatio, setImageRatio] = useState(initialDraft.imageRatio || '9:16');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(initialDraft.generatedImageUrl || null);
  const [imageError, setImageError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const safeAudio =
        generatedAudioUrl && generatedAudioUrl.startsWith('data:') && generatedAudioUrl.length < 3_500_000
          ? generatedAudioUrl
          : null;
      localStorage.setItem(
        getScopedKey(STUDIO_STORAGE_KEY),
        JSON.stringify({
          activeTab,
          voiceText,
          exaggeration,
          cfgWeight,
          temperature,
          cloneMode,
          generatedAudioUrl: safeAudio,
          imagePrompt,
          imageRatio,
          generatedImageUrl
        })
      );
    } catch {}
  }, [activeTab, voiceText, exaggeration, cfgWeight, temperature, cloneMode, generatedAudioUrl, imagePrompt, imageRatio, generatedImageUrl]);

  // Synchroniser quand CreateContentPage envoie un nouveau script ou quand VideoStudio est mis à jour
  useEffect(() => {
    const handleStudioSync = () => {
      setVideoScenesCount(loadVideoStudioScenes().length);
      const latest = loadVoiceQueue();
      if (latest.queue.length > 0) {
        setSegmentQueue(latest.queue);
        setActiveSegmentIndex(latest.activeIndex);
        const targetSeg = latest.queue[latest.activeIndex];
        if (targetSeg && !targetSeg.confirmed) {
          setVoiceText(targetSeg.text);
          setGeneratedAudioUrl(null);
          setActiveTab('voice');
          setConfirmNotice(null);
        }
      }
    };
    window.addEventListener(STUDIO_UPDATED_EVENT, handleStudioSync);

    const handleWorkspaceChange = () => {
      const nextDraft = loadStudioDraft();
      const nextQueue = loadVoiceQueue();
      setActiveTab(nextDraft.activeTab || 'voice');
      setSegmentQueue(nextQueue.queue);
      setActiveSegmentIndex(nextQueue.activeIndex);
      setVideoScenesCount(loadVideoStudioScenes().length);
      setVoiceText(
        nextDraft.voiceText ||
          (nextQueue.queue[nextQueue.activeIndex] ? nextQueue.queue[nextQueue.activeIndex].text : '')
      );
      setExaggeration(nextDraft.exaggeration ?? 0.5);
      setCfgWeight(nextDraft.cfgWeight ?? 0.5);
      setTemperature(nextDraft.temperature ?? 0.8);
      setCloneMode(nextDraft.cloneMode ?? false);
      setGeneratedAudioUrl(
        nextDraft.generatedAudioUrl && nextDraft.generatedAudioUrl.startsWith('data:')
          ? nextDraft.generatedAudioUrl
          : null
      );
      setImagePrompt(nextDraft.imagePrompt || '');
      setImageRatio(nextDraft.imageRatio || '9:16');
      setGeneratedImageUrl(nextDraft.generatedImageUrl || null);
      setVoiceError(null);
      setImageError(null);
      setConfirmNotice(null);
    };
    window.addEventListener(WORKSPACE_CHANGED_EVENT, handleWorkspaceChange);

    return () => {
      window.removeEventListener(STUDIO_UPDATED_EVENT, handleStudioSync);
      window.removeEventListener(WORKSPACE_CHANGED_EVENT, handleWorkspaceChange);
    };
  }, []);

  const handleSplitTextIntoSegments = () => {
    setVoiceError(null);
    setConfirmNotice(null);
    const parts = splitTextInto15sSegments(voiceText, 210);
    if (parts.length === 0) {
      setVoiceError('Veuillez saisir un texte avant de le découper en segments de 15s.');
      return;
    }
    setSegmentQueue(parts);
    setActiveSegmentIndex(0);
    saveVoiceQueue(parts, 0);
    setVoiceText(parts[0].text);
    setGeneratedAudioUrl(null);
  };

  const handleSelectSegment = (index: number) => {
    const seg = segmentQueue[index];
    if (!seg) return;
    setActiveSegmentIndex(index);
    setVoiceText(seg.text);
    setGeneratedAudioUrl(seg.audioUrl || null);
    setConfirmNotice(null);
    saveVoiceQueue(segmentQueue, index);
  };

  const handleConfirmAndAddToVideo = () => {
    if (!generatedAudioUrl) return;
    const currentSeg = segmentQueue[activeSegmentIndex];
    const narration = voiceText.trim();

    const updatedScenes = appendAudioSceneToVideoStudio({
      order: currentSeg ? currentSeg.order : videoScenesCount + 1,
      narration,
      subtitle: currentSeg?.subtitle,
      audioUrl: generatedAudioUrl,
    });
    setVideoScenesCount(updatedScenes.length);

    if (segmentQueue.length > 0 && currentSeg) {
      const nextQueue = segmentQueue.map((item, idx) =>
        idx === activeSegmentIndex ? { ...item, confirmed: true, audioUrl: generatedAudioUrl } : item
      );
      const nextIndex = nextQueue.findIndex((item, idx) => idx > activeSegmentIndex && !item.confirmed);

      if (nextIndex !== -1) {
        setSegmentQueue(nextQueue);
        setActiveSegmentIndex(nextIndex);
        saveVoiceQueue(nextQueue, nextIndex);
        setVoiceText(nextQueue[nextIndex].text);
        setGeneratedAudioUrl(null);
        setConfirmNotice(
          `Segment ${currentSeg.order} ajouté au Studio Vidéo. Segment ${nextQueue[nextIndex].order}/${nextQueue.length} chargé, prêt à générer.`
        );
      } else {
        setSegmentQueue(nextQueue);
        saveVoiceQueue(nextQueue, activeSegmentIndex);
        setConfirmNotice(
          `Segment ${currentSeg.order} ajouté au Studio Vidéo. Tous les segments ont été confirmés (${updatedScenes.length} pistes au total).`
        );
      }
    } else {
      setConfirmNotice(`Audio ajouté au Studio Vidéo (${updatedScenes.length} piste(s) prête(s)).`);
    }
  };

  // ── Voice generation ──────────────────────────────────────────────────────

  const handleGenerateVoice = async () => {
    setVoiceError(null);
    if (!voiceText.trim()) {
      setVoiceError('Veuillez saisir le texte à convertir en audio.');
      return;
    }
    if (cloneMode && !voiceFile) {
      setVoiceError('Veuillez charger un fichier audio de référence pour le clonage vocal.');
      return;
    }
    if (!deductCredits(8)) {
      setVoiceError('Crédits insuffisants pour la synthèse vocale (8 crédits requis).');
      return;
    }

    setIsGeneratingVoice(true);
    if (generatedAudioUrl) {
      if (generatedAudioUrl.startsWith('blob:')) {
        URL.revokeObjectURL(generatedAudioUrl);
      }
      setGeneratedAudioUrl(null);
    }

    try {
      let res: Response;

      if (cloneMode && voiceFile) {
        // Clonage vocal — multipart/form-data
        const form = new FormData();
        form.append('text', voiceText.trim());
        form.append('exaggeration', String(exaggeration));
        form.append('cfg_weight', String(cfgWeight));
        form.append('temperature', String(temperature));
        form.append('voice_file', voiceFile);

        res = await apiFetch('/api/voice/clone', {
          method: 'POST',
          body: form
        });
      } else {
        // Synthèse standard
        res = await apiFetch('/api/voice/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: voiceText.trim(),
            exaggeration,
            cfg_weight: cfgWeight,
            temperature
          })
        });
      }

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({})) as Record<string, string>;
        setVoiceError(errJson.error || `Erreur serveur (${res.status}).`);
        return;
      }

      // Chatterbox retourne un WAV binaire directement — conversion en DataURL pour persistance localStorage
      const blob = await res.blob();
      const trimmedText = voiceText.trim();
      void addGeneratedHistoryItem(
        {
          type: 'audio',
          title: trimmedText.slice(0, 65) || 'Audio voix off',
          description: trimmedText,
          durationSec: Math.min(15, Math.max(3, Math.round(trimmedText.length / 14))),
        },
        blob
      );
      if (blob.size <= 2_500_000) {
        const dataUrl = await blobToDataUrl(blob);
        setGeneratedAudioUrl(dataUrl);
      } else {
        const url = URL.createObjectURL(blob);
        setGeneratedAudioUrl(url);
      }

    } catch {
      setVoiceError('Impossible de joindre le service de synthèse vocale. Veuillez réessayer dans un instant.');
    } finally {
      setIsGeneratingVoice(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setVoiceFile(file);
    setVoiceError(null);
  };

  // ── Image generation ──────────────────────────────────────────────────────

  const handleGenerateImage = async () => {
    setImageError(null);
    if (!imagePrompt.trim()) {
      setImageError('Veuillez saisir une description (prompt) pour générer le visuel.');
      return;
    }
    if (!deductCredits(12)) {
      setImageError('Crédits insuffisants pour la génération de visuel (12 crédits requis).');
      return;
    }

    setIsGeneratingImage(true);
    setGeneratedImageUrl(null);

    try {
      const res = await apiFetch('/api/image/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: imagePrompt.trim(), ratio: imageRatio })
      });

      const json = await res.json().catch(() => ({})) as Record<string, any>;
      if (!res.ok) {
        setImageError(json.error || `Erreur serveur (${res.status}).`);
        return;
      }

      if (json?.data?.url) {
        setGeneratedImageUrl(json.data.url);
      } else {
        setImageError('Aucune image retournée par le serveur.');
      }
    } catch {
      setImageError('Impossible de joindre le service de génération de visuels. Veuillez réessayer.');
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Studio audio & visuels
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Synthèse vocale HD et génération de visuels.
          </p>
        </div>

        <div className="flex gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/60 self-start sm:self-auto">
          {[
            { id: 'voice', label: 'Texte vers Audio' },
            { id: 'image', label: 'Studio visuels' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as 'voice' | 'image')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Voice Studio ─────────────────────────────────────────────────── */}
      {activeTab === 'voice' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 rounded-2xl">

            {voiceError && (
              <div className="p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300">
                {voiceError}
              </div>
            )}

            {confirmNotice && (
              <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-xs text-zinc-800 dark:text-zinc-200 flex items-center justify-between gap-2">
                <span>{confirmNotice}</span>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('video-studio')}
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 text-white text-[11px] font-semibold shrink-0 hover:opacity-90"
                  >
                    Voir Studio Vidéo
                  </button>
                )}
              </div>
            )}

            {segmentQueue.length > 0 && (
              <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-900 dark:text-white">
                    File de segments 15s ({segmentQueue.filter((s) => s.confirmed).length}/{segmentQueue.length} confirmés)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSegmentQueue([]);
                      setActiveSegmentIndex(0);
                      saveVoiceQueue([], 0);
                    }}
                    className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                  >
                    Effacer la file
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {segmentQueue.map((seg, idx) => (
                    <button
                      key={seg.id}
                      type="button"
                      onClick={() => handleSelectSegment(idx)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                        idx === activeSegmentIndex
                          ? 'border-zinc-400 dark:border-zinc-600 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                          : seg.confirmed
                            ? 'border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200'
                            : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      Seg. {seg.order}{seg.confirmed ? ' (Ajouté)' : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Texte à convertir en audio {segmentQueue.length > 0 ? `(Segment ${activeSegmentIndex + 1}/${segmentQueue.length})` : ''}
                </label>
                {voiceText.length > 210 && (
                  <button
                    type="button"
                    onClick={handleSplitTextIntoSegments}
                    className="text-[11px] font-semibold text-zinc-900 dark:text-white underline hover:opacity-80"
                  >
                    Découper en segments de 15s
                  </button>
                )}
              </div>
              <textarea
                rows={5}
                value={voiceText}
                onChange={(e) => setVoiceText(e.target.value)}
                placeholder="Saisissez le texte de votre narration ou voix-off (ou collez un long script puis cliquez sur Découper en segments de 15s)..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors leading-relaxed"
              />
              <div className="flex justify-between text-xs text-zinc-400 mt-1.5">
                <span>
                  {voiceText.length} caractères (~{Math.max(1, Math.round(voiceText.length / 14))}s)
                  {voiceText.length > 230 ? ' — texte long : découpage en 15s recommandé' : ''}
                </span>
                <span className="font-medium">Coût : 8 crédits</span>
              </div>
            </div>

            {/* Paramètres Chatterbox */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Expressivité ({exaggeration.toFixed(1)})
                </label>
                <input
                  type="range" min="0" max="1" step="0.05"
                  value={exaggeration}
                  onChange={(e) => setExaggeration(parseFloat(e.target.value))}
                  className="w-full accent-zinc-900 dark:accent-zinc-100 mt-2"
                />
                <div className="flex justify-between text-[11px] text-zinc-400 mt-1">
                  <span>Neutre</span><span>Expressif</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Guidance ({cfgWeight.toFixed(1)})
                </label>
                <input
                  type="range" min="0" max="1" step="0.05"
                  value={cfgWeight}
                  onChange={(e) => setCfgWeight(parseFloat(e.target.value))}
                  className="w-full accent-zinc-900 dark:accent-zinc-100 mt-2"
                />
                <div className="flex justify-between text-[11px] text-zinc-400 mt-1">
                  <span>Libre</span><span>Guidé</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Variété ({temperature.toFixed(1)})
                </label>
                <input
                  type="range" min="0.1" max="1.5" step="0.05"
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full accent-zinc-900 dark:accent-zinc-100 mt-2"
                />
                <div className="flex justify-between text-[11px] text-zinc-400 mt-1">
                  <span>Stable</span><span>Créatif</span>
                </div>
              </div>
            </div>

            {/* Clonage vocal */}
            <div className="border border-zinc-200 dark:border-zinc-700 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">Clonage vocal</p>
                  <p className="text-[11px] text-zinc-400 dark:text-zinc-500 mt-0.5">
                    Importez un extrait audio (5–15 sec) pour cloner une voix.
                  </p>
                </div>
                <button
                  onClick={() => { setCloneMode(!cloneMode); setVoiceFile(null); }}
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    cloneMode ? 'bg-zinc-900 dark:bg-white' : 'bg-zinc-300 dark:bg-zinc-600'
                  }`}
                >
                  <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white dark:bg-zinc-900 shadow transform transition-transform ${
                    cloneMode ? 'translate-x-4' : 'translate-x-0.5'
                  }`} />
                </button>
              </div>

              {cloneMode && (
                <div
                  className="border-2 border-dashed border-zinc-300 dark:border-zinc-600 rounded-xl p-4 text-center cursor-pointer hover:border-zinc-500 dark:hover:border-zinc-400 transition-colors"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  {voiceFile ? (
                    <div>
                      <p className="text-xs font-medium text-zinc-900 dark:text-white">{voiceFile.name}</p>
                      <p className="text-[11px] text-zinc-400 mt-0.5">{(voiceFile.size / 1024).toFixed(0)} KB</p>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-400 dark:text-zinc-500">
                      Cliquez pour charger un fichier audio (WAV, MP3, M4A...)
                    </p>
                  )}
                </div>
              )}
            </div>

            <button
              onClick={handleGenerateVoice}
              disabled={isGeneratingVoice}
              className="w-full py-2.5 rounded-xl studio-accent-bg hover:opacity-90 text-white font-semibold text-xs transition-opacity disabled:opacity-50 shadow-sm"
            >
              {isGeneratingVoice
                ? 'Synthèse vocale en cours... (peut prendre 15–60s)'
                : cloneMode
                  ? 'Cloner la voix & synthétiser — 8 crédits'
                  : 'Synthétiser la voix — 8 crédits'}
            </button>
          </div>

          {/* Lecteur */}
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Lecteur & téléchargement
            </h3>

            {generatedAudioUrl ? (
              <div className="space-y-3">
                <audio controls src={generatedAudioUrl} className="w-full" />
                <button
                  type="button"
                  onClick={handleConfirmAndAddToVideo}
                  className="w-full py-2.5 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold transition-colors shadow-xs"
                >
                  {segmentQueue.length > 0 && activeSegmentIndex < segmentQueue.length - 1
                    ? 'Confirmer, ajouter au Studio Vidéo & suivant'
                    : 'Confirmer et ajouter au Studio Vidéo'}
                </button>
                <a
                  href={generatedAudioUrl}
                  download="narration-studio.wav"
                  className="block w-full py-2 text-center rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:border-zinc-900 dark:hover:border-zinc-600 text-xs font-medium transition-colors"
                >
                  Télécharger le fichier WAV
                </a>
              </div>
            ) : (
              <div className="p-10 text-center rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700">
                <p className="text-xs text-zinc-400 dark:text-zinc-500">Le lecteur audio apparaîtra ici après génération.</p>
              </div>
            )}

            {videoScenesCount > 0 && onNavigate && (
              <button
                type="button"
                onClick={() => onNavigate('video-studio')}
                className="w-full py-2 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
              >
                Ouvrir le Studio Vidéo ({videoScenesCount} piste{videoScenesCount > 1 ? 's' : ''})
              </button>
            )}

            <div className="border-t border-zinc-100 dark:border-zinc-800 pt-3 space-y-1.5">
              <p className="text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">Moteur Vocal HD</p>
              <p className="text-[11px] text-zinc-400 dark:text-zinc-500">Synthèse vocale haute fidélité et clonage vocal sécurisé.</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Image Studio ──────────────────────────────────────────────────── */}
      {activeTab === 'image' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 rounded-2xl">
            {imageError && (
              <div className="p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300">
                {imageError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Description du visuel (prompt)
              </label>
              <textarea
                rows={4}
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder="Décrivez précisément l'image ou miniature à générer..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">Format / ratio</label>
              <div className="grid grid-cols-3 gap-3">
                {['9:16', '16:9', '1:1'].map((r) => (
                  <button
                    key={r}
                    onClick={() => setImageRatio(r)}
                    className={`py-2 rounded-xl border text-xs font-semibold text-center transition-all ${
                      imageRatio === r
                        ? 'border-zinc-400 dark:border-zinc-600 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 shadow-sm'
                        : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-900 dark:hover:border-zinc-600 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleGenerateImage}
              disabled={isGeneratingImage}
              className="w-full py-2.5 rounded-xl studio-accent-bg hover:opacity-90 text-white font-semibold text-xs transition-opacity disabled:opacity-50 shadow-sm"
            >
              {isGeneratingImage ? 'Génération du visuel en cours...' : 'Générer le visuel HD — 12 crédits'}
            </button>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Aperçu du rendu</h3>
            {generatedImageUrl ? (
              <div className="space-y-3">
                <div className="rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 max-h-64 flex justify-center bg-zinc-100 dark:bg-zinc-800">
                  <img src={generatedImageUrl} alt="Visuel généré" className="object-cover w-full h-full" />
                </div>
                <a
                  href={generatedImageUrl}
                  download="visuel_genere.png"
                  target="_blank"
                  rel="noreferrer"
                  className="block w-full py-2 text-center rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:border-zinc-900 dark:hover:border-zinc-600 text-xs font-medium transition-colors"
                >
                  Télécharger l'image
                </a>
              </div>
            ) : (
              <div className="p-10 text-center rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700">
                <p className="text-xs text-zinc-400 dark:text-zinc-500">Le rendu visuel apparaîtra ici.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
