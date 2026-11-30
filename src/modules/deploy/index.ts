import { confirm, select } from '@utils/prompt';
import { runCommand, commandSucceeded } from '@utils/process';
import { printCheckSection } from '@modules/doctor';
import type { DeployAction, DeployActionStatus } from '@ktypes/deploy';
import { detectDeployTarget, readDeployPackage } from './detect';
import type { DeployPackageJson } from './detect';
import { runEasUpdate } from './update';
import { runEasBuild, runEasDownload, runEasSubmit } from './build';
import { runPreflight } from './preflight';
import { runNpmDeploy, runVercelDeploy, runWebBuild } from './web';
import type { DeployCli, DeployPreflight } from './preflight';

const ACTION_LABELS: Record<DeployAction, string> = {
  'eas-update': 'Atualização OTA (eas update)',
  'eas-build': 'Build para as lojas (eas build: AAB/IPA)',
  'eas-download': 'Baixar o arquivo de um build (AAB/APK/IPA)',
  'eas-submit': 'Enviar o último build para a loja (eas submit)',
  'web-build': 'Build do site (npm run build)',
  vercel: 'Deploy na Vercel (preview ou produção)',
  'npm-deploy': 'Script de deploy do projeto (npm run deploy)',
};

const CLI_LABELS: Record<DeployCli, string> = { 'eas-cli': 'o EAS CLI', vercel: 'o Vercel CLI' };

function printPreflight(preflight: DeployPreflight): void {
  preflight.sections.forEach(printCheckSection);
}

function printActions(actions: DeployActionStatus[]): void {
  console.log('\nO que dá para fazer neste projeto:');
  for (const status of actions) {
    console.log(status.ready ? `  ✅ ${ACTION_LABELS[status.action]}` : `  ⛔ ${ACTION_LABELS[status.action]} — falta: ${status.missing.join(', ')}`);
  }
}

// Installing a global CLI changes the machine: shown, asked, then run with the npm output on screen.
// Login stays with the developer (eas login / vercel login): Kvasir never handles credentials.
async function offerInstall(missing: DeployCli[]): Promise<boolean> {
  let installed = false;
  for (const cli of missing) {
    if (!(await confirm(`Instalar ${CLI_LABELS[cli]} (npm install -g ${cli})?`))) continue;
    const result = runCommand('npm', ['install', '-g', cli], { inherit: true });
    if (commandSucceeded(result)) {
      console.log(`✅ ${CLI_LABELS[cli]} instalado.`);
      installed = true;
    } else {
      console.log(`Não consegui instalar ${CLI_LABELS[cli]}. Tente "npm install -g ${cli}" no terminal.`);
    }
  }
  return installed;
}

export async function runDeploy(): Promise<void> {
  const pkg = await readDeployPackage();
  const target = detectDeployTarget(pkg);
  if (!target) {
    console.log('Não achei o que publicar aqui: preciso de um package.json com Expo, um framework web (Next, Vite…) ou os scripts "build"/"deploy".');
    return;
  }

  let preflight = await runPreflight(target, pkg);
  printPreflight(preflight);
  if (await offerInstall(preflight.missingClis)) {
    preflight = await runPreflight(target, pkg);
    printPreflight(preflight);
  }
  printActions(preflight.actions);

  // only when the CLI is there: without it, installing comes first
  const blockedByLogin = preflight.actions.some((status) => status.missing.some((item) => item.startsWith('login')) && !status.missing.some((item) => item.endsWith('CLI')));
  if (blockedByLogin) console.log(`\nO login é com você: rode "${target === 'expo' ? 'eas login' : 'vercel login'}" no terminal e depois o kvasir deploy de novo.`);

  if (target === 'web') await runWebAction(preflight, pkg);
  else await runExpoAction(preflight, pkg);
}

async function pickReadyAction(preflight: DeployPreflight): Promise<DeployAction | 'exit'> {
  const ready = preflight.actions.filter((status) => status.ready).map((status) => status.action);
  if (ready.length === 0) return 'exit';
  return select<DeployAction | 'exit'>('\nO que fazer?', [
    ...ready.map((action) => ({ name: ACTION_LABELS[action], value: action })),
    { name: 'Nada agora', value: 'exit' },
  ]);
}

async function runWebAction(preflight: DeployPreflight, pkg: DeployPackageJson | null): Promise<void> {
  const choice = await pickReadyAction(preflight);
  const canBuild = preflight.actions.some((status) => status.action === 'web-build' && status.ready);
  if (choice === 'web-build') await runWebBuild(pkg);
  else if (choice === 'vercel') await runVercelDeploy(pkg, canBuild);
  else if (choice === 'npm-deploy') await runNpmDeploy(pkg);
}

async function runExpoAction(preflight: DeployPreflight, pkg: DeployPackageJson | null): Promise<void> {
  if (!preflight.eas) return;
  const choice = await pickReadyAction(preflight);
  if (choice === 'eas-update') await runEasUpdate(preflight.eas, pkg);
  else if (choice === 'eas-build') await runEasBuild(preflight.eas);
  else if (choice === 'eas-download') await runEasDownload();
  else if (choice === 'eas-submit') await runEasSubmit(preflight.eas);
}
