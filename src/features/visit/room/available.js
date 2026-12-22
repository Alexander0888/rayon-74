import { supabase } from '../../../services/supabase.js';

// The reconstruction is a local editor, never a target for the shared publication.
export const localRoom = !supabase && (import.meta.env.DEV || import.meta.env.MODE === 'visit-preview');
