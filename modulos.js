// Notificações, Orçamentos, Pagamentos, Fornecedores, Documentos, Inventário, Férias, Condomínios, Minha conta e Ajuda.

// ================= NOTIFICAÇÕES A MORADORES =================
const SITUACOES = ['Rascunho', 'Com o jurídico', 'Para enviar', 'Enviada ao morador', 'Defesa recebida', 'Concluída'];
let abaNotif = 'Todas';
const corSit = s => ({ Rascunho: '', 'Com o jurídico': 'roxo', 'Para enviar': 'laranja', 'Enviada ao morador': 'azul', 'Defesa recebida': 'vermelho', Concluída: 'verde' }[s]);
function etapaSugerida(condoId, unidade, infracao, ignorarId) {
  const r = db.config.regras;
  const antes = db.notificacoes.filter(n => n.id !== ignorarId && n.condoId === condoId && semAcento(n.unidade) === semAcento(unidade) && semAcento(n.infracao) === semAcento(infracao) && n.decisao !== 'Cancelada' && n.situacao !== 'Rascunho' && diasAte(n.dataFato) >= -r.janela);
  return { etapa: r.escada[Math.min(antes.length, r.escada.length - 1)], reincidencias: antes.length };
}
rotas.notificacoes = () => {
  let L = doCondo(db.notificacoes);
  const n = s => L.filter(x => x.situacao === s).length;
  if (abaNotif !== 'Todas') L = L.filter(x => x.situacao === abaNotif);
  return `<div class="row"><div><h1>Notificações a moradores</h1><p class="sub">Criação, envio ao morador, defesa, decisão do síndico e cobrança.</p></div><span class="spacer"></span>
    <button class="btn" data-act="regrasNotif">Regras de notificação</button><button class="btn pri" data-act="novaNotif">+ Nova notificação</button></div>
  ${abas([['Todas', 'Todas'], ...SITUACOES.map(s => [s, `${s} (${n(s)})`])], abaNotif, 'abaNotif')}
  ${tabela([{ t: '#', f: x => x.num }, { t: 'Condomínio', f: x => esc(nomeCondo(x.condoId)) }, { t: 'Unidade', f: x => esc(x.unidade) }, { t: 'Infração', f: x => esc(x.infracao) }, { t: 'Etapa', f: x => tag(x.etapa, x.etapa === 'Multa' ? 'vermelho' : '') }, { t: 'Situação', f: x => tag(x.situacao, corSit(x.situacao)) }, { t: 'Data do fato', f: x => fmt(x.dataFato) }, { t: 'Prazo de defesa', f: x => fmt(x.prazoDefesa) }],
    L.slice().sort((a, b) => b.num - a.num), { attrs: x => `data-act="abrirNotif" data-arg="${x.id}"` })}`;
};
acoes.abaNotif = a => { abaNotif = a; render(); };
acoes.novaNotif = () => formulario({ titulo: 'Nova notificação', textoSalvar: 'Criar rascunho', campos: [
  { k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true, padrao: db.ui.condo }, { k: 'unidade', rotulo: 'Unidade', obrig: true },
  { k: 'infracao', rotulo: 'Infração', obrig: true, dica: 'Ex.: Barulho após as 22h' }, { k: 'dataFato', rotulo: 'Data do fato', tipo: 'date', padrao: hojeIso(), obrig: true },
  { k: 'provas', rotulo: 'Provas e descrição', tipo: 'textarea', inteiro: true }], largo: true,
  aoSalvar: d => { const s = etapaSugerida(d.condoId, d.unidade, d.infracao); db.notificacoes.push({ id: uid('n'), num: Math.max(0, ...db.notificacoes.map(x => x.num)) + 1, ...d, etapa: s.etapa, situacao: 'Rascunho', prazoDefesa: '', decisao: '' }); toast(`Rascunho criado. Etapa sugerida: ${s.etapa} (${s.reincidencias} ocorrência(s) anteriores)`); } });
