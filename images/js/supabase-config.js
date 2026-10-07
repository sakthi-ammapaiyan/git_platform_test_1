/* =========================================================
   Supabase Client Configuration
   Loaded after supabase-js CDN script
   ========================================================= */

const SUPABASE_URL = 'https://c--00f80c04-ce66-4414-a72f-bfe6ff69cbbe-prod.lovable.cloud';
const SUPABASE_KEY = 'sb_publishable_AQgOSvhmg4WfVFI_pVK54Q_fSMkMJ-F';

// Create the Supabase client (available globally)
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
