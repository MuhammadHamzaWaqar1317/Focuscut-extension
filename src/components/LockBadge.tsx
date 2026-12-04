import { Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

/** Shown next to anything canUse() says is not available on the current plan. */
export function LockBadge({ label = 'Pro' }: { label?: string }) {
  return (
    <Badge className="text-muted-foreground" title="Available with FocusCut Pro">
      <Lock className="size-3" aria-hidden /> {label}
    </Badge>
  );
}
