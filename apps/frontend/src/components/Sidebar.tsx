import React from 'react';
import { UserProfileData } from './ProfileModal';
import { BrandLogo } from './BrandLogo';

export type PageId =
  | 'landing'
  | 'onboarding'
  | 'dashboard'
  | 'create-content'
  | 'short-film'
  | 'viral-hooks'
  | 'trends'
  | 'automations'
  | 'video-studio'
  | 'image-voice-studio'
  | 'social-accounts'
  | 'publisher'
  | 'calendar'
  | 'media-library'
  | 'analytics'
  | 'brand-studio'
  | 'team-clients'
  | 'billing'
  | 'admin'
  | 'terms'
  | 'privacy';

interface SidebarProps {
  currentPage: PageId;
  onSelectPage: (page: PageId) => void;
  userCredits: number;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  currentUser?: any;
  userProfile: UserProfileData;
  onOpenProfileModal: () => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onSelectPage,
  userCredits,
  mobileOpen = false,
  onCloseMobile,
  currentUser,
  userProfile,
  onOpenProfileModal,
  onOpenAuthModal,
  onSignOut,
  theme,
  onToggleTheme
}) => {
  const navSections = [
    {
      category: 'Général',
      items: [
        { id: 'dashboard' as PageId, label: 'Tableau de bord' },
        { id: 'landing' as PageId, label: 'Vitrine publique' },
        { id: 'onboarding' as PageId, label: 'Guide de démarrage' },
      ]
    },
    {
      category: 'Création & Studio',
      items: [
        { id: 'create-content' as PageId, label: 'Générateur de scripts' },
        { id: 'viral-hooks' as PageId, label: 'Hooks & Titres Viraux' },
        { id: 'short-film' as PageId, label: 'Court-métrage' },
        { id: 'trends' as PageId, label: 'Nouvelles tendances' },
        { id: 'automations' as PageId, label: 'Automatisations & Recyclage' },
        { id: 'video-studio' as PageId, label: 'Studio vidéo' },
        { id: 'image-voice-studio' as PageId, label: 'Audio & visuels' },
        { id: 'brand-studio' as PageId, label: 'Identité de marque' },
      ]
    },
    {
      category: 'Diffusion',
      items: [
        { id: 'publisher' as PageId, label: 'Publication multi-canal' },
        { id: 'calendar' as PageId, label: 'Planning éditorial' },
        { id: 'social-accounts' as PageId, label: 'Comptes connectés' },
        { id: 'media-library' as PageId, label: 'Médiathèque' },
      ]
    },
    {
      category: 'Paramètres',
      items: [
        { id: 'analytics' as PageId, label: 'Statistiques & portée' },
        { id: 'team-clients' as PageId, label: 'Espaces & équipes' },
        { id: 'billing' as PageId, label: 'Abonnement & crédits' },
      ]
    }
  ];

  const handleSelect = (page: PageId) => {
    onSelectPage(page);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      <aside className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-64 bg-white dark:bg-zinc-950 border-r border-zinc-200 dark:border-zinc-800 flex flex-col h-full
        transition-transform duration-200 ease-in-out
        ${mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Brand Header */}
        <div className="h-14 px-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={28} />
            <span className="font-semibold text-sm tracking-tight text-zinc-900 dark:text-white">
              CreatorFlow
            </span>
          </div>

          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white text-xs px-2 py-1"
            >
              Fermer
            </button>
          )}
        </div>

        {/* Credit Gauge */}
        <div className="p-3 border-b border-zinc-200 dark:border-zinc-800">
          <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800/80">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-500 dark:text-zinc-400 font-medium">
                Crédits restants
              </span>
              <span className="font-semibold text-zinc-900 dark:text-white">
                {userCredits} <span className="text-zinc-400 font-normal">/ 750</span>
              </span>
            </div>
            <div className="w-full bg-zinc-200 dark:bg-zinc-800 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className="studio-accent-bg h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, (userCredits / 750) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {navSections.map((section, idx) => (
            <div key={idx} className="space-y-0.5">
              <div className="px-2 mb-1 text-[11px] font-semibold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                {section.category}
              </div>
              {section.items.map((item) => {
                const isActive = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between ${
                      isActive
                        ? 'bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-white font-semibold shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 font-medium'
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-zinc-900 dark:bg-white"></span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* User Footer */}
        <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/40">
          <div className="mb-2.5 pb-2 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">Mode :</span>
            <button
              onClick={onToggleTheme}
              className="px-2.5 py-1 rounded-md bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 transition-colors flex items-center gap-1.5 font-medium shadow-xs"
            >
              {theme === 'dark' ? (
                <>
                  <svg className="w-3.5 h-3.5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                  <span>Clair</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                  <span>Sombre</span>
                </>
              )}
            </button>
          </div>

          {currentUser ? (
            <>
              <div
                onClick={onOpenProfileModal}
                className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-white dark:hover:bg-zinc-800/60 cursor-pointer transition-colors border border-transparent hover:border-zinc-200 dark:hover:border-zinc-800"
                title="Modifier votre profil"
              >
                <img
                  src={userProfile.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=face'}
                  alt="Avatar"
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 bg-zinc-200 dark:bg-zinc-800"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                    {userProfile.fullName}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    {userProfile.role}
                  </p>
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between text-xs">
                <button
                  onClick={onOpenProfileModal}
                  className="text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
                >
                  Modifier profil
                </button>
                <button
                  onClick={onSignOut}
                  className="text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 transition-colors"
                >
                  Déconnexion
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between text-xs py-1">
              <span className="text-zinc-500 dark:text-zinc-400">Visiteur (non connecté)</span>
              <button
                onClick={onOpenAuthModal}
                className="text-zinc-900 dark:text-white font-semibold hover:underline transition-colors"
              >
                Connexion
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};
