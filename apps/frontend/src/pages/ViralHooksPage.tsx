import React, { useState, useEffect, useRef } from 'react';
import { PageId } from '../components/Sidebar';
import { apiFetch } from '../lib/api';
import { getScopedKey, WORKSPACE_CHANGED_EVENT } from '../lib/studioBridge';

interface HookItem {
  id: number;
  angle: string;
  hook: string;
  title: string;
  thumbnailIdea: string;
  retentionScore: number;
}

interface ViralHooksPageProps {
  onNavigate: (page: PageId) => void;
  deductCredits: (amount: number, desc?: string, reason?: string) => boolean;
}

const DRAFT_KEY = 'cf_viral_hooks_draft';

function loadHooksDraft(): { topic?: string; platform?: string; tone?: string; hooks?: HookItem[] } {
  try {
    const raw = localStorage.getItem(getScopedKey(DRAFT_KEY));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export const ViralHooksPage: React.FC<ViralHooksPageProps> = ({ onNavigate, deductCredits }) => {
  const initial = useRef(loadHooksDraft()).current;
  const [topic, setTopic] = useState(initial.topic || '');
  const [platform, setPlatform] = useState(initial.platform || 'TikTok / Reels / Shorts');
  const [tone, setTone] = useState(initial.tone || 'Percutant et curieux');
  const [hooks, setHooks] = useState<HookItem[]>(initial.hooks || []);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(getScopedKey(DRAFT_KEY), JSON.stringify({ topic, platform, tone, hooks }));
    } catch {}
  }, [topic, platform, tone, hooks]);

  useEffect(() => {
    const onWsChange = () => {
      const next = loadHooksDraft();
      setTopic(next.topic || '');
      setPlatform(next.platform || 'TikTok / Reels / Shorts');
      setTone(next.tone || 'Percutant et curieux');
      setHooks(next.hooks || []);
      setErrorMsg(null);
    };
    window.addEventListener(WORKSPACE_CHANGED_EVENT, onWsChange);
    return () => window.removeEventListener(WORKSPACE_CHANGED_EVENT, onWsChange);
  }, []);

  const handleGenerate = async () => {
    setErrorMsg(null);
    if (!topic.trim()) {
      setErrorMsg('Saisissez votre sujet ou idée vidéo.');
      return;
    }
    if (!deductCredits(8, 'Génération de 8 Hooks Viraux', 'Hooks & Titres')) {
      setErrorMsg('Crédits insuffisants (8 crédits requis).');
      return;
    }

    setIsGenerating(true);
    try {
      const res = await apiFetch('/api/generation/hooks', {
        method: 'POST',
        body: JSON.stringify({ topic: topic.trim(), platform, tone }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(json?.data)) {
        setErrorMsg(json?.error || 'Impossible de générer les accroches.');
        return;
      }
      setHooks(json.data);
    } catch {
      setErrorMsg('Impossible de joindre le service de génération.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUseInScript = (item: HookItem) => {
    try {
      const key = getScopedKey('cf_create_content_draft');
      const existing = JSON.parse(localStorage.getItem(key) || '{}');
      localStorage.setItem(
        key,
        JSON.stringify({
          ...existing,
          title: item.title,
          brief: `Accroche 0-3s : ${item.hook}\nAngle : ${item.angle}\nConcept visuel d'ouverture : ${item.thumbnailIdea}`,
        })
      );
      window.dispatchEvent(new CustomEvent(WORKSPACE_CHANGED_EVENT));
    } catch {}
    onNavigate('create-content');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Hooks & Titres Viraux
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Générez 8 accroches (0-3 secondes), titres à fort taux de clic et idées de miniatures.
          </p>
        </div>
        <span className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-600 dark:text-zinc-300 self-start sm:self-auto">
          Coût : 8 crédits
        </span>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-1">
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Plateforme cible
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
            >
              <option>TikTok / Reels / Shorts</option>
              <option>YouTube Long Format</option>
              <option>LinkedIn Vidéo</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Ton psychologique
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
            >
              <option>Percutant et curieux</option>
              <option>Contre-intuitif et provocateur</option>
              <option>Éducatif et autoritaire</option>
              <option>Storytelling immersif</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
            Sujet de votre vidéo
          </label>
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Ex : Comment automatiser son montage vidéo en 10 minutes"
            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold disabled:opacity-50"
          >
            {isGenerating ? 'Génération des hooks...' : 'Générer 8 Hooks Viraux (8 cr.)'}
          </button>
        </div>
      </div>

      {hooks.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {hooks.map((item) => (
            <div
              key={item.id}
              className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between space-y-3 text-xs shadow-xs"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 font-semibold text-zinc-700 dark:text-zinc-300">
                    {item.angle}
                  </span>
                  <span className="font-bold text-zinc-700 dark:text-zinc-300">
                    Rétention {item.retentionScore}/100
                  </span>
                </div>

                <div>
                  <span className="block text-[11px] font-semibold text-zinc-400 mb-0.5">Titre CTR</span>
                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white">{item.title}</h3>
                </div>

                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/80 dark:border-zinc-700/60">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-0.5">
                    Accroche (0-3s)
                  </span>
                  <p className="text-zinc-900 dark:text-zinc-100 font-medium leading-relaxed">
                    « {item.hook} »
                  </p>
                </div>

                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  <strong className="text-zinc-700 dark:text-zinc-300">Visuel miniature :</strong> {item.thumbnailIdea}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`${item.title}\n${item.hook}`);
                    setCopiedId(item.id);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800"
                >
                  {copiedId === item.id ? 'Copié' : 'Copier'}
                </button>
                <button
                  type="button"
                  onClick={() => handleUseInScript(item)}
                  className="flex-1 py-2 px-3 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold"
                >
                  Transformer en script
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
