/**
 * Build-time configuration (from .env / CI env). Only WXT_-prefixed vars are exposed.
 * API_BASE_URL is reserved for the real licence service; the mock ignores it.
 */
export const API_BASE_URL: string = import.meta.env.WXT_API_BASE_URL ?? '';
export const PRESETS_URL: string = import.meta.env.WXT_PRESETS_URL ?? '';
