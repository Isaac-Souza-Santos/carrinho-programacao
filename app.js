/* Telas. Os dados ficam só no localStorage deste navegador. */
(() => {
  'use strict';
  const R = Regras;
  const CHAVE = 'carrinho-dados';
  const $ = id => document.getElementById(id);

  /** Cria elemento; textos entram sempre como texto, nunca como HTML. */
  function el(tag, props = {}, ...filhos) {
    const no = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith('on')) no.addEventListener(k.slice(2), v);
      else if (k in no && k !== 'list') no[k] = v;
      else no.setAttribute(k, v);
    }
    no.append(...filhos.filter(f => f !== null && f !== undefined && f !== false));
    return no;
  }

  // ---------------------------------------------------------------- estado

  const hoje = new Date();
  const mesAtual = R.chaveMes(hoje.getFullYear(), hoje.getMonth() + 1);
  let estado = null;
  // depois do dia 15 o normal é já estar montando o mês seguinte
  const inicial = new Date(hoje.getFullYear(), hoje.getMonth() + (hoje.getDate() > 15 ? 1 : 0), 1);
  let chave = R.chaveMes(inicial.getFullYear(), inicial.getMonth() + 1);
  let aba = 'montar';
  let abertas = new Set(); // saídas com os detalhes abertos para edição
  let cofre = null; // dados embaralhados publicados no site, se houver
  let pedindoSenha = false;
  const CHAVE_LINK = 'carrinho-link'; // senha que veio no link, para buscar de novo sem digitar

  function carregarSalvo() {
    try {
      const salvo = localStorage.getItem(CHAVE);
      if (salvo) estado = R.lerDados(JSON.parse(salvo));
    } catch {
      avisar('Não consegui ler os dados salvos neste aparelho. Carregue a sua cópia.');
    }
  }

  function salvar() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(estado));
    } catch {
      avisar('Atenção: este navegador não está salvando. Baixe uma cópia antes de fechar.');
    }
  }

  let relogio;
  function avisar(texto) {
    $('aviso').textContent = texto;
    $('aviso').classList.add('visivel');
    clearTimeout(relogio);
    relogio = setTimeout(() => $('aviso').classList.remove('visivel'), 5000);
  }

  function perguntar(texto, sim) {
    $('dialogo-texto').textContent = texto;
    $('dialogo-sim').textContent = sim;
    $('dialogo').showModal();
    return new Promise(responder => {
      const fim = valor => { $('dialogo').close(); responder(valor); };
      $('dialogo-sim').onclick = () => fim(true);
      $('dialogo-nao').onclick = () => fim(false);
      // Esc. Não usar 'close': ele chega atrasado e cancelaria a pergunta seguinte.
      $('dialogo').oncancel = () => responder(false);
    });
  }

  // ----------------------------------------------------- seletor com busca

  let contador = 0;
  /**
   * Campo que abre uma lista e filtra enquanto se digita.
   * grupos(): [{titulo, nomes}]; escolher(valor); novo: aceita criar pessoa.
   */
  function seletor({ valor, rotulo, grupos, escolher, detalhe = () => '', criar = null, maiusculo = true }) {
    const id = `lista-${++contador}`;
    let opcoes = [];
    let ativa = -1;
    const campo = el('input', { type: 'text', value: valor, autocomplete: 'off', spellcheck: false,
      role: 'combobox', 'aria-expanded': 'false', 'aria-controls': id, 'aria-autocomplete': 'list',
      'aria-label': rotulo, placeholder: rotulo });
    const lista = el('ul', { id, role: 'listbox', hidden: true, 'aria-label': rotulo });
    const caixa = el('div', { className: 'seletor' }, campo, lista);
    const arrumar = t => maiusculo ? R.limparNome(t) : t.trim();

    function fechar() {
      lista.hidden = true;
      campo.setAttribute('aria-expanded', 'false');
      campo.removeAttribute('aria-activedescendant');
    }
    function usar(v) {
      campo.value = v;
      fechar();
      if (v !== valor) { valor = v; escolher(v); }
    }
    function marcar(i) {
      opcoes[ativa]?.no.classList.remove('ativa');
      ativa = i;
      const op = opcoes[ativa];
      if (!op) return campo.removeAttribute('aria-activedescendant');
      op.no.classList.add('ativa');
      op.no.scrollIntoView({ block: 'nearest' });
      campo.setAttribute('aria-activedescendant', op.no.id);
    }
    function abrir(texto) {
      opcoes = [];
      ativa = -1;
      const nos = [];
      const opcao = (rotuloOpcao, acao, extra = '') => {
        const no = el('li', { id: `${id}-${opcoes.length}`, role: 'option',
          onmousedown: e => { e.preventDefault(); acao(); } },
          el('span', { textContent: rotuloOpcao }), extra && el('small', { textContent: extra }));
        opcoes.push({ no, acao });
        nos.push(no);
      };
      let achou = 0;
      for (const { titulo, nomes } of grupos()) {
        const filtrados = R.buscar(nomes, texto);
        if (!filtrados.length) continue;
        achou += filtrados.length;
        if (titulo) nos.push(el('li', { className: 'grupo', role: 'presentation', textContent: titulo }));
        filtrados.forEach(n => opcao(n, () => usar(n), detalhe(n)));
      }
      const digitado = arrumar(texto);
      const existe = grupos().some(g => g.nomes.some(n => R.semAcento(n) === R.semAcento(digitado)));
      if (digitado && !existe) {
        if (criar) opcao(`Acrescentar ${digitado} às pessoas`, () => { criar(digitado); usar(digitado); });
        opcao(`Usar ${digitado} só aqui`, () => usar(digitado));
      }
      if (valor && !texto) opcao('Deixar vazio', () => usar(''));
      lista.replaceChildren(...nos);
      lista.hidden = !nos.length;
      campo.setAttribute('aria-expanded', String(!lista.hidden));
      if (texto && achou) marcar(0);
    }

    campo.addEventListener('focus', () => { campo.select(); abrir(''); });
    campo.addEventListener('click', () => { if (lista.hidden) abrir(''); });
    campo.addEventListener('input', () => abrir(campo.value));
    campo.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (lista.hidden) abrir('');
        if (opcoes.length) marcar((ativa + (e.key === 'ArrowDown' ? 1 : ativa < 0 ? 0 : -1) + opcoes.length) % opcoes.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!lista.hidden) (opcoes[ativa] ?? opcoes[0])?.acao();
      } else if (e.key === 'Escape') {
        campo.value = valor;
        fechar();
      }
    });
    campo.addEventListener('blur', () => {
      // Saiu sem escolher: aceita vazio, nome exato ou nome que não existe;
      // um pedaço de nome ("FRA") volta ao que estava.
      const texto = arrumar(campo.value);
      const nomes = grupos().flatMap(g => g.nomes);
      const exato = nomes.find(n => R.semAcento(n) === R.semAcento(texto));
      if (!texto) usar('');
      else if (exato) usar(exato);
      else if (!R.buscar(nomes, texto).length) usar(texto);
      else usar(valor);
    });
    return caixa;
  }

  const unicos = lista => [...new Set(lista.filter(Boolean))].sort();
  const valoresDe = campo => [{ nomes: unicos([...estado.turnos.map(t => t[campo]),
    ...(estado.meses[chave]?.linhas ?? []).map(l => l[campo])]) }];

  // ---------------------------------------------------------------- montar

  const linhasDoMes = () => R.ordenar(estado.meses[chave].linhas);

  function contagem() {
    const total = new Map();
    for (const l of linhasDoMes()) for (const n of l.p.filter(Boolean)) total.set(n, (total.get(n) ?? 0) + 1);
    return total;
  }

  function desenharMontar() {
    const linhas = linhasDoMes();
    const nos = [];
    let data = null;
    let faixa = false;
    for (const linha of linhas) {
      if (linha.data !== data) { faixa = data !== null && !faixa; data = linha.data; }
      nos.push(desenharLinha(linha, faixa));
    }
    $('linhas').replaceChildren(...nos);
    atualizarAvisos();
  }

  function desenharLinha(linha, faixa) {
    const aberta = abertas.has(linha.id);
    const mudar = (campo, v) => {
      linha[campo] = v;
      linha.editada = true;
      salvar();
      desenharMontar();
    };
    const pessoas = [0, 1, 2].map(i => seletor({
      valor: linha.p[i],
      rotulo: i < 2 ? `Publicador ${i + 1}` : '3º (opcional)',
      grupos: () => {
        const { podem, outros } = R.separarPessoas(estado, linha);
        const livres = n => !linha.p.some((x, j) => j !== i && x === n);
        return [{ titulo: 'Podem neste horário', nomes: podem.filter(livres) },
          { titulo: podem.length ? 'Outros' : '', nomes: outros.filter(livres) }];
      },
      detalhe: n => { const c = contagem().get(n); return c ? `${c}× no mês` : ''; },
      escolher: v => { linha.p[i] = v; salvar(); atualizarAvisos(); },
      criar: nome => acrescentarPessoa(nome, linha),
    }));
    const detalhes = aberta && el('div', { className: 'detalhes' },
      el('label', {}, 'Data', el('input', { type: 'date', value: linha.data, onchange: e => mudar('data', e.target.value) })),
      ...[['horario', 'Horário'], ['local', 'Local'], ['carrinho', 'Carrinho']].map(([campo, rotulo]) =>
        el('div', {}, el('span', { textContent: rotulo }), seletor({ valor: linha[campo], rotulo, maiusculo: false,
          grupos: () => valoresDe(campo), escolher: v => mudar(campo, v) }))),
      el('button', { type: 'button', className: 'perigo', textContent: 'Apagar saída', onclick: () => apagarLinha(linha) }));

    return el('article', { className: `linha${faixa ? ' faixa' : ''}`, id: `linha-${linha.id}` },
      el('div', { className: 'data', textContent: R.rotuloData(linha.data) }),
      el('div', { className: 'pessoas' }, ...pessoas),
      el('div', { className: 'onde' },
        el('strong', { textContent: linha.horario || 'Sem horário' }),
        el('span', { textContent: [linha.local, linha.carrinho && `Carrinho ${linha.carrinho}`].filter(Boolean).join(' · ') })),
      el('button', { type: 'button', className: 'discreto', textContent: aberta ? 'Fechar' : 'Editar',
        'aria-label': `${aberta ? 'Fechar' : 'Editar'} saída de ${R.rotuloData(linha.data)} ${linha.horario}`,
        onclick: () => { aberta ? abertas.delete(linha.id) : abertas.add(linha.id); desenharMontar(); } }),
      detalhes, el('p', { className: 'conflito', hidden: true }));
  }

  function atualizarAvisos() {
    const linhas = linhasDoMes();
    const repetidos = R.conflitos(linhas);
    for (const l of linhas) {
      const p = $(`linha-${l.id}`)?.querySelector('.conflito');
      if (!p) continue;
      const nomes = repetidos.get(l.id);
      p.hidden = !nomes;
      p.textContent = nomes ? `${nomes.join(', ')}: escalação repetida neste mesmo dia e horário.` : '';
    }
    const prontas = linhas.filter(R.temGente).length;
    $('resumo').textContent = linhas.length
      ? `${R.periodo(estado, chave).inteiro ? '' : `${nomeDaProgramacao()}: `}${prontas} de ${linhas.length} saídas com publicador`
      : 'Nenhuma saída neste mês. Acrescente uma saída ou cadastre os horários em Configurar.';
  }

  async function apagarLinha(linha) {
    if (R.temGente(linha) && !await perguntar(`Apagar a saída de ${R.rotuloData(linha.data)} com ${linha.p.filter(Boolean).join(' e ')}?`, 'Apagar')) return;
    const mes = estado.meses[chave];
    mes.linhas = mes.linhas.filter(l => l !== linha);
    if (linha.origem) mes.apagadas.push(linha.origem);
    salvar();
    desenharMontar();
  }

  function novaLinha() {
    const linha = { id: R.novoId(), origem: '', data: '', horario: '', local: '', carrinho: '', p: ['', '', ''], editada: true };
    estado.meses[chave].linhas.push(linha);
    abertas.add(linha.id);
    salvar();
    desenharMontar();
    const no = $(`linha-${linha.id}`);
    no.scrollIntoView({ block: 'center' });
    no.querySelector('input[type=date]').focus();
  }

  // ------------------------------------------------------------ configurar

  function acrescentarPessoa(bruto, linha = null) {
    const nome = R.limparNome(bruto);
    if (!nome) return false;
    if (estado.pessoas.some(p => R.semAcento(p.nome) === R.semAcento(nome))) {
      avisar(`${nome} já está na lista.`);
      return false;
    }
    // criada a partir de uma saída: já fica marcada para aquele horário
    const pode = linha?.data ? estado.turnos.filter(t => t.dia === R.diaDaSemana(linha.data)
      && t.horario === linha.horario && t.local === linha.local).map(t => t.id) : [];
    estado.pessoas.push({ nome, nota: '', pode });
    estado.pessoas.sort((a, b) => R.ordemAlfabetica(a.nome, b.nome));
    salvar();
    avisar(`${nome} entrou na lista de pessoas.`);
    return true;
  }

  function trocarNome(pessoa, campo) {
    const nome = R.limparNome(campo.value);
    const repetido = estado.pessoas.some(p => p !== pessoa && R.semAcento(p.nome) === R.semAcento(nome));
    if (!nome || repetido) {
      avisar(repetido ? `${nome} já está na lista.` : 'O nome não pode ficar vazio. Para tirar a pessoa, use Tirar.');
      campo.value = pessoa.nome;
      return;
    }
    for (const mes of Object.values(estado.meses)) {
      for (const l of mes.linhas) l.p = l.p.map(n => n === pessoa.nome ? nome : n);
    }
    pessoa.nome = nome;
    campo.value = nome;
    salvar();
  }

  function desenharPessoas() {
    const ordem = [...estado.turnos].sort((a, b) => ((a.dia + 6) % 7) - ((b.dia + 6) % 7));
    const cabeca = el('tr', {}, el('th', { textContent: 'Nome' }),
      ...ordem.map(t => el('th', { className: 'turno' }, R.DIAS[t.dia].slice(0, 3),
        el('small', { textContent: t.horario.slice(0, 5) }), el('small', { textContent: t.local }))),
      el('th', { textContent: 'Observação' }), el('th', {}));
    const filtro = $('filtro').value;
    const nomes = new Set(R.buscar(estado.pessoas.map(p => p.nome), filtro));
    const linhas = estado.pessoas.filter(p => nomes.has(p.nome)).map(p => el('tr', {},
      el('th', { scope: 'row' }, el('input', { value: p.nome, 'aria-label': `Nome de ${p.nome}`, onchange: e => trocarNome(p, e.target) })),
      ...ordem.map(t => el('td', { className: 'turno' }, el('label', {}, el('input', { type: 'checkbox', checked: p.pode.includes(t.id),
        'aria-label': `${p.nome}: ${R.DIAS[t.dia]} ${t.horario} ${t.local}`,
        onchange: e => { p.pode = e.target.checked ? [...p.pode, t.id] : p.pode.filter(id => id !== t.id); salvar(); } })))),
      el('td', {}, el('input', { className: 'nota', value: p.nota, 'aria-label': `Observação de ${p.nome}`,
        onchange: e => { p.nota = e.target.value.trim(); salvar(); } })),
      el('td', {}, el('button', { type: 'button', className: 'discreto', textContent: 'Tirar', 'aria-label': `Tirar ${p.nome}`,
        onclick: async () => {
          if (!await perguntar(`Tirar ${p.nome} da lista? Onde já está na programação, o nome continua.`, 'Tirar')) return;
          estado.pessoas = estado.pessoas.filter(x => x !== p);
          salvar();
          desenharPessoas();
        } }))));
    const vazio = el('tr', {}, el('td', { colSpan: ordem.length + 3,
      textContent: filtro ? 'Ninguém com esse nome.' : 'Nenhuma pessoa ainda. Acrescente a primeira acima.' }));
    $('pessoas').replaceChildren(el('thead', {}, cabeca), el('tbody', {}, ...(linhas.length ? linhas : [vazio])));
  }

  function acertarMeses() {
    for (const k of new Set([chave, ...Object.keys(estado.meses)])) if (k >= mesAtual) R.acertarMes(estado, k);
    salvar();
  }

  function desenharTurnos() {
    const opcoesSemana = ['TODAS', '1 2', '3 5', '1 3', '2 4', 'NENHUMA'];
    const nomeSemana = s => s === 'TODAS' ? 'Todas' : s === 'NENHUMA' ? 'Nenhuma' : s.split(/\D+/).filter(Boolean).map(n => `${n}ª`).join(' e ');
    $('turnos').replaceChildren(...estado.turnos.map(t => {
      const mudar = (campo, v) => { t[campo] = v; acertarMeses(); desenharPeriodo(); desenharPessoas(); };
      return el('div', { className: 'cartao' },
        el('label', {}, 'Dia', el('select', { onchange: e => mudar('dia', Number(e.target.value)) },
          ...[1, 2, 3, 4, 5, 6, 0].map(d => el('option', { value: d, textContent: R.DIAS[d], selected: d === t.dia })))),
        ...[['horario', 'Horário', '07:00 - 08:30'], ['local', 'Local', ''], ['carrinho', 'Carrinho', '']].map(([campo, rotulo, dica]) =>
          el('label', {}, rotulo, el('input', { value: t[campo], placeholder: dica, onchange: e => mudar(campo, e.target.value.trim()) }))),
        el('label', {}, 'Semanas do mês', el('select', { onchange: e => mudar('semanas', e.target.value) },
          ...[...new Set([...opcoesSemana, t.semanas])].map(o =>
            el('option', { value: o, textContent: nomeSemana(o), selected: o === t.semanas })))),
        el('button', { type: 'button', className: 'discreto', textContent: 'Tirar', 'aria-label': `Tirar ${R.DIAS[t.dia]} ${t.horario} ${t.local}`,
          onclick: async () => {
            if (!await perguntar(`Tirar ${R.DIAS[t.dia]} ${t.horario} ${t.local}? As saídas vazias desse horário somem do mês atual e dos próximos.`, 'Tirar')) return;
            estado.turnos = estado.turnos.filter(x => x !== t);
            for (const p of estado.pessoas) p.pode = p.pode.filter(id => id !== t.id);
            acertarMeses();
            desenharConfigurar();
          } }));
    }));
  }

  // período e dias do mês que está no topo

  function desenharPeriodo() {
    const p = R.periodo(estado, chave);
    const [ano, mes] = chave.split('-').map(Number);
    $('titulo-periodo').textContent = `Período e dias de ${R.MESES[mes - 1]} ${ano}`;
    $('de').value = p.de;
    $('ate').value = p.ate;
    $('mes-inteiro').hidden = p.inteiro;
    const dias = R.diasEntre(p.de, p.ate);
    $('dias').replaceChildren(...[1, 2, 3, 4, 5, 6, 0].map(d => el('span', { className: 'semana', textContent: R.DIAS[d].slice(0, 3) })),
      ...dias.map((data, i) => {
        const saidas = linhasDoMes().filter(l => l.data === data);
        const n = saidas.length;
        const dia = Number(data.slice(8));
        const no = el('button', { type: 'button', 'aria-pressed': String(n > 0), 'data-dia': data,
          'aria-label': `${R.rotuloData(data)}: ${n ? `${n} ${n === 1 ? 'saída' : 'saídas'}. Tirar o dia` : 'sem saída. Pôr o dia'}`,
          onclick: () => n ? tirarDia(data, saidas) : porDia(data) },
          dia === 1 || !i ? R.rotuloData(data).split(' ')[0] : String(dia),
          el('small', { textContent: n ? `${n} ${n === 1 ? 'saída' : 'saídas'}` : '' }));
        if (!i) no.style.gridColumnStart = (R.diaDaSemana(data) + 6) % 7 + 1;
        return no;
      }));
  }

  function mudouPeriodo(focar = null) {
    salvar();
    desenharPeriodo();
    if (focar) $('dias').querySelector(`[data-dia="${focar}"]`)?.focus();
  }

  async function tirarDia(data, saidas) {
    const nomes = [...new Set(saidas.flatMap(l => l.p.filter(Boolean)))];
    if (nomes.length && !await perguntar(`Tirar ${R.rotuloData(data)}? Já tem gente escalada: ${nomes.join(', ')}.`, 'Tirar o dia')) return;
    R.tirarDia(estado, chave, data);
    mudouPeriodo(data);
  }

  function porDia(data) {
    const nova = R.porDia(estado, chave, data);
    if (nova) {
      abertas.add(nova.id);
      avisar(`${R.rotuloData(data)} entrou sem horário. Complete o horário e o local na aba Montar.`);
    }
    mudouPeriodo(data);
  }

  async function usarPeriodo(de, ate) {
    const inteiro = !de && !ate;
    const problema = !inteiro && R.problemaNoPeriodo(estado, chave, de, ate);
    if (problema) return avisar(problema);
    const copia = structuredClone(estado);
    R.mudarPeriodo(copia, chave, de, ate);
    const ficam = new Set(copia.meses[chave].linhas.map(l => l.id));
    const saem = linhasDoMes().filter(l => R.temGente(l) && !ficam.has(l.id)).length;
    if (saem && !await perguntar(`${saem === 1 ? '1 saída com gente escalada fica' : `${saem} saídas com gente escalada ficam`} fora desse período e ${saem === 1 ? 'será apagada' : 'serão apagadas'}.`, 'Mudar o período')) return desenharPeriodo();
    R.mudarPeriodo(estado, chave, de, ate);
    mudouPeriodo();
    avisar('Período mudado.');
  }

  /** "Janeiro 2027" ou, com período escolhido, "15/jan a 14/fev 2027". */
  function nomeDaProgramacao() {
    const p = R.periodo(estado, chave);
    const [ano, mes] = chave.split('-').map(Number);
    if (p.inteiro) return `${R.MESES[mes - 1]} ${ano}`;
    const curta = data => R.rotuloData(data).split(' ')[0];
    const [a, b] = [p.de.slice(0, 4), p.ate.slice(0, 4)];
    return `${curta(p.de)}${a === b ? '' : ` ${a}`} a ${curta(p.ate)} ${b}`;
  }

  function desenharConfigurar() { desenharPeriodo(); desenharPessoas(); desenharTurnos(); }

  // --------------------------------------------------------------- arquivos

  function baixarArquivo(blob, nome) {
    const url = URL.createObjectURL(blob);
    const a = el('a', { href: url, download: nome });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function carregarArquivo(arquivo) {
    let novo;
    try {
      novo = R.lerDados(JSON.parse(await arquivo.text()));
    } catch (e) {
      return avisar(e instanceof SyntaxError ? 'Este arquivo não é um arquivo de dados do carrinho.' : e.message);
    }
    if (estado && !await perguntar('Trocar tudo que está neste aparelho pelos dados do arquivo?', 'Trocar')) return;
    usarDados(novo);
  }

  function usarDados(novo) {
    estado = novo;
    pedindoSenha = false;
    abertas = new Set();
    const futuros = Object.keys(novo.meses).filter(k => k >= mesAtual).sort();
    if (futuros.length) chave = futuros[0];
    salvar();
    desenhar();
    avisar(`Dados carregados: ${novo.pessoas.length} pessoas e ${novo.turnos.length} horários.`);
  }

  /** Tira a senha de um link (…#chave=abc) ou devolve o próprio texto. */
  const senhaDoTexto = texto => {
    const achou = /#chave=([^&\s]+)/.exec(texto);
    return achou ? decodeURIComponent(achou[1]) : texto;
  };

  /** Guarda a senha do link e a tira do endereço, para não ir junto se a página for compartilhada. */
  function receberLink() {
    if (!location.hash.startsWith('#chave=')) return false;
    localStorage.setItem(CHAVE_LINK, senhaDoTexto(location.hash));
    history.replaceState(null, '', location.pathname + location.search);
    return true;
  }

  /** Abre os dados publicados com a senha do link. Devolve false se for preciso digitar. */
  async function abrirPeloLink() {
    const senha = localStorage.getItem(CHAVE_LINK);
    if (!cofre || !senha) return false;
    const claro = await Cofre.abrir(cofre, senha);
    if (!claro) {
      localStorage.removeItem(CHAVE_LINK);
      $('erro-senha').textContent = 'Este link não vale mais. Use o link novo.';
      return false;
    }
    await trocarPelosPublicados(claro);
    return true;
  }

  async function trocarPelosPublicados(claro) {
    if (estado && !await perguntar('Trocar tudo que está neste aparelho pelos dados publicados? O que você mudou aqui e não publicou se perde.', 'Trocar')) return;
    usarDados(R.lerDados(claro));
  }

  async function baixarCofre() {
    try {
      const resposta = await fetch('dados.cifrado', { cache: 'no-store' });
      if (resposta.ok) cofre = await resposta.json();
    } catch {
      // sem internet ou sem dados publicados: o site segue com o que já tem
    }
  }

  async function procurarCofre() {
    await baixarCofre();
    if (!cofre) return;
    $('buscar-cofre').hidden = false;
    if (!estado && !await abrirPeloLink()) { pedindoSenha = true; desenhar(); }
  }

  async function destrancar(e) {
    e.preventDefault();
    $('erro-senha').textContent = '';
    $('abrir-cofre').disabled = true;
    $('abrir-cofre').textContent = 'Abrindo…';
    const claro = await Cofre.abrir(cofre, senhaDoTexto($('senha').value));
    $('abrir-cofre').disabled = false;
    $('abrir-cofre').textContent = 'Abrir';
    if (!claro) {
      $('erro-senha').textContent = 'Link ou senha errada. Confira e tente de novo.';
      $('senha').select();
      return;
    }
    localStorage.setItem(CHAVE_LINK, senhaDoTexto($('senha').value));
    $('senha').value = '';
    await trocarPelosPublicados(claro);
  }

  function gerarPdf(linhas) {
    const doc = new jspdf.jsPDF({ unit: 'pt', format: 'a4' });
    const largura = doc.internal.pageSize.getWidth();
    const titulo = nomeDaProgramacao();
    doc.setProperties({ title: `Programação do carrinho - ${titulo}` });
    const corpo = linhas.map(l => [R.rotuloData(l.data), l.p.filter(Boolean).join(' / '), l.carrinho, l.local, l.horario]);
    const faixas = [];
    linhas.forEach((l, i) => faixas.push(i === 0 ? false : l.data === linhas[i - 1].data ? faixas[i - 1] : !faixas[i - 1]));
    doc.autoTable({
      head: [['DATA / SEMANA', 'PUBLICADORES', 'CARRINHO', 'LOCAL', 'HORÁRIO']],
      body: corpo,
      theme: 'plain',
      margin: { top: 84, left: 24, right: 24, bottom: 24 },
      rowPageBreak: 'avoid',
      styles: { fontSize: 10, textColor: [0, 0, 0], cellPadding: { top: 9, bottom: 9, left: 5, right: 5 }, valign: 'middle',
        lineColor: [213, 217, 222], lineWidth: { bottom: 0.5 } },
      headStyles: { fillColor: [230, 236, 245], textColor: [74, 109, 167], fontStyle: 'bold', fontSize: 8, cellPadding: 6 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 112, textColor: [0, 0, 38] }, 1: { fontStyle: 'bold' },
        2: { cellWidth: 68 }, 3: { cellWidth: 72 }, 4: { cellWidth: 78 } },
      didParseCell: d => { if (d.section === 'body' && faixas[d.row.index]) d.cell.styles.fillColor = [245, 246, 247]; },
      didDrawPage: () => {
        doc.setFillColor(74, 109, 167).rect(0, 0, largura, 72, 'F');
        doc.setTextColor(255).setFont('helvetica', 'bold').setFontSize(17);
        doc.text('Testemunho público com carrinho', 24, 33);
        doc.text(titulo, largura - 24, 33, { align: 'right' });
        doc.setFont('helvetica', 'normal').setFontSize(8.5);
        doc.text('1 Coríntios 14:40; Mateus 5:37; Filipenses 1:10; Isaías 52:7; Colossenses 4:5; Eclesiastes 5:5', 24, 53);
      },
    });
    return { blob: doc.output('blob'), nome: `Programação do carrinho - ${titulo.replaceAll('/', '-')}.pdf` };
  }

  /** Confere a programação e gera o PDF; null se não der ou se a pessoa desistir. */
  async function prepararPdf() {
    const linhas = linhasDoMes();
    const prontas = linhas.filter(R.temGente);
    if (!prontas.length) {
      avisar('Escolha pelo menos um publicador antes de gerar o PDF.');
      return null;
    }
    const vazias = linhas.length - prontas.length;
    const alertas = [vazias && `${vazias === 1 ? '1 saída sem publicador fica' : `${vazias} saídas sem publicador ficam`} de fora do PDF.`,
      R.conflitos(prontas).size && 'Há alguém escalado duas vezes no mesmo dia e horário.'].filter(Boolean);
    if (alertas.length && !await perguntar(`${alertas.join(' ')} Gerar assim mesmo?`, 'Gerar PDF')) return null;
    return gerarPdf(prontas);
  }

  async function baixarPdf() {
    const pdf = await prepararPdf();
    if (!pdf) return;
    baixarArquivo(pdf.blob, pdf.nome);
    avisar('PDF baixado.');
  }

  async function enviarWhatsapp() {
    const pdf = await prepararPdf();
    if (!pdf) return;
    const arquivo = new File([pdf.blob], pdf.nome, { type: 'application/pdf' });
    // No celular a tela de compartilhar leva o PDF junto; é só escolher o WhatsApp.
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [arquivo] })) {
      try {
        await navigator.share({ files: [arquivo] });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return; // fechou sem enviar
      }
    }
    // No computador nenhum site consegue anexar arquivo no WhatsApp.
    baixarArquivo(pdf.blob, pdf.nome);
    if (await perguntar(`O PDF "${pdf.nome}" foi baixado. No WhatsApp, abra a conversa e anexe esse arquivo como documento.`, 'Abrir WhatsApp')) {
      window.open('https://web.whatsapp.com/', '_blank', 'noopener');
    }
  }

  // --------------------------------------------------------------- navegação

  function desenhar() {
    const pronto = Boolean(estado) && !pedindoSenha;
    $('cofre').hidden = !pedindoSenha;
    $('sair-cofre').hidden = !estado;
    $('titulo-inicio').textContent = pedindoSenha ? 'Ou use um arquivo' : 'Comece pelos seus dados';
    $('inicio').hidden = Boolean(estado);
    $('abas').hidden = $('barra-mes').hidden = !pronto;
    $('montar').hidden = !pronto || aba !== 'montar';
    $('configurar').hidden = !pronto || aba !== 'configurar';
    if (!pronto) return;
    const [ano, mes] = chave.split('-').map(Number);
    $('mes').value = mes;
    $('ano').value = ano;
    if (!estado.meses[chave]) { R.acertarMes(estado, chave); salvar(); }
    for (const b of $('abas').children) b.setAttribute('aria-current', b.dataset.aba === aba ? 'page' : 'false');
    aba === 'montar' ? desenharMontar() : desenharConfigurar();
  }

  function irPara(ano, mes) {
    const d = new Date(ano, mes - 1, 1);
    if (!(d.getFullYear() >= 2020 && d.getFullYear() <= 2099)) return desenhar();
    chave = R.chaveMes(d.getFullYear(), d.getMonth() + 1);
    abertas = new Set();
    desenhar();
  }
  const partes = () => chave.split('-').map(Number);

  $('mes').append(...R.MESES.map((m, i) => el('option', { value: i + 1, textContent: m })));
  $('mes').onchange = () => irPara(partes()[0], Number($('mes').value));
  $('ano').onchange = () => irPara(Number($('ano').value), partes()[1]);
  $('mes-anterior').onclick = () => irPara(partes()[0], partes()[1] - 1);
  $('mes-seguinte').onclick = () => irPara(partes()[0], partes()[1] + 1);
  $('abas').onclick = e => { if (e.target.dataset.aba) { aba = e.target.dataset.aba; desenhar(); } };
  $('nova-linha').onclick = novaLinha;
  $('gerar-pdf').onclick = baixarPdf;
  $('whatsapp').onclick = enviarWhatsapp;
  $('filtro').oninput = desenharPessoas;
  $('nova-pessoa').onsubmit = e => {
    e.preventDefault();
    if (acrescentarPessoa($('nome-novo').value)) { $('nome-novo').value = ''; $('filtro').value = ''; desenharPessoas(); }
  };
  $('periodo').onsubmit = e => { e.preventDefault(); usarPeriodo($('de').value, $('ate').value); };
  $('mes-inteiro').onclick = () => usarPeriodo('', '');
  $('novo-turno').onclick = () => {
    estado.turnos.push({ id: R.novoId(), dia: 6, horario: '', local: '', carrinho: '', semanas: 'TODAS' });
    salvar();
    desenharConfigurar();
    $('turnos').lastElementChild.querySelector('select').focus();
  };
  $('do-zero').onclick = () => { pedindoSenha = false; estado = { versao: 1, turnos: [], pessoas: [], meses: {} }; aba = 'configurar'; salvar(); desenhar(); };
  $('baixar').onclick = () => {
    const d = new Date();
    baixarArquivo(new Blob([JSON.stringify(estado, null, 1)], { type: 'application/json' }),
      `carrinho-dados-${R.chaveMes(d.getFullYear(), d.getMonth() + 1)}-${String(d.getDate()).padStart(2, '0')}.json`);
    avisar('Cópia baixada. Ela tem os nomes, então guarde em lugar seguro.');
  };
  $('apagar').onclick = async () => {
    if (!await perguntar('Apagar pessoas, horários e programações deste aparelho? Sem uma cópia baixada, não dá para recuperar.', 'Apagar tudo')) return;
    localStorage.removeItem(CHAVE);
    localStorage.removeItem(CHAVE_LINK);
    estado = null;
    aba = 'montar';
    pedindoSenha = Boolean(cofre);
    desenhar();
  };
  $('destrancar').onsubmit = destrancar;
  $('buscar-cofre').onclick = async () => {
    await baixarCofre();
    if (await abrirPeloLink()) return;
    pedindoSenha = true;
    desenhar();
    $('senha').focus();
  };
  $('sair-cofre').onclick = () => { pedindoSenha = false; $('senha').value = $('erro-senha').textContent = ''; desenhar(); };
  document.querySelectorAll('[data-carregar]').forEach(b => { b.onclick = () => $('arquivo').click(); });
  $('arquivo').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await carregarArquivo(f); };
  // outra aba do navegador mudou os dados: acompanha, para uma não apagar a outra
  addEventListener('storage', e => { if (e.key === CHAVE) { estado = null; carregarSalvo(); desenhar(); } });

  addEventListener('hashchange', () => { if (receberLink()) procurarCofre(); });

  receberLink();
  carregarSalvo();
  desenhar();
  procurarCofre();
})();
