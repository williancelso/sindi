// O que a Sindi faz pela pessoa, sempre com confirmação.
// Ela propõe ("propor_acao"); o app confere, mostra um cartão com o antes e o depois, e só muda algo
// quando a pessoa toca em Confirmar. Logo depois, dá para desfazer pelo aviso.

const ACOES_IA = ['atualizar_atividade', 'registrar_andamento', 'concluir_atividade', 'responder_morador',
  'marcar_compromisso', 'remarcar_compromisso', 'cancelar_compromisso', 'abrir_orcamento', 'pedir_proposta'];

// a IA pode mandar o código ("atividades/a12", "a12") ou o nome; aqui vira o registro de verdade
const idDe = (v, col) => String(v || '').trim().replace(new RegExp(`^${col}/`), '');
const acharPorNome = (L, v) => { const t = semAcento(String(v || '').trim()); return t ? L.find(x => semAcento(x.nome) === t) || L.find(x => semAcento(x.nome).includes(t)) : null; };
const pessoaIA = v => v ? db.usuarios.find(u => u.id === idDe(v, 'usuarios')) || acharPorNome(db.usuarios, v) : null;
const predioIA = v => v ? db.condominios.find(c => c.id === idDe(v, 'condominios')) || acharPorNome(db.condominios, v) : null;
const fornIA = v => v ? db.fornecedores.find(f => f.id === idDe(v, 'fornecedores')) || acharPorNome(db.fornecedores, v) : null;
const dataOk = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !isNaN(dataDe(v));
const horaOk = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v || '');
const curtoIA = (v, n) => String(v ?? '').trim().slice(0, n);

// confere o que a IA propôs; devolve a ação pronta para o cartão ou o motivo para ela corrigir
function prepararAcao(e) {
  const acao = e?.acao;
  if (!ACOES_IA.includes(acao)) return { erro: 'Ação desconhecida.' };
  const x = { acao, estado: 'pendente', em: Date.now() }; // o cartão vale por um dia: depois disso, a Sindi confere de novo
  if (['atualizar_atividade', 'registrar_andamento', 'concluir_atividade', 'responder_morador', 'abrir_orcamento'].includes(acao)) {
    const a = ativ(idDe(e.codigo, 'atividades')); if (!a) return { erro: 'Não achei a atividade. Use o código, como atividades/a12.' };
    x.alvo = a.id;
  }
  if (['remarcar_compromisso', 'cancelar_compromisso'].includes(acao)) {
    const g = compromisso(idDe(e.codigo, 'eventos')); if (!g) return { erro: 'Não achei o compromisso. Use o código, como eventos/g1.' };
    x.alvo = g.id;
  }
  if (acao === 'pedir_proposta') {
    const o = orc(idDe(e.codigo, 'orcamentos')); if (!o) return { erro: 'Não achei o orçamento. Use o código, como orcamentos/o2.' };
    const f = fornIA(e.fornecedor); if (!f) return { erro: 'Não achei o fornecedor no sistema.' };
    Object.assign(x, { alvo: o.id, fornecedor: f.id });
  }
  if (acao === 'atualizar_atividade') {
    const a = ativ(x.alvo), m = {};
    if (e.status) { if (!STATUS.includes(e.status) || e.status === 'Resolvido') return { erro: `Situação deve ser ${STATUS.filter(s => s !== 'Resolvido').join(', ')}. Para concluir, use concluir_atividade.` }; if (e.status !== a.status) m.status = e.status; }
    if (e.prazo) { if (!dataOk(e.prazo)) return { erro: 'Prazo em AAAA-MM-DD.' }; if (e.prazo !== a.prazo) m.prazo = e.prazo; }
    if (e.prioridade) { const p = PRIOS.find(p => semAcento(p) === semAcento(e.prioridade)); if (!p) return { erro: 'Prioridade desconhecida.' }; if (p !== a.prioridade) m.prioridade = p; }
    if (e.responsavel) { const u = pessoaIA(e.responsavel); if (!u) return { erro: 'Não achei essa pessoa na equipe.' }; if (u.id !== a.responsavel) m.responsavel = u.id; }
    if (!Object.keys(m).length) return { erro: 'Nada muda: a atividade já está assim.' };
    x.mudar = m;
  }
  if (['registrar_andamento', 'concluir_atividade', 'responder_morador'].includes(acao)) {
    x.texto = curtoIA(e.texto, 2000); if (!x.texto) return { erro: 'Falta o texto.' };
    x.publico = acao === 'responder_morador' || e.publico === true;
    if (acao === 'responder_morador' && !ehPedido(ativ(x.alvo))) return { erro: 'Essa atividade não é pedido de morador.' };
    if (acao === 'concluir_atividade' && !aberta(ativ(x.alvo))) return { erro: 'Essa atividade já está concluída.' };
  }
  if (acao === 'marcar_compromisso' || acao === 'remarcar_compromisso') {
    const g = x.alvo ? compromisso(x.alvo) : {}, d = {};
    if (acao === 'marcar_compromisso') {
      d.tipo = Object.keys(COMPROMISSOS).find(t => semAcento(t) === semAcento(e.tipo)) || 'Outro';
      d.titulo = curtoIA(e.titulo, 120) || d.tipo;
      const p = predioIA(e.predio); if (e.predio && !p) return { erro: 'Não achei o prédio.' }; d.condoId = p?.id || db.ui.condo || '';
      if (!dataOk(e.data)) return { erro: 'Falta a data, em AAAA-MM-DD.' };
    }
    if (e.data) { if (!dataOk(e.data)) return { erro: 'Data em AAAA-MM-DD.' }; d.data = e.data; }
    for (const k of ['hora', 'fim']) if (e[k]) { if (!horaOk(e[k])) return { erro: 'Hora em HH:MM.' }; d[k] = e[k]; }
    if (e.local) d.local = curtoIA(e.local, 120);
    const hora = d.hora ?? g.hora, fim = d.fim ?? g.fim;
    if (fim && (!hora || fim <= hora)) return { erro: 'O fim precisa ser depois do começo.' };
    if (acao === 'remarcar_compromisso' && !Object.keys(d).some(k => d[k] !== g[k])) return { erro: 'Nada muda no compromisso.' };
    x.dados = d;
  }
  if (acao === 'abrir_orcamento') {
    x.titulo = curtoIA(e.titulo, 120) || ativ(x.alvo).assunto;
    x.fornecedores = [...new Set((Array.isArray(e.fornecedores) ? e.fornecedores : []).map(v => fornIA(v)?.id).filter(Boolean))].slice(0, 6);
  }
  return { acao: x };
}

