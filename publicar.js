/* Embaralha um arquivo de dados com senha e publica no site.
   node publicar.js carrinho-dados.json      (ou arraste o arquivo para "Publicar com senha.bat")
   --sem-enviar: só grava dados.cifrado, sem commit nem push */
const fs = require('node:fs');
const path = require('node:path');
const { randomInt } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const Regras = require('./regras.js');
const Cofre = require('./cofre.js');

const MINIMO = 14;
const args = process.argv.slice(2);
const enviar = !args.includes('--sem-enviar');
const origem = args.find(a => !a.startsWith('--'));
const sair = texto => { console.error(`\n${texto}`); process.exit(1); };
const git = (...a) => execFileSync('git', a, { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

const linhasProntas = process.stdin.isTTY ? null : fs.readFileSync(0, 'utf8').split(/\r?\n/);
/** Lê uma linha sem mostrar o que é digitado. */
function perguntarEscondido(texto) {
  process.stdout.write(texto);
  if (linhasProntas) { console.log(); return Promise.resolve(linhasProntas.shift() ?? ''); }
  return new Promise(responder => {
    let valor = '';
    const entrada = process.stdin;
    entrada.setRawMode(true);
    entrada.setEncoding('utf8');
    entrada.resume();
    const ouvir = pedaco => {
      for (const c of pedaco) {
        if (c === '\u0003') { entrada.setRawMode(false); console.log(); process.exit(1); }
        if (c === '\r' || c === '\n') {
          entrada.setRawMode(false);
          entrada.pause();
          entrada.off('data', ouvir);
          console.log();
          return responder(valor);
        }
        if (c === '\b' || c === '\u007f') { if (valor) { valor = [...valor].slice(0, -1).join(''); process.stdout.write('\b \b'); } }
        else if (c >= ' ') { valor += c; process.stdout.write('*'); }
      }
    };
    entrada.on('data', ouvir);
  });
}

function senhaNova() {
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789'; // sem as que se confundem (i, l, o, 0, 1)
  return Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => letras[randomInt(letras.length)]).join('')).join('-');
}

(async () => {
  if (!origem) sair('Arraste o arquivo de dados (carrinho-dados....json) para cima de "Publicar com senha".');
  let dados;
  try {
    dados = Regras.lerDados(JSON.parse(fs.readFileSync(origem, 'utf8')));
  } catch (e) {
    sair(e.code === 'ENOENT' ? `Não achei o arquivo: ${origem}` : 'Este arquivo não é um arquivo de dados do carrinho.');
  }
  console.log(`${path.basename(origem)}: ${dados.pessoas.length} pessoas, ${dados.turnos.length} horários, ${Object.keys(dados.meses).length} mês(es) montado(s).\n`);
  console.log(`Crie uma senha com ${MINIMO} letras ou mais. Uma frase serve.`);
  console.log('Se apertar Enter sem digitar nada, eu crio uma senha forte.\n');

  let senha = (await perguntarEscondido('Senha: ')).normalize('NFC').trim();
  const criada = !senha;
  if (criada) {
    senha = senhaNova();
    console.log(`\nSua senha é:   ${senha}\n\nAnote agora. Ela não fica guardada em lugar nenhum.`);
  } else {
    if ([...senha].length < MINIMO || new Set(senha).size < 6) sair(`Senha fraca. O arquivo fica público, então use ${MINIMO} letras ou mais, variadas.`);
    if ((await perguntarEscondido('Repita a senha: ')).normalize('NFC').trim() !== senha) sair('As duas senhas não são iguais. Nada foi publicado.');
  }

  const cofre = await Cofre.trancar(dados, senha);
  if (JSON.stringify(await Cofre.abrir(cofre, senha)) !== JSON.stringify(dados)) sair('A conferência falhou. Nada foi publicado.');
  fs.writeFileSync(path.join(__dirname, 'dados.cifrado'), JSON.stringify(cofre));
  if (!enviar) return console.log('\nGravado em dados.cifrado (não enviado).');

  try {
    git('add', '--', 'dados.cifrado');
    git('commit', '-q', '-m', 'Atualizar dados protegidos', '--', 'dados.cifrado');
    git('push', '-q', 'origin', 'main');
  } catch (e) {
    sair(`Embaralhei, mas não consegui enviar ao GitHub:\n${e.stderr || e.message}`);
  }
  console.log('\nPublicado. Em cerca de 1 minuto o site já pede a senha:');
  console.log('https://isaac-souza-santos.github.io/carrinho-programacao/');
})();
