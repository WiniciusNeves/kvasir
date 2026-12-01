# Kvasir: estado atual

> Atualizado em: 2026-11-30 · versão `0.1.0`
> Feito a partir da leitura do código em `src/`. Atualize quando um módulo mudar de status.

---

## Status dos comandos

| Comando | Status | Observação |
|---|---|---|
| `init` | ✅ funcionando | Escolhe a persona (a detectada primeiro), mantém a task ativa ao rodar de novo, mensagens em português |
| `persona` | ✅ testado (2026-10-17) | list/show/create/remove; JSON validado com zod; a persona do projeto define prefixos/idioma de branch e idioma de commit |
| `commit` | ✅ funcionando | Roda o `guard` antes (`--no-guard` pula); prompt com stat + diff limitado; menu pós-commit em loop |
| `pr` | ✅ testado (2026-10-17) | Base pelo Git Flow, fatos por código (tipo, tela, task, commits), IA escreve só o texto; copiar, criar com `gh` (com `push -u`), editar, gerar de novo. qwen2.5-coder gerou um PR bom na 1ª tentativa; criação testada com `gh` falso e remoto local |
| `daily` | ✅ testado (2026-10-17) | 2 repos descartáveis: pegou só os commits do autor (inclusive em branch de feature), ignorou o do colega e o antigo; llama3.2 escreve o "Ontem" com exemplo de formato; copia e salva em `knowledge/commits/daily.md` |
| `release` | ✅ testado (2026-10-17) | Repo Expo descartável: v1.4.2 → 1.5.0 (feat), CHANGELOG agrupado, indentação preservada, `versionCode`/`buildNumber` +1, commit + tag + push para remoto local; recusa stage sujo, tag repetida e "nada novo"; notas reescrevem só o que o usuário percebe. Desde 2026-11-30, depois do push oferece o `kvasir deploy` em projeto que publica algo |
| `test` | ✅ testado (2026-10-17) | vitest e jest reais: testes passando de primeira em `cart.ts` e `slug.ts`; bug plantado (média dividindo por `length - 1`) detectado em 4 de 4 rodadas, com o teste salvo passando depois da correção |
| `deploy` | ✅ partes 1, 2 e 3 + integração com o `release` (2026-11-20 a 2026-11-30) | Preparação sem IA (Expo: EAS CLI e login, `eas.json`, canais, `expo-updates`, git; web: build, Vercel, script `deploy`) e, no Expo, publica com confirmação: update OTA (mensagem da IA local, aviso de mudança nativa desde o último build do canal, `--environment` no SDK 55+, confirmação extra em produção), build (plataforma e perfil), baixar o arquivo de um build para a pasta Downloads e envio para a loja (`--latest`, só com `submit` no `eas.json`). Testado até a confirmação num projeto real, com um `eas` que bloqueia publicar. Na web: `npm run build`, Vercel (preview ou produção, com build local antes, aviso de branch e confirmação extra; devolve o link quando o projeto já está ligado) e `npm run deploy`; testado com um `vercel` falso |
| `doctor` | ✅ testado (2026-10-17) | Testado no repo do kvasir e num projeto Expo descartável: pegou Node fora do `engines`, `JAVA_HOME` ≠ `java` do PATH, `gradlew` faltando, EAS desatualizado, `gh` ausente; Ollama com modelo faltando/fora do ar simulado |
| `guard` | ✅ testado (2026-10-17) | Regras determinísticas (chaves AWS, Google `AIza`/`AQ.`, Groq `gsk_`, GitHub, Stripe, JWT, senhas, cartão Luhn 🔴; CPF/CNPJ, logs sensíveis 🟡), arquivos proibidos, IA para strings de alta entropia; cancelar / tirar do stage / ignorar com dupla confirmação; `.kvasirignore` com hashes |
| `branch` | ✅ funcionando | Inclui `-l`, `-d` e o menu pós-branch |
| `doc <lib>` | ✅ funcionando | npm → fallback GitHub |
| `doc --code` | ✅ funcionando | Seleção por pasta já implementada (o bug dos 391 arquivos foi resolvido) |
| menu / intenção | ✅ testado (2026-10-18) | `kvasir` sozinho abre o menu; submenus de keys/persona/knowledge; erro de digitação sugere o comando; frase livre vira comando (Groq: 9 de 9 frases certas; só Ollama: errou gírias como "joga isso no remoto" e aí oferece o menu); comandos oferecem rodar o pré-requisito na hora |
| `watch` | ✅ testado (2026-10-18; em projeto Expo real em 2026-10-26) | Corrige sozinho erros do TypeScript e de execução (exceções e testes que falham: Node, Next, Vitest, Jest, Metro), pelo clipboard ou `kvasir watch -- <comando>`. Validação: não aceita esconder o erro nem mudar o teste, não cria erro de tipo novo, roda o teste de novo (confirmada) ou fica provisória e é desfeita se o erro voltar; aprende com o resultado e com o `fix --undo` |
| `index` / `ask` | ✅ testado (2026-10-18) | OmniContext: busca local (embeddings no Ollama, índice próprio sem dependências) no projeto, no `Doc/` e no knowledge; incremental; `ask` responde citando `arquivo:linha`, com busca híbrida, pergunta reescrita nos termos do código e aviso de citação inventada. Segredos e `.gitignore` ficam de fora. Resposta que ajudou vira nota em `knowledge/answers/` (grafo e `stats`) e é reaproveitada nas próximas perguntas. `fix`, `watch`, `review` e `test` recebem trechos de código relacionados do índice (medido: com contexto o qwen local corrigiu na 1ª um erro que sem contexto não corrigia); `index --watch` reindexa ao salvar |
| `docs update` | ✅ testado (2026-10-20) | Propõe mudanças no README e na pasta de docs para o que mudou no código desde a última documentação commitada (fatos pelo código, texto pelo Documentador), com diff por arquivo, aprovação e backup |
| `proactive` | ✅ testado (2026-10-18) | 6 sugestões (branch da task, review antes do commit, documentar lib nova, branch parada, atualizar o perfil com o `learn`, publicar depois do release), uma por comando; viram automáticas ou param conforme as suas respostas; `kvasir proactive` mostra e ajusta |
| `stats` / `board` | ✅ testado (2026-10-18) | HTML offline em `~/.kvasir/reports/`: cards, radar, barras por dia, modelos, o que aprendeu e o Agent Board (a fazer / em andamento ao vivo, feito / falhou); `board` atualiza a cada 3 s |
| `agents` | ✅ testado (2026-10-18) | Time formal: 5 agentes, dono único por tarefa, prompt de papel, modelos trocáveis por agente (`agents set`), nuvem desligável por agente; métricas e notas no knowledge por agente |
| `keys` | ✅ testado (2026-10-18) | Salva/remove a chave do Gemini/Groq como variável de ambiente do usuário; testa na API antes; nunca mostra a chave. Testado com API falsa (chave aceita, recusada, prefixo errado) e registro real do Windows (gravar, ler em processo novo, remover) |
| `models` | ✅ funcionando | Mostra a ordem real de cada tarefa (com o motivo: padrão, desempenho ou pausa) e o desempenho real por tarefa × modelo (métricas) e o custo das idas ao Claude |
| `fix` | ✅ funcionando | Clipboard com erro do tsc é usado direto; classifica simples × complexo; simples corrige sem perguntar (regra comprovada → IA); complexo investiga a causa raiz com imports, tsconfig, versões e arquivos de mesmo nome; nota em `knowledge/errors/`; expansão e `--undo` |
| `review` | ✅ testado (2026-10-17; veredito por achado 2026-10-31; avisos ignorados 2026-11-12; blocos 2026-11-17) | Veredito da IA linha por linha, 6 linhas por chamada (com 9 bugs plantados: 5-6 achados × 2-3 com o diff inteiro); achados com `arquivo:linha`; você marca quais avisos foram úteis; um aviso do mesmo tipo que você já ignorou na mesma linha fica escondido (listado à parte); reviews úteis viram nota em `knowledge/patterns/` |
| `push` / `undo` / `log` | ✅ testado (`undo`/`log` em 2026-10-28; `push` em 2026-10-30) | Também acessíveis pelo menu do `commit`. O `push` mostra os commits que vão subir e faz `-u` no primeiro push da branch (testado contra um remoto local) |
| `format` | ✅ testado (2026-10-30) | Sem `execSync` (usa `runCommand`); oferece formatar só os arquivos alterados, não o projeto inteiro |
| `knowledge` | ✅ v2 (2026-10-17) · grafo HTML no `show` (2026-10-18) | Vault do Obsidian com frontmatter e `index.md` gerado; pastas `errors/` e `agents/`; notas automáticas de fix, commit, task, branch, review, learn e doc |
| `learn` | ✅ testado (2026-10-17; local e automático 2026-11-17; por projeto 2026-11-17) | IA local (tarefa `learn`: deepseek-r1 → qwen2.5-coder → llama3.2, nunca a nuvem). Aprende com os últimos 60 vereditos **do projeto atual** (agrupados por tipo, "aceitou" / "recusou … porque") e atualiza `~/.kvasir/profiles/<projeto>.md`; depois compara os perfis dos projetos e leva para o `profile.md` geral só o que se repete em 2+. Mostra só o que muda na lista de preferências e salva com a sua aprovação. Oferecido sozinho depois de 15 vereditos novos do projeto (fim do `commit`, do `review`, `start`). Vereditos de antes de 2026-11-17 não têm projeto e ficam de fora |
| `task` / `start` | ✅ testado (2026-10-17) | Testados sem a API e com um Planner falso: erros claros (token, conexão, formato via zod); `task` grava a task ativa; `start` não aborta se o Planner falhar |

