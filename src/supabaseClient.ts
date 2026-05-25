import { createClient } from '@supabase/supabase-js';

// Using a public demo Supabase project for this prototype
// In production, store these in environment variables
const SUPABASE_URL = 'https://rkbghnzgpyomhnlixohz.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJrYmdobnpncHlvbWhubGl4b2h6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MTU3NzMwMDAsImV4cCI6MTczMzM0OTAwMH0.placeholder_key_for_demo';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
