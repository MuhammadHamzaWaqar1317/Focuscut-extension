import { Ban, Settings as SettingsIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AccountButtons } from '@/components/Account';
import { FocusSession } from '@/components/FocusSession';
import { Messages } from '@/components/Messages';
import { LockBadge } from '@/components/LockBadge';
import { PresetToggles } from '@/components/PresetToggles';
import { hostMatches } from '@/lib/domain';
import { siteLimit } from '@/lib/features';
import { useBlockSite } from '@/hooks/useBlockSite';
import { useCurrentTab, type CurrentTab } from '@/hooks/useCurrentTab';
import { useExt } from '@/store/hooks';

function CurrentSite({ domain, tabId, url }: CurrentTab) {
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
        <Button
          size="sm"
          disabled={busy}
          onClick={() => void blockSite(domain, tabId !== null && url ? { tabId, url } : undefined)}
        >
          <Ban /> Block this site
        </Button>
      )}
    </div>
  );
}

export default function App() {
  const current = useCurrentTab();
  const { domain } = current;
  const { presets } = useExt();
  const sitePresets = domain
    ? presets.filter((p) => p.domains.some((d) => hostMatches(domain, d))).map((p) => p.id)
    : [];

  return (
    <main className="w-[360px] space-y-3 p-3">
      <header className="flex items-center gap-1">
        <h1 className="text-base font-semibold tracking-tight">FocusCut</h1>
        <div className="flex-1" />
        <AccountButtons />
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
          <CardTitle className="text-sm">Focus session</CardTitle>
        </CardHeader>
        <CardContent>
          <FocusSession />
        </CardContent>
      </Card>
      {sitePresets.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Hide on this site</CardTitle>
          </CardHeader>
          <CardContent>
            <PresetToggles only={sitePresets} compact />
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">This site</CardTitle>
        </CardHeader>
        <CardContent>
          <CurrentSite {...current} />
        </CardContent>
      </Card>
    </main>
  );
}
