import React, { useState, useEffect } from 'react';
import { Sidebar, PageId } from './components/Sidebar';
import { Header } from './components/Header';
import { AuthModal } from './components/AuthModal';
import { ProfileModal, UserProfileData } from './components/ProfileModal';
import { LandingPage } from './pages/LandingPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { CreateContentPage } from './pages/CreateContentPage';
import { VideoStudioPage } from './pages/VideoStudioPage';
import { ImageVoiceStudioPage } from './pages/ImageVoiceStudioPage';
import { SocialAccountsPage } from './pages/SocialAccountsPage';
import { PublisherPage } from './pages/PublisherPage';
import { CalendarPage } from './pages/CalendarPage';
import { MediaLibraryPage } from './pages/MediaLibraryPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BrandStudioPage } from './pages/BrandStudioPage';
import { TeamClientsPage } from './pages/TeamClientsPage';
import { BillingPage } from './pages/BillingPage';
import { AdminPage } from './pages/AdminPage';
import { LegalPage } from './pages/LegalPage';
import { TrendsPage } from './pages/TrendsPage';
import { ShortFilmPage } from './pages/ShortFilmPage';
import { ViralHooksPage } from './pages/ViralHooksPage';
import { AutomationPage } from './pages/AutomationPage';
import { getCurrentSession, getStoredUser, signOut, AuthUser } from './lib/supabase';
import { apiFetch, getOrCreateDeviceId } from './lib/api';
import { loadBrandSettings, applyBrandTheme } from './lib/brandTheme';
import { PRICING_PLANS, PricingPlan } from '@creatorflow/shared';
type PlanTier = PricingPlan['id'];
import {
  ACTIVE_WORKSPACE_KEY,
  WORKSPACE_CHANGED_EVENT,
  STUDIO_UPDATED_EVENT,
} from './lib/studioBridge';

const DEFAULT_PROFILE: UserProfileData = {
  fullName: 'Alexandre Martin',
  email: 'createur@creatorflow.ai',
  birthDate: '1996-05-14',
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face',
  role: 'Créateur Solo',
  bio: 'Créateur de contenu vidéo axé sur la technologie, les tutoriels et la productivité.',
  socialHandles: {
    youtube: '@AlexandreTech',
    tiktok: '@alex_creates',
    instagram: '@alexandre.flow',
    linkedin: 'alexandre-martin',
    twitter: '@alex_flow',
  }
};

