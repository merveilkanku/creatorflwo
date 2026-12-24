/**
 * CreatorFlow AI - Shared Domain Models & Contracts
 * Based on CreatorFlow AI Technical Specifications V1.0
 */

// 1. Roles & Permissions (Section 4.1)
export type UserRole = 
  | 'creator'
  | 'business'
  | 'agency'
  | 'team_member'
  | 'administrator'
  | 'super_admin';

// 2. Task Lifecycle (Section 5.1)
export type TaskStatus = 
  | 'draft'
  | 'queued'
  | 'processing'
  | 'quality_check'
  | 'ready'
  | 'publishing'
  | 'published'
  | 'failed'
  | 'cancelled';

// 3. Social Platforms (Section 4.7 & 9)
export type SocialPlatform = 
  | 'youtube'
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'linkedin'
  | 'twitter' // X
  | 'threads'
  | 'bluesky'
  | 'pinterest'
  | 'whatsapp';

export type PostFormat = '9:16' | '16:9' | '1:1';

// 4. Data Models (Section 7)

export interface UserProfile {
  id: string; // matches auth.users UUID
  email: string;
  fullName: string;
  avatarUrl?: string;
  preferredLanguage: string; // 'fr' | 'en' etc.
  createdAt: string;
  updatedAt: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  planId: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceMember {
  id: string;
  workspaceId: string;
  userId: string;
  role: UserRole;
  joinedAt: string;
}

export interface PlanSubscription {
  id: string;
  workspaceId: string;
  tier: 'free' | 'starter' | 'creator' | 'pro' | 'agency';
  status: 'active' | 'past_due' | 'canceled' | 'trialing';
  currentPeriodStart: string;
  currentPeriodEnd: string;
  monthlyCreditQuota: number;
}

export interface CreditWallet {
  id: string;
  workspaceId: string;
  balance: number;
  reservedBalance: number;
  updatedAt: string;
}

export interface CreditTransaction {
  id: string;
  walletId: string;
  amount: number; // positive = credit, negative = debit
  reason: 'monthly_grant' | 'top_up' | 'ai_generation' | 'video_render' | 'refund' | 'adjustment';
  relatedJobId?: string;
  idempotencyKey: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface BrandProfile {
  id: string;
  workspaceId: string;
  brandName: string;
  logoUrl?: string;
  primaryColor: string;
  secondaryColor?: string;
  fontFamily: string;
  toneOfVoice: string; // e.g. "dynamique, professionnel, inspirant"
  language: string;
  forbiddenTerms: string[];
  guidelines?: string;
  createdAt: string;
}

export interface SocialAccount {
  id: string;
  workspaceId: string;
  platform: SocialPlatform;
  accountExternalId: string;
  accountName: string;
  accountHandle?: string;
  avatarUrl?: string;
  status: 'connected' | 'expired' | 'revoked' | 'error';
  permissions: string[];
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContentProject {
  id: string;
  workspaceId: string;
  title: string;
  brief: string;
  targetAudience: string;
  objective: 'awareness' | 'conversion' | 'engagement' | 'education';
  language: string;
  targetDurationSeconds?: number;
  targetFormats: PostFormat[];
  status: TaskStatus;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContentAsset {
  id: string;
  projectId: string;
  workspaceId: string;
  assetType: 'image' | 'video' | 'audio' | 'subtitle' | 'script';
  storageKey: string; // Cloudflare R2 key
  publicUrl?: string;
  mimeType: string;
  byteSize: number;
  durationSeconds?: number;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface ContentVariant {
  id: string;
  projectId: string;
  platform: SocialPlatform;
  format: PostFormat;
  title: string;
  description: string;
  hashtags: string[];
  callToAction: string;
  assetIds: string[];
  status: 'draft' | 'ready' | 'published';
  createdAt: string;
}

export interface AIJob {
  id: string;
  projectId: string;
  workspaceId: string;
  jobType: 'script_generation' | 'image_generation' | 'voice_synthesis' | 'video_montage';
  provider: 'openai' | 'elevenlabs' | 'runway' | 'ffmpeg_worker';
  status: TaskStatus;
  estimatedCredits: number;
  actualCredits: number;
  inputPrompt: string;
  outputPayload?: Record<string, unknown>;
  errorMessage?: string;
  createdAt: string;
  completedAt?: string;
}

export interface PublishingJob {
  id: string;
  projectId: string;
  variantId: string;
  socialAccountId: string;
  scheduledAt?: string;
  status: TaskStatus;
  idempotencyKey: string;
  retryCount: number;
  lastErrorMessage?: string;
  publishedPostExternalId?: string;
  publishedUrl?: string;
  publishedAt?: string;
}

export interface AnalyticsSnapshot {
  id: string;
  socialAccountId: string;
  publishingJobId?: string;
  platform: SocialPlatform;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  reach: number;
  engagementRate: number;
  snapshotDate: string;
}

export interface NotificationItem {
  id: string;
  workspaceId: string;
  userId: string;
  type: 'generation_success' | 'publishing_success' | 'publishing_failed' | 'credit_low' | 'token_expiring';
  title: string;
  message: string;
  isRead: boolean;
  link?: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  workspaceId: string;
  userId: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  ipAddress?: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

// Pricing Tiers (Section 10.1)
export interface PricingPlan {
  id: 'free' | 'starter' | 'creator' | 'pro' | 'agency';
  name: string;
  priceMonthly: number;
  creditsPerMonth: number;
  maxSocialAccounts: number;
  maxWorkspaces: number;
  features: string[];
  isPopular?: boolean;
}

export const PRICING_PLANS: PricingPlan[] = [
  {
    id: 'free',
    name: 'Free (Découverte)',
    priceMonthly: 0,
    creditsPerMonth: 50,
    maxSocialAccounts: 1,
    maxWorkspaces: 1,
    features: [
      'Génération de scripts IA limitée',
      'Export manuel avec filigrane',
      '1 compte social connecté',
      'Support communautaire'
    ]
  },
  {
    id: 'starter',
    name: 'Starter',
    priceMonthly: 9,
    creditsPerMonth: 250,
    maxSocialAccounts: 3,
    maxWorkspaces: 1,
    features: [
      'Génération de scripts & carrousels',
      'Voix off standard',
      'Publication programmée (3 réseaux)',
      'Statistiques de base'
    ]
  },
  {
    id: 'creator',
    name: 'Creator',
    priceMonthly: 19,
    creditsPerMonth: 750,
    maxSocialAccounts: 5,
    maxWorkspaces: 2,
    isPopular: true,
    features: [
      'Studio Vidéo IA complet (Shorts, Reels, TikTok)',
      'Brand Studio (logos, couleurs, polices)',
      'Publication automatique multi-plateformes',
      'Sous-titres automatiques & habillage vidéo',
      'Support prioritaire'
    ]
  },
  {
    id: 'pro',
    name: 'Pro',
    priceMonthly: 39,
    creditsPerMonth: 2000,
    maxSocialAccounts: 15,
    maxWorkspaces: 5,
    features: [
      'Génération vidéo HD sans limite de débit',
      'Analyse d’engagement avancée multi-réseaux',
      '15 comptes sociaux connectés',
      'Règles anti-doublon et file prioritaire'
    ]
  },
  {
    id: 'agency',
    name: 'Agency',
    priceMonthly: 79,
    creditsPerMonth: 5000,
    maxSocialAccounts: 50,
    maxWorkspaces: 20,
    features: [
      'Espaces clients dédiés et isolés',
      'Gestion des rôles et autorisations d’équipe',
      'Multi-marques illimitées',
      'Validation éditoriale interne avant publication',
      'Accès API & webhooks'
    ]
  }
];
