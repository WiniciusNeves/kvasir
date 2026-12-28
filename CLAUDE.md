# CLAUDE.md: Kvasir CLI

Kvasir is a modular CLI productivity ecosystem for developers (Node.js + TypeScript). It detects the project, applies a persona (a company's conventions), generates AI context files, and automates branch, commit, fix, review, doc and task workflows using **local AI (Ollama)** first, with an opt-in cloud fallback and Claude via clipboard only on request. Nothing runs without user approval.

---

## Read before working

| File | When |
|---|---|
| `Doc/kvasir-current.md` | What exists, module status, **known issues** |
| `Doc/kvasir-architecture.md` | How the code works: layers, AI router, flow of each command |
| `Doc/kvasir-roadmap.md` | **The to-do list**, in order (updated 2026-10-28): start here in a new conversation |
| `Doc/ideas/backlog.md` | **Source of truth for all ideas** (backlog v2, 14 blocks + principles). Wins over `novos-modulos.md` on conflict |
| `Doc/ideas/novos-modulos.md` | Specs for upcoming modules (`guard`, `pr`, `daily`, `release`, `doctor`, `test`) |
| `Doc/ideas/omnicontext.md` | Local RAG module (after AI Router v2) |
| `Doc/kvasir-decisions.md` | Why things are the way they are; don't re-litigate without reason |

**Finish the current module before starting the next one.** After changing behavior, update `Doc/kvasir-current.md` (and `kvasir-architecture.md` if the flow changed).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js >= 22.13 (commander 15 and @inquirer/prompts 8 are ESM-only, loaded through `require(esm)`) |
| Language | TypeScript (strict, `noUnusedLocals`, `noImplicitReturns`) |
| CLI | commander |
| Prompts | @inquirer/prompts (wrapped in `@utils/prompt`) |
| HTTP | axios |
| FS | fs-extra (wrapped in `@utils/fs`) |
| AI (executor) | Ollama at `http://localhost:11434`; optional cloud: Gemini Flash (`ai/providers/gemini.ts`) and Groq (`ai/providers/groq.ts`), opt-in, keys only from `GEMINI_API_KEY` / `GROQ_API_KEY` (saved by `kvasir keys` as user env vars via `@utils/userEnv`) |
| AI (optional validator) | Claude via clipboard (`clipboardy`), only with `ai.validator: "claude"` or `promptAI`; **no Anthropic SDK, no API key** |
| Validation | zod (used for external data: `integrations/planner.ts`) |
| Build | `tsc` + `tsc-alias` |

Scripts: `npm run dev -- <cmd>` · `npm run build` · `npm run typecheck` · `npm link` for global `kvasir`.

---

## Folder Architecture

```
src/
├── cli/            # one file per command + index.ts (registers all), thin
├── modules/<name>/ # runner: index.ts (+ helpers, e.g. init/detector.ts, doc/code.ts)
├── ai/
│   ├── router.ts   # askFor / askLocal(task, prompt, { maxTokens?, temperature? }), MODEL_MAP, AiTask
│   ├── parse.ts    # defensive parsing of model answers
│   ├── providers/  # one file per provider behind ModelProvider (available, ready, call) + the registry
│   ├── ollama.ts   # askOllama(prompt, { model?, maxTokens?, timeoutMs? }), listInstalled(), resolveInstalledModel()
│   ├── client.ts   # promptAI(prompt, meta?): clipboard bridge to Claude
│   └── metrics.ts  # recordAiCall, recordOutcome(task, decision), summarizeMetrics
├── adapters/       # claude.ts, copilot.ts, cursor.ts (read kvasir.context.md)
├── personas/       # default.ts (the only built-in, neutral). Company personas/templates live in ~/.kvasir
├── integrations/   # planner.ts (KVASIR_PLANNER_API_URL / _TOKEN)
├── utils/          # git, fs, prompt, editor, userEnv, typecheck, testRunner, process, diff, imports, feedback, errors
└── types/          # context, persona, feedback, knowledge, task
```

### Path aliases

| Alias | Maps to |
|---|---|
| `@cli/*` | `src/cli/*` |
| `@modules/*` | `src/modules/*` |
| `@adapters/*` | `src/adapters/*` |
| `@ai/*` | `src/ai/*` |
| `@utils/*` | `src/utils/*` |
| `@ktypes/*` | `src/types/*` (**not** `@types`: that conflicts with DefinitelyTyped) |
| `@integrations/*` | `src/integrations/*` |
| `@rag/*` | `src/rag/*` (OmniContext: `indexFolder`, `search`) |

---

## Module Pattern (3 tiers)

| Tier | Location | Responsibility |
|---|---|---|
| CLI | `src/cli/<name>.ts` | Register command/flags, wrap with `withErrorHandling`, call runner. **No logic.** |
| Runner | `src/modules/<name>/index.ts` | Orchestrate: context → AI → show → `confirm()` → execute → `recordFeedback()` |
| Utils | `src/utils/` | Pure helpers. No AI calls, no business decisions. |

### Tier 1: CLI (real example)

```ts
// src/cli/fix.ts
import { Command } from 'commander';
import { runFix } from '@modules/fix';
import { withErrorHandling } from '@utils/errors';

export function registerFix(program: Command): void {
  program
    .command('fix')
    .description('Analyze an error and propose a fix')
    .action(withErrorHandling(runFix));
}
```

Then register it in `src/cli/index.ts` (`registerFix(program)`).

### Tier 2: Runner (real pattern, from `commit`)

```ts
// src/modules/commit/index.ts (simplified)
export async function runCommit(): Promise<void> {
  const diff = getDiff();                                   // @utils/git
  if (!diff.trim()) { /* offer stageAll() */ }

  await loadContext();                                      // @modules/init/ensure: offers kvasir init if missing

  const response = await askFor('commit', buildCommitPrompt(diff)); // @ai/router
  const message = parseMessage(response);                   // handle backticks / extra text

  const action = await select<CommitChoice>('Usar esta mensagem?', [
    { name: 'Sim — commitar', value: 'yes' },
    { name: 'Não — cancelar', value: 'no' },
    { name: 'Editar — modificar antes de commitar', value: 'edit' },
  ]);
  if (action === 'no') {
    await recordFeedback('commits', 'rejected', message);
    return;
  }

  commitWithMessage(finalMessage);                          // only after approval
  await recordFeedback('commits', 'approved', message);
}
```

### Tier 3: Utils (real example)

```ts
// src/utils/git.ts
export function getDiff(): string {
  const result = spawnSync('git', ['diff', '--cached'], { encoding: 'utf-8', cwd: process.cwd() });
  if (result.error) throw result.error;
  return result.stdout ?? '';
}
```

---

## AI Layer: how to call models

| Use | Function | Notes |
|---|---|---|
| **Default** | `askFor(task, prompt, opts?)` | Local first: `MODEL_MAP[task]`, then the cloud if allowed (performance reorders within each group, never cloud before local), fallback + timeouts; while the answering model has not earned trust (5+ verdicts, 80%+; `ai.validation`) another local model checks it automatically (`ai.validator: "local"`, skipped for one-line tasks the user approves: commit/branch/intent); Claude via clipboard only with `ai.validator: "claude"`. `opts`: `maxTokens`, `temperature` |
| Batch / fast, no orchestration | `askLocal(task, prompt, opts?)` | First installed model of `MODEL_MAP[task]` with fallback, no clipboard (`doc --code`, `fix` expansion) |
| Raw | `askOllama(prompt, { model })` | Used by the router. Prefer `askLocal`; if you call it, pass `model` explicitly (default is `codellama`) |
| Claude only | `promptAI(prompt)` | Prompt goes to the clipboard; the user copies Claude's answer and presses Enter (read back from the clipboard, multi-line safe) |

- New task type? Add it to `AiTask`, give it an owner in `TASK_OWNER` (`ai/agents.ts`: Arquiteto, Revisor, Documentador, Testador or Executor; the owner's role prompt goes on top of every prompt), `MODEL_MAP` (local chain) and `CLOUD_MAP` (cloud fallback after the local chain, or `[]` if the prompt must never leave the machine) in `router.ts`; `kvasir models` picks it up automatically.
- **API keys never go in code or in `~/.kvasir/config.json`**: read them from environment variables. Never print them (use `describeHttpError` from `@ai/providers`).
- **Never** import `axios`/Ollama/clipboardy directly in a module; go through `src/ai/`.
- Prompts are written in Portuguese. When the output must be English (commits, branches), say it explicitly.
- Local models often wrap answers in backticks, labels, `<think>` blocks or explanations: **always parse defensively** with `@ai/parse` (`cleanAnswer`, `answerLines`, `pickLine`, `truncateForPrompt`); see `parseBranchName`, `parseCommitMessage`, `parseCorrectedLine`.
- Prompt shape that works with local models: data first (diff, snippet), instructions last, the exact output format, "one line only" when parsing a line; pass known facts (install command, links, export names) instead of letting the model invent them.
- **Never compensate a model's mistakes with fixed rules in code**: improve the prompt, the context or the data (backlog principle). Only 100% deterministic, proven fixes are allowed (see `DETERMINISTIC_FIXES` in `fix`, e.g. TS6137 from the tsc message).
- Every model call is recorded in `~/.kvasir/metrics/calls.jsonl` automatically. Where the user approves/rejects AI output, also call `recordOutcome(task, decision)` from `@ai/metrics`: those verdicts reorder the candidates (`@ai/performance`, performance-based routing), so a module that skips it never improves its model choice.
- The router injects the "Preferências aprendidas" section of the global `profile.md` and of the current project's `profiles/<project>.md` into commit/branch/review/doc prompts (`@ai/profile`). Don't read profiles in modules. The project key is `currentProject()` from `@utils/project` (examples, feedback, knowledge and profiles all use it).
- **The developer's taste comes from their own examples** (`@ai/examples`): pass `examplesFor` (what the case is about, in the same shape the task records it: commit → `describeCommitFiles(paths)`, branch → `tarefa: …`) to `askFor`/`askLocal` and the router puts the most similar past answers (approved or edited, newest weigh more) into the prompt. Where the user approves, edits or rejects an AI output, call `recordExample(task, { input, output, suggested?, decision })` with what they **kept**. `learnFromCommitHistory()` (`@modules/learn/history`) seeds the commit examples from the git log (incremental). The calls record how many examples they carried, and `kvasir stats` compares acceptance with × without.

---

## Project Context

- `kvasir.context.md` (in the target project) is the source of truth. Runners read it with `loadContext()` from `@modules/init/ensure`: if it's missing it offers to run `kvasir init` right there. `readContext()` (`@modules/init/contextWriter`) just throws; use it only where init must not be offered (adapters, `daily` over other repos).
- `KvasirContext` type: `project { name, type, stack[], persona }`, `developer.profile`, `branchRules`, `commitRules`, `activeModules[]`, `activeTask | null`, `summary`.
- Detection: the persona whose `match` substrings appear in the `package.json` `name` (`findPersonaForPackage`); stack from deps (`next`, `expo`, `express`/`fastify`).
- **Open source, no personal data in the repo:** company personas (`~/.kvasir/personas/*.json`), their `CLAUDE.md` templates (`~/.kvasir/templates/<persona>-mobile.md` / `-web.md`), `profile.md`, metrics and knowledge are personal and stay in `~/.kvasir`. Never commit them, never use a real company name in code, docs or examples.
- `CLAUDE.md` generated by `adapters/claude.ts` refreshes **only** the block between `<!-- kvasir:header:start -->` and `<!-- kvasir:header:end -->`.

## Global data (`~/.kvasir/`)

`profile.md` (global taste) · `profiles/<project>.md` (one project's taste; `learn.json` = last learn per project) · `examples/<task>.jsonl` (the developer's past answers with local vectors, via `@ai/examples`) · `config.json` (user config: `daily.repos`, `ai`, `agents`) · `reports/` (`stats.html`, `knowledge.html`: generated, offline, no CDN) · `metrics/board.json` (live Agent Board jobs via `@ai/jobs`; a batch calls `queueJobs` before and `clearQueuedJobs` in `finally`) · `personas/<name>.json` · `feedback/{commits,branches,fixes,patterns}.md` (via `recordFeedback`, each line tagged with the project) · `metrics/calls.jsonl` · `backups/fix/` · `knowledge/` (Obsidian vault: `index.md` generated, `{libs,patterns,decisions,tasks,commits,errors,agents,answers}/`) · `index/` (OmniContext indexes, regenerable)

**Knowledge:** write notes only through `saveNote` (`@modules/knowledge/notes`) or the helpers in `@modules/knowledge/auto`; never `writeFile` into the vault directly.

---

## Rules

### Approval (semi-automatic)
**Nothing runs without user approval.** Every module that writes a file, runs git or a shell command must:
1. Show what it will do
2. Ask via `confirm()` / `select()` from `@utils/prompt`
3. Only then execute

When modifying a user file, back it up first and restore on rejection. Exception: `kvasir fix` applies the pasted error's fix without asking (user decision, see `kvasir-decisions.md`), backing up to `~/.kvasir/backups/fix/` with `kvasir fix --undo`.

### Shell & git
- Git and shell commands use **`spawnSync` with an args array**. Never `execSync` (Windows breaks on flags). Add new git helpers to `@utils/git`.
- To check whether a tool is installed use `commandExists(bin)` from `@utils/process` (`where`/`which`). Never infer it from exit codes or messages of `runCommand`: through `cmd /c` an unknown command exits with 1 and the message is localized.
- **Never `shell: true`, `exec` or `execSync`.** For `npm`/`npx`/`code` use `runCommand(bin, args)` from `@utils/process` (on Windows it calls `cmd.exe /d /s /c` with escaped args, because spawning a `.cmd` without a shell throws `EINVAL`). Git helpers check `status` via `assertGitSuccess`.

### Language
- **User-facing text (console, prompts, confirmations): Portuguese.**
- Commit messages, branch names, code, identifiers, CLI `.description()`: English.

### TypeScript
- Explicit interfaces, no `any`. Explicit return types on exported functions.
- `type` for unions, `interface` for object shapes. Shared types live in `src/types/` (`@ktypes/*`); file-local types may stay in the module.
- `import type` for type-only imports.

### Function style
| Context | Style |
|---|---|
| Exported runners | `export async function runX(): Promise<void>` |
| Utilities / helpers | `function` declaration |
| Callbacks | arrow function |

Never use arrow functions for top-level exported functions.

### Errors
- Throw `Error` with a clear message; `withErrorHandling` prints it in red. Don't `process.exit` inside modules.
- Network/Ollama failures: catch and show a Portuguese hint (e.g. "Verifique se o Ollama está rodando").

---

## OmniContext (local RAG)

`src/rag/` is isolated: modules use only `indexFolder` / `search` / `hasIndex` from `@rag/index`. Embeddings go through `@ai/embeddings` (Ollama, never the cloud). The default store is the built-in `FileStore`; another backend must implement `VectorStore`. Never index what the guard blocks (`listIndexableFiles` / `readWithoutSecrets`). The `ask` task is local only (`CLOUD_MAP.ask = []`). Prompts that benefit from the rest of the code base get it through `relatedContext(query, { exclude, excludeFiles })` from `@modules/omnicontext/context` (returns `''` when unavailable; never make a module depend on it).

## Automatic fixes (kvasir watch)

`@modules/fix/auto` (`autoFixDiagnostic`, type errors) and `@modules/fix/runtime` (`autoFixRuntimeError`, exceptions and failing tests, parsed by `@utils/runtimeErrors`) are the only paths that write a fix without asking. Runtime fixes never touch test files; without a test to rerun they are provisional and `kvasir watch` undoes them if the same error comes back. It must keep the three validation layers of `fix/validate.ts` (hiding check, whole-project diagnostics before × after, related tests), restore the file when one fails, and record the verdict (`recordOutcome`). Line rules, the line-fix prompt and the parser live in `fix/line.ts`; backups and undo in `fix/backup.ts` (shared with `kvasir fix`).

## Proactive suggestions

`@modules/proactive`: `offerSuggestion({ id, key?, question, action, run })` asks at most once per command and learns from the answers (ask → auto at ≥ 90% yes, → off at ≤ 20%). The facts that trigger a suggestion are computed in code (`suggestions.ts`), never by a model. New suggestion: add its id to `SUGGESTION_LABELS` and `AUTO_ALLOWED` (false for anything that changes git), an `offer*` function with the facts, and call it from the runner. Import the runner it triggers lazily (`await import(...)`) to avoid cycles.

## Menu, typos and natural language

`src/modules/menu/`: `kvasir` alone opens the menu; a group alone (`keys`, `persona`, `knowledge`) opens its submenu; a typo suggests the closest command; any other text goes to the `intent` AI task, which can only answer with a command from the catalog (validated, then confirmed). **Every new command must be added to `menu/catalog.ts`** (Portuguese label; `usage`/`ask` if it takes an argument). When a command needs another one first, offer to run it inline (`confirm` → call the runner) instead of printing "run kvasir X".

## Adding a new module (checklist)

1. `src/modules/<name>/index.ts` with `export async function run<Name>(): Promise<void>`
2. `src/cli/<name>.ts` with `register<Name>(program)` using `withErrorHandling`
3. Register in `src/cli/index.ts`
4. If it uses AI: add an `AiTask` + `MODEL_MAP` entry, call `askFor`
5. New git operations go in `@utils/git`; new types go in `src/types/`
6. `confirm()` before any side effect; `recordFeedback()` + `recordOutcome()` if user approves/rejects AI output
7. If the module produces reusable knowledge (a solution, a decision, a summary), save it with `@modules/knowledge/auto`
8. `npm run typecheck`
9. Add it to `src/modules/menu/catalog.ts`
10. Update `README.md` (commands table), `Doc/kvasir-current.md`, and `Doc/kvasir-architecture.md`

---

## Do's and Don'ts

### ✅ Do
- Keep CLI files thin.
- Go through `src/ai/` for every model call.
- Ask for approval before writing files or running git.
- Parse AI output defensively.
- Update `Doc/` when behavior changes.

### ❌ Don't
- Use the Anthropic SDK or require an API key (company account has none; see decisions).
- Use `execSync` for git.
- Hardcode persona rules inline; load them via `personaLoader`.
- Put business logic in `src/cli/` or `src/utils/`.
- Start a roadmap module before the current one is finished.
