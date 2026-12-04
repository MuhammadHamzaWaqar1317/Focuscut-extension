import { Ban, Settings as SettingsIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Messages } from '@/components/Messages';
import { LockBadge } from '@/components/LockBadge';
import { siteLimit } from '@/lib/features';
import { useBlockSite } from '@/hooks/useBlockSite';
import { useCurrentDomain } from '@/hooks/useCurrentTab';
import { useExt } from '@/store/hooks';

function CurrentSite() {
  const domain = useCurrentDomain();
  const { blocklist, licence, busy } = useExt();
  const blockSite = useBlockSite();
  if (!domain) {
    return <p className="text-sm text-muted-foreground">This page can’t be blocked.</p>;
  }
  const blocked = blocklist.some((s) => s.domain === domain);
  const atLimit = blocklist.length >= siteLimit(licence);
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="truncate text-sm font-medium" title={domain}>
        {domain}
      </span>
      {blocked ? (
        <span className="text-sm text-muted-foreground">Blocked</span>
      ) : atLimit ? (
        <LockBadge label="Limit reached" />
      ) : (
        <Button size="sm" disabled={busy} onClick={() => void blockSite(domain)}>
          <Ban /> Block this site
        </Button>
      )}
    </div>
  );
}

export default function App() {
  return (
    <main className="w-[360px] space-y-3 p-3">
      <header className="flex items-center justify-between">
        <h1 className="text-base font-semibold tracking-tight">FocusCut</h1>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open settings"
          onClick={() => void chrome.runtime.openOptionsPage()}
        >
          <SettingsIcon />
        </Button>
      </header>
      <Messages />
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">This site</CardTitle>
        </CardHeader>
        <CardContent>
          <CurrentSite />
        </CardContent>
      </Card>
    </main>
  );
}
