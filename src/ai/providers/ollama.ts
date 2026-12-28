import { askOllamaDetailed, listInstalled } from '@ai/ollama';
import type { ModelProvider } from './types';

// 30s was not enough for a cold model load or deepseek-r1 thinking: the chosen model timed out
// and a weaker fallback answered silently instead.
const TIMEOUT_MS = 120_000;

export const ollamaProvider: ModelProvider = {
  name: 'ollama',
  async available() {
    try {
      await listInstalled();
      return true;
    } catch {
      return false;
    }
  },
  // local: no key, no login
  async ready() {
    return null;
  },
  call(prompt, options) {
    return askOllamaDetailed(prompt, { ...options, timeoutMs: options.timeoutMs ?? TIMEOUT_MS });
  },
};
