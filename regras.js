/* Regras da programação, sem tela. Também roda no Node (ver testes.js). */
const Regras = (() => {
  'use strict';

  const DIAS = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SABADO'];
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho',
    'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

  const novoId = () => Math.random().toString(36).slice(2, 10);
  const semAcento = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  const limparNome = t => String(t ?? '').toUpperCase().replace(/\s+/g, ' ').trim().slice(0, 60);
  const dois = n => String(n).padStart(2, '0');
  const chaveMes = (ano, mes) => `${ano}-${dois(mes)}`;
  const diaDaSemana = data => new Date(`${data}T12:00:00`).getDay();
  const ordemAlfabetica = (a, b) => semAcento(a).localeCompare(semAcento(b));

  function rotuloData(data) {
    if (!/^\d{4}-\d\d-\d\d$/.test(data)) return 'SEM DATA';
    const mes = MESES[Number(data.slice(5, 7)) - 1].slice(0, 3).toLowerCase();
    return `${Number(data.slice(8))}/${mes} - ${DIAS[diaDaSemana(data)]}`;
  }

  /** "TODAS" ou os números das semanas ("1 2" = 1ª e 2ª vez daquele dia no mês). */
  const valeNaSemana = (semanas, n) => /TODAS/i.test(semanas) || semanas.includes(String(n));

  function somarDias(data, n) {
    const d = new Date(`${data}T12:00:00`);
    d.setDate(d.getDate() + n);
    return `${chaveMes(d.getFullYear(), d.getMonth() + 1)}-${dois(d.getDate())}`;
  }

  function mesVizinho(chave, n) {
    const [ano, mes] = chave.split('-').map(Number);
    const d = new Date(ano, mes - 1 + n, 1);
    return chaveMes(d.getFullYear(), d.getMonth() + 1);
  }

  /**
   * Primeiro e último dia da programação. Sem período escolhido é o mês inteiro,
   * menos os dias que a programação vizinha já pegou.
   */
  function periodo(estado, chave) {
    const primeiro = `${chave}-01`;
    const ultimo = somarDias(`${mesVizinho(chave, 1)}-01`, -1);
    const { de, ate } = estado.meses[chave] ?? {};
    const anterior = estado.meses[mesVizinho(chave, -1)]?.ate;
    const seguinte = estado.meses[mesVizinho(chave, 1)]?.de;
    const p = {
      de: de || (anterior >= primeiro ? somarDias(anterior, 1) : primeiro),
      ate: ate || (seguinte && seguinte <= ultimo ? somarDias(seguinte, -1) : ultimo),
    };
    return { ...p, inteiro: p.de === primeiro && p.ate === ultimo };
  }

  function diasEntre(de, ate) {
    const dias = [];
    for (let data = de; data <= ate; data = somarDias(data, 1)) dias.push(data);
    return dias;
  }

  /** Tudo que os horários pedem para os dias: [{turno, data}]. */
  function saidasPrevistas(turnos, dias) {
    return dias.flatMap(data => {
      const semana = Math.floor((Number(data.slice(8)) - 1) / 7) + 1;
      return turnos.filter(t => t.horario && t.dia === diaDaSemana(data) && valeNaSemana(t.semanas, semana))
        .map(turno => ({ turno, data }));
    });
  }

  const temGente = linha => linha.p.some(Boolean);

  const ordenar = linhas => linhas.sort((a, b) =>
    (a.data || '9').localeCompare(b.data || '9') || a.horario.localeCompare(b.horario));

  /**
   * Põe o mês de acordo com os horários. Mantém o que tem gente escalada, o que
   * foi editado à mão e o que foi apagado de propósito.
   */
  function acertarMes(estado, chave) {
    const mes = estado.meses[chave] ??= { linhas: [], apagadas: [], de: '', ate: '', semDias: [] };
    const { de, ate } = periodo(estado, chave);
    const dias = diasEntre(de, ate).filter(d => !mes.semDias.includes(d));
    const previstas = new Map(saidasPrevistas(estado.turnos, dias)
      .map(s => [`${s.turno.id}|${s.data}`, s]));
    mes.linhas = mes.linhas.filter(linha => {
      if (!linha.origem) return true;
      const prevista = previstas.get(linha.origem);
      if (!prevista) return temGente(linha) || linha.editada;
      if (!linha.editada) {
        const { horario, local, carrinho } = prevista.turno;
        Object.assign(linha, { horario, local, carrinho });
      }
      return true;
    });
    const existentes = new Set([...mes.linhas.map(l => l.origem), ...mes.apagadas]);
    for (const [origem, { turno, data }] of previstas) {
      if (existentes.has(origem)) continue;
      mes.linhas.push({ id: novoId(), origem, data, horario: turno.horario, local: turno.local,
        carrinho: turno.carrinho, p: ['', '', ''], editada: false });
    }
    ordenar(mes.linhas);
    return mes;
  }

  /** Tira saídas; a que foi mudada de data não pode renascer no dia de origem. */
  function removerLinhas(mes, sai) {
    for (const l of mes.linhas.filter(sai)) {
      if (l.origem && !l.origem.endsWith(`|${l.data}`)) mes.apagadas.push(l.origem);
    }
    mes.linhas = mes.linhas.filter(l => !sai(l));
  }

  /** Por que o período não serve, ou '' se serve. */
  function problemaNoPeriodo(estado, chave, de, ate) {
    const nomeMes = k => MESES[Number(k.slice(5)) - 1];
    if (![de, ate].every(d => /^20\d\d-\d\d-\d\d$/.test(d))) return 'Escolha as duas datas do período.';
    if (de > ate) return 'A data final precisa ser depois da inicial.';
    if (de.slice(0, 7) > chave || ate.slice(0, 7) < chave) return `O período precisa ter algum dia de ${nomeMes(chave)}.`;
    if (somarDias(de, 92) < ate) return 'O período pode ter no máximo 3 meses.';
    for (const [k, mes] of Object.entries(estado.meses)) {
      if (k !== chave && mes.linhas.some(l => temGente(l) && l.data >= de && l.data <= ate)) {
        return `A programação de ${nomeMes(k)} já tem gente escalada em dias desse período.`;
      }
    }
    return '';
  }

  /** Troca o período ('' e '' = mês inteiro) e tira as saídas que ficaram fora. */
  function mudarPeriodo(estado, chave, de, ate) {
    const mes = estado.meses[chave];
    Object.assign(mes, { de, ate });
    const p = periodo(estado, chave);
    removerLinhas(mes, l => l.data && (l.data < p.de || l.data > p.ate));
    for (const k of [mesVizinho(chave, -1), chave, mesVizinho(chave, 1)]) if (estado.meses[k]) acertarMes(estado, k);
  }

  function tirarDia(estado, chave, data) {
    const mes = estado.meses[chave];
    removerLinhas(mes, l => l.data === data);
    if (!mes.semDias.includes(data)) mes.semDias.push(data);
    acertarMes(estado, chave);
  }

  /** Põe o dia. Se nenhum horário cai nele, cria uma saída em branco e a devolve. */
  function porDia(estado, chave, data) {
    const mes = estado.meses[chave];
    mes.semDias = mes.semDias.filter(d => d !== data);
    mes.apagadas = mes.apagadas.filter(o => !o.endsWith(`|${data}`));
    acertarMes(estado, chave);
    if (mes.linhas.some(l => l.data === data)) return null;
    const linha = { id: novoId(), origem: '', data, horario: '', local: '', carrinho: '', p: ['', '', ''], editada: true };
    mes.linhas.push(linha);
    ordenar(mes.linhas);
    return linha;
  }

  /** Quem pode naquela saída (pelo dia, horário e local) e os outros. */
  function separarPessoas(estado, linha) {
    const dia = linha.data ? diaDaSemana(linha.data) : -1;
    const ids = estado.turnos.filter(t => t.dia === dia && t.horario === linha.horario && t.local === linha.local)
      .map(t => t.id);
    const nomes = [...estado.pessoas].sort((a, b) => ordemAlfabetica(a.nome, b.nome));
    const pode = p => ids.some(id => p.pode.includes(id));
    return { podem: nomes.filter(pode).map(p => p.nome), outros: nomes.filter(p => !pode(p)).map(p => p.nome) };
  }

  /** Busca sem acento: primeiro quem começa com o texto, depois quem contém. */
  function buscar(nomes, texto) {
    const t = semAcento(texto);
    if (!t) return nomes;
    const comeca = n => semAcento(n).split(' ').some(parte => parte.startsWith(t)) || semAcento(n).startsWith(t);
    return [...nomes.filter(comeca), ...nomes.filter(n => !comeca(n) && semAcento(n).includes(t))];
  }

  /** Mesma pessoa em duas saídas no mesmo dia e horário, ou repetida na mesma saída. */
  function conflitos(linhas) {
    const vistos = new Map();
    for (const linha of linhas) {
      for (const nome of linha.p.filter(Boolean)) {
        const chave = `${linha.data}|${linha.horario}|${semAcento(nome)}`;
        vistos.set(chave, [...(vistos.get(chave) ?? []), { id: linha.id, nome }]);
      }
    }
    const saida = new Map();
    for (const lista of vistos.values()) {
      if (lista.length < 2) continue;
      for (const { id, nome } of lista) saida.set(id, [...new Set([...(saida.get(id) ?? []), nome])]);
    }
    return saida;
  }

  // ------------------------------------------------- designações mecânicas

  /** quando: 'todas', 'meio' (de semana) ou 'fim' (de semana). */
  const FUNCOES = [
    ['presidente', 'Presidente', 1, 'fim'], ['leitor', 'Leitor', 1, 'fim'],
    ['interno', 'Indicador interno', 1, 'todas'], ['externo', 'Indicador externo', 1, 'todas'],
    ['apoio', 'Indicador de apoio', 1, 'todas'], ['microfone', 'Microfone volante', 2, 'todas'],
    ['palco', 'Palco', 1, 'todas'], ['audio', 'Operador de áudio e vídeos', 1, 'todas'],
  ].map(([id, nome, vagas, quando]) => ({ id, nome, vagas, quando }));

  const tipoDeReuniao = data => [0, 6].includes(diaDaSemana(data)) ? 'fim' : 'meio';

  /** Funções daquela reunião. O aviso (visita do superintendente) ocupa as que são só do fim de semana. */
  const funcoesDaReuniao = (mec, r) => mec.funcoes.filter(f =>
    f.quando === 'todas' || (r.data && f.quando === tipoDeReuniao(r.data) && !(r.nota && f.quando === 'fim')));

  const nomesNaFuncao = (r, f) => Array.from({ length: f.vagas }, (_, i) => r.p[f.id]?.[i] ?? '');
  const designados = (mec, r) => funcoesDaReuniao(mec, r).flatMap(f => nomesNaFuncao(r, f)).filter(Boolean);

  function periodoDasDesignacoes(mec, chave) {
    return { de: `${chave}-01`, ate: somarDias(`${mesVizinho(chave, mec.meses)}-01`, -1) };
  }

  const reunioesEntre = (mec, { de, ate }) => mec.reunioes.filter(r => !r.data || (r.data >= de && r.data <= ate))
    .sort((a, b) => (a.data || '9').localeCompare(b.data || '9'));

  const temNome = r => Object.values(r.p).flat().some(Boolean);

  /** Dias de reunião que valem naquela data. mec.dias: [{desde, meio, fim}] em ordem. */
  const diasEm = (mec, data) => mec.dias.filter(d => d.desde <= data).at(-1);

  /** Reuniões já usadas que mudam de dia se os dias forem trocados: [{reuniao, data}]. */
  function reunioesQueMudam(mec, de, meio, fim) {
    const antes = diasEm(mec, de);
    const proxima = mec.dias.find(d => d.desde > de)?.desde ?? '9';
    const naSemana = dia => (dia + 6) % 7; // segunda = 0
    return mec.reunioes.filter(r => r.data >= de && r.data < proxima && !r.manual && (r.nota || temNome(r))).flatMap(r => {
      const dia = diaDaSemana(r.data);
      const novo = dia === antes.meio ? meio : dia === antes.fim ? fim : dia;
      const data = novo < 0 ? r.data : somarDias(r.data, naSemana(novo) - naSemana(dia));
      return data !== r.data && data >= de && data < proxima ? [{ reuniao: r, data }] : [];
    });
  }

  /** Troca os dias de reunião a partir de uma data; quem já estava designado vai junto, na mesma semana. */
  function mudarDias(mec, de, meio, fim) {
    const mudam = reunioesQueMudam(mec, de, meio, fim);
    mec.dias = [...mec.dias.filter(d => d.desde !== de), { desde: de, meio, fim }]
      .sort((a, b) => a.desde.localeCompare(b.desde))
      .filter((d, i, todos) => !i || d.meio !== todos[i - 1].meio || d.fim !== todos[i - 1].fim);
    const destinos = new Set(mudam.map(m => m.data));
    mec.reunioes = mec.reunioes.filter(r => !destinos.has(r.data) || r.nota || r.manual || temNome(r));
    for (const { reuniao, data } of mudam) reuniao.data = data;
    mec.semDias = mec.semDias.filter(d => !destinos.has(d));
  }

  /** Cria as reuniões que faltam no período e tira as vazias que não valem mais. */
  function acertarReunioes(mec, { de, ate }) {
    const prevista = d => { const { meio, fim } = diasEm(mec, d); return [meio, fim].includes(diaDaSemana(d)) && !mec.semDias.includes(d); };
    const usada = r => r.manual || r.nota || temNome(r);
    mec.reunioes = mec.reunioes.filter(r => usada(r) || r.data < de || r.data > ate || prevista(r.data));
    const tem = new Set(mec.reunioes.map(r => r.data));
    for (const data of diasEntre(de, ate)) {
      if (prevista(data) && !tem.has(data)) mec.reunioes.push({ id: novoId(), data, nota: '', manual: false, p: {} });
    }
  }

  /** Tira a reunião daquele dia, sem deixar que ela volte sozinha. */
  function tirarReuniao(mec, reuniao) {
    mec.reunioes = mec.reunioes.filter(r => r !== reuniao);
    if (reuniao.data && !mec.semDias.includes(reuniao.data)) mec.semDias.push(reuniao.data);
  }

  function mudarDataDaReuniao(mec, reuniao, data) {
    if (reuniao.data && !mec.semDias.includes(reuniao.data)) mec.semDias.push(reuniao.data);
    mec.semDias = mec.semDias.filter(d => d !== data);
    // a reunião vazia que já estava nesse dia dá lugar a esta
    mec.reunioes = mec.reunioes.filter(r => r === reuniao || r.data !== data || r.nota || temNome(r));
    Object.assign(reuniao, { data, manual: true });
  }

  /** O que cada pessoa faz no dia daquela reunião: Map(nome sem acento → {nome, funcoes}). */
  function funcoesNoDia(mec, r) {
    const dia = new Map();
    for (const outra of r.data ? mec.reunioes.filter(x => x.data === r.data) : [r]) {
      for (const f of funcoesDaReuniao(mec, outra)) {
        for (const nome of nomesNaFuncao(outra, f).filter(Boolean)) {
          const k = semAcento(nome);
          dia.set(k, { nome, funcoes: [...(dia.get(k)?.funcoes ?? []), f.nome] });
        }
      }
    }
    return dia;
  }

  /** Quem está mais de uma vez no mesmo dia, na mesma função ou em funções diferentes. */
  const repetidosNoDia = (mec, r) => {
    const aqui = new Set(designados(mec, r).map(semAcento));
    return [...funcoesNoDia(mec, r)].filter(([k, x]) => aqui.has(k) && x.funcoes.length > 1).map(([, x]) => x);
  };

  function lerDesignacoes(bruto) {
    const b = bruto && typeof bruto === 'object' ? bruto : {};
    const lista = v => Array.isArray(v) ? v.filter(x => x !== null && x !== undefined) : [];
    const data = v => /^20\d\d-\d\d-\d\d$/.test(v) ? v : '';
    const texto = (v, max) => String(v ?? '').trim().slice(0, max);
    const dia = (v, padrao) => Number.isInteger(v) && v >= -1 && v <= 6 ? v : padrao;
    const funcoes = (Array.isArray(b.funcoes) ? lista(b.funcoes) : FUNCOES).map(f => ({
      id: texto(f.id, 20) || novoId(), nome: texto(f.nome, 40),
      vagas: [1, 2, 3].includes(f.vagas) ? f.vagas : 1,
      quando: ['todas', 'meio', 'fim'].includes(f.quando) ? f.quando : 'todas',
    }));
    // cópias antigas guardavam um dia só: { meio, fim }
    const dias = (Array.isArray(b.dias) ? lista(b.dias) : [b.dias ?? {}])
      .map(d => ({ desde: data(d.desde), meio: dia(d.meio, 4), fim: dia(d.fim, 0) }))
      .sort((x, y) => x.desde.localeCompare(y.desde));
    if (dias[0]?.desde !== '') dias.unshift({ desde: '', meio: 4, fim: 0 });
    const vistos = new Set();
    const pessoas = [];
    for (const p of lista(b.pessoas)) {
      const nome = limparNome(p.nome);
      if (!nome || vistos.has(semAcento(nome))) continue;
      vistos.add(semAcento(nome));
      pessoas.push({ nome, pode: lista(p.pode).map(String).filter(id => funcoes.some(f => f.id === id)) });
    }
    return {
      meses: [1, 2, 3].includes(b.meses) ? b.meses : 2,
      dias, funcoes, pessoas, semDias: lista(b.semDias).map(data).filter(Boolean),
      reunioes: lista(b.reunioes).map(r => ({
        id: texto(r.id, 20) || novoId(), data: data(r.data), nota: texto(r.nota, 60), manual: Boolean(r.manual),
        p: Object.fromEntries(funcoes.filter(f => Array.isArray(r.p?.[f.id]))
          .map(f => [f.id, r.p[f.id].slice(0, 3).map(limparNome)])),
      })),
    };
  }

  /** Confere e limpa um arquivo de dados. Lança erro se não for um. */
  function lerDados(bruto) {
    if (!bruto || typeof bruto !== 'object' || !Array.isArray(bruto.turnos) || !Array.isArray(bruto.pessoas)) {
      throw new Error('Este arquivo não é um arquivo de dados do carrinho.');
    }
    const texto = (v, max = 100) => String(v ?? '').trim().slice(0, max);
    const turnos = bruto.turnos.map(t => ({
      id: texto(t.id, 20) || novoId(),
      dia: Number.isInteger(t.dia) && t.dia >= 0 && t.dia <= 6 ? t.dia : 6,
      horario: texto(t.horario, 30), local: texto(t.local, 40), carrinho: texto(t.carrinho, 40),
      semanas: texto(t.semanas, 20) || 'TODAS',
    }));
    const vistos = new Set();
    const pessoas = [];
    for (const p of bruto.pessoas) {
      const nome = limparNome(p?.nome);
      if (!nome || vistos.has(semAcento(nome))) continue;
      vistos.add(semAcento(nome));
      pessoas.push({ nome, nota: texto(p.nota, 200),
        pode: (Array.isArray(p.pode) ? p.pode : []).map(String).filter(id => turnos.some(t => t.id === id)) });
    }
    const meses = {};
    for (const [chave, mes] of Object.entries(bruto.meses ?? {})) {
      if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(chave) || !Array.isArray(mes?.linhas)) continue;
      const data = v => /^20\d\d-\d\d-\d\d$/.test(v) ? v : '';
      meses[chave] = {
        de: data(mes.de), ate: data(mes.ate),
        semDias: (Array.isArray(mes.semDias) ? mes.semDias : []).map(data).filter(Boolean),
        apagadas: (Array.isArray(mes.apagadas) ? mes.apagadas : []).map(String),
        linhas: mes.linhas.map(l => ({
          id: texto(l.id, 20) || novoId(), origem: texto(l.origem, 40),
          data: /^\d{4}-\d\d-\d\d$/.test(l.data) ? l.data : '',
          horario: texto(l.horario, 30), local: texto(l.local, 40), carrinho: texto(l.carrinho, 40),
          p: [0, 1, 2].map(i => limparNome(l.p?.[i])), editada: Boolean(l.editada),
        })),
      };
    }
    return { versao: 1, turnos, pessoas, meses, mec: lerDesignacoes(bruto.mec) };
  }

  return { DIAS, MESES, novoId, semAcento, limparNome, chaveMes, diaDaSemana, ordemAlfabetica, rotuloData,
    periodo, diasEntre, problemaNoPeriodo, mudarPeriodo, tirarDia, porDia, temGente, ordenar, acertarMes, separarPessoas, buscar, conflitos, lerDados,
    somarDias, mesVizinho, tipoDeReuniao, funcoesDaReuniao, nomesNaFuncao, designados, periodoDasDesignacoes, reunioesEntre,
    diasEm, reunioesQueMudam, mudarDias, acertarReunioes, tirarReuniao, mudarDataDaReuniao, funcoesNoDia, repetidosNoDia };
})();
if (typeof module !== 'undefined') module.exports = Regras;
