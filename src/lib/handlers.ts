import { addSite, removeSite } from './blocklist';
import { syncRules } from './dnr';
import { licenceService, mockLicenceService } from './licence';
import { UserError, type Request, type Response } from './messages';
import { startSession } from './session';
import { setToggle } from './toggles';
import { beginUnlock, relockSite, unlockSite } from './unlock';
import { refreshPresets } from '@/presets/loader';
import { getLocal, updateSettings } from './storage';
import { reblock } from './reblock';
import { SettingsSchema } from './schemas';

/** True only for FocusCut's own pages (popup, options, blocked.html) — never content scripts. */
export function isTrustedSender(sender: chrome.runtime.MessageSender): boolean {
  if (sender.id !== chrome.runtime.id) return false;
  const origin = chrome.runtime.getURL('/');
  return (
    typeof sender.url === 'string' &&
    sender.url.startsWith(origin) &&
    !sender.tab?.url?.startsWith('http')
  );
}

export async function handle(req: Request): Promise<unknown> {
  switch (req.type) {
    case 'addSite': {
      const domain = await addSite(req.domain);
      // Also block tabs already open on the site (where we have access to find them).
      await reblock([domain]);
      return domain;
    }
    case 'removeSite':
      return removeSite(req.domain);
    case 'startSession': {
      // A session re-locks active unblocks; close those tabs' loophole too.
      const wasUnlocked = Object.keys(await getLocal('unlocks'));
      const session = await startSession(req.minutes);
      await reblock(wasUnlocked);
      return session;
    }
    case 'beginUnlock':
      return beginUnlock(req.domain);
    case 'unlock': {
      const until = await unlockSite(req);
      // Rules must be lifted before the page navigates back to the site.
      await syncRules();
      return until;
    }
    case 'relock':
      await relockSite(req.domain);
      return reblock([req.domain]);
    case 'setToggle':
      return setToggle(req.presetId, req.toggleId, req.enabled);
    case 'updateSettings': {
      // Preset toggles go through setToggle (session guard); only plain settings here.
      const patch = SettingsSchema.pick({
        frictionMode: true,
        defaultUnlockMinutes: true,
        customSessionMinutes: true,
      })
        .partial()
        .strict()
        .safeParse(req.patch);
      if (!patch.success) throw new UserError('Invalid setting.');
      return updateSettings(patch.data);
    }
    case 'refreshPresets':
      return refreshPresets();
    case 'licence':
      return licenceService[req.action]();
    case 'setMockPlan':
      if (!mockLicenceService || !import.meta.env.DEV) {
        throw new UserError('Plan switching is only available in development builds.');
      }
      return mockLicenceService.setMockPlan(req.plan);
    default:
      throw new UserError(`Unsupported request: ${(req as { type: string }).type}`);
  }
}

export async function respond(req: Request): Promise<Response> {
  try {
    return { ok: true, data: (await handle(req)) ?? null };
  } catch (err) {
    if (!(err instanceof UserError)) console.error('[FocusCut]', err);
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
