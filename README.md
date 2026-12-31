<img src="icon.svg" alt="" width="72">

# Timer

Temporizador de estudo para Windows, ao estilo Pomodoro, com horas por disciplina, calendário e objetivos diários.

![Ecrã principal](docs/hoje.png)

![Plano de estudo](docs/plano.png)

## O que faz

- **Temporizador:** 25/5, 50/10, 90/20, tempos à escolha ou cronómetro livre. Continua a contar com a janela fechada, junto ao relógio do Windows, e tem um mini relógio sempre visível.
- **Estatísticas:** horas por dia, semana, mês e total, divididas por disciplina.
- **Calendário:** horário das aulas e avaliações, postos à mão ou lidos de um calendário iCal (Google, Outlook, Moodle).
- **Plano de estudo:** cola a lista da matéria, escolhe a data e os tópicos ficam divididos pelos dias, com caixas para marcar. Marca revisões 1, 7 e 30 dias depois e reorganiza o que ficar em atraso.
- **Tarefas** por disciplina, com data.
- **Motivação:** objetivo diário, dias seguidos, lembretes, medalhas e recompensas definidas por ti.
- **Modo bege e modo castanho.** Os dados ficam só no computador.

| Estatísticas | Calendário |
|---|---|
| ![Estatísticas](docs/estatisticas.png) | ![Calendário](docs/calendario.png) |

## Instalar

Descarrega o [instalador](https://site-de-apresentacao-five.vercel.app/Timer-Setup-1.1.0.exe) e abre-o. Fica no menu Iniciar e desinstala-se nas Definições do Windows.

O programa não está assinado, por isso o Windows pode avisar que não o conhece: escolhe "Mais informações" e depois "Executar mesmo assim". Precisa do WebView2, que já vem com o Windows 11; se faltar, o instalador trata disso.

Fechar a janela não fecha o programa. Para sair, clica com o botão direito no ícone junto ao relógio do Windows e escolhe "Sair".

## Desenvolvimento

Feito com [Tauri 2](https://tauri.app) (Rust) e JavaScript sem bibliotecas.

```
npm install
npm test
npx tauri dev
```

- `ui/logic.js`: regras puras (datas, sequência, leitura de iCal, sugestões), testadas em `test.js`
- `ui/app.js`: interface e temporizador
- `src-tauri/src/main.rs`: contagem em segundo plano, bandeja, notificações e gravação

Cada envio para `main` compila e testa no Windows. Publicar uma versão com a etiqueta `v*` junta-lhe o instalador.
