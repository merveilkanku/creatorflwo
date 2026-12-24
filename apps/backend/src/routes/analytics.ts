import { Router, Request, Response } from 'express';
import { AnalyticsSnapshot } from '@creatorflow/shared';

const router = Router();

const mockSnapshots: AnalyticsSnapshot[] = [
  {
    id: 'snap-1',
    socialAccountId: '22222222-2222-2222-2222-222222222221',
    platform: 'youtube',
    views: 18450,
    likes: 1420,
    comments: 89,
    shares: 230,
    reach: 22100,
    engagementRate: 7.8,
    snapshotDate: '2026-11-23'
  },
  {
    id: 'snap-2',
    socialAccountId: '22222222-2222-2222-2222-222222222222',
    platform: 'tiktok',
    views: 45200,
    likes: 3890,
    comments: 245,
    shares: 610,
    reach: 52000,
    engagementRate: 9.1,
    snapshotDate: '2026-11-23'
  },
  {
    id: 'snap-3',
    socialAccountId: '22222222-2222-2222-2222-222222222223',
    platform: 'instagram',
    views: 12800,
    likes: 1105,
    comments: 64,
    shares: 115,
    reach: 16400,
    engagementRate: 7.8,
    snapshotDate: '2026-11-23'
  },
  {
    id: 'snap-4',
    socialAccountId: '22222222-2222-2222-2222-222222222224',
    platform: 'linkedin',
    views: 6400,
    likes: 412,
    comments: 53,
    shares: 38,
    reach: 8900,
    engagementRate: 5.6,
    snapshotDate: '2026-11-23'
  }
];

router.get('/overview', (_req: Request, res: Response) => {
  const totals = mockSnapshots.reduce(
    (acc, curr) => ({
      views: acc.views + curr.views,
      likes: acc.likes + curr.likes,
      comments: acc.comments + curr.comments,
      shares: acc.shares + curr.shares,
      reach: acc.reach + curr.reach
    }),
    { views: 0, likes: 0, comments: 0, shares: 0, reach: 0 }
  );

  const avgEngagement = (mockSnapshots.reduce((acc, c) => acc + c.engagementRate, 0) / mockSnapshots.length).toFixed(1);

  res.json({
    data: {
      totals,
      averageEngagementRate: parseFloat(avgEngagement),
      byPlatform: mockSnapshots
    }
  });
});

export default router;
