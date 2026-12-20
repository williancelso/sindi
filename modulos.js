// Orçamentos, Pagamentos, Fornecedores, Documentos, Inventário, Condomínios, Minha conta e Ajuda.

// ================= ORÇAMENTOS =================
const ETAPAS_ORC = ['Levantamento', 'Cotação', 'Análise', 'Aprovação do conselho', 'Contratação'];
const corOrc = s => ({ Aprovado: 'verde', Cancelado: '', 'Em progresso': 'azul' }[s] || 'laranja');
// Um orçamento pode ter partes (o parquinho: brinquedo, piso, serralheria). Cada parte recebe as próprias propostas
// (p.parte) e tem a sua aprovada. Sem partes, dá para aprovar mais de uma proposta, se precisar.
const partesDo = o => o.partes?.length ? o.partes : [''];
// as propostas de uma parte; com partes, '' junta as que ficaram sem parte
const daParte = (o, pt) => o.propostas.map((p, i) => ({ ...p, i })).filter(p => !o.partes?.length || (pt ? p.parte === pt : !o.partes.includes(p.parte)));
const cotacoes = o => Math.min(...partesDo(o).map(pt => daParte(o, pt).filter(p => p.valor > 0).length));
const valorAprovado = o => o.propostas.filter(p => p.status === 'Aprovada').reduce((s, p) => s + Number(p.valor || 0), 0);
const orcFechado = o => o.status === 'Cancelado' || (o.status === 'Aprovado' && o.propostas.every(p => ['Aprovada', 'Recusada'].includes(p.status)));
rotas.orcamentos = () => {
  const L = doCondo(db.orcamentos);
  return `<div class="row"><div><h1>Orçamentos</h1><p class="sub">Todo orçamento nasce de uma atividade e é trabalhado dentro dela. Mínimo de 3 cotações.</p></div><span class="spacer"></span><button class="btn pri" data-act="novoOrc">+ Cadastrar</button></div>
  <div class="nums-linha mb"><span class="num-chip"><b>${L.filter(o => !['Aprovado', 'Cancelado'].includes(o.status)).length}</b> em aberto</span><span class="num-chip"><b>${L.filter(o => o.status === 'Aprovado').length}</b> aprovados</span><span class="num-chip"><b>${brl(L.filter(o => o.status === 'Aprovado').reduce((s, o) => s + valorAprovado(o), 0))}</b> valor aprovado</span></div>
  ${tabela([{ t: 'Nº', f: o => '#' + o.num }, { t: 'Título', f: o => `<b>${esc(o.titulo)}</b><div class="small muted">${[esc(nomeCondo(o.condoId)), o.partes?.length && conta(o.partes.length, 'parte', 'partes')].filter(Boolean).join(' · ')}</div>` },
    { t: 'Atividade', f: o => { const a = ativ(o.atividadeId); return a ? `#${a.num}<div class="small muted">${esc(a.assunto)}</div>` : '—'; } },
    { t: 'Cotações', f: o => { const n = cotacoes(o); return `<div class="bar" style="width:90px"><i style="width:${Math.min(100, n / 3 * 100)}%"></i></div><span class="small muted">${n}/3${o.partes?.length ? ' por parte' : ''}</span>`; } }, { t: 'Etapa', f: o => esc(o.etapa || 'Cotação') }, { t: 'Responsável', f: o => esc(nomeUser(o.responsavel)) }, { t: 'Status', f: o => tag(o.status, corOrc(o.status)) + (!['Aprovado', 'Cancelado'].includes(o.status) && diasAte(o.prazo) < 0 ? ' ' + tag('Vencido', 'vermelho') : '') }, { t: 'Prazo', f: o => fmt(o.prazo) }],
    L, { busca: 'orçamento', attrs: o => `data-go="${o.atividadeId && ativ(o.atividadeId) ? `#/atividade/${o.atividadeId}` : `#/orcamento/${o.id}`}"` })}`;
};
function criarOrcamento(a, titulo) {
  const o = { id: uid('o'), num: Math.max(300, ...db.orcamentos.map(x => x.num)) + 1, condoId: a.condoId, atividadeId: a.id, titulo: titulo || a.assunto, status: 'Pendente', etapa: 'Levantamento', prazo: somaDias(hojeIso(), 7), responsavel: db.ui.userId,
    propostas: a.fornecedorId ? [{ fornecedorId: a.fornecedorId, valor: 0, status: 'Pendente' }] : [] };
  db.orcamentos.unshift(o); return o;
}
acoes.novoOrcDeAtiv = id => { const o = criarOrcamento(ativ(id)); salvar(); render(); toast(`Orçamento #${o.num} criado. Ele fica aqui na atividade.`); };
acoes.novoOrc = () => formulario({ titulo: 'Novo orçamento', campos: [{ k: 'atividadeId', rotulo: 'Atividade de origem', tipo: 'select', obrig: true, opcoes: () => doCondo(db.atividades).filter(aberta).map(a => ({ v: a.id, t: `#${a.num} ${a.assunto} · ${nomeCondo(a.condoId)}` })) }, { k: 'titulo', rotulo: 'Título (vazio = assunto da atividade)' }],
  aoSalvar: d => { const o = criarOrcamento(ativ(d.atividadeId), d.titulo); setTimeout(() => location.hash = '#/orcamento/' + o.id); } });
