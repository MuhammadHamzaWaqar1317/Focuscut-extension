import { LockBadge } from '@/components/LockBadge';
import { Button } from '@/components/ui/button';
import { licenceAllows } from '@/lib/features';
import { act } from '@/store/extSlice';
import { useAppDispatch, useExt } from '@/store/hooks';

const FREE_VISIBLE = 5;

/** Recent unlock reasons (free) and per-site insights (Pro, gated by canUse('unlock_insights')). */
export function UnlockHistory() {
  const { reasons, licence } = useExt();
  const dispatch = useAppDispatch();
  const pro = licenceAllows(licence, 'unlock_insights');
  const recent = [...reasons].reverse();
  const shown = pro ? recent : recent.slice(0, FREE_VISIBLE);

  const perSite = Object.entries(
    reasons.reduce<Record<string, number>>((acc, r) => {
      acc[r.domain] = (acc[r.domain] ?? 0) + 1;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

  if (reasons.length === 0) {
    return <p className="text-sm text-muted-foreground">No unblocks yet. Nice.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2" data-testid="unlock-insights">
        <div className="flex items-center gap-2 text-sm font-medium">
          Unblocks per site {!pro && <LockBadge />}
        </div>
        {pro ? (
          <ul className="flex flex-wrap gap-2 text-sm">
            {perSite.map(([domain, n]) => (
              <li key={domain} className="rounded-md bg-muted px-2 py-1">
                {domain}: {n}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">
            See which sites pull you away most, and your full history.{' '}
            <Button
              variant="link"
              size="sm"
              className="h-auto p-0 text-xs"
              onClick={() => void dispatch(act({ type: 'licence', action: 'openUpgrade' }))}
            >
              Upgrade to Pro
            </Button>
          </p>
        )}
      </div>
      <ul className="divide-y rounded-md border text-sm" aria-label="Unblock reasons">
        {shown.map((r) => (
          <li key={`${r.at}-${r.domain}`} className="flex justify-between gap-3 px-3 py-2">
            <span>
              <span className="font-medium">{r.domain}</span> — {r.reason}
            </span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {new Date(r.at).toLocaleString()} · {r.minutes} min
            </span>
          </li>
        ))}
      </ul>
      {!pro && reasons.length > FREE_VISIBLE && (
        <p className="text-xs text-muted-foreground">
          Showing the latest {FREE_VISIBLE} of {reasons.length}.
        </p>
      )}
    </div>
  );
}
