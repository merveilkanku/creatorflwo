import React, { useState } from 'react';
import { PRICING_PLANS } from '@creatorflow/shared';
import { InteractiveCanvasBackdrop } from '../components/InteractiveCanvasBackdrop';
import { BrandLogo } from '../components/BrandLogo';

interface LandingPageProps {
  onGetStarted: () => void;
  onOpenAuthModal: () => void;
  onOpenTrends?: () => void;
  currentUser?: any;
  onSignOut?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onGetStarted,
  onOpenAuthModal,
  onOpenTrends,
  currentUser,
  onSignOut,
}) => {
  const [activeStep, setActiveStep] = useState(1);
  const [tilt, setTilt] = useState({ rx: 6, ry: -10 });

  const handleHeroMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Number((-y * 14).toFixed(2)), ry: Number((x * 16).toFixed(2)) });
  };

  const resetTilt = () => setTilt({ rx: 6, ry: -10 });

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 relative overflow-hidden font-['Plus_Jakarta_Sans',sans-serif] transition-colors">
      <InteractiveCanvasBackdrop />

      {/* Top Navigation */}
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={28} />
            <span className="font-semibold text-sm tracking-tight text-zinc-900 dark:text-white">
              CreatorFlow
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <a href="#fonctionnalites" className="hover:text-zinc-900 dark:hover:text-white transition-colors">Fonctionnalités</a>
            <a href="#pipeline" className="hover:text-zinc-900 dark:hover:text-white transition-colors">Pipeline 3D</a>
            <a href="#tarifs" className="hover:text-zinc-900 dark:hover:text-white transition-colors">Formules</a>
            <a href="#specs" className="hover:text-zinc-900 dark:hover:text-white transition-colors">Questions</a>
          </nav>

          <div className="flex items-center gap-3">
            {currentUser ? (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs">
                <span className="text-zinc-700 dark:text-zinc-200 max-w-[140px] truncate">{currentUser.email}</span>
                {onSignOut && (
                  <button
                    onClick={onSignOut}
                    className="text-zinc-500 hover:text-red-600 dark:hover:text-red-400 ml-1 underline"
                  >
                    Déconnexion
                  </button>
                )}
              </div>
            ) : (
              <button
                onClick={onOpenAuthModal}
                className="px-3.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:border-zinc-300 dark:hover:border-zinc-600 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:text-zinc-900 dark:hover:text-white text-xs font-medium transition-colors"
              >
                Se connecter
              </button>
            )}

            <button
              onClick={onGetStarted}
              className="px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 text-xs font-semibold transition-colors shadow-xs"
            >
              Ouvrir le studio
            </button>
          </div>
        </div>
      </header>

      {/* 3D Interactive Hero Section */}
      <section className="pt-14 md:pt-20 pb-20 px-6 max-w-6xl mx-auto relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6 text-left">
            <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-zinc-900 dark:text-white leading-[1.12]">
              Passez de l’idée brute au court-métrage et à la diffusion multi-réseaux.
            </h1>

            <p className="text-sm md:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Rédigez vos scripts et scénarios de court-métrage, générez vos voix off par segments de 15 secondes, assemblez vos vidéos avec sous-titres et publiez sur YouTube, TikTok, Instagram et LinkedIn depuis un seul studio isolé.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <button
                onClick={onGetStarted}
                className="px-6 py-3 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 text-xs font-semibold transition-colors shadow-sm"
              >
                Accéder au studio
              </button>
              {onOpenTrends && (
                <button
                  type="button"
                  onClick={onOpenTrends}
                  className="px-6 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 text-xs font-semibold transition-colors bg-white dark:bg-zinc-900"
                >
                  Explorer les nouvelles tendances
                </button>
              )}
              <a
                href="#tarifs"
                className="px-5 py-3 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-xs font-medium text-center transition-colors"
              >
                Tarifs
              </a>
            </div>

            <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center gap-6 text-xs text-zinc-500 dark:text-zinc-400">
              <span>Authentification OAuth 2.0</span>
              <span className="text-zinc-300 dark:text-zinc-700">|</span>
              <span>Studios isolés par marque</span>
              <span className="text-zinc-300 dark:text-zinc-700">|</span>
              <span>Export vidéo et audio natif</span>
            </div>
          </div>

          {/* 3D Interactive Studio Mockup */}
          <div
            className="lg:col-span-6 flex justify-center"
            onMouseMove={handleHeroMove}
            onMouseLeave={resetTilt}
          >
            <div
              className="w-full max-w-md transition-transform duration-200 ease-out"
              style={{
                transform: `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                transformStyle: 'preserve-3d',
              }}
            >
              <div className="rounded-2xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-sm bg-zinc-900 dark:bg-white" />
                    <span className="text-xs font-bold text-zinc-900 dark:text-white">
                      CreatorFlow Studio 3D
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500">9:16 / 16:9</span>
                </div>

                {/* Floating 3D Layer: Video Preview */}
                <div
                  className="rounded-xl bg-zinc-950 text-white p-4 space-y-3 border border-zinc-800 shadow-lg"
                  style={{ transform: 'translateZ(26px)' }}
                >
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono">
                    <span>SCENE 01 / 04</span>
                    <span>00:00 - 00:15</span>
                  </div>
                  <div className="h-24 rounded-lg bg-gradient-to-br from-red-900/60 via-zinc-900 to-zinc-800 border border-zinc-700/60 flex items-center justify-center px-4 text-center">
                    <span className="text-xs font-semibold tracking-wide text-white">
                      ACCROCHE VISUELLE & VOIX OFF SYNCHRONISÉE
                    </span>
                  </div>
                  {/* Animated Audio Bars */}
                  <div className="flex items-end justify-between gap-1 h-7 pt-1">
                    {[35, 70, 45, 90, 60, 85, 40, 75, 95, 55, 80, 50, 65, 90, 45, 70].map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 bg-white/80 rounded-xs animate-pulse"
                        style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }}
                      />
                    ))}
                  </div>
                </div>

                {/* Floating 3D Layer: Multi-channel Track */}
                <div
                  className="grid grid-cols-3 gap-2 text-[11px]"
                  style={{ transform: 'translateZ(18px)' }}
                >
                  <div className="p-2.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                    <span className="block font-bold text-zinc-900 dark:text-white">Court-métrage</span>
                    <span className="text-zinc-500 dark:text-zinc-400">3 Actes & Plans</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                    <span className="block font-bold text-zinc-900 dark:text-white">Hooks Viraux</span>
                    <span className="text-zinc-500 dark:text-zinc-400">Score CTR 0-3s</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                    <span className="block font-bold text-zinc-900 dark:text-white">Assemblage</span>
                    <span className="text-zinc-500 dark:text-zinc-400">Vidéo + Audio WAV</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Capabilities Grid */}
      <section id="fonctionnalites" className="px-6 max-w-6xl mx-auto pb-20 relative z-10">
        <div className="mb-8">
          <h2 className="text-xl md:text-2xl font-bold text-zinc-900 dark:text-white">
            Tout ce dont un créateur a besoin dans un seul atelier
          </h2>
          <p className="text-xs md:text-sm text-zinc-600 dark:text-zinc-400 mt-1">
            De l’idée virale jusqu’au montage final et à la programmation multi-plateformes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              title: 'Générateur de Hooks & Titres Viraux',
              desc: 'Obtenez 8 accroches 0-3s testées selon les angles psychologiques (curiosité, contre-intuitif, storytelling) et des concepts de miniature.',
            },
            {
              title: 'Studio Court-métrage 3 Actes',
              desc: 'Rédigez un scénario complet avec logline, synopsis, fiches personnages, cadrages caméra et ambiance sonore.',
            },
            {
              title: 'Nouvelles Tendances en direct',
              desc: 'Repérez les formats qui performent sur TikTok, Shorts, Reels et LinkedIn et lancez un script en un clic.',
            },
            {
              title: 'Voix off par segments de 15s & Clonage',
              desc: 'Découpage automatique de vos scripts en pistes de 15s avec validation progressive avant ajout au montage.',
            },
            {
              title: 'Montage & Assemblage Vidéo / Audio',
              desc: 'Importez vos images, vidéos et audios, fusionnez toutes vos pistes en un seul fichier WAV ou vidéo finale avec sous-titres.',
            },
            {
              title: 'Studios Isolés par Client ou Marque',
              desc: 'Chaque espace conserve ses propres scripts, médias et réglages sans jamais mélanger vos projets.',
            },
          ].map((feat, idx) => (
            <div
              key={idx}
              className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:-translate-y-1 hover:shadow-lg transition-all duration-200 space-y-2"
            >
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">{feat.title}</h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Pipeline Showcase */}
      <section id="pipeline" className="px-6 max-w-5xl mx-auto pb-24 relative z-10">
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 md:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-zinc-100 dark:border-zinc-800 gap-2">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Pipeline de production
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Cliquez sur chaque étape pour consulter son fonctionnement :
              </p>
            </div>
            <span className="text-[11px] font-medium text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-700 px-2.5 py-1 rounded-md bg-zinc-100 dark:bg-zinc-800/80 self-start sm:self-auto">
              Architecture modulaire
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6">
            {[
              {
                id: 1,
                tag: 'Brief',
                title: 'Brief & Découpage',
                desc: 'Décomposition du thème en scènes articulées (Accroche, Problème, Démonstration, Appel à l’action).',
                telemetry: 'Génération structurée CreatorFlow IA',
              },
              {
                id: 2,
                tag: 'Production',
                title: 'Vidéo, Voix & Visuels',
                desc: 'Préparation des voix-off, miniatures et paramètres de cadrage au ratio 9:16, 16:9 ou 1:1.',
                telemetry: 'Configuration multi-formats',
              },
              {
                id: 3,
                tag: 'Diffusion',
                title: 'Vérification & Envoi',
                desc: 'Contrôle des métadonnées et préparation de la diffusion vers TikTok, Reels, Shorts et LinkedIn.',
                telemetry: 'Publication multi-canaux',
              },
            ].map((st) => {
              const isSelected = activeStep === st.id;
              return (
                <div
                  key={st.id}
                  onClick={() => setActiveStep(st.id)}
                  className={`p-5 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-zinc-400 dark:border-zinc-600 bg-zinc-50 dark:bg-zinc-800/80 shadow-xs'
                      : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] mb-2">
                    <span className={isSelected ? 'text-zinc-900 dark:text-white font-semibold' : 'text-zinc-500 dark:text-zinc-400 font-medium'}>
                      {st.tag}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">{st.title}</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-2 leading-relaxed">{st.desc}</p>
                  <div className="mt-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {st.telemetry}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="tarifs" className="py-20 px-6 max-w-6xl mx-auto border-t border-zinc-200 dark:border-zinc-800 relative z-10">
        <div className="text-center mb-14">
          <h2 className="text-2xl md:text-3xl font-bold text-zinc-900 dark:text-white tracking-tight">
            Formules et crédits de génération
          </h2>
          <p className="mt-3 text-xs md:text-sm text-zinc-600 dark:text-zinc-400 max-w-lg mx-auto">
            Abonnements mensuels sans engagement. Chaque formule alloue un portefeuille de crédits immédiatement utilisable.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {PRICING_PLANS.map((plan) => {
            const isFeatured = plan.id === 'creator';
            return (
              <div
                key={plan.id}
                className={`rounded-2xl p-5 flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 ${
                  isFeatured
                    ? 'border border-zinc-400 dark:border-zinc-600 bg-white dark:bg-zinc-900 shadow-md relative'
                    : 'border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                {isFeatured && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-md bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold text-[10px] uppercase tracking-wider shadow-xs">
                    Recommandé
                  </span>
                )}

                <div>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-white uppercase tracking-wider">
                    {plan.name}
                  </h3>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-zinc-900 dark:text-white">{plan.priceMonthly}$</span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">/mois</span>
                  </div>
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300 font-medium">
                    {plan.creditsPerMonth} crédits / mois
                  </p>
                  <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {plan.maxWorkspaces} studio{plan.maxWorkspaces > 1 ? 's' : ''} isolé{plan.maxWorkspaces > 1 ? 's' : ''}
                  </p>

                  <ul className="mt-5 space-y-2 text-xs text-zinc-600 dark:text-zinc-400 border-t border-zinc-100 dark:border-zinc-800 pt-4">
                    {plan.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-zinc-900 dark:text-white font-bold">•</span>
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  onClick={onGetStarted}
                  className={`mt-6 w-full py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                    isFeatured
                      ? 'bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 shadow-xs'
                      : 'bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white border border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  Sélectionner
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Technical FAQ */}
      <section id="specs" className="py-16 px-6 max-w-3xl mx-auto border-t border-zinc-200 dark:border-zinc-800 relative z-10">
        <h2 className="text-xl font-bold text-center text-zinc-900 dark:text-white mb-8">
          Questions fréquentes
        </h2>
        <div className="space-y-3">
          {[
            {
              q: "Comment est protégée l'authentification aux réseaux sociaux ?",
              a: "Le système n'enregistre jamais de mot de passe. Chaque connexion repose sur une autorisation officielle et des jetons chiffrés côté serveur.",
            },
            {
              q: "Comment sont gérés les crédits de génération ?",
              a: "Chaque opération affiche son coût estimé en crédits avant exécution, et vous pouvez suivre votre solde en temps réel depuis la barre latérale.",
            },
            {
              q: "Le système prend-il en charge plusieurs espaces de travail ?",
              a: "Oui. Chaque studio possède ses propres scripts, médias et projets isolés selon votre abonnement.",
            },
          ].map((item, i) => (
            <div key={i} className="p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs shadow-xs">
              <h4 className="font-semibold text-zinc-900 dark:text-white mb-1.5">
                {item.q}
              </h4>
              <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t border-zinc-200 dark:border-zinc-800 text-center text-xs text-zinc-500 dark:text-zinc-400 bg-white dark:bg-zinc-950 relative z-10 space-y-2">
        <p className="font-medium text-zinc-700 dark:text-zinc-300">CreatorFlow AI</p>
        <p className="text-[11px] text-zinc-500 dark:text-zinc-500">
          Plateforme de production et de distribution multi-canaux pour créateurs et équipes.
        </p>
        <div className="flex items-center justify-center gap-4 text-[11px] pt-1">
          <a href="/terms" className="hover:text-zinc-900 dark:hover:text-white underline underline-offset-2">
            Terms of Service
          </a>
          <span>•</span>
          <a href="/privacy" className="hover:text-zinc-900 dark:hover:text-white underline underline-offset-2">
            Privacy Policy
          </a>
        </div>
      </footer>
    </div>
  );
};
