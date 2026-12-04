import { useState } from 'react';
import { ArrowLeft, Leaf, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Messages } from '@/components/Messages';
import { parseBlockedLocation } from '@/lib/blockedUrl';
import { isUnlocked } from '@/lib/rules';
import { isSessionActive } from '@/lib/session';
import { formatDuration } from '@/lib/time';
import { useNow } from '@/hooks/useNow';
import { useExt } from '@/store/hooks';
import { Friction } from './Friction';

export default function App() {
  const [{ url, domain, presetId }] = useState(() =>
    parseBlockedLocation(location.search, location.hash),
  );
  const { session, unlocks, loaded, presets } = useExt();
  const preset = presetId ? presets.find((p) => p.id === presetId) : undefined;
  const now = useNow();
  const [unblocking, setUnblocking] = useState(false);
  const inSession = isSessionActive(session, now);
  const unlocked = domain !== null && isUnlocked(unlocks, domain, now);

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md space-y-6 text-center">
        <Leaf className="mx-auto size-10 text-primary" aria-hidden />
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Take a breath.</h1>
          <p className="text-muted-foreground">
            <span data-testid="blocked-domain" className="font-medium text-foreground">
              {presetId ? 'FocusCut' : (domain ?? 'This site')}
            </span>{' '}
            {presetId
              ? `hides this part of ${preset?.name ?? 'the site'} for you. The rest of the site still works.`
              : 'is blocked so you can stay on what matters.'}
          </p>
        </div>

        {inSession && (
          <div className="rounded-xl border bg-card p-4" data-testid="session-remaining">
            <p className="text-sm text-muted-foreground">Focus session ends in</p>
            <p className="font-mono text-3xl tabular-nums">
              {formatDuration(session.endsAt - now)}
            </p>
          </div>
        )}

        <Messages />

        {!loaded ? null : unlocked && url ? (
          <Button asChild size="lg">
            <a href={url}>Continue to {domain}</a>
          </Button>
        ) : unblocking && domain ? (
          <Friction domain={domain} url={url} onCancel={() => setUnblocking(false)} />
        ) : (
          <div className="flex flex-col items-center gap-3">
            <Button
              variant="secondary"
              onClick={() => (history.length > 1 ? history.back() : window.close())}
            >
              <ArrowLeft /> Go back
            </Button>
            {presetId ? (
              <Button
                variant="link"
                size="sm"
                onClick={() =>
                  void chrome.tabs.create({ url: chrome.runtime.getURL('/options.html#presets') })
                }
              >
                Change what FocusCut hides
              </Button>
            ) : (
              domain && (
                <Button
                  variant="link"
                  size="sm"
                  disabled={inSession}
                  onClick={() => setUnblocking(true)}
                  title={inSession ? 'Unblocking is disabled during a focus session' : undefined}
                >
                  {inSession && <Lock />}
                  {inSession ? 'Locked until the session ends' : 'Unblock'}
                </Button>
              )
            )}
          </div>
        )}
      </div>
    </main>
  );
}
