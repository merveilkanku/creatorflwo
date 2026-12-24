import { Router, Request, Response } from 'express';

const router = Router();

function renderLegalHtml(title: string, updatedAt: string, sections: Array<{ heading: string; body: string }>): string {
  const blocks = sections
    .map(
      (s) => `
      <section style="margin-bottom:24px;">
        <h2 style="font-size:18px;font-weight:600;color:#111827;margin:0 0 8px 0;">${s.heading}</h2>
        <p style="font-size:14px;line-height:1.65;color:#374151;margin:0;">${s.body}</p>
      </section>`
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — CreatorFlow</title>
</head>
<body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f9fafb;color:#111827;margin:0;padding:40px 16px;">
  <main style="max-width:760px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:16px;padding:32px;">
    <div style="margin-bottom:24px;border-bottom:1px solid #e5e7eb;padding-bottom:16px;">
      <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#6b7280;margin:0 0 6px 0;">CreatorFlow</p>
      <h1 style="font-size:26px;font-weight:700;margin:0 0 6px 0;">${title}</h1>
      <p style="font-size:13px;color:#6b7280;margin:0;">Last updated: ${updatedAt}</p>
    </div>
    ${blocks}
    <footer style="margin-top:32px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:12px;color:#6b7280;">
      CreatorFlow — Multi-Channel Content Production & Publishing Platform. Contact: irmerveilkanku@gmail.com
    </footer>
  </main>
</body>
</html>`;
}

router.get('/terms', (_req: Request, res: Response) => {
  const html = renderLegalHtml('Terms of Service', 'December 24, 2026', [
    {
      heading: '1. Acceptance of Terms',
      body: 'By accessing or using CreatorFlow (Web, Desktop, and Mobile applications), you agree to be bound by these Terms of Service and all applicable laws and regulations.',
    },
    {
      heading: '2. Description of Service',
      body: 'CreatorFlow provides tools for script authoring, voice synthesis, video assembly, and authorized multi-platform publishing to connected social media accounts such as YouTube and TikTok.',
    },
    {
      heading: '3. Connected Social Accounts & API Usage',
      body: 'When you connect a third-party social account via OAuth 2.0, you authorize CreatorFlow solely to perform actions you explicitly initiate (such as reading channel metadata or uploading videos you created). You remain responsible for complying with the terms of each connected platform, including TikTok Terms of Service and YouTube Terms of Service.',
    },
    {
      heading: '4. User Content & Ownership',
      body: 'You retain full ownership of all scripts, audio, images, and videos you create or import into CreatorFlow. You confirm that you hold all necessary rights to publish your content.',
    },
    {
      heading: '5. Account Termination & Revocation',
      body: 'You may revoke CreatorFlow’s access to any connected social platform at any time from the Connected Accounts page or directly from your TikTok/Google security settings.',
    },
    {
      heading: '6. Contact',
      body: 'For any questions regarding these Terms of Service, please contact: irmerveilkanku@gmail.com.',
    },
  ]);

  res.status(200).type('text/html').send(html);
});

router.get('/privacy', (_req: Request, res: Response) => {
  const html = renderLegalHtml('Privacy Policy', 'December 24, 2026', [
    {
      heading: '1. Information We Collect',
      body: 'CreatorFlow collects account registration details (such as email address and display name) and OAuth authorization tokens only when you explicitly connect a third-party platform (such as TikTok or YouTube).',
    },
    {
      heading: '2. How We Use Your Information',
      body: 'Your information and OAuth tokens are used strictly to authenticate your session, synchronize your connected channel profile (name, handle, avatar), and publish videos you explicitly choose to upload.',
    },
    {
      heading: '3. Token Security & Storage',
      body: 'OAuth access and refresh tokens are encrypted at rest on our servers and are never exposed to unauthorized third parties or sold to advertisers.',
    },
    {
      heading: '4. Data Retention & Deletion',
      body: 'When you disconnect or delete a social account inside CreatorFlow, its stored OAuth tokens are immediately deleted from our database. You may also request full account deletion by contacting irmerveilkanku@gmail.com.',
    },
    {
      heading: '5. Third-Party Services',
      body: 'When you publish content to TikTok, YouTube, or other platforms, that content is transmitted directly to the selected platform API in accordance with your request and that platform’s privacy policy.',
    },
    {
      heading: '6. Contact',
      body: 'For privacy inquiries or data deletion requests, contact: irmerveilkanku@gmail.com.',
    },
  ]);

  res.status(200).type('text/html').send(html);
});

export default router;
