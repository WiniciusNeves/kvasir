# Kvasir: decisões técnicas

> Por que cada decisão foi tomada. Serve para não repetir discussões.
> Quando uma decisão mudar, atualize aqui (não apague; marque como **substituída**).

---

## Linguagem: Node.js + TypeScript

**Decisão:** O Kvasir é construído em Node.js + TypeScript strict.

**Por quê:** É a mesma stack dos projetos que ele atende (Next.js, RN/Expo). Zero fricção para contribuir.

---

## Comunicação com o Claude: ponte via clipboard (`clipboardy`)

**Decisão:** Em vez de chamar a API da Anthropic, o Kvasir copia o prompt para o clipboard e espera o usuário colar a resposta (`src/ai/client.ts` → `promptAI()`).

**Por quê:** A conta da empresa não tem API key programática (é OAuth no VS Code). Usar o SDK exigiria uma chave paga separada; o clipboard usa o Claude que a empresa já paga.

**Impacto:** Quando houver uma API (Gemini/Groq gratuitos ou uma chave pessoal), basta trocar `src/ai/`. Os módulos não mudam.

> **Substituída como padrão em 2026-11-25:** quando o Claude Code está instalado, o Claude entra por ele (CLI, com o login da assinatura), sem copiar e colar. O clipboard continua como opção para quem só tem o Claude do site. Ver "AI Router v3" no fim do arquivo.

---

## Executor local: Ollama

**Decisão:** O Ollama roda localmente como executor das tarefas.

**Por quê:** É gratuito, privado (nada sai do PC), funciona offline e é rápido para tarefas simples.

**Modelos:**
- `codellama`: commit, branch
- `qwen2.5-coder`: fix, review
- `deepseek-r1`: erros complexos e arquitetura
- `llama3.2`: texto e documentação em português

---

## AI Router: orquestrador + executor + validador

**Decisão:** Todo módulo chama `askFor(task, prompt)` (`src/ai/router.ts`). O Claude escolhe o modelo entre os do `MODEL_MAP[task]`, o Ollama executa (com fallback e timeout de 30s) e o Claude valida o resultado.

**Por quê:** Um modelo grande decide e confere, e modelos locais pequenos fazem o trabalho. Assim a qualidade melhora sem custo por token.

**Custo conhecido:** São duas idas ao clipboard por chamada. Fica a reavaliar na Fase 2 do roadmap: escolha determinística por padrão e validação opcional.

---

## Comandos git: `spawnSync` em vez de `execSync`

**Decisão:** Todo comando git usa `spawnSync('git', [args])` e confere o `status` (`assertGitSuccess`): um commit recusado por hook ou um push rejeitado vira erro, não "✅".

**Por quê:** O `execSync` com string não trata flags como `--cached` do mesmo jeito no Windows. `spawnSync` com array funciona em todas as plataformas.

---

## Formato neutro: `kvasir.context.md`

**Decisão:** Um markdown neutro é a fonte da verdade, e cada IA tem um adapter.

**Por quê:** Evita lock-in. Suportar uma IA nova é só criar um adapter.

**Adapters:** `claude.ts` → `CLAUDE.md` · `copilot.ts` → `.github/copilot-instructions.md` · `cursor.ts` → `.cursor/rules`

---

## `CLAUDE.md`: cabeçalho gerado + corpo preservado

**Decisão:** O `kvasir init` escreve um cabeçalho entre `<!-- kvasir:header:start -->` e `<!-- kvasir:header:end -->`. Nas próximas execuções, só esse bloco é atualizado.

**Por quê:** O dev pode editar o corpo do `CLAUDE.md` à vontade sem o `init` apagar as mudanças.

---

## Detecção de projeto: deps para a stack, nome para a persona

**Decisão:**
- **Stack** pelas dependências: `expo` → mobile, `next` → web, `express`/`fastify` → API
- **Persona** pelo campo `match` de cada persona: se algum trecho aparece no `name` do `package.json`, ela vem sugerida no `init`

**Por quê:** O nome dos projetos de uma empresa varia, mas costuma ter um trecho em comum (a sigla da empresa). As dependências são confiáveis para a stack.

---

## Templates de `CLAUDE.md` por persona e stack, fora do repositório

**Decisão:** (revista em 2026-10-17) Templates em `~/.kvasir/templates/<persona>-mobile.md` e `<persona>-web.md`, na máquina de quem usa. O Kvasir não traz nenhum template de empresa.

**Por quê:** As regras de RN/Expo e de Next.js são muito diferentes, então continua um template por stack. Mas eles descrevem a arquitetura de uma empresa: são pessoais e não podem ir para um repositório open source.

---

## Interface em português, código em inglês

**Decisão:** As mensagens, perguntas e confirmações do Kvasir são em português. Commits, nomes de branch e código são em inglês.

**Por quê:** A interface em português reduz a fricção para o dev. Commits em inglês são o padrão do mercado (e a persona pode mudar isso).

---

## `DOC/libs/` separado de `DOC/code/`

**Decisão:** Duas pastas dentro de `DOC/`.

