// A IA de verdade. Quem fala com ela é a função "sindi-ia" do Supabase (banco/funcoes/sindi-ia), que guarda a chave.
// Ela prepara e a pessoa aprova: nada daqui cadastra, envia ou muda alguma coisa sozinho.
// Só existe no espaço por link. Na demonstração, sem a chave ou quando ela falha, valem as regras do core.js.
let ia = { ligada: false };
const MOTIVOS_IA = {
  limite: 'Já usei a IA bastante hoje. Amanhã ela volta.', credito: 'O crédito da IA acabou. Avisa quem cuida do sistema?', chave: 'A chave da IA não foi aceita. Avisa quem cuida do sistema?',
  grande: 'Ficou muita coisa para eu ler de uma vez.', recusa: 'Essa a IA preferiu não responder.', ocupada: 'A IA está cheia agora.',
};
const motivoIA = e => MOTIVOS_IA[e?.motivo] || 'A IA não respondeu agora.';

async function pedirIA(tarefa, dados) {
  const r = await fetch(`${SUPABASE.url}/functions/v1/sindi-ia`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ chave: ESPACO, tarefa, ...dados }), signal: AbortSignal.timeout(100000) });
  const corpo = await r.json().catch(() => ({}));
  if (r.ok) return corpo;
  if (corpo.motivo === 'desligada') ia.ligada = false;
  throw Object.assign(new Error('ia'), { motivo: corpo.motivo });
}
// pergunta ao servidor se a IA está ligada (no começo e ao abrir as preferências)
async function verIA() {
  if (!ESPACO) return;
  const antes = JSON.stringify(ia);
  ia = await pedirIA('estado').catch(() => ({ ligada: false, semResposta: true }));
  if (JSON.stringify(ia) !== antes && /^#\/(nova|conta)/.test(location.hash)) redesenharQuandoPuder();
}

// ---------- o que ela precisa saber ----------
const hojePorExtenso = () => `${new Date().toLocaleDateString('pt-BR', { weekday: 'long' })}, ${hojeIso()}`;
const listasIA = () => ({
  predios: db.condominios.map(c => ({ id: c.id, nome: c.nome, mais: [nomesTorresDe(c).length && `${c.tipoTorre || 'Torre'}s ${nomesTorresDe(c).join(', ')}`, areasDe(c).join(', ')].filter(Boolean).join('; ') })),
  fornecedores: db.fornecedores.map(f => ({ id: f.id, nome: f.nome, mais: f.servicos || '' })),
  tipos: TIPOS, categorias: cats(), prioridades: PRIOS, repeticoes: RECORR,
});
// relato e fotos viram rascunhos de atividade, no formato do formulário
async function prepararComIA(relato, predio, fotos) {
  const r = await pedirIA('preparar', { texto: relato, predio, hoje: hojePorExtenso(), listas: listasIA(), fotos: fotos.map(f => f.arquivoId) });
  ia.usadas++;
  const L = r.atividades.map(x => ({ ...doRascunho(x), fotos: fotos.filter(f => x.fotos.includes(f.arquivoId)) }));
  // foto que ela não ligou a nenhum problema não se perde: fica na primeira
  if (L.length) L[0].fotos.push(...fotos.filter(f => !L.some(x => x.fotos.includes(f))));
  return { recado: r.recado, rascunhos: L };
}
const doRascunho = x => ({
  condoId: x.predio, tipo: x.tipo, categoria: x.categoria, assunto: x.assunto, descricao: x.descricao, prioridade: x.prioridade, prazo: x.prazo, recorrencia: x.repeticao, fornecedorId: x.fornecedor,
  solicitante: x.pedidoDeMorador ? 'Morador' : 'Equipe', ...(x.pedidoDeMorador && x.moradorUnidade ? { morador: { nome: x.moradorNome || 'Morador', unidade: x.moradorUnidade, contato: '' } } : {}),
  agora: x.agora, faltando: [...(x.predio ? [] : ['Em qual condomínio?']), ...x.perguntas],
});

// Os dados que vão junto com uma pergunta. Telefone, e-mail, CPF, conta de banco e nome de morador ficam aqui.
const LIMITE_CONTEXTO = 60000; // letras: uns 20 mil tokens, poucos centavos de dólar
const semContato = t => t.replace(/\S+@\S+\.\w+/g, '[e-mail]').replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[documento]').replace(/(\+?55\s?)?\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b(?!\/)/g, '[telefone]');
function contextoIA() {
  const corta = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
  const linha = (col, x, ...partes) => `- [${col}/${x.id}] ${partes.filter(Boolean).join(' | ')}`;
  const onde = x => x.condoId ? nomeCondo(x.condoId) : 'todos os prédios', data = s => s ? `${fmt(s)} (${faltam(s)})` : '';
  const desde = n => somaDias(hojeIso(), -n), meus = col => doCondo(db[col]);
  const ativLinha = a => linha('atividades', a, `#${a.num} ${a.assunto}`, onde(a), `${a.tipo}, ${a.categoria}`, a.prioridade, a.status, a.prazo && `prazo ${data(a.prazo)}`, a.fechamento && `concluída em ${fmt(a.fechamento)}`,
    a.responsavel && `com ${nomeUser(a.responsavel)}`, a.fornecedorId && `fornecedor ${nomeForn(a.fornecedorId)}`, ehPedido(a) && `pedido de morador${a.morador?.unidade ? `, unidade ${a.morador.unidade}` : ''}${aberta(a) && !respostaDe(a).em ? ', ainda sem resposta' : ''}`,
    corta(a.descricao, 300), a.solucao && `solução: ${corta(a.solucao, 200)}`, a.acompanhamentos?.length && `último andamento em ${fmt(a.acompanhamentos.at(-1).data)}: ${corta(a.acompanhamentos.at(-1).texto, 200)}`);
  const predio = c => [`- [condominios/${c.id}] ${c.nome}`, ...TOPICOS.filter(s => !['banco', 'contato'].includes(s.k)).flatMap(s => linhasDosCampos(c, s)).filter(l => !l.startsWith('Nome: ')),
    ...['corpo', 'prestadores', 'setores'].flatMap(k => (c[k] || []).filter(x => x.nome).map(x => `${x[LISTAS_FICHA[k].chave]}${k === 'setores' ? ' da administradora' : ''}: ${x.nome}`))].join('; ');
  const partes = [
    ['Prédios', db.condominios.filter(c => !db.ui.condo || c.id === db.ui.condo).map(predio)],
    ['O que a equipe pediu para eu lembrar (vale para as próximas conversas)', db.lembretes.filter(l => !l.condoId || !db.ui.condo || l.condoId === db.ui.condo).map(l => `- ${onde(l)}: ${corta(l.texto, 400)}`)],
    ['Equipe', db.usuarios.filter(u => u.status !== 'Inativo').map(u => `- ${u.nome}, ${u.papel}${u.id === db.ui.userId ? ' (é quem está falando com você)' : ''}`)],
    ['Atividades abertas', meus('atividades').filter(aberta).sort((a, b) => (a.prazo || '9').localeCompare(b.prazo || '9')).map(ativLinha)],
    ['Agenda do síndico, dos últimos 30 dias em diante', meus('eventos').filter(e => e.data >= desde(30)).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)).map(e => `- ${[e.titulo, e.titulo !== e.tipo && e.tipo, onde(e), data(e.data), horarioDe(e), e.local, e.obs && nomeDaObs(e.tipo).toLowerCase() + ': ' + corta(e.obs, 200)].filter(Boolean).join(' | ')}`)],
    ['O que tem data para vencer nos próximos 120 dias, ou já venceu', vencimentos().filter(v => v.falta <= 120).map(v => `- ${v.titulo}${v.detalhe ? ` (${v.detalhe})` : ''} | ${onde(v)} | ${data(v.data)}`)],
    ['Orçamentos', meus('orcamentos').filter(o => o.status !== 'Cancelado').map(o => linha('orcamentos', o, `#${o.num} ${o.titulo}`, onde(o), o.status, o.prazo && `prazo ${data(o.prazo)}`, (o.propostas || []).map(p => `${nomeForn(p.fornecedorId)}: ${p.valor > 0 ? brl(p.valor) : 'sem valor ainda'}`).join(', ')))],
    ['Pagamentos em aberto e dos últimos 60 dias', meus('pagamentos').filter(p => p.status !== 'Pago' || p.vencimento >= desde(60)).map(p => linha('pagamentos', p, p.titulo, onde(p), brl(p.valor), p.status, `vence ${data(p.vencimento)}`))],
    ['Documentos', meus('documentos').map(d => linha('documentos', d, `${d.tipo}: ${d.titulo}`, onde(d), d.vigencia && `vale até ${data(d.vigencia)}`, d.assistente && d.texto && `texto: ${corta(d.texto, 6000)}`))],
    ['O que a equipe já ensinou', db.baseIA.filter(k => !k.condoId || !db.ui.condo || k.condoId === db.ui.condo).map(k => linha('baseIA', k, onde(k), `${k.pergunta}: ${corta(k.resposta, 600)}`))],
    ['Notificações a unidades no último ano', meus('notificacoes').filter(n => n.dataFato >= desde(365)).map(n => linha('notificacoes', n, `unidade ${n.unidade}`, onde(n), n.infracao, n.etapa, n.situacao, n.dataFato && `fato em ${fmt(n.dataFato)}`))],
    ['Visitas dos últimos 90 dias', meus('visitas').filter(v => iso(v.chegouEm) >= desde(90)).map(v => linha('visitas', v, onde(v), fmt(iso(v.chegouEm)), nomeUser(v.autor), v.saiuEm ? '' : 'em andamento'))],
    ['Conversas do WhatsApp', [`- abertas: ${meus('conversas').filter(c => c.status !== 'Encerrada').length}, das quais ${meus('conversas').filter(c => c.status !== 'Encerrada' && c.gravidade === 'Emergência').length} de emergência. O conteúdo fica em Conversas.`]],
    ['Atividades concluídas nos últimos 60 dias', meus('atividades').filter(a => !aberta(a) && a.fechamento >= desde(60)).sort((a, b) => b.fechamento.localeCompare(a.fechamento)).map(ativLinha)],
  ];
  // o que não couber é dito, para ela não responder como se tivesse visto tudo
  let t = `A pessoa está olhando: ${db.ui.condo ? nomeCondo(db.ui.condo) : 'todos os prédios'}.`;
  for (const [titulo, L] of partes) {
    t += `\n\n${titulo}:`;
    let n = 0; while (n < L.length && t.length + L[n].length < LIMITE_CONTEXTO) t += '\n' + L[n++];
    if (!L.length) t += ' nada.'; else if (n < L.length) t += `\n(mais ${L.length - n} que não couberam aqui)`;
  }
  return semContato(t);
}

