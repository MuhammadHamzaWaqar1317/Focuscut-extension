import { isToggleOn } from './rules';
import { getSettings, SETTINGS_KEY } from './storage';
import type { PresetToggles } from './schemas';
import type { Preset } from '@/presets/schema';
import { getPreset } from '@/presets';

export const STYLE_ID = 'focuscut-hider';

/** CSS hiding every selector of every enabled toggle that applies to `pathname`. */
export function compileCss(preset: Preset, toggles: PresetToggles, pathname: string): string {
  const selectors = preset.hideSelectors
    .filter((h) => isToggleOn(preset, toggles, h.toggle))
    .filter((h) => !h.pathPattern || safeRegex(h.pathPattern)?.test(pathname))
    .flatMap((h) => h.selectors);
  if (selectors.length === 0) return '';
  // One rule per selector: an unsupported selector then only drops itself, not the whole list.
  return [...new Set(selectors)].map((s) => `${s}{display:none!important}`).join('\n');
}

export type UrlAction = { type: 'redirect'; url: string } | { type: 'block' };

/**
 * Mirror of the DNR URL rules for single-page navigations, which never hit the network as a
 * main_frame request. "block" beats "redirect" just like DNR's precedence at equal priority.
 */
export function matchUrlRule(
  preset: Preset,
  toggles: PresetToggles,
  href: string,
): UrlAction | null {
  let redirect: UrlAction | null = null;
  for (const rule of preset.urlRules) {
    if (!isToggleOn(preset, toggles, rule.toggle)) continue;
    const re = safeRegex(rule.regex);
    if (!re?.test(href)) continue;
    if (rule.action.type === 'block') return { type: 'block' };
    // DNR uses \1 for groups; JS replace uses $1.
    const url = href.replace(re, rule.action.substitution.replace(/\\(\d)/g, '$$$1'));
    if (url !== href) redirect ??= { type: 'redirect', url };
  }
  return redirect;
}

export function blockedPageUrl(presetId: string, href: string): string {
  return `${chrome.runtime.getURL('/blocked.html')}?preset=${encodeURIComponent(presetId)}#${href}`;
}

function safeRegex(source: string): RegExp | null {
  try {
    return new RegExp(source);
  } catch {
    return null;
  }
}

/**
 * Content-script runtime. Runs at document_start, injects one <style> element, and keeps it
 * correct across SPA navigations (yt-navigate-finish, Navigation API, popstate, DOM churn)
 * and live toggle changes from the popup/options page.
 */
export function startHider(presetId: string): void {
  const style = document.createElement('style');
  style.id = STYLE_ID;
  let preset: Preset | undefined;
  let toggles: PresetToggles = {};
  let css: string | null = null;
  let lastHref = '';

  const attach = () => {
    if (!style.isConnected) (document.head ?? document.documentElement).append(style);
  };

  const apply = () => {
    lastHref = location.href;
    if (!preset) return;
    const action = matchUrlRule(preset, toggles, location.href);
    if (action) {
      location.replace(
        action.type === 'redirect' ? action.url : blockedPageUrl(preset.id, location.href),
      );
      return;
    }
    const next = compileCss(preset, toggles, location.pathname);
    if (next !== css) {
      css = next;
      style.textContent = next;
    }
    attach();
  };

  const load = async () => {
    const [p, settings] = await Promise.all([getPreset(presetId), getSettings()]);
    preset = p;
    toggles = settings.presetToggles;
    apply();
  };

  const onNavigate = () => {
    if (location.href !== lastHref) apply();
  };

  void load();
  chrome.storage.onChanged.addListener((changes) => {
    if (SETTINGS_KEY in changes || 'presetsCache' in changes) void load();
  });
  window.addEventListener('popstate', onNavigate);
  document.addEventListener('yt-navigate-finish', onNavigate);
  (window as unknown as { navigation?: EventTarget }).navigation?.addEventListener(
    'navigatesuccess',
    onNavigate,
  );
  // Catches pushState navigations that fire no event, and pages that rebuild <head>.
  new MutationObserver(() => {
    onNavigate();
    if (css) attach();
  }).observe(document.documentElement, { childList: true, subtree: true });
}
