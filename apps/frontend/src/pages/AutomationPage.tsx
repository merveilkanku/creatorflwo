import React, { useState, useEffect, useRef } from 'react';
import { PageId } from '../components/Sidebar';
import { apiFetch } from '../lib/api';
import {
  getScopedKey,
  WORKSPACE_CHANGED_EVENT,
  saveVoiceQueue,
  splitTextInto15sSegments,
  STUDIO_UPDATED_EVENT,
} from '../lib/studioBridge';

interface RepurposeResult {
  shorts: Array<{ title: string; viralityScore: number; hook: string; script: string }>;
  carousel: Array<{ slide: number; headline: string; body: string }>;
  thread: string[];
  newsletter: { subject: string; summary: string };
}

interface AutomationRule {
  id: string;
  name: string;
  trigger: string;
  action: string;
  webhookUrl?: string;
  enabled: boolean;
}

interface AutomationPageProps {
  onNavigate: (page: PageId) => void;
  deductCredits: (amount: number, desc?: string, reason?: string) => boolean;
}

const RULES_KEY = 'cf_automation_rules';

const DEFAULT_RULES: AutomationRule[] = [
  {
    id: 'rule-1',
    name: 'Tendance virale vers Script',
    trigger: 'Score tendance >= 90',
    action: 'Pré-remplir le générateur et notifier',
    enabled: true,
  },
  {
    id: 'rule-2',
    name: 'Publication vers Webhook externe',
    trigger: 'Vidéo compilée avec succès',
    action: 'Envoyer événement JSON vers Webhook',
    enabled: false,
  },
];

