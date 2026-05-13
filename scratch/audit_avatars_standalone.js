
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkAvatars() {
  try {
    const { data, error } = await supabase.storage.from('avatars').list();
    if (error) {
      console.error('Storage Audit Error:', error);
    } else {
      console.log('--- Avatars Bucket Manifest ---');
      console.log(JSON.stringify(data, null, 2));
    }
  } catch (e) {
    console.error('Audit Pulse Failure:', e);
  }
}

checkAvatars();
