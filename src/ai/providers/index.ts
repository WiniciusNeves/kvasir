import { ollamaProvider } from './ollama';
import { geminiProvider } from './gemini';
import { groqProvider } from './groq';
import type { CloudProvider, KeyedProvider, ModelProvider, ProviderName } from './types';

export * from './types';

// Every provider the router can call. A new one is a file here, a name in `ProviderName` and a line
// below: the router and the modules only see the interface.
export const CLOUD_PROVIDERS: Record<CloudProvider, KeyedProvider> = {
  gemini: geminiProvider,
  groq: groqProvider,
};

export const CLOUD_PROVIDER_NAMES = Object.keys(CLOUD_PROVIDERS) as CloudProvider[];

export const PROVIDERS: Record<ProviderName, ModelProvider> = {
  ollama: ollamaProvider,
  ...CLOUD_PROVIDERS,
};
