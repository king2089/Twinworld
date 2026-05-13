-- Create Sponsorship Offers table
CREATE TABLE IF NOT EXISTS public.sponsorship_offers (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    brand_name text NOT NULL,
    brand_logo_url text,
    offer_amount decimal(10,2) NOT NULL,
    offer_type text NOT NULL, -- 'Product Feature', 'Affiliate', 'Ambassador'
    description text,
    requirements jsonb DEFAULT '{}'::jsonb, -- e.g. {"min_followers": 1000}
    status text DEFAULT 'open' CHECK (status IN ('open', 'closed')),
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create Sponsorship Applications table
CREATE TABLE IF NOT EXISTS public.sponsorship_applications (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    offer_id uuid REFERENCES public.sponsorship_offers(id) ON DELETE CASCADE,
    creator_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
    status text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed')),
    notes text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(offer_id, creator_id)
);

-- RLS for sponsorship_offers
ALTER TABLE public.sponsorship_offers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view open offers" ON public.sponsorship_offers FOR SELECT USING (status = 'open');

-- RLS for sponsorship_applications
ALTER TABLE public.sponsorship_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Creators can view their own applications" ON public.sponsorship_applications FOR SELECT USING (auth.uid() = creator_id);
CREATE POLICY "Creators can apply for offers" ON public.sponsorship_applications FOR INSERT WITH CHECK (auth.uid() = creator_id);

-- Insert some seed data
INSERT INTO public.sponsorship_offers (brand_name, offer_amount, offer_type, description, requirements)
VALUES 
('Neural Flow', 1200.00, 'Product Feature', 'Showcase our new spatial audio filters in a 15-second story.', '{"min_followers": 500}'),
('Spatial Wear', 850.00, 'Affiliate Deal', 'Promote our haptic vest and get 15% commission on every sale.', '{"min_followers": 100}'),
('Vibe Energy', 2500.00, 'Brand Ambassador', 'Be the face of Vibe Energy for 3 months. Requires 2 posts per week.', '{"min_followers": 5000}');
