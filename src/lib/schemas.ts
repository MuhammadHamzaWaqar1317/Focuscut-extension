import { z } from 'zod';

/** Pro feature flags. Anything not listed here is free for everyone. */
export const FEATURES = ['unlimited_sites', 'unlock_insights'] as const;
export const FeatureSchema = z.enum(FEATURES);
export type Feature = z.infer<typeof FeatureSchema>;

export const LicenceSchema = z.object({
  /** Account subject. Empty string when signed out. */
  sub: z.string(),
  product: z.literal('focuscut'),
  plan: z.enum(['free', 'pro']),
  features: z.array(z.string()),
  /** Expiry as unix seconds. 0 means "never expires" (used by the free plan). */
  exp: z.number().int().nonnegative(),
  install_id: z.string(),
});
export type Licence = z.infer<typeof LicenceSchema>;

export const BlockedSiteSchema = z.object({
  domain: z.string(),
  addedAt: z.number(),
  /** true = redirect to blocked.html (needs host permission); false = hard block. */
  redirect: z.boolean(),
});
export type BlockedSite = z.infer<typeof BlockedSiteSchema>;

export const SessionSchema = z.object({
  startedAt: z.number(),
  endsAt: z.number(),
  minutes: z.number().positive(),
});
export type Session = z.infer<typeof SessionSchema>;

export const UNLOCK_MINUTES = [5, 10, 15] as const;
export const UnlockMinutesSchema = z.union([z.literal(5), z.literal(10), z.literal(15)]);
export type UnlockMinutes = z.infer<typeof UnlockMinutesSchema>;

/** domain -> epoch ms when the temporary unlock ends */
export const UnlocksSchema = z.record(z.string(), z.number());
export type Unlocks = z.infer<typeof UnlocksSchema>;

export const UnlockReasonSchema = z.object({
  domain: z.string(),
  reason: z.string(),
  at: z.number(),
  minutes: z.number(),
  method: z.enum(['timer', 'sentence']),
});
export type UnlockReason = z.infer<typeof UnlockReasonSchema>;

/** presetId -> toggleId -> enabled */
export const PresetTogglesSchema = z.record(z.string(), z.record(z.string(), z.boolean()));
export type PresetToggles = z.infer<typeof PresetTogglesSchema>;

/** Small, user-facing settings. Lives in chrome.storage.sync. */
export const SettingsSchema = z.object({
  frictionMode: z.enum(['either', 'timer', 'sentence']),
  defaultUnlockMinutes: UnlockMinutesSchema,
  customSessionMinutes: z.number().int().min(1).max(240),
  presetToggles: PresetTogglesSchema,
});
export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  frictionMode: 'either',
  defaultUnlockMinutes: 10,
  customSessionMinutes: 90,
  presetToggles: {},
};
