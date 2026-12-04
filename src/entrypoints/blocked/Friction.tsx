import { useEffect, useState } from 'react';
import { Hourglass, Keyboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { sentenceMatches } from '@/lib/friction';
import { send } from '@/lib/messages';
import { UNLOCK_MINUTES, type UnlockMinutes } from '@/lib/schemas';
import { FRICTION_WAIT_MS, MIN_REASON_LENGTH, type Challenge } from '@/lib/unlock';
import { useNow } from '@/hooks/useNow';
import { act } from '@/store/extSlice';
import { useAppDispatch, useExt } from '@/store/hooks';
import { cn } from '@/lib/utils';

type Method = 'timer' | 'sentence';

/**
 * Outside a session, unblocking takes: wait 30 s OR type a random sentence, then a short
 * reason and a 5/10/15 minute window. The service worker issues and verifies the challenge.
 */
export function Friction({
  domain,
  url,
  onCancel,
}: {
  domain: string;
  url: string | null;
  onCancel: () => void;
}) {
  const { settings, busy } = useExt();
  const dispatch = useAppDispatch();
  const now = useNow(250);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const allowed: Method[] =
    settings.frictionMode === 'either' ? ['timer', 'sentence'] : [settings.frictionMode];
  const [method, setMethod] = useState<Method>(allowed[0] ?? 'timer');
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  const [minutes, setMinutes] = useState<UnlockMinutes>(settings.defaultUnlockMinutes);

  useEffect(() => {
    send<Challenge>({ type: 'beginUnlock', domain }).then(setChallenge, (e: Error) =>
      setError(e.message),
    );
  }, [domain]);

  if (error) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-destructive">{error}</p>
        <Button variant="secondary" onClick={onCancel}>
          Back
        </Button>
      </div>
    );
  }
  if (!challenge) return null;

  const waitLeft = Math.max(0, challenge.startedAt + FRICTION_WAIT_MS - now);
  const challengeDone =
    method === 'timer' ? waitLeft === 0 : sentenceMatches(challenge.sentence, typed);
  const reasonOk = reason.trim().length >= MIN_REASON_LENGTH;

  return (
    <form
      className="space-y-5 rounded-xl border bg-card p-5 text-left"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await dispatch(act({ type: 'unlock', domain, minutes, reason, method, typed }));
        if (act.fulfilled.match(res) && url) location.replace(url);
      }}
    >
      {allowed.length > 1 && (
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Unblock method">
          {allowed.map((m) => (
            <Button
              key={m}
              type="button"
              role="radio"
              aria-checked={method === m}
              variant={method === m ? 'default' : 'outline'}
              size="sm"
              onClick={() => setMethod(m)}
            >
              {m === 'timer' ? <Hourglass /> : <Keyboard />}
              {m === 'timer' ? 'Wait 30 seconds' : 'Type a sentence'}
            </Button>
          ))}
        </div>
      )}

      {method === 'timer' ? (
        <div className="text-center" data-testid="friction-timer">
          <p className="font-mono text-4xl tabular-nums">{Math.ceil(waitLeft / 1000)}</p>
          <p className="text-sm text-muted-foreground">
            {waitLeft > 0 ? 'Still want to go? Take these seconds to decide.' : 'Okay.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor="friction-sentence">Type this sentence</Label>
          <p
            data-testid="friction-sentence"
            className="select-none rounded-md bg-muted p-3 font-mono text-sm"
            onCopy={(e) => e.preventDefault()}
          >
            {challenge.sentence}
          </p>
          <Input
            id="friction-sentence"
            autoComplete="off"
            spellCheck={false}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onPaste={(e) => e.preventDefault()}
            onDrop={(e) => e.preventDefault()}
            className={cn(challengeDone && 'border-primary')}
          />
        </div>
      )}

      <fieldset disabled={!challengeDone} className="space-y-4 disabled:opacity-50">
        <div className="space-y-2">
          <Label htmlFor="unlock-reason">Why do you need {domain} right now?</Label>
          <Input
            id="unlock-reason"
            placeholder="e.g. watching a lecture for class"
            value={reason}
            maxLength={200}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <span className="text-sm font-medium">For how long?</span>
          <div className="flex gap-2" role="radiogroup" aria-label="Unlock duration">
            {UNLOCK_MINUTES.map((m) => (
              <Button
                key={m}
                type="button"
                role="radio"
                aria-checked={minutes === m}
                variant={minutes === m ? 'default' : 'outline'}
                size="sm"
                onClick={() => setMinutes(m)}
              >
                {m} min
              </Button>
            ))}
          </div>
        </div>
      </fieldset>

      <div className="flex justify-between gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Never mind
        </Button>
        <Button type="submit" disabled={busy || !challengeDone || !reasonOk}>
          Unblock for {minutes} min
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {domain} will be blocked again automatically. Your reason stays on this device.
      </p>
    </form>
  );
}
