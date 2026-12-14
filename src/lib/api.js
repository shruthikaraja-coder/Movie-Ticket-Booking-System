import { localApi } from './localApi';
import { supabaseApi, supabase } from './supabaseApi';

// Supabase is used automatically when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are set,
// otherwise the app runs on the in-browser demo database.
export const api = supabase ? supabaseApi : localApi;
export const isDemo = api.mode === 'demo';
