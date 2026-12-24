-- ========================================================================
-- CreatorFlow AI - Seed Data for Local Development and Demonstrations
-- ========================================================================

-- Insert mock test user profile
INSERT INTO public.profiles (id, email, full_name, preferred_language)
VALUES 
    ('00000000-0000-0000-0000-000000000001', 'creator@creatorflow.ai', 'Alexandre Mercier', 'fr')
ON CONFLICT (id) DO NOTHING;

-- Insert default workspace
INSERT INTO public.workspaces (id, name, slug, owner_id)
VALUES 
    ('11111111-1111-1111-1111-111111111111', 'Studio Alexandre', 'studio-alexandre', '00000000-0000-0000-0000-000000000001')
ON CONFLICT (id) DO NOTHING;

-- Insert workspace membership
INSERT INTO public.workspace_members (workspace_id, user_id, role)
VALUES 
    ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'creator')
ON CONFLICT DO NOTHING;

-- Subscription & Credits
INSERT INTO public.subscriptions (workspace_id, tier, status, monthly_credit_quota)
VALUES 
    ('11111111-1111-1111-1111-111111111111', 'creator', 'active', 750)
ON CONFLICT DO NOTHING;

INSERT INTO public.credit_wallets (workspace_id, balance, reserved_balance)
VALUES 
    ('11111111-1111-1111-1111-111111111111', 640, 25)
ON CONFLICT DO NOTHING;

-- Brand Profile
INSERT INTO public.brand_profiles (workspace_id, brand_name, primary_color, secondary_color, font_family, toneOfVoice, language, forbidden_terms)
VALUES 
    (
        '11111111-1111-1111-1111-111111111111', 
        'Alex Tech & Lifestyle', 
        '#6366f1', 
        '#ec4899', 
        'Plus Jakarta Sans', 
        'Inspirant, direct, percutant et axé sur la valeur ajoutée pour les créateurs de contenu.',
        'fr',
        ARRAY['fake news', 'arnaque', 'crypto miracle']
    )
ON CONFLICT DO NOTHING;

-- Connected Social Accounts
INSERT INTO public.social_accounts (id, workspace_id, platform, account_external_id, account_name, account_handle, status, permissions)
VALUES 
    ('22222222-2222-2222-2222-222222222221', '11111111-1111-1111-1111-111111111111', 'youtube', 'yt-alex-channel', 'Alexandre Tech', '@AlexandreTech', 'connected', ARRAY['youtube.upload', 'youtube.readonly']),
    ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'tiktok', 'tiktok-alex-prod', 'Alexandre Mercier', '@alexmerciertv', 'connected', ARRAY['video.upload', 'user.info.basic']),
    ('22222222-2222-2222-2222-222222222223', '11111111-1111-1111-1111-111111111111', 'instagram', 'ig-alex-studio', 'Alexandre Studio', '@alexandre.studio', 'connected', ARRAY['instagram_content_publish', 'pages_read_engagement']),
    ('22222222-2222-2222-2222-222222222224', '11111111-1111-1111-1111-111111111111', 'linkedin', 'li-alex-profile', 'Alexandre Mercier', 'alexandre-mercier', 'connected', ARRAY['w_member_social', 'r_liteprofile'])
ON CONFLICT DO NOTHING;

-- Content Projects
INSERT INTO public.content_projects (id, workspace_id, title, brief, target_audience, objective, language, target_duration_seconds, target_formats, status, created_by_id)
VALUES 
    (
        '33333333-3333-3333-3333-333333333331',
        '11111111-1111-1111-1111-111111111111',
        '5 Outils d''IA révolutionnaires pour créateurs en 2026',
        'Présentation dynamique de 5 solutions qui transforment le workflow des créateurs de contenu indépendants, avec astuces concrètes et gain de productivité estimé à 10h/semaine.',
        'Jeunes créateurs de contenu, freelances et agences',
        'engagement',
        'fr',
        60,
        ARRAY['9:16'::post_format, '16:9'::post_format],
        'ready',
        '00000000-0000-0000-0000-000000000001'
    )
ON CONFLICT DO NOTHING;
