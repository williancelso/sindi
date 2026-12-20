// Meus prédios (quem precisa de atenção primeiro) e o Resumo do mês de cada um, pronto para o conselho.

// ================= MEUS PRÉDIOS =================
// o que chegou dos moradores e continua aberto: emergência, quem espera resposta e, por fim, o que já foi respondido
function pedidosDoPredio(c, ab) {
  const semEquipe = x => !x.msgs.some(m => m.de === 'equipe'), emergencia = x => x && x.gravidade === 'Emergência' && semEquipe(x);
  const conversas = db.conversas.filter(x => x.condoId === c.id && aberta_(x) && x.tipo === 'Morador' && (esperandoEquipe(x) || emergencia(x)) && !ab.some(a => a.id === x.atividadeId))
    .map(x => ({ t: `${x.contato}: ${x.msgs.filter(m => m.de === 'morador').at(-1)?.texto || 'nova conversa'}`, obs: emergencia(x) ? 'emergência' : 'esperando resposta', ordem: emergencia(x) ? 0 : 1, abrir: `href="#/whatsapp" data-act="conversaDoPredio" data-arg="${c.id}|${x.id}"` }));
  const atividades = [...semResposta(ab), ...ab.filter(a => ehPedido(a) && respostaDe(a).em)].map(a => { const falta = !respostaDe(a).em, grave = falta && emergencia(conversaDe(a));
    return { t: a.assunto, obs: grave ? 'emergência' : falta ? esperaDe(a) : atrasada(a) ? 'atrasada' : a.status.toLowerCase(), ordem: grave ? 0 : falta ? 1 : 2, abrir: `href="#/atividade/${a.id}"` }; });
  return [...conversas, ...atividades].sort((a, b) => a.ordem - b.ordem);
}
acoes.conversaDoPredio = arg => { const [cid, id] = arg.split('|'); db.ui.condo = cid; salvar(); acoes.abrirConversa(id); };
const linhaPedido = p => `<li><a ${p.abrir}>${esc(p.t.length > 80 ? p.t.slice(0, 80).trim() + '…' : p.t)}</a> <span class="small">· ${esc(p.obs)}</span></li>`;
const topoPedidos = L => `<section class="ativs pedidos ${L.length ? 'tem' : ''}"><h3>Pedidos dos moradores${L.length ? ` · ${L.length}` : ''}</h3>${L.length ? `<ul class="lista-predinho">${L.slice(0, 3).map(linhaPedido).join('')}</ul>${L.length > 3 ? `<details><summary class="small">E mais ${L.length - 3}</summary><ul class="lista-predinho">${L.slice(3).map(linhaPedido).join('')}</ul></details>` : ''}` : '<p class="small">Nenhum pedido aberto.</p>'}</section>`;
// o que pede atenção em um prédio, do mais urgente ao que só está chegando
function situacaoDo(c) {
  const meu = x => x.condoId === c.id, ab = db.atividades.filter(a => meu(a) && aberta(a)), venc = vencimentos(c.id).filter(v => v.perto && !v.ativ);
  const L = [
    [db.conversas.filter(x => meu(x) && x.gravidade === 'Emergência' && x.status !== 'Encerrada' && !x.msgs.some(m => m.de === 'equipe')).length, 'emergência sem resposta', 'emergências sem resposta', 2, '#/whatsapp', true],
    [semResposta(ab).filter(a => respostaDe(a).passou).length, 'morador esperando resposta', 'moradores esperando resposta', 2, '#/atividades/esperando', true],
    [ab.filter(atrasada).length, 'atividade atrasada', 'atividades atrasadas', 2, '#/atividades/atrasadas'],
    [venc.filter(v => v.falta < 0).length, 'vencimento que passou da data', 'vencimentos que passaram da data', 2, '#/vencimentos'],
    [db.pagamentos.filter(p => meu(p) && situPag(p)[0] === 'Vencido').length, 'conta vencida', 'contas vencidas', 2, '#/pagamentos'],
    [ab.filter(a => a.prazo && diasAte(a.prazo) >= 0 && diasAte(a.prazo) <= 7).length, 'atividade vence em 7 dias', 'atividades vencem em 7 dias', 1, '#/atividades/avencer'],
    [db.pagamentos.filter(p => meu(p) && esperaAprovacao(p)).length, 'conta esperando a segunda aprovação', 'contas esperando a segunda aprovação', 1, '#/pagamentos'],
    [venc.filter(v => v.falta >= 0).length, 'vencimento chegando', 'vencimentos chegando', 1, '#/vencimentos'],
  ].filter(x => x[0]).map(([n, um, varios, peso, ir, noTopo]) => ({ n, t: conta(n, um, varios), peso, ir, noTopo })); // noTopo: conta na ordem dos prédios, mas já aparece nos pedidos
  const pedidos = pedidosDoPredio(c, ab), falta = pedidos.some(p => p.ordem < 2);
  const porPrazo = (a, b) => (a.prazo || '9').localeCompare(b.prazo || '9');
  const urgentes = ab.filter(a => a.prioridade === 'Urgente').sort(porPrazo), doDia = ab.filter(a => a.prazo === hojeIso());
  // a urgente que já atrasou está na conta das atrasadas
  const urgente = L.filter(x => x.peso === 2).reduce((s, x) => s + x.n, 0) + urgentes.filter(a => !atrasada(a)).length, perto = L.filter(x => x.peso === 1).reduce((s, x) => s + x.n, 0);
  return { c, L: L.filter(x => !x.noTopo), pedidos, falta, urgentes, doDia, urgente, perto, abertas: ab.length, nivel: urgente ? ['Precisa de você', 'vermelho'] : perto || falta ? ['Vale olhar', 'laranja'] : ['Tranquilo', 'verde'] };
}
// nome, CNPJ e endereço: cada um com o seu botão de copiar, e um botão para os três
const DADOS_PREDIO = { nome: ['Nome', c => c.nome], cnpj: ['CNPJ', c => c.cnpj], endereco: ['Endereço', c => enderecoDe(c)] };
const botaoCopiar = (c, k) => `<button class="btn icone copia" data-act="copiarDadoPredio" data-arg="${c.id}|${k}" aria-label="Copiar ${DADOS_PREDIO[k][0]} de ${esc(c.nome)}" title="Copiar ${DADOS_PREDIO[k][0]}">${ic('copiar', 16)}</button>`;
const dadosDoPredio = c => `<div class="dados">${['cnpj', 'endereco'].map(k => { const [rotulo, ler] = DADOS_PREDIO[k], v = ler(c);
  return `<div class="dado"><div><span class="small muted">${rotulo}</span><div>${v ? esc(v) : `<a href="#/condominio/${c.id}">Completar na ficha</a>`}</div></div>${v ? botaoCopiar(c, k) : ''}</div>`; }).join('')}
  ${c.cnpj || enderecoDe(c) ? `<button class="btn sm" data-act="copiarDadoPredio" data-arg="${c.id}|tudo">${ic('copiar', 15)} Copiar tudo</button>` : ''}</div>`;
