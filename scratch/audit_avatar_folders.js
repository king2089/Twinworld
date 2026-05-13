
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkUserAvatars(userId) {
  try {
    const { data, error } = await supabase.storage.from('avatars').list(userId);
    if (error) {
      console.error('Storage Audit Error:', error);
    } else {
      console.log(`--- Avatars Folder Manifest [${userId}] ---`);
      console.log(JSON.stringify(data, null, 2));
    }
  } catch (e) {
    console.error('Audit Pulse Failure:', e);
  }
}

// We need the current user's ID. I'll check common ones or use the log data.
// Since I don't have it yet, I'll list the top level again but filter for folders.
async function listFolders() {
    const { data } = await supabase.storage.from('avatars').list();
    const folders = data.filter(f => !f.metadata); // Folders usually don't have metadata in list()
    console.log('--- Avatars Folders ---');
    console.log(JSON.stringify(folders, null, 2));
}

listFolders();
