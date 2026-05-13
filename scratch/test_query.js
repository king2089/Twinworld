const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkFunctions() {
  const { data, error } = await supabase.rpc('inspect_functions'); // This might not exist
  // Standard way is to query information_schema or pg_proc but anon key might not have access
  
  // Let's just try to call a standard query and see what happens
  const { data: videos, error: vError } = await supabase
    .from('videos')
    .select('id, video_url')
    .limit(5);
    
  console.log('Sample Videos:', videos);
}

checkFunctions();
