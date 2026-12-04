import { Lock } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { isToggleOn } from '@/lib/rules';
import { isSessionActive } from '@/lib/session';
import { useNow } from '@/hooks/useNow';
import { act } from '@/store/extSlice';
import { useAppDispatch, useExt } from '@/store/hooks';
import type { Preset } from '@/presets/schema';

function PresetGroup({ preset, compact }: { preset: Preset; compact: boolean }) {
  const { settings, session, busy } = useExt();
  const dispatch = useAppDispatch();
  const now = useNow(5000);
  const inSession = isSessionActive(session, now);

  return (
    <fieldset className="space-y-2" data-testid={`preset-${preset.id}`}>
      <legend className="mb-1 text-sm font-semibold">{preset.name}</legend>
      {preset.toggles.map((t) => {
        const on = isToggleOn(preset, settings.presetToggles, t.id);
        const lockedOn = on && inSession;
        const id = `toggle-${preset.id}-${t.id}`;
        return (
          <div key={t.id} className="flex items-start justify-between gap-3">
            <label htmlFor={id} className="space-y-0.5">
              <span className="flex items-center gap-1 text-sm">
                {t.label}
                {lockedOn && (
                  <Lock
                    className="size-3 text-muted-foreground"
                    aria-label="Locked during focus session"
                  />
                )}
              </span>
              {!compact && t.description && (
                <span className="block text-xs text-muted-foreground">{t.description}</span>
              )}
            </label>
            <Switch
              id={id}
              checked={on}
              disabled={busy || lockedOn}
              onCheckedChange={(enabled) =>
                void dispatch(
                  act({ type: 'setToggle', presetId: preset.id, toggleId: t.id, enabled }),
                )
              }
            />
          </div>
        );
      })}
    </fieldset>
  );
}

/** Switches for partial-site presets. `only` limits to the given preset ids (popup: current site). */
export function PresetToggles({ only, compact = false }: { only?: string[]; compact?: boolean }) {
  const { presets } = useExt();
  const shown = only ? presets.filter((p) => only.includes(p.id)) : presets;
  return (
    <div className="space-y-4">
      {shown.map((p) => (
        <PresetGroup key={p.id} preset={p} compact={compact} />
      ))}
    </div>
  );
}
