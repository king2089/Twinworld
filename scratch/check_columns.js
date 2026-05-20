global.WebSocket = class {};
const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';

async function check() {
  const response = await fetch(`${supabaseUrl}/rest/v1/?apikey=${supabaseKey}`);
  const schema = await response.json();
  console.log('Schema Error:', schema);
}
check();
