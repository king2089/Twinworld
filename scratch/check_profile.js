const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkProfile() {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', '6c845bf5-cccf-4f3e-a155-8b8c60cab073')
    .single();
  
  if (error) {
    console.error('Error fetching profile:', error);
    return;
  }

  console.log('Profile:', data);
}

checkProfile();
