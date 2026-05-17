-- Migration: Add Neural Performance & Rendering Tier Columns
-- Version: v3.1.5-PERFORMANCE-HARDENING

ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS render_tier TEXT DEFAULT 'medium',
ADD COLUMN IF NOT EXISTS ray_tracing_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS realistic_glow BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS ui_depth_3d BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS fps_limit INTEGER DEFAULT 60,
ADD COLUMN IF NOT EXISTS performance_mode TEXT DEFAULT '60 FPS';

-- Enforce constraints for render_tier
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS render_tier_check;
ALTER TABLE public.profiles ADD CONSTRAINT render_tier_check CHECK (render_tier IN ('low', 'medium', 'high', 'ultra_4k'));

-- Enforce constraints for performance_mode
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS performance_mode_check;
ALTER TABLE public.profiles ADD CONSTRAINT performance_mode_check CHECK (performance_mode IN ('60 FPS', '120 FPS', 'Auto'));

-- Notify PostgREST to reload schema
NOTIFY pgrst, 'reload schema';
