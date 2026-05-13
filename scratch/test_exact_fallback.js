const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function testExactFallback() {
  const { data, error } = await supabase
    .from('videos')
    .select(`
      *,
      user:profiles!videos_user_id_fkey (
        username,
        avatar_url,
        id
      )
    `)
    .eq('is_story', false)
    .not('video_url', 'ilike', '%w3schools%')
    .not('video_url', 'ilike', '%mov_bbb%')
    .not('video_url', 'is', null)
    .not('user_id', 'ilike', '%system%')
    .order('created_at', { ascending: false })
    .limit(15);
    
  if (error) {
    console.error('Error:', error);
    return;
  }

  console.log(`Exact fallback found ${data.length} videos.`);
}

testExactFallback();
