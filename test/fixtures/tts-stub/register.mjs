// Test seam for build-audio.mjs: registers the resolve hook so the tool's imports of tts-gemini.mjs and
// key-source.mjs land on offline stubs. Production code carries no test hook; used only via `node --import`.
import { register } from 'node:module';
register('./hooks.mjs', import.meta.url);
