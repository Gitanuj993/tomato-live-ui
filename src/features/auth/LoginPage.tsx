import {useState} from 'react';
import {Link, useNavigate, useSearchParams} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {AlertCircle, ArrowLeft, ShieldAlert} from 'lucide-react';
import {useApp} from '../../app/AppContext';
import {TomatoLogo} from '../../components/Logo';
import {Button, Field, Input, Panel} from '../../components/Primitives';
import {endpoints} from '../../services/endpoints';
import {isApiError} from '../../services/errors';

const loginSchema = z.object({
  email: z.string().min(1, 'Email is required.'),
  password: z.string().min(1, 'Password is required.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const {settings, setLoginSession, pushToast} = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo') || '/';

  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: {errors, isSubmitting},
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {email: '', password: ''},
  });

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    if (settings.demoMode) {
      setSubmitError('Sign-in requests are disabled while Demo Mode is active.');
      return;
    }

    try {
      const response = await endpoints.auth.login(values);
      setLoginSession(response.access_token, response.role, values.email);
      pushToast({
        tone: 'success',
        title: 'Signed in',
        description: `Authenticated with role "${response.role}".`,
      });
      navigate(returnTo.startsWith('/') ? returnTo : '/');
    } catch (error) {
      if (isApiError(error)) {
        if (error.kind === 'validation') {
          for (const fieldErr of error.fieldErrors) {
            if (fieldErr.field === 'email' || fieldErr.field === 'password') {
              setError(fieldErr.field, {message: fieldErr.message});
            }
          }
        }
        setSubmitError(error.message);
      } else {
        setSubmitError('Unable to reach POST /api/auth/login.');
      }
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 py-8">
      <div className="flex flex-col items-start gap-2">
        <TomatoLogo />
        <h1 className="text-[22px] font-semibold tracking-tight text-ink">Sign in to Tomato Live</h1>
        <p className="text-[13px] text-ink-secondary">
          Authentication is optional for browsing the console, but required by OpenAPI for{' '}
          <span className="font-mono text-[12px]">POST /api/orders</span>,{' '}
          <span className="font-mono text-[12px]">GET /api/orders/&#123;order_id&#125;</span>, and{' '}
          <span className="font-mono text-[12px]">POST /api/orders/&#123;order_id&#125;/status</span>.
        </p>
      </div>

      <Panel className="p-5">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-[10px] border border-danger-border bg-danger-bg p-3 text-[12px] text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <Field label="Email" htmlFor="login-email" required error={errors.email?.message}>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="operator@example.com"
              {...register('email')}
            />
          </Field>

          <Field label="Password" htmlFor="login-password" required error={errors.password?.message}>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter password"
              {...register('password')}
            />
          </Field>

          <Button type="submit" variant="primary" loading={isSubmitting} disabled={settings.demoMode}>
            Sign in
          </Button>
        </form>
      </Panel>

      <div className="flex items-start gap-2.5 rounded-[10px] border border-border bg-surface p-3.5 text-[12px] text-ink-secondary">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
        <p>
          Tokens are kept in memory and <span className="font-mono">sessionStorage</span> (never{' '}
          <span className="font-mono">localStorage</span>) because the OpenAPI spec uses{' '}
          <span className="font-mono">HTTPBearer</span> rather than an{' '}
          <span className="font-mono">httpOnly</span> cookie. You can also paste a token directly in{' '}
          <Link to="/settings" className="text-ink underline underline-offset-2">
            Settings
          </Link>
          .
        </p>
      </div>

      <Link
        to={returnTo.startsWith('/') ? returnTo : '/'}
        className="inline-flex items-center gap-1.5 text-[13px] text-ink-secondary hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Continue without signing in
      </Link>
    </div>
  );
}
