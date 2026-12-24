import React, { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../lib/api';
import { PageId } from '../components/Sidebar';
import { getScopedKey, WORKSPACE_CHANGED_EVENT } from '../lib/studioBridge';

interface TrendItem {
  id: string;
  title: string;
  platform: 'TikTok' | 'YouTube Shorts' | 'Instagram Reels' | 'LinkedIn';
  format: '9:16' | '16:9' | '1:1';
  category: string;
  viralityScore: number;
  whyTrending: string;
  suggestedHook: string;
  briefForScript: string;
  hashtags: string[];
}

interface TrendsPageProps {
  onNavigate: (page: PageId) => void;
  isFreePlan?: boolean;
}

const CATEGORIES = [
  'IA & Tech',
  'Business & Marketing',
  'Productivité',
  'E-commerce',
  'Créateurs de contenu',
];

const PLATFORMS = ['Toutes', 'TikTok', 'YouTube Shorts', 'Instagram Reels', 'LinkedIn'];

export const TrendsPage: React.FC<TrendsPageProps> = ({ onNavigate, isFreePlan = false }) => {
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [platform, setPlatform] = useState(PLATFORMS[0]);
  const [trends, setTrends] = useState<TrendItem[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchTrends = useCallback(
    async (forceRefresh = false) => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams({
          category,
          platform,
          ...(forceRefresh ? { refresh: '1' } : {}),
        });
        const res = await apiFetch(`/api/trends?${params.toString()}`);
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !Array.isArray(json?.data)) {
          setErrorMsg(json?.error || 'Impossible de charger les nouvelles tendances.');
          return;
        }
        setTrends(json.data);
        setUpdatedAt(json.updatedAt || null);
      } catch {
        setErrorMsg('Impossible de joindre le service des tendances. Veuillez réessayer.');
      } finally {
        setIsLoading(false);
      }
    },
    [category, platform]
  );

  useEffect(() => {
    fetchTrends(false);
  }, [fetchTrends]);

  const handleUseTrend = (trend: TrendItem) => {
    try {
      const draftKey = getScopedKey('cf_create_content_draft');
      const existingRaw = localStorage.getItem(draftKey);
      const existing = existingRaw ? JSON.parse(existingRaw) : {};
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          ...existing,
          title: trend.title,
          brief: `${trend.briefForScript}\n\nAccroche suggérée : ${trend.suggestedHook}`,
          selectedFormats: [trend.format || '9:16'],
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
            Nouvelles tendances
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Sujets viraux, formats porteurs et accroches du moment prêts à transformer en script.
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchTrends(true)}
          disabled={isLoading}
          className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold transition-colors disabled:opacity-50 self-start sm:self-auto"
        >
          {isLoading ? 'Analyse en cours...' : 'Actualiser les tendances'}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                category === cat
                  ? 'border-zinc-400 dark:border-zinc-600 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                  : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <select
          value={platform}
          onChange={(e) => setPlatform(e.target.value)}
          className="px-3 py-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 self-start md:self-auto"
        >
          {PLATFORMS.map((p) => (
            <option key={p} value={p}>
              Plateforme : {p}
            </option>
          ))}
        </select>
      </div>

      {updatedAt && (
        <p className="text-[11px] text-zinc-400">
          Dernière mise à jour : {new Date(updatedAt).toLocaleString('fr-FR')}
        </p>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-56 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 animate-pulse space-y-3"
            >
              <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-1/3" />
              <div className="h-5 bg-zinc-200 dark:bg-zinc-800 rounded w-4/5" />
              <div className="h-14 bg-zinc-100 dark:bg-zinc-800/60 rounded" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {trends.map((trend, idx) => {
            const isLockedPro = isFreePlan && idx >= 3;
            return (
              <div
                key={trend.id || idx}
                className="relative p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between space-y-4 shadow-xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors overflow-hidden"
              >
                <div className={`space-y-2.5 ${isLockedPro ? 'blur-sm select-none pointer-events-none opacity-60' : ''}`}>
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 font-semibold text-zinc-700 dark:text-zinc-300">
                      {trend.platform} · {trend.format}
                    </span>
                    <span className="font-bold text-zinc-700 dark:text-zinc-300">
                      Score {trend.viralityScore}/100
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-zinc-900 dark:text-white leading-snug">
                    {trend.title}
                  </h3>

                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {trend.whyTrending}
                  </p>

                  <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/70 dark:border-zinc-700/60">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400 mb-0.5">
                      Accroche (0-3s)
                    </span>
                    <p className="text-xs text-zinc-800 dark:text-zinc-200">
                      « {trend.suggestedHook} »
                    </p>
                  </div>

                  {Array.isArray(trend.hashtags) && trend.hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {trend.hashtags.map((tag, ti) => (
                        <span
                          key={ti}
                          className="text-[11px] text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {isLockedPro ? (
                  <div className="pt-2 space-y-2 text-center relative z-10">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[10px] font-bold uppercase tracking-wider">
                      Tendance Pro exclusive
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('billing')}
                      className="w-full py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold transition-colors"
                    >
                      Débloquer avec un abonnement
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleUseTrend(trend)}
                    className="w-full py-2 px-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold transition-colors"
                  >
                    Créer un script sur cette tendance
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
