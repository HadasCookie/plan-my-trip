import { useEffect, useState } from 'react'
import { Cloud, LogOut, UserPlus, X } from 'lucide-react'
import { isSyncConfigured } from '../lib/supabase'
import { useAuth } from '../store/useAuth'
import { getCollaborators, setCollaborators } from '../lib/sync'
import { Button, Card, Field, Input, Modal, SaveCancelFooter } from './ui'

/** Sign-in / account control. Renders nothing unless cloud sync is configured. */
export function Account() {
  const user = useAuth((s) => s.user)
  const ready = useAuth((s) => s.ready)
  const signOut = useAuth((s) => s.signOut)
  const [open, setOpen] = useState(false)

  if (!isSyncConfigured || !ready) return null

  if (user) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
        <Cloud size={15} className="text-emerald-600" />
        <span className="hidden max-w-[160px] truncate text-slate-600 sm:inline">{user.email}</span>
        <button
          onClick={() => signOut()}
          title="Sign out"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <LogOut size={15} />
        </button>
      </div>
    )
  }

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Cloud size={16} /> Sign in to sync
      </Button>
      {open && <AuthModal onClose={() => setOpen(false)} />}
    </>
  )
}

/** "Share this trip" panel for Settings. Hidden unless sync is on. */
export function ShareCard({ tripId }: { tripId: string }) {
  const user = useAuth((s) => s.user)
  const [emails, setEmails] = useState<string[]>([])
  const [input, setInput] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setEmails(getCollaborators(tripId))
  }, [tripId])

  if (!isSyncConfigured) return null

  const save = async (next: string[]) => {
    setBusy(true)
    const err = await setCollaborators(tripId, next)
    setBusy(false)
    if (err) {
      setMsg(err)
    } else {
      setEmails(getCollaborators(tripId))
      setMsg(null)
    }
  }

  const add = () => {
    if (!input.trim()) return
    save([...emails, input])
    setInput('')
  }

  return (
    <Card>
      <div className="p-4">
        <p className="flex items-center gap-1.5 font-semibold text-slate-800">
          <UserPlus size={15} className="text-brand-700" /> Share this trip
        </p>
        {!user ? (
          <p className="mt-1 text-sm text-slate-500">
            Sign in (top of the trips page) to share this trip and edit it together live.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-slate-500">
              Add someone's email — they sign in with it and you both edit this trip in real time.
            </p>
            <div className="mt-3 flex gap-2">
              <Input
                type="email"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && add()}
                placeholder="partner@example.com"
              />
              <Button onClick={add} disabled={busy || !input.trim()}>
                <UserPlus size={15} /> Add
              </Button>
            </div>
            {msg && <p className="mt-2 text-sm text-red-600">{msg}</p>}
            {emails.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {emails.map((e) => (
                  <span key={e} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-sm text-slate-700">
                    {e}
                    <button
                      onClick={() => save(emails.filter((x) => x !== e))}
                      className="text-slate-400 hover:text-red-600"
                      title="Remove"
                    >
                      <X size={13} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  )
}

function AuthModal({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const { signIn, signUp, busy, error, user, clearError } = useAuth()

  // close once we're signed in
  useEffect(() => {
    if (user) onClose()
  }, [user, onClose])

  const submit = () => {
    if (!email || !password) return
    if (mode === 'in') signIn(email, password)
    else signUp(email, password)
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={mode === 'in' ? 'Sign in to sync' : 'Create an account'}
      footer={
        <SaveCancelFooter
          onCancel={onClose}
          onSave={submit}
          saveLabel={busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Sign up'}
          saveDisabled={busy || !email || !password}
        />
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-slate-500">
          Sign in on any device with the same email to see and edit the same trips. Share a trip
          with someone and you both edit it live.
        </p>
        <Field label="Email">
          <Input
            type="email"
            autoFocus
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              clearError()
            }}
            placeholder="you@example.com"
          />
        </Field>
        <Field label="Password" hint="At least 6 characters">
          <Input
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              clearError()
            }}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="••••••••"
          />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="button"
          onClick={() => {
            setMode(mode === 'in' ? 'up' : 'in')
            clearError()
          }}
          className="text-sm text-brand-700 hover:underline"
        >
          {mode === 'in' ? "New here? Create an account" : 'Already have an account? Sign in'}
        </button>
      </div>
    </Modal>
  )
}
