-- Create Twinworld Credit Cards table
CREATE TABLE IF NOT EXISTS public.twin_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    card_number TEXT NOT NULL,
    expiration_date TEXT NOT NULL, -- e.g. '12/31'
    cvv TEXT NOT NULL, -- e.g. '123'
    card_holder TEXT NOT NULL,
    card_type TEXT DEFAULT 'NEURAL DEBIT', -- 'NEURAL DEBIT' or 'TWINWORLD CREDIT'
    status TEXT DEFAULT 'ACTIVE', -- 'ACTIVE', 'FROZEN'
    is_free BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT unique_user_card UNIQUE (user_id)
);

-- Enable RLS
ALTER TABLE public.twin_cards ENABLE ROW LEVEL SECURITY;

-- Drop Policies if they exist
DROP POLICY IF EXISTS "Users can view their own card" ON public.twin_cards;
DROP POLICY IF EXISTS "Users can update their own card status" ON public.twin_cards;

-- Create Policies
CREATE POLICY "Users can view their own card" 
ON public.twin_cards FOR SELECT 
TO authenticated 
USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own card status" 
ON public.twin_cards FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Drop trigger if it exists
DROP TRIGGER IF EXISTS trigger_auto_provision_creator_card ON public.profiles;

-- Add Creator Auto-Provision Trigger
CREATE OR REPLACE FUNCTION public.auto_provision_creator_card()
RETURNS TRIGGER AS $$
BEGIN
  IF (NEW.blogger_mode_active = true OR NEW.is_blogger = true) THEN
    -- Check if card already exists
    IF NOT EXISTS (SELECT 1 FROM public.twin_cards WHERE user_id = NEW.id) THEN
      INSERT INTO public.twin_cards (
        user_id,
        card_number,
        expiration_date,
        cvv,
        card_holder,
        card_type,
        status,
        is_free
      ) VALUES (
        NEW.id,
        '4242 7839 ' || floor(random() * (9999-1000+1) + 1000)::text || ' ' || floor(random() * (9999-1000+1) + 1000)::text,
        '12/' || (extract(year from now()) + 5 - 2000)::text,
        floor(random() * (999-100+1) + 100)::text,
        COALESCE(NEW.username, 'NEURAL CITIZEN'),
        'NEURAL DEBIT',
        'ACTIVE',
        true
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER trigger_auto_provision_creator_card
AFTER UPDATE OF blogger_mode_active, is_blogger ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.auto_provision_creator_card();

-- Provision cards for all existing creators who don't have one yet
INSERT INTO public.twin_cards (
  user_id,
  card_number,
  expiration_date,
  cvv,
  card_holder,
  card_type,
  status,
  is_free
)
SELECT 
  p.id,
  '4242 7839 ' || floor(random() * (9999-1000+1) + 1000)::text || ' ' || floor(random() * (9999-1000+1) + 1000)::text,
  '12/' || (extract(year from now()) + 5 - 2000)::text,
  floor(random() * (999-100+1) + 100)::text,
  COALESCE(p.username, 'NEURAL CITIZEN'),
  'NEURAL DEBIT',
  'ACTIVE',
  true
FROM public.profiles p
WHERE (p.blogger_mode_active = true OR p.is_blogger = true)
ON CONFLICT (user_id) DO NOTHING;

NOTIFY pgrst, 'reload schema';
