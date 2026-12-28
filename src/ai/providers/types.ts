// Shared shape of every model provider the router can call.

export type CloudProvider = 'gemini' | 'groq';
export type ProviderName = 'ollama' | CloudProvider;

export interface CloudKeyInfo {
  variable: string;
  // where to create a free key
  url: string;
  // documented key prefixes, only to warn about a wrong paste
  prefixes: string[];
}

// Gemini: AI Studio issues "AQ." keys since 2026 (the older "AIza" ones still exist).
export const CLOUD_KEY_INFO: Record<CloudProvider, CloudKeyInfo> = {
  gemini: { variable: 'GEMINI_API_KEY', url: 'https://aistudio.google.com/apikey', prefixes: ['AQ.', 'AIza'] },
  groq: { variable: 'GROQ_API_KEY', url: 'https://console.groq.com/keys', prefixes: ['gsk_'] },
};

export interface ProviderCallOptions {
  model: string;
  maxTokens?: number;
  temperature?: number;
  // only Ollama has it; the others ignore it
  repeatPenalty?: number;
  // the provider's own default when missing
  timeoutMs?: number;
}

export interface ProviderResult {
  text: string;
  promptTokens?: number;
  outputTokens?: number;
}

export interface ModelProvider {
  name: ProviderName;
  // installed or reachable on this machine
  available(): Promise<boolean>;
  // null when it can be called; otherwise what is missing (key, login), in Portuguese
  ready(): Promise<string | null>;
  call(prompt: string, options: ProviderCallOptions): Promise<ProviderResult>;
}

// Cloud API reached with a key from the environment (never from the config file).
export interface KeyedProvider extends ModelProvider {
  name: CloudProvider;
  defaultModel: string;
  key(): string | null;
  // asks the API without generating anything: null when the key is accepted
  checkKey(timeoutMs: number, key?: string | null): Promise<string | null>;
}

export const CLOUD_TIMEOUT_MS = 60_000;

// Short, key-free description of a failed HTTP call (axios messages can carry the request config).
export function describeHttpError(error: unknown): string {
  const response = (error as { response?: { status?: number; data?: unknown } }).response;
  if (response?.status === 429) return 'limite de uso atingido (429)';
  if (response?.status === 401 || response?.status === 403) return `chave recusada (${response.status})`;
  if (response?.status === 404) return 'modelo não encontrado (404): troque ai.geminiModel / ai.groqModel no ~/.kvasir/config.json';
  if (response?.status) return `erro ${response.status}`;
  const code = (error as { code?: string }).code;
  if (code === 'ECONNABORTED') return 'tempo esgotado';
  if (code) return `sem conexão (${code})`;
  return error instanceof Error ? error.message : String(error);
}