**Por quê:** As origens são diferentes: a doc externa (npm/GitHub) e a doc gerada a partir do próprio código.

---

## Aprendizado assíncrono e não intrusivo

**Decisão:** As aprovações e rejeições são gravadas em `~/.kvasir/feedback/` sem interromper o fluxo, e o `kvasir learn` consolida tudo no `profile.md`.

**Por quê:** Perguntar "por que rejeitou?" a cada ação seria irritante.

---

## Módulos separados por responsabilidade

**Decisão:** Uma pasta por módulo em `src/modules/`. Os arquivos de `src/cli/` são finos: só registram o comando e chamam o runner.

**Por quê:** Um bug no `commit` não afeta o `branch`, e um módulo novo é uma pasta nova sem tocar no resto.

---

## Correções determinísticas antes da IA (`kvasir fix`)

**Decisão:** Erros com correção conhecida são corrigidos por regra, sem chamar a IA. A regra usa a própria mensagem do tsc (ex.: TS6137 "Consider importing 'X' instead of '@types/X'" → troca o caminho do import). Uma regra que não muda a linha conta como "não se aplica".

**Por quê:** É mais rápido, não falha e não depende de o modelo acertar. (A primeira versão da regra do TS6137 removia `type` do import, o que não resolve o erro.)

---

## `kvasir fix` aplica sem perguntar (exceção à regra de aprovação)

**Decisão:** (2026-10-17, pedido do usuário) O `fix` corrige o arquivo do erro colado **sem confirmação**. Depois informa quantos erros iguais existem no projeto e só então pergunta se deve corrigir os outros.

**Por quê:** O erro colado é um pedido explícito de correção; a confirmação extra virava atrito. A segurança fica no backup: cada arquivo é copiado para `~/.kvasir/backups/fix/` antes da 1ª mudança, o diff abre no VS Code e `kvasir fix --undo` restaura tudo.

---

## Nenhum `shell: true`

**Decisão:** (2026-10-17) Nenhum `spawn`/`spawnSync` usa `shell: true`, `exec` ou `execSync`. No Windows, `.cmd` (`npm`, `npx`, `code`) passa por `runCommand` (`utils/process.ts`), que chama `cmd.exe /d /s /c` com os argumentos escapados. O typecheck roda o `tsc` do projeto direto pelo `node`.

**Por quê:** Desde o Node 18.20/20.12, spawnar `.cmd` sem shell lança `EINVAL`; com `shell: true` o Node concatena os argumentos sem escapar (caminhos com espaço, `&` ou aspas quebram). Escapar em um lugar só resolve as duas coisas. Também não usamos `npx tsc`: sem TypeScript instalado ele baixa um pacote não relacionado chamado `tsc`.

---

## Melhorar a IA, não contornar (princípio do backlog v2)

**Decisão:** (2026-10-17) Quando um modelo erra, melhoramos prompt, contexto e dados; não escrevemos regra fixa para compensar. Exceção: correções 100% determinísticas e comprovadas (ex.: TS6137, cuja correção vem da própria mensagem do tsc).

**Por quê:** A IA tem que aprender com o feedback. Regra fixa esconde o problema e não melhora. Exemplo: na Fase 3 o `review` ganhou regex (`<= .length`, `any`, `console.log`) porque o qwen2.5-coder dizia "nenhum problema"; na onda A as regex saíram e o prompt passou a pedir um veredito por linha, com exemplo: o mesmo modelo passou a achar o off-by-one, a chave no código e o `console.log`. As regras de segredo voltam no `guard`, onde são determinísticas por especificação.

---

## Métricas locais em JSONL

**Decisão:** (2026-10-17) Cada chamada de IA e cada veredito do usuário vão para `~/.kvasir/metrics/calls.jsonl` (uma linha JSON por evento). Falha ao gravar é ignorada.

**Por quê:** É a base do Agent Board, do `kvasir stats`, do router por desempenho e da auto-melhoria. JSONL não precisa de banco, só cresce no fim do arquivo e qualquer ferramenta lê.

---

## Knowledge: escritor único, frontmatter e índice gerado

**Decisão:** (2026-10-17) Toda escrita no `~/.kvasir/knowledge` passa por `saveNote` (`modules/knowledge/notes.ts`), que põe frontmatter (title, tags, projetos, origem, criado, atualizado) e regenera o `index.md`. Os módulos gravam notas sozinhos (`auto.ts`). Investigações e reviews só viram nota quando o usuário diz que foram úteis.

**Por quê:** O vault tem que abrir no Obsidian sem ajuste e ser a fonte do OmniContext. Um ponto único de escrita mantém o formato. Sugestão rejeitada guardada como conhecimento ensinaria errado.

---

## `guard`: regras determinísticas, IA só no duvidoso, allowlist com hash

**Decisão:** (2026-10-17) O `guard` decide por regras fixas (formato das chaves, Luhn, dígito verificador de CPF/CNPJ, nomes de arquivo). A IA só avalia strings aleatórias que nenhuma regra reconheceu. O `.kvasirignore` gerado guarda `hash:<sha256>` do valor, nunca o valor.