// o cartão: o que vai mudar, com o antes e o depois
const deAte = (rot, antes, depois) => `<li>${rot}: ${antes ? `<s>${esc(antes)}</s> → ` : ''}<b>${esc(depois)}</b></li>`;
function linhasAcao(x) {
  const a = x.alvo && ativ(x.alvo), g = x.alvo && compromisso(x.alvo), o = x.alvo && orc(x.alvo);
  const nomeAtiv = a ? `#${a.num} ${a.assunto}` : '';
  const quando = d => [d.data && fmt(d.data), d.hora && `às ${d.hora}${d.fim ? ` até ${d.fim}` : ''}`].filter(Boolean).join(' ');
  switch (x.acao) {
    case 'atualizar_atividade': return ['Mudar a atividade', nomeAtiv, Object.entries(x.mudar).map(([k, v]) => k === 'status' ? deAte('Situação', a?.status, v) : k === 'prazo' ? deAte('Prazo', a?.prazo && fmt(a.prazo), fmt(v)) : k === 'prioridade' ? deAte('Prioridade', a?.prioridade, v) : deAte('Quem cuida', a?.responsavel && nomeUser(a.responsavel), nomeUser(v))).join('')];
    case 'registrar_andamento': return ['Anotar um andamento', nomeAtiv, `<li>${x.publico ? 'O morador também vê' : 'Só a equipe vê'}</li>`, x.texto];
    case 'concluir_atividade': return ['Concluir a atividade', nomeAtiv, '', `Solução: ${x.texto}`];
    case 'responder_morador': return ['Responder ao morador', nomeAtiv, '<li>Fica registrada como a primeira resposta, e eu copio o texto para você colar no WhatsApp</li>', x.texto];
    case 'marcar_compromisso': return ['Marcar na agenda', x.dados.titulo, [x.dados.condoId && nomeCondo(x.dados.condoId), quando(x.dados), x.dados.local].filter(Boolean).map(t => `<li>${esc(t)}</li>`).join('')];
    case 'remarcar_compromisso': return ['Remarcar', g?.titulo || 'compromisso', [x.dados.data || x.dados.hora || x.dados.fim ? deAte('Quando', g && quando(g), quando({ ...g, ...x.dados })) : '', x.dados.local ? deAte('Local', g?.local, x.dados.local) : ''].join('')];
    case 'cancelar_compromisso': return ['Tirar da agenda', g?.titulo || 'compromisso', g ? `<li>${esc([g.condoId && nomeCondo(g.condoId), quando(g)].filter(Boolean).join(' · '))}</li>` : ''];
    case 'abrir_orcamento': { const fs = [...new Set([a?.fornecedorId, ...x.fornecedores].filter(Boolean))]; // o fornecedor da atividade entra junto
      return ['Abrir orçamento', x.titulo, `<li>Da atividade ${esc(nomeAtiv)}</li>${fs.length ? `<li>Pedir proposta a ${esc(fs.map(nomeForn).join(', '))}</li>` : ''}`]; }
    case 'pedir_proposta': return ['Pedir proposta', o ? `#${o.num} ${o.titulo}` : 'orçamento', `<li>Para ${esc(nomeForn(x.fornecedor))}</li>`];
  }
  return ['', '', ''];
}
function cartaoAcao(x, i, j) {
  const [titulo, sobre, lista, texto] = linhasAcao(x);
  const fim = x.estado === 'feito' ? `<span class="acao-feita">${ic('check', 15)} Feito</span>` : x.estado === 'recusado' ? '<span class="small muted">Deixei como estava.</span>'
    : `<button class="btn sm pri" data-act="confirmarAcao" data-arg="${i}|${j}">Confirmar</button><button class="btn sm" data-act="recusarAcao" data-arg="${i}|${j}">Agora não</button>`;
  return `<div class="acao-sindi ${x.estado}"><div class="etiqueta">${esc(titulo)}</div><b>${esc(sobre)}</b>${lista ? `<ul>${lista}</ul>` : ''}${texto ? `<p class="acao-texto">${esc(texto)}</p>` : ''}<div class="indicado-acoes">${fim}</div></div>`;
}