// ---------- conversa com a Sindi ----------
// contato, conta de banco e ata têm resposta exata nas fichas: saem daqui mesmo, sem passar pela IA
function respostaReservada(q) {
  if (q.split(/\s+/).length > 10 || !/\bbanc|\bpix\b|agencia|\bcnpj\b|telefone|contato|whats|\bata\b/.test(semAcento(q))) return null;
  const r = responderSindi(q); return ['Ficha do condomínio', 'Fornecedores', 'Documentos'].includes(r.fonte) ? r : null;
}
const soTexto = html => new DOMParser().parseFromString(html.replace(/<(br|li|p)\b/g, '\n<$1'), 'text/html').body.textContent.trim();
async function responder(q, conversa, porVoz) {
  if (!ia.ligada) return responderSindi(q);
  const pronta = respostaReservada(q); if (pronta) return pronta;
  const lembrar = pedidoDeLembrar(q); if (lembrar) return lembrar;
  const dia = !/pauta/.test(semAcento(q)) && q.split(/\s+/).length <= 14 && agendaNaConversa(semAcento(q)); if (dia) return dia;
  try {
    const falas = conversa.slice(-12).map(m => ({ de: m.de, texto: (m.texto ?? soTexto(m.html || '')).slice(0, 4000) }));
    const r = await pedirIA('conversar', { falas, voz: !!porVoz, predio: db.ui.condo, hoje: hojePorExtenso(), listas: listasIA(), contexto: contextoIA() });
    ia.usadas++;
    return { texto: r.resposta, citados: r.citados, rascunhos: r.atividades, lembrar: (r.lembrar || []).filter(t => !db.lembretes.some(l => semAcento(l.texto) === semAcento(t))).map(texto => ({ texto })) };
  } catch (e) { return { ...responderSindi(q), nota: motivoIA(e) + ' Respondi do jeito simples.' }; }
}
let sindiPensando = false;
// manda a pergunta e devolve a resposta, que também vai para a conversa (a voz, em voz.js, lê essa resposta)
async function enviarSindi(q, porVoz) {
  if (!q || sindiPensando) return null;
  const conversa = db.conversaSindi; // se a pessoa começar outra conversa enquanto espera, a resposta fica nesta
  conversa.push({ de: 'eu', texto: q, em: new Date().toISOString() }); salvar();
  if (document.body.dataset.rota === 'home' && !$('#painelMsgs')) render(); // no Painel, a primeira pergunta abre a conversa em tela cheia
  sindiPensando = true; desenharSindi(); sindiHumor(sindiSente(q) === 'tristinha' ? 'tristinha' : 'pensando');
  const [r] = await Promise.all([responder(q, conversa, porVoz), new Promise(ok => setTimeout(ok, 650))]);
  const m = { de: 'ia', ...r, em: new Date().toISOString() }; sindiPensando = false; conversa.push(m); salvar(); desenharSindi(); if (!voz.ativa) sindiReage(q, m);
  return m;
}
acoes.sindiEnviar = () => { const q = $('#sindiTexto').value.trim(); if (!q || sindiPensando) return; $('#sindiTexto').value = ''; return enviarSindi(q); };
const falaPensando = '<div class="fala"><img class="av" src="img/sindi-icone.png" alt=""><div class="msg ia pensando" aria-label="A Sindi está procurando"><span></span><span></span><span></span></div></div>';

