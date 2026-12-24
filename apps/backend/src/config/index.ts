import dotenv from 'dotenv';
dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  supabase: {
    url: process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://kltubfxqqlzaqyxefrir.supabase.co',
    anonKey: process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_vb1KtXo_Q0xX-WWsITVrQQ_WtnBr9Xt',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_vb1KtXo_Q0xX-WWsITVrQQ_WtnBr9Xt',
    jwtSecret: process.env.SUPABASE_JWT_SECRET || 'dev-secret-key-creatorflow'
  },
  ai: {
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    elevenLabsApiKey: process.env.ELEVENLABS_API_KEY || ''
  },
  encryption: {
    tokenSecret: process.env.TOKEN_ENCRYPTION_SECRET || 'dev-32-chars-long-secret-key-cf'
  },
  oauth: {
    youtube: {
      clientId: process.env.YOUTUBE_CLIENT_ID && process.env.YOUTUBE_CLIENT_ID !== 'placeholder' ? process.env.YOUTUBE_CLIENT_ID : '',
      clientSecret: process.env.YOUTUBE_CLIENT_SECRET && process.env.YOUTUBE_CLIENT_SECRET !== 'placeholder' ? process.env.YOUTUBE_CLIENT_SECRET : '',
      redirectUri: process.env.YOUTUBE_REDIRECT_URI || `http://localhost:${parseInt(process.env.PORT || '4000', 10)}/api/social/youtube/callback`
    }
  }
};
