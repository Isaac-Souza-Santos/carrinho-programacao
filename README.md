# Programação do carrinho

Página para montar a programação mensal do testemunho público com carrinho:
escolher publicadores com busca, configurar quem pode em cada horário e gerar o
PDF para compartilhar.

## Dados

O repositório e o site são públicos e **não contêm nomes, locais nem horários**.
Tudo fica no navegador de quem usa (`localStorage`). Em **Configurar › Seus dados**
dá para baixar uma cópia e carregar em outro aparelho. O `.gitignore` bloqueia
esses arquivos: nunca os envie para cá.

## Arquivos

- `index.html`, `estilo.css`, `app.js`: telas
- `regras.js`: regras da programação, sem tela
- `testes.js`: `node testes.js`
- `vendor/`: jsPDF 4.2.1 e jsPDF-AutoTable 5.0.9 (licença MIT)

Não tem etapa de build: o GitHub Pages serve a branch `main` como está.