function loadRules(): AutomationRule[] {
  try {
    const raw = localStorage.getItem(getScopedKey(RULES_KEY));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return DEFAULT_RULES;
}

export const AutomationPage: React.FC<AutomationPageProps> = ({ onNavigate, deductCredits }) => {
  const [activeTab, setActiveTab] = useState<'repurpose' | 'translate' | 'workflows'>('repurpose');

  // Repurpose state
  const [sourceContent, setSourceContent] = useState('');
  const [repurposeTone, setRepurposeTone] = useState('Professionnel et percutant');
  const [repurposeResult, setRepurposeResult] = useState<RepurposeResult | null>(null);
  const [isRepurposing, setIsRepurposing] = useState(false);

  // Translate state
  const [sourceScript, setSourceScript] = useState('');
  const [targetLang, setTargetLang] = useState('Anglais');
  const [translated, setTranslated] = useState<{
    language: string;
    translatedText: string;
    localizedTitle: string;
    hashtags: string[];
  } | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);

  // Workflows & Webhook state
  const [rules, setRules] = useState<AutomationRule[]>(() => loadRules());
  const [webhookUrl, setWebhookUrl] = useState('');
  const [ruleName, setRuleName] = useState('');
  const [ruleTrigger, setRuleTrigger] = useState('Nouveau script généré');
  const [ruleAction, setRuleAction] = useState('Notifier Webhook externe (JSON)');
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const onWsChange = () => {
      setRules(loadRules());
      setRepurposeResult(null);
      setTranslated(null);
      setErrorMsg(null);
      setNoticeMsg(null);
    };
    window.addEventListener(WORKSPACE_CHANGED_EVENT, onWsChange);
    return () => {
      mountedRef.current = false;
      window.removeEventListener(WORKSPACE_CHANGED_EVENT, onWsChange);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(getScopedKey(RULES_KEY), JSON.stringify(rules));
    } catch {}
  }, [rules]);

  const handleRepurpose = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    if (sourceContent.trim().length < 20) {
      setErrorMsg('Collez un texte, une transcription ou un article d’au moins 20 caractères.');
      return;
    }
    if (!deductCredits(15, 'Recyclage Multi-Format', 'Automatisations')) {
      setErrorMsg('Crédits insuffisants (15 crédits requis).');
      return;
    }

    setIsRepurposing(true);
    try {
      const res = await apiFetch('/api/automations/repurpose', {
        method: 'POST',
        body: JSON.stringify({ sourceContent: sourceContent.trim(), tone: repurposeTone }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.data) {
        setErrorMsg(json?.error || 'Impossible de recycler ce contenu.');
        return;
      }
      setRepurposeResult(json.data);
    } catch {
      setErrorMsg('Impossible de joindre le service d’automatisation.');
    } finally {
      setIsRepurposing(false);
    }
  };

  const handleTranslate = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!sourceScript.trim()) {
      setErrorMsg('Saisissez le script à traduire et adapter.');
      return;
    }
    if (!deductCredits(6, `Localisation (${targetLang})`, 'Automatisations')) {
      setErrorMsg('Crédits insuffisants (6 crédits requis).');
      return;
    }

    setIsTranslating(true);
    try {
      const res = await apiFetch('/api/automations/translate', {
        method: 'POST',
        body: JSON.stringify({ text: sourceScript.trim(), targetLang }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.data) {
        setErrorMsg(json?.error || 'Impossible de traduire ce contenu.');
        return;
      }
      setTranslated(json.data);
    } catch {
      setErrorMsg('Impossible de joindre le service de traduction.');
    } finally {
      setIsTranslating(false);
    }
  };

  const handleTestWebhook = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!webhookUrl.trim()) {
      setErrorMsg('Renseignez une URL Webhook HTTPS valide.');
      return;
    }
    setIsTestingWebhook(true);
    try {
      const res = await apiFetch('/api/automations/webhook-test', {
        method: 'POST',
        body: JSON.stringify({
          webhookUrl: webhookUrl.trim(),
          eventName: 'creatorflow.workflow.test',
          payload: { message: 'Test automatisation CreatorFlow' },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(json?.error || 'Échec de l’envoi Webhook.');
        return;
      }
      setNoticeMsg(json?.message || 'Webhook testé.');
    } catch {
      setErrorMsg('Impossible d’envoyer le test Webhook.');
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;
    const newRule: AutomationRule = {
      id: `rule-${Date.now()}`,
      name: ruleName.trim(),
      trigger: ruleTrigger,
      action: ruleAction,
      webhookUrl: webhookUrl.trim() || undefined,
      enabled: true,
    };
    setRules((prev) => [newRule, ...prev]);
    setRuleName('');
    setNoticeMsg(`Règle « ${newRule.name} » ajoutée à ce studio.`);
  };

  const sendTextToVoice15s = (text: string) => {
    const segments = splitTextInto15sSegments(text, 210);
    if (segments.length === 0) return;
    saveVoiceQueue(segments, 0);
    window.dispatchEvent(new CustomEvent(STUDIO_UPDATED_EVENT));
    onNavigate('image-voice-studio');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Automatisations & Recyclage
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Transformez un contenu long en multi-formats, localisez vos scripts et connectez vos workflows.
          </p>
        </div>

        <div className="flex gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/60 self-start sm:self-auto">
          {[
            { id: 'repurpose', label: 'Recyclage 1 → 10' },
            { id: 'translate', label: 'Localisation' },
            { id: 'workflows', label: 'Workflows & Webhooks' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id as any);
                setErrorMsg(null);
                setNoticeMsg(null);
              }}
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

      {errorMsg && (
        <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {noticeMsg && (
        <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-xs text-zinc-800 dark:text-zinc-200">
          {noticeMsg}
        </div>
      )}

      {/* ── Tab 1: Recyclage Multi-Format ─────────────────────────────────── */}
      {activeTab === 'repurpose' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Transcription vidéo longue, article de blog ou notes brutes
              </label>
              <select
                value={repurposeTone}
                onChange={(e) => setRepurposeTone(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
              >
                <option>Professionnel et percutant</option>
                <option>Éducatif et structuré</option>
                <option>Dynamique et viral</option>
              </select>
            </div>

            <textarea
              rows={6}
              value={sourceContent}
              onChange={(e) => setSourceContent(e.target.value)}
              placeholder="Collez ici la transcription d’un podcast, d’une vidéo YouTube longue ou d’un article pour en extraire automatiquement 3 Shorts, 1 carrousel LinkedIn, 1 fil Bluesky/X et 1 newsletter..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400 leading-relaxed"
            />

            <div className="flex items-center justify-between">
              <span className="text-xs text-zinc-400">{sourceContent.length} caractères</span>
              <button
                type="button"
                onClick={handleRepurpose}
                disabled={isRepurposing}
                className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold disabled:opacity-50"
              >
                {isRepurposing ? 'Extraction multi-formats...' : 'Recycler en 10 contenus (15 cr.)'}
              </button>
            </div>
          </div>

          {repurposeResult && (
            <div className="space-y-6">
              {/* 3 Shorts */}
              <div className="space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Extraits Shorts / TikTok / Reels ({repurposeResult.shorts?.length || 0})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(repurposeResult.shorts || []).map((sh, i) => (
                    <div key={i} className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col justify-between space-y-3 text-xs">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-zinc-900 dark:text-white">Short #{i + 1}</span>
                          <span className="font-bold text-zinc-700 dark:text-zinc-300">
                            Score {sh.viralityScore}/100
                          </span>
                        </div>
                        <h3 className="font-semibold text-zinc-800 dark:text-zinc-200">{sh.title}</h3>
                        <p className="p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800/70 text-zinc-900 dark:text-zinc-100 font-medium">
                          {sh.hook}
                        </p>
                        <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">{sh.script}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => sendTextToVoice15s(`${sh.hook} ${sh.script}`)}
                        className="w-full py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold"
                      >
                        Générer l’audio (15s)
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Carousel & Thread */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs">
                  <h3 className="font-bold text-zinc-900 dark:text-white">Carrousel LinkedIn / Instagram</h3>
                  <div className="space-y-2">
                    {(repurposeResult.carousel || []).map((sl) => (
                      <div key={sl.slide} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-700/60">
                        <span className="font-bold text-zinc-900 dark:text-white block">
                          Slide {sl.slide} — {sl.headline}
                        </span>
                        <p className="text-zinc-600 dark:text-zinc-400 mt-1">{sl.body}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs">
                    <h3 className="font-bold text-zinc-900 dark:text-white">Fil Bluesky / Threads / X</h3>
                    <div className="space-y-2">
                      {(repurposeResult.thread || []).map((post, idx) => (
                        <div key={idx} className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-700/60 text-zinc-800 dark:text-zinc-200">
                          <span className="font-bold text-zinc-400 mr-2">{idx + 1}/</span>
                          {post}
                        </div>
                      ))}
                    </div>
                  </div>

                  {repurposeResult.newsletter && (
                    <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
                      <h3 className="font-bold text-zinc-900 dark:text-white">
                        Newsletter : {repurposeResult.newsletter.subject}
                      </h3>
                      <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {repurposeResult.newsletter.summary}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Tab 2: Localisation ───────────────────────────────────────────── */}
      {activeTab === 'translate' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Script source
              </label>
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
              >
                <option>Anglais</option>
                <option>Espagnol</option>
                <option>Allemand</option>
                <option>Portugais</option>
                <option>Arabe</option>
              </select>
            </div>
            <textarea
              rows={7}
              value={sourceScript}
              onChange={(e) => setSourceScript(e.target.value)}
              placeholder="Collez votre script en français pour l’adapter à une audience internationale..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleTranslate}
              disabled={isTranslating}
              className="w-full py-2.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold disabled:opacity-50"
            >
              {isTranslating ? 'Adaptation en cours...' : `Adapter en ${targetLang} (6 cr.)`}
            </button>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 shadow-xs text-xs">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Résultat localisé
            </h3>
            {translated ? (
              <div className="space-y-3">
                <div>
                  <span className="text-[11px] text-zinc-400 block">Titre adapté</span>
                  <p className="text-sm font-bold text-zinc-900 dark:text-white">{translated.localizedTitle}</p>
                </div>
                <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 leading-relaxed whitespace-pre-wrap">
                  {translated.translatedText}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(translated.hashtags || []).map((t, i) => (
                    <span key={i} className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500">
                      {t}
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => sendTextToVoice15s(translated.translatedText)}
                  className="w-full py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold"
                >
                  Envoyer vers la synthèse vocale (15s)
                </button>
              </div>
            ) : (
              <div className="p-12 text-center rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 text-zinc-400">
                La version traduite apparaîtra ici.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Tab 3: Workflows & Webhooks ───────────────────────────────────── */}
      {activeTab === 'workflows' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleAddRule}
            className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-4 shadow-xs text-xs"
          >
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
              Connecter un Webhook ou créer une règle
            </h3>
            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Nom du workflow
              </label>
              <input
                type="text"
                required
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="Ex : Alerte publication vers Discord / Make"
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Déclencheur</label>
                <select
                  value={ruleTrigger}
                  onChange={(e) => setRuleTrigger(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white"
                >
                  <option>Nouveau script généré</option>
                  <option>Vidéo assemblée</option>
                  <option>Score tendance &gt;= 90</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">Action</label>
                <select
                  value={ruleAction}
                  onChange={(e) => setRuleAction(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white"
                >
                  <option>Notifier Webhook externe (JSON)</option>
                  <option>Préparer file multi-réseaux</option>
                  <option>Découper en segments 15s</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                URL Webhook (n8n, Make, Discord, Slack)
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://hook.eu1.make.com/..."
                  className="flex-1 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleTestWebhook}
                  disabled={isTestingWebhook}
                  className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800"
                >
                  {isTestingWebhook ? 'Test...' : 'Tester'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold"
            >
              Enregistrer la règle
            </button>
          </form>

          <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3 shadow-xs text-xs">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
              Règles actives ({rules.filter((r) => r.enabled).length}/{rules.length})
            </h3>
            <div className="space-y-2.5">
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-zinc-900 dark:text-white">{r.name}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Si : {r.trigger} · Alors : {r.action}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setRules((prev) =>
                        prev.map((item) => (item.id === r.id ? { ...item, enabled: !item.enabled } : item))
                      )
                    }
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                      r.enabled
                        ? 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200'
                        : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {r.enabled ? 'Actif' : 'Pause'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
