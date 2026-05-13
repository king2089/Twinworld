const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkVideos() {
  console.log('--- DIMENSIONAL VIDEO AUDIT ---');
  const { data, error } = await supabase
    .from('videos')
    .select('id, video_url, user_id, is_published, created_at')
    .limit(20);
  
  if (error) {
    console.error('Error fetching videos:', error);
    return;
  }

  console.log(`Found ${data.length} videos.`);
  data.forEach(v => {
    console.log(`ID: ${v.id} | URL: ${v.video_url} | User: ${v.user_id} | Published: ${v.is_published}`);
  });
}

checkVideos();
