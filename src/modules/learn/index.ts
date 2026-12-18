import { readMetrics, summarizeMetrics } from '@ai/metrics';
import { globalProfilePath, preferencesSection, projectProfilePath, readProjectPreferences, withPreferences, PREFERENCES_HEADING } from '@ai/profile';
import { writeFile, readFile } from '@utils/fs';
import { checkbox } from '@utils/prompt';
import { formatDiff, lineDiff } from '@utils/diff';
import { currentProject } from '@utils/project';
import { noteAgentPerformance } from '@modules/knowledge/auto';
import { lastLearnedAt, markLearned, readFeedbackEntries } from './state';
import { commitFactItems, dedupe, reasonItems, sharedByProjects } from './items';

const AGENT_STATS_DAYS = 30;
// a preference is the developer's (not one project's) only when more than one project shows it
const MIN_PROJECTS_FOR_GLOBAL = 2;

function defaultGlobalProfile(): string {
  return `# profile.md\n\n${PREFERENCES_HEADING}\n\n## Stack pessoal\n`;
}

function defaultProjectProfile(project: string): string {
  return `# ${project}\n\n${PREFERENCES_HEADING}\n`;
}

function listItems(section: string): string[] {
  return section.split('\n').map((line) => line.replace(/^\s*[-*]\s+/, '').trim()).filter(Boolean);
}

// The developer picks what stays: everything comes checked, so Enter keeps it all, and unchecking a
// repeat or an old preference that a newer one replaces is the edit. True when saved.
async function pickPreferences(label: string, filePath: string, profile: string, currentItems: string[], candidates: string[]): Promise<boolean> {
  const fresh = candidates.filter((item) => !currentItems.includes(item));
  if (fresh.length === 0) {
    console.log(`Nada novo para ${label}.`);
    return false;
  }

  console.log(`\n${fresh.length} preferência(s) nova(s) para ${label}. Desmarque as repetidas ou as que não valem mais.`);
  const kept = await checkbox(
    `O que fica no ${label}?`,
    candidates.map((item) => ({ name: currentItems.includes(item) ? item : `${item}  (nova)`, value: item, checked: true }))
  );
  if (kept.length === 0 || kept.join('\n') === currentItems.join('\n')) {
    console.log('Perfil não alterado.');
    return false;
  }

  console.log(formatDiff(lineDiff(currentItems.map((item) => `- ${item}`), kept.map((item) => `- ${item}`))));
  await writeFile(filePath, withPreferences(profile, kept));
  console.log(`✅ ${label} atualizado.`);
  return true;
}

// What the profile has, then what the accepted commits have in common, then the reasons the developer
// wrote, all from the verdicts that arrived since the last learn (older ones already had their turn).
async function updateProjectProfile(project: string, newItems: string[]): Promise<boolean> {
  const filePath = projectProfilePath(project);
  const profile = (await readFile(filePath)) ?? defaultProjectProfile(project);
  const currentItems = listItems(preferencesSection(profile));
  return pickPreferences(`perfil de ${project}`, filePath, profile, currentItems, dedupe([...currentItems, ...newItems]));
}

// The global profile keeps what it has and is offered what 2+ project profiles say word for word.
async function updateGlobalProfile(projects: { project: string; preferences: string }[]): Promise<void> {
  const filePath = globalProfilePath();
  const profile = (await readFile(filePath)) ?? defaultGlobalProfile();
  const currentItems = listItems(preferencesSection(profile));
  const shared = sharedByProjects(projects.map((item) => ({ project: item.project, items: listItems(item.preferences) })), MIN_PROJECTS_FOR_GLOBAL);
  await pickPreferences('perfil geral', filePath, profile, currentItems, dedupe([...currentItems, ...shared]));
}

export async function runLearn(): Promise<void> {
  const project = currentProject();
  // verdicts from before feedback carried the project are left out: no way to tell whose taste they show
  const since = await lastLearnedAt(project);
  const own = (await readFeedbackEntries()).filter((entry) => entry.project === project && entry.timestamp > since);

  if (own.length === 0) {
    console.log(`Nenhum feedback novo deste projeto (${project}) desde o último learn. Use commit, branch, fix e review aqui e o Kvasir aprende sozinho.`);
    return;
  }

  const newItems = [...commitFactItems(own), ...reasonItems(own)];
  if (newItems.length === 0) {
    console.log(`Nenhum motivo escrito nem padrão claro nos ${own.length} veredito(s) de ${project} ainda. Quando recusar uma sugestão, diga o porquê: é com isso que o Kvasir aprende.`);
    await markLearned(project);
    return;
  }

  const saved = await updateProjectProfile(project, newItems);
  // the verdicts are consolidated whatever the answer: the next offer counts only what comes after
  await markLearned(project);
  if (!saved) return;

  // the global profile changes only when a project profile did, and needs two projects to compare
  const projects = await readProjectPreferences();
  if (projects.length >= MIN_PROJECTS_FOR_GLOBAL) {
    console.log(`\nComparando ${projects.length} projetos para o perfil geral...`);
    await updateGlobalProfile(projects);
  }

  // What each agent of the team did, from real usage: knowledge/agents/<agent>.md.
  const summary = summarizeMetrics(await readMetrics(AGENT_STATS_DAYS));
  if (summary.models.length > 0) await noteAgentPerformance(summary, AGENT_STATS_DAYS);
}
