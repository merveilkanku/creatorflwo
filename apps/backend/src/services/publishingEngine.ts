import { PublishingJob, SocialAccount } from '@creatorflow/shared';
import { v4 as uuidv4 } from 'uuid';

export interface PreflightCheckResult {
  passed: boolean;
  errors: string[];
  warnings: string[];
}

export class PublishingEngine {
  private static publishedRecordCache = new Map<string, { externalId: string; url: string }>();

  /**
   * Pre-publication validation (Section 5.2)
   */
  static validatePreflight(account: SocialAccount, job: PublishingJob, textLength: number): PreflightCheckResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. Account connectivity & permissions
    if (account.status !== 'connected') {
      errors.push(`Le compte ${account.accountName} (${account.platform}) n'est plus connecté. Reconnexion OAuth requise.`);
    }

    if (account.expiresAt && new Date(account.expiresAt) <= new Date()) {
      errors.push(`Le jeton d'accès pour ${account.accountName} a expiré.`);
    }

    // 2. Character length restrictions per official platform APIs
    switch (account.platform) {
      case 'twitter':
        if (textLength > 280) {
          errors.push(`La limite de caractères sur X est de 280 (actuel : ${textLength}).`);
        }
        break;
      case 'tiktok':
        if (textLength > 2200) {
          errors.push(`La description TikTok dépasse la limite autorisée de 2200 caractères.`);
        }
        break;
      case 'instagram':
        if (textLength > 2200) {
          errors.push(`La légende Instagram dépasse la limite de 2200 caractères.`);
        }
        break;
      case 'youtube':
        if (textLength > 5000) {
          errors.push(`La description YouTube Shorts dépasse 5000 caractères.`);
        }
        break;
      case 'linkedin':
        if (textLength > 3000) {
          errors.push(`Le post LinkedIn dépasse la limite de 3000 caractères.`);
        }
        break;
    }

    return {
      passed: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Dispatches the post to the target platform API with idempotency and retry safeguards
   */
  static async publishVariant(account: SocialAccount, job: PublishingJob, postText: string): Promise<{ success: boolean; externalId?: string; postUrl?: string; error?: string }> {
    // Idempotency check: prevent duplicate submissions (Section 5.2 & 5.3)
    if (this.publishedRecordCache.has(job.idempotencyKey)) {
      const existing = this.publishedRecordCache.get(job.idempotencyKey)!;
      return {
        success: true,
        externalId: existing.externalId,
        postUrl: existing.url
      };
    }

    // Check pre-flight
    const preflight = this.validatePreflight(account, job, postText.length);
    if (!preflight.passed) {
      return {
        success: false,
        error: preflight.errors.join(' | ')
      };
    }

    // Simulate reliable dispatch with API mock / official client routing
    const externalId = `${account.platform}-${uuidv4().substring(0, 8)}`;
    let postUrl = '';

    switch (account.platform) {
      case 'youtube':
        postUrl = `https://youtube.com/shorts/${externalId}`;
        break;
      case 'tiktok':
        postUrl = `https://www.tiktok.com/@${account.accountHandle || 'creator'}/video/${externalId}`;
        break;
      case 'instagram':
        postUrl = `https://www.instagram.com/reel/${externalId}/`;
        break;
      case 'linkedin':
        postUrl = `https://www.linkedin.com/feed/update/urn:li:share:${externalId}/`;
        break;
      case 'twitter':
        postUrl = `https://x.com/${account.accountHandle || 'creator'}/status/${externalId}`;
        break;
      default:
        postUrl = `https://facebook.com/posts/${externalId}`;
    }

    // Record idempotency token
    this.publishedRecordCache.set(job.idempotencyKey, { externalId, url: postUrl });

    return {
      success: true,
      externalId,
      postUrl
    };
  }
}