---

## Infraestrutura

- Node.js >= 22.13 + TypeScript strict, compilado com `tsc` + `tsc-alias`
- `npm link` deixa o comando `kvasir` global
- Ollama em `http://localhost:11434` (`num_ctx` 8192, timeout 120s, nomes de modelo casados com as tags instaladas), com os modelos `codellama`, `qwen2.5-coder`, `llama3.2` e `deepseek-r1`
- Claude acessado via clipboard (`clipboardy`), sem API key; a resposta é lida de volta do clipboard (funciona com várias linhas). A validação padrão é local e automática (outro modelo do Ollama confere; commit/branch você mesmo aprova); o Claude só valida com `ai.validator: "claude"`. Nesse caso, um menu oferece "Já copiei a resposta do Claude" ou "Pular o Claude" (mantém a resposta do modelo local) (antes um texto digitado, como "não sei", virava a resposta do Claude e apagava a revisão). O Claude responde entre `<resposta>…</resposta>` e só isso é aceito: em 2026-10-28 um texto qualquer que estava no clipboard virou a mensagem de commit sugerida e foi gravado como exemplo
- IA na nuvem opcional: Gemini Flash (textos em português) e Groq (código), opt-in, com fallback para o Ollama; `guard` sempre local; chaves salvas com `kvasir keys`
- Métricas de toda chamada de IA em `~/.kvasir/metrics/calls.jsonl` (tempo, tokens, aprovação)
- `profile.md` geral + `profiles/<projeto>.md` do projeto atual injetados nos prompts de commit, branch, review e doc (o de outro projeto nunca entra)
- Exemplos do próprio desenvolvedor nos prompts de commit e branch (`@ai/examples`): os casos mais parecidos que ele aprovou ou editou, com mais peso para os recentes; o `init` e o `commit` aprendem com os commits que ele já fez (`git log`); o `kvasir stats` compara a aceitação com × sem exemplos (testado em 2026-10-27 num projeto real com 200 commits)
- Nenhum `shell: true`/`exec`/`execSync`: comandos `.cmd` no Windows passam por `runCommand` (`utils/process.ts`)
- Dependências: commander 15 e @inquirer/prompts 8 (só ESM, carregados por `require(esm)`), axios, clipboardy, fs-extra, zod (planner, `kvasir.context.md`, personas)
- Argumento a mais vira erro (commander 13+): `kvasir commit extra` para com "too many arguments" em vez de ignorar. Por isso o `knowledge search` aceita várias palavras (`kvasir knowledge search react hooks` busca a frase; antes buscava só "react")

