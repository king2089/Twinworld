const { createClient } = require('@supabase/supabase-js');
const ws = require('ws');

const supabaseUrl = 'https://ucfzkreczbzfqvjnelwk.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVjZnprcmVjemJ6ZnF2am5lbHdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM2ODc0NjEsImV4cCI6MjA4OTI2MzQ2MX0.5VmRbLMGAq2Blp96cV9F6DjHFvLelIoS2KCq3t2BaBk';

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: false
  },
  realtime: {
    transport: ws
  }
});

async function verify() {
  console.log('🔮 INITIATING CREATOR PAYOUT & REACH INTEGRITY AUDIT...\n');
  
  const creatorId = '353da4d6-cb54-47b9-9922-dc9903e2604b'; // Sample creator (hoodtv)

  // 1. Fetch all videos owned by this creator
  console.log(`⏳ 1. Fetching all videos owned by Creator: ${creatorId}...`);
  const { data: creatorVideos, error: videosErr } = await supabase
    .from('videos')
    .select('id, views, created_at')
    .eq('user_id', creatorId);

  if (videosErr) {
    console.error('❌ Failed to fetch creator videos:', videosErr.message);
    return;
  }

  console.log(`🎥 Found ${creatorVideos.length} videos for this creator:`);
  let calculatedSum = 0;
  creatorVideos.forEach((v, i) => {
    const views = parseInt(v.views || 0);
    calculatedSum += views;
    console.log(`   - Video ${i+1} [ID: ${v.id}]: ${views} views`);
  });
  console.log(`📊 Sum of all video views: ${calculatedSum}`);

  // 2. Fetch baseline eligibility
  console.log('\n⏳ 2. Fetching creator eligibility baseline...');
  const { data: baselineElg, error: baseElgErr } = await supabase
    .from('creator_program_eligibility')
    .select('*')
    .eq('user_id', creatorId)
    .maybeSingle();

  if (baseElgErr) {
    console.error('❌ Failed to fetch eligibility baseline:', baseElgErr.message);
    return;
  }

  const baselineReach = baselineElg ? parseInt(baselineElg.current_reach || 0) : 0;
  console.log(`📊 Baseline eligibility table reach: ${baselineReach} views`);

  // 3. Increment views by calling the secure increment_views RPC
  if (creatorVideos.length === 0) {
    console.error('❌ Cannot run trigger test: Creator has no videos.');
    return;
  }

  const targetVideo = creatorVideos[0];
  console.log(`\n⏳ 3. Securely incrementing Video ${targetVideo.id} views by +5 via increment_views RPC...`);

  for (let i = 0; i < 5; i++) {
    const { error: rpcErr } = await supabase.rpc('increment_views', { video_id: targetVideo.id });
    if (rpcErr) {
      console.error(`❌ Failed to increment views at step ${i+1}:`, rpcErr.message);
      return;
    }
  }
  console.log(`⚡ Video views incremented +5 successfully via RPC.`);

  // Wait 2 seconds for trigger/DB synchronization to complete
  await new Promise(resolve => setTimeout(resolve, 2000));

  // 4. Fetch updated eligibility to verify the trigger worked
  console.log('\n⏳ 4. Fetching updated eligibility...');
  const { data: updatedElg, error: updatedElgErr } = await supabase
    .from('creator_program_eligibility')
    .select('*')
    .eq('user_id', creatorId)
    .maybeSingle();

  if (updatedElgErr) {
    console.error('❌ Failed to fetch updated eligibility:', updatedElgErr.message);
    return;
  }

  const updatedReach = updatedElg ? parseInt(updatedElg.current_reach || 0) : 0;
  console.log(`📊 Updated eligibility table reach: ${updatedReach} views`);

  // 5. Fetch updated video list to verify new sum
  console.log('\n⏳ 5. Verifying new sum of views in DB...');
  const { data: newVideos, error: newVideosErr } = await supabase
    .from('videos')
    .select('id, views')
    .eq('user_id', creatorId);

  let newCalculatedSum = 0;
  newVideos.forEach((v, i) => {
    newCalculatedSum += parseInt(v.views || 0);
  });
  console.log(`📊 New sum of all video views: ${newCalculatedSum}`);

  const diff = updatedReach - baselineReach;

  if (updatedReach === newCalculatedSum && diff === 5) {
    console.log('\n🎉 SUCCESS! The Postgres trigger sync_creator_reach executed perfectly!');
    console.log(`   - Previous Reach: ${baselineReach} views`);
    console.log(`   - Pushed Reach: ${updatedReach} views (exactly +5 views!)`);
    console.log(`   - Computed Sum: ${newCalculatedSum} views`);
  } else {
    console.warn('\n⚠️ INTEGRITY AUDIT COMPLETE WITH DISCREPANCIES:');
    console.log(`   - Previous Reach: ${baselineReach} views`);
    console.log(`   - Pushed Reach: ${updatedReach} views (Diff: ${diff} views)`);
    console.log(`   - Computed Sum: ${newCalculatedSum} views`);
    console.log('   Please check if the trigger function is bound to the correct table or has RLS blocking updates.');
  }
}

verify();