acoes.abrirNotif = id => {
  const x = db.notificacoes.find(n => n.id === id); const s = etapaSugerida(x.condoId, x.unidade, x.infracao, x.id);
  const passos = { Rascunho: [['juridico', 'Mandar para o jurídico'], ['paraEnviar', 'Aprovar para envio']], 'Com o jurídico': [['paraEnviar', 'Jurídico aprovou']], 'Para enviar': [['enviar', 'Enviar ao morador']],
    'Enviada ao morador': [['defesa', 'Registrar defesa'], ['semDefesa', 'Prazo acabou sem defesa']], 'Defesa recebida': [['manter', 'Manter a notificação'], ['cancelar', 'Cancelar (defesa aceita)']], Concluída: [] }[x.situacao];
  abrirModal({ titulo: `Notificação #${x.num} · ${nomeCondo(x.condoId)} · unidade ${x.unidade}`, largo: true, corpo: `
    <div class="row mb">${tag(x.situacao, corSit(x.situacao))}${tag('Etapa: ' + x.etapa)}${x.decisao ? tag('Decisão: ' + x.decisao, x.decisao === 'Mantida' ? 'vermelho' : 'verde') : ''}</div>
    <div class="info"><div><b>Infração</b>${esc(x.infracao)}</div><div><b>Data do fato</b>${fmt(x.dataFato)}</div><div><b>Prazo de defesa</b>${fmt(x.prazoDefesa)}</div></div>
    ${x.situacao === 'Rascunho' ? `<p class="mt small">A reincidência sugere <b>${s.etapa}</b> (${s.reincidencias} ocorrência(s) da mesma infração nos últimos ${db.config.regras.janela} dias).</p>
      <label class="f"><span>Etapa</span><select id="notifEtapa">${[...new Set(db.config.regras.escada)].map(e => `<option ${e === x.etapa ? 'selected' : ''}>${e}</option>`).join('')}</select></label>
      <label class="f"><span>Provas</span><textarea id="notifProvas">${esc(x.provas)}</textarea></label>` : `<h3 class="mt">Provas</h3><p>${esc(x.provas) || '—'}</p>`}
    ${x.defesa ? `<h3>Defesa do morador</h3><p>${esc(x.defesa)}</p>` : ''}
    ${x.situacao === 'Enviada ao morador' || x.situacao === 'Para enviar' ? `<h3>Texto do documento</h3><div class="card small" style="white-space:pre-wrap">${esc(textoNotificacao(x))}</div>` : ''}`,
    rodape: `<button class="btn" data-fechar>Fechar</button>${passos.map(([k, t]) => `<button class="btn pri" data-act="passoNotif" data-arg="${x.id}|${k}">${t}</button>`).join('')}` });
};
function textoNotificacao(x) {
  const r = db.config.regras;
  return `${db.empresa.nome} · ${nomeCondo(x.condoId)}\n\nÀ unidade ${x.unidade},\n\nRegistramos em ${fmt(x.dataFato)} a seguinte ocorrência: ${x.infracao}, em desacordo com o Regimento Interno e a Convenção do condomínio.\nEtapa: ${x.etapa.toUpperCase()}.\n\nO(a) condômino(a) pode apresentar defesa em até ${r.prazoDefesa} dias úteis${x.prazoDefesa ? ` (até ${fmt(x.prazoDefesa)})` : ''} e deve regularizar a situação em até ${r.prazoRegularizar} dias úteis. A defesa será julgada pelo ${r.julga}.\n\nAtenciosamente,\nAdministração`;
}
acoes.passoNotif = arg => {
  const [id, k] = arg.split('|'); const x = db.notificacoes.find(n => n.id === id);
  if (x.situacao === 'Rascunho') { x.etapa = $('#notifEtapa').value; x.provas = $('#notifProvas').value; }
  if (k === 'juridico') x.situacao = 'Com o jurídico';
  if (k === 'paraEnviar') x.situacao = 'Para enviar';
  if (k === 'enviar') { x.situacao = 'Enviada ao morador'; x.prazoDefesa = somaDiasUteis(hojeIso(), db.config.regras.prazoDefesa); db.envios.unshift({ id: uid('m'), quando: new Date().toISOString(), gatilho: 'Notificação ao morador', para: 'Unidade ' + x.unidade, texto: `${x.etapa}: ${x.infracao}`, condoId: x.condoId }); }
  if (k === 'defesa') { abrirModal({ titulo: 'Registrar defesa', corpo: '<textarea id="txtDefesa" placeholder="O que o morador alegou?"></textarea>', rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnDef">Registrar</button>`, aoAbrir: () => { $('#btnDef').onclick = () => { x.defesa = $('#txtDefesa').value; x.situacao = 'Defesa recebida'; salvar(); fecharModal(); render(); toast(`Defesa registrada. Quem julga: ${db.config.regras.julga}`); }; } }); return; }
  if (k === 'semDefesa' || k === 'manter') { x.situacao = 'Concluída'; x.decisao = 'Mantida'; }
  if (k === 'cancelar') { x.situacao = 'Concluída'; x.decisao = 'Cancelada'; }
  salvar(); fecharModal(); render(); toast('Notificação: ' + x.situacao);
};
acoes.regrasNotif = () => { const r = db.config.regras; formulario({ titulo: 'Regras de notificação', largo: true, campos: [
  { k: 'prazoDefesa', rotulo: 'Prazo de defesa (dias úteis)', tipo: 'number' }, { k: 'prazoRegularizar', rotulo: 'Prazo para regularizar (dias úteis)', tipo: 'number' },
  { k: 'janela', rotulo: 'Janela de reincidência (dias)', tipo: 'number' }, { k: 'julga', rotulo: 'Quem julga a defesa', tipo: 'select', opcoes: ['Conselho', 'Síndico', 'Assembleia'], semVazio: true },
  { k: 'escada', rotulo: 'Escada de etapas (separe por vírgula)', inteiro: true }], valores: { ...r, escada: r.escada.join(', ') },
  aoSalvar: d => { Object.assign(r, d, { escada: d.escada.split(',').map(s => s.trim()).filter(Boolean) }); } }); };

// ================= ORÇAMENTOS =================
const ETAPAS_ORC = ['Levantamento', 'Cotação', 'Análise', 'Aprovação do conselho', 'Contratação'];
const corOrc = s => ({ Aprovado: 'verde', Cancelado: '', 'Em progresso': 'azul' }[s] || 'laranja');
rotas.orcamentos = () => {
  const L = doCondo(db.orcamentos);
  return `<div class="row"><div><h1>Orçamentos</h1><p class="sub">Todo orçamento nasce de uma atividade. Mínimo de 3 cotações.</p></div><span class="spacer"></span><button class="btn pri" data-act="novoOrc">+ Cadastrar</button></div>
  <div class="grid g3 mb"><div class="card"><b style="font-size:22px">${L.filter(o => !['Aprovado', 'Cancelado'].includes(o.status)).length}</b><div class="muted">em aberto</div></div><div class="card"><b style="font-size:22px">${L.filter(o => o.status === 'Aprovado').length}</b><div class="muted">aprovados</div></div><div class="card"><b style="font-size:22px">${brl(L.filter(o => o.status === 'Aprovado').reduce((s, o) => s + Math.max(0, ...o.propostas.filter(p => p.status === 'Aprovada').map(p => p.valor)), 0))}</b><div class="muted">valor aprovado</div></div></div>
  ${tabela([{ t: 'Nº', f: o => '#' + o.num }, { t: 'Condomínio', f: o => esc(nomeCondo(o.condoId)) }, { t: 'Título', f: o => `<b>${esc(o.titulo)}</b>` }, { t: 'Cotações', f: o => { const n = o.propostas.filter(p => p.valor > 0).length; return `<div class="bar" style="width:90px"><i style="width:${Math.min(100, n / 3 * 100)}%"></i></div><span class="small muted">${n}/3</span>`; } }, { t: 'Etapa', f: o => esc(o.etapa || 'Cotação') }, { t: 'Responsável', f: o => esc(nomeUser(o.responsavel)) }, { t: 'Status', f: o => tag(o.status, corOrc(o.status)) + (!['Aprovado', 'Cancelado'].includes(o.status) && diasAte(o.prazo) < 0 ? ' ' + tag('Vencido', 'vermelho') : '') }, { t: 'Prazo', f: o => fmt(o.prazo) }],
    L, { attrs: o => `data-go="#/orcamento/${o.id}"` })}`;
};
function criarOrcamento(a, titulo) {
  const o = { id: uid('o'), num: Math.max(300, ...db.orcamentos.map(x => x.num)) + 1, condoId: a.condoId, atividadeId: a.id, titulo: titulo || a.assunto, status: 'Pendente', etapa: 'Levantamento', prazo: somaDias(hojeIso(), 7), responsavel: db.ui.userId,
    propostas: a.fornecedorId ? [{ fornecedorId: a.fornecedorId, valor: 0, status: 'Pendente' }] : [] };
  db.orcamentos.unshift(o); return o;
}
acoes.novoOrcDeAtiv = id => { const o = criarOrcamento(ativ(id)); salvar(); location.hash = '#/orcamento/' + o.id; };
acoes.novoOrc = () => formulario({ titulo: 'Novo orçamento', campos: [{ k: 'atividadeId', rotulo: 'Atividade de origem', tipo: 'select', obrig: true, opcoes: () => doCondo(db.atividades).filter(aberta).map(a => ({ v: a.id, t: `#${a.num} ${a.assunto} · ${nomeCondo(a.condoId)}` })) }, { k: 'titulo', rotulo: 'Título (vazio = assunto da atividade)' }],
  aoSalvar: d => { const o = criarOrcamento(ativ(d.atividadeId), d.titulo); setTimeout(() => location.hash = '#/orcamento/' + o.id); } });
rotas.orcamento = id => {
  const o = db.orcamentos.find(x => x.id === id); if (!o) return '<p>Orçamento não encontrado.</p>';
  const a = ativ(o.atividadeId); const cot = o.propostas.filter(p => p.valor > 0).length; const fechado = ['Aprovado', 'Cancelado'].includes(o.status);
  const props = o.propostas.map((p, i) => ({ ...p, i })).sort((x, y) => (x.valor || 1e12) - (y.valor || 1e12));
  return `<div class="row"><button class="btn sm" data-go="#/orcamentos">← Orçamentos</button><span class="spacer"></span>${!fechado ? `<button class="btn sm" data-act="editarOrc" data-arg="${o.id}">Editar</button><button class="btn sm danger" data-act="cancelarOrc" data-arg="${o.id}">Cancelar orçamento</button>` : ''}</div>
  <div class="row mt"><h1 style="margin:0">${esc(nomeCondo(o.condoId))} · Orçamento #${o.num} · ${esc(o.titulo)}</h1>${tag(o.status, corOrc(o.status))}${!fechado && diasAte(o.prazo) < 0 ? tag('Vencido', 'vermelho') : ''}</div>
  <div class="card mt row"><div style="flex:1">Etapa: <b>${esc(o.etapa || 'Cotação')}</b> · Responsável: <b>${esc(nomeUser(o.responsavel))}</b> · Prazo: ${fmt(o.prazo)}${a ? ` · Atividade: <a href="#/atividade/${a.id}">#${a.num} ${esc(a.assunto)}</a>` : ''}</div>
    <div style="width:220px"><div class="small muted">${cot}/3 cotações</div><div class="bar"><i style="width:${Math.min(100, cot / 3 * 100)}%"></i></div></div></div>
  ${!fechado ? `<div class="row mt"><select id="addForn" style="max-width:340px"><option value="">+ Adicionar fornecedor…</option>${db.fornecedores.filter(f => !o.propostas.some(p => p.fornecedorId === f.id)).map(f => `<option value="${f.id}">${esc(f.nome)} · ${esc(f.servicos)}</option>`).join('')}</select><button class="btn" data-act="addFornOrc" data-arg="${o.id}">Adicionar</button><span class="spacer"></span>
    <button class="btn ia" data-act="solicitarTodos" data-arg="${o.id}">Enviar solicitação aos fornecedores</button>${cot ? `<button class="btn" data-act="insightsOrc" data-arg="${o.id}">O que a Sindi viu</button>` : ''}</div>` : ''}
  <h3 class="mt">Propostas (do menor para o maior valor)</h3>
  <div class="grid g3">${props.map(p => `<div class="card"><div class="row"><b style="flex:1">${esc(nomeForn(p.fornecedorId))}</b>${tag(p.status, p.status === 'Aprovada' ? 'verde' : p.status === 'Recusada' ? '' : 'laranja')}</div>
    <div style="font-size:22px;font-weight:700;margin:10px 0;color:var(--azul)">${p.valor ? brl(p.valor) : '—'}</div>${p.obs ? `<p class="small">${esc(p.obs)}</p>` : ''}
    ${!fechado ? `<div class="row"><button class="btn sm" data-act="solicitarUm" data-arg="${o.id}|${p.i}">Solicitar</button><button class="btn sm" data-act="preencherProp" data-arg="${o.id}|${p.i}">Preencher</button>${p.valor ? `<button class="btn sm ok" data-act="aprovarProp" data-arg="${o.id}|${p.i}">Aprovar</button>` : ''}<button class="btn sm danger" data-act="removerProp" data-arg="${o.id}|${p.i}">×</button></div>` : ''}</div>`).join('') || '<div class="card empty">Adicione fornecedores para pedir cotações.</div>'}</div>`;
};
const orc = id => db.orcamentos.find(x => x.id === id);
acoes.addFornOrc = id => { const v = $('#addForn').value; if (!v) return; orc(id).propostas.push({ fornecedorId: v, valor: 0, status: 'Pendente' }); salvar(); render(); };
function solicitar(o, p) { p.status = 'Solicitada'; if (o.status === 'Pendente') o.status = 'Em progresso'; disparar('Orçamento solicitado', { resumo: `${nomeForn(p.fornecedorId)}: orçamento "${o.titulo}" no ${nomeCondo(o.condoId)}, envio até ${fmt(o.prazo)}`, condoId: o.condoId }); }
acoes.solicitarTodos = id => { const o = orc(id); const L = o.propostas.filter(p => p.status === 'Pendente'); if (!L.length) return toast('Todos já foram solicitados.'); L.forEach(p => solicitar(o, p)); salvar(); render(); toast(`Solicitação enviada a ${L.length} fornecedor(es)`); };
acoes.solicitarUm = arg => { const [id, i] = arg.split('|'); const o = orc(id); solicitar(o, o.propostas[i]); salvar(); render(); };
acoes.removerProp = arg => { const [id, i] = arg.split('|'); orc(id).propostas.splice(Number(i), 1); salvar(); render(); };
acoes.preencherProp = arg => { const [id, i] = arg.split('|'); const o = orc(id); const p = o.propostas[i]; formulario({ titulo: 'Proposta de ' + nomeForn(p.fornecedorId), campos: [{ k: 'valor', rotulo: 'Valor (R$)', tipo: 'number', obrig: true }, { k: 'obs', rotulo: 'Observações', tipo: 'textarea' }], valores: p,
  aoSalvar: d => { Object.assign(p, d, { status: 'Recebida' }); if (o.status === 'Pendente') o.status = 'Em progresso'; } }); };
acoes.aprovarProp = arg => { const [id, i] = arg.split('|'); const o = orc(id); const p = o.propostas[i];
  confirmar(`Aprovar a proposta de ${nomeForn(p.fornecedorId)} por ${brl(p.valor)}? As outras serão recusadas e um pagamento pendente será criado.`, () => {
    o.propostas.forEach(x => x.status = x === p ? 'Aprovada' : 'Recusada'); o.status = 'Aprovado';
    db.pagamentos.unshift({ id: uid('p'), condoId: o.condoId, titulo: o.titulo, categoria: 'Orçamento aprovado', tipo: 'Boleto', valor: p.valor, vencimento: somaDias(hojeIso(), 30), fornecedorId: p.fornecedorId, status: 'Pendente', nf: '', orcamentoId: o.id });
    const a = ativ(o.atividadeId); if (a) { a.fornecedorId = p.fornecedorId; a.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: `Orçamento #${o.num} aprovado: ${nomeForn(p.fornecedorId)}, ${brl(p.valor)}.`, publico: false }); }
    disparar('Orçamento aprovado', { resumo: `${nomeForn(p.fornecedorId)}: orçamento "${o.titulo}" aprovado (${brl(p.valor)})`, condoId: o.condoId });
  }, 'Aprovar'); };
acoes.editarOrc = id => { const o = orc(id); formulario({ titulo: 'Editar orçamento #' + o.num, campos: [{ k: 'titulo', rotulo: 'Título', obrig: true }, { k: 'etapa', rotulo: 'Etapa', tipo: 'select', opcoes: ETAPAS_ORC, semVazio: true }, { k: 'responsavel', rotulo: 'Responsável', tipo: 'select', opcoes: optUsers, semVazio: true }, { k: 'prazo', rotulo: 'Prazo', tipo: 'date' }], valores: { ...o, etapa: o.etapa || 'Cotação' }, aoSalvar: d => Object.assign(o, d) }); };
acoes.cancelarOrc = id => confirmar('Cancelar este orçamento?', () => { orc(id).status = 'Cancelado'; }, 'Cancelar orçamento');
acoes.insightsOrc = id => { const o = orc(id); const v = o.propostas.filter(p => p.valor > 0).sort((a, b) => a.valor - b.valor); const media = v.reduce((s, p) => s + p.valor, 0) / v.length; const menor = v[0];
  abrirModal({ titulo: 'O que a Sindi viu no orçamento', corpo: `<ul><li>Menor proposta: <b>${esc(nomeForn(menor.fornecedorId))}</b>, ${brl(menor.valor)} (${media ? Math.round((1 - menor.valor / media) * 100) : 0}% abaixo da média de ${brl(media)}).</li>
    <li>Avaliação do fornecedor: ${forn(menor.fornecedorId)?.avaliacao ? estrelas(forn(menor.fornecedorId).avaliacao) : 'sem avaliação'}.</li>
    ${v.length < 3 ? `<li>Ainda faltam ${3 - v.length} cotação(ões) para o mínimo de 3.</li>` : '<li>Resolvido: já tem as 3 cotações mínimas.</li>'}
    ${v.length > 1 && v.at(-1).valor > menor.valor * 1.5 ? '<li>A maior proposta passa 50% da menor: vale conferir se o escopo é o mesmo.</li>' : ''}</ul>` }); };

// ================= PAGAMENTOS =================
const CAMPOS_PAG = [{ k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true }, { k: 'titulo', rotulo: 'Título do pagamento', obrig: true },
  { k: 'categoria', rotulo: 'Grupo › categoria', tipo: 'select', opcoes: optCats('pagamentos') }, { k: 'tipo', rotulo: 'Tipo do pagamento', tipo: 'select', opcoes: ['Boleto', 'PIX', 'Transferência', 'Cartão'] },
  { k: 'valor', rotulo: 'Valor (R$)', tipo: 'number', obrig: true }, { k: 'vencimento', rotulo: 'Data de vencimento', tipo: 'date', obrig: true }, { k: 'fornecedorId', rotulo: 'Fornecedor', tipo: 'select', opcoes: optForns },
  { k: 'nf', rotulo: 'Nota fiscal' }, { k: 'obs', rotulo: 'Observação', tipo: 'textarea', inteiro: true }];
const situPag = p => p.status === 'Pago' ? ['Pago', 'verde'] : diasAte(p.vencimento) < 0 ? ['Vencido', 'vermelho'] : ['A pagar', 'laranja'];
rotas.pagamentos = () => {
  const L = doCondo(db.pagamentos).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const soma = f => brl(L.filter(f).reduce((s, p) => s + Number(p.valor), 0));
  return `<div class="row"><div><h1>Pagamentos</h1><p class="sub">Contas dos condomínios, com fornecedor e nota fiscal.</p></div><span class="spacer"></span><button class="btn" data-act="relPag">Gerar relatório</button><button class="btn pri" data-act="novoPag">+ Cadastrar</button></div>
  <div class="grid g3 mb"><div class="card"><b style="font-size:20px">${soma(p => situPag(p)[0] === 'A pagar')}</b><div class="muted">a pagar</div></div><div class="card"><b style="font-size:20px;color:var(--vermelho)">${soma(p => situPag(p)[0] === 'Vencido')}</b><div class="muted">vencido</div></div><div class="card"><b style="font-size:20px;color:var(--verde)">${soma(p => p.status === 'Pago')}</b><div class="muted">pago</div></div></div>
  ${tabela([{ t: 'Título', f: p => `<b>${esc(p.titulo)}</b>` }, { t: 'Condomínio', f: p => esc(nomeCondo(p.condoId)) }, { t: 'Status', f: p => tag(...situPag(p)) }, { t: 'Categoria', f: p => esc(p.categoria) }, { t: 'Fornecedor', f: p => esc(nomeForn(p.fornecedorId)) }, { t: 'Tipo', f: p => esc(p.tipo) }, { t: 'Vencimento', f: p => fmt(p.vencimento) }, { t: 'Valor', f: p => brl(p.valor) }, { t: 'NF', f: p => esc(p.nf || '—') },
    { t: '', f: p => p.status !== 'Pago' ? `<button class="btn sm ok" data-act="pagar" data-arg="${p.id}">Marcar pago</button>` : '' }], L, { attrs: p => `data-act="editPag" data-arg="${p.id}"` })}`;
};
acoes.novoPag = () => formulario({ titulo: 'Novo pagamento', campos: CAMPOS_PAG, largo: true, valores: { condoId: db.ui.condo }, aoSalvar: d => { db.pagamentos.unshift({ id: uid('p'), status: 'Pendente', ...d }); } });
acoes.editPag = id => { const p = db.pagamentos.find(x => x.id === id); formulario({ titulo: 'Editar pagamento', campos: CAMPOS_PAG, largo: true, valores: p, aoSalvar: d => Object.assign(p, d) }); };
acoes.pagar = id => { db.pagamentos.find(x => x.id === id).status = 'Pago'; salvar(); render(); toast('Pagamento marcado como pago'); };
acoes.relPag = () => baixar('pagamentos.csv', csv([['Título', 'Condomínio', 'Status', 'Categoria', 'Fornecedor', 'Tipo', 'Vencimento', 'Valor', 'NF'], ...doCondo(db.pagamentos).map(p => [p.titulo, nomeCondo(p.condoId), situPag(p)[0], p.categoria, nomeForn(p.fornecedorId), p.tipo, fmt(p.vencimento), String(p.valor).replace('.', ','), p.nf])]), 'text/csv');

// ================= FORNECEDORES =================
const CAMPOS_FORN = [{ k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'doc', rotulo: 'CPF ou CNPJ' }, { k: 'contato', rotulo: 'Nome do contato' }, { k: 'email', rotulo: 'E-mail', tipo: 'email' },
  { k: 'celular', rotulo: 'Celular (WhatsApp)' }, { k: 'telefone', rotulo: 'Telefone fixo' }, { k: 'servicos', rotulo: 'Tipo de serviço', tipo: 'select', opcoes: optCats('fornecedores'), obrig: true }, { k: 'avaliacao', rotulo: 'Avaliação (1 a 5)', tipo: 'number' },
  { k: 'site', rotulo: 'Site', dica: 'www.exemplo.com.br' }, { k: 'cep', rotulo: 'CEP' }, { k: 'endereco', rotulo: 'Rua e número' }, { k: 'complemento', rotulo: 'Complemento' }, { k: 'bairro', rotulo: 'Bairro' }, { k: 'cidade', rotulo: 'Cidade' }, { k: 'uf', rotulo: 'UF' }, { k: 'obs', rotulo: 'Observações', tipo: 'textarea', inteiro: true }];
rotas.fornecedores = () => `<div class="row"><div><h1>Fornecedores</h1><p class="sub">Quem presta serviço aos condomínios.</p></div><span class="spacer"></span><button class="btn" data-act="relForn">Gerar relatório</button><button class="btn pri" data-act="novoForn">+ Cadastrar</button></div>
  ${tabela([{ t: 'Nome', f: f => `<b>${esc(f.nome)}</b>` }, { t: 'Serviços', f: f => tag(f.servicos) }, { t: 'Avaliação', f: f => estrelas(f.avaliacao) }, { t: 'Contato', f: f => esc(f.contato) }, { t: 'E-mail', f: f => esc(f.email) }, { t: 'Celular', f: f => esc(f.celular) }, { t: 'Cidade', f: f => esc([f.cidade, f.uf].filter(Boolean).join('/') || '—') },
    { t: 'Atividades', f: f => db.atividades.filter(a => a.fornecedorId === f.id).length }], db.fornecedores, { attrs: f => `data-act="editForn" data-arg="${f.id}"` })}`;
acoes.novoForn = () => formulario({ titulo: 'Novo fornecedor', campos: CAMPOS_FORN, largo: true, aoSalvar: d => { db.fornecedores.push({ id: uid('f'), ...d }); } });
acoes.editForn = id => { const f = forn(id); formulario({ titulo: 'Editar fornecedor', campos: CAMPOS_FORN, largo: true, valores: f, aoSalvar: d => Object.assign(f, d) }); };
acoes.relForn = () => baixar('fornecedores.csv', csv([['Nome', 'CPF/CNPJ', 'Serviço', 'Avaliação', 'Contato', 'E-mail', 'Celular', 'Site', 'Endereço', 'Cidade', 'UF'], ...db.fornecedores.map(f => [f.nome, f.doc, f.servicos, f.avaliacao, f.contato, f.email, f.celular, f.site, [f.endereco, f.complemento, f.bairro].filter(Boolean).join(', '), f.cidade, f.uf])]), 'text/csv');

// ================= DOCUMENTOS =================
const CAMPOS_DOC = [{ k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true }, { k: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: ['Contrato', 'Apólice de seguro', 'AVCB', 'Regimento interno', 'Convenção', 'Ata de assembleia', 'Laudo', 'Outros'], obrig: true },
  { k: 'titulo', rotulo: 'Título', obrig: true }, { k: 'fornecedorId', rotulo: 'Fornecedor', tipo: 'select', opcoes: optForns }, { k: 'vigencia', rotulo: 'Vigência até', tipo: 'date' }, { k: 'valor', rotulo: 'Valor (R$)', tipo: 'number' },
  { k: 'renovacao', rotulo: 'Renovação', tipo: 'select', opcoes: ['Automática', 'Manual'] }, { k: 'arquivo', rotulo: 'Arquivo (nome)' },
  { k: 'moradores', rotulo: 'Disponibilizar para os moradores', tipo: 'check' }, { k: 'assistente', rotulo: 'Usar com a Sindi', tipo: 'check' },
  { k: 'texto', rotulo: 'Texto do documento para a Sindi consultar (opcional)', tipo: 'textarea', inteiro: true }];
const situDoc = d => !d.vigencia ? ['Sem vencimento', ''] : diasAte(d.vigencia) < 0 ? ['Vencido', 'vermelho'] : diasAte(d.vigencia) <= 60 ? [`Vence em ${diasAte(d.vigencia)} dias`, 'laranja'] : ['Vigente', 'verde'];
rotas.documentos = () => `<div class="row"><div><h1>Documentos</h1><p class="sub">Contratos, apólices, AVCB e regimentos. Os que vencem em 60 dias aparecem no Início.</p></div><span class="spacer"></span><button class="btn pri" data-act="novoDoc">+ Cadastrar</button></div>
  ${tabela([{ t: 'Condomínio', f: d => esc(nomeCondo(d.condoId)) }, { t: 'Título', f: d => `<b>${esc(d.titulo)}</b>` }, { t: 'Tipo', f: d => esc(d.tipo) }, { t: 'Vigência', f: d => fmt(d.vigencia) }, { t: 'Situação', f: d => tag(...situDoc(d)) },
    { t: 'Arquivos', f: d => d.arquivo ? `<span class="small">${esc(d.arquivo)}</span>` : '<span class="small muted">sem arquivo</span>' }, { t: 'Moradores', f: d => d.moradores ? tag('Sim', 'verde') : '—' }, { t: 'Sindi', f: d => d.assistente ? tag('Usa', 'roxo') : '—' }], doCondo(db.documentos).sort((a, b) => (a.vigencia || '9').localeCompare(b.vigencia || '9')), { attrs: d => `data-act="editDoc" data-arg="${d.id}"` })}`;
acoes.novoDoc = () => formulario({ titulo: 'Novo documento', campos: CAMPOS_DOC, largo: true, valores: { condoId: db.ui.condo }, aoSalvar: d => { db.documentos.push({ id: uid('d'), ...d }); } });
acoes.editDoc = id => { const x = db.documentos.find(d => d.id === id); formulario({ titulo: 'Editar documento', campos: CAMPOS_DOC, largo: true, valores: x, aoSalvar: d => Object.assign(x, d) }); };

// ================= INVENTÁRIO =================
const NORMAS = { // obrigações por categoria de equipamento
  Extintor: ['Recarga e inspeção (NBR 12962)', 12], Elevador: ['Manutenção preventiva mensal', 1], 'Caixa d’água': ['Limpeza e desinfecção', 6], 'Para-raios (SPDA)': ['Inspeção do SPDA (NBR 5419)', 12],
  Gerador: ['Teste e manutenção do gerador', 1], Bomba: ['Revisão das bombas', 6], Hidrante: ['Teste de mangueiras e hidrantes', 12], 'Portão automático': ['Revisão do portão', 3],
  'Iluminação de emergência': ['Teste das luminárias de emergência', 1], Piscina: ['Análise da água', 1], Playground: ['Inspeção de segurança dos brinquedos', 6], Outro: null,
};
const SUG_LOCAIS = ['Bloco A', 'Bloco B', 'Torre 1', 'Torre 2', 'Garagem', 'Casa de máquinas', 'Cobertura', 'Salão de festas', 'Piscina', 'Portaria', 'Playground'];
const SUG_POR_CATEG = { Elevadores: ['Elevador', 'Elevador'], Incêndio: ['Extintor PQS 4kg', 'Extintor'], Hidráulica: ['Bomba de recalque', 'Bomba'], Limpeza: ['Caixa d’água', 'Caixa d’água'], Segurança: ['Portão automático da garagem', 'Portão automático'], 'Áreas comuns': ['Playground', 'Playground'], Elétrica: ['Iluminação de emergência', 'Iluminação de emergência'] };
const inv = cid => (db.inventario[cid] = db.inventario[cid] || { locais: [], itens: [] });
function sugestoesIA(cid) {
  const I = inv(cid); const ja = new Set([...I.itens.map(i => i.categoria), ...(I.descartadas || [])]);
  return [...new Set(db.atividades.filter(a => a.condoId === cid).map(a => a.categoria))].map(c => SUG_POR_CATEG[c]).filter(s => s && !ja.has(s[1]));
}
function passosInv(cid) {
  const I = inv(cid);
  const obrig = I.itens.filter(i => NORMAS[i.categoria]);
  return [
    ['Locais', I.locais.length > 0], ['Itens', I.itens.length > 0], ['Revisar o que a Sindi encontrou', I.itens.length > 0 && sugestoesIA(cid).length === 0],
    ['Distribuir pelos locais', I.itens.length > 0 && I.itens.every(i => i.local)], ['Manutenções obrigatórias', obrig.length > 0 && obrig.every(i => i.atividadeId)], ['Etiquetas', !!I.etiquetas],
  ];
}
rotas.inventario = cid => {
  if (cid) return inventarioCondo(cid);
  const L = db.ui.condo ? db.condominios.filter(c => c.id === db.ui.condo) : db.condominios;
  const lin = L.map(c => { const p = passosInv(c.id); const n = p.filter(x => x[1]).length; return { c, n, prox: p.find(x => !x[1])?.[0] || '—', atr: inv(c.id).itens.filter(i => proxManut(i) && diasAte(proxManut(i)) < 0).length }; }).sort((a, b) => a.n - b.n);
  return `<h1>Inventário</h1><p class="sub">O que cada condomínio tem, onde fica e o que cada equipamento exige. Quem falta mais aparece primeiro.</p>
  ${tabela([{ t: 'Condomínio', f: x => `<b>${esc(x.c.nome)}</b>` }, { t: 'Montagem', f: x => tag(x.n === 0 ? 'Não começou' : x.n === 6 ? 'Montado' : `Em andamento (${x.n}/6)`, x.n === 6 ? 'verde' : x.n ? 'azul' : '') }, { t: 'Próximo passo', f: x => esc(x.prox) }, { t: 'Manutenções atrasadas', f: x => x.atr ? tag(x.atr, 'vermelho') : '—' }],
    lin, { attrs: x => `data-go="#/inventario/${x.c.id}"` })}`;
};
const proxManut = i => NORMAS[i.categoria] && i.ultimaManut ? somaMeses(i.ultimaManut, NORMAS[i.categoria][1]) : null;
function inventarioCondo(cid) {
  const I = inv(cid); const P = passosInv(cid); const sug = sugestoesIA(cid);
  const passo = (n, titulo, feito, corpo) => `<div class="step ${feito ? 'feito' : ''}"><div class="bola">${feito ? ic('check', 16) : n}</div><div style="flex:1"><h3>${titulo}</h3>${corpo}</div></div>`;
  const obrig = I.itens.filter(i => NORMAS[i.categoria]);
  return `<div class="row no-print"><button class="btn sm" data-go="#/inventario">← Inventário</button></div>
  <div class="row mt no-print"><h1 style="margin:0;flex:1">${esc(nomeCondo(cid))}</h1><b>${P.filter(x => x[1]).length} de 6</b><button class="btn ia" data-act="lerInventario" data-arg="${cid}">Ler uma lista com a Sindi</button><button class="btn pri" data-act="novoItem" data-arg="${cid}">+ Adicionar item</button></div>
  <div class="card mt no-print"><h3>Para que serve o inventário</h3><div class="grid g3 small"><div><b>Nada vence sem aviso.</b> Cada equipamento traz as manutenções que a lei e as normas pedem.</div><div><b>A história de cada equipamento.</b> Quem fez, quando e com qual documento: prova no AVCB, no seguro e na assembleia.</div><div><b>Garantia e fornecedor à mão.</b> Até quando vale a garantia e quem chamar.</div></div></div>
  <div class="card mt steps no-print">
  ${passo(1, 'Locais', P[0][1], `<p class="small muted">Onde ficam as coisas. Clique nas sugestões para adicionar.</p><div class="row">${I.locais.map(l => `<span class="tag azul">${esc(l)} <a href="#" data-act="delLocal" data-arg="${cid}|${esc(l)}">×</a></span>`).join('')}</div>
    <div class="row mt small">${SUG_LOCAIS.filter(l => !I.locais.includes(l)).map(l => `<button class="btn sm" data-act="addLocal" data-arg="${cid}|${l}">+ ${l}</button>`).join('')}<button class="btn sm" data-act="outroLocal" data-arg="${cid}">Outro…</button></div>`)}
  ${passo(2, 'Itens', P[1][1], I.itens.length ? tabela([{ t: 'Item', f: i => `<b>${esc(i.nome)}</b>` }, { t: 'Categoria', f: i => esc(i.categoria) }, { t: 'Qtd.', f: i => i.qtd || 1 }, { t: 'Local', f: i => esc(i.local || '—') }, { t: 'Garantia até', f: i => fmt(i.garantia) }, { t: 'Código', f: i => `<code>${codigo(cid, i)}</code>` }], I.itens, { attrs: i => `data-act="editItem" data-arg="${cid}|${i.id}"` }) : '<p class="small muted">Nenhum item ainda. Use “Adicionar item”.</p>')}
  ${passo(3, 'Revisar o que a Sindi encontrou', P[2][1], sug.length ? `<p class="small muted">Já vi aqui o histórico de atividades. Parece que o condomínio tem estes itens:</p>${sug.map(([nome, cat]) => `<div class="row" style="padding:4px 0"><span style="flex:1">${esc(nome)} <span class="small muted">(${cat})</span></span><button class="btn sm ok" data-act="aceitarSug" data-arg="${cid}|${nome}|${cat}">Confirmar</button><button class="btn sm" data-act="descartarSug" data-arg="${cid}|${cat}">Não existe</button></div>`).join('')}` : '<p class="small muted">Nada para revisar.</p>')}
  ${passo(4, 'Distribuir pelos locais', P[3][1], I.itens.filter(i => !i.local).map(i => `<div class="row" style="padding:3px 0"><span style="flex:1">${esc(i.nome)}</span><select data-chg="localItem" data-arg="${cid}|${i.id}" style="width:auto"><option value="">Escolher local…</option>${I.locais.map(l => `<option>${esc(l)}</option>`).join('')}</select></div>`).join('') || '<p class="small muted">Todos os itens têm local.</p>')}
  ${passo(5, 'Manutenções obrigatórias', P[4][1], obrig.length ? tabela([{ t: 'Item', f: i => esc(i.nome) }, { t: 'Obrigação', f: i => esc(NORMAS[i.categoria][0]) }, { t: 'A cada', f: i => NORMAS[i.categoria][1] + ' mês(es)' }, { t: 'Próxima', f: i => { const p = proxManut(i); return p ? `<span class="${diasAte(p) < 0 ? 'tag vermelho' : ''}">${fmt(p)}</span>` : 'informe a última'; } }, { t: 'Agenda', f: i => i.atividadeId ? `<a href="#/atividade/${i.atividadeId}">na agenda</a>` : `<button class="btn sm" data-act="agendarItem" data-arg="${cid}|${i.id}">Agendar</button>` }], obrig) + (obrig.some(i => !i.atividadeId) ? `<button class="btn ia mt" data-act="agendarTodos" data-arg="${cid}">Agendar todas como atividades recorrentes</button>` : '') : '<p class="small muted">Itens como extintor, elevador, caixa d’água e bombas geram obrigações automaticamente.</p>')}
  ${passo(6, 'Etiquetas', P[5][1], `<p class="small muted">Imprima uma etiqueta com o código de cada item para colar no equipamento.</p><button class="btn" data-act="etiquetas" data-arg="${cid}" ${I.itens.length ? '' : 'disabled'}>Imprimir etiquetas</button>`)}
  </div><div id="areaEtiquetas"></div>`;
}
const codigo = (cid, i) => `CS-${cid.toUpperCase()}-${String(inv(cid).itens.indexOf(i) + 1).padStart(3, '0')}`;
const CAMPOS_ITEM = cid => [{ k: 'nome', rotulo: 'Nome do item', obrig: true }, { k: 'categoria', rotulo: 'Categoria', tipo: 'select', opcoes: Object.keys(NORMAS), obrig: true, semVazio: true }, { k: 'qtd', rotulo: 'Quantidade', tipo: 'number', padrao: 1 },
  { k: 'local', rotulo: 'Local', tipo: 'select', opcoes: inv(cid).locais }, { k: 'ultimaManut', rotulo: 'Última manutenção', tipo: 'date' }, { k: 'garantia', rotulo: 'Garantia até', tipo: 'date' }, { k: 'fornecedorId', rotulo: 'Fornecedor', tipo: 'select', opcoes: optForns }];
acoes.novoItem = cid => formulario({ titulo: 'Adicionar item', campos: CAMPOS_ITEM(cid), largo: true, aoSalvar: d => { inv(cid).itens.push({ id: uid('i'), ...d }); } });
acoes.editItem = arg => { const [cid, id] = arg.split('|'); const i = inv(cid).itens.find(x => x.id === id); formulario({ titulo: 'Editar item', campos: CAMPOS_ITEM(cid), largo: true, valores: i, aoSalvar: d => Object.assign(i, d) }); };
// a Sindi lê uma lista solta (colada de planilha, laudo ou anotação) e monta os itens
const PALAVRAS_INV = [['extintor', 'Extintor'], ['elevador', 'Elevador'], ['caixa', 'Caixa d’água'], ['para-raio', 'Para-raios (SPDA)'], ['spda', 'Para-raios (SPDA)'], ['gerador', 'Gerador'], ['bomba', 'Bomba'], ['hidrante', 'Hidrante'], ['mangueira', 'Hidrante'], ['portao', 'Portão automático'], ['emergencia', 'Iluminação de emergência'], ['piscina', 'Piscina'], ['playground', 'Playground'], ['brinquedo', 'Playground']];
function lerListaInv(cid, texto) {
  const I = inv(cid);
  return texto.split(/\n|;/).map(l => l.trim()).filter(Boolean).map(l => {
    const t = semAcento(l); const qtd = Number((t.match(/^(\d+)/) || t.match(/(\d+)\s*(un|x)\b/) || [])[1] || 1);
    const categoria = (PALAVRAS_INV.find(([p]) => t.includes(p)) || [, 'Outro'])[1];
    const local = I.locais.find(x => t.includes(semAcento(x))) || SUG_LOCAIS.find(x => t.includes(semAcento(x))) || '';
    const nome = l.replace(/^\d+\s*(x|un\.?)?\s*/i, '').replace(/\s+(na|no|em)\s+.*$/i, '').trim() || l;
    return { nome: nome[0].toUpperCase() + nome.slice(1), categoria, qtd, local };
  });
}
acoes.lerInventario = cid => abrirModal({ titulo: 'Ler uma lista com a Sindi', largo: true, corpo: `<p class="muted">Cole uma lista, uma linha por item. Pode vir de planilha, laudo ou anotação. Ex.: “8 extintores PQS na garagem”.</p><textarea id="invLista" style="min-height:140px"></textarea><div id="invPrev" class="mt"></div>`,
  rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn ia" id="btnLer">Ler</button><button class="btn pri" id="btnAddInv" disabled>Adicionar itens</button>`,
  aoAbrir: () => { let L = [];
    $('#btnLer').onclick = () => { L = lerListaInv(cid, $('#invLista').value); $('#invPrev').innerHTML = L.length ? tabela([{ t: 'Item', f: i => esc(i.nome) }, { t: 'Categoria', f: i => esc(i.categoria) }, { t: 'Qtd.', f: i => i.qtd }, { t: 'Local', f: i => esc(i.local || '—') }], L) : '<p class="muted">Não encontrei itens.</p>'; $('#btnAddInv').disabled = !L.length; };
    $('#btnAddInv').onclick = () => { const I = inv(cid); L.forEach(i => { if (i.local && !I.locais.includes(i.local)) I.locais.push(i.local); I.itens.push({ id: uid('i'), ...i }); }); salvar(); fecharModal(); render(); toast(`${L.length} item(ns) adicionados. Confira as categorias.`); }; } });
acoes.addLocal = arg => { const [cid, l] = arg.split('|'); inv(cid).locais.push(l); salvar(); render(); };
acoes.delLocal = arg => { const [cid, l] = arg.split('|'); inv(cid).locais = inv(cid).locais.filter(x => x !== l); salvar(); render(); };
acoes.outroLocal = cid => formulario({ titulo: 'Novo local', campos: [{ k: 'l', rotulo: 'Nome do local', obrig: true }], aoSalvar: d => { inv(cid).locais.push(d.l); } });
acoes.aceitarSug = arg => { const [cid, nome, cat] = arg.split('|'); inv(cid).itens.push({ id: uid('i'), nome, categoria: cat, qtd: 1, local: '' }); salvar(); render(); };
acoes.descartarSug = arg => { const [cid, cat] = arg.split('|'); const I = inv(cid); I.descartadas = [...(I.descartadas || []), cat]; salvar(); render(); };
acoes.localItem = (arg, el) => { const [cid, id] = arg.split('|'); inv(cid).itens.find(x => x.id === id).local = el.value; salvar(); render(); };
function agendar(cid, i) {
  const [obr, meses] = NORMAS[i.categoria]; const prazo = proxManut(i) || somaDias(hojeIso(), 7);
  const a = criarAtividade({ condoId: cid, tipo: 'Manutenção obrigatória', categoria: { Extintor: 'Incêndio', Hidrante: 'Incêndio', Elevador: 'Elevadores', Bomba: 'Hidráulica', 'Caixa d’água': 'Limpeza' }[i.categoria] || 'Geral',
    assunto: `${obr} · ${i.nome}`, prioridade: diasAte(prazo) < 0 ? 'Alta' : 'Normal', origem: 'Inventário', responsavel: db.ui.userId, fornecedorId: i.fornecedorId || '', prazo, abertura: hojeIso(),
    recorrencia: { 1: 'Mensal', 3: 'Trimestral', 6: 'Semestral', 12: 'Anual' }[meses], itens: [i.id] });
  i.atividadeId = a.id;
}
acoes.agendarItem = arg => { const [cid, id] = arg.split('|'); agendar(cid, inv(cid).itens.find(x => x.id === id)); salvar(); render(); toast('Manutenção agendada'); };
acoes.agendarTodos = cid => { const L = inv(cid).itens.filter(i => NORMAS[i.categoria] && !i.atividadeId); L.forEach(i => agendar(cid, i)); salvar(); render(); toast(`${L.length} manutenções agendadas`); };
acoes.etiquetas = cid => { const I = inv(cid); I.etiquetas = true; salvar(); render();
  $('#areaEtiquetas').innerHTML = `<div class="grid g4 mt">${I.itens.map(i => `<div class="label-qr"><div class="small">${esc(nomeCondo(cid))}</div><div class="cod">${codigo(cid, i)}</div><b>${esc(i.nome)}</b><div class="small muted">${esc(i.local || '')}</div></div>`).join('')}</div>`;
  imprimir(); };

// ================= CONTROLE DE FÉRIAS =================
const CAMPOS_FUNC = [{ k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true }, { k: 'nome', rotulo: 'Nome do funcionário', obrig: true }, { k: 'cargo', rotulo: 'Cargo' }, { k: 'telefone', rotulo: 'Telefone' },
  { k: 'email', rotulo: 'E-mail' }, { k: 'cpf', rotulo: 'CPF' }, { k: 'ctps', rotulo: 'CTPS' }, { k: 'admissao', rotulo: 'Data da admissão', tipo: 'date', obrig: true }, { k: 'feriasTiradas', rotulo: 'Férias já tiradas (períodos)', tipo: 'number', padrao: 0 }];
function ferias(e) {
  const n = Number(e.feriasTiradas || 0); const ini = somaMeses(e.admissao, n * 12); const adq = somaMeses(ini, 12); const lim = somaMeses(adq, 12);
  const st = diasAte(adq) > 0 ? ['Em aquisição', ''] : diasAte(lim) < 0 ? ['Vencida (pagar em dobro)', 'vermelho'] : diasAte(lim) <= 60 ? ['Liberada · marcar logo', 'laranja'] : ['Liberada', 'verde'];
  return { ref: `${n + 1}º período`, ini, adq, lim, dias: diasAte(lim), st };
}
rotas.ferias = () => `<div class="row"><div><h1>Controle de férias</h1><p class="sub">Período aquisitivo e prazo para conceder as férias dos funcionários.</p></div><span class="spacer"></span><button class="btn pri" data-act="novoFunc">+ Cadastrar</button></div>
  ${tabela([{ t: 'Funcionário', f: e => `<b>${esc(e.nome)}</b><div class="small muted">${esc(e.cargo || '')}</div>` }, { t: 'Condomínio', f: e => esc(nomeCondo(e.condoId)) }, { t: 'Referência', f: e => ferias(e).ref }, { t: 'Início', f: e => fmt(ferias(e).ini) }, { t: 'Adquire em', f: e => fmt(ferias(e).adq) }, { t: 'Data limite', f: e => fmt(ferias(e).lim) },
    { t: 'Dias restantes', f: e => ferias(e).dias }, { t: 'Status', f: e => tag(...ferias(e).st) }, { t: '', f: e => diasAte(ferias(e).adq) <= 0 ? `<button class="btn sm" data-act="registrarFerias" data-arg="${e.id}">Registrar férias</button>` : '' }],
    doCondo(db.funcionarios), { attrs: e => `data-act="editFunc" data-arg="${e.id}"` })}`;
acoes.novoFunc = () => formulario({ titulo: 'Novo funcionário', campos: CAMPOS_FUNC, largo: true, valores: { condoId: db.ui.condo }, aoSalvar: d => { db.funcionarios.push({ id: uid('e'), ...d }); } });
acoes.editFunc = id => { const e = db.funcionarios.find(x => x.id === id); formulario({ titulo: 'Editar funcionário', campos: CAMPOS_FUNC, largo: true, valores: e, aoSalvar: d => Object.assign(e, d) }); };
acoes.registrarFerias = id => { const e = db.funcionarios.find(x => x.id === id); confirmar(`Registrar que ${e.nome} tirou as férias do ${ferias(e).ref}?`, () => { e.feriasTiradas = Number(e.feriasTiradas || 0) + 1; }, 'Registrar'); };

// ================= CONDOMÍNIOS =================
rotas.condominios = () => `<div class="row mb"><h1 style="margin:0;flex:1">Condomínios</h1><button class="btn pri" data-act="novoCondo">+ Cadastrar condomínio</button></div>
  <p class="sub">Os prédios de que você cuida. Toque em um para editar.</p>
  ${tabela([{ t: 'Nome', f: c => `<b>${esc(c.nome)}</b>` }, { t: 'CNPJ', f: c => esc(c.cnpj || '—') }, { t: 'Unidades', f: c => c.unidades || '—' }, { t: 'Mandato até', f: c => fmt(c.mandato) },
    { t: 'Links de cadastro', f: c => `<button class="btn sm" data-act="linkCadastro" data-arg="${c.id}|morador">Morador</button> <button class="btn sm" data-act="linkCadastro" data-arg="${c.id}|fornecedor">Fornecedor</button>` },
    { t: '', f: c => `<button class="btn sm" data-act="abrirCondo" data-arg="${c.id}">Abrir</button> <button class="btn sm" data-act="copiarCondo" data-arg="${c.id}">Copiar dados</button>` }], db.condominios, { attrs: c => `data-act="editCondo" data-arg="${c.id}"` })}`;
// mostra o sistema só com este condomínio
acoes.abrirCondo = id => { db.ui.condo = id; salvar(); location.hash = '#/home'; };
// condomínio cadastrado do zero: o Início mostra o que falta montar, até ficar tudo pronto
function primeirosPassos(id) {
  const c = condo(id); if (!c || !c.criadoEm) return '';
  const tem = lista => lista.some(x => x.condoId === id);
  const passos = [
    [tem(db.documentos), 'Guardar o primeiro documento', 'Regimento, contrato ou seguro. Eu aviso antes de vencer.', 'data-act="novoDoc"'],
    [(db.inventario[id]?.itens || []).length > 0, 'Montar o inventário', 'Locais e equipamentos do prédio: elevador, bomba, extintor.', `data-go="#/inventario/${id}"`],
    [tem(db.funcionarios), 'Cadastrar um funcionário', 'Zelador, porteiro, limpeza. Eu cuido do controle de férias.', 'data-act="novoFunc"'],
    [tem(db.atividades), 'Cadastrar a primeira atividade', 'Escreva do seu jeito. Eu organizo e você confere.', 'data-go="#/nova"'],
    [tem(db.conversas), 'Simular a mensagem de um morador', 'Veja como eu atendo e o que eu passo para você.', 'data-act="primeiraConversa"'],
  ];
  const feitos = passos.filter(p => p[0]).length;
  if (feitos === passos.length) return '';
  return `<section class="secao"><div class="etiqueta">Primeiros passos</div><div class="card"><h3>${esc(c.nome)}<span class="spacer"></span>${tag(`${feitos} de ${passos.length}`, 'azul')}</h3>
    <div class="steps">${passos.map(([ok, t, d, abrir], n) => `<div class="step ${ok ? 'feito' : ''}"><div class="bola">${ok ? ic('check', 16) : n + 1}</div><div style="flex:1"><b>${t}</b><div class="small muted">${d}</div></div>${ok ? '' : `<button class="btn sm" ${abrir} aria-label="${t}">Começar</button>`}</div>`).join('')}</div></div></section>`;
}
acoes.primeiraConversa = () => { location.hash = '#/whatsapp'; setTimeout(() => acoes.simular(), 60); };

// ================= MINHA CONTA =================
let abaConta = 'dados';
rotas.conta = () => {
  let corpo = '';
  if (abaConta === 'dados') corpo = `<div class="card" style="max-width:640px"><form class="grid g2" id="frmEmp" onsubmit="return false">${CAMPOS_EMP.map(f => `<div>${campo(f, db.empresa[f.k])}</div>`).join('')}</form>
    <h3 class="mt">Cores dos documentos</h3><p class="small muted">Usadas nos relatórios e nas notificações que saem com a sua marca.</p>
    <div class="row"><label class="f"><span>Cor principal</span><input type="color" id="corPri" value="${db.empresa.corPrincipal || '#5B7DA3'}" style="width:80px;height:40px"></label><label class="f"><span>Cor secundária</span><input type="color" id="corSec" value="${db.empresa.corSecundaria || '#7A9A7E'}" style="width:80px;height:40px"></label></div>
    <button class="btn pri" data-act="salvarEmp">Atualizar</button></div>`;
  if (abaConta === 'usuarios') corpo = (COM_LOGIN ? `<p class="small muted mb">Quem está aqui como Ativo pode entrar na Sindi. Toque em Link de acesso, mande o link para a pessoa e pronto: ela abre e já entra. Inativo perde o acesso.</p>` : '') + `<button class="btn pri mb" data-act="novoUser">+ Cadastrar</button>` + tabela([{ t: 'Nome', f: u => `<b>${esc(u.nome)}</b>${u.id === db.ui.userId ? ' ' + tag('você', 'verde') : ''}` }, { t: 'E-mail', f: u => esc(u.email) }, { t: 'Papel', f: u => esc(u.papel) }, { t: 'Status', f: u => tag(u.status, u.status === 'Ativo' ? 'verde' : '') }, { t: '', f: u => (COM_LOGIN && u.status === 'Ativo' && u.email && String(u.email).trim().toLowerCase() !== nuvem.email ? `<button class="btn sm" data-act="linkAcesso" data-arg="${u.id}">Link de acesso</button> ` : '') + (u.id !== db.ui.userId ? `<button class="btn sm" data-act="entrarComo" data-arg="${u.id}">Usar como</button>` : '') }], db.usuarios, { attrs: u => `data-act="editUser" data-arg="${u.id}"` });
  if (abaConta === 'categorias') corpo = `${abas([['atividades', 'Atividades'], ['pagamentos', 'Pagamentos'], ['fornecedores', 'Fornecedores']], abaCat, 'abaCat')}
    <p class="muted">Categorias em dois níveis: o grupo (macro) e a categoria. O painel de atividades mostra a distribuição por grupo.</p><button class="btn pri mb" data-act="novaCat">+ Nova categoria</button>
    ${[...new Set(db.categorias[abaCat].map(c => c.grupo))].map(g => `<div class="card mb"><h3>${esc(g)}</h3><div class="row">${db.categorias[abaCat].filter(c => c.grupo === g).map(c => `<span class="tag azul">${esc(c.nome)} <a href="#" data-act="delCat" data-arg="${esc(c.nome)}" title="Remover">×</a></span>`).join('')}</div></div>`).join('')}`;
  if (abaConta === 'preferencias') { const ap = db.config.appModulos; corpo = `<div class="card row"><div style="flex:1"><b>Acompanhamentos públicos por padrão</b><div class="small muted">Novos acompanhamentos já vêm marcados como visíveis para os condôminos.</div></div><label class="chk"><input type="checkbox" data-chg="togConfig" data-arg="acompPublicos" ${db.config.acompPublicos ? 'checked' : ''}> ${db.config.acompPublicos ? 'Ligado' : 'Desligado'}</label></div>
    <div class="card mt row"><div style="flex:1"><b>Correção de texto pela Sindi</b><div class="small muted">Arruma espaços, abreviações (vc, q, tb), maiúscula e ponto final nos acompanhamentos, soluções e no que você ensina.</div></div><label class="chk"><input type="checkbox" data-chg="togConfig" data-arg="correcaoTexto" ${db.config.correcaoTexto ? 'checked' : ''}> ${db.config.correcaoTexto ? 'Ligado' : 'Desligado'}</label></div>
    <div class="card mt row"><div style="flex:1"><b>Síndico principal</b><div class="small muted">Quem recebe os avisos para o "Síndico" nas mensagens automáticas.</div></div><select data-chg="cfgCampo" data-arg="sindicoPrincipal" style="width:auto">${db.usuarios.map(u => `<option value="${u.id}" ${u.id === db.config.sindicoPrincipal ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select></div>
    <div class="card mt"><b>Aplicativo de condôminos</b><p class="small muted">O que cada condomínio mostra no app dos moradores.</p>
      ${tabela([{ t: 'Condomínio', f: c => `<b>${esc(c.nome)}</b>` }, ...[['chamados', 'Abrir chamados'], ['compartilhadas', 'Atividades compartilhadas'], ['documentos', 'Documentos'], ['notificacoes', 'Notificações'], ['sindi', 'Falar com a Sindi']].map(([k, t]) => ({ t, f: c => `<input type="checkbox" data-chg="togApp" data-arg="${c.id}|${k}" ${(ap[c.id] || {})[k] ? 'checked' : ''}>` }))], db.condominios)}</div>
    <div class="card mt"><b>WhatsApp e Sindi</b><p class="small muted">Ficam em <a href="#/whatsapp-config">WhatsApp › Configurações</a>.</p></div>`; }
  if (abaConta === 'dadosapp') corpo = `<div class="card" style="max-width:640px"><h3>Seus dados</h3><p class="small muted">Este protótipo guarda tudo no próprio navegador, neste computador. Faça um backup para não perder.</p>
    <div class="row"><button class="btn" data-act="backup">${ic('baixar', 17)} Baixar backup (JSON)</button><label class="btn">${ic('subir', 17)} Restaurar backup<input type="file" accept=".json" id="restaurarArq" hidden></label><button class="btn danger" data-act="resetar">Voltar aos dados de exemplo</button></div></div>`;
  return `<h1>Minha conta</h1><p class="sub">Empresa, equipe e preferências.</p>${abas([['dados', 'Dados'], ['usuarios', 'Usuários'], ['categorias', 'Categorias'], ['preferencias', 'Preferências'], ['dadosapp', 'Backup']], abaConta, 'abaConta')}${corpo}`;
};
const CAMPOS_EMP = [{ k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'cnpj', rotulo: 'CNPJ' }, { k: 'email', rotulo: 'E-mail principal' }, { k: 'telefone', rotulo: 'Telefone principal' }, { k: 'grupoWhats', rotulo: 'Grupo de WhatsApp da empresa' }];
const CAMPOS_USER = [{ k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'email', rotulo: 'E-mail', obrig: true }, { k: 'papel', rotulo: 'Papel', tipo: 'select', opcoes: ['Síndica profissional', 'Síndico profissional', 'Gerente predial', 'Assistente', 'Zelador'] }, { k: 'status', rotulo: 'Status', tipo: 'select', opcoes: ['Ativo', 'Inativo'], semVazio: true }];
const CAMPOS_CONDO = [{ k: 'nome', rotulo: 'Nome', obrig: true, dica: 'Ex.: Residencial das Palmeiras' }, { k: 'cnpj', rotulo: 'CNPJ (pode deixar para depois)' }, { k: 'unidades', rotulo: 'Número de unidades', tipo: 'number' }, { k: 'mandato', rotulo: 'Mandato do síndico até', tipo: 'date' }];
acoes.abaConta = a => { abaConta = a; render(); };
acoes.salvarEmp = () => { Object.assign(db.empresa, lerCampos(CAMPOS_EMP, $('#frmEmp')), { corPrincipal: $('#corPri').value, corSecundaria: $('#corSec').value }); salvar(); render(); toast('Dados atualizados'); };
let abaCat = 'atividades';
acoes.abaCat = a => { abaCat = a; render(); };
acoes.novaCat = () => formulario({ titulo: 'Nova categoria', campos: [{ k: 'grupo', rotulo: 'Grupo (macro)', obrig: true, dica: 'Ex.: Manutenção predial' }, { k: 'nome', rotulo: 'Categoria', obrig: true, dica: 'Ex.: Gás' }],
  aoSalvar: d => { if (db.categorias[abaCat].some(c => semAcento(c.nome) === semAcento(d.nome))) { toast('Essa categoria já existe.'); return false; } db.categorias[abaCat].push(d); } });
acoes.delCat = nome => { const usos = { atividades: db.atividades.filter(a => a.categoria === nome).length, pagamentos: db.pagamentos.filter(p => p.categoria === nome).length, fornecedores: db.fornecedores.filter(f => f.servicos === nome).length }[abaCat];
  confirmar(`Remover a categoria "${nome}"?${usos ? ` ${usos} registro(s) continuam com ela até você trocar.` : ''}`, () => { db.categorias[abaCat] = db.categorias[abaCat].filter(c => c.nome !== nome); }, 'Remover'); };
acoes.togApp = (arg, el) => { const [cid, k] = arg.split('|'); (db.config.appModulos[cid] = db.config.appModulos[cid] || {})[k] = el.checked; salvar(); };
const copiar = (t, ok) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(ok), () => abrirModal({ titulo: 'Copie o texto', corpo: `<textarea readonly style="min-height:120px">${esc(t)}</textarea>` }));
acoes.linkCadastro = arg => { const [cid, quem] = arg.split('|'); copiar(`${location.origin}${location.pathname}#/cadastro/${quem}/${cid}`, `Link de cadastro de ${quem} copiado.`); };
acoes.copiarCondo = id => { const c = condo(id); copiar(`${c.nome}\nCNPJ: ${c.cnpj || '—'}\nUnidades: ${c.unidades || '—'}\nMandato do síndico até: ${fmt(c.mandato)}`, 'Dados do condomínio copiados.'); };
// página pública de cadastro (o link que vai para moradores e fornecedores)
rotas.cadastro = (quem, cid) => { const c = condo(cid); if (!c) return '<p>Link de cadastro inválido.</p>';
  return `<div class="card" style="max-width:560px;margin:20px auto"><div class="row"><img src="img/sindi-acenando.png" alt="" style="height:90px"><div><h1 style="margin:0">Oi! Vamos fazer seu cadastro.</h1><p class="sub">${esc(c.nome)} · ${quem === 'fornecedor' ? 'fornecedor' : 'morador'}</p></div></div>
    <form id="frmCad" class="grid g2" onsubmit="return false">${(quem === 'fornecedor' ? CAMPOS_FORN.slice(0, 7) : [{ k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'unidade', rotulo: 'Unidade', obrig: true }, { k: 'celular', rotulo: 'Celular (WhatsApp)', obrig: true }, { k: 'email', rotulo: 'E-mail' }]).map(f => `<div>${campo(f)}</div>`).join('')}</form>
    <button class="btn pri mt" data-act="enviarCadastro" data-arg="${quem}|${cid}">Enviar cadastro</button><p class="small muted mt">Neste protótipo, o cadastro de morador vai para "Aprovar cadastro" nas Conversas e o de fornecedor entra direto em Fornecedores.</p></div>`; };
acoes.enviarCadastro = arg => { const [quem, cid] = arg.split('|'); const f = $('#frmCad');
  if (quem === 'fornecedor') { const d = lerCampos(CAMPOS_FORN, f); if (!d.nome || !d.servicos) return toast('Falta só: nome e tipo de serviço.'); db.fornecedores.push({ id: uid('f'), ...d }); }
  else { const d = lerCampos([{ k: 'nome' }, { k: 'unidade' }, { k: 'celular' }, { k: 'email' }], f); if (!d.nome || !d.unidade || !d.celular) return toast('Falta só: nome, unidade e celular.');
    db.conversas.unshift({ id: uid('w'), condoId: cid, contato: d.nome, unidade: '', tipo: 'Morador', cadastroPendente: d.unidade, ultimaEm: new Date().toISOString(), fila: 'Pendentes', gravidade: 'Dúvida', status: 'Aberta', lida: false, msgs: [{ de: 'morador', texto: `Cadastro pelo link: ${d.nome}, unidade ${d.unidade}, ${d.celular}${d.email ? ', ' + d.email : ''}.`, hora: horaAgora() }] }); }
  salvar(); location.hash = '#/'; toast('Cadastro enviado. Obrigado!'); };
acoes.novoUser = () => formulario({ titulo: 'Novo usuário', campos: CAMPOS_USER, aoSalvar: d => { db.usuarios.push({ id: uid('u'), ...d }); } });
// link pessoal: quem abre entra direto. Gerar de novo faz o anterior parar de funcionar.
acoes.linkAcesso = async id => {
  const u = db.usuarios.find(x => x.id === id); if (!u || !nuvem.sb) return;
  toast('Gerando o link…');
  const { data, error } = await nuvem.sb.functions.invoke('link-de-acesso', { body: { email: u.email } });
  if (error || !data?.chave) {
    let m = 'Não consegui gerar o link agora. Tenta de novo daqui a pouco?';
    try { const j = await error.context.json(); if (j?.erro) m = j.erro; } catch (e) { /* fica a mensagem padrão */ }
    toast(m); return;
  }
  const link = `${location.origin}${location.pathname}#acesso=${encodeURIComponent(data.email)}~${data.chave}`;
  abrirModal({ titulo: `Link de acesso de ${u.nome}`,
    corpo: `<p>Mande este link para ${esc(u.nome)}. É só abrir e já entra, sem senha, em qualquer aparelho.</p>
      <textarea readonly style="min-height:90px">${esc(link)}</textarea>
      <p class="small muted">Guarde como uma chave: quem tiver o link entra. Se gerar outro, este para de funcionar e a pessoa precisa abrir o novo.</p>`,
    rodape: `<button class="btn pri" id="btnCopiarLink">Copiar link</button>`,
    aoAbrir: () => { $('#btnCopiarLink').onclick = () => copiar(link, 'Link copiado.'); } });
};
acoes.editUser = id => { const u = db.usuarios.find(x => x.id === id); formulario({ titulo: 'Editar usuário', campos: CAMPOS_USER, valores: u, aoSalvar: d => Object.assign(u, d) }); };
acoes.entrarComo = id => { db.ui.userId = id; salvar(); fecharModal(); render(); toast('Agora você está usando como ' + nomeUser(id)); };
acoes.novoCondo = () => formulario({ titulo: 'Novo condomínio', campos: CAMPOS_CONDO, textoSalvar: 'Cadastrar', aoSalvar: d => {
  if (nomeRepetido(d.nome)) return false;
  const id = uid('c');
  db.condominios.push({ id, ...d, criadoEm: hojeIso() });
  db.config.iaPorCondo[id] = true;
  db.config.appModulos[id] = { chamados: true, compartilhadas: true, documentos: true, notificacoes: true, sindi: true };
  db.ui.condo = id; // já abre o condomínio novo, no Início, com os primeiros passos
  location.hash = '#/home';
  toast('Pronto. O ' + d.nome + ' já está comigo.');
} });
const nomeRepetido = (nome, id) => { const tem = db.condominios.some(c => c.id !== id && semAcento(c.nome) === semAcento(nome)); if (tem) toast('Já existe um condomínio com esse nome.'); return tem; };
acoes.editCondo = id => { const c = condo(id); formulario({ titulo: 'Editar condomínio', campos: CAMPOS_CONDO, valores: c, aoSalvar: d => { if (nomeRepetido(d.nome, id)) return false; Object.assign(c, d); } }); };
acoes.backup = () => baixar(`sindi-backup-${hojeIso()}.json`, JSON.stringify(db, null, 2), 'application/json');
acoes.resetar = () => confirmar('Apagar tudo o que foi feito e voltar aos dados de exemplo? Faça um backup antes se quiser guardar.', () => { db = criarDadosIniciais(); }, 'Voltar ao exemplo');
document.addEventListener('change', e => { if (e.target.id !== 'restaurarArq' || !e.target.files[0]) return; e.target.files[0].text().then(t => { try { const d = JSON.parse(t); if (d.versao !== 1) throw 0; db = d; salvar(); render(); toast('Backup restaurado'); } catch (_) { toast('Arquivo de backup inválido'); } }); });

// ================= CENTRAL DE AJUDA =================
rotas.ajuda = () => `<h1>Central de Ajuda</h1><p class="sub">Como usar a Sindi e o que ainda é simulado neste protótipo.</p>
  <div class="grid g2">
    <div class="card"><h3>${ic('predinho', 30)} Condomínio novo</h3><p>Em Condomínios, toque em Cadastrar condomínio. Só o nome é obrigatório. Depois eu mostro os primeiros passos no Início.</p><button class="link" data-act="novoCondo">Cadastrar condomínio</button></div>
    <div class="card"><h3>${ic('prancheta', 30)} Atividades</h3><p>Chamados, manutenções, obras e vistorias num lugar só, com lista, prioridade, calendário e kanban. Cadastre escrevendo ou falando: a Sindi preenche e você confere.</p></div>
    <div class="card"><h3>${ic('interfone', 30)} WhatsApp</h3><p>Use “Simular mensagem de morador” para ver a triagem e a Sindi respondendo pela base de conhecimento. Emergências avisam o grupo da empresa.</p></div>
    <div class="card"><h3>${ic('regador', 30)} Mensagens automáticas</h3><p>Ligue os gatilhos e eles registram a mensagem que sairia pelo WhatsApp quando algo acontece (atividade criada, finalizada, orçamento aprovado…).</p></div>
    <div class="card"><h3>${ic('orcamento', 30)} Orçamentos → Pagamentos</h3><p>Todo orçamento nasce de uma atividade. Ao aprovar uma proposta, o pagamento pendente é criado sozinho.</p></div>
    <div class="card"><h3>${ic('caixa', 30)} Inventário</h3><p>Seis passos: locais, itens, sugestões da Sindi, distribuição, manutenções obrigatórias (que viram atividades recorrentes) e etiquetas.</p></div>
    <div class="card"><h3>${ic('correio', 30)} Notificações</h3><p>Rascunho → jurídico → envio → defesa → decisão. A etapa (orientação, advertência, multa) é sugerida pela reincidência.</p></div>
    <div class="card"><h3>${ic('lupa', 30)} Busca rápida</h3><p>Aperte <kbd>⌘K</kbd> ou <kbd>/</kbd> em qualquer tela para achar atividade, conversa, fornecedor ou documento. Se não achar, a Sindi responde.</p><button class="link" data-act="atalhos">Ver todos os atalhos</button></div>
    <div class="card"><h3>${ic('sol', 30)} Primeira vez aqui?</h3><p>Reveja as boas-vindas: em um minuto a Sindi mostra por onde começar o dia.</p><button class="link" data-act="boasVindas">Rever as boas-vindas</button></div>
  </div>
  <h3 class="mt">Tutoriais em vídeo</h3><div class="grid g3">${[['Primeiros passos', '3 min'], ['Cadastrar atividade falando', '2 min'], ['Atender pelo WhatsApp com a Sindi', '4 min'], ['Ensinar a Sindi', '3 min'], ['Orçamentos e pagamentos', '4 min'], ['Montar o inventário', '5 min']].map(([t, d]) => `<div class="card"><div style="aspect-ratio:16/9;border-radius:12px;background:var(--ceu-t);display:grid;place-items:center"><img src="img/sindi-padrao.png" alt="" style="height:60%"></div><b class="mt" style="display:block">${t}</b><div class="small muted">${d} · gravação em produção</div></div>`).join('')}</div>
  <div class="card mt" style="background:var(--pessego-t);border-color:var(--pessego)"><h3>O que ainda é simulado</h3><ul>
    <li>${COM_LOGIN ? 'Os dados da equipe ficam online: quem entra pelo link de acesso vê os mesmos dados, e o que um muda aparece para os outros na hora. Neste navegador fica só o que é seu, como filtros e a conversa com a Sindi.' : 'Os dados ficam só neste navegador (faça backup em Minha conta). Não há login nem servidor.'}</li>
    <li>O WhatsApp não está conectado: conversas e envios automáticos são registrados no app, mas nenhuma mensagem sai de verdade.</li>
    <li>A “IA” funciona por regras e palavras-chave no próprio navegador. Para entender fotos e textos livres de verdade, é preciso ligar um modelo de IA num servidor.</li>
    <li>As etiquetas trazem um código impresso, ainda sem QR code.</li>
    <li>Os tutoriais em vídeo ainda estão sendo gravados.</li></ul></div>`;
