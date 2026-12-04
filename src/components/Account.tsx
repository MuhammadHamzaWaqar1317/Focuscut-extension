import { Check, Crown, Lock, LogIn, LogOut } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { licenceAllows } from '@/lib/features';
import { mockLicenceService } from '@/lib/licence';
import { FEATURES } from '@/lib/schemas';
import { act } from '@/store/extSlice';
import { useAppDispatch, useExt } from '@/store/hooks';

const FEATURE_LABELS: Record<(typeof FEATURES)[number], string> = {
  unlimited_sites: 'Unlimited blocked sites',
  unlock_insights: 'Unblock insights and full history',
};

function useLicenceActions() {
  const dispatch = useAppDispatch();
  return (action: 'signIn' | 'signOut' | 'refresh' | 'openUpgrade' | 'openBilling') =>
    void dispatch(act({ type: 'licence', action }));
}

/** Compact Sign in / Upgrade buttons for the popup header. */
export function AccountButtons() {
  const { licence, busy } = useExt();
  const run = useLicenceActions();
  const signedIn = Boolean(licence?.sub);
  const pro = licence?.plan === 'pro';
  return (
    <div className="flex items-center gap-1">
      {pro ? (
        <Badge className="border-primary/40 text-primary">
          <Crown className="size-3" /> Pro
        </Badge>
      ) : (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => run('openUpgrade')}>
          <Crown /> Upgrade to Pro
        </Button>
      )}
      {!signedIn && (
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => run('signIn')}>
          Sign in
        </Button>
      )}
    </div>
  );
}

/** Full account panel for the options page (anchor #pro). */
export function AccountPanel() {
  const { licence, busy } = useExt();
  const run = useLicenceActions();
  const dispatch = useAppDispatch();
  const signedIn = Boolean(licence?.sub);
  const pro = licence?.plan === 'pro';
  const showDevToggle = import.meta.env.DEV && mockLicenceService !== null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm">
          <span className="font-medium" data-testid="plan">
            {pro ? 'FocusCut Pro' : 'Free plan'}
          </span>
          <span className="text-muted-foreground">
            {' · '}
            {signedIn ? `Signed in as ${licence?.sub}` : 'Not signed in'}
          </span>
        </div>
        <div className="flex gap-2">
          {signedIn ? (
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => run('signOut')}>
              <LogOut /> Sign out
            </Button>
          ) : (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run('signIn')}>
              <LogIn /> Sign in
            </Button>
          )}
          {pro ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => run('openBilling')}>
              Manage billing
            </Button>
          ) : (
            <Button size="sm" disabled={busy} onClick={() => run('openUpgrade')}>
              <Crown /> Upgrade to Pro
            </Button>
          )}
        </div>
      </div>

      <ul className="space-y-1 text-sm">
        {FEATURES.map((f) => (
          <li key={f} className="flex items-center gap-2">
            {licenceAllows(licence, f) ? (
              <Check className="size-4 text-primary" aria-label="Included" />
            ) : (
              <Lock className="size-4 text-muted-foreground" aria-label="Pro only" />
            )}
            {FEATURE_LABELS[f]}
          </li>
        ))}
      </ul>

      <p className="text-xs text-muted-foreground">
        Accounts and payments aren’t live yet; these buttons use a local mock. Install id:{' '}
        <code>{licence?.install_id ?? '…'}</code>
      </p>

      {showDevToggle && (
        <div className="flex items-center justify-between rounded-md border border-dashed p-3">
          <label htmlFor="dev-mock-pro" className="text-sm">
            <span className="font-medium">Dev only:</span> mock licence is Pro
          </label>
          <Switch
            id="dev-mock-pro"
            checked={pro}
            disabled={busy}
            onCheckedChange={(on) =>
              void dispatch(act({ type: 'setMockPlan', plan: on ? 'pro' : 'free' }))
            }
          />
        </div>
      )}
    </div>
  );
}