---

## Problemas conhecidos

Encontrados na leitura do código. Estão em ordem de impacto.

| # | Problema | Onde | Sugestão |
|---|---|---|---|
| 1 | ✅ resolvido (2026-10-20): o `askFor` não pede mais ao Claude para escolher o modelo (o ranking de desempenho escolhe) e só pede a validação enquanto o modelo que respondeu não provou que acerta naquela tarefa (5+ avaliações com 80%+). Um `commit`: de 2 idas ao clipboard para 1 no começo e 0 depois. `ai.claudeValidation`: `auto` / `always` / `never` | `src/ai/router.ts` | — |
| 2 | ✅ resolvido (2026-10-20): sem a escolha do Claude, a ordem que o `kvasir models` mostra é a que o `askFor` usa | `models/index.ts` | — |
| 3 | ✅ resolvido (2026-10-17): a pergunta virou "As sugestões foram úteis?" | `review/index.ts` | — |
| 4 | ✅ resolvido (2026-10-17): `task` grava a task ativa (`setActiveTask`) e o `branch` usa e vincula a branch | `task`, `branch`, `contextWriter` | — |
| 5 | ✅ resolvido (2026-10-17): `format` usa `runCommand` | `format/index.ts` | — |
| 6 | ✅ resolvido (2026-10-17): `doc --code` usa `askLocal('doc')` (llama3.2) | `doc/code.ts` | — |
| 7 | ✅ resolvido (2026-10-20): mensagens do `doc --code` em português | `doc/code.ts` | — |
| 8 | ✅ resolvido (2026-10-20): `activeModules` sai do catálogo de comandos (`commandNames()`): comando novo aparece sem mexer no `init` | `init/index.ts`, `menu/catalog.ts` | — |
| 9 | ✅ resolvido (2026-10-20): o `doc` grava na pasta de documentação que o projeto já tem, com a grafia real (`Doc/`, `docs/`…; padrão `Doc/`) | `doc/folder.ts` | — |
| 10 | ✅ resolvido (2026-10-20): o `kvasir.context.md` é validado com zod depois de lido; campo apagado à mão vira erro dizendo o que falta, em vez de "" silencioso | `contextWriter.ts` | — |
| 11 | ✅ resolvido (2026-10-20): retestado em repositório descartável: criar branch, listar ("(nenhuma)" sem remoto), apagar mergeada, forçar não mergeada depois de perguntar, voltar para a anterior | `branch/index.ts` | — |
| 12 | ✅ resolvido (2026-10-28): encerrar o `kvasir watch -- <comando>` por fora deixava o servidor (ex.: Metro) rodando no Windows. O Node mata junto só o filho direto (`cmd.exe`, por um job do Windows), e o resto da árvore ficava órfão. Agora um vigia separado (`killTreeWhenParentDies`) encerra a árvore inteira, inclusive os órfãos, e a saída normal usa `taskkill /T` (`killProcessTree`). Testado com `node` → neto e `npm run dev` (5 níveis) | `utils/process.ts` | — |
| 13 | ✅ resolvido (2026-10-29): o `kvasir init` apagava parte de um `CLAUDE.md` que **cita** o marcador `<!-- kvasir:header:end -->` no texto (o do próprio Kvasir perdeu 165 linhas num teste; voltou pelo git). Agora o cabeçalho só conta se o arquivo começa com o marcador de início e o de fim está numa linha só dele; senão o arquivo inteiro é preservado | `adapters/claude.ts` | — |
| 14 | ✅ resolvido (2026-10-29): no `commit` e no `branch`, "Editar" contava como rejeição para o modelo mesmo quando o texto ficava igual (o exemplo já dizia `approved`). Agora o veredito é gravado depois da edição: igual = aprovado, mudado = rejeitado | `commit/index.ts`, `branch/index.ts` | — |
| 15 | ✅ resolvido (2026-10-29): projetos com os testes numa pasta raiz que espelha o código (`test/utils/x.test.ts`, com `testMatch` só nessa pasta) recebiam o teste novo ao lado do arquivo, onde o jest não roda, e o `watch` não achava os testes relacionados (a camada 3 da validação nunca rodava). Agora a pasta é detectada pelos testes existentes | `test/framework.ts`, `fix/validate.ts` | — |
| 16 | ✅ resolvido (2026-10-29): o `kvasir test` acusava "bug no código" quando o erro era do teste (um CPF de exemplo com dígito verificador errado) e salvava a nota falsa no knowledge: a IA não via o `isValidCPF` importado. Agora recebe o código das funções importadas e os valores que os testes do projeto já usam com elas, e só diz `BUG:` apontando a linha errada. Mesmo arquivo: antes, nota falsa de bug; depois, passou de primeira | `test/index.ts`, `test/prompt.ts`, `utils/imports.ts` | — |
| 17 | ✅ resolvido (2026-10-29): o `docs update` mandava cada documento citado documentar TODOS os exports dos arquivos mudados, inclusive os que já existiam (~470 nomes num projeto real, até no log de decisões). O modelo local se perdia e devolvia a seção "## Uso" do exemplo do prompt nos 3 documentos. Agora `undocumented` só tem exports que não existiam na base, dos arquivos de que o documento já fala | `docs/facts.ts` | — |
| 18 | ⚠️ melhorado (2026-10-30): o validador local só confirmava. Num review com 7 bugs plantados, o deepseek-r1 aprovou uma revisão que perdeu 3. O prompt de validação agora manda refazer a tarefa item por item e procurar primeiro o que faltou; o validador tem 5 min de limite (redoing estourava os 120s). Em 3 rodadas ele ajustou sempre e achou a divisão por zero em 2. Ainda erra a linha às vezes e perde `console.log` / `await` esquecido | `ai/router.ts` | medir de novo com o veredito por achado (bloco 3) |
| 19 | ✅ resolvido (2026-10-30): `getChangedPaths` lia o `git status --porcelain` depois de um `trim()`, que comia o espaço inicial da 1ª linha (` M constants/utils.ts` → `onstants/utils.ts`): o 1º arquivo só modificado sumia no `test` (sem argumento), no `release` e no `format` | `utils/git.ts` | — |
| 20 | ✅ resolvido (2026-10-30): o `push` perguntava sem mostrar o que ia subir e o primeiro push de uma branch não fazia `-u` (o `git pull` seguinte não sabia de onde puxar). O `format` rodava `prettier --write .` no projeto inteiro (255 arquivos num projeto real); agora oferece só os alterados | `push/index.ts`, `format/index.ts` | — |
| 21 | ✅ resolvido (2026-10-30): o menu do `branch` lia o `git branch` puro. Uma branch aberta em outro worktree vinha como "+ nome" (deletar dava "not found" e oferecia `-D`), o HEAD solto aparecia como branch, a atual não era marcada e qualquer falha ao deletar virava "não mergeada". Agora usa `git branch --format` e o `--merged` | `utils/git.ts`, `branch/index.ts` | — |
| 22 | ⚠️ revisto (2026-10-31): a mudança do #18 (validador refaz a tarefa) piorava o review. O deepseek-r1 reescrevia com avisos na linha errada e "bugs" falsos, e uma vez parou nos 5 min. Com o veredito por achado quem confere o review é você, então ele saiu do validador local (`DEVELOPER_CHECKED_TASKS`). O validador segue nas outras tarefas longas | `ai/router.ts`, `review/index.ts` | — |
| 23 | ⚠️ aberto (2026-11-30): o `learn` funciona de ponta a ponta (commit → sugestão depois de 15 vereditos → IA local → perfil do projeto, sem tocar no geral), mas os modelos de 7B erram o conteúdo. Com 14 vereditos de um gosto claro (sem escopo, verbo no presente, português), o deepseek-r1 escreveu "aceita escopo para fix" e "recusa verbo no presente" (o contrário). Testados: deepseek-r1, qwen2.5-coder e llama3.2; feedback intercalado × agrupado; "lista de preferências" × "regras gerais, no positivo"; e um motivo de cada vez. Todos perdem a negação ("sem escopo" vira "usa escopo"), e o deepseek-r1 às vezes gasta todos os tokens pensando e não responde. Nenhuma mudança de prompt ou de dados resolveu. O `learn` mostra a mudança e só salva com o seu sim, então um perfil errado não entra sozinho | `modules/learn/` | medir com o `qwen2.5-coder:14b` (bloco 5); o `learn` é só local, então o Claude Code não serve aqui |
| 24 | ⚠️ aberto (2026-11-30): o review continua achando 6 de 9 bugs plantados (3 rodadas iguais) e perde `await` esquecido, condição invertida e campo opcional sem checagem: os três dependem de algo fora das 6 linhas. Passar fatos tirados do código (funções assíncronas e campos opcionais do diff) e as linhas logo acima do bloco **piorou**: 4-5 de 9 e mais avisos falsos. Ficou o prompt de hoje | `modules/review/` | medir com o `qwen2.5-coder:14b` e com o juiz do bloco 5 |

---

## Ainda não implementado

- `kvasir task update`
- `kvasir task` sem `KVASIR_PLANNER_API_URL` não tem fonte de tasks local (só a API)
- Testes automatizados do próprio Kvasir (o `kvasir test` gera testes para os projetos, mas o repo do Kvasir ainda não tem os seus)
