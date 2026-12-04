/* In-memory subset of the chrome.* APIs FocusCut uses. Reset before every test. */
type Listener<A extends unknown[]> = (...args: A) => void;

function event<A extends unknown[]>() {
  const listeners = new Set<Listener<A>>();
  return {
    addListener: (l: Listener<A>) => listeners.add(l),
    removeListener: (l: Listener<A>) => listeners.delete(l),
    hasListener: (l: Listener<A>) => listeners.has(l),
    emit: (...args: A) => listeners.forEach((l) => l(...args)),
  };
}

function storageArea(areaName: string, onChanged: ReturnType<typeof event>) {
  let data: Record<string, unknown> = {};
  const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v));
  return {
    async get(keys?: string | string[] | null) {
      if (keys == null) return clone(data);
      const list = Array.isArray(keys) ? keys : [keys];
      const out: Record<string, unknown> = {};
      for (const k of list) if (k in data) out[k] = clone(data[k]);
      return out;
    },
    async set(items: Record<string, unknown>) {
      const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
      for (const [k, v] of Object.entries(items)) {
        changes[k] = { oldValue: data[k], newValue: clone(v) };
        data[k] = clone(v);
      }
      onChanged.emit(changes, areaName);
    },
    async remove(keys: string | string[]) {
      for (const k of Array.isArray(keys) ? keys : [keys]) delete data[k];
    },
    async clear() {
      data = {};
    },
    _dump: () => data,
  };
}

export function createChromeMock() {
  const storageChanged = event<[Record<string, unknown>, string]>();
  let dynamicRules: chrome.declarativeNetRequest.Rule[] = [];
  const alarms = new Map<string, chrome.alarms.Alarm>();
  const onAlarm = event<[chrome.alarms.Alarm]>();
  const granted = new Set<string>();
  const tabsCreated: string[] = [];
  const openTabs: { id: number; url: string }[] = [];

  const mock = {
    runtime: {
      id: 'test-extension-id',
      getURL: (p: string) => `chrome-extension://test-extension-id/${p.replace(/^\//, '')}`,
      onInstalled: event(),
      onStartup: event(),
      onMessage: event(),
      sendMessage: async () => undefined,
    },
    storage: {
      local: storageArea('local', storageChanged as never),
      sync: storageArea('sync', storageChanged as never),
      onChanged: storageChanged,
    },
    declarativeNetRequest: {
      async getDynamicRules() {
        return structuredClone(dynamicRules);
      },
      async updateDynamicRules(opts: chrome.declarativeNetRequest.UpdateRuleOptions) {
        const remove = new Set(opts.removeRuleIds ?? []);
        dynamicRules = dynamicRules.filter((r) => !remove.has(r.id));
        for (const r of opts.addRules ?? []) {
          if (dynamicRules.some((x) => x.id === r.id)) throw new Error(`Duplicate rule id ${r.id}`);
          dynamicRules.push(structuredClone(r));
        }
      },
    },
    alarms: {
      async create(name: string, info: { when?: number; delayInMinutes?: number }) {
        const when = info.when ?? Date.now() + (info.delayInMinutes ?? 0) * 60_000;
        alarms.set(name, { name, scheduledTime: when } as chrome.alarms.Alarm);
      },
      async clear(name: string) {
        return alarms.delete(name);
      },
      async get(name: string) {
        return alarms.get(name);
      },
      async getAll() {
        return [...alarms.values()];
      },
      onAlarm,
    },
    permissions: {
      onAdded: event(),
      onRemoved: event(),
      async contains(p: { origins?: string[] }) {
        return (p.origins ?? []).every((o) => granted.has(o));
      },
      async request(p: { origins?: string[] }) {
        (p.origins ?? []).forEach((o) => granted.add(o));
        return true;
      },
    },
    tabs: {
      async create(p: { url: string }) {
        tabsCreated.push(p.url);
        return { id: tabsCreated.length };
      },
      /** Like Chrome: URL filters only see tabs on hosts we hold permission for. */
      async query(q: { url?: string[] }) {
        return openTabs.filter((t) => {
          if (!q.url) return true;
          const host = new URL(t.url).hostname;
          return q.url.some((pattern) => {
            if (!granted.has(pattern)) return false;
            const h = pattern.replace(/^\*:\/\//, '').replace(/\/\*$/, '');
            return h.startsWith('*.') ? host.endsWith(h.slice(1)) : host === h;
          });
        });
      },
      async update(id: number, p: { url: string }) {
        const tab = openTabs.find((t) => t.id === id);
        if (!tab) throw new Error('No tab');
        tab.url = p.url;
        return tab;
      },
    },
    /** Test helpers (not part of chrome). */
    _test: {
      fireAlarm(name: string) {
        const a = alarms.get(name);
        if (!a) throw new Error(`No alarm ${name}`);
        alarms.delete(name);
        onAlarm.emit(a);
      },
      alarms,
      granted,
      tabsCreated,
      openTabs,
    },
  };
  return mock;
}

export type ChromeMock = ReturnType<typeof createChromeMock>;

export function chromeMock(): ChromeMock {
  return (globalThis as unknown as { chrome: ChromeMock }).chrome;
}
