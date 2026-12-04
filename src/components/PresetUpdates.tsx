import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PRESETS_URL } from '@/lib/env';
import { act, setNotice } from '@/store/extSlice';
import { useAppDispatch, useExt } from '@/store/hooks';

/** Shows preset versions and, when PRESETS_URL is configured, a manual "check for updates". */
export function PresetUpdates() {
  const { presets, busy } = useExt();
  const dispatch = useAppDispatch();
  const versions = presets.map((p) => `${p.name} v${p.version}`).join(' · ');

  return (
    <div className="mt-4 flex items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
      <span>Selectors: {versions}</span>
      {PRESETS_URL && (
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={async () => {
            const res = await dispatch(act({ type: 'refreshPresets' }));
            if (act.fulfilled.match(res)) {
              const data = res.payload as { updated?: string[]; skipped?: string };
              dispatch(
                setNotice(
                  data.skipped
                    ? `Couldn’t update selectors (${data.skipped}). Using the built-in copy.`
                    : data.updated?.length
                      ? `Updated: ${data.updated.join(', ')}`
                      : 'Selectors are up to date.',
                ),
              );
            }
          }}
        >
          <RefreshCw /> Check for updates
        </Button>
      )}
    </div>
  );
}
