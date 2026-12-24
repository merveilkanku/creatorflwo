import React, { useState, useEffect, useRef } from 'react';
import { PageId } from '../components/Sidebar';
import { apiFetch } from '../lib/api';
import {
  getScopedKey,
  WORKSPACE_CHANGED_EVENT,
  saveVideoStudioScenes,
  saveVoiceQueue,
  splitTextInto15sSegments,
  STUDIO_UPDATED_EVENT,
  StudioAudioScene,
} from '../lib/studioBridge';

interface ShortFilmScene {
  order: number;
  act: string;
  timeRange: string;
  location: string;
  cameraShot: string;
  visualDescription: string;
  narrationOrDialogue: string;
  soundDesign: string;
  onScreenText?: string;
}

interface ShortFilmResult {
  title: string;
  genre: string;
  aspectRatio: string;
  durationMinutes: number;
  logline: string;
  synopsis: string;
  characters: Array<{ name: string; role: string; description: string }>;
  scenes: ShortFilmScene[];
}

interface ShortFilmDraft {
  title?: string;
  pitch?: string;
  genre?: string;
  durationMinutes?: number;
  visualStyle?: string;
  aspectRatio?: string;
  result?: ShortFilmResult | null;
}

const DRAFT_KEY = 'cf_short_film_draft';