rotas.orcamento = id => {
  const o = db.orcamentos.find(x => x.id === id); if (!o) return '<p>Orçamento não encontrado.</p>';
  const fechado = orcFechado(o);
  return `<div class="row"><button class="btn sm" data-go="#/orcamentos">← Orçamentos</button><span class="spacer"></span>${!fechado ? `<button class="btn sm" data-act="editarOrc" data-arg="${o.id}">Editar</button>${menuMais([botaoHistorico('orcamentos', o.id), `<button data-act="cancelarOrc" data-arg="${o.id}">Cancelar orçamento</button>`], 'sm')}` : `<button class="btn sm" data-act="historicoDe" data-arg="orcamentos|${o.id}">Histórico</button>`}</div>
  <div class="mt"><div class="etiqueta">Orçamento #${o.num} · ${esc(nomeCondo(o.condoId))}</div><h1>${esc(o.titulo)}</h1><div class="row">${tag(o.status, corOrc(o.status))}${!fechado && diasAte(o.prazo) < 0 ? tag('Vencido', 'vermelho') : ''}</div></div>
  ${corpoOrcamento(o)}`;
};
// dentro da atividade: o mesmo orçamento, num cartão
function cartaoOrcamento(o) {
  return `<div class="card mt orc-na-ativ"><div class="row"><h3 class="cresce sem-margem">Orçamento #${o.num} · ${esc(o.titulo)}</h3>${tag(o.status, corOrc(o.status))}${!orcFechado(o) ? `<button class="btn sm" data-act="editarOrc" data-arg="${o.id}">Editar</button>` : ''}<button class="btn sm" data-go="#/orcamento/${o.id}">Abrir</button></div>${corpoOrcamento(o, true)}</div>`;
}
function corpoOrcamento(o, naAtividade) {
  const a = ativ(o.atividadeId), cot = cotacoes(o), fechado = orcFechado(o), P = o.partes || [], F = db.fornecedores.filter(f => P.length || !o.propostas.some(p => p.fornecedorId === f.id));
  const cartao = p => `<div class="card"><div class="row"><b class="cresce">${esc(nomeForn(p.fornecedorId))}</b>${tag(p.status, p.status === 'Aprovada' ? 'verde' : p.status === 'Recusada' ? '' : 'laranja')}</div>
    <div style="font-size:22px;font-weight:700;margin:10px 0">${p.valor ? brl(p.valor) : '—'}</div>${p.obs ? `<p class="small">${esc(p.obs)}</p>` : ''}
    ${!fechado && !['Aprovada', 'Recusada'].includes(p.status) ? `<div class="row"><button class="btn sm" data-act="solicitarUm" data-arg="${o.id}|${p.i}">Solicitar</button><button class="btn sm" data-act="preencherProp" data-arg="${o.id}|${p.i}">Preencher</button>${p.valor ? `<button class="btn sm ok" data-act="aprovarProp" data-arg="${o.id}|${p.i}">Aprovar</button>` : ''}<button class="btn sm danger" data-act="removerProp" data-arg="${o.id}|${p.i}" aria-label="Tirar ${esc(nomeForn(p.fornecedorId))}">×</button></div>` : ''}</div>`;
  const grupo = pt => { const L = daParte(o, pt).sort((x, y) => (x.valor || 1e12) - (y.valor || 1e12)), n = L.filter(p => p.valor > 0).length;
    if (P.length && !pt && !L.length) return '';
    return `<h3 class="mt">${P.length ? `${pt ? esc(pt) : 'Sem parte'} <span class="small muted">· ${n}/3 cotações${L.some(p => p.status === 'Aprovada') ? ' · aprovada' : ''}</span>` : 'Propostas (do menor para o maior valor)'}</h3>
      <div class="grid ${naAtividade ? 'g2' : 'g3'}">${L.map(cartao).join('') || `<div class="card empty">${P.length ? 'Nenhum fornecedor nesta parte ainda.' : 'Adicione fornecedores para pedir cotações.'}</div>`}</div>`; };
  return `<div class="${naAtividade ? 'mt small' : 'card mt row'}"><div class="cresce">Etapa: <b>${esc(o.etapa || 'Cotação')}</b> · Responsável: <b>${esc(nomeUser(o.responsavel))}</b> · Prazo: ${fmt(o.prazo)}${a && !naAtividade ? ` · Atividade: <a href="#/atividade/${a.id}">#${a.num} ${esc(a.assunto)}</a>` : ''}${valorAprovado(o) ? ` · Aprovado: <b>${brl(valorAprovado(o))}</b>` : ''}</div>
    <div class="cotacoes"><div class="small muted">${cot}/3 cotações${P.length ? ' por parte' : ''}</div><div class="bar"><i style="width:${Math.min(100, cot / 3 * 100)}%"></i></div></div></div>
  ${!fechado ? `<div class="row mt"><select id="addForn_${o.id}" aria-label="Adicionar fornecedor" style="max-width:340px"><option value="">+ Adicionar fornecedor…</option>${F.map(f => `<option value="${f.id}">${esc(f.nome)} · ${esc(f.servicos)}</option>`).join('')}</select>${P.length ? `<select id="addParte_${o.id}" aria-label="Parte" style="width:auto"><option value="">Em qual parte?</option>${P.map(pt => `<option>${esc(pt)}</option>`).join('')}</select>` : ''}<button class="btn" data-act="addFornOrc" data-arg="${o.id}">Adicionar</button><span class="spacer"></span>
    <button class="btn ia" data-act="solicitarTodos" data-arg="${o.id}">Enviar solicitação aos fornecedores</button>${o.propostas.some(p => p.valor > 0) ? `<button class="btn" data-act="insightsOrc" data-arg="${o.id}">O que a Sindi viu</button><button class="btn" data-act="mandarOrcamento" data-arg="${o.id}">${consulta('o_' + o.id) ? 'Perguntar de novo ao conselho' : 'Pedir a opinião do conselho'}</button>` : ''}</div>` : ''}
  ${cartaoConselho(o)}
  ${[...P, ''].filter((pt, i, X) => P.length || i === X.length - 1).map(grupo).join('')}`;
}
const orc = id => db.orcamentos.find(x => x.id === id);
acoes.addFornOrc = id => {
  const o = orc(id), v = $('#addForn_' + id).value, parte = o.partes?.length ? $('#addParte_' + id).value : ''; if (!v) return toast('Escolha o fornecedor.');
  if (o.partes?.length && !parte) return toast('Escolha em qual parte ele entra.');
  if (o.propostas.some(p => p.fornecedorId === v && (p.parte || '') === parte)) return toast(`${nomeForn(v)} já está ${parte ? 'nesta parte' : 'no orçamento'}.`);
  o.propostas.push({ fornecedorId: v, valor: 0, status: 'Pendente', ...(parte ? { parte } : {}) }); salvar(); render();
};
function solicitar(o, p) { p.status = 'Solicitada'; if (o.status === 'Pendente') o.status = 'Em progresso'; disparar('Orçamento solicitado', { resumo: `${nomeForn(p.fornecedorId)}: orçamento "${o.titulo}" no ${nomeCondo(o.condoId)}, envio até ${fmt(o.prazo)}`, condoId: o.condoId }); }
acoes.solicitarTodos = id => { const o = orc(id); const L = o.propostas.filter(p => p.status === 'Pendente'); if (!L.length) return toast('Todos já foram solicitados.'); L.forEach(p => solicitar(o, p)); salvar(); render(); toast(`Solicitação enviada a ${L.length} fornecedor(es)`); };
acoes.solicitarUm = arg => { const [id, i] = arg.split('|'); const o = orc(id); solicitar(o, o.propostas[i]); salvar(); render(); };
acoes.removerProp = arg => { const [id, i] = arg.split('|'), o = orc(id), [p] = o.propostas.splice(Number(i), 1); salvar(); render();
  toast(`Tirei a proposta de ${nomeForn(p.fornecedorId)}.`, { desfazer: () => { o.propostas.splice(Number(i), 0, p); } }); };
acoes.preencherProp = arg => { const [id, i] = arg.split('|'); const o = orc(id); const p = o.propostas[i]; formulario({ titulo: 'Proposta de ' + nomeForn(p.fornecedorId), campos: [{ k: 'valor', rotulo: 'Valor (R$)', tipo: 'number', obrig: true }, { k: 'obs', rotulo: 'Observações', tipo: 'textarea' }], valores: p,
  aoSalvar: d => { Object.assign(p, d, { status: 'Recebida' }); if (o.status === 'Pendente') o.status = 'Em progresso'; } }); };
acoes.aprovarProp = arg => {
  const [id, i] = arg.split('|'), o = orc(id), p = o.propostas[i], pt = o.partes?.includes(p.parte) ? p.parte : '';
  const outras = daParte(o, pt).filter(x => x.i !== Number(i) && !['Aprovada', 'Recusada'].includes(x.status));
  const a = ativ(o.atividadeId), obra = a?.tipo === 'Obra';
  abrirModal({ titulo: 'Aprovar a proposta', corpo: `<p>Aprovar a proposta de <b>${esc(nomeForn(p.fornecedorId))}</b> por <b>${brl(p.valor)}</b>${pt ? ` para ${esc(pt)}` : ''}?${esc(avisoDoConselho(o, p))} Um pagamento pendente será criado.</p>
    ${obra ? '<div class="card chama"><b>É obra: confira se precisa de assembleia.</b><p class="small" style="margin:6px 0 0">Obra necessária o síndico pode contratar. Obra útil precisa da maioria dos condôminos, e obra de melhoria ou embelezamento, de dois terços (Código Civil, art. 1.341).</p></div>' : ''}
    ${outras.length ? `<label class="chk"><input type="checkbox" id="recusarOutras" checked> Recusar as outras propostas${pt ? ' desta parte' : ''}</label><p class="small muted">Deixe sem marcar para aprovar mais de uma${pt ? ' nesta parte' : ''}.</p>` : ''}`,
    rodape: '<button class="btn" data-fechar>Cancelar</button><button class="btn ok" id="btnAprovar">Aprovar</button>',
    aoAbrir: () => { $('#btnAprovar').onclick = () => { aprovarProposta(o, p, pt, $('#recusarOutras')?.checked ? outras : []); salvar(); fecharModal(); render(); toast(o.status === 'Aprovado' ? 'Aprovado. O pagamento pendente está criado.' : `Aprovada${pt ? ` a parte ${pt}` : ''}. O pagamento pendente está criado.`); }; } });
};
function aprovarProposta(o, p, pt, recusar) {
  const conselho = aprovadaPeloConselho(o, p), nome = nomeForn(p.fornecedorId), de = `${nome}, ${brl(p.valor)}${pt ? ` (${pt})` : ''}`;
  p.status = 'Aprovada'; for (const x of recusar) o.propostas[x.i].status = 'Recusada';
  // aprovado quando toda parte tem a sua proposta aprovada
  if (partesDo(o).every(x => daParte(o, x).some(y => y.status === 'Aprovada'))) {
    const A = o.propostas.filter(x => x.status === 'Aprovada');
    o.status = 'Aprovado'; o.etapa = 'Contratação';
    encerrarConsulta(consulta('o_' + o.id), A.length === 1 ? `Aprovada a proposta de ${nome}, ${brl(p.valor)}` : `Aprovadas ${A.length} propostas, ${brl(valorAprovado(o))}`);
  } else if (o.status === 'Pendente') o.status = 'Em progresso';
  db.pagamentos.unshift({ id: uid('p'), condoId: o.condoId, titulo: o.titulo + (pt ? ' · ' + pt : ''), categoria: 'Orçamento aprovado', tipo: 'Boleto', valor: p.valor, vencimento: somaDias(hojeIso(), 30), fornecedorId: p.fornecedorId, status: 'Pendente', nf: '', registradoPor: db.ui.userId, orcamentoId: o.id, ...(conselho ? { conselhoAprovou: p.valor } : {}) });
  const a = ativ(o.atividadeId); if (a) { a.fornecedorId = p.fornecedorId; a.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: `Orçamento #${o.num} aprovado: ${de}.`, publico: false }); }
  disparar('Orçamento aprovado', { resumo: `${nome}: orçamento "${o.titulo}"${pt ? `, parte ${pt},` : ''} aprovado (${brl(p.valor)})`, condoId: o.condoId });
}
acoes.editarOrc = id => { const o = orc(id); formulario({ titulo: 'Editar orçamento #' + o.num, campos: [{ k: 'titulo', rotulo: 'Título', obrig: true }, { k: 'etapa', rotulo: 'Etapa', tipo: 'select', opcoes: ETAPAS_ORC, semVazio: true }, { k: 'responsavel', rotulo: 'Responsável', tipo: 'select', opcoes: optUsers, semVazio: true }, { k: 'prazo', rotulo: 'Prazo', tipo: 'date' },
    { k: 'partes', rotulo: 'Partes (opcional)', dica: 'Ex.: brinquedo, piso, serralheria', nota: 'Separe por vírgula. Cada parte recebe as próprias propostas, e você aprova uma em cada.' }], valores: { ...o, etapa: o.etapa || 'Cotação', partes: (o.partes || []).join(', ') },
  aoSalvar: d => { const partes = [...new Set(String(d.partes || '').split(/[,;\n]/).map(x => x.trim()).filter(Boolean))]; Object.assign(o, d, { partes }); if (!partes.length) delete o.partes; } }); };
acoes.cancelarOrc = id => confirmar('Cancelar este orçamento?', () => { orc(id).status = 'Cancelado'; encerrarConsulta(consulta('o_' + id), 'Orçamento cancelado'); }, 'Cancelar orçamento');
// o que a Sindi viu: com partes (brinquedo, piso...), cada parte é comparada só com as propostas dela
acoes.insightsOrc = id => {
  const o = orc(id);
  const blocos = partesDo(o).map(pt => {
    const v = daParte(o, pt).filter(p => p.valor > 0).sort((a, b) => a.valor - b.valor); if (!v.length) return pt ? `<h4>${esc(pt)}</h4><p class="small muted">Ainda sem propostas com valor.</p>` : '';
    const media = v.reduce((s, p) => s + p.valor, 0) / v.length, menor = v[0], f = forn(menor.fornecedorId);
    return `${pt ? `<h4>${esc(pt)}</h4>` : ''}<ul><li>Menor proposta: <b>${esc(nomeForn(menor.fornecedorId))}</b>, ${brl(menor.valor)}${v.length > 1 ? ` (${Math.round((1 - menor.valor / media) * 100)}% abaixo da média de ${brl(media)})` : ''}.</li>
      <li>Avaliação do fornecedor: ${f?.avaliacao ? estrelas(f.avaliacao) : 'sem avaliação'}.</li>
      ${v.length < 3 ? `<li>Ainda ${3 - v.length === 1 ? 'falta 1 cotação' : `faltam ${3 - v.length} cotações`} para o mínimo de 3.</li>` : '<li>Já tem as 3 cotações mínimas.</li>'}
      ${v.length > 1 && v.at(-1).valor > menor.valor * 1.5 ? '<li>A maior proposta passa 50% da menor: vale conferir se o escopo é o mesmo.</li>' : ''}</ul>`;
  }).join('');
  abrirModal({ titulo: 'O que a Sindi viu no orçamento', corpo: blocos || '<p>Ainda não há propostas com valor para comparar.</p>' });
};

// ================= PAGAMENTOS =================
const CAMPOS_PAG = [{ k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true }, { k: 'titulo', rotulo: 'Título do pagamento', obrig: true },
  { k: 'categoria', rotulo: 'Grupo › categoria', tipo: 'select', opcoes: optCats('pagamentos') }, { k: 'tipo', rotulo: 'Tipo do pagamento', tipo: 'select', opcoes: ['Boleto', 'PIX', 'Transferência', 'Cartão'] },
  { k: 'valor', rotulo: 'Valor (R$)', tipo: 'number', obrig: true }, { k: 'vencimento', rotulo: 'Data de vencimento', tipo: 'date', obrig: true }, { k: 'fornecedorId', rotulo: 'Fornecedor', tipo: 'select', opcoes: optForns },
  { k: 'nf', rotulo: 'Nota fiscal' }, { k: 'obs', rotulo: 'Observação', tipo: 'textarea', inteiro: true }];
