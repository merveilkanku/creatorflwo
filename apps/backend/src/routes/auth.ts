import { Router, Request, Response } from 'express';
import { supabase, createAuthClient } from '../lib/supabase';
import { createRateLimiter } from '../middleware/rateLimit';

const router = Router();

const authLimiter = createRateLimiter({
  windowMs: 5 * 60_000,
  max: 25,
  message: 'Trop de tentatives de connexion. Veuillez patienter quelques minutes.'
});

router.post('/signup', authLimiter, async (req: Request, res: Response) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const fullName = String(req.body?.fullName || '').trim();

  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Adresse email invalide.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Le mot de passe doit contenir au moins 6 caractères.' });
  }

  try {
    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName || email.split('@')[0],
          role: 'creator'
        }
      }
    });

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    return res.status(201).json({
      success: true,
      user: data.user
        ? {
            id: data.user.id,
            email: data.user.email,
            fullName: data.user.user_metadata?.full_name || fullName || email.split('@')[0]
          }
        : null,
      accessToken: data.session?.access_token || null,
      requiresEmailConfirmation: !data.session
    });
  } catch {
    return res.status(502).json({ error: 'Service d’authentification indisponible.' });
  }
});

router.post('/login', authLimiter, async (req: Request, res: Response) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Email et mot de passe requis.' });
  }

  try {
    const authClient = createAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password
    });

    if (error || !data?.session || !data?.user) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect.' });
    }

    return res.json({
      success: true,
      accessToken: data.session.access_token,
      user: {
        id: data.user.id,
        email: data.user.email,
        fullName: data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'Créateur'
      }
    });
  } catch {
    return res.status(502).json({ error: 'Service d’authentification indisponible.' });
  }
});

router.get('/me', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Non authentifié.' });
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Jeton manquant.' });
  }

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Session expirée.' });
    }
    return res.json({
      success: true,
      user: {
        id: data.user.id,
        email: data.user.email,
        fullName: data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'Créateur'
      }
    });
  } catch {
    return res.status(401).json({ error: 'Session invalide.' });
  }
});

router.post('/logout', (_req: Request, res: Response) => {
  res.json({ success: true });
});

export default router;