// confirmar: faz a mudança e guarda como estava antes, para o Desfazer
const COLECOES_ACAO = ['atividades', 'eventos', 'orcamentos', 'conversas', 'envios', 'series'];
function executarAcao(x) {
  const a = x.alvo && ativ(x.alvo), agora = { data: hojeIso(), autor: db.ui.userId };
  switch (x.acao) {
    case 'atualizar_atividade': {
      const m = x.mudar, partes = [];
      if (m.status) { a.status = m.status; a.fechamento = ''; partes.push(`status alterado para "${m.status}"`); }
      if (m.prazo) { a.prazo = m.prazo; partes.push(`prazo para ${fmt(m.prazo)}`); }
      if (m.prioridade) { a.prioridade = m.prioridade; partes.push(`prioridade ${m.prioridade}`); }
      if (m.responsavel) { a.responsavel = m.responsavel; partes.push(`com ${nomeUser(m.responsavel)}`); disparar('Atividade atribuída', { resumo: `#${a.num} ${a.assunto} para ${nomeUser(m.responsavel)}`, condoId: a.condoId }); }
      a.acompanhamentos.push({ ...agora, texto: `Pela Sindi: ${partes.join(', ')}.`, publico: false });
      return `Pronto. #${a.num} atualizada.`;
    }
    case 'registrar_andamento': a.acompanhamentos.push({ ...agora, texto: x.texto, publico: x.publico }); return `Anotei em #${a.num}.`;
    case 'concluir_atividade': concluir(a, x.texto); return `#${a.num} concluída.`;
    case 'responder_morador': {
      const c = conversaDe(a);
      a.respondidoEm = a.respondidoEm || new Date().toISOString(); if (a.status === 'Pendente') a.status = 'Em andamento';
      a.acompanhamentos.push({ ...agora, texto: x.texto, publico: true });
      if (c) { novaMsg(c, { de: 'equipe', autor: db.ui.userId, texto: assinar(x.texto), hora: horaAgora() }); c.lida = true; if (['Pendentes', 'IA'].includes(c.fila)) c.fila = 'Em andamento'; }
      navigator.clipboard?.writeText(x.texto).catch(() => {});
      return 'Resposta guardada e copiada. Agora é só colar no WhatsApp do morador.';
    }
    case 'marcar_compromisso': db.eventos.push({ id: uid('g'), obs: '', local: '', hora: '', fim: '', ...x.dados }); return `${x.dados.titulo} está na agenda.`;
    case 'remarcar_compromisso': Object.assign(compromisso(x.alvo), x.dados); return 'Compromisso remarcado.';
    case 'cancelar_compromisso': { const g = compromisso(x.alvo); db.eventos = db.eventos.filter(e => e.id !== x.alvo); return `${g.titulo} saiu da agenda.`; }
    case 'abrir_orcamento': {
      const o = criarOrcamento(a, x.titulo);
      for (const f of x.fornecedores) if (!o.propostas.some(p => p.fornecedorId === f)) o.propostas.push({ fornecedorId: f, valor: 0, status: 'Pendente' });
      o.propostas.forEach(p => solicitar(o, p));
      return `Orçamento #${o.num} aberto${o.propostas.length ? ` e pedido a ${conta(o.propostas.length, 'fornecedor', 'fornecedores')}` : ''}.`;
    }
    case 'pedir_proposta': {
      const o = orc(x.alvo); let p = o.propostas.find(p => p.fornecedorId === x.fornecedor);
      if (!p) { p = { fornecedorId: x.fornecedor, valor: 0, status: 'Pendente' }; o.propostas.push(p); }
      solicitar(o, p); return `Pedi a proposta a ${nomeForn(x.fornecedor)}.`;
    }
  }
}
const acaoDaFala = arg => { const [i, j] = String(arg).split('|').map(Number); return db.conversaSindi[i]?.acoes?.[j]; };
acoes.confirmarAcao = arg => {
  const x = acaoDaFala(arg); if (!x || x.estado !== 'pendente') return;
  // a ação foi preparada antes; confere de novo, porque o sistema pode ter mudado desde então
  const sumiu = x.alvo && !(ativ(x.alvo) || compromisso(x.alvo) || orc(x.alvo)), a = x.alvo && ativ(x.alvo);
  const motivo = sumiu ? 'Esse registro não existe mais. Deixei como estava.'
    : x.em && Date.now() - x.em > 86400000 ? 'Esse cartão é de outro dia, e o sistema pode ter mudado. Peça de novo que eu confiro.'
    : a && !aberta(a) && ['atualizar_atividade', 'concluir_atividade', 'registrar_andamento', 'abrir_orcamento'].includes(x.acao) ? `#${a.num} já foi concluída. Deixei como estava.` : '';
  if (motivo) { toast(motivo); x.estado = 'recusado'; salvar(); return render(); }
  const antes = JSON.stringify(Object.fromEntries(COLECOES_ACAO.map(k => [k, db[k]])));
  const msg = executarAcao(x); x.estado = 'feito'; salvar(); render();
  toast(msg, { desfazer: () => { Object.assign(db, JSON.parse(antes)); x.estado = 'pendente'; } });
};
acoes.recusarAcao = arg => { const x = acaoDaFala(arg); if (!x) return; x.estado = 'recusado'; salvar(); render(); };
// na próxima pergunta, ela sabe o que foi confirmado
const ESTADO_ACAO = { pendente: 'ainda sem resposta', feito: 'confirmada e feita', recusado: 'a pessoa não quis' };
const resumoAcoes = m => (m.acoes || []).length ? `\n(Ações propostas: ${m.acoes.map(x => `${linhasAcao(x)[0]} ${linhasAcao(x)[1]}: ${ESTADO_ACAO[x.estado]}`).join('; ')}.)` : '';
