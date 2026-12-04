import { X } from 'lucide-react';
import { clearMessages } from '@/store/extSlice';
import { useAppDispatch, useExt } from '@/store/hooks';

export function Messages() {
  const { error, notice } = useExt();
  const dispatch = useAppDispatch();
  if (!error && !notice) return null;
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={
        'flex items-start gap-2 rounded-md border p-2 text-sm ' +
        (error ? 'border-destructive/40 text-destructive' : 'text-muted-foreground')
      }
    >
      <span className="flex-1">{error ?? notice}</span>
      <button aria-label="Dismiss" onClick={() => dispatch(clearMessages())}>
        <X className="size-4" />
      </button>
    </div>
  );
}
