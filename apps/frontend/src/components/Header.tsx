import React, { useState } from 'react';
import { UserProfileData } from './ProfileModal';

interface HeaderProps {
  onNewProject: () => void;
  userCredits: number;
  onOpenMobileMenu: () => void;
  currentUser?: any;
  userProfile: UserProfileData;
  onOpenProfileModal: () => void;
  onOpenAuthModal: () => void;
  workspaces: string[];
  currentWorkspace: string;
  onSelectWorkspace: (ws: string) => void;
  onCreateWorkspace: (name: string) => { ok: boolean; error?: string };
  maxWorkspaces: number;
  currentPlanName: string;
  onOpenBilling: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onNewProject,
  userCredits,
  onOpenMobileMenu,
  currentUser,
  userProfile,
  onOpenProfileModal,
  onOpenAuthModal,
  workspaces,
  currentWorkspace,
  onSelectWorkspace,
  onCreateWorkspace,
  maxWorkspaces,
  currentPlanName,
  onOpenBilling,
  theme,
  onToggleTheme
}) => {
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [newStudioInput, setNewStudioInput] = useState('');
  const [isCreatingStudio, setIsCreatingStudio] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);

  const isStudioLimitReached = workspaces.length >= maxWorkspaces;

  const handleCreateStudioSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStudioError(null);
    if (newStudioInput.trim()) {
      const result = onCreateWorkspace(newStudioInput.trim());
      if (!result.ok) {
        setStudioError(result.error || 'Impossible de créer ce studio.');
        return;
      }
      setNewStudioInput('');
      setIsCreatingStudio(false);
      setShowWorkspaceMenu(false);
    }
  };

  return (
    <header className="h-14 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-4 md:px-6 flex items-center justify-between sticky top-0 z-30 transition-colors">
      {/* Left: Mobile Menu & Workspace Selector */}
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 transition-colors"
          aria-label="Ouvrir le menu"
        >
          <div className="w-4 h-3 flex flex-col justify-between">
            <span className="w-full h-[1.5px] bg-zinc-700 dark:bg-zinc-300 rounded"></span>
            <span className="w-full h-[1.5px] bg-zinc-700 dark:bg-zinc-300 rounded"></span>
            <span className="w-full h-[1.5px] bg-zinc-700 dark:bg-zinc-300 rounded"></span>
          </div>
        </button>

        {/* Dynamic Studio Selector */}
        <div className="relative">
          <button
            onClick={() => setShowWorkspaceMenu(!showWorkspaceMenu)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors shadow-xs"
          >
            <span className="font-semibold">{currentWorkspace}</span>
            <span className="text-[9px] text-zinc-500 ml-0.5">▼</span>
          </button>

          {showWorkspaceMenu && (
            <div className="absolute left-0 mt-2 w-64 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-xl py-2 z-50">
              <div className="px-3.5 py-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400 border-b border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
                <span>Espaces de création</span>
                <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                  {workspaces.length}/{maxWorkspaces}
                </span>
              </div>

              <div className="max-h-52 overflow-y-auto py-1">
                {workspaces.map((ws) => (
                  <button
                    key={ws}
                    onClick={() => {
                      onSelectWorkspace(ws);
                      setShowWorkspaceMenu(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between ${
                      currentWorkspace === ws
                        ? 'text-zinc-900 dark:text-white bg-zinc-100 dark:bg-zinc-900 font-semibold'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900/60'
                    }`}
                  >
                    <span className="truncate">{ws}</span>
                    {currentWorkspace === ws && <span className="text-zinc-900 dark:text-white text-xs font-bold">✓</span>}
                  </button>
                ))}
              </div>

              <div className="p-2.5 border-t border-zinc-100 dark:border-zinc-800 mt-1 space-y-2">
                {studioError && (
                  <p className="text-[11px] text-red-600 dark:text-red-400 leading-snug">
                    {studioError}
                  </p>
                )}
                {isStudioLimitReached ? (
                  <div className="space-y-1.5 px-1">
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                      Quota atteint ({workspaces.length}/{maxWorkspaces}) sur l'offre <strong>{currentPlanName}</strong>.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setShowWorkspaceMenu(false);
                        onOpenBilling();
                      }}
                      className="w-full py-1.5 px-2.5 rounded-md bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-[11px] font-semibold hover:opacity-90 transition-opacity"
                    >
                      Débloquer plus de studios
                    </button>
                  </div>
                ) : isCreatingStudio ? (
                  <form onSubmit={handleCreateStudioSubmit} className="space-y-2">
                    <input
                      type="text"
                      autoFocus
                      required
                      placeholder="Nom du nouvel espace..."
                      value={newStudioInput}
                      onChange={(e) => setNewStudioInput(e.target.value)}
                      className="w-full bg-zinc-50 dark:bg-zinc-900 border border-zinc-300 dark:border-zinc-700 rounded-md px-2.5 py-1.5 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-500"
                    />
                    <div className="flex items-center gap-1.5 justify-end">
                      <button
                        type="button"
                        onClick={() => { setIsCreatingStudio(false); setStudioError(null); }}
                        className="px-2.5 py-1 rounded text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 rounded bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 text-xs font-semibold"
                      >
                        Créer
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => { setIsCreatingStudio(true); setStudioError(null); }}
                    className="w-full text-left px-2 py-1 rounded text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors flex items-center gap-1.5"
                  >
                    <span>+</span>
                    <span>Créer un nouvel espace</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-2.5">
        <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 font-medium">
          {currentUser ? (
            <span><strong className="text-zinc-900 dark:text-white font-semibold">{userCredits}</strong> crédits</span>
          ) : (
            <button type="button" onClick={onOpenAuthModal} className="hover:underline">
              Non connecté
            </button>
          )}
        </div>

        <button
          onClick={onToggleTheme}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 transition-colors shadow-xs"
          title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
        >
          {theme === 'dark' ? (
            <>
              <svg className="w-3.5 h-3.5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
              <span className="hidden sm:inline text-xs font-medium">Clair</span>
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5 text-zinc-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
              <span className="hidden sm:inline text-xs font-medium">Sombre</span>
            </>
          )}
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors shadow-xs"
          >
            Alertes
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-xl py-2 z-50">
              <div className="px-3.5 py-1.5 border-b border-zinc-100 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 font-semibold flex items-center justify-between">
                <span>Notifications</span>
                <span className="text-[11px] text-zinc-400 font-normal">0 récente</span>
              </div>
              <div className="p-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                Aucune notification pour le moment. Les alertes de publication apparaîtront ici.
              </div>
            </div>
          )}
        </div>

        {/* Profile Button (visible uniquement une fois connecté) */}
        {currentUser ? (
          <button
            onClick={onOpenProfileModal}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 transition-colors shadow-xs"
            title="Modifier le profil et les paramètres"
          >
            <img
              src={userProfile.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&h=100&fit=crop&crop=face'}
              alt="Avatar"
              referrerPolicy="no-referrer"
              className="w-5 h-5 rounded-full object-cover border border-zinc-300 dark:border-zinc-700"
            />
            <span className="hidden md:inline font-medium max-w-[120px] truncate">{userProfile.fullName}</span>
          </button>
        ) : (
          <button
            onClick={onOpenAuthModal}
            className="px-3 py-1.5 rounded-lg bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-900 dark:text-white text-xs font-semibold transition-colors"
          >
            Connexion
          </button>
        )}

        <button
          onClick={onNewProject}
          className="px-4 py-1.5 rounded-lg studio-accent-bg hover:opacity-90 text-white text-xs font-semibold transition-opacity shadow-xs"
        >
          + Créer
        </button>
      </div>
    </header>
  );
};
