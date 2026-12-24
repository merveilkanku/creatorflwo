import React, { useState, useEffect } from 'react';
import { apiFetch } from '../lib/api';
import { PRICING_PLANS, PricingPlan } from '@creatorflow/shared';
type PlanTier = PricingPlan['id'];

interface CreditTx {
  id: string;
  date: string;
  desc: string;
  amount: number;
  reason: string;
}

interface BillingPageProps {
  userCredits: number;
  selectedPlan: PlanTier;
  onDowngradeToFree: () => void;
  workspaceCount: number;
  transactions: CreditTx[];
  checkoutNotice?: string | null;
  onClearCheckoutNotice?: () => void;
}

const CREDIT_PACKS = [
  { id: 'pack_200', pts: 200, price: '10 $' },
  { id: 'pack_500', pts: 500, price: '22 $' },
  { id: 'pack_1200', pts: 1200, price: '45 $' },
];

export const BillingPage: React.FC<BillingPageProps> = ({
  userCredits,
  selectedPlan,
  onDowngradeToFree,
  workspaceCount,
  transactions,
  checkoutNotice,
  onClearCheckoutNotice,
}) => {
  const [showTopUp, setShowTopUp] = useState(false);
  const [paymentEnabled, setPaymentEnabled] = useState<boolean | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);
  const [isProcessingCheckout, setIsProcessingCheckout] = useState(false);

  const activePlan = PRICING_PLANS.find((p) => p.id === selectedPlan) || PRICING_PLANS[0];

  useEffect(() => {
    apiFetch('/api/credits/wallet')
      .then((r) => r.json())
      .then((json) => {
        if (typeof json?.data?.paymentEnabled === 'boolean') {
          setPaymentEnabled(json.data.paymentEnabled);
        }
      })
      .catch(() => setPaymentEnabled(false));
  }, []);

  const handleCheckoutPack = async (packId: string) => {
    setBillingError(null);
    setIsProcessingCheckout(true);
    try {
      const res = await apiFetch('/api/credits/checkout-pack', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.url) {
        setBillingError(json?.error || 'Paiement requis : impossible d’ouvrir le terminal de paiement.');
        return;
      }
      if (json.sessionId) {
        try {
          localStorage.setItem('cf_pending_checkout_id', json.sessionId);
        } catch {}
      }
      window.location.href = json.url;
    } catch {
      setBillingError('Impossible de joindre le service de paiement.');
    } finally {
      setIsProcessingCheckout(false);
    }
  };

  const handleSelectOrSubscribePlan = async (plan: PricingPlan) => {
    setBillingError(null);
    if (plan.id === selectedPlan) return;

    if (plan.id === 'free' || plan.priceMonthly === 0) {
      onDowngradeToFree();
      return;
    }

    setIsProcessingCheckout(true);
    try {
      const res = await apiFetch('/api/credits/checkout-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId: plan.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.url) {
        setBillingError(json?.error || 'Souscription impossible sans paiement vérifié.');
        return;
      }
      if (json.sessionId) {
        try {
          localStorage.setItem('cf_pending_checkout_id', json.sessionId);
        } catch {}
      }
      window.location.href = json.url;
    } catch {
      setBillingError('Impossible de joindre le service de paiement.');
    } finally {
      setIsProcessingCheckout(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
          Facturation & crédits
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Solde de calcul en temps réel, vérification des paiements et journal comptable.
        </p>
      </div>

      {checkoutNotice && (
        <div className="p-3.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 text-xs text-zinc-800 dark:text-zinc-200 flex items-center justify-between gap-3">
          <span>{checkoutNotice}</span>
          {onClearCheckoutNotice && (
            <button
              type="button"
              onClick={onClearCheckoutNotice}
              className="text-zinc-500 hover:text-zinc-900 dark:hover:text-white font-semibold"
            >
              ✕
            </button>
          )}
        </div>
      )}

      {billingError && (
        <div className="p-3.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
          <span>{billingError}</span>
          <button
            type="button"
            onClick={() => setBillingError(null)}
            className="font-semibold"
          >
            ✕
          </button>
        </div>
      )}

      {paymentEnabled === false && (
        <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-xs text-zinc-700 dark:text-zinc-300">
          Le paiement en ligne n’est pas encore activé côté serveur. Aucun crédit ni abonnement payant ne peut être ajouté sans transaction vérifiée.
        </div>
      )}

      {/* Credit Wallet */}
      <div className="p-6 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
        <div className="space-y-1">
          <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium uppercase tracking-wider">Solde disponible</span>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-extrabold text-zinc-900 dark:text-white tracking-tight">{userCredits}</span>
            <span className="text-sm text-zinc-500">crédits</span>
          </div>
          <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-1">
            Offre active : <strong className="text-zinc-700 dark:text-zinc-300">{activePlan.name}</strong> ({activePlan.creditsPerMonth} crédits/mois · {workspaceCount}/{activePlan.maxWorkspaces} studio{activePlan.maxWorkspaces > 1 ? 's' : ''}).
          </p>
        </div>

        <button
          onClick={() => {
            setBillingError(null);
            setShowTopUp(true);
          }}
          className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-sm transition-all self-start md:self-auto shadow-sm"
        >
          Acheter des crédits
        </button>
      </div>

      {/* Plans */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Formules d'abonnement</h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {PRICING_PLANS.map((plan) => {
            const isCurrent = selectedPlan === plan.id;
            return (
              <div
                key={plan.id}
                className={`p-4 rounded-xl border flex flex-col justify-between transition-all ${
                  isCurrent
                    ? 'border-zinc-400 dark:border-zinc-600 bg-white dark:bg-zinc-900 shadow-sm'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700'
                }`}
              >
                <div>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-white">{plan.name}</h3>
                  <div className="mt-2 text-2xl font-bold text-zinc-900 dark:text-white">{plan.priceMonthly}$<span className="text-xs text-zinc-400 font-normal">/mois</span></div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-medium">{plan.creditsPerMonth} crédits/mois</p>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-300 mt-1">
                    {plan.maxWorkspaces} studio{plan.maxWorkspaces > 1 ? 's' : ''} isolé{plan.maxWorkspaces > 1 ? 's' : ''}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isCurrent || isProcessingCheckout}
                  onClick={() => handleSelectOrSubscribePlan(plan)}
                  className={`mt-4 w-full py-1.5 rounded-lg text-xs font-semibold transition-all disabled:opacity-70 ${
                    isCurrent
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                      : 'border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:border-zinc-900 dark:hover:border-zinc-600'
                  }`}
                >
                  {isCurrent
                    ? `Actif (${workspaceCount}/${plan.maxWorkspaces})`
                    : plan.priceMonthly === 0
                      ? 'Passer en Free'
                      : 'Souscrire'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Ledger */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Journal des opérations</h3>
          <span className="text-xs text-zinc-400">Traçabilité non destructrice</span>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
          {transactions.map((tx) => (
            <div key={tx.id} className="p-3.5 flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
              <div>
                <p className="font-medium text-zinc-900 dark:text-white">{tx.desc}</p>
                <div className="flex items-center gap-2 mt-0.5">
                  <p className="text-zinc-400">{tx.date}</p>
                  <span className="text-zinc-300 dark:text-zinc-600">·</span>
                  <p className="text-zinc-400">{tx.reason}</p>
                </div>
              </div>

              <span className={`font-bold text-sm ${tx.amount > 0 ? 'text-zinc-700 dark:text-zinc-300' : 'text-zinc-700 dark:text-zinc-300'}`}>
                {tx.amount > 0 ? `+${tx.amount}` : tx.amount} pts
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Top-up modal (paiement vérifié requis) */}
      {showTopUp && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-zinc-900 dark:text-white">Packs de crédits</h3>
              <button
                onClick={() => setShowTopUp(false)}
                className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-sm transition-colors"
                aria-label="Fermer"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Sélectionnez un pack pour passer au paiement sécurisé. Les crédits sont ajoutés uniquement après confirmation du paiement.
            </p>

            {billingError && (
              <div className="p-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300">
                {billingError}
              </div>
            )}

            <div className="space-y-2">
              {CREDIT_PACKS.map((pack) => (
                <button
                  key={pack.id}
                  disabled={isProcessingCheckout}
                  onClick={() => handleCheckoutPack(pack.id)}
                  className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:border-zinc-900 dark:hover:border-zinc-600 flex items-center justify-between text-sm font-medium transition-all bg-white dark:bg-zinc-800/60 text-zinc-900 dark:text-white hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50"
                >
                  <span>+{pack.pts} crédits</span>
                  <span className="font-bold">{pack.price}</span>
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowTopUp(false)}
              className="w-full py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              Annuler
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
