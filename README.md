# Programação do carrinho

Página para montar a programação mensal do testemunho público com carrinho:
escolher publicadores com busca, configurar quem pode em cada horário e gerar o
PDF para compartilhar.

## Dados

O repositório e o site são públicos e **não contêm nomes, locais nem horários
legíveis**. O que é usado fica no navegador (`localStorage`). Em **Configurar › Seus dados**
dá para baixar uma cópia e carregar em outro aparelho. O `.gitignore` bloqueia
esses arquivos: nunca os envie para cá.

Para o site abrir já preenchido, `publicar.js` (ou arrastar o arquivo para
`Publicar com senha.bat`) embaralha os dados com uma senha e envia só o
`dados.cifrado` (AES-GCM, chave por PBKDF2-SHA256 com 600 mil iterações). As
versões antigas ficam no histórico do git com a senha da época: trocar a senha
não protege o que já foi publicado com a anterior.

## Arquivos

- `index.html`, `estilo.css`, `app.js`: telas
- `regras.js`: regras da programação, sem tela
- `cofre.js`: embaralhar e abrir com senha
- `publicar.js`: publicar os dados protegidos
- `testes.js`: `node testes.js`
- `vendor/`: jsPDF 4.2.1 e jsPDF-AutoTable 5.0.9 (licença MIT)

Não tem etapa de build: o GitHub Pages serve a branch `main` como está.
