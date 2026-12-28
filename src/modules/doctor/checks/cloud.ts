import { CLOUD_KEY_INFO, CLOUD_PROVIDERS, CLOUD_PROVIDER_NAMES } from '@ai/providers';
import type { CloudProvider } from '@ai/providers';
import { readUserConfig } from '@utils/userConfig';
import type { CheckResult } from '@ktypes/doctor';

const KEY_CHECK_TIMEOUT_MS = 10_000;
const NAMES: Record<CloudProvider, string> = { gemini: 'Gemini', groq: 'Groq' };

// Optional: everything works with Ollama alone, so a missing key is only informational.
export async function checkCloud(): Promise<CheckResult[]> {
  if (!CLOUD_PROVIDER_NAMES.some((id) => CLOUD_PROVIDERS[id].key())) {
    return [{ name: 'Gemini / Groq', status: 'ok', detail: 'não configurados (opcional: tudo roda no Ollama local; para ligar: kvasir keys set)' }];
  }

  const results: CheckResult[] = [];
  const providers = CLOUD_PROVIDER_NAMES.map((id) => ({ id, name: NAMES[id], url: new URL(CLOUD_KEY_INFO[id].url).host }));

  for (const provider of providers) {
    if (!CLOUD_PROVIDERS[provider.id].key()) {
      results.push({ name: provider.name, status: 'ok', detail: `sem chave (opcional, grátis em ${provider.url}: kvasir keys set ${provider.id})` });
      continue;
    }
    const problem = await CLOUD_PROVIDERS[provider.id].checkKey(KEY_CHECK_TIMEOUT_MS);
    results.push(
      problem
        ? { name: provider.name, status: 'warn', detail: `chave definida, mas a API respondeu: ${problem}`, fix: `Confira a chave em ${provider.url} e salve de novo: kvasir keys set ${provider.id}` }
        : { name: provider.name, status: 'ok', detail: 'chave válida' }
    );
  }

  const consent = (await readUserConfig()).ai?.cloud;
  results.push(
    consent === true
      ? { name: 'Envio para a nuvem', status: 'ok', detail: 'permitido (desligar: kvasir models --cloud off)' }
      : consent === false
        ? { name: 'Envio para a nuvem', status: 'warn', detail: 'desligado: as chaves não estão sendo usadas', fix: 'kvasir models --cloud on' }
        : { name: 'Envio para a nuvem', status: 'warn', detail: 'ainda não autorizado (pergunto no primeiro uso)', fix: 'kvasir models --cloud on' }
  );

  return results;
}
