const { createClient } = require('@supabase/supabase-js');
const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';
const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
  const { data, error } = await supabase
    .from('messages')
    .insert([{
      sender_id: '353da4d6-cb54-47b9-9922-dc9903e2604b', // hoodtv
      receiver_id: '353da4d6-cb54-47b9-9922-dc9903e2604b', // test to self
      content: 'Neural Diagnostic Test'
    }])
    .select();
  
  if (error) console.error('Insert Error:', error);
  else console.log('Insert Success:', data);
}
test();