// segunda aprovação: conta a partir do valor combinado só é paga com o ok de outra pessoa (ou do conselho, no orçamento).
// O ok vale para aquele valor e aquele fornecedor: se mudar, precisa de novo. Com uma pessoa só na equipe, a regra não vale
const outrosDaEquipe = p => db.usuarios.filter(u => u.status === 'Ativo' && u.id !== p.registradoPor);
const acimaDoLimite = p => db.config.segundaAprovacao > 0 && Number(p.valor) >= db.config.segundaAprovacao;
const aprovacaoDe = p => p.conselhoAprovou === p.valor ? 'Conselho' : p.aprovadoPor ? nomeUser(p.aprovadoPor) : '';
const esperaAprovacao = p => p.status !== 'Pago' && acimaDoLimite(p) && !aprovacaoDe(p) && outrosDaEquipe(p).length > 0 && db.usuarios.filter(u => u.status === 'Ativo').length > 1;
const possoAprovar = p => esperaAprovacao(p) && p.registradoPor !== db.ui.userId;
const situPag = p => p.status === 'Pago' ? ['Pago', 'verde'] : diasAte(p.vencimento) < 0 ? ['Vencido', 'vermelho'] : ['A pagar', 'laranja'];
rotas.pagamentos = () => {
  const L = doCondo(db.pagamentos).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const soma = f => brl(L.filter(f).reduce((s, p) => s + Number(p.valor), 0));
  return `<div class="row"><div><h1>Pagamentos</h1><p class="sub">Contas dos condomínios, com fornecedor e nota fiscal.</p></div><span class="spacer"></span>${menuMais(['<button data-act="relPag">Gerar relatório</button>', '<button data-act="regraAprovacao">Segunda aprovação</button>'])}<button class="btn pri" data-act="novoPag">+ Cadastrar</button></div>
  ${L.some(esperaAprovacao) ? `<div class="card chama mb"><b>${conta(L.filter(esperaAprovacao).length, 'conta espera', 'contas esperam')} a segunda aprovação</b><div class="small muted">A partir de ${brl(db.config.segundaAprovacao)}, quem registra não aprova sozinho.</div></div>` : ''}
  <div class="grid g3 mb numeros"><div class="card"><b style="font-size:20px">${soma(p => situPag(p)[0] === 'A pagar')}</b><div class="muted">a pagar</div></div><div class="card"><b style="font-size:20px">${soma(p => situPag(p)[0] === 'Vencido')}</b><div class="muted">vencido</div></div><div class="card"><b style="font-size:20px">${soma(p => p.status === 'Pago')}</b><div class="muted">pago</div></div></div>
  ${tabela([{ t: 'Título', f: p => `<b>${esc(p.titulo)}</b><div class="small muted">${esc(nomeCondo(p.condoId))} · ${esc(p.categoria)}</div>` }, { t: 'Status', f: p => tag(...situPag(p)) + (esperaAprovacao(p) ? ' ' + tag('Espera aprovação', 'laranja') : acimaDoLimite(p) && aprovacaoDe(p) ? `<div class="small muted">ok de ${esc(aprovacaoDe(p))}</div>` : '') }, { t: 'Fornecedor', f: p => esc(nomeForn(p.fornecedorId)) }, { t: 'Tipo', f: p => esc(p.tipo) }, { t: 'Vencimento', f: p => fmt(p.vencimento) + (p.status === 'Pago' ? '' : `<div class="small muted">${faltam(p.vencimento)}</div>`) }, { t: 'Valor', f: p => `<span class="nq">${brl(p.valor)}</span>` }, { t: 'NF', f: p => `<span class="nq">${esc(p.nf || '—')}</span>` },
    { t: '', f: p => possoAprovar(p) ? `<button class="btn sm" data-act="aprovarPag" data-arg="${p.id}">Aprovar</button>` : p.status !== 'Pago' ? `<button class="btn sm ok" data-act="pagar" data-arg="${p.id}">Marcar pago</button>` : '' }], L, { busca: 'pagamento', attrs: p => `data-act="editPag" data-arg="${p.id}"` })}`;
};
acoes.novoPag = () => formulario({ titulo: 'Novo pagamento', campos: CAMPOS_PAG, largo: true, valores: { condoId: db.ui.condo }, aoSalvar: d => { db.pagamentos.unshift({ id: uid('p'), status: 'Pendente', registradoPor: db.ui.userId, ...d }); } });
acoes.editPag = id => { const p = db.pagamentos.find(x => x.id === id); formulario({ titulo: 'Editar pagamento', historico: 'pagamentos|' + id, campos: CAMPOS_PAG, largo: true, valores: p, aoSalvar: d => {
  // mudou quanto ou para quem: quem mudou vira quem registrou, e o ok anterior cai
  if (Number(d.valor) !== Number(p.valor) || d.fornecedorId !== p.fornecedorId || d.condoId !== p.condoId) { const tinha = aprovacaoDe(p); for (const k of ['aprovadoPor', 'aprovadoEm', 'conselhoAprovou']) delete p[k]; p.registradoPor = db.ui.userId; if (tinha) toast('Mudou o valor ou o fornecedor: precisa de novo do ok de outra pessoa.'); }
  Object.assign(p, d);
} }); };
acoes.aprovarPag = id => { const p = db.pagamentos.find(x => x.id === id); confirmar(`Aprovar ${brl(p.valor)} para ${p.fornecedorId ? nomeForn(p.fornecedorId) : 'fornecedor não informado'}? ${p.registradoPor ? `Quem registrou foi ${nomeUser(p.registradoPor)}. ` : ''}O seu nome fica guardado.`, () => { p.aprovadoPor = db.ui.userId; p.aprovadoEm = new Date().toISOString(); toast('Aprovado. Agora já pode pagar.'); }, 'Aprovar'); };
acoes.regraAprovacao = () => formulario({ titulo: 'Segunda aprovação', campos: [{ k: 'segundaAprovacao', rotulo: 'Pedir o ok de outra pessoa a partir de (R$)', tipo: 'number', nota: 'Zero desliga. Vale para todos os prédios. O orçamento que o conselho aprovou já conta como segunda aprovação. Com uma pessoa só na equipe, a regra não vale.' }], valores: db.config, aoSalvar: d => { db.config.segundaAprovacao = d.segundaAprovacao; } });
acoes.pagar = id => { const p = db.pagamentos.find(x => x.id === id);
  if (esperaAprovacao(p)) return abrirModal({ titulo: 'Falta o ok de outra pessoa', corpo: `<p>A partir de ${brl(db.config.segundaAprovacao)}, quem registra não aprova sozinho. Esta conta foi registrada por você.</p><p>Quem pode aprovar: <b>${esc(juntar(outrosDaEquipe(p).map(u => u.nome)))}</b>. É só abrir Pagamentos e tocar em Aprovar.</p>`, rodape: '<button class="btn pri" data-fechar>Entendi</button>' });
  p.status = 'Pago'; p.pagoEm = hojeIso(); salvar(); render(); toast('Marquei como pago hoje.', { desfazer: () => { p.status = 'Pendente'; delete p.pagoEm; } }); };
acoes.relPag = () => baixar('pagamentos.csv', csv([['Título', 'Condomínio', 'Status', 'Categoria', 'Fornecedor', 'Tipo', 'Vencimento', 'Valor', 'NF', 'Registrado por', 'Aprovado por'], ...doCondo(db.pagamentos).map(p => [p.titulo, nomeCondo(p.condoId), situPag(p)[0], p.categoria, nomeForn(p.fornecedorId), p.tipo, fmt(p.vencimento), String(p.valor).replace('.', ','), p.nf, p.registradoPor ? nomeUser(p.registradoPor) : '', aprovacaoDe(p)])]), 'text/csv');

// ================= FORNECEDORES =================
const CAMPOS_FORN = [{ k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'doc', rotulo: 'CPF ou CNPJ' }, { k: 'contato', rotulo: 'Nome do contato' }, { k: 'email', rotulo: 'E-mail', tipo: 'email' },
  { k: 'celular', rotulo: 'Celular (WhatsApp)' }, { k: 'telefone', rotulo: 'Telefone fixo' }, { k: 'servicos', rotulo: 'Tipo de serviço', tipo: 'select', opcoes: optCats('fornecedores'), obrig: true }, { k: 'avaliacao', rotulo: 'Avaliação (1 a 5)', tipo: 'number' },
  { k: 'site', rotulo: 'Site', dica: 'www.exemplo.com.br' }, { k: 'cep', rotulo: 'CEP' }, { k: 'endereco', rotulo: 'Rua e número' }, { k: 'complemento', rotulo: 'Complemento' }, { k: 'bairro', rotulo: 'Bairro' }, { k: 'cidade', rotulo: 'Cidade' }, { k: 'uf', rotulo: 'UF' }, { k: 'obs', rotulo: 'Observações', tipo: 'textarea', inteiro: true }];
rotas.fornecedores = () => `<div class="row"><div><h1>Fornecedores</h1><p class="sub">Quem presta serviço aos condomínios.</p></div><span class="spacer"></span><button class="btn" data-act="relForn">Gerar relatório</button><button class="btn pri" data-act="novoForn">+ Cadastrar</button></div>
  ${tabela([{ t: 'Nome', f: f => `<b>${esc(f.nome)}</b><div>${tag(f.servicos)}</div>` }, { t: 'Avaliação', f: f => estrelas(f.avaliacao) }, { t: 'Contato', f: f => `${esc(f.contato || '—')}<div class="small muted">${esc(f.email || '')}</div>` }, { t: 'Celular', f: f => `<span class="nq">${esc(f.celular || '—')}</span>` }, { t: 'Cidade', f: f => esc([f.cidade, f.uf].filter(Boolean).join('/') || '—') },
    { t: 'Atividades', f: f => db.atividades.filter(a => a.fornecedorId === f.id).length }], db.fornecedores, { busca: 'fornecedor', attrs: f => `data-act="editForn" data-arg="${f.id}"` })}`;
acoes.novoForn = () => formulario({ titulo: 'Novo fornecedor', campos: CAMPOS_FORN, largo: true, aoSalvar: d => { db.fornecedores.push({ id: uid('f'), ...d }); } });
acoes.editForn = id => { const f = forn(id); formulario({ titulo: 'Editar fornecedor', historico: 'fornecedores|' + id, campos: CAMPOS_FORN, largo: true, valores: f, aoSalvar: d => Object.assign(f, d) }); };
acoes.relForn = () => baixar('fornecedores.csv', csv([['Nome', 'CPF/CNPJ', 'Serviço', 'Avaliação', 'Contato', 'E-mail', 'Celular', 'Site', 'Endereço', 'Cidade', 'UF'], ...db.fornecedores.map(f => [f.nome, f.doc, f.servicos, f.avaliacao, f.contato, f.email, f.celular, f.site, [f.endereco, f.complemento, f.bairro].filter(Boolean).join(', '), f.cidade, f.uf])]), 'text/csv');

