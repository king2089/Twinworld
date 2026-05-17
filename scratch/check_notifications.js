const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';
const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
  const { data: hoodtv } = await supabase
    .from('profiles')
    .select('id')
    .eq('username', 'hoodtv')
    .single();

  if (!hoodtv) {
    console.error('HoodTV not found');
    return;
  }

  const { data: notifications, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', hoodtv.id)
    .order('created_at', { ascending: false })
    .limit(5);

  if (error) console.error('Error:', error);
  else console.log('Recent Notifications for HoodTV:', JSON.stringify(notifications, null, 2));
}
check();