// de onde saiu a resposta: cada registro citado vira um link, e o fornecedor traz o contato junto
const CITADOS = {
  atividades: x => [`#/atividade/${x.id}`, `#${x.num} ${x.assunto}`], orcamentos: x => [`#/orcamento/${x.id}`, `Orçamento #${x.num}`], condominios: x => [`#/condominio/${x.id}`, `Ficha do ${x.nome}`],
  notificacoes: x => [`#/notificacao/${x.id}`, `Notificação #${x.num}`], visitas: x => [`#/visita/${x.id}`, `Visita de ${fmt(iso(x.chegouEm))}`], pagamentos: x => ['#/pagamentos', x.titulo], documentos: x => ['#/documentos', x.titulo], baseIA: x => ['#/ia', x.pergunta], fornecedores: x => ['#/fornecedores', x.nome],
};
// o texto da IA entra sempre como texto: nada que ela escreva vira código na tela
function textoFormatado(t) {
  const blocos = []; let lista = null;
  for (const l of t.split('\n')) {
    const item = l.match(/^\s*[-•]\s+(.*)/);
    if (item) { if (!lista) blocos.push(lista = []); lista.push(`<li>${esc(item[1])}</li>`); } else { lista = null; if (l.trim()) blocos.push(`<p>${esc(l)}</p>`); }
  }
  return blocos.map(b => Array.isArray(b) ? `<ul>${b.join('')}</ul>` : b).join('');
}
function falaSindi(m, i) {
  const nota = m.nota ? `<div class="q">${esc(m.nota)}</div>` : '';
  if (m.texto === undefined) return `${m.html}${lembretesDaFala(m, i)}${m.fonte ? `<div class="q">Fonte: ${esc(m.fonte)}</div>` : ''}${nota}`;
  const achados = (m.citados || []).map(c => { const cod = c.replace(/[[\]]/g, ''), [col, id] = cod.includes('/') ? cod.split('/') : [forn(cod) ? 'fornecedores' : 'condominios', cod], x = CITADOS[col] && db[col]?.find?.(y => y.id === id); return x && { col, x, link: CITADOS[col](x) }; }).filter(Boolean);
  const contatos = achados.filter(a => a.col === 'fornecedores').map(({ x }) => `<div class="contato-sindi"><b>${esc(x.nome)}</b><br>${[x.contato, x.celular, x.email].filter(Boolean).map(esc).join(' · ') || 'Ainda sem contato.'}</div>`).join('');
  const prontas = (m.rascunhos || []).map((r, j) => `<div class="rascunho-sindi"><b>${esc(r.assunto)}</b><div class="small">${[r.predio && nomeCondo(r.predio), r.prioridade, r.prazo && `prazo ${fmt(r.prazo)}`].filter(Boolean).map(esc).join(' · ')}</div>${r.agora ? `<p class="small">${esc(r.agora)}</p>` : ''}
    ${r.ativ ? (ativ(r.ativ) ? `<a href="#/atividade/${r.ativ}">Cadastrada: #${ativ(r.ativ).num}</a>` : '<span class="small">Já foi cadastrada.</span>') : `<button class="btn sm" data-act="conferirRascunho" data-arg="${i}|${j}">Conferir e cadastrar</button>`}</div>`).join('');
  const links = achados.filter(a => a.col !== 'fornecedores').map(a => `<a href="${esc(a.link[0])}">${esc(a.link[1])}</a>`).join(' · ');
  return `${textoFormatado(m.texto)}${contatos}${prontas}${lembretesDaFala(m, i)}${links ? `<div class="q">Fonte: ${links}</div>` : ''}${nota}`;
}
acoes.conferirRascunho = arg => {
  const [i, j] = arg.split('|').map(Number), r = db.conversaSindi[i]?.rascunhos?.[j]; if (!r) return;
  conferirNova([{ ...doRascunho(r), aoCadastrar: a => { r.ativ = a.id; } }]);
  if (innerWidth < 1100) acoes.sindiFechar();
};

// ---------- o que a equipe pede para eu lembrar ----------
// db.lembretes: { id, texto, condoId, autor, em }. É só da equipe: entra na conversa com a IA, nunca nas respostas aos moradores.
// Eu proponho (a IA, ou a pessoa pedindo "lembra que...") e a pessoa guarda com um toque. Dá para mexer em O que a Sindi sabe.
const lembrete = id => db.lembretes.find(l => l.id === id);
function pedidoDeLembrar(q) {
  const m = q.trim().match(/^(?:sindi,?\s*)?(?:(?:lembr[ae]|lembre-se|guard[ae]|grav[ae]|aprend[ae])\s+(?:que|isso|isto)|(?:pra|para) (?:voc[eê] )?lembrar)\s*[:,-]?\s*(.{6,})$/i);
  if (!m) return null;
  const texto = m[1].trim().replace(/^./, c => c.toUpperCase()).replace(/([^.!?])$/, '$1.');
  return { html: 'Quer que eu guarde isso para as próximas conversas?', lembrar: [{ texto }] };
}
const lembretesDaFala = (m, i) => (m.lembrar || []).map((l, j) => `<div class="lembrar-sindi"><div class="small">Para eu lembrar nas próximas conversas</div><b>${esc(l.texto)}</b><div class="row">${
  l.id ? (lembrete(l.id) ? `<span class="small">Guardado.</span> <button class="link" data-act="verLembretes">Ver os lembretes</button>` : '<span class="small">Esse já foi tirado.</span>')
  : l.nao ? '<span class="small">Não guardei.</span>' : `<button class="btn sm" data-act="lembrarGuardar" data-arg="${i}|${j}">Guardar</button><button class="btn sm" data-act="lembrarNao" data-arg="${i}|${j}">Agora não</button>`}</div></div>`).join('');
const lembrarDaFala = arg => { const [i, j] = arg.split('|').map(Number); return db.conversaSindi[i]?.lembrar?.[j]; };
acoes.lembrarGuardar = arg => { const l = lembrarDaFala(arg); if (!l || l.id) return;
  const n = { id: uid('l'), texto: l.texto, condoId: db.ui.condo || '', autor: db.ui.userId, em: new Date().toISOString() };
  db.lembretes.unshift(n); l.id = n.id; salvar(); desenharSindi(); render(); toast('Pode deixar. Vou lembrar disso.'); };
acoes.lembrarNao = arg => { const l = lembrarDaFala(arg); if (!l) return; l.nao = true; salvar(); desenharSindi(); };
acoes.verLembretes = () => { abaIA = 'lembretes'; location.hash = '#/ia'; render(); if (innerWidth < 1100) acoes.sindiFechar(); };
const CAMPOS_LEMBRETE = [{ k: 'texto', rotulo: 'O que eu devo lembrar', tipo: 'textarea', obrig: true, dica: 'Ex.: O síndico prefere três orçamentos antes de aprovar.' }, { k: 'condoId', rotulo: 'Vale para', tipo: 'select', opcoes: () => [{ v: '', t: 'Todos os prédios' }, ...optCondos()], semVazio: true }];
acoes.novoLembrete = () => formulario({ titulo: 'Novo lembrete', campos: CAMPOS_LEMBRETE, valores: { condoId: db.ui.condo }, textoSalvar: 'Guardar', aoSalvar: d => { db.lembretes.unshift({ id: uid('l'), ...d, texto: limpa(d.texto), autor: db.ui.userId, em: new Date().toISOString() }); } });
acoes.editarLembrete = id => { const l = lembrete(id); formulario({ titulo: 'Lembrete', campos: CAMPOS_LEMBRETE, valores: l, aoSalvar: d => Object.assign(l, d, { texto: limpa(d.texto) }) }); };
acoes.tirarLembrete = id => { const l = lembrete(id); db.lembretes = db.lembretes.filter(x => x !== l); salvar(); render(); toast('Tirei o lembrete.', { desfazer: () => { db.lembretes.unshift(l); } }); };
function lembretesHtml() {
  return `<div class="row mb"><p class="muted" style="flex:1;margin:0">O que a equipe me pediu para lembrar. Uso só na conversa com a equipe; nada daqui vai para os moradores. Para incluir, diga na conversa “lembra que…”.</p><button class="btn" data-act="novoLembrete">+ Lembrete</button></div>`
    + tabela([{ t: 'Lembrete', f: l => esc(l.texto) }, { t: 'Vale para', f: l => esc(l.condoId ? nomeCondo(l.condoId) : 'Todos os prédios') }, { t: 'Guardado', f: l => `<span class="small">${fmt(iso(l.em))} · ${esc(nomeUser(l.autor))}</span>` }, { t: '', f: l => `<button class="btn sm" data-act="tirarLembrete" data-arg="${l.id}">Tirar</button>` }],
      db.lembretes, { attrs: l => `data-act="editarLembrete" data-arg="${l.id}"`, vazio: 'Nenhum lembrete ainda. Na conversa, diga “lembra que…” e eu guardo.' });
}

// ---------- preferências ----------
const PRIVACIDADE_IA = 'Com a IA ligada, o que você escreve, as fotos e os dados dos prédios passam pela Anthropic, a empresa da IA. Isso inclui nomes da ficha, como os do conselho, e números de unidade. Telefone, e-mail, CPF e conta de banco das fichas não vão.';
function cartaoIA() {
  return `<div class="card mt"><b>IA da Sindi</b><p class="small muted">${!ESPACO ? 'Na demonstração eu trabalho por regras. A IA funciona no espaço da equipe.'
    : ia.ligada ? `Ligada. Hoje já usei ${ia.usadas} de ${ia.limite} pedidos. ${PRIVACIDADE_IA}` : ia.semResposta ? 'Não consegui falar com a IA agora. Enquanto isso, eu trabalho por regras.' : 'Ainda desligada: falta a chave no servidor. Enquanto isso, eu trabalho por regras.'}</p></div>`;
}
