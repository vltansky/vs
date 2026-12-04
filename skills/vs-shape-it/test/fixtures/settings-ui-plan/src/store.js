const KEY = 'teamboard.prefs';

const DEFAULTS = {
  notifications: { email: true, push: true, digest: 'daily', mentionsOnly: false },
};

export function loadPrefs(storage = globalThis.localStorage) {
  const raw = storage?.getItem(KEY);
  return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : structuredClone(DEFAULTS);
}

export function savePrefs(prefs, storage = globalThis.localStorage) {
  storage?.setItem(KEY, JSON.stringify(prefs));
}
