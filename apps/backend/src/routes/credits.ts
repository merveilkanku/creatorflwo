import { Router, Request, Response } from 'express';
import { CreditService } from '../services/creditService';
import { PRICING_PLANS, PricingPlan } from '@creatorflow/shared';

const router = Router();

const CREDIT_PACKS: Record<string, { credits: number; amountUsd: number; label: string }> = {
  pack_200: { credits: 200, amountUsd: 10, label: 'Pack 200 crédits CreatorFlow' },
  pack_500: { credits: 500, amountUsd: 22, label: 'Pack 500 crédits CreatorFlow' },
  pack_1200: { credits: 1200, amountUsd: 45, label: 'Pack 1200 crédits CreatorFlow' },
};

// Track already-credited checkout sessions to prevent replay
const verifiedSessions = new Set<string>();

function getSaspayConfig() {
  return {
    apiKey: (process.env.SASPAY_API_KEY || '').trim(),
    baseUrl: (process.env.SASPAY_BASE_URL || 'https://api.saspay.me/api/v1').replace(/\/+$/, ''),
  };
}

// Get wallet balance, plans & payment configuration status
router.get('/wallet', (req: Request, res: Response) => {
  const workspaceId = req.user?.workspaceId || '11111111-1111-1111-1111-111111111111';
  const wallet = CreditService.getWallet(workspaceId);
  const transactions = CreditService.getTransactions(workspaceId);
  const { apiKey } = getSaspayConfig();

  res.json({
    data: {
      wallet,
      transactions: transactions.slice(0, 15),
      plans: PRICING_PLANS,
      paymentEnabled: Boolean(apiKey),
    },
  });
});

// Disabled simulator endpoint — payment verification is mandatory
router.post('/top-up', (_req: Request, res: Response) => {
  return res.status(402).json({
    error: 'Ajout direct désactivé : un paiement vérifié est obligatoire pour créditer ce compte.',
  });
});

// Create SasPay Checkout session for a credit pack
router.post('/checkout-pack', async (req: Request, res: Response) => {
  const { apiKey, baseUrl } = getSaspayConfig();
  if (!apiKey) {
    return res.status(503).json({
      error: 'Paiement indisponible : service de paiement non configuré côté serveur.',
    });
  }

  const { packId } = req.body || {};
  const pack = CREDIT_PACKS[packId];
  if (!pack) {
    return res.status(400).json({ error: 'Pack de crédits invalide.' });
  }

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const userEmail = req.user?.email || 'client@creatorflow.ai';
  const userName = userEmail.split('@')[0] || 'Créateur';

  try {
    const spRes = await fetch(`${baseUrl}/checkout-sessions/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: pack.amountUsd,
        currency: 'USD',
        description: pack.label,
        customer_email: userEmail,
        customer_name: userName,
        return_url: `${frontendUrl}/?checkout=success`,
        cancel_url: `${frontendUrl}/?checkout=cancelled`,
        metadata: {
          kind: 'credit_pack',
          packId,
          credits: pack.credits,
          userId: req.user?.id || '',
        },
      }),
    });

    const json: any = await spRes.json().catch(() => ({}));
    if (!spRes.ok || !json?.success || !json?.data?.checkout_url) {
      console.error('[SasPay checkout-pack error]:', spRes.status, json);
      return res.status(502).json({
        error: 'Impossible d’ouvrir la session de paiement sécurisée.',
      });
    }

    return res.json({
      success: true,
      sessionId: json.data.id,
      url: json.data.checkout_url,
    });
  } catch {
    return res.status(502).json({ error: 'Erreur de communication avec le service de paiement.' });
  }
});

// Create SasPay Checkout session for a paid subscription plan
router.post('/checkout-plan', async (req: Request, res: Response) => {
  const { planId } = req.body || {};
  const plan = PRICING_PLANS.find((p: PricingPlan) => p.id === planId);
  if (!plan || plan.priceMonthly <= 0) {
    return res.status(400).json({ error: 'Formule payante invalide.' });
  }

  const { apiKey, baseUrl } = getSaspayConfig();
  if (!apiKey) {
    return res.status(503).json({
      error: 'Souscription impossible : service de paiement non configuré côté serveur.',
    });
  }

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  const userEmail = req.user?.email || 'client@creatorflow.ai';
  const userName = userEmail.split('@')[0] || 'Créateur';
  const amountUsd = Math.max(1, Math.round(plan.priceMonthly));

  try {
    const spRes = await fetch(`${baseUrl}/checkout-sessions/`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountUsd,
        currency: 'USD',
        description: `Abonnement CreatorFlow ${plan.name}`,
        customer_email: userEmail,
        customer_name: userName,
        return_url: `${frontendUrl}/?checkout=success`,
        cancel_url: `${frontendUrl}/?checkout=cancelled`,
        metadata: {
          kind: 'subscription',
          planId: plan.id,
          credits: plan.creditsPerMonth,
          userId: req.user?.id || '',
        },
      }),
    });

    const json: any = await spRes.json().catch(() => ({}));
    if (!spRes.ok || !json?.success || !json?.data?.checkout_url) {
      console.error('[SasPay checkout-plan error]:', spRes.status, json);
      return res.status(502).json({
        error: 'Impossible d’ouvrir la session d’abonnement.',
      });
    }

    return res.json({
      success: true,
      sessionId: json.data.id,
      url: json.data.checkout_url,
    });
  } catch {
    return res.status(502).json({ error: 'Erreur de communication avec le service de paiement.' });
  }
});

// Verify completed SasPay Checkout session before crediting / upgrading
router.get('/verify-session', async (req: Request, res: Response) => {
  const sessionId = String(req.query.session_id || '').trim();
  if (!sessionId || sessionId.length < 8) {
    return res.status(400).json({ error: 'Identifiant de session de paiement invalide.' });
  }
  if (verifiedSessions.has(sessionId)) {
    return res.status(409).json({ error: 'Cette transaction a déjà été validée.' });
  }

  const { apiKey, baseUrl } = getSaspayConfig();
  if (!apiKey) {
    return res.status(503).json({ error: 'Service de paiement non configuré.' });
  }

  try {
    const spRes = await fetch(`${baseUrl}/checkout-sessions/${encodeURIComponent(sessionId)}/`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const json: any = await spRes.json().catch(() => ({}));
    const session = json?.data;

    const status = String(session?.status || '').toUpperCase();
    const isPaid =
      spRes.ok &&
      json?.success &&
      (status === 'PAID' || status === 'COMPLETED' || status === 'SUCCESS' || status === 'SUCCEEDED' || Boolean(session?.paid_at));

    if (!isPaid) {
      return res.status(402).json({ error: 'Paiement non confirmé ou en attente de validation.' });
    }

    // Ensure session belongs to the authenticated user if metadata.userId was recorded
    if (session?.metadata?.userId && req.user?.id && session.metadata.userId !== req.user.id) {
      return res.status(403).json({ error: 'Session de paiement non autorisée pour ce compte.' });
    }

    verifiedSessions.add(sessionId);
    const kind = session.metadata?.kind;
    const credits = Number(session.metadata?.credits) || 0;
    const planId = session.metadata?.planId || null;

    return res.json({
      success: true,
      data: { kind, credits, planId, sessionId },
    });
  } catch {
    return res.status(502).json({ error: 'Impossible de vérifier le paiement.' });
  }
});

export default router;