**Por quê:** É uma barreira de segurança: tem que ser previsível e funcionar com o Ollama desligado. Isso não contradiz "não contornar a IA", porque aqui a regra é a especificação, não um remendo para um modelo que errou. O hash existe porque o `.kvasirignore` costuma ser commitado: na primeira versão ele gravava a chave em texto e vazava o próprio segredo.

---

## `daily` usa o modelo local direto (`askLocal`)

**Decisão:** (2026-10-17) O resumo da daily não passa pelo Claude (sem orquestração nem validação via clipboard).

**Por quê:** É um texto curto de baixo risco que o usuário lê antes de copiar; duas idas ao Claude para isso seriam desperdício de token e de tempo ("zero token desperdiçado"). Comandos que mexem em código ou em conteúdo que vai para outras pessoas sem revisão continuam com `askFor`.

---

## Prompt de "reescrever item a item" em vez de "resumir com exemplo"

**Decisão:** (2026-10-17) Quando a IA transforma uma lista conhecida (mudanças de uma versão) em texto para pessoas, ela recebe só os itens relevantes, numerados, e a ordem de devolver exatamente um item por entrada.

**Por quê:** Testando as notas do `release`, "resuma o CHANGELOG" com um exemplo concreto fez o llama3.2 copiar o conteúdo do exemplo ("extrato") e inventar itens. Reescrever item a item não deixa espaço para invenção. Comparando os dois modelos nessa tarefa, o qwen2.5-coder escreveu melhor (sem jargão), então ele vem primeiro no `MODEL_MAP.release`.

---

## `test`: quem valida é o executor de testes

**Decisão:** (2026-10-17) O `kvasir test` gera e corrige com o modelo local (`askLocal`) e valida rodando o teste, sem passar pelo Claude. O usuário aprova o arquivo antes de salvar. Se a falha mostra um bug real no código, o teste não é "consertado" para passar.

**Por quê:** Rodar o teste é um validador objetivo, melhor que uma segunda IA opinando, e evita várias idas ao Claude por arquivo. Fatos que o modelo errava foram parar no prompt como dado: a linha de import exata (ele escrevia `import x from` para export nomeado e depois acusava um "bug" falso no código) e "só valores que o tipo aceita" (ele testava `null` num `number[]`).

---

## A persona manda nas convenções de branch e commit

**Decisão:** (2026-10-17) Prefixos de branch (com a descrição de cada um), idioma da branch e idioma do commit vêm da persona do projeto (`kvasir.context.md` + `~/.kvasir/personas/`). O código não tem mais a lista de prefixos fixa (o `adapters/claude.ts` também carrega a persona pelo `personaLoader`).

**Por quê:** Era a regra do CLAUDE.md ("não deixe regras de persona no código") e é o que permite o produto B2B (persona por empresa). Testando uma persona em português, o qwen2.5-coder ainda escreve parte das branches em inglês (2 de 3 saíram em português); o "Editar" resolve e a rejeição fica nas métricas para o router escolher melhor no futuro.

---

## Nuvem opt-in, chaves só no ambiente, `guard` sempre local

**Decisão:** (2026-10-17; ordem invertida em 2026-10-28, ver "Local primeiro") Gemini Flash e Groq entram no router só quando há chave em variável de ambiente **e** o usuário autorizou o envio (`ai.cloud`, perguntado uma vez). O `guard` nunca vai para a nuvem e o `architect` fica no deepseek-r1 local. Qualquer falha cai para o próximo candidato, terminando no Ollama.

**Por quê:** Prompts levam código da empresa (fintech): sair da máquina precisa ser escolha explícita. Chave em variável de ambiente não vai para o repositório (o projeto é open source: cada pessoa usa a própria chave) nem para o `config.json`, que é fácil de sincronizar ou compartilhar sem querer. O fallback para o Ollama também cobre o fim do limite grátis (429) sem custo. Com isso, o `daily` (decisão anterior de usar `askLocal`) passa a ir para o Gemini quando a nuvem está permitida: continua sem idas ao Claude.

---

## Open source: nada pessoal ou de empresa no repositório

**Decisão:** (2026-10-17) O Kvasir traz só a persona `default` (neutra). Personas de empresa, templates de `CLAUDE.md`, `profile.md`, métricas, knowledge e chaves ficam em `~/.kvasir` / variáveis de ambiente, na máquina de cada pessoa. Exemplos em código e docs usam nomes genéricos.

**Por quê:** O projeto é open source. A persona e os templates que existiam no código descreviam a empresa do autor; o perfil é pessoal. Eles foram movidos para o `~/.kvasir` do autor e saíram do repositório (o documento antigo de visão, cheio de nomes de projetos reais, foi para o `.gitignore`).

---

## Chaves da nuvem salvas por `kvasir keys` como variável de ambiente do usuário

**Decisão:** `kvasir keys set` pede a chave (entrada oculta), testa na API e grava como variável de ambiente do usuário (`setx` no Windows; bloco marcado no perfil do shell no macOS/Linux). O Kvasir lê esse valor salvo direto quando o processo ainda não tem a variável.

