import { z } from 'zod';

/**
 * Presets are DATA ONLY: match patterns, URL rules and CSS selectors.
 * Nothing in here is ever evaluated as code, which keeps remote updates
 * within Manifest V3's "no remote code" policy.
 */
export const UrlRuleSchema = z.object({
  id: z.string(),
  /** Toggle that enables this rule. */
  toggle: z.string(),
  /**
   * RE2-compatible regex that must match the WHOLE URL (end it with ".*$"): DNR replaces only the
   * matched part when substituting. Used by DNR and by the content script for SPA navigation.
   */
  regex: z.string(),
  action: z.discriminatedUnion('type', [
    z.object({
      type: z.literal('redirect'),
      /** DNR regexSubstitution, e.g. "https://www.youtube.com/watch?v=\\1" */
      substitution: z.string(),
    }),
    z.object({ type: z.literal('block') }),
  ]),
});
export type UrlRule = z.infer<typeof UrlRuleSchema>;

export const HideSelectorSchema = z.object({
  toggle: z.string(),
  /** Optional: only apply on pages whose pathname matches this regex (e.g. "^/$" for home). */
  pathPattern: z.string().optional(),
  selectors: z.array(z.string().min(1)).min(1),
});
export type HideSelector = z.infer<typeof HideSelectorSchema>;

export const ToggleSchema = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string().optional(),
  default: z.boolean().default(false),
});
export type Toggle = z.infer<typeof ToggleSchema>;

export const PresetSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string(),
    version: z.number().int().positive(),
    /** Chrome match patterns, e.g. "*://*.youtube.com/*" */
    matches: z.array(z.string()).min(1),
    /** Domains used to build DNR request conditions. */
    domains: z.array(z.string()).min(1),
    urlRules: z.array(UrlRuleSchema),
    hideSelectors: z.array(HideSelectorSchema),
    toggles: z.array(ToggleSchema).min(1),
  })
  .superRefine((p, ctx) => {
    const ids = new Set(p.toggles.map((t) => t.id));
    for (const r of [...p.urlRules, ...p.hideSelectors]) {
      if (!ids.has(r.toggle)) {
        ctx.addIssue({ code: 'custom', message: `Unknown toggle "${r.toggle}" in ${p.id}` });
      }
    }
  });
export type Preset = z.infer<typeof PresetSchema>;

export const PresetBundleSchema = z.object({
  presets: z.array(PresetSchema),
});
export type PresetBundle = z.infer<typeof PresetBundleSchema>;

export const PresetsCacheSchema = z.object({
  fetchedAt: z.number(),
  presets: z.array(PresetSchema),
});
export type PresetsCache = z.infer<typeof PresetsCacheSchema>;
