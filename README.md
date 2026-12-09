# 🤸 Calistenia — Minha Evolução

App pessoal (PWA para celular) para acompanhar treinos de calistenia, evolução corporal e dieta.
Todos os dados ficam **só no seu aparelho** (IndexedDB). Nada vai para servidor.

## Funcionalidades

- **Treino com cronômetro**: iniciar/encerrar treino (conta o tempo total), cronômetro de execução e de descanso
  (com bipe, vibração e voz), contagem de repetições por toque, ajuste das reps e registro automático de cada série.
- **Comandos de voz** (Chrome/Android): “começar”, “parar”, “pular”, “fiz 12”, “encerrar treino”.
- **99 exercícios pré-cadastrados** com passo a passo, erros comuns, link de vídeo e **“este exercício te prepara para…”**.
  83 deles dá para fazer em casa sem barra. Você também pode cadastrar os seus.
- **Fases (Iniciante → Intermediário → Avançado)**: cada exercício tem uma meta; ao bater a meta ele fica “dominado”
  e o app sugere os próximos da trilha.
- **Montar treinos** (séries, reps/tempo, descanso), além de 3 treinos de exemplo para casa.
- **Histórico**: calendário, horas treinadas por semana, detalhes de cada treino.
- **Check-in a cada 7 dias** a partir do dia inicial: fotos (frente/lado/costas), peso, altura e medidas, cálculo de **IMC**,
  gráficos e comparação de fotos antes × depois.
- **Dieta**: diário por refeição, tabela nutricional com **~600 alimentos (TACO)** com macros e micros, metas calculadas
  (Mifflin-St Jeor), refeições prontas, alimentos próprios (a partir do rótulo), água.
- **Backup**: exportar e restaurar tudo em um arquivo `.json`.

## Rodar localmente

```bash
npm install
npm run dev
```

## Publicar (GitHub Pages)

O workflow `.github/workflows/deploy.yml` publica automaticamente a cada push na `main`.
No GitHub: **Settings → Pages → Source: GitHub Actions**.
No celular, abra o link no Chrome e toque em **⋮ → Adicionar à tela inicial**.

## Créditos

Composição de alimentos: **Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição, NEPA/UNICAMP, 2011**,
via [isaquetdiniz/taco-api](https://github.com/isaquetdiniz/taco-api) (MIT).
Valores de suplementos são médias aproximadas; confira o rótulo.

Fotos dos exercícios (início e fim do movimento): **[free-exercise-db](https://github.com/yuhonas/free-exercise-db)** (domínio público, Unlicense),
em `public/ex/`; o mapeamento fica em `src/data/fotosExercicios.ts`.
