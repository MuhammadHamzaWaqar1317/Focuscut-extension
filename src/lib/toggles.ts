import { UserError } from './messages';
import { isToggleOn } from './rules';
import { activeSession } from './session';
import { getSettings, updateSettings } from './storage';
import { getPreset } from '@/presets';

export async function setToggle(presetId: string, toggleId: string, enabled: boolean) {
  const preset = await getPreset(presetId);
  if (!preset?.toggles.some((t) => t.id === toggleId)) {
    throw new UserError(`Unknown option ${presetId}/${toggleId}`);
  }
  const settings = await getSettings();
  if (!enabled && isToggleOn(preset, settings.presetToggles, toggleId) && (await activeSession())) {
    throw new UserError('Blocks can’t be turned off during a focus session.');
  }
  await updateSettings({
    presetToggles: {
      ...settings.presetToggles,
      [presetId]: { ...settings.presetToggles[presetId], [toggleId]: enabled },
    },
  });
}
