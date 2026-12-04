import { Button } from '@/components/ui/button';

/** Placeholder; the full friction flow arrives with the unlock feature. */
export function Friction({
  onCancel,
}: {
  domain: string;
  url: string | null;
  onCancel: () => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Unlocking is coming soon.</p>
      <Button variant="secondary" onClick={onCancel}>
        Never mind
      </Button>
    </div>
  );
}
