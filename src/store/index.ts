import { configureStore } from '@reduxjs/toolkit';
import ext, { hydrate } from './extSlice';

export function createAppStore() {
  const store = configureStore({ reducer: { ext } });
  void store.dispatch(hydrate());
  // Any page (popup, options, blocked) stays in sync with changes made elsewhere.
  chrome.storage.onChanged.addListener(() => void store.dispatch(hydrate()));
  return store;
}

export type AppStore = ReturnType<typeof createAppStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
