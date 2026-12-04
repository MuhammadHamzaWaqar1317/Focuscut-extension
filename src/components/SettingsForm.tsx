import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MAX_SESSION_MINUTES } from '@/lib/session';
import { UNLOCK_MINUTES, type Settings } from '@/lib/schemas';
import { act } from '@/store/extSlice';
import { useAppDispatch, useExt } from '@/store/hooks';

const FRICTION_LABELS: Record<Settings['frictionMode'], string> = {
  either: 'Wait 30 s or type a sentence',
  timer: 'Wait 30 seconds only',
  sentence: 'Type a sentence only',
};

/** Small settings, stored in chrome.storage.sync so they follow the user's Chrome profile. */
export function SettingsForm() {
  const { settings, busy } = useExt();
  const dispatch = useAppDispatch();
  const update = (patch: Extract<Parameters<typeof act>[0], { type: 'updateSettings' }>['patch']) =>
    void dispatch(act({ type: 'updateSettings', patch }));

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="friction-mode">To unblock a site</Label>
        <select
          id="friction-mode"
          className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
          value={settings.frictionMode}
          disabled={busy}
          onChange={(e) => update({ frictionMode: e.target.value as Settings['frictionMode'] })}
        >
          {Object.entries(FRICTION_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <span className="text-sm font-medium">Default unblock length</span>
        <div className="flex gap-2" role="radiogroup" aria-label="Default unblock length">
          {UNLOCK_MINUTES.map((m) => (
            <Button
              key={m}
              type="button"
              role="radio"
              aria-checked={settings.defaultUnlockMinutes === m}
              variant={settings.defaultUnlockMinutes === m ? 'default' : 'outline'}
              size="sm"
              disabled={busy}
              onClick={() => update({ defaultUnlockMinutes: m })}
            >
              {m} min
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="custom-session">Custom focus session (minutes)</Label>
        <Input
          id="custom-session"
          type="number"
          min={1}
          max={MAX_SESSION_MINUTES}
          className="w-28"
          defaultValue={settings.customSessionMinutes}
          key={settings.customSessionMinutes}
          onBlur={(e) => {
            const n = Number(e.target.value);
            if (Number.isInteger(n) && n >= 1 && n <= MAX_SESSION_MINUTES) {
              update({ customSessionMinutes: n });
            }
          }}
        />
      </div>
    </div>
  );
}
