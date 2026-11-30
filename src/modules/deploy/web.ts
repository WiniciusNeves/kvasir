import { confirm, select } from '@utils/prompt';
import { pathExists } from '@utils/fs';
import { runCommand, commandSucceeded } from '@utils/process';
import { getCurrentBranch, isGitRepo } from '@utils/git';
import { noteDeploy } from '@modules/knowledge/auto';
import type { DeployPackageJson } from './detect';

// Web: npm run build, Vercel (preview or production) and the project's own deploy script. No AI: the
// exact command, a confirmation (one more for production) and the tool's output on the terminal.

type VercelTarget = 'preview' | 'production';

const MAIN_BRANCHES = ['main', 'master'];
const URL_PATTERN = /https:\/\/\S+/g;

function showCommand(bin: string, args: string[], script?: string): void {
  console.log(`\nComando: ${bin} ${args.join(' ')}${script ? `  (${script})` : ''}`);
}

// True when the build passed. The build output goes to the terminal: an error shows up where it happened.
export async function runWebBuild(pkg: DeployPackageJson | null, ask = true): Promise<boolean> {
  showCommand('npm', ['run', 'build'], pkg?.scripts?.build);
  if (ask && !(await confirm('Rodar o build?'))) {
    console.log('Build não rodou.');
    return false;
  }
  if (!commandSucceeded(runCommand('npm', ['run', 'build'], { inherit: true }))) {
    console.log('⛔ O build falhou (a saída está acima). Corrija antes de publicar: "kvasir fix" com o erro colado ajuda.');
    return false;
  }
  console.log('✅ Build passou.');
  return true;
}

// Production from a branch other than main is allowed, but said out loud.
function warnProductionBranch(): void {
  if (!isGitRepo(process.cwd())) return;
  const branch = getCurrentBranch();
  if (branch && !MAIN_BRANCHES.includes(branch)) console.log(`⚠️  Você está na branch "${branch}", não na main: a produção vai receber o que está nela.`);
}

function lastUrl(output: string): string | null {
  const urls = output.match(URL_PATTERN);
  return urls ? urls[urls.length - 1] : null;
}

export async function runVercelDeploy(pkg: DeployPackageJson | null, canBuild: boolean): Promise<void> {
  const target = await select<VercelTarget>('Publicar onde?', [
    { name: 'Preview (link de teste, não mexe no site no ar)', value: 'preview' },
    { name: 'Produção (o site no ar)', value: 'production' },
  ]);
  if (target === 'production') warnProductionBranch();

  // the Vercel build counts against the plan and takes minutes to fail: a local build catches it first
  if (canBuild && (await confirm('Rodar o build local antes (pega erro sem gastar um deploy)?'))) {
    if (!(await runWebBuild(pkg, false))) return;
  }

  // an unlinked project gets the CLI's own questions (scope, name): they need the terminal
  const linked = await pathExists('.vercel/project.json');
  const args = ['deploy', ...(target === 'production' ? ['--prod'] : [])];
  showCommand('vercel', args);
  if (!linked) console.log('O projeto ainda não está ligado à Vercel: o CLI vai perguntar o time e o nome do projeto no terminal.');
  if (!(await confirm(target === 'production' ? 'Publicar em produção?' : 'Publicar o preview?'))) {
    console.log('Nada foi publicado.');
    return;
  }
  if (target === 'production' && !(await confirm('É o site no ar: quem acessar já vê esta versão. Confirma?'))) {
    console.log('Nada foi publicado.');
    return;
  }

  const result = runCommand('vercel', args, linked ? { captureStdout: true } : { inherit: true });
  if (!commandSucceeded(result)) {
    console.log('O deploy na Vercel falhou (a saída está acima).');
    return;
  }
  const url = linked ? lastUrl(result.stdout ?? '') : null;
  console.log(url ? `✅ Publicado: ${url}` : '✅ Publicado (o link está na saída da Vercel acima).');
  await noteDeploy('vercel', target === 'production' ? 'produção' : 'preview', url ?? 'deploy feito');
}

export async function runNpmDeploy(pkg: DeployPackageJson | null): Promise<void> {
  showCommand('npm', ['run', 'deploy'], pkg?.scripts?.deploy);
  console.log('É o script do próprio projeto: ele decide para onde publica.');
  if (!(await confirm('Rodar o deploy?'))) {
    console.log('Nada foi publicado.');
    return;
  }
  if (!commandSucceeded(runCommand('npm', ['run', 'deploy'], { inherit: true }))) {
    console.log('O deploy falhou (a saída está acima).');
    return;
  }
  console.log('✅ Deploy terminado.');
  await noteDeploy('npm run deploy', pkg?.scripts?.deploy ?? 'script deploy', 'deploy feito');
}
