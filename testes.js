const assert = require('node:assert/strict');
const R = require('./regras.js');
const Cofre = require('./cofre.js');

const estado = () => R.lerDados({
  turnos: [
    { id: 'a', dia: 5, horario: '08:30 - 10:30', local: 'PRAÇA', carrinho: '1', semanas: 'TODAS' },
    { id: 'b', dia: 3, horario: '14:00 - 16:00', local: 'FEIRA', carrinho: '2', semanas: '1 2' },
  ],
  pessoas: [{ nome: 'nomé  teste', pode: ['a'] }, { nome: 'NOME B', pode: ['b', 'nao-existe'] }, { nome: 'Nome Teste' }, { nome: '' }],
});

let e = estado();
assert.deepEqual(e.pessoas.map(p => p.nome), ['NOMÉ TESTE', 'NOME B'], 'limpa e tira repetidos');
assert.deepEqual(e.pessoas[1].pode, ['b']);

// janeiro/2027: 5 sextas; quartas 6 e 13
let mes = R.acertarMes(e, '2027-01');
assert.deepEqual(mes.linhas.map(l => R.rotuloData(l.data)), ['1/jan - SEXTA', '6/jan - QUARTA', '8/jan - SEXTA',
  '13/jan - QUARTA', '15/jan - SEXTA', '22/jan - SEXTA', '29/jan - SEXTA']);
assert.equal(R.acertarMes(e, '2027-01').linhas.length, 7, 'acertar de novo não duplica');

// mudança nos horários: atualiza vazias, preserva escaladas e editadas, respeita apagadas
mes.linhas[1].p[0] = 'NOME B';
mes.linhas[2].horario = '09:00 - 11:00'; mes.linhas[2].editada = true;
mes.apagadas.push(mes.linhas.pop().origem);
e.turnos[0].horario = '07:00 - 08:30'; e.turnos[1].semanas = 'NENHUMA';
mes = R.acertarMes(e, '2027-01');
assert.deepEqual(mes.linhas.map(l => `${l.data.slice(8)} ${l.horario.slice(0, 5)} ${l.p[0]}`),
  ['01 07:00 ', '06 14:00 NOME B', '08 09:00 ', '15 07:00 ', '22 07:00 ']);

// listas e busca
e = estado();
const sexta = R.acertarMes(e, '2027-01').linhas[0];
assert.deepEqual(R.separarPessoas(e, sexta), { podem: ['NOMÉ TESTE'], outros: ['NOME B'] });
e.pessoas[1].pode.push('a');
assert.deepEqual(R.separarPessoas(e, sexta).podem, ['NOME B', 'NOMÉ TESTE'], 'configuração reflete na hora');
assert.deepEqual(R.buscar(['BRENO', 'JOÃO CARMO', 'CARMEM'], 'joao'), ['JOÃO CARMO']);
assert.deepEqual(R.buscar(['OSCAR', 'JOÃO CARMO', 'CARMEM'], 'car'), ['JOÃO CARMO', 'CARMEM', 'OSCAR']);

// conflito: mesma pessoa no mesmo dia e horário
const linha = (id, p, horario = 'x') => ({ id, data: '2027-01-01', horario, p });
assert.deepEqual([...R.conflitos([linha(1, ['NOME B', '', '']), linha(2, ['', 'NOME B', '']), linha(3, ['NOME B', '', ''], 'y')]).keys()], [1, 2]);

// arquivo de dados: ida e volta, e recusa do que não é
assert.deepEqual(R.lerDados(JSON.parse(JSON.stringify(e))), e);
for (const ruim of [null, [], {}, { turnos: 1, pessoas: [] }]) assert.throws(() => R.lerDados(ruim));
assert.deepEqual(R.lerDados({ turnos: [], pessoas: [], meses: { 'x': { linhas: [] }, '2027-13': { linhas: [] } } }).meses, {});

// cofre: abre com a senha certa, não abre com outra, não deixa nome à mostra
(async () => {
  const cofre = await Cofre.trancar(e, 'uma frase de teste ç');
  assert.deepEqual(await Cofre.abrir(cofre, ' uma frase de teste ç '), e);
  assert.equal(await Cofre.abrir(cofre, 'uma frase de teste c'), null);
  assert.equal(await Cofre.abrir({ ...cofre, dados: `AAAA${cofre.dados.slice(4)}` }, 'uma frase de teste ç'), null, 'arquivo mexido');
  assert.ok(!JSON.stringify(cofre).includes('NOM'));
  assert.notEqual((await Cofre.trancar(e, 'uma frase de teste ç')).dados, cofre.dados, 'nunca repete');
  console.log('testes ok');
})();