// ================= DOCUMENTOS =================
const CAMPOS_DOC = [{ k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true }, { k: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: ['Contrato', 'Obrigação legal', 'Apólice de seguro', 'AVCB', 'Regimento interno', 'Convenção', 'Ata de eleição', 'Ata de assembleia', 'Laudo', 'Outros'], obrig: true },
  { k: 'titulo', rotulo: 'Título', obrig: true }, { k: 'fornecedorId', rotulo: 'Fornecedor', tipo: 'select', opcoes: optForns }, { k: 'vigencia', rotulo: 'Vigência até', tipo: 'date' }, { k: 'valor', rotulo: 'Valor (R$)', tipo: 'number' },
  { k: 'renovacao', rotulo: 'Renovação', tipo: 'select', opcoes: ['Automática', 'Manual'] },
  { k: 'moradores', rotulo: 'Disponibilizar para os moradores', tipo: 'check' }, { k: 'assistente', rotulo: 'Usar com a Sindi', tipo: 'check' },
  { k: 'texto', rotulo: 'Texto do documento para a Sindi consultar (opcional)', tipo: 'textarea', inteiro: true }];
const situDoc = d => !d.vigencia ? ['Sem vencimento', ''] : diasAte(d.vigencia) < 0 ? ['Vencido', 'vermelho'] : diasAte(d.vigencia) <= AVISO[tipoVenc(d)] ? [`Vence em ${diasAte(d.vigencia)} dias`, 'laranja'] : ['Vigente', 'verde'];
// Documentos guarda atas, regimento, convenção e o resto. Contratos e obrigações legais têm a tela deles
const PASTAS_DOC = { Atas: d => /^Ata /.test(d.tipo), 'Regimento interno': d => d.tipo === 'Regimento interno', Convenção: d => d.tipo === 'Convenção', Diversos: d => !/^Ata /.test(d.tipo) && !['Regimento interno', 'Convenção'].includes(d.tipo) };
const soDocumento = d => d.tipo !== 'Contrato' && !ehObrigacao(d);
let pastaDoc = 'Todos';
acoes.pastaDoc = p => { pastaDoc = p; render(); };
const colunasDoc = extra => [{ t: 'Título', f: d => `<b>${esc(d.titulo)}</b><div class="small muted">${[nomeCondo(d.condoId), d.tipo === 'Contrato' ? nomeForn(d.fornecedorId) : d.tipo].filter(x => x && x !== '—').map(esc).join(' · ')}</div>` }, ...extra, { t: 'Vigência', f: d => `${d.vigencia ? fmt(d.vigencia) + ' ' : ''}${tag(...situDoc(d))}` },
    { t: 'Arquivos', f: d => d.arquivoId ? `<button class="btn sm" data-act="abrirDoc" data-arg="${d.id}" title="${esc(d.arquivo)}">Abrir</button> <button class="btn sm" data-act="anexarDoc" data-arg="${d.id}">Trocar</button>` : `<button class="btn sm" data-act="anexarDoc" data-arg="${d.id}">Anexar</button>` }, { t: 'Moradores', f: d => d.moradores ? tag('Sim', 'verde') : '—' }, { t: 'Sindi', f: d => d.assistente ? tag('Usa', 'roxo') : '—' }, { t: '', f: d => `<button class="btn sm danger" data-act="excluirDoc" data-arg="${d.id}" aria-label="Excluir ${esc(d.titulo)}">Excluir</button>` }];
const porVigencia = L => L.sort((a, b) => (a.vigencia || '9').localeCompare(b.vigencia || '9'));
rotas.documentos = () => {
  const todos = doCondo(db.documentos).filter(soDocumento), L = todos.filter(d => pastaDoc === 'Todos' || PASTAS_DOC[pastaDoc](d));
  return `<div class="row"><div><h1>Documentos</h1><p class="sub">Atas, regimento, convenção e o que mais o prédio guarda. Contratos e obrigações legais ficam nas telas deles.</p></div><span class="spacer"></span><button class="btn pri" data-act="novoDoc">+ Cadastrar</button></div>
  <div class="modos mb" role="group" aria-label="Pasta">${['Todos', ...Object.keys(PASTAS_DOC)].map(p => `<button class="btn sm ${p === pastaDoc ? 'on' : ''}" aria-pressed="${p === pastaDoc}" data-act="pastaDoc" data-arg="${p}">${p} <b>${p === 'Todos' ? todos.length : todos.filter(PASTAS_DOC[p]).length}</b></button>`).join('')}</div>
  ${tabela(colunasDoc([]), porVigencia(L), { busca: 'documento', vazio: 'Nada nesta pasta ainda.', attrs: d => `data-act="editDoc" data-arg="${d.id}"` })}`;
};
rotas.contratos = () => `<div class="row"><div><h1>Contratos</h1><p class="sub">Eu aviso ${AVISO.Contrato} dias antes de vencer, para dar tempo de renegociar ou cancelar.</p></div><span class="spacer"></span><button class="btn pri" data-act="novoContrato">+ Contrato</button></div>
  ${tabela(colunasDoc([{ t: 'Valor', f: d => d.valor ? brl(d.valor) : '—' }, { t: 'Renovação', f: d => d.renovacao || '—' }]).filter(c => c.t !== 'Moradores'), porVigencia(doCondo(db.documentos).filter(d => d.tipo === 'Contrato')), { busca: 'contrato', vazio: 'Nenhum contrato ainda. Cadastre o primeiro e eu aviso antes de vencer.', attrs: d => `data-act="editDoc" data-arg="${d.id}"` })}`;
acoes.novoContrato = () => acoes.novoDoc({ tipo: 'Contrato', renovacao: 'Automática' });
// o arquivo vai junto no mesmo formulário: guarda o documento e, em seguida, o arquivo dele
const camposDoc = d => [...CAMPOS_DOC.slice(0, 3), { k: 'novoArquivo', rotulo: 'Arquivo', tipo: 'arquivo', aceita: TIPOS_ARQUIVO.join(','), nota: d?.arquivoId ? `Já tem: ${d.arquivo}. Escolha outro só para trocar.` : 'PDF ou foto, até 10 MB.' }, ...CAMPOS_DOC.slice(3)];
function salvarDoc({ novoArquivo, ...d }, doc) {
  const problema = novoArquivo && problemaNoArquivo(novoArquivo); if (problema) { toast(problema); return false; }
  if (doc) Object.assign(doc, d); else db.documentos.push(doc = { id: uid('d'), ...d });
  if (novoArquivo) guardarArquivo(novoArquivo, noDocumento(doc.id));
}
acoes.novoDoc = valores => formulario({ titulo: { Contrato: 'Novo contrato', 'Obrigação legal': 'Nova obrigação legal' }[valores?.tipo] || 'Novo documento', campos: camposDoc(), largo: true, valores: { condoId: db.ui.condo, ...valores }, aoSalvar: d => salvarDoc(d) });
acoes.editDoc = id => { const x = db.documentos.find(d => d.id === id); formulario({ titulo: 'Editar documento', historico: 'documentos|' + id, campos: camposDoc(x), largo: true, valores: x, aoSalvar: d => salvarDoc(d, x) }); };
// o arquivo só é apagado depois que o "Desfazer" some
acoes.excluirDoc = id => {
  const d = db.documentos.find(x => x.id === id); db.documentos = db.documentos.filter(x => x.id !== id); salvar(); render();
  toast(`${d.titulo} foi excluído.`, { desfazer: () => { db.documentos.push(d); } });
  setTimeout(() => { if (!db.documentos.some(x => x.id === id)) apagarArquivo(d.arquivoId); }, 8000);
};

