
import {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from 'react';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  initials: string;
  avatar?: string;
  bio?: string;
  plan: 'free' | 'pro';
  joinedAt?: string;
}

type ProfileUpdates = {
  name?: string;
  bio?: string;
  avatar?: string;
};

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (
    name: string,
    email: string,
    password: string
  ) => Promise<boolean>;
  logout: () => Promise<void>;
  updateProfile: (updates: ProfileUpdates) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function deriveInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length >= 2) {
    return (
      words[0][0] + words[words.length - 1][0]
    ).toUpperCase();
  }

  return name.slice(0, 2).toUpperCase();
}

async function loadUserProfile(authUser: SupabaseUser): Promise<AuthUser> {
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('full_name, avatar_url, bio, plan, created_at')
    .eq('id', authUser.id)
    .maybeSingle();

  if (error) {
    throw error;
  }

  const name =
    profile?.full_name ||
    authUser.user_metadata?.full_name ||
    authUser.email?.split('@')[0] ||
    'User';

  return {
    id: authUser.id,
    name,
    email: authUser.email ?? '',
    initials: deriveInitials(name),
    avatar: profile?.avatar_url ?? undefined,
    bio: profile?.bio ?? '',
    plan: profile?.plan === 'pro' ? 'pro' : 'free',
    joinedAt: profile?.created_at ?? authUser.created_at,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const hydrateUser = async (authUser: SupabaseUser) => {
      try {
        const profile = await loadUserProfile(authUser);
        if (active) setUser(profile);
      } catch (error) {
        console.error('Could not load user profile:', error);

        if (active) {
          const name =
            authUser.user_metadata?.full_name ||
            authUser.email?.split('@')[0] ||
            'User';

          setUser({
            id: authUser.id,
            name,
            email: authUser.email ?? '',
            initials: deriveInitials(name),
            bio: '',
            plan: 'free',
            joinedAt: authUser.created_at,
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;

      if (session?.user) {
        setLoading(true);

        // Run the database request outside the auth callback.
        setTimeout(() => {
          if (active) void hydrateUser(session.user);
        }, 0);
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;

      if (error) {
        console.error('Could not restore session:', error.message);
        setUser(null);
        setLoading(false);
      } else if (data.session?.user) {
        void hydrateUser(data.session.user);
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const login = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (error) throw error;
  };

  const signup = async (
    name: string,
    email: string,
    password: string
  ): Promise<boolean> => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: window.location.origin,
      },
    });

    if (error) throw error;

    return Boolean(data.session);
  };

  const logout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  const updateProfile = async (updates: ProfileUpdates) => {
    if (!user) throw new Error('You must be logged in.');

    const fullName = updates.name?.trim();

    const databaseUpdates: {
  full_name?: string;
  bio?: string;
  avatar_url?: string;
} = {};

    if (fullName !== undefined) {
      if (!fullName) throw new Error('Name cannot be empty.');
      databaseUpdates.full_name = fullName;
    }

    if (updates.bio !== undefined) {
      databaseUpdates.bio = updates.bio.trim();
    }
    if (updates.avatar !== undefined) {
  databaseUpdates.avatar_url = updates.avatar;
}

    if (Object.keys(databaseUpdates).length === 0) return;

    const { data, error } = await supabase
      .from('profiles')
      .update(databaseUpdates)
      .eq('id', user.id)
      .select('full_name, bio, avatar_url, plan, created_at')
      .single();

    if (error) throw error;

    const name = data.full_name || user.name;

    setUser((current) =>
      current
        ? {
            ...current,
            name,
            initials: deriveInitials(name),
            bio: data.bio ?? '',
            avatar: data.avatar_url ?? undefined,
            plan: data.plan === 'pro' ? 'pro' : 'free',
            joinedAt: data.created_at ?? current.joinedAt,
          }
        : current
    );
    
  };

  

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        signup,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }

  return context;
}
