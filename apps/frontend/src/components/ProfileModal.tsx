import React, { useState, useEffect } from 'react';

export interface UserProfileData {
  id?: string;
  email: string;
  fullName: string;
  birthDate: string;
  avatarUrl: string;
  role: string;
  bio: string;
  socialHandles: {
    youtube: string;
    tiktok: string;
    instagram: string;
    linkedin: string;
    twitter: string;
  };
}

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfileData;
  onSaveProfile: (updatedProfile: UserProfileData) => void;
  onSignOut: () => void;
  isLoggedIn: boolean;
}

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&h=150&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&h=150&fit=crop&crop=face',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&h=150&fit=crop&crop=face',
];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  profile,
  onSaveProfile,
  onSignOut,
  isLoggedIn
}) => {
  const [formData, setFormData] = useState<UserProfileData>(profile);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setFormData(profile);
  }, [profile]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(formData);
    setSavedNotice(true);
    setTimeout(() => {
      setSavedNotice(false);
      onClose();
    }, 800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 shadow-2xl my-8">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-sm transition-colors"
          aria-label="Fermer"
        >
          ✕
        </button>

        <div className="mb-6 pb-4 border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
            Paramètres du profil
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Gérez vos informations personnelles, votre identité créateur et vos accès.
          </p>
        </div>

        {savedNotice && (
          <div className="mb-4 p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-xs text-center font-medium">
            Modifications enregistrées avec succès.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
              Photo de profil
            </label>
            <div className="flex items-center gap-4">
              <img
                src={formData.avatarUrl || PRESET_AVATARS[0]}
                alt="Avatar"
                className="w-14 h-14 rounded-full object-cover border-2 border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800"
              />
              <div className="flex-1">
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-1.5">Choisir un portrait :</p>
                <div className="flex items-center gap-2">
                  {PRESET_AVATARS.map((url, idx) => (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => setFormData({ ...formData, avatarUrl: url })}
                      className={`w-7 h-7 rounded-full overflow-hidden border transition-all ${
                        formData.avatarUrl === url ? 'border-zinc-400 dark:border-zinc-600 ring-2 ring-zinc-400/40' : 'border-zinc-300 dark:border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      <img src={url} alt={`Portrait ${idx + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Nom complet
              </label>
              <input
                type="text"
                required
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder="Alexandre Martin"
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Date de naissance
              </label>
              <input
                type="date"
                value={formData.birthDate || ''}
                onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400 transition-colors"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Adresse email
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                Rôle & statut
              </label>
              <select
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400 transition-colors"
              >
                <option value="Créateur Solo">Créateur Solo</option>
                <option value="Producteur Média">Producteur Média</option>
                <option value="Responsable Agence">Responsable Agence</option>
                <option value="Directeur Artistique">Directeur Artistique</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
              Identités sur les réseaux
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mb-1">YouTube</span>
                <input
                  type="text"
                  placeholder="@chaine"
                  value={formData.socialHandles.youtube}
                  onChange={(e) => setFormData({
                    ...formData,
                    socialHandles: { ...formData.socialHandles, youtube: e.target.value }
                  })}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400 transition-colors"
                />
              </div>
              <div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mb-1">TikTok</span>
                <input
                  type="text"
                  placeholder="@compte"
                  value={formData.socialHandles.tiktok}
                  onChange={(e) => setFormData({
                    ...formData,
                    socialHandles: { ...formData.socialHandles, tiktok: e.target.value }
                  })}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400 transition-colors"
                />
              </div>
              <div>
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block mb-1">Instagram</span>
                <input
                  type="text"
                  placeholder="@profil"
                  value={formData.socialHandles.instagram}
                  onChange={(e) => setFormData({
                    ...formData,
                    socialHandles: { ...formData.socialHandles, instagram: e.target.value }
                  })}
                  className="w-full rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-400 transition-colors"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
            {isLoggedIn ? (
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 dark:bg-red-950/30 dark:hover:bg-red-950/60 border border-red-200 dark:border-red-800/40 text-red-600 dark:text-red-300 text-xs font-medium transition-colors"
              >
                Se déconnecter
              </button>
            ) : (
              <span className="text-xs text-zinc-400">Session locale</span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-xs font-medium transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-white dark:hover:bg-zinc-100 dark:text-zinc-900 text-xs font-semibold transition-colors shadow-xs"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
