
import { supabase } from '../src/utils/supabase.js';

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
