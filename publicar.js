/* Embaralha um arquivo de dados e publica no site. A senha é criada aqui e fica
   só em link-secreto.txt (fora do git); quem abre esse link vê os dados.
   node publicar.js carrinho-dados.json      (ou arraste o arquivo para "Publicar dados.bat")
   --novo-link: cria outra senha; o link antigo deixa de abrir a versão nova
   --sem-enviar: só grava dados.cifrado, sem commit nem push */
const fs = require('node:fs');
const path = require('node:path');
const { randomInt } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const Regras = require('./regras.js');
const Cofre = require('./cofre.js');

const SITE = 'https://isaac-souza-santos.github.io/carrinho-programacao/';
const ARQUIVO_LINK = path.join(__dirname, 'link-secreto.txt');
const args = process.argv.slice(2);
const enviar = !args.includes('--sem-enviar');
const origem = args.find(a => !a.startsWith('--'));
const sair = texto => { console.error(`\n${texto}`); process.exit(1); };
const git = (...a) => execFileSync('git', a, { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function senhaNova() {
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789'; // sem as que se confundem (i, l, o, 0, 1)
  return Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => letras[randomInt(letras.length)]).join('')).join('-');
}

/** Reusa a senha do link guardado, para o link não mudar a cada publicação. */
function senhaDoLink() {
  try {
    git('check-ignore', '-q', 'link-secreto.txt');
  } catch {
    sair('link-secreto.txt não está no .gitignore. Parei para o link não ir para o GitHub.');
  }
  if (!args.includes('--novo-link') && fs.existsSync(ARQUIVO_LINK)) {
    const achou = /#chave=([a-z0-9-]{19})\s*$/.exec(fs.readFileSync(ARQUIVO_LINK, 'utf8'));
    if (!achou) sair('link-secreto.txt está estragado. Use --novo-link para criar outro.');
    return { senha: achou[1], nova: false };
  }
  return { senha: senhaNova(), nova: true };
}

(async () => {
  if (!origem) sair('Arraste o arquivo de dados (carrinho-dados....json) para cima de "Publicar dados".');
  let dados;
  try {
    dados = Regras.lerDados(JSON.parse(fs.readFileSync(origem, 'utf8')));
  } catch (e) {
    sair(e.code === 'ENOENT' ? `Não achei o arquivo: ${origem}` : 'Este arquivo não é um arquivo de dados do carrinho.');
  }
  console.log(`${path.basename(origem)}: ${dados.pessoas.length} pessoas, ${dados.turnos.length} horários, ${Object.keys(dados.meses).length} mês(es) montado(s).\n`);
  const { senha, nova } = senhaDoLink();

  const cofre = await Cofre.trancar(dados, senha);
  if (JSON.stringify(await Cofre.abrir(cofre, senha)) !== JSON.stringify(dados)) sair('A conferência falhou. Nada foi publicado.');
  if (nova) fs.writeFileSync(ARQUIVO_LINK, `${SITE}#chave=${senha}\n`);
  fs.writeFileSync(path.join(__dirname, 'dados.cifrado'), JSON.stringify(cofre));
  if (!enviar) return console.log('\nGravado em dados.cifrado (não enviado).');

  try {
    git('add', '--', 'dados.cifrado');
    git('commit', '-q', '-m', 'Atualizar dados protegidos', '--', 'dados.cifrado');
    git('push', '-q', 'origin', 'main');
  } catch (e) {
    sair(`Embaralhei, mas não consegui enviar ao GitHub:\n${e.stderr || e.message}`);
  }
  console.log(`\nPublicado. ${nova ? 'Seu link novo está' : 'O link continua o mesmo,'} em: ${ARQUIVO_LINK}`);
  console.log('Em cerca de 1 minuto ele já abre os dados. Quem tiver o link vê tudo: não mande no grupo.');
})();
