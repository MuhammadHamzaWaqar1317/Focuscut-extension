import { defineBackground } from 'wxt/utils/define-background';

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(() => {
    console.info('FocusCut installed');
  });
});
