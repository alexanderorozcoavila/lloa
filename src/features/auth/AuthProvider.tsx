import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';

import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database.types';

type AppRole = Database['public']['Enums']['app_role'];
type Profile = Database['public']['Tables']['profiles']['Row'];

type AuthContextValue = {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  roles: AppRole[];
  loading: boolean;
  authError: string | null;
  refreshProfile: () => Promise<void>;
  enableRole: (role: Exclude<AppRole, 'admin'>) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

type AuthProviderProps = {
  children: ReactNode;
};

export function AuthProvider({ children }: AuthProviderProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const activeUserId = useRef<string | null>(null);
  const requestId = useRef(0);

  const loadProfile = useCallback(async (userId: string) => {
    const currentRequestId = ++requestId.current;
    setLoading(true);
    setAuthError(null);

    const [profileResult, rolesResult] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', userId),
    ]);

    if (profileResult.error) {
      throw profileResult.error;
    }

    if (rolesResult.error) {
      throw rolesResult.error;
    }

    if (currentRequestId === requestId.current && activeUserId.current === userId) {
      setProfile(profileResult.data);
      setRoles(rolesResult.data.map(({ role }) => role));
      setLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const userId = activeUserId.current;

    if (!userId) {
      setProfile(null);
      setRoles([]);
      setLoading(false);
      return;
    }

    try {
      await loadProfile(userId);
    } catch (error) {
      setAuthError('No se pudieron cargar los datos de tu cuenta.');
      setLoading(false);
      throw error;
    }
  }, [loadProfile]);

  useEffect(() => {
    let receivedAuthEvent = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      receivedAuthEvent = true;
      activeUserId.current = nextSession?.user.id ?? null;
      setSession(nextSession);

      if (!nextSession) {
        requestId.current += 1;
        setProfile(null);
        setRoles([]);
        setAuthError(null);
        setLoading(false);
        return;
      }

      queueMicrotask(() => {
        void loadProfile(nextSession.user.id).catch((error: unknown) => {
          console.error('Unable to load authenticated user data.', error);
          setAuthError('No se pudieron cargar los datos de tu cuenta.');
          setLoading(false);
        });
      });
    });

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          throw error;
        }

        if (receivedAuthEvent) {
          return;
        }

        activeUserId.current = data.session?.user.id ?? null;
        setSession(data.session);
        if (data.session) {
          return loadProfile(data.session.user.id);
        }

        setLoading(false);
      })
      .catch((error: unknown) => {
        console.error('Unable to restore the authentication session.', error);
        setAuthError('No se pudo restaurar la sesión. Inténtalo de nuevo.');
        setLoading(false);
      });

    return () => subscription.unsubscribe();
  }, [loadProfile]);

  const enableRole = useCallback(
    async (role: Exclude<AppRole, 'admin'>) => {
      const { error } = await supabase.rpc('enable_user_role', { target_role: role });
      if (error) {
        throw error;
      }

      await refreshProfile();
    },
    [refreshProfile],
  );

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      roles,
      loading,
      authError,
      refreshProfile,
      enableRole,
      signOut,
    }),
    [session, profile, roles, loading, authError, refreshProfile, enableRole, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }

  return context;
}
