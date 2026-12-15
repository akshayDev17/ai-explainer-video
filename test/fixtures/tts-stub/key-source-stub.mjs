// Offline stand-in for key-source.mjs: never touches the OS secret store, never holds a real key.
export const loadKey = () => ({ key: 'stub-key-not-a-secret', source: 'test stub', store: 'ok' });
export const describe = (src, key) => `${src}, ${key.length} chars`;
export const storeHint = () => '';