**Por quê:** Digitar `setx` à mão era chato e fácil de errar. Continua valendo "chave só em variável de ambiente": nada vai para o código, para o git ou para o `~/.kvasir/config.json`, e a chave nunca é mostrada. Ler o valor salvo evita ter que reabrir o terminal/VS Code.

---

## Regras da `main`: valem para todos, sem aprovação obrigatória por enquanto

**Decisão:** Ruleset `main` (2026-10-20): só por PR, as 4 checagens do CI obrigatórias, só merge commit, sem force push nem exclusão, lista de exceções vazia (vale também para o dono) e 0 aprovações. No GitHub Actions, o CI de PRs de quem contribui pela primeira vez espera a aprovação do mantenedor, e o token do CI só lê o repositório.

**Por quê:** Com um único mantenedor, exigir aprovação travaria tudo (o GitHub não deixa aprovar o próprio PR); o CI obrigatório e o merge só pelo mantenedor já protegem a `main`. Merge commit preserva os IDs citados no handoff. A aprovação do primeiro CI de quem é de fora evita que alguém use o CI para rodar código malicioso. Quando houver outra pessoa com escrita: passar para 1 aprovação (o `CODEOWNERS` já pede a revisão do mantenedor).

---

## `docs update`: o código diz o que mudou, o modelo só redige, por seção

**Decisão:** O que ficou desatualizado (nome que sumiu, nome novo não citado, script novo) é calculado pelo código e entregue ao Documentador como lista de tarefas; ele responde com seções inteiras, nunca o documento todo; propostas que apagariam texto que ele não viu são recusadas; você aprova cada arquivo vendo o diff.

**Por quê:** Medido: só com o diff, o qwen local respondeu "NADA" para documentos que citavam uma função que não existe mais. Com os fatos por documento e um exemplo do formato, acertou. Reescrever o documento inteiro não cabe no contexto de um modelo pequeno e perde texto em silêncio.

---

## Local primeiro: Ollama antes da nuvem, validação local e automática

**Decisão:** (2026-10-28) O router tenta sempre o `MODEL_MAP` (Ollama) antes da nuvem; o desempenho medido reordena dentro de cada grupo, nunca coloca a nuvem na frente. A validação padrão (`ai.validator: "local"`) é outro modelo do Ollama (deepseek-r1 → qwen2.5-coder → llama3.2, nunca o que respondeu), automática, com a resposta entre `<resposta>`; o Claude pelo clipboard virou opcional (`ai.validator: "claude"`). commit, branch e intent não passam pelo validador: o desenvolvedor aprova ou edita a linha na hora. `ai.claudeValidation` virou `ai.validation` (o antigo ainda é lido).

**Por quê:** Modelo local roda na GPU/CPU do desenvolvedor e é de graça; nem todo mundo tem conta do Claude, e copiar e colar a cada comando confundiu no teste real (o usuário não sabia onde colar, e um texto qualquer do clipboard virou a mensagem de commit). Medido no teste: o deepseek-r1 instalado ignora `think: false` e levou 46-72s (1.700-2.400 tokens de raciocínio) para confirmar uma linha de commit; sem o validador, o commit sai em ~11s.

---

## Claude valida só até o modelo provar que acerta (substituída em 2026-10-28 por "Local primeiro")

**Decisão:** O `askFor` não pergunta mais ao Claude qual modelo usar (o ranking de desempenho decide) e só pede a validação do Claude enquanto o modelo que respondeu não tem 5+ avaliações com 80%+ de aprovação naquela tarefa. `ai.claudeValidation`: `auto` (padrão), `always`, `never`.

**Por quê:** Cada `askFor` custava duas idas ao clipboard, até para uma mensagem de commit ("zero token desperdiçado"). A escolha do modelo já tem dado real (onda C). A validação continua onde ainda não há confiança, o mesmo critério das sugestões proativas: autonomia que cresce com a prova.

---

## Contexto do projeto nos prompts: opcional e sem watcher obrigatório

**Decisão:** `fix`, `watch`, `review` e `test` recebem trechos de código relacionados quando o projeto está indexado; sem índice, nada muda. O índice se atualiza sozinho (só o que mudou, no máximo a cada 30 s) na hora de buscar; `kvasir index --watch` é opcional. `rag.context: false` desliga.

**Por quê:** Modelos pequenos inventam nomes quando não veem a definição (medido: sem contexto o qwen errou `item.price` duas vezes; com a interface do outro arquivo no prompt, acertou na 1ª). Um watcher sempre ligado pesa na máquina; reindexar o que mudou na hora de usar dá o mesmo resultado sem processo extra.

---

## OmniContext: índice próprio em vez de LanceDB/Qdrant como padrão

**Decisão:** Os vetores ficam num índice próprio (int8 num arquivo, busca por força bruta), atrás de uma interface `VectorStore`. Qdrant (servidor) entra depois como opção para índice compartilhado. O `kvasir ask` é só local.

