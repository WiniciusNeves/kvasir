import { listInstalled, resolveInstalledModel } from '@ai/ollama';
import type { InstalledModel } from '@ai/ollama';
import { MODEL_MAP, CLOUD_MAP, cloudKeyFor, cloudModelFor, setCloudConsent } from '@ai/router';
import type { AiTask } from '@ai/router';
import { CLOUD_PROVIDER_NAMES } from '@ai/providers';
import type { CloudProvider } from '@ai/providers';
import { readMetrics, summarizeMetrics } from '@ai/metrics';
import type { AiProvider } from '@ai/metrics';
import { rankCandidates, PERFORMANCE_WINDOW_DAYS } from '@ai/performance';
import { agentForTask } from '@ai/agents';
import { readUserConfig } from '@utils/userConfig';
import { confirm } from '@utils/prompt';
import { runKeysSet } from '@modules/keys';

export interface ModelsOptions {
  cloud?: string;
}

interface ModelStatusRow {
  model: string;
  status: string;
}

interface RankableRow {
  provider: AiProvider;
  model: string;
  label: string;
}

interface TaskModelRow {
  tarefa: AiTask;
  agente: string;
  'responde primeiro': string;
  'por quê': string;
  'ordem (fallback)': string;
}

async function applyCloudOption(value: string): Promise<void> {
  const normalized = value.trim().toLowerCase();
  if (!['on', 'off'].includes(normalized)) throw new Error('Use "--cloud on" ou "--cloud off".');
  await setCloudConsent(normalized === 'on');
  console.log(normalized === 'on' ? '☁️  Nuvem permitida.' : '🔒 Nuvem desligada: tudo roda no Ollama local.');

  if (normalized === 'on' && !CLOUD_PROVIDER_NAMES.some((provider) => cloudKeyFor(provider))) {
    console.log('Mas ainda não há chave do Gemini nem do Groq.');
    if (await confirm('Salvar uma chave agora (kvasir keys set)?')) await runKeysSet();
  }
}

// Which cloud providers would really be used right now (key present + consent).
async function activeCloudProviders(): Promise<{ consent: boolean | undefined; active: Set<CloudProvider> }> {
  const consent = (await readUserConfig()).ai?.cloud;
  const active = new Set<CloudProvider>(consent ? CLOUD_PROVIDER_NAMES.filter((provider) => cloudKeyFor(provider)) : []);
  return { consent, active };
}

async function printCloud(consent: boolean | undefined): Promise<void> {
  const label = consent === true ? '✅ permitida' : consent === false ? '🔒 desligada' : '❔ ainda não perguntado (pergunto no primeiro uso, se houver chave)';
  console.log(`\n☁️  IA na nuvem: ${label}`);
  for (const provider of CLOUD_PROVIDER_NAMES) {
    const key = cloudKeyFor(provider) ? 'chave definida' : `sem chave (kvasir keys set ${provider})`;
    console.log(`  - ${provider}: ${await cloudModelFor(provider)} · ${key}`);
  }
  console.log('  Ligar/desligar: kvasir models --cloud on | off');
}

export async function runModels(options: ModelsOptions = {}): Promise<void> {
  if (options.cloud) await applyCloudOption(options.cloud);

  let installed: InstalledModel[] = [];
  try {
    installed = await listInstalled();
  } catch {
    console.log('⚠️  Não foi possível conectar ao Ollama em http://localhost:11434. Verifique se ele está rodando.\n');
  }

  console.log('📦 Modelos instalados no Ollama:');
  if (installed.length === 0) {
    console.log('  (nenhum modelo encontrado)');
  } else {
    installed.forEach((model) => console.log(`  - ${model.name}`));
  }

  const allModels = Array.from(new Set(Object.values(MODEL_MAP).flat()));
  const statusRows: ModelStatusRow[] = allModels.map((model) => ({
    model,
    status: resolveInstalledModel(installed, model) ? '✅ disponível' : '❌ indisponível',
  }));
  console.log('\n🔎 Status por modelo local:');
  console.table(statusRows);

  const { consent, active } = await activeCloudProviders();
  await printCloud(consent);

  // Same order the router uses: the measured performance reorders each group, local always before the cloud.
  const records = await readMetrics(PERFORMANCE_WINDOW_DAYS);
  const agentSettings = (await readUserConfig()).agents ?? {};
  const taskRows: TaskModelRow[] = [];
  for (const task of Object.keys(MODEL_MAP) as AiTask[]) {
    const local: RankableRow[] = [];
    const cloud: RankableRow[] = [];
    const settings = agentSettings[agentForTask(task).name] ?? {};
    const cloudProviders = settings.cloud === false ? [] : CLOUD_MAP[task].filter((item) => active.has(item));
    for (const provider of cloudProviders) {
      const model = await cloudModelFor(provider);
      cloud.push({ provider, model, label: `${provider}/${model}` });
    }
    for (const model of settings.models ?? MODEL_MAP[task]) {
      const tag = resolveInstalledModel(installed, model);
      if (tag) local.push({ provider: 'ollama', model: tag, label: tag });
    }
    const ranked = [...rankCandidates(task, local, records), ...rankCandidates(task, cloud, records)];
    taskRows.push({
      tarefa: task,
      agente: agentForTask(task).label,
      'responde primeiro': ranked[0]?.candidate.label ?? '(nenhum disponível)',
      'por quê': ranked[0]?.reason ?? '—',
      'ordem (fallback)': ranked.map((item) => item.candidate.label).join(' → ') || '—',
    });
  }

  console.log('\n🎯 Quem responde cada tarefa:');
  console.table(taskRows);

  await printPerformance();
}


function formatApproval(approved: number, rejected: number): string {
  const total = approved + rejected;
  return total === 0 ? '—' : `${Math.round((approved / total) * 100)}% (${approved}/${total})`;
}

// Real usage from ~/.kvasir/metrics: the data the router will use to pick models.
async function printPerformance(): Promise<void> {
  const summary = summarizeMetrics(await readMetrics(PERFORMANCE_WINDOW_DAYS));

  console.log(`\n📈 Desempenho nos últimos ${PERFORMANCE_WINDOW_DAYS} dias:`);
  if (summary.models.length === 0) {
    console.log('  (nenhuma chamada registrada ainda)');
  } else {
    console.table(
      summary.models.map((row) => ({
        tarefa: row.task,
        modelo: row.provider === 'ollama' ? row.model : `${row.provider}/${row.model}`,
        chamadas: row.calls,
        falhas: row.failures,
        'tempo médio (s)': row.avgSeconds.toFixed(1),
        'tokens de saída': row.avgOutputTokens === null ? '—' : Math.round(row.avgOutputTokens),
        aprovação: formatApproval(row.approved, row.rejected),
      }))
    );
  }

  console.log(
    `Claude via clipboard: ${summary.claude.roundTrips} ida(s) e volta(s), ~${Math.round(summary.claude.promptChars / 4).toLocaleString('pt-BR')} tokens enviados (estimativa: caracteres ÷ 4)`
  );
}