acoes.copiarDadoPredio = arg => {
  const [id, k] = arg.split('|'), c = condo(id);
  if (k !== 'tudo') return copiar(DADOS_PREDIO[k][1](c), `${DADOS_PREDIO[k][0]} copiado.`);
  copiar([c.nome, c.cnpj && `CNPJ: ${c.cnpj}`, enderecoDe(c) && `Endereço: ${enderecoDe(c)}`].filter(Boolean).join('\n'), 'Dados do prédio copiados.');
};
// até três atividades pelo nome; o resto abre na lista
const ativsDoPredio = (c, titulo, L, classe = '') => `<section class="ativs ${classe}"><h3>${titulo}</h3>${L.length ? `<ul class="lista-predinho">${L.slice(0, 3).map(a => `<li><a href="#/atividade/${a.id}">${esc(a.assunto)}</a>${atrasada(a) ? ' <span class="small">· atrasada</span>' : ''}</li>`).join('')}</ul>${L.length > 3 ? `<a class="small" href="#/atividades" data-act="noPredio" data-arg="${c.id}|#/atividades">E mais ${L.length - 3}</a>` : ''}` : '<p class="small muted">Nada com prazo para hoje.</p>'}</section>`;
let abaPredios = 'situacao';
acoes.abaPredios = k => { abaPredios = k; if (location.hash !== '#/predios') location.hash = '#/predios'; else render(); };
rotas.predios = () => {
  const topo = `<div class="row"><div><h1>Meus prédios</h1><p class="sub">${abaPredios === 'lista' ? 'Todos os prédios, com a ficha de cada um.' : 'Quem precisa de você aparece primeiro.'}</p></div><span class="spacer"></span><button class="btn pri" data-act="novoCondo">+ Cadastrar condomínio</button></div>
  ${abas([['situacao', 'Situação'], ['lista', 'Lista e fichas']], abaPredios, 'abaPredios')}`;
  if (abaPredios === 'lista') return topo + listaCondominios();
  const P = db.condominios.map(situacaoDo).sort((a, b) => b.urgente - a.urgente || b.perto - a.perto || a.c.nome.localeCompare(b.c.nome));
  const calmos = P.filter(p => !p.urgente).length;
  return `${topo}
  <p class="small muted">${P.length ? `${conta(P.length, 'prédio', 'prédios')}, ${calmos ? `${calmos} sem nada urgente` : 'todos com algo urgente'}. A ordem conta as atividades urgentes e o que já passou da hora: emergência, morador esperando, atividade, vencimento e conta.` : ''}</p>
  <div class="grid g3 predios">${P.map(p => `<article class="card predio ${p.urgente ? 'chama' : ''}">
    <div class="row">${p.c.logo ? `<img src="${esc(p.c.logo)}" alt="" class="logo-mini">` : ic('predinho', 32)}<h2><a href="#/condominio/${p.c.id}" class="sem-sublinhado">${esc(p.c.nome)}</a></h2></div>
    <div>${tag(...p.nivel)} <span class="small muted">${conta(p.abertas, 'atividade aberta', 'atividades abertas')}</span></div>
    ${topoPedidos(p.pedidos)}
    ${p.urgentes.length ? ativsDoPredio(p.c, 'Urgentes', p.urgentes, 'urgentes') : ''}
    ${ativsDoPredio(p.c, 'Hoje', p.doDia)}
    ${p.L.length ? `<ul class="lista-predinho">${p.L.map(x => `<li><a href="${x.ir}" data-act="noPredio" data-arg="${p.c.id}|${x.ir}">${x.t}</a></li>`).join('')}</ul>` : p.urgente || p.falta ? '' : '<p class="cuidado">Está tudo em dia por aqui.</p>'}
    <p class="small muted sem-margem">${ultimaVisita(p.c.id) ? `Última visita ${faltam(iso(ultimaVisita(p.c.id).chegouEm))}.` : 'Nenhuma visita registrada.'}</p>
    <details class="dados-predio"><summary class="small">Nome, CNPJ e endereço para copiar</summary><div class="row" style="margin-top:8px"><span class="small muted cresce">${esc(p.c.nome)}</span>${botaoCopiar(p.c, 'nome')}</div>${dadosDoPredio(p.c)}</details>
    <div class="row pe"><button class="btn sm" data-go="#/condominio/${p.c.id}">Ficha</button><button class="btn sm" data-act="abrirCondo" data-arg="${p.c.id}">Ver no Painel</button><button class="btn sm" data-go="#/resumo/${p.c.id}">Resumo do mês</button></div></article>`).join('') || '<div class="card vazio"><img src="img/sindi-padrao.png" alt=""><span>Nenhum prédio ainda. Cadastre o primeiro e eu começo a cuidar.</span></div>'}</div>`;
};
// abre a tela já mostrando só este prédio
acoes.noPredio = arg => { const [id, ir] = arg.split('|'); db.ui.condo = id; salvar(); if (location.hash === ir) render(); else location.hash = ir; };