function loadShortFilmDraft(): ShortFilmDraft {
  try {
    const raw = localStorage.getItem(getScopedKey(DRAFT_KEY));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

const GENRES = ['Drame', 'Science-Fiction', 'Thriller', 'Comédie', 'Documentaire', 'Animation'];
const STYLES = [
  'Cinématographique réaliste, lumière naturelle',
  'Néon futuriste nocturne, fort contraste',
  'Esthétique argentique 35mm, tons chauds',
  'Style documentaire immersif, caméra épaule',
];

interface ShortFilmPageProps {
  onNavigate: (page: PageId) => void;
  deductCredits: (amount: number, desc?: string, reason?: string) => boolean;
}

export const ShortFilmPage: React.FC<ShortFilmPageProps> = ({ onNavigate, deductCredits }) => {
  const initial = useRef<ShortFilmDraft>(loadShortFilmDraft()).current;
  const [title, setTitle] = useState(initial.title || '');
  const [pitch, setPitch] = useState(initial.pitch || '');
  const [genre, setGenre] = useState(initial.genre || GENRES[0]);
  const [durationMinutes, setDurationMinutes] = useState(initial.durationMinutes || 2);
  const [visualStyle, setVisualStyle] = useState(initial.visualStyle || STYLES[0]);
  const [aspectRatio, setAspectRatio] = useState(initial.aspectRatio || '16:9');
  const [result, setResult] = useState<ShortFilmResult | null>(initial.result || null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        getScopedKey(DRAFT_KEY),
        JSON.stringify({ title, pitch, genre, durationMinutes, visualStyle, aspectRatio, result })
      );
    } catch {}
  }, [title, pitch, genre, durationMinutes, visualStyle, aspectRatio, result]);

  useEffect(() => {
    const onWsChange = () => {
      const next = loadShortFilmDraft();
      setTitle(next.title || '');
      setPitch(next.pitch || '');
      setGenre(next.genre || GENRES[0]);
      setDurationMinutes(next.durationMinutes || 2);
      setVisualStyle(next.visualStyle || STYLES[0]);
      setAspectRatio(next.aspectRatio || '16:9');
      setResult(next.result || null);
      setErrorMsg(null);
      setNoticeMsg(null);
    };
    window.addEventListener(WORKSPACE_CHANGED_EVENT, onWsChange);
    return () => window.removeEventListener(WORKSPACE_CHANGED_EVENT, onWsChange);
  }, []);

  const handleGenerate = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);

    if (!title.trim() && !pitch.trim()) {
      setErrorMsg('Veuillez renseigner un titre ou un pitch pour votre court-métrage.');
      return;
    }
    if (!deductCredits(25, 'Scénario court-métrage', 'Court-métrage')) {
      setErrorMsg('Crédits insuffisants (25 crédits requis). Rechargez votre compte dans Abonnement & crédits.');
      return;
    }

    setIsGenerating(true);
    try {
      const res = await apiFetch('/api/generation/short-film', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim() || 'Court-métrage',
          pitch: pitch.trim() || title.trim(),
          genre,
          durationMinutes,
          visualStyle,
          aspectRatio,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.data) {
        setErrorMsg(json?.error || 'Impossible de générer le scénario de court-métrage.');
        return;
      }
      setResult(json.data);
    } catch {
      setErrorMsg('Impossible de joindre le serveur de génération.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSendToVideoStudio = () => {
    if (!result?.scenes?.length) return;
    const defaultVisuals = [
      'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800&h=1200&fit=crop',
      'https://images.unsplash.com/photo-1518676590629-3dcbd9c5a5c9?w=800&h=1200&fit=crop',
      'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&h=1200&fit=crop',
      'https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=800&h=1200&fit=crop',
    ];
    let cursor = 0;
    const perSceneSec = Math.max(10, Math.round((result.durationMinutes * 60) / result.scenes.length));
    const studioScenes: StudioAudioScene[] = result.scenes.map((sc, idx) => {
      const start = cursor;
      cursor += perSceneSec;
      const fmt = (sec: number) =>
        `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
      return {
        id: `film-sc-${Date.now()}-${idx + 1}`,
        order: idx + 1,
        name: `Scène ${idx + 1} (${sc.act})`,
        duration: `${fmt(start)} - ${fmt(cursor)}`,
        durationSec: perSceneSec,
        narration: sc.narrationOrDialogue || sc.visualDescription,
        subtitles: (sc.onScreenText || sc.location).toUpperCase(),
        audioUrl: '',
        visualUrl: defaultVisuals[idx % defaultVisuals.length],
        transition: 'Fondu enchaîné',
        createdAt: new Date().toISOString(),
      };
    });
    saveVideoStudioScenes(studioScenes);
    onNavigate('video-studio');
  };

  const handleSendDialoguesToAudio = () => {
    if (!result?.scenes?.length) return;
    const fullNarration = result.scenes
      .map((s) => s.narrationOrDialogue)
      .filter(Boolean)
      .join(' ');
    const segments = splitTextInto15sSegments(fullNarration, 210);
    if (segments.length === 0) {
      setNoticeMsg('Aucun dialogue ou narration exploitable dans ce scénario.');
      return;
    }
    saveVoiceQueue(segments, 0);
    window.dispatchEvent(new CustomEvent(STUDIO_UPDATED_EVENT));
    onNavigate('image-voice-studio');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Studio Court-métrage
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Écrivez un scénario complet en 3 actes avec personnages, plans caméra, dialogues et ambiance sonore.
          </p>
        </div>

        <span className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-600 dark:text-zinc-300 self-start sm:self-auto">
          Coût : 25 crédits
        </span>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-semibold">
            ✕
          </button>
        </div>
      )}

      {noticeMsg && (
        <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 text-xs text-zinc-700 dark:text-zinc-200">
          {noticeMsg}
        </div>
      )}

      {/* Brief Form */}
      <div className="p-5 md:p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 shadow-xs">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Titre du court-métrage
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex : Le dernier signal"
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Genre
              </label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
              >
                {GENRES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Durée
              </label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-2.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
              >
                <option value={1}>1 min</option>
                <option value={2}>2 min</option>
                <option value={3}>3 min</option>
                <option value={5}>5 min</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Format
              </label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
              >
                <option value="16:9">16:9 Cinéma</option>
                <option value="21:9">21:9 Scope</option>
                <option value="9:16">9:16 Vertical</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
            Pitch ou synopsis de départ
          </label>
          <textarea
            rows={3}
            value={pitch}
            onChange={(e) => setPitch(e.target.value)}
            placeholder="Décrivez l'histoire, le conflit principal, les personnages ou le rebondissement final..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400 leading-relaxed"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <div className="flex-1 max-w-md">
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
              Direction artistique & photographie
            </label>
            <select
              value={visualStyle}
              onChange={(e) => setVisualStyle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
            >
              {STYLES.map((st) => (
                <option key={st} value={st}>{st}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={isGenerating}
            className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold transition-colors disabled:opacity-50 self-start sm:self-end"
          >
            {isGenerating ? 'Écriture du scénario...' : 'Générer le court-métrage (25 cr.)'}
          </button>
        </div>
      </div>

      {/* Screenplay Output */}
      {result && (
        <div className="space-y-6">
          <div className="p-5 md:p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 shadow-xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-zinc-100 dark:border-zinc-800">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 font-semibold text-zinc-800 dark:text-zinc-200">
                    {result.genre}
                  </span>
                  <span>{result.durationMinutes} min</span>
                  <span>{result.aspectRatio}</span>
                </div>
                <h2 className="text-lg font-bold text-zinc-900 dark:text-white">{result.title}</h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleSendDialoguesToAudio}
                  className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Générer les voix (15s)
                </button>
                <button
                  type="button"
                  onClick={handleSendToVideoStudio}
                  className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold"
                >
                  Envoyer au Studio Vidéo
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60 space-y-1.5">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Logline</span>
                <p className="text-zinc-900 dark:text-zinc-100 leading-relaxed font-medium">{result.logline}</p>
              </div>
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/60 space-y-1.5">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Synopsis</span>
                <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">{result.synopsis}</p>
              </div>
            </div>

            {Array.isArray(result.characters) && result.characters.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Personnages</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {result.characters.map((ch, idx) => (
                    <div key={idx} className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-zinc-900 dark:text-white">{ch.name}</span>
                        <span className="text-[11px] text-zinc-500">{ch.role}</span>
                      </div>
                      <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">{ch.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Scenes Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.scenes.map((sc) => (
              <div
                key={sc.order}
                className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs shadow-xs"
              >
                <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-2">
                  <span className="font-bold text-zinc-900 dark:text-white">
                    Scène {sc.order} — {sc.act}
                  </span>
                  <span className="font-mono text-zinc-500">{sc.timeRange}</span>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 font-medium text-zinc-700 dark:text-zinc-300">
                    {sc.location}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 font-medium text-zinc-700 dark:text-zinc-300">
                    {sc.cameraShot}
                  </span>
                </div>

                <div>
                  <span className="block text-[11px] font-semibold text-zinc-500 mb-0.5">Mise en scène</span>
                  <p className="text-zinc-700 dark:text-zinc-300 leading-relaxed">{sc.visualDescription}</p>
                </div>

                <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/80 dark:border-zinc-700/60">
                  <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-0.5">
                    Dialogue / Voix-off
                  </span>
                  <p className="text-zinc-900 dark:text-zinc-100 leading-relaxed">{sc.narrationOrDialogue}</p>
                </div>

                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  <strong className="text-zinc-700 dark:text-zinc-300">Ambiance sonore :</strong> {sc.soundDesign}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
