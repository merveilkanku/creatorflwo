import React, { useMemo } from 'react';
import { PageId } from '../components/Sidebar';

interface DashboardPageProps {
  onNavigate: (page: PageId) => void;
  userCredits: number;
  currentWorkspace: string;
  userName: string;
}

interface StoredAccount {
  id: string;
  platform: string;
  displayName: string;
  handle: string;
  status: string;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  userCredits,
  currentWorkspace,
  userName
}) => {
  const connectedAccounts = useMemo<StoredAccount[]>(() => {
    try {
      const saved = localStorage.getItem('cf_social_accounts');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed.filter((a) => a.status === 'connected') : [];
    } catch {
      return [];
    }
  }, []);

  const quickMetrics = [
    { label: 'Crédits disponibles', value: `${userCredits}`, sub: 'Solde actif sur votre compte' },
    { label: 'Vues consolidées', value: '—', sub: 'Disponible après publication' },
    { label: 'Taux d’engagement', value: '—', sub: 'Disponible après synchronisation' },
    {
      label: 'Comptes connectés',
      value: `${connectedAccounts.length}`,
      sub: connectedAccounts.length > 0 ? 'Réseaux configurés' : 'Aucun compte relié'
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Banner */}
      <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-xs font-medium mb-2">
            <span>Espace de travail</span>
            <span className="font-semibold text-zinc-900 dark:text-white">{currentWorkspace}</span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            {currentWorkspace}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Géré par <span className="text-zinc-800 dark:text-zinc-200 font-medium">{userName}</span>.
          </p>
        </div>

        <button
          onClick={() => onNavigate('create-content')}
          className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 font-semibold text-xs transition-colors self-start md:self-auto shadow-xs"
        >
          + Créer un nouveau contenu
        </button>
      </div>

      {/* Synthesis Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {quickMetrics.map((m, idx) => (
          <div key={idx} className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
            <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">{m.label}</span>
            <div className="mt-3">
              <div className="text-2xl font-bold text-zinc-900 dark:text-white tracking-tight">{m.value}</div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{m.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Launchpad */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
              Rédiger un script avec l’IA
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
              Définissez votre sujet ou une idée clé. L’IA conçoit le déroulé chronométré, l’accroche (0-3s), le texte de voix-off et les variantes pour TikTok, YouTube Shorts et Instagram Reels.
            </p>
          </div>
          <button
            onClick={() => onNavigate('create-content')}
            className="w-full sm:w-auto self-start px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 text-xs font-semibold transition-colors shadow-xs"
          >
            Ouvrir le générateur de scripts
          </button>
        </div>

        <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors">
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
              Connecter vos comptes de diffusion
            </h3>
            <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1.5 leading-relaxed">
              Associez vos comptes YouTube, TikTok, Instagram, LinkedIn et X pour centraliser vos canaux et préparer vos publications.
            </p>
          </div>
          <button
            onClick={() => onNavigate('social-accounts')}
            className="w-full sm:w-auto self-start px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-xs font-semibold transition-colors shadow-xs"
          >
            Connecter les réseaux sociaux
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent productions */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Productions récentes
            </h2>
            <button
              onClick={() => onNavigate('publisher')}
              className="text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
            >
              Voir la diffusion
            </button>
          </div>

          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs p-8 text-center space-y-3">
            <p className="text-sm font-medium text-zinc-900 dark:text-white">
              Aucune production enregistrée pour le moment
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              Commencez par générer un script ou configurer un rendu vidéo pour voir vos productions apparaître ici.
            </p>
            <button
              onClick={() => onNavigate('create-content')}
              className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white text-xs font-semibold transition-colors"
            >
              Créer un premier script
            </button>
          </div>
        </div>

        {/* Social Accounts status */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Comptes connectés
            </h2>
            <button
              onClick={() => onNavigate('social-accounts')}
              className="text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-medium"
            >
              Gérer
            </button>
          </div>

          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs p-3 space-y-2 text-xs">
            {connectedAccounts.length > 0 ? (
              connectedAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-100 dark:border-zinc-800"
                >
                  <div className="min-w-0 pr-2">
                    <span className="font-semibold text-zinc-900 dark:text-white block truncate">
                      {acc.displayName}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate block">
                      {acc.handle}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] text-zinc-700 dark:text-zinc-300 font-medium">
                      Actif
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  </div>
                </div>
              ))
            ) : (
              <div className="p-4 text-center text-zinc-500 dark:text-zinc-400 space-y-2">
                <p>Aucun compte connecté.</p>
                <button
                  onClick={() => onNavigate('social-accounts')}
                  className="text-xs font-semibold text-zinc-900 dark:text-white hover:underline"
                >
                  Ajouter un compte
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
