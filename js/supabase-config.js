// Supabase client.
//
// 1. Create a project at https://supabase.com/dashboard
// 2. Run schema.sql (SQL Editor → New query → paste → Run).
// 3. Settings → API: copy the Project URL and the `anon` public key below.
//
// The anon key is meant to be public — Row Level Security (see schema.sql)
// is what actually protects the data.

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co";
const SUPABASE_ANON_KEY = "YOUR_ANON_PUBLIC_KEY";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
