import { useEffect } from 'react';
import { Section } from '@/components/Section';
import { AccountPanel } from '@/components/Account';
import { SettingsForm } from '@/components/SettingsForm';
import { useExt } from '@/store/hooks';
import { BlocklistEditor } from '@/components/BlocklistEditor';
import { Messages } from '@/components/Messages';
import { PresetToggles } from '@/components/PresetToggles';
import { PresetUpdates } from '@/components/PresetUpdates';
import { UnlockHistory } from '@/components/UnlockHistory';

export default function App() {
  const { loaded } = useExt();
  // Deep links such as options.html#pro (from openUpgrade) scroll once content has rendered.
  useEffect(() => {
    if (loaded && location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }, [loaded]);

  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">FocusCut</h1>
        <p className="text-sm text-muted-foreground">
          Block the distracting parts of the web. Everything stays in this browser.
        </p>
      </header>
      <Messages />
      <Section
        id="sites"
        title="Blocked sites"
        description="Visiting these sites shows a calm reminder instead."
      >
        <BlocklistEditor />
      </Section>
      <Section
        id="presets"
        title="Partial blocking"
        description="Keep the useful parts of a site and hide the rest. Changes apply instantly."
      >
        <PresetToggles />
        <PresetUpdates />
      </Section>
      <Section
        id="history"
        title="Unblock history"
        description="Reasons you gave when unblocking. Stored only on this device."
      >
        <UnlockHistory />
      </Section>
      <Section id="focus" title="Focus & unblocking">
        <SettingsForm />
      </Section>
      <Section id="pro" title="Account">
        <AccountPanel />
      </Section>
    </main>
  );
}
