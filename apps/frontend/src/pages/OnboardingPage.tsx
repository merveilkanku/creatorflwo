import React, { useState } from 'react';
import { UserRole } from '@creatorflow/shared';

interface OnboardingPageProps {
  onComplete: () => void;
}

export const OnboardingPage: React.FC<OnboardingPageProps> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [role, setRole] = useState<UserRole>('creator');
  const [language, setLanguage] = useState('fr');
  const [workspaceName, setWorkspaceName] = useState('Mon Studio Média');
  const [brandTone, setBrandTone] = useState('Précis, direct, rigoureux et orienté vers la valeur concrète.');
  const [primaryColor, setPrimaryColor] = useState('#18181b');

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header & Steps */}
      <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Configuration de votre espace
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Initialisez votre profil opérationnel et votre premier atelier de production.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`w-7 h-7 rounded-lg flex items-center justify-center font-semibold text-xs transition-all ${
                step === s
                  ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 shadow-sm'
                  : step > s
                  ? 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700'
              }`}
            >
              {step > s ? '✓' : s}
            </div>
          ))}
        </div>
      </div>

      {/* Step 1: Role */}
      {step === 1 && (
        <div className="space-y-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 rounded-2xl">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Type de compte</h2>
          <div className="space-y-3">
            {[
              {
                id: 'creator' as UserRole,
                title: 'Créateur indépendant',
                desc: 'Production de scripts, vidéos courtes, shorts et gestion directe de vos canaux.',
              },
              {
                id: 'business' as UserRole,
                title: 'Entreprise & marque',
                desc: "Campagnes récurrentes, communication d'entreprise et diffusion planifiée.",
              },
              {
                id: 'agency' as UserRole,
                title: 'Agence & community management',
                desc: 'Gestion multi-clients avec espaces isolés et plusieurs collaborateurs.',
              },
            ].map((opt) => {
              const selected = role === opt.id;
              return (
                <div
                  key={opt.id}
                  onClick={() => setRole(opt.id)}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    selected
                      ? 'border-zinc-400 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800 shadow-sm'
                      : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:border-zinc-400 dark:hover:border-zinc-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-zinc-900 dark:text-white text-sm">{opt.title}</h3>
                    {selected && <span className="w-2 h-2 rounded-full bg-zinc-900 dark:bg-white" />}
                  </div>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1 leading-relaxed">{opt.desc}</p>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={() => setStep(2)}
              className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-sm transition-colors shadow-sm"
            >
              Suivant
            </button>
          </div>
        </div>
      )}

      {/* Step 2: Workspace */}
      {step === 2 && (
        <div className="space-y-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 rounded-2xl">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Nom de l'espace</h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Nom de l'atelier</label>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-sm focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">Langue éditoriale principale</label>
              <div className="grid grid-cols-3 gap-2">
                {[['fr', 'Français'], ['en', 'Anglais'], ['es', 'Espagnol']].map(([code, label]) => (
                  <button
                    key={code}
                    onClick={() => setLanguage(code)}
                    className={`py-2.5 px-3 rounded-xl border text-sm font-medium transition-all ${
                      language === code
                        ? 'border-zinc-400 dark:border-zinc-600 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 shadow-sm'
                        : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-500 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-between pt-2">
            <button onClick={() => setStep(1)} className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-sm transition-colors">
              Retour
            </button>
            <button onClick={() => setStep(3)} className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-sm transition-colors shadow-sm">
              Suivant
            </button>
          </div>
        </div>
      )}

      {/* Step 3: Brand */}
      {step === 3 && (
        <div className="space-y-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 rounded-2xl">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Charte & directives éditoriales</h2>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Ton rédactionnel par défaut</label>
              <textarea
                rows={3}
                value={brandTone}
                onChange={(e) => setBrandTone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-sm focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors leading-relaxed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">Couleur d'accentuation</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="w-10 h-10 rounded-xl cursor-pointer border border-zinc-200 dark:border-zinc-600 bg-transparent"
                />
                <span className="font-mono text-sm text-zinc-700 dark:text-zinc-300">{primaryColor}</span>
              </div>
            </div>
          </div>

          <div className="flex justify-between pt-2">
            <button onClick={() => setStep(2)} className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-sm transition-colors">
              Retour
            </button>
            <button onClick={() => setStep(4)} className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-sm transition-colors shadow-sm">
              Suivant
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Final */}
      {step === 4 && (
        <div className="space-y-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 rounded-2xl">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Validation & démarrage</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Votre espace est configuré et prêt pour la production de vos contenus :
          </p>

          <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 space-y-2 text-sm">
            {[
              { label: 'Espace', value: workspaceName },
              { label: 'Profil', value: role === 'creator' ? 'Créateur' : role === 'business' ? 'Entreprise' : 'Agence' },
              { label: 'Langue', value: language === 'fr' ? 'Français' : language === 'en' ? 'Anglais' : 'Espagnol' },
              { label: 'Crédits offerts', value: '50 crédits', highlight: true },
            ].map((row, i) => (
              <div key={i} className="flex items-center justify-between">
                <span className="text-zinc-500 dark:text-zinc-400 text-xs">{row.label}</span>
                <span className={`font-semibold ${row.highlight ? 'text-zinc-700 dark:text-zinc-300' : 'text-zinc-900 dark:text-white'}`}>{row.value}</span>
              </div>
            ))}
          </div>

          <div className="flex justify-between pt-2">
            <button onClick={() => setStep(3)} className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-sm transition-colors">
              Retour
            </button>
            <button
              onClick={onComplete}
              className="px-6 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-sm transition-colors shadow-sm"
            >
              Accéder au tableau de bord
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
