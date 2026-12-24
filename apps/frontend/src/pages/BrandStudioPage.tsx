import React, { useState, useEffect } from 'react';
import {
  BrandStudioSettings,
  DEFAULT_BRAND_SETTINGS,
  loadBrandSettings,
  saveBrandSettings,
  applyBrandTheme
} from '../lib/brandTheme';

const COLOR_PRESETS = [
  { name: 'Neutre', primary: '#18181b', secondary: '#3f3f46' },
  { name: 'Bleu Océan', primary: '#2563eb', secondary: '#1d4ed8' },
  { name: 'Émeraude', primary: '#059669', secondary: '#047857' },
  { name: 'Indigo', primary: '#4f46e5', secondary: '#4338ca' },
  { name: 'Ambre', primary: '#d97706', secondary: '#b45309' },
  { name: 'Bordeaux', primary: '#be123c', secondary: '#9f1239' },
];

export const BrandStudioPage: React.FC = () => {
  const [settings, setSettings] = useState<BrandStudioSettings>(() => loadBrandSettings());
  const [newWord, setNewWord] = useState('');
  const [saved, setSaved] = useState(false);

  // Live preview of studio colors & font as the user adjusts them
  useEffect(() => {
    applyBrandTheme(settings);
  }, [settings.primaryColor, settings.secondaryColor, settings.fontFamily]);

  const handleAddWord = () => {
    const trimmed = newWord.trim();
    if (trimmed && !settings.forbiddenWords.includes(trimmed)) {
      setSettings({ ...settings, forbiddenWords: [...settings.forbiddenWords, trimmed] });
      setNewWord('');
    }
  };

  const handleRemoveWord = (word: string) => {
    setSettings({
      ...settings,
      forbiddenWords: settings.forbiddenWords.filter((w) => w !== word)
    });
  };

  const handleSave = () => {
    saveBrandSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleReset = () => {
    setSettings(DEFAULT_BRAND_SETTINGS);
    saveBrandSettings(DEFAULT_BRAND_SETTINGS);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Brand Studio & préférences visuelles
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Adaptez les couleurs du studio, la typographie et les consignes éditoriales selon vos préférences.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white text-xs font-medium transition-colors"
          >
            Réinitialiser
          </button>
          <button
            onClick={handleSave}
            style={{ backgroundColor: settings.primaryColor }}
            className="px-5 py-2.5 rounded-xl text-white font-semibold text-xs transition-opacity hover:opacity-90 shadow-xs"
          >
            {saved ? 'Enregistré ✓' : 'Enregistrer la charte'}
          </button>
        </div>
      </div>

      <div className="space-y-5">
        {/* Identity & Colors */}
        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-5">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
            Identité & couleurs du studio
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Nom de la marque</label>
              <input
                type="text"
                value={settings.brandName}
                onChange={(e) => setSettings({ ...settings, brandName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Typographie du studio</label>
              <select
                value={settings.fontFamily}
                onChange={(e) => setSettings({ ...settings, fontFamily: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
              >
                <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                <option value="Inter">Inter</option>
                <option value="Montserrat">Montserrat</option>
                <option value="JetBrains Mono">JetBrains Mono</option>
              </select>
            </div>
          </div>

          {/* Preset Palettes */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
              Thèmes rapides du studio
            </label>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((preset) => {
                const isSelected = settings.primaryColor.toLowerCase() === preset.primary.toLowerCase();
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => setSettings({ ...settings, primaryColor: preset.primary, secondaryColor: preset.secondary })}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                      isSelected
                        ? 'border-zinc-400 dark:border-zinc-600 bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white'
                        : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/50 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full border border-black/10" style={{ backgroundColor: preset.primary }} />
                    <span>{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Color Pickers */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
              Couleurs personnalisées
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                <input
                  type="color"
                  value={settings.primaryColor}
                  onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                  className="w-9 h-9 rounded-lg cursor-pointer border border-zinc-200 dark:border-zinc-600 bg-transparent"
                />
                <div>
                  <span className="text-xs font-semibold text-zinc-900 dark:text-white block">Couleur principale (Accent)</span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">{settings.primaryColor}</span>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                <input
                  type="color"
                  value={settings.secondaryColor}
                  onChange={(e) => setSettings({ ...settings, secondaryColor: e.target.value })}
                  className="w-9 h-9 rounded-lg cursor-pointer border border-zinc-200 dark:border-zinc-600 bg-transparent"
                />
                <div>
                  <span className="text-xs font-semibold text-zinc-900 dark:text-white block">Couleur secondaire</span>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">{settings.secondaryColor}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Live Preview */}
          <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-white text-xs font-bold"
                style={{ backgroundColor: settings.primaryColor }}
              >
                CF
              </div>
              <div>
                <p className="text-xs font-semibold text-zinc-900 dark:text-white">{settings.brandName || 'Mon Studio'}</p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Aperçu en direct de votre couleur d’accent</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="px-2.5 py-1 rounded-full text-[11px] font-medium text-white"
                style={{ backgroundColor: settings.secondaryColor }}
              >
                Badge secondaire
              </span>
              <span
                className="px-3 py-1.5 rounded-lg text-[11px] font-semibold text-white"
                style={{ backgroundColor: settings.primaryColor }}
              >
                Bouton principal
              </span>
            </div>
          </div>
        </div>

        {/* Tone */}
        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
            Ligne éditoriale & consignes
          </h2>
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Instructions transmises au générateur de scripts IA
            </label>
            <textarea
              rows={3}
              value={settings.tone}
              onChange={(e) => setSettings({ ...settings, tone: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors leading-relaxed"
            />
          </div>
        </div>

        {/* Exclusion Filter */}
        <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Dictionnaire d’exclusion
            </h2>
            <span className="text-xs text-zinc-400">Transmis au générateur de scripts</span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Ajouter une expression à exclure..."
              value={newWord}
              onChange={(e) => setNewWord(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddWord())}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
            />
            <button
              type="button"
              onClick={handleAddWord}
              className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold transition-colors"
            >
              Ajouter
            </button>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {settings.forbiddenWords.length > 0 ? (
              settings.forbiddenWords.map((word) => (
                <span key={word} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 text-xs">
                  <span>{word}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveWord(word)}
                    className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white ml-0.5 transition-colors leading-none"
                    aria-label={`Supprimer ${word}`}
                  >
                    ✕
                  </button>
                </span>
              ))
            ) : (
              <p className="text-xs text-zinc-400">Aucun mot exclu configuré.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