**Por quê:** Open source vive de instalação fácil. Medido nesta máquina: o LanceDB funciona, mas instala 677 MB e não tem versão para Mac Intel; Qdrant/Chroma exigem servidor (Docker/Python). O índice próprio instala 0 MB e busca 200 mil pedaços (~10 milhões de linhas) em ~145 ms. As perguntas levam trechos do código do usuário: por isso a tarefa `ask` não vai para a nuvem.

---

## `kvasir watch` corrige sem perguntar, mas só o que passa na validação

**Decisão:** Erro de código é corrigido direto (princípio do backlog), mas a correção só fica se passar em três camadas: não esconder o erro (`any`, `@ts-ignore`, comentar/apagar), não criar erro novo no projeto (typecheck inteiro antes × depois) e não quebrar o teste do arquivo. Falhou → desfaz e tenta mais uma vez contando o motivo ao modelo. O resultado da validação é o veredito do modelo nas métricas; `fix --undo` depois vale como rejeição.

**Por quê:** "O erro sumiu" não prova que foi corrigido: um modelo pequeno cala o compilador com `any` e o Kvasir aprenderia o errado. A recusa de `any`/`@ts-ignore` é checagem de qualidade da saída (o prompt pede o mesmo), não regra contornando a IA. Dizer ao modelo por que errou funciona melhor que trocar de modelo às cegas.

---

## Sugestões proativas: autonomia que cresce com a confiança

**Decisão:** Cada sugestão começa perguntando. Se você aceita quase sempre (≥ 90% em 5+ respostas), o Kvasir oferece fazer sozinho; se recusa quase sempre (≤ 20%), ele para. Ações que mexem no git nunca ficam automáticas. Uma sugestão por comando, no máximo.

**Por quê:** Fixar o que pergunta e o que faz sozinho erra para alguém: chato para quem quer velocidade, arriscado para quem quer controle. Com os dados de cada pessoa, ele ganha liberdade só onde provou que acerta. Os fatos (linhas, datas, dependências) são calculados por código, sem gastar IA.

---

## Time de agentes: dono por tarefa, cadeias de modelo continuam por tarefa

**Decisão:** Cada tarefa tem um agente dono (`ai/agents.ts`) com prompt de papel próprio; o agente pode ter os modelos trocados no `config.json`. Sem configuração, cada tarefa mantém a sua cadeia do `MODEL_MAP`.

**Por quê:** As cadeias por tarefa guardam o que já aprendemos (ex.: release com qwen primeiro inventa menos). O agente dá identidade, contexto isolado, dono único e um ponto único para trocar modelos, que é o que o backlog pede. A nuvem nunca é ligada por agente onde a tarefa proíbe (guard, architect).

---

## Escolha de modelo pelo desempenho: determinística e conservadora

**Decisão:** O router reordena os candidatos por aprovação × taxa de sucesso medidas (`ai/performance.ts`), mas só entre os que têm dados suficientes; os outros ficam na ordem padrão. Quem falhou 3 vezes seguidas nos últimos 15 min vai para o fim.

**Por quê:** É escolha por dado real (backlog bloco 6), sem gastar idas ao Claude e sem regra que contorna erro de modelo: só muda a ordem de quem tenta primeiro. Com poucos dados, um acaso (1 rejeição) mudaria o modelo; por isso o mínimo de dados e a suavização. A pausa evita esperar o timeout de um provedor fora do ar em todo comando.

---

## Ollama não vem empacotado

**Decisão:** O Ollama é um requisito externo, instalado separadamente.

**Por quê:** Funciona como o Node.js: não se empacota o runtime com o projeto. O README lista como requisito e o `kvasir models` verifica.

---

## OmniContext (RAG) dentro do Kvasir

**Decisão:** O RAG local será um módulo isolado (`src/rag/`) dentro do Kvasir, não um projeto separado. Ele entra depois do AI router.

**Por quê:** Aproveita o Ollama, o router e o `~/.kvasir/knowledge`, e deixa os outros módulos mais inteligentes. Por ser isolado, pode virar outro repositório depois sem reescrever.

---

## Node.js mínimo: 22.13

**Decisão:** (2026-10-20) `engines.node` passa de `>=18` para `>=22.13`. O projeto continua CommonJS; o commander 15 e o @inquirer/prompts 8, que só publicam ESM, são carregados pelo `require(esm)` do Node.

**Por quê:** O Node 18 (abril de 2025) e o Node 20 (abril de 2026) já saíram de suporte; 22 e 24 são as LTS mantidas. A promessa `>=18` já não era verdadeira: o `clipboardy` 5 exige Node 20. O commander 15 exige 22.12 e o @inquirer/prompts 8 exige `^22.13.0`, daí o 22.13. Migrar o Kvasir para ESM não traria nada além disso e mexeria em todos os imports e no `tsc-alias`.

**Impacto:** O CI testa o mínimo (`ubuntu-latest`, Node 22.13) além do Node 22 atual nos três sistemas. O `kvasir doctor` já compara a versão do Node com o `engines`.

---

## Pendente: Electron ou Tauri

O app desktop pode ser feito com **Tauri** (mais leve, ensina Rust) ou **Electron** (tudo em Node/TS). Decidir antes da fase do app desktop.

