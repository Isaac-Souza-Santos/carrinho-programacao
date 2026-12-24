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

// período e dias
{
  const p = estado();
  p.turnos.push({ id: 'c', dia: 0, horario: '', local: '', carrinho: '', semanas: 'TODAS' }); // sem horário não gera saída
  const datas = k => R.acertarMes(p, k).linhas.map(l => l.data.slice(5));
  assert.deepEqual(R.periodo(p, '2027-02'), { de: '2027-02-01', ate: '2027-02-28', inteiro: true });
  datas('2027-01'); datas('2027-02');
  R.mudarPeriodo(p, '2027-01', '2027-01-15', '2027-02-10');
  assert.deepEqual(datas('2027-01'), ['01-15', '01-22', '01-29', '02-03', '02-05', '02-10'], 'passa de um mês para o outro');
  assert.equal(R.periodo(p, '2027-02').de, '2027-02-11', 'fevereiro começa depois');
  assert.deepEqual(datas('2027-02'), ['02-12', '02-19', '02-26']);
  assert.deepEqual(R.lerDados(JSON.parse(JSON.stringify(p))), p, 'período vai junto na cópia');
  p.meses['2027-02'].linhas[0].p[0] = 'NOME B';
  assert.match(R.problemaNoPeriodo(p, '2027-01', '2027-01-15', '2027-02-12'), /Fevereiro/);
  assert.match(R.problemaNoPeriodo(p, '2027-01', '2027-01-15', '2027-01-10'), /depois/);
  assert.match(R.problemaNoPeriodo(p, '2027-01', '2027-03-01', '2027-03-10'), /Janeiro/);
  assert.match(R.problemaNoPeriodo(p, '2027-01', '', '2027-03-10'), /duas datas/);
  assert.equal(R.problemaNoPeriodo(p, '2027-01', '2027-01-15', '2027-02-11'), '');
  R.mudarPeriodo(p, '2027-01', '', '');
  assert.equal(datas('2027-01').length, 7);
  assert.equal(datas('2027-02').length, 6);

  R.tirarDia(p, '2027-01', '2027-01-08');
  assert.ok(!datas('2027-01').includes('01-08'), 'dia tirado não volta sozinho');
  assert.equal(R.porDia(p, '2027-01', '2027-01-08'), null);
  assert.equal(datas('2027-01').length, 7);
  assert.equal(R.porDia(p, '2027-01', '2027-01-10').data, '2027-01-10', 'dia sem horário cadastrado: saída em branco');
  assert.ok(datas('2027-01').includes('01-10'));
  const movida = p.meses['2027-01'].linhas[0]; // 1/jan levada para o dia 11
  Object.assign(movida, { data: '2027-01-11', editada: true });
  R.tirarDia(p, '2027-01', '2027-01-11');
  assert.ok(!datas('2027-01').includes('01-01'), 'saída movida e tirada não renasce no dia de origem');
}

// designações mecânicas
{
  const { mec } = R.lerDados({ turnos: [], pessoas: [] });
  const nov = R.periodoDasDesignacoes(mec, '2026-11');
  assert.deepEqual(nov, { de: '2026-11-01', ate: '2026-12-31' });
  R.acertarReunioes(mec, nov);
  R.acertarReunioes(mec, nov);
  let lista = R.reunioesEntre(mec, nov);
  assert.equal(lista.length, 18, 'domingos e quintas, sem duplicar');
  const [domingo, quinta] = lista;
  assert.equal(R.funcoesDaReuniao(mec, domingo).length, 8);
  assert.equal(R.funcoesDaReuniao(mec, quinta).length, 6, 'quinta não tem presidente nem leitor');
  domingo.p = { leitor: ['NOME A'], microfone: ['NOME B', 'NOMÉ B'], palco: ['NOME A'] };
  assert.deepEqual(R.repetidosNoDia(mec, domingo).map(x => x.funcoes),
    [['Leitor', 'Palco'], ['Microfone volante', 'Microfone volante']], 'alerta em funções diferentes e na mesma');
  domingo.nota = 'VISITA';
  assert.deepEqual(R.repetidosNoDia(mec, domingo).map(x => x.nome), ['NOMÉ B'], 'aviso no lugar do leitor');
  assert.deepEqual(R.repetidosNoDia(mec, quinta), []);

  // quarta e sábado a partir de janeiro: quem já estava designado vai junto e novembro não muda
  const jan = R.periodoDasDesignacoes(mec, '2027-01');
  R.acertarReunioes(mec, jan);
  const datasDe = p => { R.acertarReunioes(mec, p); return R.reunioesEntre(mec, p).map(r => r.data); };
  const antes = datasDe(nov);
  const em = d => mec.reunioes.find(r => r.data === d);
  em('2027-01-07').p = { palco: ['NOME A'] };
  em('2027-01-10').p = { leitor: ['NOME B'] };
  R.mudarDias(mec, jan.de, 3, 6);
  assert.ok(datasDe(jan).every(d => [3, 6].includes(R.diaDaSemana(d))));
  assert.equal(new Set(datasDe(jan)).size, datasDe(jan).length, 'um dia não repete');
  assert.deepEqual([em('2027-01-06').p, em('2027-01-09').p], [{ palco: ['NOME A'] }, { leitor: ['NOME B'] }]);
  assert.equal(R.funcoesDaReuniao(mec, em('2027-01-09')).length, 8, 'sábado tem presidente e leitor');
  assert.deepEqual(datasDe(nov), antes, 'novembro e dezembro continuam na quinta e domingo');
  R.mudarDias(mec, jan.de, 4, 0);
  assert.equal(mec.dias.length, 1, 'voltar atrás não deixa sobra');
  assert.deepEqual(em('2027-01-10').p, { leitor: ['NOME B'] });
  assert.deepEqual(R.lerDados({ turnos: [], pessoas: [], mec: { dias: { meio: 2, fim: 6 } } }).mec.dias, [{ desde: '', meio: 2, fim: 6 }], 'cópia antiga');

  R.mudarDias(mec, nov.de, 3, 0);
  R.acertarReunioes(mec, nov);
  assert.ok(R.reunioesEntre(mec, nov).every(r => [0, 3].includes(R.diaDaSemana(r.data))), 'dia de reunião mudou');
  lista = R.reunioesEntre(mec, nov);
  R.tirarReuniao(mec, lista[1]);
  R.mudarDataDaReuniao(mec, lista[2], '2026-11-10');
  R.acertarReunioes(mec, nov);
  const datas = R.reunioesEntre(mec, nov).map(r => r.data);
  assert.ok(!datas.includes(lista[1].data) && !datas.includes('2026-11-08') && datas.includes('2026-11-10'), 'apagada e mudada não voltam');
  assert.deepEqual(R.lerDados(JSON.parse(JSON.stringify({ turnos: [], pessoas: [], mec }))).mec, mec);
}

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
