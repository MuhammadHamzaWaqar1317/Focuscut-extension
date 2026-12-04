import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LockBadge } from '@/components/LockBadge';
import { siteLimit } from '@/lib/features';
import { isUnlocked } from '@/lib/rules';
import { isSessionActive } from '@/lib/session';
import { formatDuration } from '@/lib/time';
import { useBlockSite } from '@/hooks/useBlockSite';
import { useNow } from '@/hooks/useNow';
import { act } from '@/store/extSlice';
import { useAppDispatch, useExt } from '@/store/hooks';

export function BlocklistEditor() {
  const { blocklist, licence, session, unlocks, busy } = useExt();
  const dispatch = useAppDispatch();
  const blockSite = useBlockSite();
  const now = useNow(1000);
  const [value, setValue] = useState('');
  const limit = siteLimit(licence);
  const atLimit = blocklist.length >= limit;
  const locked = isSessionActive(session, now);

  return (
    <div className="space-y-3">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void blockSite(value).then((ok) => ok && setValue(''));
        }}
      >
        <Input
          aria-label="Website to block"
          placeholder="e.g. reddit.com"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={atLimit}
        />
        <Button type="submit" disabled={busy || atLimit || !value.trim()}>
          Block
        </Button>
      </form>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span data-testid="site-count">
          {blocklist.length}
          {Number.isFinite(limit) ? ` / ${limit}` : ''} sites
        </span>
        {atLimit && Number.isFinite(limit) && (
          <>
            <LockBadge label="Unlimited with Pro" />
          </>
        )}
      </div>
      {blocklist.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sites blocked yet.</p>
      ) : (
        <ul className="divide-y rounded-md border" aria-label="Blocked sites">
          {blocklist.map((s) => (
            <li key={s.domain} className="flex items-center justify-between px-3 py-2 text-sm">
              <span className="flex-1">{s.domain}</span>
              {isUnlocked(unlocks, s.domain, now) && (
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  Unblocked · {formatDuration((unlocks[s.domain] ?? now) - now)} left
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => void dispatch(act({ type: 'relock', domain: s.domain }))}
                  >
                    Block now
                  </Button>
                </span>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Remove ${s.domain}`}
                title={locked ? 'Locked during a focus session' : `Remove ${s.domain}`}
                disabled={busy || locked}
                onClick={() => void dispatch(act({ type: 'removeSite', domain: s.domain }))}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
