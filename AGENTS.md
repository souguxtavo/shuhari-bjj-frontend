# AGENTS.md — Shuhari BJJ Frontend

Guia de contexto, padrões Expo SDK 58, comandos e guardrails para agentes e desenvolvedores no repositório `shuhari-bjj-frontend`.

---

## 1. Visão Geral do Projeto

O **Shuhari BJJ** é um aplicativo mobile-first de gestão para academias de Jiu-Jitsu pensado para uso rápido no tatame (poucos toques, alta legibilidade e feedback imediato).

- **Especificação completa (UI/UX, fluxos e requisitos):** `../ESPECIFICACAO_FUNCIONAL.md`
- **Backend API (repositório irmão):** `../shuhari-bjj-backend`
- **Stack:** React Native `0.88`, Expo `~58`, Expo Router `~58` (`typedRoutes: true`), React `19` (`reactCompiler: true`), TypeScript `6`

### Diretrizes de Produto e Interface
- **Princípios de design:** Minimalismo funcional · Alta legibilidade · Ações diretas (sem navegação profunda — máximo 2 a 3 toques nas tarefas diárias) · Feedback imediato (*toast*, mudança instantânea de estado, *haptics*).
- **Tema visual:** **Dark Mode como padrão** (alto contraste no tatame e economia de bateria no cronômetro), com suporte completo a **Light Mode** via tokens semânticos em `src/constants/theme.ts`.
- **Fluxos críticos mobile:**
  - Auto-cadastro via código/deep link de convite (`shuhari://join?code=XXXX`).
  - Seletor rápido de **Academia ativa** (multi-academia) e de **Dependentes** (para Responsáveis de alunos `< 16` anos; menores `< 14` anos só acessam pela conta do responsável).
  - Check-in em 1 toque no card da aula ou leitura do **QR Code fixo do tatame** + solicitação retroativa no mesmo dia.
  - Upload de fotos/vídeos comprimidos no cliente (apenas Dono/Professor) antes de enviar ao backend.
  - Pagamento Pix via QR Code + Pix Copia e Cola + anexo de comprovante com baixa imediata.
  - **Cronômetro de rólas 100% offline**, com `keep-awake` (tela ligada), precisão por timestamp absoluto (`endTime - Date.now()`), funcionamento ininterrupto com tela bloqueada/background e alertas sonoros nos últimos 5s, fim do round e fim do descanso.

---

## 2. Expo SDK 58 — Atenção às APIs Recentes

O Expo introduz mudanças entre versões de SDK. **Não confie apenas na memória de APIs antigas** antes de escrever código que use APIs do Expo, EAS ou React Native:

1. Confira a versão instalada do pacote `expo` em `package.json` (atualmente SDK `58`).
2. Consulte a documentação versionada correspondente: `https://docs.expo.dev/versions/v58.0.0/` (ou `https://docs.expo.dev/versions/latest/`).
3. Em caso de dúvida sobre módulos/config plugins, consulte `https://docs.expo.dev/llms.txt`.

---

## 3. Comandos Principais

### Desenvolvimento Local
```bash
# Instalar dependências do projeto
npm install

# Instalar novos pacotes compatíveis com o Expo SDK atual (SEMPRE use expo install)
npx expo install <pacote>

# Iniciar o servidor Metro / Expo
npx expo start

# Abrir diretamente por plataforma
npm run android
npm run ios
npm run web
```

### Qualidade e Diagnóstico (obrigatório antes de concluir tarefas)
```bash
# Lint
npx expo lint

# Typecheck TypeScript
npx tsc --noEmit

# Diagnóstico de dependências e configuração Expo
npx expo-doctor

# Corrigir versões incompatíveis de pacotes Expo
npx expo install --fix
```

### Docker
```bash
# Subir todo o ecossistema (MySQL + MinIO + Backend + Frontend) a partir de C:\repos\shuhari
cd ..
docker compose up --build

# Subir apenas o container do frontend dentro deste repositório
cp .env.example .env
docker compose up --build

# Ver logs do Metro/Expo no container
docker compose logs -f frontend
```
> **Dica para testar no celular físico via Docker:** defina `REACT_NATIVE_PACKAGER_HOSTNAME=<IP_DA_SUA_MAQUINA>` e `EXPO_PUBLIC_API_URL=http://<IP_DA_SUA_MAQUINA>:8080/api` no arquivo `.env`.

