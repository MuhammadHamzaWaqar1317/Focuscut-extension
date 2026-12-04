import { useState } from 'react';
import { Lock, Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { isSessionActive, MAX_SESSION_MINUTES, SESSION_PRESETS } from '@/lib/session';
import { formatDuration } from '@/lib/time';
import { useNow } from '@/hooks/useNow';
import { act } from '@/store/extSlice';
import { useAppDispatch, useExt } from '@/store/hooks';

export function FocusSession() {
  const { session, settings, busy } = useExt();
  const dispatch = useAppDispatch();
  const now = useNow();
  const [custom, setCustom] = useState<string>('');
  const start = (minutes: number) => void dispatch(act({ type: 'startSession', minutes }));

  if (isSessionActive(session, now)) {
    const total = session.endsAt - session.startedAt;
    const progress = Math.min(1, (now - session.startedAt) / total);
    return (
      <div className="space-y-2" data-testid="session-active">
        <div className="flex items-baseline justify-between">
          <span className="font-mono text-2xl tabular-nums">
            {formatDuration(session.endsAt - now)}
          </span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="size-3" /> Blocks locked
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    );
  }

  const customMinutes = Number(custom || settings.customSessionMinutes);
  const customValid =
    Number.isInteger(customMinutes) && customMinutes >= 1 && customMinutes <= MAX_SESSION_MINUTES;

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        {SESSION_PRESETS.map((m) => (
          <Button key={m} variant="secondary" size="sm" disabled={busy} onClick={() => start(m)}>
            <Timer /> {m} min
          </Button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (customValid) start(customMinutes);
        }}
      >
        <Input
          type="number"
          min={1}
          max={MAX_SESSION_MINUTES}
          aria-label="Custom minutes"
          placeholder={`${settings.customSessionMinutes}`}
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          className="h-8 w-24"
        />
        <Button type="submit" size="sm" variant="outline" disabled={busy || !customValid}>
          Start custom
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">
        During a session, blocks can’t be removed or unlocked.
      </p>
    </div>
  );
}
