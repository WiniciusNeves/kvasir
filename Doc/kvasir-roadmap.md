# Kvasir: roadmap (lista do que falta)

> **Atualizado em 2026-12-28.** Se a conversa com a IA se perder, recomece por aqui: esta é a lista completa do que falta, em ordem.
> Estado atual e problemas conhecidos: `kvasir-current.md` · Ideias completas: `ideas/backlog.md` · Visão: `kvasir-vision.md`
> Regras: termine um bloco antes do próximo; módulo novo (bloco 4 em diante) só com aprovação do Winicius; testes em projeto da empresa só com IA local (`kvasir models --cloud off`, religar depois).

---

## 1. Rápido (fechar primeiro)

- [x] Dependabot (2026-10-28): revisados #23, #24 e #25; #27 removeu o `cosmiconfig` (não usado) e passou a ignorar major de TypeScript e `@types/node`; dev-dependencies atualizadas no #28
- [x] Problema conhecido #12 (2026-10-28): encerrar o `kvasir watch` por fora deixa o servidor (ex.: Metro) rodando no Windows. Fechar a árvore de processos (`taskkill /PID <pid> /T`) em `@utils/process`

## 2. Testes de uso real (num projeto Expo real, só IA local)

- [x] `kvasir commit` interativo de ponta a ponta (2026-10-28): 3 exemplos no prompt, "Editar" gravou o exemplo `edited` com a sugestão original, nota no knowledge, `log` e `undo` pelo menu pós-commit. O teste mostrou que copiar para o Claude confundia (virou "Local primeiro", PR #30). Falta: conferir o `kvasir stats` (com × sem exemplos) quando houver mais commits reais
- [x] `kvasir branch` interativo (2026-10-29): tarefa em português virou `feature/test-login`, exemplo gravado. O teste achou 2 bugs: o `init` apagava parte de um `CLAUDE.md` que cita o marcador do cabeçalho, e "Editar" sem mudança contava como rejeição. O menu (listar/deletar/voltar) foi testado em 2026-10-30 num repo de teste: uma branch aberta em outro worktree vinha como "+ nome" (deletar dava "not found" e oferecia `-D`), o HEAD solto aparecia como branch e toda falha virava "não mergeada". Corrigido
- [x] `kvasir test` (gerar testes) com o contexto do projeto (2026-10-29): achou 2 bugs. O teste ia para o lado do arquivo e não para a pasta `test/` que o jest olha. E a IA chamava de "bug no código" um CPF de exemplo inválido. Com o código dos helpers importados e os valores já testados no projeto, passou de primeira
- [x] `kvasir docs update` no projeto (2026-10-29): mandava cada documento documentar todos os exports dos arquivos mudados (~470, até no log de decisões). A IA se perdia e copiava a seção "## Uso" do exemplo. Agora só os exports novos de verdade, no documento que já fala daquele arquivo; nos 3 documentos ela não propôs nada inventado
- [x] Validação local automática numa tarefa longa (2026-10-30, review com 7 bugs plantados): o deepseek-r1 só "confirmava" (aprovou uma revisão que perdeu 3 bugs). Agora ele refaz a tarefa e procura primeiro o que faltou, com 5 min de limite. Em 3 rodadas ele passou a ajustar e achou a divisão por zero em 2, ~20s. Ainda perde `console.log` e `await` esquecido e às vezes troca a linha (fica no item de review abaixo). Falta, opcional: o Claude com `ai.validator: "claude"`
- [x] `push` e `format` (2026-10-30; push contra um remoto de teste local, para não mexer no da empresa). O push não mostrava o que ia subir e o primeiro push não fazia `-u`. O format rodava o Prettier no projeto inteiro (255 arquivos, docs incluídos) e agora oferece só os alterados. O teste achou um bug antigo no `getChangedPaths` (o 1º caminho perdia uma letra), que afetava `test`, `release` e `format`. `undo` e `log` foram testados em 2026-10-28
- [x] Review medido de novo (2026-11-17, 9 bugs plantados, 3 rodadas): o diff inteiro num prompt achava 2-3. Agora vai em blocos de 6 linhas e acha 5-6 em toda rodada (chave no código, laço, divisão por zero, tipo de retorno, chave no log, `any`), em segundos, com 2-3 avisos falsos que o "ignorado" esconde depois. Ainda perde `await` esquecido, condição invertida e `customer` opcional. O deepseek-r1 como revisor variou de 5 a 0 (às vezes gasta todos os tokens pensando): fica o qwen

## 3. Melhorias do aprendizado

- [x] Review com veredito por achado (2026-10-31): checkbox dos avisos úteis; cada um vira exemplo, a métrica conta a maioria e a nota só guarda os úteis. Testado num projeto real: pôr esses exemplos no prompt piora o modelo local (copia o que vê), então eles ficam só gravados. O review também saiu do validador local, que trocava linhas e uma vez parou 5 min. Em 2026-11-12: um aviso do mesmo tipo que você já ignorou na mesma linha fica escondido (listado à parte; marcar como útil depois traz de volta), sem mexer no prompt
- [x] "Por quê?" opcional ao rejeitar uma sugestão (2026-11-12): commit e branch recusados, avisos ignorados no review (uma pergunta para todos) e review sem avisos de que você discorda. Enter pula. O motivo vai para o exemplo (`reason`) e para o feedback (`(motivo: …)`), e o `learn` usa como a evidência mais forte. O branch passou a gravar feedback também (`feedback/branches.md`), que o `learn` lê
- [x] `learn` automático (2026-11-17): vira sugestão proativa depois de 15 vereditos novos (fim do `commit` e do `review`, `start`) e passou do Claude pelo clipboard para a IA local (tarefa `learn`, nunca a nuvem). Mostra só o diff do perfil e salva com a sua aprovação. O teste achou um dado confuso: a linha de feedback do review citava o aviso útil sem dizer que era útil, e o modelo escreveu que você ignora aquele tipo de aviso. Com "útil:" na linha, o erro sumiu nas 2 rodadas
- [x] Preferências por projeto (2026-11-17): cada projeto tem o seu perfil (`~/.kvasir/profiles/<projeto>.md`) e o `profile.md` geral só guarda o que se repete em 2+ projetos. O feedback grava o projeto, o `learn` aprende só com o do projeto atual e o router injeta o geral + o do projeto. Testado com 2 projetos de estilos opostos (português sem prefixo × inglês conventional): cada um ficou com o seu e o idioma não vazou para o geral. O teste levou o `learn` para o deepseek-r1 (o qwen repetia em loop ou anotava o estilo recusado) e a responder só a lista de preferências

## 4. `kvasir deploy` (plano aprovado em 2026-11-20; um PR por parte)

Detecta o tipo de projeto sozinho, mostra o comando exato e nada sobe sem confirmação. O login é sempre do desenvolvedor (`eas login` / `vercel login`): o Kvasir nunca toca em credencial.

- [x] Parte 1, preparação (2026-11-20): sem IA. Expo: EAS CLI e login (a mesma checagem do `doctor`), `eas.json` (perfis e canais, inclusive herdados por `extends`), `expo-updates`, git limpo. Web: script `build`, Vercel CLI/login/projeto ligado, script `deploy`. Lista o que dá para fazer e o que falta, e oferece instalar o CLI que falta. Testado no projeto Expo real (tudo pronto) e em 6 projetos falsos (sem `eas.json`, `eas.json` inválido, `extends`, Next, Vite com `vercel.json`, nada para publicar)
- [x] Parte 2, mobile (2026-11-23): escolhe uma ação pronta. **OTA:** canal do `eas.json`; pergunta ao EAS o último build terminado do canal (`eas build:list --json`) e compara com o commit dele: pasta `android/`/`ios/` ou `app.json`/`app.config` mudou → avisa que precisa de build; dependência mudou → lista para você conferir. A IA local (tarefa `deploy`) escreve a mensagem a partir dos commits desde o build e das suas mensagens anteriores no canal (`eas update:list`), no idioma do projeto; você aprova, edita ou recusa (vira exemplo e feedback). SDK 55+ pede o `--environment`. Produção pede uma confirmação a mais. **Build:** plataforma e perfil (os de loja primeiro); depois oferece baixar o arquivo para a pasta Downloads (você mesmo sobe na loja) ou, se o `eas.json` tiver `submit`, o envio. **Baixar arquivo:** escolhe entre os últimos builds terminados da plataforma (os expirados aparecem marcados). **Submit:** só aparece com `submit` no `eas.json`; `--latest` com o perfil de submit. Testado no projeto Expo real com um `eas` falso que bloqueia publicar: achou as mudanças nativas desde o build do canal `development` e "nada nativo" no `production`. A mensagem saía genérica ("correções e melhorias") e em português para commits em inglês: o prompt passou a pedir as 1-2 mudanças com nome e o idioma veio a ser dito explicitamente
- [x] Parte 3, web (2026-11-30): escolhe uma ação pronta. **Build:** `npm run build` com a saída na tela. **Vercel:** preview ou produção; produção avisa quando a branch não é a main e pede uma confirmação a mais; oferece o build local antes (pega o erro sem gastar um deploy); projeto já ligado (`.vercel/project.json`) devolve o link publicado, projeto sem link deixa o CLI perguntar time e nome no terminal. **Script:** `npm run deploy` mostrando o que o script faz. Cada publicação vira nota no knowledge. Testado com um `vercel` falso e uma home isolada: produção com link, build quebrado (para antes da Vercel), projeto sem link, script próprio e recusa na confirmação extra
- [x] Integrações (2026-11-30): depois do release (e do push), o Kvasir oferece "Publicar a vX.Y.Z agora (kvasir deploy)?" como sugestão proativa `deploy-after-release`, que nunca vira automática. Só aparece em projeto que publica algo (Expo, framework web, script `deploy` ou projeto da Vercel), não numa lib que só tem `build`. A linha fixa `eas update --branch production …` que o release imprimia saiu. Cada publicação do deploy já vira nota no knowledge (`noteDeploy`). Testado em repos descartáveis com remoto local: lib (sem oferta), Expo "Agora não" e Expo "Sim" (abre o deploy)

## 5. AI Router v3: chefe, equipe e juiz (aprovado em 2026-11-25; um PR por parte)

**Objetivo:** você escreve a demanda uma vez; o Kvasir divide, manda cada parte para a IA que faz melhor, valida com a IA mais forte disponível e entrega pronto para você aprovar. Sem copiar e colar, sem API obrigatória.

**Regras que não mudam:**
- Tudo funciona só com o Ollama (grátis, open source). Gemini CLI, Groq, Claude Code e Gemini API são extras opcionais, detectados com `commandExists`, login ou chave. Se faltar, a cadeia pula com o motivo no log, sem erro.
- Sem SDK da Anthropic e sem chave de API obrigatória.
- Tarefas com `CLOUD_MAP = []` (`ask`, `guard`, `architect`) nunca saem da máquina, nem para o juiz. O `learn` não usa IA (2026-12-18).
- Local primeiro é o padrão da tabela; a nuvem só vai na frente se você escrever. Tudo que não é Ollama pede o consentimento de nuvem (`ai.cloud`).
- Nada roda sem a sua aprovação final.

- [x] Bug do modelo sem tag (2026-12-28): `qwen2.5-coder` pegava o que o Ollama lista primeiro (o último baixado), então baixar o `:14b` trocava o modelo de todas as tarefas. Agora: nome exato → `:latest` (como o próprio Ollama) → a maior versão instalada. O `:latest` vem antes do maior porque o 14b não ganhou do 7b na medição e é ~7x mais lento: trocar de modelo é escolha sua (`kvasir agents set`), não efeito de um download
- [x] Antes da parte 3: medir o `learn` e o review com o `qwen2.5-coder:14b` (2026-12-18, problemas conhecidos #23 e #24). **`learn`:** no fluxo real inverteu o escopo em 3 de 4 rodadas; o deepseek-r1 também erra. Resolvido sem modelo: o `learn` passou a usar os seus motivos com as suas palavras e uma lista para marcar. **Review:** 6-7 de 9 contra 6 de 9 do 7b, trocando bugs de estilo por bugs de lógica, com mais avisos falsos e ~30s contra ~4s; fica o 7b. Para a tabela `ai.routes`: o 14b não vira padrão de nada; o review depende do juiz. **Atenção:** com o 14b instalado, o nome sem tag `qwen2.5-coder` cai nele em todas as tarefas (o bug acima), então a parte 1 precisa decidir se "sem tag" quer dizer o maior ou o `:latest`
- [x] Parte 1, fornecedores atrás de uma interface (2026-12-28, sem mudar o comportamento): `src/ai/providers/` com `available()`, `ready()` e `call()` por fornecedor (Ollama, Gemini, Groq) e um registro que o router, `models`, `keys` e `doctor` usam. Testado com a rede simulada, versão antiga × nova em 14 cenários (fallback, 429, nuvem desligada, `guard` só local, modelos trocados): as chamadas são idênticas, fora o bug acima. Os nomes `gemini-cli` e `claude-code` entram no `ProviderName` na parte 2, junto com o código deles
- [ ] Parte 2, `gemini-cli` e `claude-code`: prompt pelo stdin (o `cmd /c` corta a linha em ~8 mil caracteres; pede um helper assíncrono com stdin em `@utils/process`), pasta temporária vazia, sem ferramentas, saída em JSON. Claude Code com `--model` (haiku / sonnet / opus) para escolher o nível. Antes: instalar e conferir as flags nas versões reais (sem isolamento, o fornecedor fica de fora) e a cota do login Google. Exceção a resolver: a pesquisa (`research`) pelo Gemini CLI precisa da busca na web, então lá só a busca fica ligada, nunca ferramenta de arquivo ou shell
- [ ] Parte 3, tabela `ai.routes` por tarefa, com fallback em cadeia: sem tabela vale o MODEL_MAP + CLOUD_MAP de hoje; substitui o `agents.<nome>.models` (que continua sendo lido). Padrões sugeridos: pesquisa → `gemini-cli`; código difícil → `claude-code` (opus); código comum → `qwen2.5-coder:14b` → `claude-code` (sonnet); texto simples → Ollama; resposta rápida → `groq`. Cota acabou (429 ou aviso do CLI) → pausa aquele fornecedor e cai para o próximo. Tarefa nova `research` (pesquisa). A tabela define a ordem; o desempenho medido só reordena fornecedores vizinhos do mesmo tipo. `kvasir models` mostra a tabela, quem está pronto, e edita
- [ ] Parte 4, `stats` por fornecedor e por modelo exato (Sonnet × Opus, qwen 7b × 14b): aprovação, chamadas, falhas, tempo, tokens, custo e quanto você economizou em relação a usar só o modelo mais caro. Custo honesto: Ollama R$ 0 + tempo; Groq e Gemini R$ 0 dentro da cota; Claude Code o "equivalente em US$" quando o CLI informar. A economia usa uma tabela de preço por token editável no `config.json` (preço muda; não fica preso no código)
- [ ] Parte 5, chefe + equipe + juiz:
  1. Chefe: tarefa nova `plan` recebe uma demanda livre e divide em subtarefas tipadas (as `AiTask` que existem)
  2. Equipe: cada subtarefa vai pelo `ai.routes`
  3. Juiz: o validador vira o fornecedor mais forte disponível (Claude Code se instalado e com nuvem permitida, senão o melhor local), configurável em `ai.judge`. Recebe só o resultado + um resumo do pedido, nunca o material bruto (arquivos inteiros, contexto do RAG); em tarefa de código, o trecho que o resultado muda faz parte do resultado
  4. Reprovou: volta com o motivo do juiz, no máximo 2 tentativas; depois sobe para o próximo da lista
  5. Pula o juiz quando o modelo já provou que acerta (5+ avaliações, 80%+), como hoje

## 6. Produto e infra (para o seu uso)

- [ ] `kvasir setup`: instalador que detecta Node, Git e Ollama, baixa os modelos que faltam e cria o `~/.kvasir`
- [ ] `~/.kvasir` sincronizado entre PCs (Windows ↔ Mac; primeiro por pasta sincronizada)
- [ ] Integração com o task manager da empresa (API própria)

O que é para outras pessoas usarem foi para o bloco 10 e só começa quando o projeto estiver consolidado.

## 7. Kvasir Desktop (detalhes em `ideas/backlog.md`, bloco 11)

- Robozinho sempre no topo, arrastável, ativado por clique ou pela voz ("Kvasir")
- **A posição dele define o que ele olha:** num canto fica quieto; arrastado para cima de uma janela, gruda nela e acompanha só aquela janela; arrastado para o topo da tela, cresce e olha a tela inteira
- Só depois do CLI estável
- **Medidor de uso** (depois do AI Router v3): janelinha sempre no topo lendo `metrics/calls.jsonl` e `metrics/board.json`: uso de hoje por modelo, o que está rodando agora, economia, e aviso quando estiver gastando muito Claude ou Gemini. Mostra só o que o Kvasir gastou, não a % do plano (os sites não liberam isso)

## 8. Auto-melhoria e plugins (`ideas/backlog.md`, bloco 12)

- O Kvasir analisa o próprio uso e propõe patches no próprio código, sempre em branch `chore/self-improve-*`, com build, testes e rollback
- `kvasir plugin install | create` em `~/.kvasir/plugins/`

## 9. Treino com os seus exemplos (fim do roadmap)

- Fine-tuning de um modelo local com `~/.kvasir/examples/`, só quando houver dado suficiente. Antes disso: modelos maiores + exemplos no prompt (já existe)

## 10. Quando o projeto tiver público (decidido em 2026-11-30)

**Gatilho:** o CLI consolidado (blocos 4 e 5 fechados e usado no dia a dia sem surpresa) **e** pelo menos 5 estrelas no GitHub. Antes disso, nada daqui começa.

- [ ] README e guia de instalação para outras pessoas; publicar no npm
- [ ] Servidor pessoal de IA 24h + Tailscale (acesso de qualquer lugar)
- [ ] Extensão do VS Code
- [ ] Integração com o GitHub Actions
- [ ] Open source + B2B (personas por empresa), sync na nuvem pago

---

## Já feito (resumo)

- Core: `init`, `commit`, `branch`, `doc`, `doc --code`, `models`, `fix`, `review`, `knowledge`, `learn`, `task`, `start`, menu e linguagem natural
- Módulos: `guard`, `pr`, `daily`, `release`, `doctor`, `test`, `watch`, `stats`, `docs update`, `proactive`, `agents` (time de agentes + Agent Board)
- AI Router v2: ranking por desempenho medido, fallback nuvem → Ollama, Gemini e Groq opcionais, validação do Claude só enquanto o modelo não provou que acerta (pode pular)
- OmniContext (RAG local) com `index` / `ask`, usado pelos prompts que se beneficiam
- Aprendizado pelos exemplos do próprio desenvolvedor (commits do git, aprovações e edições), medido no `stats`
- `watch` validado num projeto Expo real (erros de tipo, testes falhando, build do Metro, modo clipboard)
