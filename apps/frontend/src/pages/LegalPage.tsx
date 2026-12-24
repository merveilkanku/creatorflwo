import React from 'react';
import { BrandLogo } from '../components/BrandLogo';

interface LegalPageProps {
  mode: 'terms' | 'privacy';
  onBack: () => void;
}

export const LegalPage: React.FC<LegalPageProps> = ({ mode, onBack }) => {
  const isTerms = mode === 'terms';

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 py-10 px-4">
      <div className="max-w-3xl mx-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 md:p-8 space-y-6 shadow-sm">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={28} />
            <span className="font-semibold text-sm text-zinc-900 dark:text-white">CreatorFlow</span>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Retour à l’application
          </button>
        </div>

        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
            {isTerms ? 'Conditions d’utilisation (Terms of Service)' : 'Politique de confidentialité (Privacy Policy)'}
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Dernière mise à jour : 24 décembre 2026
          </p>
        </div>

        {isTerms ? (
          <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
            <section>
              <h2 className="font-semibold text-zinc-900 dark:text-white mb-1">1. Acceptation des conditions</h2>
              <p>
                En utilisant CreatorFlow (application Web, Desktop ou Mobile), vous acceptez les présentes conditions d’utilisation et les lois applicables.
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-zinc-900 dark:text-white mb-1">2. Objet du service</h2>
              <p>
                CreatorFlow fournit des outils de rédaction de scripts, de synthèse vocale, de montage vidéo et de publication autorisée vers vos comptes sociaux connectés (YouTube, TikTok, etc.).
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-zinc-900 dark:text-white mb-1">3. Comptes sociaux connectés (OAuth 2.0)</h2>
              <p>
                Lorsque vous connectez un compte tiers (TikTok, YouTube), vous autorisez uniquement CreatorFlow à lire les informations de votre chaîne et à publier les vidéos que vous déclenchez explicitement.
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-zinc-900 dark:text-white mb-1">4. Propriété du contenu & Révocation</h2>
              <p>
                Vous conservez l’entière propriété de vos vidéos, audios et scripts. Vous pouvez révoquer l’accès à tout moment depuis la page Comptes connectés. Contact : irmerveilkanku@gmail.com.
              </p>
            </section>
          </div>
        ) : (
          <div className="space-y-4 text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
            <section>
              <h2 className="font-semibold text-zinc-900 dark:text-white mb-1">1. Données collectées</h2>
              <p>
                CreatorFlow collecte uniquement les informations de votre compte utilisateur (email, nom d’affichage) et les jetons OAuth nécessaires lorsque vous connectez un réseau social (TikTok, YouTube).
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-zinc-900 dark:text-white mb-1">2. Utilisation des données</h2>
              <p>
                Vos données servent exclusivement à maintenir votre session, afficher votre chaîne connectée et publier les vidéos que vous choisissez d’envoyer. Aucune donnée n’est vendue à des tiers.
              </p>
            </section>
            <section>
              <h2 className="font-semibold text-zinc-900 dark:text-white mb-1">3. Sécurité des jetons & Suppression</h2>
              <p>
                Les jetons d’accès et de rafraîchissement sont chiffrés côté serveur. La déconnexion ou suppression d’un compte supprime immédiatement ses jetons. Pour toute demande : irmerveilkanku@gmail.com.
              </p>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
