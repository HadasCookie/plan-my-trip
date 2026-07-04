import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

interface AuthState {
  session: Session | null
  user: User | null
  ready: boolean // finished the initial session check
  busy: boolean
  error: string | null
  init: () => void
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  clearError: () => void
}

export const useAuth = create<AuthState>((set) => ({
  session: null,
  user: null,
  ready: false,
  busy: false,
  error: null,

  init: () => {
    if (!supabase) {
      set({ ready: true })
      return
    }
    supabase.auth.getSession().then(({ data }) => {
      set({ session: data.session, user: data.session?.user ?? null, ready: true })
    })
    supabase.auth.onAuthStateChange((_event, session) => {
      set({ session, user: session?.user ?? null })
    })
  },

  signIn: async (email, password) => {
    if (!supabase) return
    set({ busy: true, error: null })
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    set({ busy: false, error: error ? error.message : null })
  },

  signUp: async (email, password) => {
    if (!supabase) return
    set({ busy: true, error: null })
    const { error } = await supabase.auth.signUp({ email: email.trim(), password })
    set({ busy: false, error: error ? error.message : null })
  },

  signOut: async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    set({ session: null, user: null })
  },

  clearError: () => set({ error: null }),
}))
