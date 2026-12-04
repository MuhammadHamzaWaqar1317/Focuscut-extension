import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { getLocal, getSettings } from '@/lib/storage';
import {
  DEFAULT_SETTINGS,
  type BlockedSite,
  type Licence,
  type Session,
  type Settings,
  type UnlockReason,
  type Unlocks,
} from '@/lib/schemas';
import { send, type Request } from '@/lib/messages';
import { getActivePresets } from '@/presets';
import type { Preset } from '@/presets/schema';

/** Read-only mirror of extension storage, plus transient UI state. */
export interface ExtState {
  loaded: boolean;
  blocklist: BlockedSite[];
  session: Session | null;
  unlocks: Unlocks;
  reasons: UnlockReason[];
  licence: Licence | null;
  settings: Settings;
  presets: Preset[];
  busy: boolean;
  error: string | null;
  notice: string | null;
}

const initialState: ExtState = {
  loaded: false,
  blocklist: [],
  session: null,
  unlocks: {},
  reasons: [],
  licence: null,
  settings: DEFAULT_SETTINGS,
  presets: [],
  busy: false,
  error: null,
  notice: null,
};

export const hydrate = createAsyncThunk('ext/hydrate', async () => {
  const [blocklist, session, unlocks, reasons, licence, settings, presets] = await Promise.all([
    getLocal('blocklist'),
    getLocal('session'),
    getLocal('unlocks'),
    getLocal('reasons'),
    getLocal('licence'),
    getSettings(),
    getActivePresets(),
  ]);
  return { blocklist, session, unlocks, reasons, licence, settings, presets };
});

/** Send a request to the service worker; storage sync updates state afterwards. */
export const act = createAsyncThunk('ext/act', async (req: Request) => send(req));

const extSlice = createSlice({
  name: 'ext',
  initialState,
  reducers: {
    clearMessages(state) {
      state.error = null;
      state.notice = null;
    },
    setNotice(state, action: PayloadAction<string | null>) {
      state.notice = action.payload;
    },
  },
  extraReducers: (b) => {
    b.addCase(hydrate.fulfilled, (state, { payload }) => ({ ...state, ...payload, loaded: true }));
    b.addCase(act.pending, (state) => {
      state.busy = true;
      state.error = null;
    });
    b.addCase(act.fulfilled, (state) => {
      state.busy = false;
    });
    b.addCase(act.rejected, (state, { error }) => {
      state.busy = false;
      state.error = error.message ?? 'Something went wrong';
    });
  },
});

export const { clearMessages, setNotice } = extSlice.actions;
export default extSlice.reducer;