---

## O gosto do desenvolvedor vem de exemplos dele, não de um resumo

**Decisão:** Onde o gosto importa (commit, branch), o router coloca no prompt as respostas reais do desenvolvedor nos casos mais parecidos (`@ai/examples`): o que ele aprovou ou a versão que ele editou. No primeiro uso, os commits que ele já fez viram exemplos (`learnFromCommitHistory`, pelo `git log`). A busca é local (vetores do Ollama), com peso para os mais recentes. Cada chamada grava se levou exemplos, e o `kvasir stats` mostra a aceitação com × sem. As regras da persona continuam valendo antes dos exemplos: se o histórico contradiz a persona (ex.: commits fora do Conventional Commits), a regra ganha, e mudar a regra é decisão do desenvolvedor.

**Por quê:** O `profile.md` resume o gosto em frases, só depois de muito feedback e de rodar `kvasir learn` à mão: na prática a IA começava sem saber nada, e um "recusou" sem o porquê ensinava pouco. Modelo local copia a forma de um exemplo muito melhor do que segue uma descrição (o `docs update` já tinha mostrado isso), e um exemplo carrega tamanho, tom, escopo e idioma de uma vez. Descartados: questionário no `init` (as pessoas respondem o que acham que fazem) e fine-tuning (precisa de GPU, é lento para atualizar e não acompanha o desenvolvedor em outra máquina).

---

## Review: veredito por aviso, mas os exemplos não voltam para o prompt

**Decisão:** O `kvasir review` pergunta quais avisos foram úteis (checkbox). Cada aviso vira exemplo (`~/.kvasir/examples/review.jsonl`, caso = a linha de código, aprovado ou ignorado). A métrica conta a maioria, e o knowledge só guarda os úteis. Esses exemplos **não** entram no prompt do review. O review também não passa pelo validador local: quem confere é o desenvolvedor, aviso por aviso, como no commit e na branch.

**Por quê:** Testado (2026-10-31) num projeto real, com 7 bugs plantados, várias rodadas no mesmo diff, só qwen2.5-coder:
- Com os avisos úteis como exemplo, ele repetia só aqueles: a revisão encolheu de 4 para 2 avisos e o token no código sumiu.
- Com um aviso ignorado como exemplo ("não repita"), ele passou a repetir esse aviso em toda rodada (até em 2 linhas) e perdeu um bug real.

Modelo local copia o que vê, positivo ou negativo. O validador (deepseek-r1 refazendo a tarefa) reescrevia o review com avisos na linha errada e uma vez parou nos 5 min. Os exemplos ficam gravados para usos que não passam pelo prompt: esconder um aviso igual que já foi ignorado na mesma linha (fato do código), ou um modelo maior no futuro.

**Atualização (2026-11-12):** o aviso já ignorado agora é escondido. "Igual" = mesmo arquivo, mesmo texto da linha (o número muda quando o arquivo cresce) e mesma categoria (`[bug]`, `[segurança]`, `[estilo]`), porque o modelo reescreve a frase a cada rodada. Vale o último veredito: marcar como útil depois traz o aviso de volta. Os escondidos aparecem numa lista à parte, nada some calado. Não é regra sobre o modelo: o prompt não muda, só o que você já julgou deixa de ser perguntado de novo. Testado num repo descartável com 4 avisos (1 falso marcado como ignorado): nas 2 rodadas seguintes o falso foi escondido, com outro texto, e os 3 úteis continuaram.

---

## `learn` sem IA

**Decisão:** (2026-12-18) O `kvasir learn` não chama nenhum modelo. As preferências novas são os motivos que você escreveu ao recusar (com as suas palavras) e o que os commits aceitos têm em comum, contado pelo código. Repetições exatas viram uma só e você marca numa lista o que fica. O perfil geral recebe o que 2+ projetos dizem com as mesmas palavras. Substitui o `learn` com IA local abaixo; a tarefa `learn` saiu do router.