### Builds Nativos (EAS)
```bash
npx eas-cli@latest build --profile development
```
> Módulos nativos (câmera QR, áudio em background, compressão de vídeo, keep-awake) exigem **Development Build** (`npx expo run:android|ios` ou EAS Build) quando não estiverem incluídos no Expo Go.

---

## 4. Estrutura do Repositório

```text
shuhari-bjj-frontend/
├── AGENTS.md                   # Este arquivo (contexto e regras para agentes)
├── README.md                   # Guia rápido do repositório
├── Dockerfile                  # Container Node 22 para Expo dev server
├── docker-compose.yml          # Execução isolada do frontend em Docker
├── .dockerignore               # Exclusões de build Docker
├── .env.example                # Variáveis EXPO_PUBLIC_* de referência
├── app.json                    # Configuração Expo (scheme: shuhari, splash, plugins)
├── package.json                # Dependências e scripts
├── tsconfig.json               # TypeScript strict + path aliases (@/*)
├── assets/                     # Ícones do app, splash e favicon
└── src/
    ├── app/                    # APENAS rotas/telas Expo Router (_layout.tsx e páginas)
    │   ├── _layout.tsx         # Root layout (ThemeProvider, SafeAreaProvider, Stack)
    │   └── index.tsx           # Tela inicial (ponto de entrada)
    ├── components/             # Componentes reutilizáveis (BeltBadge, ClassCard, PixSheet, etc.)
    ├── constants/
    │   └── theme.ts            # Tokens semânticos Dark/Light, BeltColors, Spacing, Radius
    ├── hooks/                  # Hooks reutilizáveis (useTheme, useColorScheme, timer, etc.)
    ├── services/               # Cliente HTTP (API), auth storage, compressão de mídia (a criar)
    ├── stores/                 # Estado global (sessão, academia ativa, dependente, cronômetro) (a criar)
    └── types/                  # Tipos/DTOs compartilhados com a API (a criar)
```

---

## 5. O Que NÃO Fazer

- **NÃO coloque componentes, hooks, serviços ou helpers dentro de `src/app/`.** Tudo em `src/app/` é interpretado como rota pelo Expo Router.
- **NÃO use `npm install <pacote>` para bibliotecas Expo/React Native nativas.** Use sempre `npx expo install <pacote>` para garantir versões compatíveis com o SDK 58.
- **NÃO crie nem edite manualmente as pastas `ios/` ou `android/`.** O projeto utiliza Continuous Native Generation (CNG): configure permissões e plugins nativos exclusivamente em `app.json`.
- **NÃO use cores hexadecimais hardcoded nas telas.** Consuma sempre os tokens semânticos de `useTheme()` (`src/constants/theme.ts`) para garantir consistência entre Dark Mode e Light Mode.
- **NÃO implemente o cronômetro de rólas apenas com `setInterval` decrementando contador em memória.** Calcule sempre a partir do timestamp real de término (`endTime - Date.now()`) para não perder tempo ao bloquear a tela ou ir para segundo plano.
- **NÃO envie fotos ou vídeos brutos da câmera diretamente para a API.** Aplique compressão antes do upload conforme limites do `ESPECIFICACAO_FUNCIONAL.md` (RNF03).
- **NÃO armazene JWT/Refresh Token em `AsyncStorage` sem criptografia.** Use armazenamento seguro (`expo-secure-store`) no mobile.
- **NÃO crie fluxos com navegação profunda (> 3 níveis) ou formulários extensos.** Priorize ações diretas e Bottom Sheets.
- **NÃO commite `.env`, credenciais ou chaves.** Apenas `.env.example` deve ser versionado.
- **NÃO finalize uma tarefa sem rodar `npx expo lint` e `npx tsc --noEmit`** sem erros.