// ================= INVENTÁRIO =================
const SUG_LOCAIS = ['Bloco A', 'Bloco B', 'Torre 1', 'Torre 2', 'Garagem', 'Casa de máquinas', 'Cobertura', 'Salão de festas', 'Piscina', 'Portaria', 'Playground'];
const SUG_POR_CATEG = { Elevadores: ['Elevador', 'Elevador'], Incêndio: ['Extintor PQS 4kg', 'Extintor'], Hidráulica: ['Bomba de recalque', 'Bomba'], Limpeza: ['Caixa d’água', 'Caixa d’água'], Segurança: ['Portão automático da garagem', 'Portão automático'], 'Áreas comuns': ['Playground', 'Playground'], Elétrica: ['Iluminação de emergência', 'Iluminação de emergência'] };
const lerInv = cid => db.inventario[cid] || { locais: [], itens: [] }; // para mostrar: só olhar não cria nada no banco
const inv = cid => (db.inventario[cid] = lerInv(cid)); // para mudar
function sugestoesIA(cid) {
  const I = lerInv(cid); const fora = I.descartadas || [];
  // da ficha do prédio: some quando o item entrou, ou quando a categoria já foi montada à mão
  const daFicha = sugestoesFicha(condo(cid) || {}).filter(([nome, cat]) => !fora.includes(nome) && !I.itens.some(i => i.nome === nome || (i.categoria === cat && !i.daFicha)));
  const ja = new Set([...I.itens.map(i => i.categoria), ...fora, ...daFicha.map(s => s[1])]);
  return [...daFicha, ...[...new Set(db.atividades.filter(a => a.condoId === cid).map(a => a.categoria))].map(c => SUG_POR_CATEG[c]).filter(s => s && !ja.has(s[1]))];
}
function passosInv(cid) {
  const I = lerInv(cid), obrig = valem(cid);
  return [
    ['Locais', I.locais.length > 0], ['Itens', I.itens.length > 0], ['Revisar o que a Sindi encontrou', I.itens.length > 0 && sugestoesIA(cid).length === 0],
    ['Distribuir pelos locais', I.itens.length > 0 && I.itens.every(i => i.local)], ['Manutenções obrigatórias', obrig.length > 0 && obrig.every(x => x.a)], ['Etiquetas', !!I.etiquetas],
  ];
}
rotas.inventario = cid => {
  if (cid) return inventarioCondo(cid);
  const L = db.ui.condo ? db.condominios.filter(c => c.id === db.ui.condo) : db.condominios;
  const lin = L.map(c => { const p = passosInv(c.id); const n = p.filter(x => x[1]).length; return { c, n, prox: p.find(x => !x[1])?.[0] || '—', atr: valem(c.id).filter(x => x.prox && diasAte(x.prox) < 0).length }; }).sort((a, b) => a.n - b.n);
  return `<h1>Inventário</h1><p class="sub">O que cada condomínio tem, onde fica e o que cada equipamento exige. Quem falta mais aparece primeiro.</p>
  ${tabela([{ t: 'Condomínio', f: x => `<b>${esc(x.c.nome)}</b>` }, { t: 'Montagem', f: x => tag(x.n === 0 ? 'Não começou' : x.n === 6 ? 'Montado' : `Em andamento (${x.n}/6)`, x.n === 6 ? 'verde' : x.n ? 'azul' : '') }, { t: 'Próximo passo', f: x => esc(x.prox) }, { t: 'Manutenções atrasadas', f: x => x.atr ? tag(x.atr, 'vermelho') : '—' }],
    lin, { attrs: x => `data-go="#/inventario/${x.c.id}"` })}`;
};
function inventarioCondo(cid) {
  const I = lerInv(cid); const P = passosInv(cid); const sug = sugestoesIA(cid);
  const passo = (n, titulo, feito, corpo) => `<div class="step ${feito ? 'feito' : ''}"><div class="bola">${feito ? ic('check', 16) : n}</div><div class="cresce encolhe"><h3>${titulo}</h3>${corpo}</div></div>`;
  const obrig = obrigacoes(cid);
  return `<div class="row no-print"><button class="btn sm" data-go="#/inventario">← Inventário</button></div>
  <div class="row mt no-print"><h1 class="sem-margem cresce">${esc(nomeCondo(cid))}</h1><b>${P.filter(x => x[1]).length} de 6</b><button class="btn pri" data-act="novoItem" data-arg="${cid}">+ Adicionar item</button><button class="btn" data-act="lerInventario" data-arg="${cid}">Ler uma lista com a Sindi</button></div>
  <div class="card mt no-print"><h3>Para que serve o inventário</h3><div class="grid g3 small"><div><b>Nada vence sem aviso.</b> Cada equipamento traz as manutenções dele, com o prazo de referência.</div><div><b>A história de cada equipamento.</b> Quem fez, quando e com qual documento: prova no AVCB, no seguro e na assembleia.</div><div><b>Garantia e fornecedor à mão.</b> Até quando vale a garantia e quem chamar.</div></div></div>
  <div class="card mt steps no-print">
  ${passo(1, 'Locais', P[0][1], `<p class="small muted">Onde ficam as coisas. Clique nas sugestões para adicionar.</p><div class="row">${I.locais.map(l => `<span class="tag azul">${esc(l)} <a href="#" data-act="delLocal" data-arg="${cid}|${esc(l)}">×</a></span>`).join('')}</div>
    <div class="row mt small">${[...new Set([...SUG_LOCAIS, ...areasDe(condo(cid) || {})])].filter(l => !I.locais.includes(l)).map(l => `<button class="btn sm" data-act="addLocal" data-arg="${cid}|${esc(l)}">+ ${esc(l)}</button>`).join('')}<button class="btn sm" data-act="outroLocal" data-arg="${cid}">Outro…</button></div>`)}
  ${passo(2, 'Itens', P[1][1], I.itens.length ? tabela([{ t: 'Item', f: i => `<b>${esc(i.nome)}</b>` }, { t: 'Categoria', f: i => esc(i.categoria) }, { t: 'Qtd.', f: i => i.qtd || 1 }, { t: 'Local', f: i => esc(i.local || '—') }, { t: 'Garantia até', f: i => fmt(i.garantia) }, { t: 'Conferido em', f: i => { const u = ultimaConferencia(i.id); return u ? `<button class="link" data-act="irAtividade" data-arg="${u.a.id}">${fmt(u.a.fechamento)}</button> ${tag(u.x.sit, u.x.sit === 'Conforme' ? 'verde' : 'laranja')}` : '—'; } }, { t: 'Código', f: i => `<code>${codigo(cid, i)}</code>` }], I.itens, { attrs: i => `data-act="editItem" data-arg="${cid}|${i.id}"` }) + `<button class="btn mt" data-act="novoChecklist" data-arg="${cid}">Montar checklist com estes itens</button>` : '<p class="small muted">Nenhum item ainda. Use “Adicionar item”.</p>')}
  ${passo(3, 'Revisar o que a Sindi encontrou', P[2][1], sug.length ? `<p class="small muted">Já vi aqui a ficha e o histórico de atividades. Parece que o condomínio tem estes itens:</p>${sug.map(([nome, cat, n]) => `<div class="row" style="padding:4px 0"><span class="cresce">${n ? n + ' × ' : ''}${esc(nome)} <span class="small muted">(${cat})</span></span><button class="btn sm ok" data-act="aceitarSug" data-arg="${cid}|${nome}|${cat}|${n || ''}">Confirmar</button><button class="btn sm" data-act="descartarSug" data-arg="${cid}|${n ? nome : cat}">Não existe</button></div>`).join('')}` : '<p class="small muted">Nada para revisar.</p>')}
  ${passo(4, 'Distribuir pelos locais', P[3][1], I.itens.filter(i => !i.local).map(i => `<div class="row" style="padding:3px 0"><span class="cresce">${esc(i.nome)}</span><select data-chg="localItem" data-arg="${cid}|${i.id}" style="width:auto"><option value="">Escolher local…</option>${I.locais.map(l => `<option>${esc(l)}</option>`).join('')}</select></div>`).join('') || '<p class="small muted">Todos os itens têm local.</p>')}
  ${passo(5, 'Manutenções obrigatórias', P[4][1], obrig.length ? '<p class="small muted">O selo diz de onde vem cada prazo. Toque na linha para mudar o prazo neste prédio, dizer quando foi feita ou guardar o comprovante.</p>' + tabelaObrigacoes(cid) + (valem(cid).some(x => !x.a) ? `<button class="btn ia mt" data-act="agendarTodos" data-arg="${cid}">Agendar todas</button>` : '') : '<p class="small muted">Itens como extintor, elevador, caixa d’água e bombas geram obrigações automaticamente.</p>')}
  ${passo(6, 'Etiquetas', P[5][1], `<p class="small muted">Imprima uma etiqueta com o código de cada item para colar no equipamento.</p><button class="btn" data-act="etiquetas" data-arg="${cid}" ${I.itens.length ? '' : 'disabled'}>Imprimir etiquetas</button>`)}
  </div><div id="areaEtiquetas"></div>`;
}
acoes.irAtividade = id => { location.hash = '#/atividade/' + id; };
const codigo = (cid, i) => `CS-${cid.toUpperCase()}-${String(inv(cid).itens.indexOf(i) + 1).padStart(3, '0')}`;
const CAMPOS_ITEM = cid => [{ k: 'nome', rotulo: 'Nome do item', obrig: true }, { k: 'categoria', rotulo: 'Categoria', tipo: 'select', opcoes: Object.keys(NORMAS), obrig: true, semVazio: true }, { k: 'qtd', rotulo: 'Quantidade', tipo: 'number', padrao: 1 },
  { k: 'local', rotulo: 'Local', tipo: 'select', opcoes: lerInv(cid).locais }, { k: 'ultimaManut', rotulo: 'Última manutenção', tipo: 'date' }, { k: 'garantia', rotulo: 'Garantia até', tipo: 'date' }, { k: 'fornecedorId', rotulo: 'Fornecedor', tipo: 'select', opcoes: optForns }];
acoes.novoItem = cid => formulario({ titulo: 'Adicionar item', campos: CAMPOS_ITEM(cid), largo: true, aoSalvar: d => { inv(cid).itens.push({ id: uid('i'), ...d }); } });
acoes.editItem = arg => { const [cid, id] = arg.split('|'); const i = inv(cid).itens.find(x => x.id === id); formulario({ titulo: 'Editar item', campos: CAMPOS_ITEM(cid), largo: true, valores: i, aoSalvar: d => Object.assign(i, d), esquerda: `<button class="btn esquerda danger" data-act="tirarItem" data-arg="${cid}|${id}">Tirar item</button>` }); };
// 58: tirar um item do inventário, com desfazer
acoes.tirarItem = arg => { const [cid, id] = arg.split('|'), L = inv(cid).itens, pos = L.findIndex(x => x.id === id); if (pos < 0) return;
  const [item] = L.splice(pos, 1); salvar(); fecharModal(); render();
  toast(`Tirei ${item.nome} do inventário.`, { desfazer: () => { inv(cid).itens.splice(pos, 0, item); salvar(); render(); } }); };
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
acoes.aceitarSug = arg => { const [cid, nome, cat, n] = arg.split('|'); inv(cid).itens.push({ id: uid('i'), nome, categoria: cat, qtd: Number(n || 1), local: '', ...(n ? { daFicha: true } : {}) }); salvar(); render(); };
acoes.descartarSug = arg => { const [cid, cat] = arg.split('|'); const I = inv(cid); I.descartadas = [...(I.descartadas || []), cat]; salvar(); render(); };
acoes.localItem = (arg, el) => { const [cid, id] = arg.split('|'); inv(cid).itens.find(x => x.id === id).local = el.value; salvar(); render(); };
acoes.etiquetas = cid => { const I = inv(cid); I.etiquetas = true; salvar(); render();
  $('#areaEtiquetas').innerHTML = `<div class="grid g4 mt">${I.itens.map(i => `<div class="label-qr"><div class="small">${esc(nomeCondo(cid))}</div><div class="cod">${codigo(cid, i)}</div><b>${esc(i.nome)}</b><div class="small muted">${esc(i.local || '')}</div></div>`).join('')}</div>`;
  imprimir(); };

