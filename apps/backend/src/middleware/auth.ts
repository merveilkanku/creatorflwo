import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@creatorflow/shared';
import { supabase } from '../lib/supabase';

export interface AuthenticatedUser {
  id: string;
  email: string;
  workspaceId: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

/**
 * Strictly validates Supabase Bearer JWT token on all protected API routes.
 * No unauthenticated bypass is allowed.
 */
export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Connexion requise pour accéder à cette ressource.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Jeton d’authentification invalide.' });
  }

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) {
      return res.status(401).json({ error: 'Session expirée ou jeton invalide. Veuillez vous reconnecter.' });
    }

    req.user = {
      id: data.user.id,
      email: data.user.email || 'user@creatorflow.ai',
      workspaceId: (data.user.user_metadata?.workspace_id as string) || data.user.id,
      role: (data.user.user_metadata?.role as UserRole) || 'creator'
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Impossible de vérifier la session.' });
  }
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Accès refusé : droits insuffisants.' });
    }
    next();
  };
}
