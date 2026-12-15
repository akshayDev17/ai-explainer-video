const STUBS = {
  'tts-gemini.mjs': new URL('./tts-gemini-stub.mjs', import.meta.url).href,
  'key-source.mjs': new URL('./key-source-stub.mjs', import.meta.url).href,
};

export async function resolve(specifier, context, nextResolve) {
  const file = specifier.split('/').pop();
  if (STUBS[file] && context.parentURL?.endsWith('/tools/build-audio.mjs')) return { url: STUBS[file], shortCircuit: true };
  return nextResolve(specifier, context);
}