**Por quê:** Reescrever "recusou X porque: sem escopo" como uma preferência no positivo é justamente o que os modelos locais erram: deepseek-r1, qwen2.5-coder (7b e 14b) e llama3.2 inverteram a negação ("usa escopo") com vários prompts e formatos de dado (problema conhecido #23). Pedir só quais itens se repetem também falhou: numa lista o qwen juntou escopo com idioma e o llama juntou tudo; de dois em dois, "sim" ou "não", o qwen acertou 26 de 66 pares e o llama 49, errando justamente os repetidos. Os embeddings (`nomic-embed-text`) achavam "em português" mais parecido com "mensagem curta" do que dois jeitos de dizer "sem escopo". O seu motivo escrito já é a preferência; o que faltava era só tirar repetidos, e isso você faz num clique. Funciona igual para quem só tem o Ollama numa máquina comum, sem modelo grande e sem nada pago.

## `learn` local e oferecido sozinho

**Decisão:** (2026-11-17) O `kvasir learn` usa a IA local (tarefa `learn`, qwen2.5-coder → llama3.2) e nunca a nuvem (`CLOUD_MAP.learn = []`): o feedback e o perfil são pessoais. Ele virou uma sugestão proativa (`learn-profile`) oferecida depois de 15 vereditos novos desde o último `learn`, no fim do `commit` e do `review` e no `start`. Mesmo no modo automático, o perfil só muda com o seu "sim" depois de ver o diff.

**Por quê:** Ninguém lembrava de rodar o `learn`, então o `profile.md` ficava parado e os motivos do "Por quê?" não chegavam aos prompts. Ele ia ao Claude pelo clipboard, o que contradiz o "Local primeiro". Testado com 17 vereditos (3 com motivo): o qwen2.5-coder propôs 3 itens certos em ~18s. No 1º teste ele escreveu que você ignora avisos de "limite de laço", que era o aviso útil: a linha de feedback do review citava o aviso útil sem dizer que era útil. A correção foi no dado (`útil: …` na linha), não uma regra sobre o modelo; nas 2 rodadas seguintes o erro sumiu. 15 é o mínimo para um padrão: com menos, um ou dois vereditos reescreveriam o perfil.

**Atualização (2026-11-17, por projeto):** o `learn` passou para o deepseek-r1 primeiro (qwen2.5-coder → llama3.2 de reserva) e responde só a lista de preferências, que o código grava na seção certa. No mesmo feedback o qwen entrou em loop numa rodada e, na outra, anotou o estilo que você tinha recusado ("usa prefixo"); reescrevendo o arquivo inteiro, ele apagou a seção "Stack pessoal". O deepseek é mais lento (10-80 s), mas o `learn` é raro e não tem pressa. O feedback agora chega agrupado por tipo e escrito por extenso ("aceitou" / "recusou … porque") em vez de "REJECTED: …", que confundia a sugestão recusada com o gosto do desenvolvedor.

---

## Preferências por projeto

**Decisão:** (2026-11-17) Cada projeto tem o seu perfil, `~/.kvasir/profiles/<projeto>.md`, e o `profile.md` geral só guarda o que se repete em 2+ projetos. Cada linha de feedback grava o projeto (a pasta do comando, a mesma chave dos exemplos e do knowledge). O `learn` aprende só com os vereditos do projeto atual; o perfil geral é proposto comparando os perfis dos projetos lado a lado, não o feedback bruto. O router injeta o geral + o do projeto atual ("valem mais que as gerais"). Os vereditos antigos, sem projeto, ficam de fora: não dá para saber de qual projeto eram.

**Por quê:** Num projeto o time escreve commit em português sem prefixo, no outro em inglês com conventional commits. Um perfil único juntava os dois e mandava os dois estilos para os dois projetos. Testado com 2 projetos de estilos opostos: cada perfil ficou com o seu estilo e o idioma não entrou no geral em nenhuma das rodadas. Comparar listas curtas é o que o modelo local faz bem; pedir o perfil geral a partir do feedback de todos os projetos fez ele somar tudo. Com "mesmo com palavras diferentes" no prompt, o que se repete (commit curto) entrou em 4 de 6 rodadas; nas outras ele respondeu "nenhuma", que é o erro seguro. Os exemplos (`@ai/examples`) já eram por projeto; um projeto com menos de 3 exemplos ainda pega emprestado dos outros, porque no começo isso é melhor que nada.

---

## `kvasir deploy`: fatos do EAS, mensagem da IA, publicar só com confirmação

**Decisão:** (2026-11-23) O `deploy` do Expo publica pelo próprio `eas` (com o login do desenvolvedor), sempre mostrando o comando e pedindo confirmação, e uma a mais no canal `production`. Antes do update OTA, ele pergunta ao EAS de qual commit saiu o último build do canal e compara com o git: `android/`, `ios/`, `app.json` e `app.config.*` são nativos com certeza; dependência mudada é só listada, porque só o desenvolvedor sabe se a lib tem código nativo. A mensagem do update vem da IA local (tarefa `deploy`, executor, `groq` como nuvem opcional, igual ao commit), a partir dos commits desde o build e das mensagens anteriores dele no canal; o idioma é passado como fato. Depois do build, a primeira opção é baixar o arquivo (Downloads), não o `eas submit`: muitos desenvolvedores sobem o AAB/IPA na loja na mão, e o envio só aparece quando o `eas.json` tem `submit`. Na web (2026-11-30), o deploy na Vercel oferece o build local antes, porque um build quebrado na Vercel leva minutos para falhar e conta no plano; o link publicado só é lido quando o projeto já está ligado, porque o primeiro deploy faz perguntas no terminal e precisa dele inteiro. Depois de um release, o deploy é oferecido como sugestão proativa que nunca vira automática, e só em projeto que publica algo: um script `build` sozinho (uma lib) não conta.

**Por quê:** Um update OTA que leva JavaScript para um build com nativo diferente quebra o app no usuário; o commit do build é o único ponto de comparação confiável, e o EAS guarda ele. No teste, com 30 commits, "resuma o que o usuário ganha" deu "correções e melhorias" (inútil); pedir as 1-2 mudanças que o usuário mais nota, com o nome, deu "My Ranking pagination and medal updates". "No idioma dos commits" saiu em português para commits em inglês: o idioma agora vem do `kvasir.context.md` ou é contado nos textos dele. O teste usou um `eas` falso no PATH que repassa só as consultas e bloqueia `update`/`build`/`submit`, porque o projeto é da empresa e a confirmação final tem "sim" como padrão.

---

## Review em blocos de 6 linhas

**Decisão:** (2026-11-17) O `kvasir review` manda as linhas adicionadas ao modelo em blocos de 6 (cada bloco numera L1…L6) em vez do diff inteiro num prompt só. Continua no qwen2.5-coder.

**Por quê:** Medido com 9 bugs plantados (chave no código, laço `<=`, divisão por zero, `customer` opcional, `await` esquecido, `console.log` com a chave, condição invertida, `any`, função sem tipo de retorno), 3 rodadas cada: o diff inteiro achou 2-3; em blocos de 6, 5-6 em toda rodada, em poucos segundos. Com 4 linhas vieram mais avisos falsos, com 10 alguns bugs sumiram. Os falsos (2-3, "sem tipo de retorno" em função que tem) somem depois do primeiro "ignorado". O deepseek-r1 como revisor achou 5, 4 e 0 em 3 rodadas: na última gastou os 6000 tokens pensando e não respondeu. Ainda passam `await` esquecido, condição invertida e o `customer` opcional. É técnica de prompt (menos linhas por pergunta), não regra sobre o modelo.

---

## AI Router v3: chefe, equipe e juiz, sem API obrigatória

**Decisão:** (2026-11-25, aprovado, ainda não implementado; roadmap bloco 5) A demanda é escrita uma vez: a tarefa `plan` divide, cada subtarefa vai pela tabela `ai.routes` do `config.json` (fallback em cadeia) e um juiz (`ai.judge`, o fornecedor mais forte disponível) valida antes de você aprovar. Fornecedores: Ollama (obrigatório e suficiente), Gemini CLI (login Google), Groq (chave opcional), Claude Code (assinatura, `--model` haiku/sonnet/opus) e Gemini API por chave. O Claude Code entra pelo CLI: continua sem SDK da Anthropic e sem chave de API. Os CLIs rodam numa pasta temporária vazia, sem ferramentas, com o prompt pelo stdin. Tudo que não é Ollama pede o consentimento de nuvem, e as tarefas com `CLOUD_MAP = []` nunca usam fornecedor externo, nem como juiz. Sem tabela, o comportamento é o de hoje (local primeiro); com tabela, a ordem dela vale, e o desempenho medido só reordena fornecedores vizinhos do mesmo tipo. O juiz recebe o resultado e um resumo do pedido, não o material bruto.

**Por quê:** Gemini CLI e Claude Code dão modelos fortes sem chave paga, usando contas que o desenvolvedor já tem; "sem API obrigatória" continua valendo, e o Kvasir segue funcionando só com o Ollama para quem não tem nada disso. Agentes de linha de comando sem isolamento poderiam ler ou mexer no projeto da empresa, por isso a pasta vazia e as ferramentas desligadas (sem isso, o fornecedor fica de fora). O prompt vai pelo stdin porque o `cmd /c` do Windows corta a linha em ~8 mil caracteres. O juiz só com o resultado gasta menos cota e expõe menos código. O custo no `stats` é mostrado como é de verdade, e a economia usa uma tabela de preço editável, porque preço muda.

---

## `ollama launch claude` fica fora do Kvasir

**Decisão:** (2026-11-25) O Kvasir não usa o `ollama launch claude` (o Claude Code rodando em cima de um modelo do Ollama).

**Por quê:** Com as ferramentas desligadas, como o Kvasir exige, seria o mesmo modelo do Ollama chamado direto, só mais lento para abrir. Serve para uso manual no terminal, fora do Kvasir.

---

## Fine-tuning com os exemplos fica para o fim

**Decisão:** (2026-11-25) Treinar um modelo local com `~/.kvasir/examples/` fica para o fim do roadmap (bloco 9), só quando houver dado suficiente.

**Por quê:** Com poucos exemplos, o treino decora em vez de aprender o gosto. Antes disso, modelos maiores (a GPU de 12 GB roda um 14b inteiro) + os exemplos no prompt (já existe e é medido no `stats`) dão o ganho sem o custo de treinar.

---

## O que é para os outros espera o projeto ter público

**Decisão:** (2026-11-30) Publicar no npm, README para outras pessoas, servidor de IA 24h, extensão do VS Code, integração com o GitHub Actions e o B2B saíram do bloco 6 para o bloco 10 do roadmap, que só começa com o CLI consolidado e 5+ estrelas no GitHub. No bloco 6 ficam o `kvasir setup`, o sync do `~/.kvasir` entre PCs e o task manager da empresa, que servem ao uso próprio.

**Por quê:** Esses itens custam manutenção (versões, issues, compatibilidade) e só valem com gente usando. As estrelas são um sinal simples e medível de que alguém além do autor quer o projeto.
