const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';
const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
  realtime: { transport: require('ws') } // This will fail if ws is not installed, so let's try just skipping it or installing ws
});

async function check() {
  const { data: hoodtv, error: e1 } = await supabase
    .from('profiles')
    .select('id, username, push_token')
    .eq('username', 'hoodtv')
    .single();
  
  const { data: truetwin, error: e2 } = await supabase
    .from('profiles')
    .select('id, username, push_token')
    .eq('username', 'truetwinworld')
    .single();

  if (e1) console.error('Error hoodtv:', e1);
  else console.log('HoodTV:', hoodtv);
  
  if (e2) console.error('Error truetwin:', e2);
  else console.log('TrueTwinWorld:', truetwin);
}
check();