export function App() {
  const [currentPage, setCurrentPage] = useState<PageId>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has('youtube_oauth')) return 'social-accounts';
      if (window.location.pathname === '/terms') return 'terms';
      if (window.location.pathname === '/privacy') return 'privacy';
      if (params.has('admin') || window.location.pathname === '/admin') return 'admin';
      const savedPage = localStorage.getItem('cf_current_page') as PageId | null;
      if (savedPage) return savedPage;
      if (!getStoredUser()) return 'landing';
    } catch {}
    return 'dashboard';
  });

  useEffect(() => {
    try {
      localStorage.setItem('cf_current_page', currentPage);
    } catch {}
  }, [currentPage]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() => getStoredUser());

  const [userCredits, setUserCredits] = useState<number>(() => {
    try {
      // Nettoyer l'ancien stockage global non lié à un utilisateur (qui causait un faux solde)
      localStorage.removeItem('cf_user_credits');
      const u = getStoredUser();
      if (!u) return 0;
      const saved = localStorage.getItem(`cf_user_credits::${u.id}`);
      if (saved !== null) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed >= 0) return parsed;
      }
      return 50;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    try {
      if (currentUser?.id) {
        localStorage.setItem(`cf_user_credits::${currentUser.id}`, String(userCredits));
      }
    } catch {}
  }, [userCredits, currentUser]);

  // Load profile from localStorage if exists
  const [userProfile, setUserProfile] = useState<UserProfileData>(() => {
    try {
      const saved = localStorage.getItem('cf_user_profile');
      return saved ? JSON.parse(saved) : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  // Plan d'abonnement actif (détermine la limite de studios et les crédits)
  const [selectedPlan, setSelectedPlan] = useState<PlanTier>(() => {
    try {
      const saved = localStorage.getItem('cf_selected_plan') as PlanTier | null;
      if (saved && PRICING_PLANS.some((p) => p.id === saved)) return saved;
    } catch {}
    return 'free';
  });

  useEffect(() => {
    try {
      localStorage.setItem('cf_selected_plan', selectedPlan);
    } catch {}
  }, [selectedPlan]);

  const activePlan = PRICING_PLANS.find((p) => p.id === selectedPlan) || PRICING_PLANS[0];
  const maxWorkspaces = activePlan.maxWorkspaces;
  const isFreePlan = selectedPlan === 'free';

  const [creditTransactions, setCreditTransactions] = useState<
    Array<{ id: string; date: string; desc: string; amount: number; reason: string }>
  >(() => {
    try {
      const saved = localStorage.getItem('cf_credit_transactions');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [
      {
        id: 'tx-init',
        date: new Date().toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }),
        desc: `Allocation initiale (${activePlan.name})`,
        amount: activePlan.creditsPerMonth,
        reason: 'Abonnement',
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem('cf_credit_transactions', JSON.stringify(creditTransactions));
    } catch {}
  }, [creditTransactions]);

  const recordTransaction = (desc: string, amount: number, reason: string) => {
    const entry = {
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: new Date().toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }),
      desc,
      amount,
      reason,
    };
    setCreditTransactions((prev) => [entry, ...prev].slice(0, 50));
  };

  // Dynamic user-owned studios
  const [workspaces, setWorkspaces] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('cf_workspaces');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    const firstName = userProfile.fullName.split(' ')[0] || 'Principal';
    return [`Studio ${firstName}`];
  });

  const [currentWorkspace, setCurrentWorkspace] = useState<string>(() => {
    try {
      const savedWs = localStorage.getItem(ACTIVE_WORKSPACE_KEY);
      if (savedWs && workspaces.includes(savedWs)) return savedWs;
    } catch {}
    const first = workspaces[0] || 'Studio Principal';
    try {
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, first);
    } catch {}
    return first;
  });

  const handleSelectWorkspace = (ws: string) => {
    try {
      localStorage.setItem(ACTIVE_WORKSPACE_KEY, ws);
    } catch {}
    setCurrentWorkspace(ws);
    window.dispatchEvent(new CustomEvent(WORKSPACE_CHANGED_EVENT, { detail: ws }));
    window.dispatchEvent(new CustomEvent(STUDIO_UPDATED_EVENT));
  };

  // Dark / Light Theme Management
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const savedTheme = localStorage.getItem('cf_theme');
      if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
    } catch {}
    return 'dark';
  });

  useEffect(() => {
    applyBrandTheme(loadBrandSettings());

    // Enregistrer l'identifiant d'appareil pour la supervision admin
    try {
      getOrCreateDeviceId();
      apiFetch('/api/health').catch(() => {});
    } catch {}
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('cf_theme', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Persist profile changes
  const handleSaveProfile = (updated: UserProfileData) => {
    setUserProfile(updated);
    try {
      localStorage.setItem('cf_user_profile', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }

    // Auto-update default studio name if matching first name
    const firstName = updated.fullName.split(' ')[0];
    if (firstName && workspaces.length > 0 && workspaces[0].startsWith('Studio ')) {
      const newStudioName = `Studio ${firstName}`;
      const updatedWorkspaces = [newStudioName, ...workspaces.slice(1)];
      setWorkspaces(updatedWorkspaces);
      if (currentWorkspace === workspaces[0]) {
        setCurrentWorkspace(newStudioName);
      }
      try {
        localStorage.setItem('cf_workspaces', JSON.stringify(updatedWorkspaces));
      } catch (e) {}
    }
  };

  const handleCreateWorkspace = (name: string): { ok: boolean; error?: string } => {
    const trimmed = name.trim();
    if (!trimmed) {
      return { ok: false, error: 'Veuillez saisir un nom de studio.' };
    }
    if (workspaces.some((w) => w.toLowerCase() === trimmed.toLowerCase())) {
      return { ok: false, error: 'Un studio avec ce nom existe déjà.' };
    }
    if (workspaces.length >= maxWorkspaces) {
      return {
        ok: false,
        error: `Limite atteinte (${workspaces.length}/${maxWorkspaces} studio${maxWorkspaces > 1 ? 's' : ''}) pour l'offre ${activePlan.name}. Passez à un abonnement supérieur.`,
      };
    }

    const updated = [...workspaces, trimmed];
    setWorkspaces(updated);
    try {
      localStorage.setItem('cf_workspaces', JSON.stringify(updated));
    } catch (e) {}
    handleSelectWorkspace(trimmed);
    return { ok: true };
  };

  const applyUserSession = (user: AuthUser | null) => {
    setCurrentUser(user);
    if (!user) {
      setUserCredits(0);
      return;
    }
    setUserProfile((prev) => ({
      ...prev,
      email: user.email || prev.email,
      fullName: user.fullName || prev.fullName,
    }));
    try {
      const saved = localStorage.getItem(`cf_user_credits::${user.id}`);
      if (saved !== null && Number.isFinite(Number(saved))) {
        setUserCredits(Number(saved));
      } else {
        setUserCredits(activePlan.creditsPerMonth);
      }
    } catch {
      setUserCredits(50);
    }
  };

  // Vérifier la session serveur au chargement
  useEffect(() => {
    getCurrentSession().then((session) => {
      applyUserSession(session?.user || null);
    });
  }, []);

  const handleSignOut = async () => {
    await signOut();
    applyUserSession(null);
  };

  const deductCredits = (amount: number, desc = 'Génération IA', reason = 'Consommation'): boolean => {
    if (!currentUser) {
      setAuthModalOpen(true);
      return false;
    }
    if (userCredits < amount) return false;
    setUserCredits((prev) => prev - amount);
    recordTransaction(desc, -amount, reason);
    return true;
  };

  const addCredits = (amount: number, desc = 'Recharge de crédits', reason = 'Achat') => {
    const safeAmount = Math.max(1, Math.round(amount));
    setUserCredits((prev) => prev + safeAmount);
    recordTransaction(desc, safeAmount, reason);
  };

  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  // Vérifier un retour de paiement (?checkout=success)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkoutState = params.get('checkout');
    let sessionId = params.get('session_id');
    if (!sessionId) {
      try {
        sessionId = localStorage.getItem('cf_pending_checkout_id');
      } catch {}
    }

    if (checkoutState === 'cancelled') {
      try {
        localStorage.removeItem('cf_pending_checkout_id');
      } catch {}
      setCheckoutNotice('Paiement annulé. Aucun débit effectué et aucun crédit ajouté.');
      setCurrentPage('billing');
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }

    if (checkoutState === 'success' && sessionId) {
      setCurrentPage('billing');
      apiFetch(`/api/credits/verify-session?session_id=${encodeURIComponent(sessionId)}`)
        .then(async (r) => {
          const json = await r.json().catch(() => ({}));
          if (!r.ok || !json?.success) {
            throw new Error(json?.error || 'Vérification du paiement échouée.');
          }
          const { kind, credits, planId } = json.data;
          if (kind === 'credit_pack' && credits > 0) {
            addCredits(credits, `Achat vérifié (+${credits} crédits)`, 'Paiement validé');
            setCheckoutNotice(`Paiement confirmé : +${credits} crédits ajoutés à votre compte.`);
          } else if (kind === 'subscription' && planId) {
            const nextPlan = PRICING_PLANS.find((p) => p.id === planId);
            if (nextPlan) {
              setSelectedPlan(nextPlan.id);
              if (credits > 0) {
                addCredits(credits, `Souscription vérifiée (${nextPlan.name})`, 'Abonnement');
              }
              setCheckoutNotice(`Abonnement ${nextPlan.name} activé après vérification du paiement.`);
            }
          }
        })
        .catch((err: any) => {
          setCheckoutNotice(err?.message || 'Paiement non vérifié. Aucun crédit ajouté.');
        })
        .finally(() => {
          try {
            localStorage.removeItem('cf_pending_checkout_id');
          } catch {}
          window.history.replaceState({}, '', window.location.pathname);
        });
    }
  }, []);

  const handleSelectPlan = (newPlanId: PlanTier) => {
    if (newPlanId === selectedPlan) return;
    if (newPlanId === 'free') {
      setSelectedPlan('free');
      recordTransaction("Passage à l'offre Free (Découverte)", 0, 'Abonnement');
      setCheckoutNotice('Vous êtes passé sur l’offre Free (Découverte).');
    }
  };

  // If viewing the public presentation website
  if (currentPage === 'landing') {
    return (
      <>
        <LandingPage 
          onGetStarted={() => setCurrentPage(currentUser ? 'dashboard' : 'trends')} 
          onOpenAuthModal={() => setAuthModalOpen(true)}
          onOpenTrends={() => setCurrentPage('trends')}
          currentUser={currentUser}
          onSignOut={handleSignOut}
        />
        <AuthModal 
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthSuccess={(user) => {
            setCurrentUser(user);
          }}
        />
      </>
    );
  }

  if (currentPage === 'terms' || currentPage === 'privacy') {
    return (
      <LegalPage
        mode={currentPage}
        onBack={() => {
          window.history.replaceState({}, '', '/');
          setCurrentPage(currentUser ? 'dashboard' : 'landing');
        }}
      />
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Responsive Sidebar Navigation */}
      <Sidebar 
        currentPage={currentPage} 
        onSelectPage={setCurrentPage} 
        userCredits={userCredits}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        currentUser={currentUser}
        userProfile={userProfile}
        onOpenProfileModal={() => setProfileModalOpen(true)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onSignOut={handleSignOut}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0 bg-zinc-50 dark:bg-zinc-950 relative">
        <Header 
          onNewProject={() => setCurrentPage('create-content')} 
          userCredits={userCredits}
          onOpenMobileMenu={() => setMobileOpen(true)}
          currentUser={currentUser}
          userProfile={userProfile}
          onOpenProfileModal={() => setProfileModalOpen(true)}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          workspaces={workspaces}
          currentWorkspace={currentWorkspace}
          onSelectWorkspace={handleSelectWorkspace}
          onCreateWorkspace={handleCreateWorkspace}
          maxWorkspaces={maxWorkspaces}
          currentPlanName={activePlan.name}
          onOpenBilling={() => setCurrentPage('billing')}
          theme={theme}
          onToggleTheme={toggleTheme}
        />

        <main className="flex-1 overflow-y-auto p-4 md:p-8 relative z-10">
          {!currentUser && currentPage !== 'trends' && currentPage !== 'admin' ? (
            <div className="max-w-lg mx-auto mt-12 p-8 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center space-y-4 shadow-xs">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Connexion requise
              </h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Pour protéger vos données, gérer vos studios, utiliser vos crédits et exporter vos créations, connectez-vous ou créez un compte. Seul l’onglet <strong>Nouvelles tendances</strong> est accessible sans connexion.
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold transition-colors"
                >
                  Se connecter / Créer un compte
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage('trends')}
                  className="px-5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                >
                  Voir les Nouvelles tendances
                </button>
              </div>
            </div>
          ) : (
            <>
              {currentPage === 'dashboard' && (
                <DashboardPage 
                  onNavigate={setCurrentPage} 
                  userCredits={userCredits} 
                  currentWorkspace={currentWorkspace}
                  userName={userProfile.fullName}
                />
              )}

              {currentPage === 'onboarding' && (
                <OnboardingPage onComplete={() => setCurrentPage('dashboard')} />
              )}

              <div className={currentPage === 'create-content' ? 'block' : 'hidden'}>
                <CreateContentPage onNavigate={setCurrentPage} deductCredits={deductCredits} />
              </div>

              <div className={currentPage === 'short-film' ? 'block' : 'hidden'}>
                <ShortFilmPage onNavigate={setCurrentPage} deductCredits={deductCredits} />
              </div>

              <div className={currentPage === 'viral-hooks' ? 'block' : 'hidden'}>
                <ViralHooksPage onNavigate={setCurrentPage} deductCredits={deductCredits} />
              </div>

              {currentPage === 'trends' && (
                <TrendsPage onNavigate={setCurrentPage} isFreePlan={isFreePlan} />
              )}

              {currentPage === 'automations' && (
                <AutomationPage onNavigate={setCurrentPage} deductCredits={deductCredits} />
              )}

              <div className={currentPage === 'video-studio' ? 'block' : 'hidden'}>
                <VideoStudioPage onNavigate={setCurrentPage} deductCredits={deductCredits} isFreePlan={isFreePlan} />
              </div>

              <div className={currentPage === 'image-voice-studio' ? 'block' : 'hidden'}>
                <ImageVoiceStudioPage onNavigate={setCurrentPage} deductCredits={deductCredits} />
              </div>

              {currentPage === 'social-accounts' && (
                <SocialAccountsPage />
              )}

              {currentPage === 'publisher' && (
                <PublisherPage />
              )}

              {currentPage === 'calendar' && (
                <CalendarPage />
              )}

              {currentPage === 'media-library' && (
                <MediaLibraryPage onNavigate={setCurrentPage} />
              )}

              {currentPage === 'analytics' && (
                <AnalyticsPage />
              )}

              {currentPage === 'brand-studio' && (
                <BrandStudioPage />
              )}

              {currentPage === 'team-clients' && (
                <TeamClientsPage />
              )}

              {currentPage === 'billing' && (
                <BillingPage
                  userCredits={userCredits}
                  selectedPlan={selectedPlan}
                  onDowngradeToFree={() => handleSelectPlan('free')}
                  workspaceCount={workspaces.length}
                  transactions={creditTransactions}
                  checkoutNotice={checkoutNotice}
                  onClearCheckoutNotice={() => setCheckoutNotice(null)}
                />
              )}

              {currentPage === 'admin' && (
                <AdminPage />
              )}
            </>
          )}
        </main>
      </div>

      {/* Authentication Modal */}
      <AuthModal 
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(user) => {
          applyUserSession(user);
        }}
      />

      {/* Profile & User Identity Modal */}
      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        profile={userProfile}
        onSaveProfile={handleSaveProfile}
        onSignOut={handleSignOut}
        isLoggedIn={!!currentUser}
      />
    </div>
  );
}

export default App;

