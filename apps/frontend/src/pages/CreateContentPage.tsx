import React, { useState, useRef, useEffect, useMemo } from 'react';
import { apiFetch } from '../lib/api';
import { PostFormat } from '@creatorflow/shared';
import { PageId } from '../components/Sidebar';
import { loadBrandSettings } from '../lib/brandTheme';
import {
  splitTextInto15sSegments,
  saveVoiceQueue,
  STUDIO_UPDATED_EVENT,
  WORKSPACE_CHANGED_EVENT,
  getScopedKey,
  VoiceSegmentItem,
} from '../lib/studioBridge';

const DRAFT_STORAGE_KEY = 'cf_create_content_draft';

interface CreateContentDraft {
  title?: string;
  brief?: string;
  audience?: string;
  objective?: string;
  duration?: number;
  selectedFormats?: PostFormat[];
  generatedOutput?: any | null;
}

function loadDraft(): CreateContentDraft {
  try {
    const raw = localStorage.getItem(getScopedKey(DRAFT_STORAGE_KEY));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

interface CreateContentPageProps {
  onNavigate: (page: PageId) => void;
  deductCredits: (amount: number) => boolean;
}

export const CreateContentPage: React.FC<CreateContentPageProps> = ({ onNavigate, deductCredits }) => {
  const initialDraft = useRef<CreateContentDraft>(loadDraft()).current;
  const [title, setTitle] = useState(initialDraft.title || '');
  const [brief, setBrief] = useState(initialDraft.brief || '');
  const [audience, setAudience] = useState(initialDraft.audience || '');
  const [objective, setObjective] = useState(initialDraft.objective || 'engagement');
  const [duration, setDuration] = useState(initialDraft.duration || 60);
  const [selectedFormats, setSelectedFormats] = useState<PostFormat[]>(
    initialDraft.selectedFormats && initialDraft.selectedFormats.length > 0 ? initialDraft.selectedFormats : ['9:16']
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedOutput, setGeneratedOutput] = useState<any | null>(initialDraft.generatedOutput || null);
  const [copiedScript, setCopiedScript] = useState(false);
  const [copiedSegId, setCopiedSegId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const audioSegments = useMemo<VoiceSegmentItem[]>(() => {
    if (!generatedOutput?.scenes) return [];
    const list: VoiceSegmentItem[] = [];
    let counter = 1;
    for (const sc of generatedOutput.scenes) {
      const parts = splitTextInto15sSegments(sc.hook || '', 210);
      for (const part of parts) {
        list.push({
          ...part,
          id: `seg-${sc.order}-${counter}`,
          order: counter++,
          subtitle: sc.subtitles || undefined,
        });
      }
    }
    return list;
  }, [generatedOutput]);

  useEffect(() => {
    try {
      localStorage.setItem(
        getScopedKey(DRAFT_STORAGE_KEY),
        JSON.stringify({
          title,
          brief,
          audience,
          objective,
          duration,
          selectedFormats,
          generatedOutput
        })
      );
    } catch {}
  }, [title, brief, audience, objective, duration, selectedFormats, generatedOutput]);

  // Recharger les données isolées lors du changement de studio
  useEffect(() => {
    const handleWorkspaceChange = () => {
      const next = loadDraft();
      setTitle(next.title || '');
      setBrief(next.brief || '');
      setAudience(next.audience || '');
      setObjective(next.objective || 'engagement');
      setDuration(next.duration || 60);
      setSelectedFormats(
        next.selectedFormats && next.selectedFormats.length > 0 ? next.selectedFormats : ['9:16']
      );
      setGeneratedOutput(next.generatedOutput || null);
      setErrorMsg(null);
    };
    window.addEventListener(WORKSPACE_CHANGED_EVENT, handleWorkspaceChange);
    return () => window.removeEventListener(WORKSPACE_CHANGED_EVENT, handleWorkspaceChange);
  }, []);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const estimatedCredits = 15;

  const toggleFormat = (fmt: PostFormat) => {
    if (selectedFormats.includes(fmt)) {
      if (selectedFormats.length > 1) {
        setSelectedFormats(selectedFormats.filter((f) => f !== fmt));
      }
    } else {
      setSelectedFormats([...selectedFormats, fmt]);
    }
  };

  const handleGenerate = async () => {
    setErrorMsg(null);

    if (!title.trim() || !brief.trim()) {
      setErrorMsg('Veuillez renseigner un titre et un brief avant de lancer la génération.');
      return;
    }

    if (!deductCredits(estimatedCredits)) {
      setErrorMsg('Solde insuffisant. Veuillez recharger vos crédits dans la section Abonnement.');
      return;
    }

    setIsGenerating(true);

    const brandSettings = loadBrandSettings();

    try {
      const res = await apiFetch('/api/generation/script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          brief: brief.trim(),
          audience: audience.trim() || 'Créateurs de contenu et professionnels',
          objective,
          duration,
          brandTone: brandSettings.tone,
          forbiddenWords: brandSettings.forbiddenWords
        })
      });

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        setErrorMsg(json?.error || `Erreur serveur (${res.status}) lors de la génération du script.`);
        setIsGenerating(false);
        return;
      }

      if (json?.data?.scenes) {
        setGeneratedOutput({
          provider: 'CreatorFlow IA',
          scenes: json.data.scenes.map((s: any) => ({
            order: s.order,
            time: s.timeRange,
            hook: s.narrationScript,
            visual: s.visualDescription,
            subtitles: s.onScreenText
          })),
          variants: (json.data.variants || []).map((v: any) => ({
            platform: (v.platform || '').toUpperCase(),
            title: v.title,
            tags: v.hashtags?.join(' ') || ''
          }))
        });
        setIsGenerating(false);
        setTimeout(() => {
          resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 150);
        return;
      }

      setErrorMsg('Réponse inattendue du serveur de génération.');
    } catch {
      setErrorMsg('Impossible de joindre le service de génération. Veuillez réessayer dans un instant.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyFullScript = () => {
    if (!generatedOutput) return;
    const fullText = generatedOutput.scenes
      .map((s: any) => `[${s.time} - Scène ${s.order}]\nVoix : ${s.hook}\nVisuel : ${s.visual}\nTexte écran : ${s.subtitles}\n`)
      .join('\n');
    navigator.clipboard.writeText(fullText);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const handleCopySegment = (seg: VoiceSegmentItem) => {
    navigator.clipboard.writeText(seg.text);
    setCopiedSegId(seg.id);
    setTimeout(() => setCopiedSegId(null), 1800);
  };

  const handleSendToVoiceStudio = () => {
    if (audioSegments.length === 0) return;
    saveVoiceQueue(audioSegments, 0);
    window.dispatchEvent(new CustomEvent(STUDIO_UPDATED_EVENT));
    onNavigate('image-voice-studio');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Générateur de scripts vidéo
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Définissez votre idée : l’IA rédige l’accroche (0-3s), la voix-off et le découpage en scènes.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 font-medium">
            {selectedFormats.length} format{selectedFormats.length > 1 ? 's' : ''} sélectionné{selectedFormats.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-200 text-xs flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-500 hover:text-red-700 dark:hover:text-red-100 font-semibold shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Grid Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 md:p-6 rounded-2xl shadow-xs">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Titre ou sujet principal de la vidéo
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex : Comment structurer sa production vidéo en 2026"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Brief ou points clés à aborder
            </label>
            <textarea
              rows={4}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="Décrivez en 2 ou 3 phrases l’idée centrale, le message fort ou la démonstration..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Audience cible
              </label>
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                placeholder="Ex : Créateurs indépendants, PME"
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Objectif de communication
              </label>
              <select
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
              >
                <option value="engagement">Maximiser l’engagement & rétention</option>
                <option value="conversion">Conversion / Appel à l’action</option>
                <option value="awareness">Notoriété / Portée maximale</option>
                <option value="education">Pédagogie & Valeur ajoutée</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Durée cible de la vidéo
              </label>
              <span className="text-xs text-zinc-900 dark:text-white font-semibold">{duration} secondes</span>
            </div>
            <input
              type="range"
              min={15}
              max={120}
              step={15}
              value={duration}
              onChange={(e) => setDuration(parseInt(e.target.value, 10))}
              className="w-full accent-zinc-900 dark:accent-zinc-100 bg-zinc-200 dark:bg-zinc-800 h-1.5 rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
              <span>15s (Court)</span>
              <span>30s (Impact)</span>
              <span>60s (Standard)</span>
              <span>90s (Approfondi)</span>
              <span>120s</span>
            </div>
          </div>

          {/* Formats Selection */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
              Formats à décliner automatiquement
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                { id: '9:16' as PostFormat, label: '9:16 Vertical', desc: 'Shorts, TikTok, Reels' },
                { id: '16:9' as PostFormat, label: '16:9 Horizontal', desc: 'YouTube Standard, Web' },
                { id: '1:1' as PostFormat, label: '1:1 Carré', desc: 'LinkedIn, Carrousel' },
              ].map((fmt) => {
                const active = selectedFormats.includes(fmt.id);
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => toggleFormat(fmt.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-zinc-400 dark:border-zinc-600 bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white font-medium'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <span className="block text-xs font-semibold text-zinc-900 dark:text-white">{fmt.label}</span>
                    <span className="block text-[11px] mt-0.5 text-zinc-500 dark:text-zinc-400">{fmt.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action bar */}
          <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">
              Coût estimé : <strong className="text-zinc-900 dark:text-white font-semibold">{estimatedCredits} crédits</strong>
            </span>
            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 font-semibold text-xs transition-colors disabled:opacity-50 shadow-xs"
            >
              {isGenerating ? 'Génération du script en cours...' : 'Générer le script avec l’IA'}
            </button>
          </div>
        </div>

        {/* Rules side console */}
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs shadow-xs">
            <h3 className="font-semibold text-xs uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Directives actives
            </h3>
            <div className="space-y-2 text-zinc-700 dark:text-zinc-300">
              <p><span className="text-zinc-400">Ton :</span> Direct et professionnel</p>
              <p><span className="text-zinc-400">Langue :</span> Français standard</p>
              <p><span className="text-zinc-400">Moteur :</span> CreatorFlow IA Studio</p>
            </div>
            <button
              onClick={() => onNavigate('brand-studio')}
              className="text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:underline block pt-2 text-xs font-medium"
            >
              Modifier la charte éditoriale
            </button>
          </div>
        </div>
      </div>

      {/* Generated Output */}
      {generatedOutput && (
        <div ref={resultsRef} className="space-y-6 pt-6 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                  Script prêt pour production ({duration}s)
                </h2>
                {generatedOutput.provider && (
                  <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-[10px] text-zinc-600 dark:text-zinc-300">
                    {generatedOutput.provider}
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Rythme calibré pour votre durée cible.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleCopyFullScript}
                className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition-colors shadow-xs"
              >
                {copiedScript ? 'Copié dans le presse-papier' : 'Copier tout le script'}
              </button>
              <button
                onClick={handleSendToVoiceStudio}
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 text-xs font-semibold transition-colors shadow-xs"
              >
                Générer les audios (segments 15s)
              </button>
              <button
                onClick={() => onNavigate('video-studio')}
                className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition-colors shadow-xs"
              >
                Studio Vidéo
              </button>
            </div>
          </div>

          {audioSegments.length > 0 && (
            <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-white uppercase tracking-wider">
                    Découpage voix-off par segments de 15s ({audioSegments.length} segments)
                  </h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Le moteur vocal génère jusqu’à ~15s par piste. Copiez un segment ou lancez la génération guidée dans le Studio Audio.
                  </p>
                </div>
                <button
                  onClick={handleSendToVoiceStudio}
                  className="px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[11px] font-semibold self-start sm:self-auto"
                >
                  Ouvrir le pipeline 15s
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {audioSegments.map((seg) => (
                  <div
                    key={seg.id}
                    className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200/80 dark:border-zinc-700 flex flex-col justify-between gap-2"
                  >
                    <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                        Segment {seg.order} (~{Math.max(3, Math.round(seg.text.length / 14))}s)
                      </span>
                      <span>{seg.text.length} car.</span>
                    </div>
                    <p className="text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed">
                      {seg.text}
                    </p>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleCopySegment(seg)}
                        className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors"
                      >
                        {copiedSegId === seg.id ? 'Copié' : 'Copier ce segment'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3 shadow-xs">
            <div className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Texte intégral voix-off (narration continue)
            </div>
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 text-xs text-zinc-900 dark:text-zinc-100 leading-relaxed">
              {generatedOutput.scenes.map((s: any) => s.hook).join(' ')}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {generatedOutput.scenes.map((sc: any) => (
              <div
                key={sc.order}
                className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between space-y-3 shadow-xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="text-zinc-900 dark:text-white font-semibold">Scène #{sc.order}</span>
                    <span className="text-zinc-400 text-xs">{sc.time}</span>
                  </div>
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed italic">« {sc.hook} »</p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-2.5 bg-zinc-50 dark:bg-zinc-800 p-2.5 rounded-xl border border-zinc-100 dark:border-zinc-700">
                    Direction visuelle : {sc.visual}
                  </p>
                </div>

                <div>
                  <div className="text-[11px] text-zinc-600 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-800 px-2.5 py-1.5 rounded-xl border border-zinc-100 dark:border-zinc-700">
                    Texte à l’écran : <strong className="text-zinc-900 dark:text-white font-medium">{sc.subtitles}</strong>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {generatedOutput.variants?.length > 0 && (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                  Adaptations multi-plateformes
                </h3>
                <button
                  onClick={() => onNavigate('publisher')}
                  className="text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
                >
                  Ouvrir la distribution
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {generatedOutput.variants.map((v: any, i: number) => (
                  <div key={i} className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-800 text-xs">
                    <span className="font-semibold text-zinc-900 dark:text-white block">{v.platform}</span>
                    <p className="text-zinc-700 dark:text-zinc-300 mt-1 line-clamp-2 leading-relaxed">{v.title}</p>
                    <p className="text-[10px] text-zinc-400 mt-2">{v.tags}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
