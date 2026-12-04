import { useRef, useState } from "react"
import type { FormEvent, KeyboardEvent } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import axios from "axios"
import { useAuth } from "@/context/AuthContext"
import { apiError } from "@/api/client"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ThemeToggle } from "@/components/ThemeToggle"
import { SnowToggle } from "@/components/ChristmasSnow"
import { BrandMark } from "@/components/BrandMark"
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  ListTree,
  Loader2,
  Lock,
  Mail,
  Search,
  ShieldCheck,
} from "lucide-react"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const FEATURES = [
  { icon: ShieldCheck, title: "One record per die" },
  { icon: ListTree, title: "Reference, section, die" },
  { icon: Search, title: "Trace back to the source" },
] as const

/** Keep credential failures short and human; keep server wording for everything else. */
function friendlyLoginError(caught: unknown): string {
  if (axios.isAxiosError(caught)) {
    if (!caught.response) {
      return "Cannot reach the server. Check your connection and try again."
    }
    if (caught.response.status === 401) {
      return "Email or password is incorrect. Check both and try again."
    }
  }
  return apiError(caught)
}

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  if (user) return <Navigate to="/" replace />

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    const trimmedEmail = email.trim()
    const nextErrors: { email?: string; password?: string } = {}
    if (!trimmedEmail) {
      nextErrors.email = "Enter your work email."
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = "Enter a valid email address, for example name@company.com."
    }
    if (!password) {
      nextErrors.password = "Enter your password."
    }

    if (nextErrors.email || nextErrors.password) {
      setFieldErrors(nextErrors)
      if (nextErrors.email) emailRef.current?.focus()
      else passwordRef.current?.focus()
      return
    }

    setFieldErrors({})
    setSubmitting(true)
    try {
      await login(trimmedEmail, password)
      navigate("/", { replace: true })
    } catch (caught) {
      setError(friendlyLoginError(caught))
      setPassword("")
      passwordRef.current?.focus()
    } finally {
      setSubmitting(false)
    }
  }

  const handlePasswordKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (typeof event.getModifierState === "function") {
      setCapsLock(event.getModifierState("CapsLock"))
    }
  }

  return (
    <div className="relative grid min-h-svh overflow-hidden bg-background lg:grid-cols-2">
      <div aria-hidden className="auth-gradient pointer-events-none absolute inset-0" />

      {/* Brand panel — split layout only. */}
      <aside className="auth-panel-gradient relative hidden overflow-hidden p-10 text-white lg:flex lg:flex-col xl:p-14">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-28 -right-28 size-96 rounded-full border border-white/10"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -left-24 size-80 rounded-full border border-white/10"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/3 right-10 size-24 rounded-full bg-white/10 blur-2xl"
        />

        <div className="relative flex items-center gap-3">
          <BrandMark className="size-11 rounded-xl p-1.5 shadow-sm" />
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-wide">DTQS</p>
            <p className="text-xs text-white/70">Die Traceability &amp; Quality Tracking</p>
          </div>
        </div>

        <div className="relative my-auto max-w-lg space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-[0.2em] text-white/60 uppercase">
              Quality workspace
            </p>
            <h2 className="text-3xl leading-tight font-semibold xl:text-4xl">
              Every die. Every stage. Fully traceable.
            </h2>
            <p className="text-sm leading-relaxed text-white/75">
              Track every stage, spot overruns, and trace failures to their source.
            </p>
          </div>

          <ul className="grid gap-6 xl:grid-cols-3">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="flex flex-col items-center gap-2.5 text-center">
                <span className="grid size-9 place-items-center rounded-lg border border-white/15 bg-white/10">
                  <feature.icon className="size-4" aria-hidden />
                </span>
                <p className="text-sm leading-snug font-semibold">{feature.title}</p>
              </li>
            ))}
          </ul>
        </div>
      </aside>

      {/* Sign-in side. */}
      <main className="relative flex min-h-svh flex-col">
        <header className="flex items-center justify-between gap-3 px-5 py-4 sm:px-8">
          <div className="flex items-center gap-2.5 lg:hidden">
            <BrandMark />
            <div className="leading-tight">
              <p className="text-sm font-semibold">DTQS</p>
              <p className="text-[11px] text-muted-foreground">Die Traceability</p>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <SnowToggle />
            <ThemeToggle />
          </div>
        </header>

        <div className="flex flex-1 items-center justify-center px-5 pb-8 sm:px-8">
          <div className="w-full max-w-md space-y-6">
            <div className="space-y-2 text-center lg:hidden">
              <h1 className="text-2xl font-semibold tracking-tight">Die Traceability</h1>
              <p className="text-sm text-muted-foreground">
                Trace every die, stage by stage.
              </p>
            </div>

            <Card className="border-border/70 bg-card/95 shadow-2xl shadow-primary/10 backdrop-blur-sm">
              <form onSubmit={handleSubmit} noValidate>
                <CardHeader className="space-y-1 pb-4 text-center">
                  <CardTitle className="text-xl">Sign in to your account</CardTitle>
                </CardHeader>

                <CardContent className="space-y-4">
                  {error && (
                    <Alert variant="destructive">
                      <AlertCircle aria-hidden />
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-2">
                    <Label htmlFor="email">Work email</Label>
                    <div className="relative">
                      <Mail
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        ref={emailRef}
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        inputMode="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        autoFocus
                        required
                        value={email}
                        onChange={(event) => {
                          setEmail(event.target.value)
                          setFieldErrors((current) => ({ ...current, email: undefined }))
                          setError(null)
                        }}
                        aria-invalid={Boolean(fieldErrors.email)}
                        aria-describedby={fieldErrors.email ? "email-error" : undefined}
                        placeholder="name@company.com"
                        className="h-11 pl-9"
                        disabled={submitting}
                      />
                    </div>
                    {fieldErrors.email && (
                      <p id="email-error" className="text-xs text-destructive">
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="password">Password</Label>
                      <span
                        aria-live="polite"
                        className="text-[11px] font-medium text-amber-600 dark:text-amber-400"
                      >
                        {capsLock ? "Caps Lock is on" : ""}
                      </span>
                    </div>
                    <div className="relative">
                      <Lock
                        aria-hidden
                        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                      />
                      <Input
                        ref={passwordRef}
                        id="password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(event) => {
                          setPassword(event.target.value)
                          setFieldErrors((current) => ({ ...current, password: undefined }))
                          setError(null)
                        }}
                        onKeyDown={handlePasswordKey}
                        onKeyUp={handlePasswordKey}
                        onBlur={() => setCapsLock(false)}
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={fieldErrors.password ? "password-error" : undefined}
                        className="h-11 pr-10 pl-9"
                        disabled={submitting}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((current) => !current)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        aria-pressed={showPassword}
                        className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        {showPassword ? (
                          <EyeOff className="size-4" aria-hidden />
                        ) : (
                          <Eye className="size-4" aria-hidden />
                        )}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p id="password-error" className="text-xs text-destructive">
                        {fieldErrors.password}
                      </p>
                    )}
                  </div>
                </CardContent>

                <CardFooter className="flex-col gap-4 pt-6">
                  <Button
                    type="submit"
                    className="h-11 w-full"
                    disabled={submitting || !email.trim() || !password}
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="mr-2 size-4 animate-spin" aria-hidden />
                        Signing in…
                      </>
                    ) : (
                      <>
                        Sign in
                        <ArrowRight className="ml-2 size-4" aria-hidden />
                      </>
                    )}
                  </Button>

                  <p className="text-center text-xs text-muted-foreground">
                    Trouble signing in? Contact your workspace administrator.
                  </p>
                </CardFooter>
              </form>
            </Card>
          </div>
        </div>

        <footer className="px-5 pb-5 text-center text-xs text-muted-foreground sm:px-8">
          © {new Date().getFullYear()} DTQS · Internal quality system
        </footer>
      </main>
    </div>
  )
}
