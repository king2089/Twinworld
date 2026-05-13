const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://ucfzkreczbzfqvjnelwk.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk');

async function run() {
  const { data, error } = await supabase.rpc('get_ota_updates', {
    p_platform: 'all',
    p_current_version: '1.0.0',
    p_device_id: 'anonymous'
  });
  console.log(JSON.stringify(data, null, 2));
}
run();