// ================= RESUMO DO MÊS =================
const mesDe = s => (s || '').slice(0, 7);
const nomeMes = m => dataDe(m + '-01').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
const pagoEm = p => p.status === 'Pago' ? p.pagoEm || p.vencimento : ''; // pagamento de antes deste controle: vale o vencimento
// assunto entre vizinhos entra só na conta, sem aparecer na lista: o resumo vai para outras pessoas
const reservado = a => a.categoria === 'Convivência';
function resumoDoMes(cid, mes) {
  const ultimo = iso(new Date(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0)), ate = ultimo < hojeIso() ? ultimo : hojeIso();
  const A = db.atividades.filter(a => a.condoId === cid), salvo = db.resumos.find(r => r.id === `${cid}_${mes}`) || {}, fora = salvo.fora || [];
  const feitas = A.filter(a => a.status === 'Resolvido' && mesDe(a.fechamento) === mes).sort((a, b) => a.fechamento.localeCompare(b.fechamento));
  const abertas = A.filter(a => (a.abertura || '') <= ate && (aberta(a) || (a.fechamento || '') > ate)).sort((a, b) => (a.prazo || '9').localeCompare(b.prazo || '9'));
  const pedidos = A.filter(a => ehPedido(a) && mesDe(a.abertura) === mes);
  const pagos = db.pagamentos.filter(p => p.condoId === cid && mesDe(pagoEm(p)) === mes).sort((a, b) => pagoEm(a).localeCompare(pagoEm(b)));
  const devidos = db.pagamentos.filter(p => p.condoId === cid && p.status !== 'Pago' && diasAte(p.vencimento) <= 30).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const soma = L => L.reduce((s, p) => s + Number(p.valor || 0), 0);
  const visitas = db.visitas.filter(v => v.condoId === cid && v.saiuEm && mesDe(iso(v.chegouEm)) === mes).sort((a, b) => a.chegouEm.localeCompare(b.chegouEm));
  return { cid, mes, ate, visitas, fechado: ultimo < hojeIso(), recado: salvo.recado || '', fora, reservadas: feitas.filter(reservado).length + abertas.filter(reservado).length,
    nFeitas: feitas.length, nAbertas: abertas.length, feitas: feitas.filter(a => !reservado(a)), abertas: abertas.filter(a => !reservado(a)),
    pedidos: pedidos.length, respondidos: pedidos.filter(a => respostaDe(a).em).length, pagos, totalPago: soma(pagos), porCategoria: contarValor(pagos), devidos, totalDevido: soma(devidos), venc: vencimentos(cid).filter(v => v.falta <= AVISO[v.tipo] && !v.ativ) };
}
const contarValor = L => Object.entries(L.reduce((m, p) => { const k = p.categoria || 'Outros'; m[k] = (m[k] || 0) + Number(p.valor || 0); return m; }, {})).sort((a, b) => b[1] - a[1]);
// as partes do resumo, uma vez só: a tela, a impressão e o texto para copiar saem daqui. Conta (fixa) não dá para tirar: o total precisa bater
function partesDoResumo(R) {
  const dia = s => fmt(s).slice(0, 5), sem = L => L.filter(x => !R.fora.includes(x.id));
  return [
    ['O que foi feito', sem(R.feitas.map(a => ({ id: a.id, t: a.assunto, d: [a.solucao, nomeForn(a.fornecedorId) !== '—' && nomeForn(a.fornecedorId)].filter(Boolean).join(' · '), lado: dia(a.fechamento) }))), 'Nenhuma atividade concluída neste mês.'],
    ['O que está em aberto', sem(R.abertas.map(a => ({ id: a.id, t: a.assunto, d: [a.status, a.proximoPasso && 'próximo passo: ' + a.proximoPasso].filter(Boolean).join(' · '), lado: !a.prazo ? 'sem prazo' : a.prazo < R.ate ? `atrasada desde ${dia(a.prazo)}` : `até ${dia(a.prazo)}`, cor: a.prazo && a.prazo < R.ate ? 'vermelho' : '' }))), 'Nada em aberto.'],
    ...(R.visitas.length ? [['Visitas ao prédio', sem(R.visitas.map(v => ({ id: v.id, t: `${nomeUser(v.autor)}, ${duracao(v)} no prédio`, d: v.recado, lado: dia(iso(v.chegouEm)) }))), '']] : []),
    ['O que foi pago', sem(R.pagos.map(p => ({ id: p.id, t: p.titulo, d: [nomeForn(p.fornecedorId) !== '—' && nomeForn(p.fornecedorId), p.categoria, p.nf || 'sem nota fiscal'].filter(Boolean).join(' · '), lado: brl(p.valor) }))), 'Nenhum pagamento registrado neste mês.', R.pagos.length ? `Total pago: ${brl(R.totalPago)}${R.porCategoria.length > 1 ? ` (${R.porCategoria.map(([k, v]) => `${k}: ${brl(v)}`).join('; ')})` : ''}` : '', true],
    ['Contas a pagar nos próximos 30 dias', sem(R.devidos.map(p => ({ id: p.id, t: p.titulo, d: `${diasAte(p.vencimento) < 0 ? 'venceu' : 'vence'} em ${fmt(p.vencimento)}`, lado: brl(p.valor), cor: diasAte(p.vencimento) < 0 ? 'vermelho' : '' }))), 'Nenhuma conta para os próximos 30 dias.', R.devidos.length ? `Total a pagar: ${brl(R.totalDevido)}` : '', true],
    ['O que vence a seguir', sem(R.venc.map(v => ({ id: 'v' + v.tipo + v.titulo, t: v.titulo, d: v.tipo, lado: v.falta < 0 ? `venceu ${dia(v.data)}` : fmt(v.data), cor: v.falta < 0 ? 'vermelho' : '' }))), 'Nada perto de vencer.'],
  ];
}
const fraseDoResumo = R => `${R.fechado ? 'No mês' : 'Até agora'}, ${juntar([conta(R.nFeitas, 'atividade concluída', 'atividades concluídas'), `${R.nAbertas} em aberto`])}. ${R.pedidos ? `${conta(R.pedidos, 'pedido de morador', 'pedidos de moradores')}, ${R.respondidos === R.pedidos ? 'com resposta' : R.respondidos ? `${R.respondidos} com resposta` : 'ainda sem resposta'}.` : 'Nenhum pedido novo de morador.'} ${R.totalPago ? `Pagamentos de ${brl(R.totalPago)}.` : ''}`.trim();
const numerosDoResumo = R => [[String(R.nFeitas), 'feitas'], [String(R.nAbertas), 'em aberto'], [`${R.respondidos} de ${R.pedidos}`, 'pedidos com resposta'], [brl(R.totalPago), 'pagos no mês']];
const rodapeDoResumo = R => { const c = condo(R.cid); return [avisoReservado(R), `Feito em ${fmt(hojeIso())}${c.sindico ? ' por ' + c.sindico : ''}, com o que está registrado na Sindi. Não substitui o balancete da administradora.`].filter(Boolean).join(' '); };
const avisoReservado = R => R.reservadas ? `${conta(R.reservadas, 'assunto', 'assuntos')} de convivência entre vizinhos ${R.reservadas === 1 ? 'entra' : 'entram'} só na conta, para não expor ninguém.` : '';