// ================= MINHA CONTA =================
let abaConta = 'dados';
rotas.conta = () => {
  let corpo = '';
  if (abaConta === 'dados') corpo = `<div class="card" style="max-width:640px"><form class="grid g2" id="frmEmp" onsubmit="return false">${CAMPOS_EMP.map(f => `<div>${campo(f, db.empresa[f.k])}</div>`).join('')}</form>
    <h3 class="mt">Cores dos documentos</h3><p class="small muted">Usadas nos relatórios e nas notificações que saem com a sua marca.</p>
    <div class="row"><label class="f"><span>Cor principal</span><input type="color" id="corPri" value="${db.empresa.corPrincipal || '#5B7DA3'}" style="width:80px;height:40px"></label><label class="f"><span>Cor secundária</span><input type="color" id="corSec" value="${db.empresa.corSecundaria || '#7A9A7E'}" style="width:80px;height:40px"></label></div>
    <button class="btn pri" data-act="salvarEmp">Atualizar</button></div>`;
  if (abaConta === 'usuarios') corpo = introUsuarios() + `<button class="btn pri mb" data-act="novoUser">+ Cadastrar</button>` + tabela([{ t: 'Nome', f: u => `<b>${esc(u.nome)}</b>${u.id === db.ui.userId ? ' ' + tag('você', 'verde') : ''}` }, { t: 'E-mail', f: u => esc(u.email) }, { t: 'Papel', f: u => esc(u.papel) }, { t: 'Status', f: u => tag(u.status, u.status === 'Ativo' ? 'verde' : '') }, ...(ESPACO && nuvem.eu ? [{ t: 'Entrada', f: entradaDe }] : []), { t: '', f: botoesDoUsuario }], db.usuarios, { attrs: u => `data-act="editUser" data-arg="${u.id}"` });
  if (abaConta === 'categorias') corpo = `${abas([['atividades', 'Atividades'], ['pagamentos', 'Pagamentos'], ['fornecedores', 'Fornecedores']], abaCat, 'abaCat')}
    <p class="muted">Categorias em dois níveis: o grupo (macro) e a categoria. O painel de atividades mostra a distribuição por grupo.</p><button class="btn pri mb" data-act="novaCat">+ Nova categoria</button>
    ${[...new Set(db.categorias[abaCat].map(c => c.grupo))].map(g => `<div class="card mb"><h3>${esc(g)}</h3><div class="row">${db.categorias[abaCat].filter(c => c.grupo === g).map(c => `<span class="tag azul">${esc(c.nome)} <a href="#" data-act="delCat" data-arg="${esc(c.nome)}" title="Remover">×</a></span>`).join('')}</div></div>`).join('')}`;
  if (abaConta === 'preferencias') { const ap = db.config.appModulos; corpo = `<div class="card row"><div class="cresce"><b>Acompanhamentos públicos por padrão</b><div class="small muted">Novos acompanhamentos já vêm marcados como visíveis para os condôminos.</div></div><label class="chk"><input type="checkbox" data-chg="togConfig" data-arg="acompPublicos" ${db.config.acompPublicos ? 'checked' : ''}> ${db.config.acompPublicos ? 'Ligado' : 'Desligado'}</label></div>
    <div class="card mt row"><div class="cresce"><b>Correção de texto pela Sindi</b><div class="small muted">Arruma espaços, abreviações (vc, q, tb), maiúscula e ponto final nos acompanhamentos, soluções e no que você ensina.</div></div><label class="chk"><input type="checkbox" data-chg="togConfig" data-arg="correcaoTexto" ${db.config.correcaoTexto ? 'checked' : ''}> ${db.config.correcaoTexto ? 'Ligado' : 'Desligado'}</label></div>
    <div class="card mt row"><div class="cresce"><b>Síndico principal</b><div class="small muted">Quem recebe os avisos para o "Síndico" nas mensagens automáticas.</div></div><select data-chg="cfgCampo" data-arg="sindicoPrincipal" class="largura-auto">${db.usuarios.map(u => `<option value="${u.id}" ${u.id === db.config.sindicoPrincipal ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select></div>
    <div class="card mt"><b>Aplicativo de condôminos</b><p class="small muted">O que cada condomínio mostra no app dos moradores.</p>
      ${tabela([{ t: 'Condomínio', f: c => `<b>${esc(c.nome)}</b>` }, ...[['chamados', 'Abrir chamados'], ['compartilhadas', 'Atividades compartilhadas'], ['documentos', 'Documentos'], ['notificacoes', 'Notificações'], ['sindi', 'Falar com a Sindi']].map(([k, t]) => ({ t, f: c => `<input type="checkbox" data-chg="togApp" data-arg="${c.id}|${k}" ${(ap[c.id] || {})[k] ? 'checked' : ''}>` }))], db.condominios)}</div>
    ${cartaoIA()}
    <div class="card mt"><b>WhatsApp e Sindi</b><p class="small muted">Ficam em <a href="#/whatsapp-config">WhatsApp › Configurações</a>.</p></div>`; }
  if (abaConta === 'dadosapp') corpo = `<div class="card" style="max-width:640px"><h3>Seus dados</h3><p class="small muted">${ESPACO ? `Tudo fica salvo no banco. A equipe vê e muda os mesmos dados, em qualquer aparelho.${nuvem.eu?.usuario ? ' O seu link é só seu: guarde como uma chave.' : ''}` : 'Este protótipo guarda tudo no próprio navegador, neste computador. Faça um backup para não perder.'} O backup leva os dados, não os arquivos anexados.</p>${ESPACO ? `<div class="row mb"><button class="btn pri" data-act="copiarEspaco">${ic('copiar', 17)} ${nuvem.eu?.usuario ? 'Copiar o meu link' : 'Copiar o link'}</button><button class="btn" data-act="sairEspaco">Sair deste espaço</button></div>` : ''}
    <div class="row"><button class="btn" data-act="backup">${ic('baixar', 17)} Baixar backup (JSON)</button><label class="btn">${ic('subir', 17)} Restaurar backup<input type="file" accept=".json" id="restaurarArq" hidden></label>${COMPARTILHADO ? '' : '<button class="btn danger" data-act="resetar">Voltar aos dados de exemplo</button>'}</div></div>`;
  if (abaConta === 'dadosapp' && podeApagarPessoa()) corpo += `<div class="card mt" style="max-width:640px"><h3>Um morador pediu para apagar os dados dele</h3>
    <p class="small muted">A LGPD dá esse direito. Eu troco o nome, o e-mail e o telefone por "Pessoa removida" em tudo, inclusive no histórico, e apago as assinaturas dele. Não dá para desfazer.</p>
    <button class="btn" data-act="apagarPessoa">Apagar os dados de uma pessoa</button></div>`;
  return `<h1>Minha conta</h1><p class="sub">Empresa, equipe e preferências.</p>${abas([['dados', 'Dados'], ['usuarios', 'Usuários'], ['categorias', 'Categorias'], ['preferencias', 'Preferências'], ['dadosapp', 'Backup']], abaConta, 'abaConta')}${corpo}`;
};
// ---------- LGPD: apagar os dados de uma pessoa (banco/015) ----------
// no espaço da equipe, só quem cuida dos links; na demonstração, aqui mesmo. Com login antigo, não há a função
const podeApagarPessoa = () => typeof nuvem === 'undefined' || (nuvem.tipo !== 'supabase' && (!ESPACO || cuidoDosLinks()));
const escRegex = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function padroesDaPessoa(nomes, telefones) {
  return [...nomes.map(t => t.trim()).filter(t => t.length >= 4 && !/["\\]/.test(t) && !/^pessoa removida$/i.test(t)).map(t => new RegExp(escRegex(t), 'gi')),
    ...telefones.map(t => t.replace(/\D/g, '')).filter(d => d.length >= 8 && d.length <= 13).map(d => new RegExp('\\(?' + d.split('').join('\\D{0,3}'), 'g'))];
}
// as assinaturas da pessoa: no termo da chave, ao lado do nome dela
function assinaturasDe(P) {
  const ids = [], bate = v => typeof v === 'string' && P.some(p => { p.lastIndex = 0; return p.test(v); });
  const andar = o => { if (Array.isArray(o)) return o.forEach(andar); if (!o || typeof o !== 'object') return;
    if (bate(o.morador) && o.assMorador) ids.push(o.assMorador); if (bate(o.porteiro) && o.assPorteiro) ids.push(o.assPorteiro); Object.values(o).forEach(andar); };
  for (const [k, v] of Object.entries(db)) if (!PESSOAIS.has(k)) andar(v);
  return [...new Set(ids)];
}
function trocarAqui(P) {
  let n = 0;
  for (const k of Object.keys(db)) { if (k === 'ui') continue; let t = JSON.stringify(db[k]); const antes = t;
    for (const p of P) t = t.replace(p, 'Pessoa removida');
    if (t !== antes) { try { db[k] = JSON.parse(t); n++; } catch (e) { /* a troca quebrou esta parte: fica como estava */ } } }
  return n;
}
acoes.apagarPessoa = () => formulario({ titulo: 'Apagar os dados de uma pessoa', textoSalvar: 'Continuar', campos: [
  { k: 'nome', rotulo: 'Nome, como está no sistema', obrig: true, inteiro: true, dica: 'Ex.: Helena Souza' }, { k: 'outro', rotulo: 'Outro jeito de escrever o nome (opcional)', inteiro: true, dica: 'Ex.: Helena S.' },
  { k: 'email', rotulo: 'E-mail (opcional)', tipo: 'email' }, { k: 'telefone', rotulo: 'Telefone (opcional)', dica: 'Ex.: (11) 98888-7777' }],
  aoSalvar: d => {
    const nomes = [d.nome, d.outro, d.email].filter(Boolean), telefones = [d.telefone].filter(Boolean), P = padroesDaPessoa(nomes, telefones);
    if (!P.length) { toast('Preciso de um nome com 4 letras ou mais.'); return false; }
    setTimeout(() => confirmar(`Trocar ${d.nome} por "Pessoa removida" em tudo, inclusive no histórico, e apagar as assinaturas? Não dá para desfazer.`, () => apagarPessoa(nomes, telefones, P), 'Apagar de vez'), 60);
  } });
async function apagarPessoa(nomes, telefones, P) {
  const arquivos = assinaturasDe(P);
  if (typeof ESPACO !== 'undefined' && ESPACO) {
    try {
      await nuvem.fila; const r = await pedir('espaco_apagar_pessoa', { nomes, telefones, arquivos });
      await buscarNovidades(); render();
      toast(`Pronto. Tirei a pessoa de ${conta(r.registros, 'registro', 'registros')} e de ${conta(r.historico, 'linha', 'linhas')} do histórico.`);
    } catch (e) { toast(e.codigo === '42501' ? 'Só quem cuida dos links da equipe pode fazer isso.' : 'Não consegui agora. Pode tentar de novo daqui a pouco?'); }
    return;
  }
  const n = trocarAqui(P); arquivos.forEach(id => typeof apagarArquivo === 'function' && apagarArquivo(id)); salvar(); render();
  toast(n ? 'Pronto. A pessoa saiu de tudo o que está neste aparelho.' : 'Não achei essa pessoa nos dados.');
}
const CAMPOS_EMP = [{ k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'cnpj', rotulo: 'CNPJ' }, { k: 'email', rotulo: 'E-mail principal' }, { k: 'telefone', rotulo: 'Telefone principal' }, { k: 'grupoWhats', rotulo: 'Grupo de WhatsApp da empresa' }];
const CAMPOS_USER = [{ k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'email', rotulo: 'E-mail', obrig: true }, { k: 'celular', rotulo: 'WhatsApp', dica: 'Para receber os avisos das atividades' }, { k: 'papel', rotulo: 'Papel', tipo: 'select', opcoes: ['Síndica profissional', 'Síndico profissional', 'Gerente predial', 'Assistente', 'Zelador'] }, { k: 'status', rotulo: 'Status', tipo: 'select', opcoes: ['Ativo', 'Inativo'], semVazio: true }];
acoes.abaConta = a => { abaConta = a; render(); if (a === 'preferencias') verIA(); };
acoes.salvarEmp = () => { Object.assign(db.empresa, lerCampos(CAMPOS_EMP, $('#frmEmp')), { corPrincipal: $('#corPri').value, corSecundaria: $('#corSec').value }); salvar(); render(); toast('Pronto, guardei.'); };
let abaCat = 'atividades';
acoes.abaCat = a => { abaCat = a; render(); };
acoes.novaCat = () => formulario({ titulo: 'Nova categoria', campos: [{ k: 'grupo', rotulo: 'Grupo (macro)', obrig: true, dica: 'Ex.: Manutenção predial' }, { k: 'nome', rotulo: 'Categoria', obrig: true, dica: 'Ex.: Gás' }],
  aoSalvar: d => { if (db.categorias[abaCat].some(c => semAcento(c.nome) === semAcento(d.nome))) { toast('Essa categoria já existe.'); return false; } db.categorias[abaCat].push(d); } });
acoes.delCat = nome => { const usos = { atividades: db.atividades.filter(a => a.categoria === nome).length, pagamentos: db.pagamentos.filter(p => p.categoria === nome).length, fornecedores: db.fornecedores.filter(f => f.servicos === nome).length }[abaCat];
  confirmar(`Remover a categoria "${nome}"?${usos ? ` ${usos} registro(s) continuam com ela até você trocar.` : ''}`, () => { db.categorias[abaCat] = db.categorias[abaCat].filter(c => c.nome !== nome); }, 'Remover'); };
acoes.togApp = (arg, el) => { const [cid, k] = arg.split('|'); (db.config.appModulos[cid] = db.config.appModulos[cid] || {})[k] = el.checked; salvar(); };
const copiar = (t, ok) => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast(ok), () => abrirModal({ titulo: 'Copie o texto', corpo: `<textarea readonly style="min-height:120px">${esc(t)}</textarea>` }));
// no espaço da equipe, o link de cadastro ainda não leva aos dados dela: só na demonstração, até ganhar página própria (como a da portaria)
acoes.linkCadastro = arg => { if (COMPARTILHADO) return; const [cid, quem] = arg.split('|'); copiar(`${location.origin}${location.pathname}#/cadastro/${quem}/${condo(cid).slug || cid}`, `Link de cadastro de ${quem} copiado.`); };
// página pública de cadastro (o link que vai para moradores e fornecedores)
rotas.cadastro = (quem, fim) => { const c = db.condominios.find(x => x.slug === fim) || condo(fim); if (!c) return '<p>Não achei esse link. Pode pedir outro à equipe?</p>'; const cid = c.id;
  return `<div class="card" style="max-width:560px;margin:20px auto"><div class="row">${c.logo ? `<img src="${esc(c.logo)}" alt="" class="logo-mini">` : ''}<img src="img/sindi-acenando.png" alt="" style="height:90px"><div><h1 class="sem-margem">Oi! Vamos fazer seu cadastro.</h1><p class="sub">${esc(c.nome)} · ${quem === 'fornecedor' ? 'fornecedor' : 'morador'}</p></div></div>
    <form id="frmCad" class="grid g2" onsubmit="return false">${(quem === 'fornecedor' ? CAMPOS_FORN.slice(0, 7) : [{ k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'unidade', rotulo: 'Unidade', obrig: true }, { k: 'celular', rotulo: 'Celular (WhatsApp)', obrig: true }, { k: 'email', rotulo: 'E-mail' }]).map(f => `<div>${campo(f)}</div>`).join('')}</form>
    <button class="btn pri mt" data-act="enviarCadastro" data-arg="${quem}|${cid}">Enviar cadastro</button><p class="small muted mt">Neste protótipo, ${quem === 'fornecedor' ? 'o cadastro entra direto em Fornecedores.' : c.fluxoMorador === 'Automático' ? 'o cadastro é aceito na hora e aparece nas Conversas.' : 'o cadastro vai para "Aprovar cadastro" nas Conversas.'}</p></div>`; };
acoes.enviarCadastro = arg => { const [quem, cid] = arg.split('|'); const f = $('#frmCad');
  if (quem === 'fornecedor') { const d = lerCampos(CAMPOS_FORN, f); if (!d.nome || !d.servicos) return toast('Falta só: nome e tipo de serviço.'); db.fornecedores.push({ id: uid('f'), ...d }); }
  else { const d = lerCampos([{ k: 'nome' }, { k: 'unidade' }, { k: 'celular' }, { k: 'email' }], f); if (!d.nome || !d.unidade || !d.celular) return toast('Falta só: nome, unidade e celular.');
    db.conversas.unshift({ id: uid('w'), condoId: cid, contato: d.nome, unidade: '', tipo: 'Morador', cadastroPendente: d.unidade, ultimaEm: new Date().toISOString(), fila: 'Pendentes', gravidade: 'Dúvida', status: 'Aberta', lida: false, msgs: [{ de: 'morador', texto: `Cadastro pelo link: ${d.nome}, unidade ${d.unidade}, ${d.celular}${d.email ? ', ' + d.email : ''}.`, hora: horaAgora() }] }); aceitarSozinho(db.conversas[0]); }
  salvar(); location.hash = '#/'; toast('Cadastro enviado. Obrigada.'); };
// a aba Usuários: no espaço da equipe, cada pessoa tem o próprio link (nuvem.js)
function introUsuarios() {
  if (COM_LOGIN) return `<p class="small muted mb">Quem está aqui como Ativo pode entrar na Sindi. Toque em Link de acesso, mande o link para a pessoa e pronto: ela abre e já entra. Inativo perde o acesso.</p>`;
  if (!ESPACO || !nuvem.eu) return '';
  if (pelaChaveGeral()) return `<div class="card mb"><b>Você entrou pelo link geral da equipe</b><p class="small muted" style="margin:6px 0 0">Agora cada pessoa pode ter o próprio link, e você corta o de quem sair. Comece pelo seu: toque em Link de entrada na sua linha e entre por ele. Depois, gere o link de cada pessoa e desligue o geral.</p></div>`;
  return `<p class="small muted mb">Cada pessoa entra com o próprio link, e o que faz fica no nome de quem fez.${cuidoDosLinks() ? ' Se alguém sair da equipe, corte o link: a Sindi fecha na hora.' : ''}</p>`
    + (cuidoDosLinks() && nuvem.eu.geral ? `<div class="card mb row"><div class="cresce"><b>O link geral ainda abre a Sindi</b><div class="small muted">Quem entra por ele não tem nome. Quando todos tiverem o próprio link, desligue.</div></div><button class="btn" data-act="desligarGeral">Desligar o link geral</button></div>` : '');
}
const entradaDe = u => { const p = linkDaPessoa(u.id); if (!p) return '<span class="small muted">Sem link</span>';
  return tag(p.cuida ? 'Link · cuida dos links' : 'Link próprio', 'verde') + `<div class="small muted">${p.usado_em ? 'Usou em ' + fmt(String(p.usado_em).slice(0, 10)) : 'Ainda não usou'}</div>`; };
const botoesDoUsuario = u => (COM_LOGIN && u.status === 'Ativo' && u.email && String(u.email).trim().toLowerCase() !== nuvem.email ? `<button class="btn sm" data-act="linkAcesso" data-arg="${u.id}">Link de acesso</button> ` : '')
  + (cuidoDosLinks() && u.status === 'Ativo' ? `<button class="btn sm" data-act="linkPessoa" data-arg="${u.id}">${linkDaPessoa(u.id) ? 'Novo link' : 'Link de entrada'}</button> ` : '')
  + (cuidoDosLinks() && linkDaPessoa(u.id) && u.id !== nuvem.eu.usuario ? `<button class="btn sm" data-act="cortarLink" data-arg="${u.id}">Cortar link</button> ` : '')
  + (u.id !== db.ui.userId && !(ESPACO && nuvem.eu?.usuario) ? `<button class="btn sm" data-act="entrarComo" data-arg="${u.id}">Usar como</button>` : '');
acoes.novoUser = () => formulario({ titulo: 'Novo usuário', campos: CAMPOS_USER, aoSalvar: d => { db.usuarios.push({ id: uid('u'), ...d }); } });
// link pessoal: quem abre entra direto. Gerar de novo faz o anterior parar de funcionar.
acoes.linkAcesso = async id => {
  const u = db.usuarios.find(x => x.id === id); if (!u || !nuvem.sb) return;
  toast('Gerando o link…');
  const { data, error } = await nuvem.sb.functions.invoke('link-de-acesso', { body: { email: u.email } });
  if (error || !data?.chave) {
    let m = 'Não consegui gerar o link agora. Pode tentar de novo daqui a pouco?';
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
// ficou Inativo: quem cuida dos links corta o dela junto
acoes.editUser = id => { const u = db.usuarios.find(x => x.id === id); formulario({ titulo: 'Editar usuário', historico: 'usuarios|' + id, campos: CAMPOS_USER, valores: u, aoSalvar: d => {
  const saiu = u.status !== 'Inativo' && d.status === 'Inativo'; Object.assign(u, d);
  if (saiu && ESPACO && cuidoDosLinks() && linkDaPessoa(id) && id !== nuvem.eu.usuario) setTimeout(() => cortarLink(id, `${u.nome} passou para Inativo e perdeu o link de entrada.`), 300);
} }); };
acoes.entrarComo = id => { if (ESPACO && nuvem.eu?.usuario) return; fecharAnotacao(); if (nuvem.gravar && nuvem.pronto) enviarMudancas(); db.ui.userId = id; // o que já foi feito fica no nome de quem fez
  salvar(); fecharModal(); render(); toast('Agora você está usando como ' + nomeUser(id)); };
acoes.backup = () => baixar(`sindi-backup-${hojeIso()}.json`, JSON.stringify({ ...db, feitoEm: new Date().toISOString() }, null, 2), 'application/json');
// voltar ao exemplo só na demonstração: no espaço da equipe, apagaria o trabalho de todos
acoes.resetar = () => { if (COMPARTILHADO) return; confirmar('Apagar tudo o que foi feito neste navegador e voltar aos dados de exemplo? Faça um backup antes se quiser guardar.', () => { db = criarDadosIniciais(); }, 'Voltar ao exemplo'); };
// restaurar troca tudo: pergunta antes, com a data do backup, e deixa desfazer
document.addEventListener('change', e => {
  const arq = e.target.id === 'restaurarArq' && e.target.files[0]; if (!arq) return;
  e.target.value = '';
  arq.text().then(t => {
    let d; try { d = JSON.parse(t); if (d.versao !== 1) throw 0; } catch (_) { return toast('Esse arquivo não parece um backup da Sindi. Confira se é o .json que você baixou aqui.'); }
    const dia = fmt(iso(new Date(d.feitoEm || arq.lastModified)));
    confirmar(`Restaurar o backup de ${dia}? ${COMPARTILHADO ? 'Isso troca os dados de todos que usam o link da equipe. ' : ''}O que foi feito depois dessa data some.`, () => {
      const antes = db; delete d.feitoEm; db = d;
      setTimeout(() => toast(`Restaurei o backup de ${dia}.`, { desfazer: () => { db = antes; } }));
    }, 'Restaurar');
  });
});

// ================= CENTRAL DE AJUDA =================
rotas.ajuda = () => `<h1>Central de Ajuda</h1><p class="sub">Como usar a Sindi e o que ainda é simulado neste protótipo.</p>
  <section class="mb"><div class="etiqueta">Novidades da Sindi</div><div class="card"><ul class="lista-predinho">${NOVIDADES.map(([d, t]) => `<li><b>${d}</b> · ${t}</li>`).join('')}</ul></div></section>
  <div class="grid g2">
    <div class="card"><h3>${ic('predinho', 30)} Condomínio novo</h3><p>Em Condomínios, toque em Cadastrar condomínio. Só o nome é obrigatório. Depois eu abro a ficha: estrutura, áreas comuns, garagem, conta, corpo diretivo e prestadores. O que você preencher, eu respondo quando perguntar.</p><button class="link" data-act="novoCondo">Cadastrar condomínio</button></div>
    <div class="card"><h3>${ic('prancheta', 30)} Atividades</h3><p>Chamados, manutenções, obras e vistorias num lugar só, com lista, prioridade, calendário e kanban. ${ia.ligada ? 'Escreva, fale ou fotografe: eu preparo e você confere. Se forem dois problemas, separo em duas.' : 'Escreva ou fale, e junte a foto: eu preparo e você confere.'}</p></div>
    <div class="card"><h3>${ic('balao', 30)} Pedidos dos moradores</h3><p>Todo pedido tem um prazo para a primeira resposta. Em “Responder ao morador”, você diz quem cuida e o próximo passo, e eu escrevo a mensagem.</p></div>
    <div class="card"><h3>${ic('agenda', 30)} Agenda do síndico</h3><p>Reunião de conselho, assembleia, café e vistoria de todos os prédios no mesmo calendário. Toque num dia para marcar. Depois, mande para a gerência: o e-mail abre pronto. Em “Meu dia” eu mostro cada compromisso com a pauta, os documentos do prédio e o que está pendente lá. Se faltar a pauta, eu já separo o que pode entrar. Na conversa, é só perguntar “minha agenda de hoje”.</p></div>
    <div class="card"><h3>${ic('guarda-chuva', 30)} Obrigações legais</h3><p>AVCB, ART, extintores, caixa d’água, seguro, elevadores e o que o prédio precisa ter em dia. Preencha a validade e anexe o documento. O que não vale no prédio, marque “Não se aplica”.</p><button class="link" data-go="#/obrigacoes">Abrir Obrigações legais</button></div>
    <div class="card"><h3>${ic('calendario', 30)} Vencimentos</h3><p>AVCB, seguro, mandato, contratos e obrigações legais na mesma lista, com o comprovante junto. Eu aviso antes de vencer: nos contratos, 90 dias antes, para dar tempo de renegociar ou cancelar.</p></div>
    <div class="card"><h3>${ic('nuvem', 30)} Resumo do mês</h3><p>Uma página por prédio com o que foi feito, o que está aberto, o que foi pago e o que vence. Dá para imprimir, salvar em PDF ou copiar em texto.</p></div>
    <div class="card"><h3>${ic('pasta', 30)} Manual do morador</h3><p>Na ficha do prédio, toque em Manual do morador. A garagem, as áreas comuns, as etapas de multa e o contato vêm da ficha. Com a convenção e o regimento em Documentos, eu leio e escrevo cada parte em linguagem simples, com os artigos de base. Confira cada parte, marque Revisei e toque em Ver e imprimir: sai um PDF com capa, uma parte por assunto e o endereço em cada página.</p></div>
    <div class="card"><h3>${ic('visita', 30)} Visitas</h3><p>Ao chegar no prédio, toque em “Começar a visita”. Aparecem as áreas do prédio. Toque numa área, escreva o que viu e salve, ou crie a tarefa: ela já vira uma atividade. As áreas vêm da ficha do prédio; se faltar uma, toque em “+ Outra área”. Tudo fica com a hora, e o relatório sai pronto. Desmarque “No relatório” na parte que não deve ir aos moradores. No PDF, a primeira página é uma capa com a logo e o endereço do prédio; a logo entra pela ficha do prédio.</p></div>
    <div class="card"><h3>${ic('conselho', 30)} Conselho</h3><p>Cada conselheiro recebe um link só dele. Você manda o resumo do mês ou pede a opinião sobre um orçamento, e a resposta aparece aqui. O subsíndico também acompanha os checklists do prédio.</p></div>
    <div class="card"><h3>${ic('historico', 30)} Histórico</h3><p>Quem mudou o quê, quando, e como era antes. Vale para tudo, e ninguém edita nem apaga. Em cada registro, procure por Histórico.</p></div>
    <div class="card"><h3>${ic('carteira', 30)} Segunda aprovação</h3><p>Conta de valor alto só é paga com o ok de outra pessoa da equipe ou do conselho. O valor você escolhe em Pagamentos, em Mais.</p></div>
    <div class="card"><h3>${ic('lupa', 30)} Checklists</h3><p>Monte a lista do que conferir em cada lugar, em grupos, com a foto de como cada item é. Escolha os dias e eu ponho na agenda. No salão de festas, marque o check-in e o checkout e colha o termo da chave assinado. O que não estiver conforme vira atividade, ligada àquele dia e às fotos.</p></div>
    <div class="card"><h3>${ic('chaves', 30)} Terceiros</h3><p>Dê à portaria um link só do prédio dela. Por ele, ela faz o check-in e o checkout do salão e colhe as assinaturas do termo da chave, sem ver mais nada.</p><button class="link" data-go="#/terceiros">Abrir Terceiros</button></div>
    <div class="card"><h3>${ic('interfone', 30)} WhatsApp</h3><p>Em Conversas, toque em Mais e em “Simular mensagem de morador” para ver a triagem e a Sindi respondendo pela base de conhecimento. Emergências avisam o grupo da empresa.</p></div>
    <div class="card"><h3>${ic('regador', 30)} Mensagens automáticas</h3><p>Ligue os gatilhos e eles registram a mensagem que sairia pelo WhatsApp quando algo acontece (atividade criada, finalizada, orçamento aprovado…).</p></div>
    <div class="card"><h3>${ic('orcamento', 30)} Orçamentos → Pagamentos</h3><p>Todo orçamento nasce de uma atividade e fica dentro dela. Em Editar, divida em partes, como brinquedo, piso e serralheria, e aprove uma proposta em cada. Ao aprovar, o pagamento pendente é criado sozinho.</p></div>
    <div class="card"><h3>${ic('caixa', 30)} Inventário</h3><p>Seis passos: locais, itens, sugestões da Sindi, distribuição, manutenções obrigatórias (que viram atividades recorrentes) e etiquetas.</p></div>
    <div class="card"><h3>${ic('correio', 30)} Notificações</h3><p>A notificação sai com a regra do regimento, as fotos e o prazo para corrigir. Em Regras de notificação, eu leio o regimento de cada prédio e anoto os prazos, as etapas e o que não pode. Depois, mande por e-mail à administradora, ao jurídico e à equipe.</p></div>
    <div class="card"><h3>${ic('plantinha', 30)} A Sindi reage</h3><p>No Painel eu aceno quando você chega. Enquanto procuro, fico pensando; quando você agradece, ganho um coração. Se alguém for grosso comigo, fico tristinha, mas sigo ajudando, e volto a sorrir com uma palavra gentil. Toque em mim para eu acenar.</p></div>
    <div class="card"><h3>${ic('interfone', 30)} Conversar por voz</h3><p>Na conversa com a Sindi, com a caixa vazia, toque no botão verde de ondinhas, ao lado do microfone. Fale, ela responde em voz alta e volta a ouvir, como numa ligação. Para interromper, toque na faixa verde. Para terminar, diga “tchau” ou toque em Encerrar. Funciona no Chrome e no Safari do celular. Em qualquer campo com microfone, enquanto você fala aparecem as ondas e o tempo: toque em ✓ para terminar ou em ✕ para descartar.</p></div>
    <div class="card"><h3>${ic('lupa', 30)} Busca rápida</h3><p>Aperte <kbd>⌘K</kbd> ou <kbd>/</kbd> em qualquer tela para achar atividade, conversa, fornecedor ou documento. Se não achar, a Sindi responde.</p><button class="link" data-act="atalhos">Ver todos os atalhos</button></div>
    <div class="card"><h3>${ic('sol', 30)} Primeira vez aqui?</h3><p>Reveja as boas-vindas: em um minuto a Sindi mostra por onde começar o dia.</p><button class="link" data-act="boasVindas">Rever as boas-vindas</button></div>
  </div>
  <h3 class="mt">Tutoriais em vídeo</h3><div class="grid g3">${[['Primeiros passos', '3 min'], ['Cadastrar atividade falando', '2 min'], ['Atender pelo WhatsApp com a Sindi', '4 min'], ['Ensinar a Sindi', '3 min'], ['Orçamentos e pagamentos', '4 min'], ['Montar o inventário', '5 min']].map(([t, d]) => `<div class="card"><div style="aspect-ratio:16/9;border-radius:12px;background:var(--ceu-t);display:grid;place-items:center"><img src="img/sindi-padrao.png" alt="" style="height:60%"></div><b class="mt" style="display:block">${t}</b><div class="small muted">${d} · gravação em produção</div></div>`).join('')}</div>
  <div class="card mt" style="background:var(--pessego-t);border-color:var(--pessego)"><h3>O que ainda é simulado</h3><ul>
    <li>${COM_LOGIN ? 'Os dados da equipe ficam online: quem entra pelo link de acesso vê os mesmos dados, e o que um muda aparece para os outros na hora. Neste navegador fica só o que é seu, como filtros e a conversa com a Sindi.' : ESPACO ? 'Os dados ficam no banco, sem login: quem tem o link vê e muda as mesmas coisas, e o que um faz aparece para o outro em segundos. Por isso, use só dados inventados.' : 'Os dados ficam só neste navegador (faça backup em Minha conta). Não há login nem servidor.'}</li>
    <li>O WhatsApp não está conectado: conversas e envios automáticos são registrados no app, mas nenhuma mensagem sai de verdade.</li>
    ${ia.ligada ? '' : `<li>Eu ainda trabalho por regras e palavras-chave. ${ESPACO ? 'Para eu entender fotos e frases livres, falta ligar a IA no servidor.' : 'A IA, que entende fotos e frases livres, funciona no espaço da equipe.'}</li>`}
    <li>As etiquetas trazem um código impresso, ainda sem QR code.</li>
    <li>Os tutoriais em vídeo ainda estão sendo gravados.</li></ul></div>`;
