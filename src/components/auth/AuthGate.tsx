import { useState, type FormEvent } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ApiClientError } from '@/lib/api';
import { NexusLogo } from '@/components/ui/NexusLogo';

type Mode = 'login' | 'register';

const ECOSYSTEM_NODES = [
  { id: 'codex', label: 'Codex', desc: 'Library & airing schedule', color: 'var(--app-codex)' },
  { id: 'archive', label: 'Archive', desc: 'Guides, blocks & calendar', color: 'var(--app-archive)' },
  { id: 'chronicle', label: 'Chronicle', desc: 'Playtime & sessions', color: 'var(--app-chronicle)' },
  { id: 'tracker', label: 'Tracker', desc: 'Pulls & pity counts', color: 'var(--app-tracker)' },
];

export function AuthGate() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setFieldErrors({});
  };

  const validate = (): boolean => {
    const nextErrors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      nextErrors.email = 'Enter your account email.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address.';
    }

    if (!password) {
      nextErrors.password = 'Enter your password.';
    } else if (mode === 'register' && password.length < 8) {
      nextErrors.password = 'Use at least 8 characters.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password, name);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Sign-in failed. Check your details and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-dvh w-full flex items-center justify-center p-4 sm:p-6 md:p-10 overflow-x-clip">
      {/* Observatory orbital rings background */}
      <div
        className="pointer-events-none fixed inset-0 nexus-backdrop-grid opacity-70"
        aria-hidden="true"
      />
      <svg
        className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[920px] h-[920px] max-w-[140vw] max-h-[140vh] opacity-35"
        viewBox="0 0 800 800"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="400" cy="400" r="160" stroke="var(--constellation-ring)" strokeWidth="1" />
        <circle
          cx="400"
          cy="400"
          r="250"
          stroke="var(--constellation-ring)"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <circle cx="400" cy="400" r="350" stroke="var(--constellation-ring)" strokeWidth="1" />
        <line x1="400" y1="20" x2="400" y2="780" stroke="var(--constellation-edge)" strokeWidth="1" />
        <line x1="20" y1="400" x2="780" y2="400" stroke="var(--constellation-edge)" strokeWidth="1" />
      </svg>

      <main className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-0 nexus-surface-elevated overflow-hidden">
        {/* Left Observatory Identity Column */}
        <section className="hidden lg:flex flex-col justify-between p-9 nexus-hairline-r bg-[var(--surface-well)]/60">
          <div>
            <div className="flex items-center gap-3">
              <NexusLogo size={34} />
              <div>
                <p className="font-[var(--font-display)] text-lg font-semibold tracking-tight text-[var(--text)] leading-none">
                  Aether Nexus
                </p>
                <p className="mt-1 text-xs text-[var(--muted)]">Observatory Hub</p>
              </div>
            </div>

            <h1 className="mt-10 text-3xl font-semibold tracking-tight text-[var(--text)] leading-[1.15]">
              One calm instrument for every Aether world.
            </h1>
            <p className="mt-4 text-sm text-[var(--text-secondary)] leading-relaxed max-w-sm">
              Sign in with your shared Aether account to monitor playtime, pity counters, guides,
              airing schedules, and satellites from a single command deck.
            </p>
          </div>

          <div className="mt-10 space-y-2.5">
            <p className="text-xs font-medium text-[var(--muted)]">Connected systems</p>
            <div className="grid grid-cols-2 gap-2.5">
              {ECOSYSTEM_NODES.map((node) => (
                <div
                  key={node.id}
                  className="rounded-[var(--nx-radius-md)] border border-[var(--border)] bg-[var(--surface)]/75 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: node.color }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-[var(--text)]">{node.label}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[var(--muted)] leading-snug">{node.desc}</p>
                </div>
              ))}
            </div>
            <div className="pt-2 flex items-center gap-2 text-xs text-[var(--muted)]">
              <ShieldCheck size={14} className="text-[var(--success)] shrink-0" aria-hidden="true" />
              <span>Shared JWT session with Codex, Archive, and Chronicle.</span>
            </div>
          </div>
        </section>

        {/* Right Form Column */}
        <section className="p-6 sm:p-8 lg:p-9 flex flex-col justify-center bg-[var(--surface)]">
          {/* Mobile Brand Header */}
          <div className="flex items-center gap-2.5 mb-6 lg:hidden">
            <NexusLogo size={30} />
            <div>
              <p className="font-[var(--font-display)] text-base font-semibold text-[var(--text)] leading-none">
                Aether Nexus
              </p>
              <p className="mt-0.5 text-xs text-[var(--muted)]">Observatory Hub</p>
            </div>
          </div>

          {/* Mode Tabs */}
          <div
            role="tablist"
            aria-label="Account access mode"
            className="grid grid-cols-2 gap-1 p-1 rounded-[var(--nx-radius-md)] bg-[var(--surface-well)] border border-[var(--border-subtle)] mb-6"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => switchMode('login')}
              className={`min-h-[38px] rounded-[var(--nx-radius-sm)] text-sm font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)] border border-transparent'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => switchMode('register')}
              className={`min-h-[38px] rounded-[var(--nx-radius-sm)] text-sm font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-[var(--surface-elevated)] text-[var(--text)] border border-[var(--border-strong)]'
                  : 'text-[var(--muted)] hover:text-[var(--text)] border border-transparent'
              }`}
            >
              Create account
            </button>
          </div>

          <div>
            <h2 className="text-xl font-semibold text-[var(--text)]">
              {mode === 'login' ? 'Welcome back' : 'Create your Aether account'}
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {mode === 'login'
                ? 'Enter your credentials to open the command deck.'
                : 'Works across Nexus, Codex, Archive, and Chronicle.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-[var(--nx-radius-md)] border border-[var(--danger)]/35 bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--text)]"
            >
              <AlertCircle
                size={16}
                className="mt-0.5 shrink-0 text-[var(--danger)]"
                aria-hidden="true"
              />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                  Display name <span className="text-[var(--muted)]">(optional)</span>
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Navigator"
                  className="nexus-input"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="you@example.com"
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={fieldErrors.email ? 'auth-email-error' : undefined}
                className="nexus-input"
              />
              {fieldErrors.email && (
                <p id="auth-email-error" className="mt-1 text-xs text-[var(--danger)]">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password)
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter password'}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
                  className="nexus-input pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-[var(--nx-radius-sm)] text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fieldErrors.password && (
                <p id="auth-password-error" className="mt-1 text-xs text-[var(--danger)]">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="nexus-btn-primary w-full min-h-[44px] mt-2"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  <span>{mode === 'login' ? 'Signing in...' : 'Creating account...'}</span>
                </>
              ) : (
                <>
                  <span>{mode === 'login' ? 'Sign in' : 'Create account'}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-xs text-[var(--muted)] text-center">
            {mode === 'login' ? (
              <>
                New to Aether?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-medium text-[var(--accent)] hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already registered?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-medium text-[var(--accent)] hover:underline"
                >
                  Sign in instead
                </button>
              </>
            )}
          </p>
        </section>
      </main>
    </div>
  );
}