rotas.resumo = (cid, mes) => {
  const c = condo(cid) || condo(db.ui.condo) || db.condominios[0]; if (!c) return '<h1>Resumo do mês</h1><p class="sub">Cadastre um condomínio para começar.</p>';
  const atual = mesDe(hojeIso()); mes = /^\d{4}-\d{2}$/.test(mes || '') && mes <= atual ? mes : atual;
  const R = resumoDoMes(c.id, mes), ir = n => `#/resumo/${c.id}/${mesDe(somaMeses(mes + '-01', n))}`, mandado = consulta(`r_${c.id}_${mes}`);
  return `<div class="row no-print mb"><select data-chg="resumoDe" aria-label="Condomínio" style="width:auto;max-width:100%">${db.condominios.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>
    <div class="nq"><button class="btn sm" data-go="${ir(-1)}" aria-label="Mês anterior">${ic('voltar', 16)}</button> <button class="btn sm" data-go="${ir(1)}" aria-label="Próximo mês" ${mes === atual ? 'disabled' : ''}>${ic('avancar', 16)}</button></div><span class="spacer"></span>
    <button class="btn" data-act="copiarResumo" data-arg="${c.id}|${mes}">Copiar em texto</button><button class="btn" data-act="imprimirResumo">Imprimir ou salvar em PDF</button><button class="btn pri" data-act="mandarResumo" data-arg="${c.id}|${mes}">Mandar ao conselho</button></div>
  ${mandado ? `<p class="small muted no-print">Mandado ao conselho em ${fmt(iso(mandado.criadoEm))}: ${placar(mandado).texto}. <button class="link" data-act="verConsulta" data-arg="${mandado.id}">Ver</button></p>` : ''}
  <article class="resumo"><div class="row">${c.logo ? `<img src="${esc(c.logo)}" alt="" class="logo-resumo">` : ''}<div><div class="etiqueta">${esc(c.nome)}</div><h1>${nomeMes(mes).replace(/^./, x => x.toUpperCase())}</h1></div></div>
    <p class="sub">${fraseDoResumo(R)}</p>
    <div class="grid g4 numeros mb">${numerosDoResumo(R).map(([v, t]) => `<div class="card"><b>${v}</b><div class="muted">${t}</div></div>`).join('')}</div>
    <div class="card mb ${R.recado ? '' : 'no-print'}"><h3>Recado do síndico</h3>${R.recado ? `<p class="quebra-linhas sem-margem">${esc(R.recado)}</p>` : '<p class="muted sem-margem">Quer dizer alguma coisa ao conselho? Aparece aqui, no começo do resumo.</p>'}<button class="link no-print" data-act="recadoResumo" data-arg="${c.id}|${mes}">${R.recado ? 'Mudar o recado' : 'Escrever um recado'}</button></div>
    ${partesDoResumo(R).map(([t, L, vazio, pe, fixa]) => `<section class="card mb parte"><h3>${t}</h3>${L.length ? L.map(x => `<div class="fileira row"><div><b>${esc(x.t)}</b>${x.d ? `<div class="small muted">${esc(x.d)}</div>` : ''}</div><span class="${x.cor ? 'tag ' + x.cor : 'nq'}">${esc(x.lado)}</span>${fixa ? '' : `<button class="btn icone no-print" data-act="tirarDoResumo" data-arg="${c.id}|${mes}|${esc(x.id)}" aria-label="Tirar do resumo: ${esc(x.t)}" title="Tirar do resumo">${ic('fechar', 16)}</button>`}</div>`).join('') : `<p class="muted sem-margem">${vazio}</p>`}${pe ? `<p class="total">${pe}</p>` : ''}</section>`).join('')}
    <p class="small muted">${esc(rodapeDoResumo(R))}</p>
    ${R.fora.length ? `<button class="link no-print" data-act="voltarAoResumo" data-arg="${c.id}|${mes}">Trazer de volta ${conta(R.fora.length, 'linha que você tirou', 'linhas que você tirou')}</button>` : ''}</article>`;
};
acoes.resumoDe = (_, el) => { location.hash = `#/resumo/${el.value}/${location.hash.split('/')[3] || ''}`; };
acoes.imprimirResumo = () => imprimir();
function mudarResumo(cid, mes, d) { const id = `${cid}_${mes}`, r = db.resumos.find(x => x.id === id); if (r) Object.assign(r, d); else db.resumos.push({ id, condoId: cid, mes, ...d }); salvar(); render(); }
acoes.recadoResumo = arg => { const [cid, mes] = arg.split('|'); formulario({ titulo: 'Recado do síndico', campos: [{ k: 'recado', rotulo: 'O que você quer dizer ao conselho', tipo: 'textarea', dica: 'Ex.: Neste mês priorizamos o vazamento da garagem.' }], valores: resumoDoMes(cid, mes), aoSalvar: d => mudarResumo(cid, mes, d) }); };
acoes.tirarDoResumo = arg => { const [cid, mes, ...id] = arg.split('|'), fora = resumoDoMes(cid, mes).fora; mudarResumo(cid, mes, { fora: [...fora, id.join('|')] }); toast('Tirei do resumo. O registro continua na Sindi.', { desfazer: () => mudarResumo(cid, mes, { fora }) }); };
acoes.voltarAoResumo = arg => mudarResumo(...arg.split('|'), { fora: [] });
acoes.copiarResumo = arg => {
  const R = resumoDoMes(...arg.split('|'));
  copiar([`*${nomeCondo(R.cid)} · ${nomeMes(R.mes)}*`, fraseDoResumo(R), R.recado, ...partesDoResumo(R).filter(p => p[1].length).map(([t, L, , pe]) => `*${t}*\n${L.map(x => `• ${x.t} (${x.lado})`).join('\n')}${pe ? '\n' + pe : ''}`), avisoReservado(R)].filter(Boolean).join('\n\n'), 'Resumo copiado. Agora é só colar.');
};
