import type { BlockedSite, PresetToggles, Unlocks } from './schemas';
import type { Preset } from '@/presets/schema';

type Rule = chrome.declarativeNetRequest.Rule;

// Ambient enums have no runtime object in tests; the string values are what Chrome expects.
const MAIN_FRAME = 'main_frame' as chrome.declarativeNetRequest.ResourceType;
const REDIRECT = 'redirect' as chrome.declarativeNetRequest.RuleActionType;
const BLOCK = 'block' as chrome.declarativeNetRequest.RuleActionType;

export const SITE_RULE_PRIORITY = 2;
export const PRESET_RULE_PRIORITY = 1;

export interface RuleInput {
  blocklist: BlockedSite[];
  unlocks: Unlocks;
  presets: Preset[];
  toggles: PresetToggles;
  /** Domains we hold host permission for: redirect to blocked.html. Others get a hard block. */
  redirectable: ReadonlySet<string>;
  /** chrome.runtime.getURL('/blocked.html') */
  blockedPageUrl: string;
  now: number;
}

export function isUnlocked(unlocks: Unlocks, domain: string, now: number): boolean {
  const until = unlocks[domain];
  return until !== undefined && until > now;
}

export function isToggleOn(preset: Preset, toggles: PresetToggles, toggleId: string): boolean {
  const stored = toggles[preset.id]?.[toggleId];
  if (stored !== undefined) return stored;
  return preset.toggles.find((t) => t.id === toggleId)?.default ?? false;
}

/**
 * Pure function: the complete set of dynamic rules FocusCut wants installed.
 * IDs are sequential; the whole set is swapped atomically by syncRules().
 */
export function buildRules(input: RuleInput): Rule[] {
  const rules: Rule[] = [];
  let id = 1;

  for (const site of input.blocklist) {
    if (isUnlocked(input.unlocks, site.domain, input.now)) continue;
    const condition: chrome.declarativeNetRequest.RuleCondition = {
      requestDomains: [site.domain],
      resourceTypes: [MAIN_FRAME],
    };
    rules.push(
      input.redirectable.has(site.domain)
        ? {
            id: id++,
            priority: SITE_RULE_PRIORITY,
            condition: { ...condition, regexFilter: '^.+$' },
            action: {
              type: REDIRECT,
              // Original URL goes in the fragment so "&" and "#" survive untouched.
              redirect: { regexSubstitution: `${input.blockedPageUrl}#\\0` },
            },
          }
        : {
            id: id++,
            priority: SITE_RULE_PRIORITY,
            condition,
            action: { type: BLOCK },
          },
    );
  }

  for (const preset of input.presets) {
    for (const r of preset.urlRules) {
      if (!isToggleOn(preset, input.toggles, r.toggle)) continue;
      const condition: chrome.declarativeNetRequest.RuleCondition = {
        regexFilter: r.regex,
        requestDomains: preset.domains,
        resourceTypes: [MAIN_FRAME],
      };
      rules.push(
        r.action.type === 'redirect'
          ? {
              id: id++,
              priority: PRESET_RULE_PRIORITY,
              condition,
              action: {
                type: REDIRECT,
                redirect: { regexSubstitution: r.action.substitution },
              },
            }
          : {
              // "block" for a preset shows FocusCut's page (explaining which toggle did it)
              // rather than Chrome's error page. Preset regexes match the whole URL, so \0 is it.
              id: id++,
              priority: PRESET_RULE_PRIORITY,
              condition,
              action: {
                type: REDIRECT,
                redirect: {
                  regexSubstitution: `${input.blockedPageUrl}?preset=${encodeURIComponent(preset.id)}#\\0`,
                },
              },
            },
      );
    }
  }

  return rules;
}
