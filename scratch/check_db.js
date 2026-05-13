const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = process.env.SUPABASE_URL || 'https://your-url.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY || 'your-key';
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkVideos() {
  const { data, error } = await supabase.from('videos').select('video_url').limit(5);
  console.log(JSON.stringify(data, null, 2));
}
checkVideos();
