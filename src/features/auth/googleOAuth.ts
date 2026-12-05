import type { User } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';

export type GoogleRegistrationRole = 'student' | 'owner' | 'sponsor';
export type GoogleAuthIntent = 'login' | 'register';

export async function finishGoogleAuthentication(
  user: User,
  intent: GoogleAuthIntent,
  role: GoogleRegistrationRole,
) {
  if (intent !== 'register') {
    return;
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ terms_accepted_at: new Date().toISOString() })
    .eq('id', user.id);

  if (profileError) {
    throw profileError;
  }

  if (role !== 'student') {
    const { error: roleError } = await supabase.rpc('enable_user_role', { target_role: role });
    if (roleError) {
      throw roleError;
    }
  }
}
