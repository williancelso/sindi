// WhatsApp: conversas, o que a Sindi sabe, mensagens automáticas, configurações. E a Sindi, a assistente.
const FILAS = [['Minhas', 'Minhas conversas'], ['Aguardando resposta', 'Esperando a equipe'], ['Não atribuídas', 'Sem responsável'], ['Aprovar cadastro', 'Aprovar cadastro'], ['Não identificados', 'Sem unidade'], ['Pendentes', 'Pendentes'], ['Em andamento', 'Em andamento'], ['IA', 'Com a Sindi'], ['Encerradas', 'Encerradas'], ['IAEnc', 'Encerradas pela Sindi'], ['Inatividade', 'Encerradas por inatividade'], ['Prestes', 'Prestes a encerrar'],
  ['sep', 'Por tipo'], ['Fornecedores', 'Fornecedores'], ['Vistoria', 'Vistoria'], ['Grupos', 'Grupos WhatsApp'], ['Todas', 'Todas']];
// o fuso guardado é o nome técnico; a tela mostra a cidade
const FUSOS = { 'America/Sao_Paulo': 'Brasília', 'America/Belem': 'Belém (como Brasília)', 'America/Fortaleza': 'Fortaleza (como Brasília)', 'America/Recife': 'Recife (como Brasília)', 'America/Manaus': 'Manaus (1 hora a menos)', 'America/Cuiaba': 'Cuiabá (1 hora a menos)', 'America/Rio_Branco': 'Rio Branco (2 horas a menos)', 'America/Noronha': 'Fernando de Noronha (1 hora a mais)' };
const corGrav = g => ({ Emergência: 'vermelho', Demanda: 'laranja', Dúvida: 'azul' }[g] || '');
const wa = { fila: 'Pendentes', conv: '', unidade: '', grav: '', naoLidas: false, semResposta: false };
const horaAgora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const horasParada = c => (Date.now() - new Date(c.ultimaEm || Date.now())) / 3600000;
const esperandoEquipe = c => c.msgs.at(-1)?.de === 'morador';
const aberta_ = c => c.status !== 'Encerrada';
function naFila(c, f) {
  if (f === 'Todas') return true;
  if (f === 'Não atribuídas') return aberta_(c) && !c.responsavel;
  if (f === 'Não identificados') return c.tipo === 'Morador' && !c.unidade && aberta_(c);
  if (f === 'Aguardando resposta') return aberta_(c) && esperandoEquipe(c);
  if (f === 'Aprovar cadastro') return !!c.cadastroPendente;
  if (f === 'Minhas') return c.responsavel === db.ui.userId && aberta_(c);
  if (f === 'Encerradas') return !aberta_(c);
  if (f === 'IAEnc') return !aberta_(c) && c.encerradaPor === 'IA';
  if (f === 'Inatividade') return !aberta_(c) && c.encerradaPor === 'Inatividade';
  if (f === 'Prestes') return aberta_(c) && !esperandoEquipe(c) && horasParada(c) >= Math.max(1, db.config.arquivarDias - 1) * 24;
  if (f === 'Vistoria') return c.tipo === 'Vistoria' && aberta_(c);
  return c.fila === f && aberta_(c);
}
function novaMsg(c, m) { c.msgs.push(m); c.ultimaEm = new Date().toISOString(); }
// conversas paradas há mais de N dias, sem nada pendente para a equipe, são arquivadas
function arquivarParadas() {
  db.conversas.filter(c => aberta_(c) && !esperandoEquipe(c) && horasParada(c) >= db.config.arquivarDias * 24).forEach(c => { c.status = 'Encerrada'; c.encerradaPor = 'Inatividade'; });
  // sem resposta por mais de N minutos: volta para Pendentes, marcada como travada
  db.conversas.filter(c => aberta_(c) && esperandoEquipe(c) && c.fila === 'Em andamento' && horasParada(c) * 60 >= db.config.travadaMin).forEach(c => { c.fila = 'Pendentes'; c.travada = true; });
}
function foraDoHorario() {
  if (!db.config.horarioAtivo) return false;
  // a hora do fuso escolhido em Preferências, não a do aparelho de quem abre
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: db.config.fuso || 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  const dia = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), [ini, fim] = db.config.agenda[dia] || ['', '']; if (!ini) return true;
  const hm = `${p.hour}:${p.minute}`; return hm < ini || hm >= fim;
}
const grupoBloqueado = c => c.tipo === 'Grupo' && !c.classificacao;

// atendimento automático de uma mensagem nova de morador
// condomínio em que o morador entra direto: o cadastro é aceito sem esperar a equipe
function aceitarSozinho(c) {
  if (!c.cadastroPendente || condo(c.condoId)?.fluxoMorador !== 'Automático') return;
  c.unidade = c.cadastroPendente; delete c.cadastroPendente; c.contato = c.contato.replace(/ \(.*\)$/, '') + ` (${c.unidade})`;
  novaMsg(c, { de: 'ia', texto: `Pronto, seu cadastro na unidade ${c.unidade} está feito.`, hora: horaAgora() });
}
function atender(c, texto) {
  const tri = triar(texto);
  c.gravidade = tri.nivel; c.lida = false;
  const iaOn = db.config.iaLigada && db.config.iaPorCondo[c.condoId] !== false && (!db.config.iaSoCadastrados || c.unidade);
  const ia = t => novaMsg(c, { de: 'ia', texto: t, hora: horaAgora() });
  if (tri.nivel === 'Emergência') {
    if (db.config.avisoEmergencia) db.envios.unshift({ id: uid('m'), quando: new Date().toISOString(), gatilho: 'Aviso de emergência', para: 'Grupo da empresa: ' + db.empresa.grupoWhats, texto: `Emergência · ${nomeCondo(c.condoId)} · ${c.contato}: ${texto}`, condoId: c.condoId });
    ia('Entendi, é uma emergência. Já avisei a equipe agora e alguém vai falar com você em instantes. Se houver risco a pessoas, ligue 193.');
    c.fila = 'Pendentes'; toast('Pode deixar. Já avisei a equipe no grupo da empresa.');
    return;
  }
  if (!iaOn) { if (foraDoHorario()) ia(db.config.foraHorario); c.fila = c.fila === 'Grupos' || c.fila === 'Fornecedores' ? c.fila : 'Pendentes'; return; }
  if (c.msgs.filter(m => m.de !== 'morador').length === 0 && db.config.boasVindas) ia(saudacao());
  const r = fichaParaMorador(texto, c.condoId) || buscarBase(texto, c.condoId, true);
  if (r) { ia(r.resposta); c.fila = 'IA'; c.fonte = r.fonte; }
  else {
    db.paraRevisar.unshift({ id: uid('r'), pergunta: texto, condoId: c.condoId, quando: hojeIso() });
    ia(foraDoHorario() ? db.config.foraHorario : 'Vou passar sua mensagem para a equipe, que responde em breve.');
    c.fila = 'Pendentes';
  }
}

rotas.whatsapp = () => {
  arquivarParadas();
  const L = doCondo(db.conversas).filter(c => (!wa.unidade || semAcento(c.unidade || '').includes(semAcento(wa.unidade))) && (!wa.grav || c.gravidade === wa.grav) && (!wa.naoLidas || !c.lida) && (!wa.semResposta || !c.msgs.some(m => m.de !== 'morador')));
  const lista = L.filter(c => naFila(c, wa.fila)).sort((a, b) => (b.gravidade === 'Emergência') - (a.gravidade === 'Emergência') || String(b.ultimaEm).localeCompare(String(a.ultimaEm)));
  const usados = [wa.unidade, wa.grav, wa.naoLidas, wa.semResposta].filter(Boolean).length;
  const c = db.conversas.find(x => x.id === wa.conv);
  if (c && !c.lida) { c.lida = true; salvar(); }
  depois(() => { const m = $('.wa .msgs'); if (m) m.scrollTop = m.scrollHeight; });
  return `<div class="row mb"><h1 class="sem-margem">Conversas</h1>${tag(db.config.iaLigada ? 'Sindi atendendo' : 'Sindi pausada', db.config.iaLigada ? 'roxo' : '')}
    ${tag('Demonstração: nada sai de verdade')}<span class="spacer"></span>
    <button class="btn pri" data-act="novaConversa" title="Iniciar uma conversa">+ Conversa</button>${menuMais([`<button data-act="simular">Simular mensagem de morador</button>`, `<button data-act="waStats">Estatísticas</button>`])}</div>
  <div class="card mb row small filtros ${wa.mais ? 'aberto' : ''}" style="padding:10px 14px"><button class="btn sm abre-filtros so-celular ${wa.mais ? 'on' : ''}" data-act="waMais" aria-expanded="${!!wa.mais}">Filtros${usados ? ` <b>${usados}</b>` : ''}</button>
    <input class="extra-cel" placeholder="Unidade" aria-label="Filtrar por unidade" value="${esc(wa.unidade)}" data-chg="waFiltro" data-arg="unidade" style="width:120px">
    <select class="extra-cel largura-auto" data-chg="waFiltro" data-arg="grav" aria-label="Gravidade"><option value="">Qualquer gravidade</option>${['Emergência', 'Demanda', 'Dúvida'].map(g => `<option ${g === wa.grav ? 'selected' : ''}>${g}</option>`).join('')}</select>
    <label class="chk extra-cel"><input type="checkbox" data-chg="waFiltro" data-arg="naoLidas" ${wa.naoLidas ? 'checked' : ''}> Só não lidas</label><label class="chk extra-cel"><input type="checkbox" data-chg="waFiltro" data-arg="semResposta" ${wa.semResposta ? 'checked' : ''}> Só sem resposta</label></div>
  <div class="wa ${c ? 'com-conversa' : ''}">
    <div class="filas">${FILAS.map(([k, t]) => { if (k === 'sep') return `<div class="small muted" style="padding:10px 10px 4px;text-transform:uppercase;letter-spacing:1px">${t}</div>`; const F = L.filter(x => naFila(x, k)), n = F.length, nl = F.filter(x => !x.lida).length; return `<button class="${k === wa.fila ? 'on' : ''}" data-act="waFila" data-arg="${k}"><span>${t}</span><span>${nl ? tag(nl, 'vermelho') : `<span class="small muted">${n}</span>`}</span></button>`; }).join('')}</div>
    <div class="lista">${lista.map(x => `<div class="conv ${x.id === wa.conv ? 'on' : ''}" data-act="waAbrir" data-arg="${x.id}">
        <div class="row"><b class="cresce">${esc(x.contato)}</b>${!x.lida ? '<span style="width:8px;height:8px;border-radius:50%;background:var(--salvia)"></span>' : ''}</div>
        <div class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.msgs.at(-1)?.texto || '')}</div>
        <div class="row small mt" style="margin-top:4px">${tag(x.gravidade, corGrav(x.gravidade))}${x.cadastroPendente ? tag('Aprovar cadastro', 'laranja') : ''}${x.travada ? tag('Parada, esperando você', 'laranja') : ''}${grupoBloqueado(x) ? tag('Grupo sem classificação') : ''}<span class="muted">${esc(nomeCondo(x.condoId))}</span></div></div>`).join('') || '<div class="empty">Nenhuma conversa nesta fila.</div>'}</div>
    <div class="chat">${c ? `
      <div class="row chat-topo"><button class="btn icone so-celular" data-act="waVoltar" aria-label="Voltar para as conversas" title="Voltar">←</button><div style="flex:1 1 200px;min-width:0"><b>${esc(c.contato)}</b><div class="small muted">${esc(nomeCondo(c.condoId))}${c.unidade ? ' · unidade ' + esc(c.unidade) : ''} · ${c.responsavel ? 'com ' + esc(nomeUser(c.responsavel)) : 'sem responsável'}</div></div>
        ${tag(c.gravidade, corGrav(c.gravidade))}${c.cadastroPendente ? `<button class="btn sm ok" data-act="aprovarCadastro" data-arg="${c.id}">Aprovar cadastro (unidade ${esc(c.cadastroPendente)})</button><button class="btn sm" data-act="recusarCadastro" data-arg="${c.id}">Recusar</button>` : ''}
        ${c.atividadeId ? `<button class="btn sm" data-go="#/atividade/${c.atividadeId}">Ver atividade</button>` : `<button class="btn sm" data-act="waAtividade" data-arg="${c.id}">Gerar atividade</button>`}
        ${c.status !== 'Encerrada' ? `<button class="btn sm" data-act="waAssumir" data-arg="${c.id}">Assumir</button><button class="btn sm" data-act="waEncerrar" data-arg="${c.id}">Encerrar</button>` : `<button class="btn sm" data-act="waReabrir" data-arg="${c.id}">Reabrir</button>`}</div>
      <div class="msgs">${c.msgs.map(m => `<div class="msg ${m.de === 'equipe' ? 'eu' : m.de === 'ia' ? 'ia' : ''}">${m.de === 'ia' ? '<div class="small" style="font-weight:800">Sindi</div>' : m.de === 'equipe' ? `<div class="small muted">${esc(nomeUser(m.autor || db.ui.userId))}</div>` : ''}${esc(m.texto)}<div class="q">${esc(m.hora)}</div></div>`).join('')}
        ${c.fonte ? `<p class="small muted" style="text-align:right">Fonte da Sindi: ${esc(c.fonte)}</p>` : ''}</div>
      ${grupoBloqueado(c) ? `<div class="comp" style="justify-content:center"><span class="small">Este grupo ainda não foi classificado. As conversas dele ficam bloqueadas até lá.</span><button class="btn sm pri" data-act="irGrupos">Classificar agora</button></div>` : `<div class="comp"><input id="waTexto" placeholder="Responder como equipe…" aria-label="Resposta"><button class="btn pri" data-act="waEnviar" data-arg="${c.id}">Enviar</button>
        <button class="btn" data-act="waMorador" data-arg="${c.id}" title="Simular a próxima mensagem do morador">${ic('desfazer', 16)} Morador responde</button></div>`}`
    : `<div class="empty" style="margin:auto"><img src="img/sindi-padrao.png" alt="" style="height:90px"><p>Escolha uma conversa para atender ou acompanhar.</p><button class="btn" data-act="simular">Simular mensagem de morador</button></div>`}</div>
  </div>`;
};
acoes.waFila = f => { wa.fila = f; wa.conv = ''; render(); };
acoes.waMais = () => { wa.mais = !wa.mais; render(); };
acoes.waVoltar = () => { wa.conv = ''; render(); };
acoes.waAbrir = id => { wa.conv = id; render(); };
acoes.waFiltro = (k, el) => { wa[k] = el.type === 'checkbox' ? el.checked : el.value; render(); };
acoes.irGrupos = () => { abaWC = 'grupos'; location.hash = '#/whatsapp-config'; };
acoes.aprovarCadastro = id => { const c = db.conversas.find(x => x.id === id); c.unidade = c.cadastroPendente; c.contato = c.contato.replace(/ \(.*\)$/, '') + ` (${c.unidade})`; delete c.cadastroPendente; novaMsg(c, { de: 'equipe', autor: db.ui.userId, texto: `Pronto, seu cadastro na unidade ${c.unidade} foi aprovado.`, hora: horaAgora() }); salvar(); render(); toast('Cadastro aprovado.'); };
acoes.recusarCadastro = id => { const c = db.conversas.find(x => x.id === id); delete c.cadastroPendente; salvar(); render(); toast('Cadastro recusado. A conversa continua com a equipe.'); };
acoes.novaConversa = () => formulario({ titulo: 'Iniciar conversa', textoSalvar: 'Enviar', campos: [{ k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true, padrao: db.ui.condo }, { k: 'tipo', rotulo: 'Com quem', tipo: 'select', opcoes: ['Morador', 'Fornecedor'], semVazio: true },
  { k: 'contato', rotulo: 'Nome', obrig: true }, { k: 'unidade', rotulo: 'Unidade (morador)' }, { k: 'texto', rotulo: 'Mensagem', tipo: 'textarea', obrig: true }],
  aoSalvar: d => { const c = { id: uid('w'), condoId: d.condoId, contato: d.contato + (d.unidade ? ` (${d.unidade})` : ''), unidade: d.unidade, tipo: d.tipo, fila: d.tipo === 'Fornecedor' ? 'Fornecedores' : 'Em andamento', gravidade: 'Demanda', status: 'Aberta', lida: true, responsavel: db.ui.userId, msgs: [] };
    novaMsg(c, { de: 'equipe', autor: db.ui.userId, texto: assinar(d.texto), hora: horaAgora() }); db.conversas.unshift(c); wa.fila = 'Todas'; wa.conv = c.id; } });
const assinar = t => db.config.assinatura ? `*${nomeUser(db.ui.userId).split(' ')[0]}:* ${t}` : t;
function saudacao() {
  const c = db.config; let t = c.boasVindas;
  if (c.assistDizer && !/assistente/i.test(t)) t += c.assistGenero === 'Masculino' ? ' Sou o assistente virtual do condomínio.' : c.assistGenero === 'Neutro' ? ' Sou a assistência virtual do condomínio.' : ' Sou a assistente virtual do condomínio.';
  if (!c.assistVoce) t = t.replace(/\bvocê\b/gi, 'o(a) senhor(a)');
  return t;
}
acoes.waEnviar = id => { const t = $('#waTexto').value.trim(); if (!t) return; const c = db.conversas.find(x => x.id === id); novaMsg(c, { de: 'equipe', autor: db.ui.userId, texto: assinar(t), hora: horaAgora() }); if (!c.responsavel) c.responsavel = db.ui.userId; c.travada = false; if (c.fila === 'Pendentes' || c.fila === 'IA') c.fila = 'Em andamento'; salvar(); render(); };
document.addEventListener('keydown', e => { if (e.target.id === 'waTexto' && e.key === 'Enter') { const b = $('[data-act="waEnviar"]'); b && b.click(); } if (e.target.id === 'sindiTexto' && e.key === 'Enter') acoes.sindiEnviar(); });
acoes.waAssumir = id => { const c = db.conversas.find(x => x.id === id); c.responsavel = db.ui.userId; c.fila = c.fila === 'Fornecedores' || c.fila === 'Grupos' ? c.fila : 'Em andamento'; salvar(); render(); toast('Conversa assumida'); };
acoes.waEncerrar = id => { const c = db.conversas.find(x => x.id === id); c.status = 'Encerrada'; c.encerradaPor = c.fila === 'IA' && !c.responsavel ? 'IA' : 'Equipe'; salvar(); wa.conv = ''; render(); toast('Conversa encerrada'); };
acoes.waReabrir = id => { const c = db.conversas.find(x => x.id === id); c.status = 'Aberta'; c.encerradaPor = ''; c.ultimaEm = new Date().toISOString(); c.fila = c.tipo === 'Fornecedor' ? 'Fornecedores' : c.tipo === 'Grupo' ? 'Grupos' : c.tipo === 'Vistoria' ? 'Vistoria' : 'Em andamento'; salvar(); render(); };
acoes.waAtividade = id => { const c = db.conversas.find(x => x.id === id); comecarNova({ texto: c.msgs.filter(m => m.de === 'morador').map(m => m.texto).join(' '), condoId: c.condoId, origem: 'WhatsApp', conversaId: c.id }); abrirNova(); };
acoes.waMorador = id => {
  abrirModal({ titulo: 'Simular resposta do morador', corpo: `<textarea id="simTexto" aria-label="Mensagem do morador" placeholder="O que o morador escreve agora?"></textarea>`, rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnSim">Enviar como morador</button>`,
    aoAbrir: () => { $('#btnSim').onclick = () => { const t = $('#simTexto').value.trim(); if (!t) return; const c = db.conversas.find(x => x.id === id); novaMsg(c, { de: 'morador', texto: t, hora: horaAgora() }); if (c.status === 'Encerrada') { c.status = 'Aberta'; c.encerradaPor = ''; } if (!c.responsavel) atender(c, t); else c.lida = false; salvar(); fecharModal(); render(); }; } });
};
acoes.simular = () => formulario({ titulo: 'Simular mensagem de morador', textoSalvar: 'Enviar', campos: [
  { k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true, padrao: db.ui.condo },
  { k: 'contato', rotulo: 'Nome do contato', obrig: true, dica: 'Ex.: Marta' }, { k: 'unidade', rotulo: 'Unidade (vazio = contato não cadastrado)', dica: 'Ex.: 101' },
  { k: 'texto', rotulo: 'Mensagem', tipo: 'textarea', obrig: true, dica: 'Ex.: Qual o horário da piscina? / Tem um vazamento no meu teto!' }],
  aoSalvar: d => {
    const c = { id: uid('w'), condoId: d.condoId, contato: d.contato + (d.unidade ? ` (${d.unidade})` : ''), unidade: d.unidade, tipo: 'Morador', ultimaEm: new Date().toISOString(), fila: 'Pendentes', gravidade: 'Dúvida', status: 'Aberta', lida: false, msgs: [{ de: 'morador', texto: d.texto, hora: horaAgora() }] };
    const m = !d.unidade && d.texto.match(/(?:moro|unidade|apto|apartamento)\s*(?:no|na|n[ºo°])?\s*([A-Z]?-?\d{2,4})/i); if (m) c.cadastroPendente = m[1];
    db.conversas.unshift(c); atender(c, d.texto); aceitarSozinho(c); wa.fila = 'Todas'; wa.conv = c.id;
  } });
acoes.waStats = () => {
  const L = doCondo(db.conversas);
  const ia = L.filter(c => c.fila === 'IA' || c.encerradaPor === 'IA').length;
  const n = (v, t) => `<div class="card"><b style="font-size:22px">${v}</b><div class="small muted">${t}</div></div>`;
  abrirModal({ titulo: 'Estatísticas de atendimento', largo: true, corpo: `<div class="grid g4">${n(L.length, 'Total de conversas')}${n(ia + ` (${L.length ? Math.round(ia / L.length * 100) : 0}%)`, 'Resolvidas pela IA')}${n(L.length - ia, 'Com a equipe')}${n(L.filter(c => c.atividadeId).length, 'Geraram atividades')}
    ${n((L.reduce((s, c) => s + c.msgs.length, 0) / (L.length || 1)).toFixed(1), 'Mensagens por conversa')}${n(L.filter(c => c.gravidade === 'Emergência').length, 'Emergências')}${n(L.filter(c => !aberta_(c)).length, 'Encerradas')}${n(db.paraRevisar.length, 'Perguntas sem resposta')}</div>
    <h3 class="mt">Grupos</h3><div class="grid g4">${n(L.filter(c => c.tipo === 'Grupo').length, 'Grupos')}${n(L.filter(c => c.tipo === 'Grupo' && c.classificacao === 'Vistoria' || c.tipo === 'Vistoria').length, 'Grupos e conversas de vistoria')}${n(L.filter(c => c.tipo === 'Grupo').reduce((s, c) => s + c.msgs.length, 0), 'Mensagens nos grupos')}${n(L.filter(c => c.tipo === 'Grupo' && c.atividadeId).length, 'Grupos com atividades')}</div>
    <div class="grid g3 mt"><div class="card"><h3>Por condomínio</h3>${barras(contar(L, c => nomeCondo(c.condoId)))}</div><div class="card"><h3>Por gravidade</h3>${barras(contar(L, c => c.gravidade))}</div><div class="card"><h3>Por tipo</h3>${barras(contar(L, c => c.tipo === 'Grupo' ? 'Grupo · ' + (c.classificacao || 'sem classificação') : c.tipo))}</div></div>` });
};

// ================= CONHECIMENTO DA IA =================
let abaIA = 'sabe';
rotas.ia = () => {
  const antigos = db.baseIA.filter(k => diasAte(k.atualizado) < -180);
  let corpo = '';
  if (abaIA === 'sabe') corpo = tabela([{ t: 'Assunto', f: k => `<b>${esc(k.pergunta)}</b>` }, { t: 'Vale para', f: k => k.condoId ? esc(nomeCondo(k.condoId)) : 'Todos os prédios' }, { t: 'Resposta', f: k => esc(k.resposta) }, { t: 'Atualizado', f: k => `<span class="${diasAte(k.atualizado) < -180 ? 'tag laranja' : ''}">${fmt(k.atualizado)}</span>` }],
    db.baseIA, { attrs: k => `data-act="editarBase" data-arg="${k.id}"` });
  if (abaIA === 'ensinar') corpo = ensinoWizard();
  if (abaIA === 'saude') corpo = saudeBase();
  if (abaIA === 'docs') corpo = `<p class="muted">Documentos que a Sindi pode usar e enviar quando o morador pede. Para liberar, marque "Usar com a Sindi" em <a href="#/documentos">Documentos</a>.</p>` +
    tabela([{ t: 'Documento', f: d => esc(d.titulo) }, { t: 'Condomínio', f: d => esc(nomeCondo(d.condoId)) }, { t: 'Texto para a Sindi', f: d => d.texto ? tag('Sim', 'verde') : tag('Só o arquivo') }], db.documentos.filter(d => d.assistente));
  if (abaIA === 'revisar') corpo = db.paraRevisar.length ? db.paraRevisar.map(r => `<div class="card mb row"><div class="cresce"><b>“${esc(r.pergunta)}”</b><div class="small muted">${esc(nomeCondo(r.condoId))} · ${fmt(r.quando)}</div></div><button class="btn ia sm" data-act="responderRevisao" data-arg="${r.id}">Ensinar a resposta</button><button class="btn sm" data-act="descartarRevisao" data-arg="${r.id}">Descartar</button></div>`).join('') : '<div class="card empty">Nada para revisar. Quando a IA não souber responder, a pergunta aparece aqui.</div>';
  if (abaIA === 'lembretes') corpo = lembretesHtml();
  if (abaIA === 'testar') corpo = `<div class="card" style="max-width:720px"><h3>Perguntar à Sindi</h3><div class="row"><input id="testeIA" aria-label="Pergunta de teste" placeholder="Ex.: Quero reclamar de barulho"><button class="btn ia" data-act="testarIA">Perguntar</button></div><div id="respIA" class="mt"></div></div>`;
  return `<h1>O que a Sindi sabe</h1><p class="sub">Tudo o que ela usa para responder os moradores pelo WhatsApp.</p>
  <div class="grid g3 mb"><div class="card"><b style="font-size:22px">${db.baseIA.length}</b><div class="muted">itens em uso</div></div><div class="card"><b style="font-size:22px">${antigos.length}</b><div class="muted">sem revisão há mais de 6 meses</div></div><div class="card"><b style="font-size:22px">${db.paraRevisar.length}</b><div class="muted">para revisar</div></div></div>
  ${abas([['sabe', 'O que ela sabe'], ['saude', 'Saúde da base'], ['ensinar', 'Ensinar a Sindi'], ['docs', 'Documentos'], ['revisar', `Para revisar (${db.paraRevisar.length})`], ['lembretes', `Lembretes da equipe (${db.lembretes.length})`], ['testar', 'Perguntar à Sindi']], abaIA, 'abaIA')}${corpo}`;
};
acoes.abaIA = a => { abaIA = a; if (a === 'ensinar') ens.passo = 1; render(); };
// saúde da base: o que está velho, repetido, curto demais ou sem palavras para ser encontrado
function saudeBase() {
  const B = db.baseIA; const n = B.length || 1;
  const velhos = B.filter(k => diasAte(k.atualizado) < -180), semPal = B.filter(k => !(k.palavras || '').trim()), curtos = B.filter(k => k.resposta.length < 40);
  const dup = B.filter((k, i) => B.some((o, j) => j !== i && semAcento(o.pergunta) === semAcento(k.pergunta)));
  const nota = Math.max(0, Math.round(100 - (velhos.length + semPal.length + curtos.length + dup.length) / n * 50 - db.paraRevisar.length * 3));
  const item = (t, L, dica) => `<div class="card mb"><div class="row"><b class="cresce">${t}</b>${L.length ? tag(L.length, 'laranja') : tag('Tudo certo', 'verde')}</div><p class="small muted">${dica}</p>${L.map(k => `<div class="row small" style="padding:3px 0"><span class="cresce">${esc(k.pergunta)}</span><button class="btn sm" data-act="editarBase" data-arg="${k.id}">Revisar</button></div>`).join('')}</div>`;
  return `<div class="card mb row"><div style="font-size:42px;font-weight:700;color:var(--${nota >= 80 ? 'salvia' : nota >= 50 ? 'pessego' : 'telhado'})">${nota}</div><div class="cresce"><b>Nota da base</b><div class="small muted">Quanto mais alta, mais a Sindi acerta sem chamar a equipe.</div></div>${db.paraRevisar.length ? `<button class="btn" data-act="abaIA" data-arg="revisar">${db.paraRevisar.length} pergunta(s) sem resposta</button>` : ''}</div>
    ${item('Sem revisão há mais de 6 meses', velhos, 'Regras mudam: horários, valores e contatos.')}${item('Sem palavras de busca', semPal, 'Sem palavras, a Sindi demora a achar a resposta.')}${item('Respostas muito curtas', curtos, 'Uma resposta completa evita a segunda pergunta.')}${item('Assuntos repetidos', dup, 'Junte os dois para a Sindi não responder diferente.')}`;
}
// ensinar em 3 passos: de onde vem, o que a Sindi entendeu, conferir e ativar
const ens = { passo: 1, origem: 'texto', texto: '', condoId: '', itens: [] };
function ensinoWizard() {
  const passos = ['De onde vem', 'O que a Sindi entendeu', 'Conferir e ativar'];
  const topo = `<div class="row mb">${passos.map((p, i) => `<span class="tag ${ens.passo === i + 1 ? 'azul' : ens.passo > i + 1 ? 'verde' : ''}">${i + 1}. ${p}</span>`).join('')}</div>`;
  if (ens.passo === 1) return topo + `<div class="card" style="max-width:760px"><h3>O que a Sindi precisa saber?</h3>
    <div class="row mb"><label class="chk"><input type="radio" name="ensOrig" value="texto" data-chg="ensOrigem" ${ens.origem === 'texto' ? 'checked' : ''}> Escrever ou falar</label><label class="chk"><input type="radio" name="ensOrig" value="doc" data-chg="ensOrigem" ${ens.origem === 'doc' ? 'checked' : ''}> A partir de um documento</label></div>
    <label class="f"><span>Condomínio (vazio = vale para todos)</span><select id="ensCondo"><option value="">Todos</option>${db.condominios.map(c => `<option value="${c.id}" ${c.id === ens.condoId ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
    ${ens.origem === 'doc' ? `<label class="f"><span>Documento</span><select id="ensDoc">${db.documentos.map(d => `<option value="${d.id}">${esc(d.titulo)} · ${esc(nomeCondo(d.condoId))}${d.texto ? '' : ' (sem texto)'}</option>`).join('')}</select></label><p class="small muted">A Sindi lê o texto do documento e separa cada regra num item.</p>`
      : `<textarea id="ensinoTexto" aria-label="O que ensinar à Sindi" style="min-height:140px" placeholder="Explique como explicaria para um colega novo. Ex.: No Jardim das Acácias, a academia abre das 6h às 23h e precisa de agendamento pelo app.">${esc(ens.texto)}</textarea><button class="btn mt" data-act="ditar" data-arg="ensinoTexto">Falar</button>`}
    <div class="row mt"><span class="spacer"></span><button class="btn ia" data-act="ensAvancar">Montar com a Sindi</button></div></div>`;
  if (ens.passo === 2) return topo + `<p class="muted">Separei em ${ens.itens.length} item(ns). Ajuste o que precisar.</p>${ens.itens.map((k, i) => `<div class="card mb"><div class="grid g2"><label class="f"><span>Assunto</span><input data-chg="ensItem" data-arg="${i}|pergunta" value="${esc(k.pergunta)}"></label><label class="f"><span>Palavras do morador</span><input data-chg="ensItem" data-arg="${i}|palavras" value="${esc(k.palavras)}"></label></div><label class="f"><span>Resposta</span><textarea data-chg="ensItem" data-arg="${i}|resposta">${esc(k.resposta)}</textarea></label><label class="chk"><input type="checkbox" data-chg="ensItem" data-arg="${i}|usar" ${k.usar ? 'checked' : ''}> Usar este item</label></div>`).join('')}
    <div class="row"><button class="btn" data-act="ensVoltar">Voltar</button><span class="spacer"></span><button class="btn pri" data-act="ensAvancar">Conferir</button></div>`;
  const L = ens.itens.filter(k => k.usar);
  return topo + `<div class="card"><p>Vou passar a responder ${L.length} assunto(s)${ens.condoId ? ' no ' + esc(nomeCondo(ens.condoId)) : ' em todos os condomínios'}:</p><ul class="lista-predinho">${L.map(k => `<li><b>${esc(k.pergunta)}</b>: ${esc(k.resposta)}</li>`).join('')}</ul>
    <div class="row mt"><button class="btn" data-act="ensVoltar">Voltar</button><span class="spacer"></span><button class="btn pri" data-act="ensAtivar" ${L.length ? '' : 'disabled'}>Pronto, ativar</button></div></div>`;
}
acoes.ensOrigem = (_, el) => { ens.origem = el.value; render(); };
acoes.ensItem = (arg, el) => { const [i, k] = arg.split('|'); ens.itens[i][k] = el.type === 'checkbox' ? el.checked : el.value; };
acoes.ensVoltar = () => { ens.passo--; render(); };
acoes.ensAvancar = () => {
  if (ens.passo === 1) {
    ens.condoId = $('#ensCondo').value;
    let t = '';
    if (ens.origem === 'doc') { const d = db.documentos.find(x => x.id === $('#ensDoc').value); t = d?.texto || ''; if (!t) return toast('Esse documento ainda não tem texto. Cole o texto em Documentos primeiro.'); }
    else { t = ens.texto = $('#ensinoTexto').value.trim(); if (!t) return toast('Me conta o que eu preciso saber.'); }
    ens.itens = t.split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(s => s.length > 8).map(s => { const assunto = (s.split(/[:,]/)[0] || s).slice(0, 60); return { pergunta: assunto, palavras: palavrasChave(s), resposta: corrigir(s), usar: true }; });
  }
  ens.passo++; render();
};
acoes.ensAtivar = () => { const L = ens.itens.filter(k => k.usar); L.forEach(k => db.baseIA.unshift({ id: uid('k'), pergunta: k.pergunta, palavras: k.palavras, resposta: k.resposta, condoId: ens.condoId, atualizado: hojeIso() })); Object.assign(ens, { passo: 1, texto: '', itens: [] }); abaIA = 'sabe'; salvar(); render(); toast(`Aprendi ${L.length} assunto(s).`); };
const CAMPOS_BASE = [{ k: 'condoId', rotulo: 'Vale para', tipo: 'select', opcoes: () => [{ v: '', t: 'Todos os prédios' }, ...optCondos()], semVazio: true }, { k: 'pergunta', rotulo: 'Assunto', obrig: true }, { k: 'palavras', rotulo: 'Palavras que o morador costuma usar', dica: 'separe por espaço' }, { k: 'resposta', rotulo: 'Resposta da IA', tipo: 'textarea', obrig: true }];
acoes.editarBase = id => { const k = db.baseIA.find(x => x.id === id); formulario({ titulo: 'Editar conhecimento', campos: CAMPOS_BASE, valores: k, aoSalvar: d => Object.assign(k, d, { atualizado: hojeIso() }) }); };
acoes.responderRevisao = id => { const r = db.paraRevisar.find(x => x.id === id); formulario({ titulo: 'Ensinar a resposta', campos: CAMPOS_BASE, valores: { condoId: r.condoId || '', pergunta: r.pergunta.slice(0, 60), palavras: palavrasChave(r.pergunta) }, aoSalvar: d => { db.baseIA.unshift({ id: uid('k'), ...d, atualizado: hojeIso() }); db.paraRevisar = db.paraRevisar.filter(x => x.id !== id); } }); };
acoes.descartarRevisao = id => { db.paraRevisar = db.paraRevisar.filter(x => x.id !== id); salvar(); render(); };
acoes.testarIA = () => { const q = $('#testeIA').value; const tri = triar(q); const r = buscarBase(q); $('#respIA').innerHTML = `<p>${tag('Triagem: ' + tri.nivel, corGrav(tri.nivel))}</p>` + (r ? `<div class="msg ia">${esc(r.resposta)}</div><p class="small muted">Fonte: ${esc(r.fonte)}</p>` : `<p class="muted">A IA não sabe responder isso ainda: a conversa iria para a equipe e a pergunta entraria em "Para revisar".</p>`); };

// ================= MENSAGENS AUTOMÁTICAS =================
const EVENTOS = ['Atividade criada', 'Atividade atribuída', 'Atividade criada com fornecedor', 'Atividade finalizada', 'Atividade compartilhada finalizada', 'Manutenção finalizada', 'Obra finalizada', 'Atividade reaberta', 'Orçamento solicitado', 'Orçamento aprovado'];
rotas.gatilhos = () => `<div class="row"><div><h1>Mensagens automáticas</h1><p class="sub">Quando algo acontece no sistema, uma mensagem sai sozinha pelo WhatsApp.</p></div><span class="spacer"></span><button class="btn pri" data-act="novoGatilho">+ Novo gatilho</button></div>
  ${['Atividades', 'Orçamentos', 'Personalizados'].map(g => { const L = db.gatilhos.filter(x => (x.grupo || 'Personalizados') === g); return L.length ? `<h3 class="mt">${g}</h3><div class="grid g2">${L.map(x => `<div class="card row"><div class="cresce"><b>${esc(x.nome)}</b><div class="small muted">Quando: ${esc(x.evento)} · Para: ${esc(x.para)}${x.condoId ? ' · só ' + esc(nomeCondo(x.condoId)) : ''}${x.prioridade ? ' · só prioridade ' + esc(x.prioridade) : ''}</div>${x.mensagem ? `<div class="small mt">“${esc(x.mensagem)}”</div>` : ''}<a href="#" class="small" data-act="editarGatilho" data-arg="${x.id}">Editar</a></div><label class="chk"><input type="checkbox" data-chg="togGatilho" data-arg="${x.id}" ${x.ativo ? 'checked' : ''}> ${x.ativo ? 'Ligado' : 'Desligado'}</label></div>`).join('')}</div>` : ''; }).join('')}
  <h3 class="mt">Histórico de envios</h3>${tabela([{ t: 'Quando', f: m => new Date(m.quando).toLocaleString('pt-BR') }, { t: 'Gatilho', f: m => esc(m.gatilho) }, { t: 'Para', f: m => esc(m.para) }, { t: 'Mensagem', f: m => esc(m.texto) }], doCondo(db.envios).slice(0, 50), { vazio: 'Nenhuma mensagem automática enviada ainda. Ligue um gatilho e crie ou finalize uma atividade.' })}`;
acoes.togGatilho = (id, el) => { db.gatilhos.find(x => x.id === id).ativo = el.checked; salvar(); render(); };
const CAMPOS_GATILHO = [{ k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'evento', rotulo: 'Quando', tipo: 'select', opcoes: EVENTOS, obrig: true }, { k: 'para', rotulo: 'Enviar para', tipo: 'select', opcoes: ['Responsável', 'Fornecedor', 'Morador solicitante', 'Condôminos', 'Síndico', 'Grupo da empresa', 'Quem abriu'], obrig: true },
  { k: 'condoId', rotulo: 'Só neste condomínio (vazio = todos)', tipo: 'select', opcoes: optCondos }, { k: 'prioridade', rotulo: 'Só com esta prioridade (vazio = todas)', tipo: 'select', opcoes: ['Baixa', 'Normal', 'Alta', 'Urgente'] },
  { k: 'mensagem', rotulo: 'Mensagem (vazio = resumo automático)', tipo: 'textarea', inteiro: true, dica: 'Variáveis: ' + VARIAVEIS.join(' ') }];
acoes.novoGatilho = () => formulario({ titulo: 'Novo gatilho', largo: true, campos: CAMPOS_GATILHO, aoSalvar: d => { db.gatilhos.push({ id: uid('g'), grupo: 'Personalizados', ativo: true, ...d }); } });
acoes.editarGatilho = id => { const g = db.gatilhos.find(x => x.id === id); formulario({ titulo: 'Editar gatilho', largo: true, campos: CAMPOS_GATILHO, valores: g, aoSalvar: d => Object.assign(g, d) }); };

// ================= CONFIGURAÇÕES DO WHATSAPP =================
let abaWC = 'conexao';
rotas['whatsapp-config'] = () => {
  const c = db.config; let corpo = '';
  const tog = (k, t, d) => `<div class="card mb row"><div class="cresce"><b>${t}</b><div class="small muted">${d}</div></div><label class="chk"><input type="checkbox" data-chg="togConfig" data-arg="${k}" ${c[k] ? 'checked' : ''}> ${c[k] ? 'Ligado' : 'Desligado'}</label></div>`;
  if (abaWC === 'conexao') corpo = `<div class="card mb row"><div class="cresce"><h3>WhatsApp da empresa</h3><p class="small muted">Em modo demonstração: as conversas são simuladas em <a href="#/whatsapp">Conversas</a> e as mensagens automáticas ficam no histórico. Para ligar de verdade, é preciso a API oficial do WhatsApp (Meta) ou um provedor parceiro num servidor.</p></div>${tag('Demonstração')}</div>
    <div class="card mb"><h3>Mandar uma mensagem de teste</h3><div class="row"><input id="cfgTesteNum" placeholder="Para quem (nome ou número)" aria-label="Para quem vai o teste" style="max-width:260px"><input id="cfgTesteMsg" aria-label="Mensagem de teste" value="Oi! Aqui é a Sindi, testando a conexão." class="cresce"><button class="btn pri" data-act="msgTeste">Enviar teste</button></div></div>
    <div class="card"><h3>Primeiros passos</h3><ul class="lista-predinho"><li>Classifique os grupos em <a href="#" data-act="abaWC" data-arg="grupos">Grupos</a>: grupo sem classificação fica bloqueado.</li><li>Ensine a Sindi em <a href="#/ia">O que a Sindi sabe</a>.</li><li>Defina o horário da equipe e a triagem.</li><li>Ligue as mensagens automáticas que quiser.</li></ul><button class="btn mt" data-act="tourWA">Fazer o tour</button></div>`;
  if (abaWC === 'grupos') { const G = db.conversas.filter(x => x.tipo === 'Grupo'); corpo = `<p class="muted">Cada grupo precisa de uma classificação para a Sindi saber como agir. Enquanto não tiver, as conversas dele ficam bloqueadas.</p>` +
    tabela([{ t: 'Grupo', f: x => `<b>${esc(x.contato)}</b>` }, { t: 'Condomínio', f: x => esc(nomeCondo(x.condoId)) }, { t: 'Classificação', f: x => `<select data-chg="classGrupo" data-arg="${x.id}" style="width:auto"><option value="">Sem classificação (bloqueado)</option>${['Moradores', 'Equipe interna', 'Fornecedores', 'Conselho', 'Vistoria'].map(o => `<option ${o === x.classificacao ? 'selected' : ''}>${o}</option>`).join('')}</select>` }, { t: 'Situação', f: x => x.classificacao ? tag('Liberado', 'verde') : tag('Bloqueado', 'vermelho') }], G, { vazio: 'Nenhum grupo encontrado.' }); }
  if (abaWC === 'identidade') corpo = `<div class="card mb"><label class="f"><span>Mensagem de boas-vindas</span><textarea id="cfgBoas">${esc(c.boasVindas)}</textarea></label><button class="btn pri" data-act="salvarTexto" data-arg="boasVindas|cfgBoas">Salvar</button></div>` + tog('assinatura', 'Assinar as mensagens da equipe', 'O nome de quem respondeu vai em negrito no começo da mensagem.');
  if (abaWC === 'atendimento') corpo = tog('iaSoCadastrados', 'Atender só moradores já cadastrados', 'Ligado, contatos sem unidade vão direto para a equipe.') + tog('avisoEmergencia', 'Avisar a equipe quando houver emergência', 'O aviso vai para o grupo da empresa com condomínio, contato e situação. Em emergência a Sindi avisa mesmo pausada.');
  if (abaWC === 'horario') corpo = tog('horarioAtivo', 'Ativar o horário de atendimento da equipe', 'Fora destes horários, o morador recebe o aviso abaixo. Dia sem horário = sem atendimento.') +
    `<div class="card mb"><label class="f" style="max-width:320px"><span>Fuso horário</span><select data-chg="cfgCampo" data-arg="fuso">${Object.entries(FUSOS).map(([f, t]) => `<option value="${f}" ${f === c.fuso ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    ${[1, 2, 3, 4, 5, 6, 0].map(d => `<div class="row" style="padding:5px 0;border-bottom:1px solid var(--linha)"><b style="width:90px">${['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'][d]}</b><input type="time" value="${c.agenda[d][0]}" data-chg="cfgHora" data-arg="${d}|0" style="width:auto"><span class="muted">às</span><input type="time" value="${c.agenda[d][1]}" data-chg="cfgHora" data-arg="${d}|1" style="width:auto">${c.agenda[d][0] ? '' : tag('Sem atendimento')}</div>`).join('')}</div>
    <div class="card"><label class="f"><span>Mensagem fora do horário</span><textarea id="cfgFora">${esc(c.foraHorario)}</textarea></label><button class="btn pri" data-act="salvarTexto" data-arg="foraHorario|cfgFora">Salvar</button></div>`;
  if (abaWC === 'ajustes') corpo = `<div class="card mb row"><div class="cresce"><b>Arquivar conversas paradas</b><div class="small muted">Sem nada pendente para a equipe, a conversa vai para "Encerradas por inatividade" depois deste tempo. Um dia antes, aparece em "Prestes a encerrar".</div></div><input type="number" min="1" value="${c.arquivarDias}" data-chg="cfgNum" data-arg="arquivarDias" style="width:80px"><span>dias</span></div>
    <div class="card row"><div class="cresce"><b>Conversa travada</b><div class="small muted">Se a Sindi ou a equipe não responder neste tempo, a conversa volta para "Pendentes" e avisa o responsável.</div></div><input type="number" min="5" value="${c.travadaMin}" data-chg="cfgNum" data-arg="travadaMin" style="width:80px"><span>minutos</span></div>`;
  if (abaWC === 'porcondo') corpo = `<div class="card">${db.condominios.map(x => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--linha)"><span class="cresce">${esc(x.nome)}</span><label class="chk"><input type="checkbox" data-chg="togIaCondo" data-arg="${x.id}" ${c.iaPorCondo[x.id] !== false ? 'checked' : ''}> IA ${c.iaPorCondo[x.id] !== false ? 'ligada' : 'desligada'}</label></div>`).join('')}</div>`;
  if (abaWC === 'triagem') corpo = `<div class="card mb row"><div style="flex:1 1 260px"><b>Prazo da primeira resposta ao morador</b><div class="small muted">Vale para todo pedido. Os assuntos da lista abaixo podem ter um prazo próprio.</div></div><input type="number" min="1" value="${c.respostaHoras}" data-chg="cfgNum" data-arg="respostaHoras" style="width:80px" aria-label="Horas para a primeira resposta"><span>horas</span></div><div class="card mb"><p>A triagem classifica cada conversa: <b>Emergência</b> (vai para a frente da fila e avisa a equipe), <b>Demanda</b> (pedido que precisa de acompanhamento) e <b>Dúvida</b> (resposta simples).</p></div>` +
    tabela([{ t: 'Assunto', f: x => `<b>${esc(x.assunto)}</b>` }, { t: 'Palavras', f: x => esc(x.palavras) }, { t: 'Nível', f: x => tag(x.nivel, corGrav(x.nivel)) }, { t: 'Prazo de resposta', f: x => x.prazoHoras ? x.prazoHoras + 'h' : '—' }, { t: '', f: (x) => `<button class="btn sm danger" data-act="delTriagem" data-arg="${esc(x.assunto)}">Remover</button>` }], db.triagem) + `<button class="btn pri mt" data-act="novaTriagem">+ Novo assunto</button>`;
  if (abaWC === 'assistente') corpo = tog('iaLigada', 'A Sindi atende primeiro', 'Ela responde toda conversa nova e passa para a equipe quando precisa.') +
    `<div class="card mb row"><div class="cresce"><b>Gênero da assistente</b><div class="small muted">Muda como ela se apresenta.</div></div><select data-chg="cfgCampo" data-arg="assistGenero" class="largura-auto">${['Feminino', 'Masculino', 'Neutro'].map(g => `<option ${g === c.assistGenero ? 'selected' : ''}>${g}</option>`).join('')}</select></div>` +
    tog('assistVoce', 'Tratar o morador por "você"', 'Desligado, ela usa "o(a) senhor(a)".') + tog('assistDizer', 'Dizer que é uma assistente virtual', 'Ligado, ela se apresenta como assistente na primeira mensagem.') +
    `<div class="card"><b>Prévia da primeira mensagem</b><div class="msg ia mt" style="max-width:520px">${esc(saudacao())}</div></div>`;
  return `<h1>Configurações do WhatsApp</h1><p class="sub">Conexão, grupos, o jeito da Sindi, atendimento, horário, ajustes por condomínio e triagem.</p>
  ${abas([['conexao', 'Conexão'], ['grupos', 'Grupos'], ['identidade', 'Jeito da Sindi'], ['atendimento', 'Atendimento'], ['horario', 'Horário da equipe'], ['porcondo', 'Sindi por condomínio'], ['triagem', 'Triagem'], ['ajustes', 'Ajustes avançados'], ['assistente', 'Sindi']], abaWC, 'abaWC')}${corpo}`;
};
acoes.cfgCampo = (k, el) => { db.config[k] = el.value; salvar(); render(); };
acoes.cfgNum = (k, el) => { db.config[k] = Math.max(1, Number(el.value || 1)); salvar(); toast('Pronto, guardei.'); };
acoes.cfgHora = (arg, el) => { const [d, i] = arg.split('|'); db.config.agenda[d][i] = el.value; salvar(); render(); };
acoes.classGrupo = (id, el) => { db.conversas.find(x => x.id === id).classificacao = el.value; salvar(); render(); toast(el.value ? 'Grupo liberado.' : 'Grupo bloqueado.'); };
acoes.msgTeste = () => { const p = $('#cfgTesteNum').value.trim(); if (!p) return toast('Para quem vai o teste?'); db.envios.unshift({ id: uid('m'), quando: new Date().toISOString(), gatilho: 'Mensagem de teste', para: p, texto: $('#cfgTesteMsg').value, condoId: '' }); salvar(); toast('Teste registrado no histórico de envios.'); };
acoes.tourWA = () => { const passos = [['Conversas', 'Aqui chegam as mensagens. As filas separam o que é seu, o que está pendente e o que a Sindi já resolveu.'], ['Triagem', 'Cada mensagem vira Emergência, Demanda ou Dúvida. Emergência vai para a frente e avisa o grupo da empresa.'], ['O que a Sindi sabe', 'Quanto mais você ensina, mais ela responde sozinha.'], ['Mensagens automáticas', 'Avisos que saem sozinhos quando algo acontece no sistema.']]; let i = 0;
  const mostrar = () => abrirModal({ titulo: `Tour · ${i + 1} de ${passos.length} · ${passos[i][0]}`, corpo: `<div class="row"><img src="img/sindi-acenando.png" alt="" style="height:90px"><p class="cresce">${passos[i][1]}</p></div>`, rodape: `<button class="btn" data-fechar>Sair</button><button class="btn pri" id="btnTour">${i < passos.length - 1 ? 'Próximo' : 'Pronto'}</button>`, aoAbrir: () => { $('#btnTour').onclick = () => { if (++i < passos.length) mostrar(); else fecharModal(); }; } });
  mostrar(); };
acoes.abaWC = a => { abaWC = a; render(); };
acoes.togConfig = (k, el) => { db.config[k] = el.checked; salvar(); render(); };
acoes.togIaCondo = (id, el) => { db.config.iaPorCondo[id] = el.checked; salvar(); render(); };
acoes.salvarTexto = arg => { const [k, el] = arg.split('|'); db.config[k] = $('#' + el).value; salvar(); toast('Pronto, guardei.'); };
acoes.novaTriagem = () => formulario({ titulo: 'Novo assunto de triagem', campos: [{ k: 'assunto', rotulo: 'Assunto', obrig: true }, { k: 'palavras', rotulo: 'Palavras que indicam o assunto', obrig: true }, { k: 'nivel', rotulo: 'Nível', tipo: 'select', opcoes: ['Emergência', 'Demanda', 'Dúvida'], semVazio: true }, { k: 'prazoHoras', rotulo: 'Prazo de resposta (horas)', tipo: 'number' }], aoSalvar: d => { if (db.triagem.some(x => semAcento(x.assunto) === semAcento(d.assunto))) { toast('Esse assunto já está na lista.'); return false; } db.triagem.push({ id: uid('tr'), ...d }); } });
acoes.delTriagem = a => { db.triagem = db.triagem.filter(x => x.assunto !== a); salvar(); render(); };

// ================= SINDI (assistente do síndico; quem envia a pergunta é o ia.js) =================
function abrirSindi() { $('#sindiPainel').classList.add('show'); document.body.classList.add('sindi-aberta'); desenharSindi(); setTimeout(() => $('#sindiTexto').focus(), 60); }
acoes.sindi = () => $('#sindiPainel').classList.contains('show') ? acoes.sindiFechar() : abrirSindi();
acoes.sindiFechar = () => { vozEncerrar(); $('#sindiPainel').classList.remove('show'); document.body.classList.remove('sindi-aberta'); };
acoes.sindiLimpar = () => { if (db.conversaSindi.length) db.historicoSindi.unshift({ quando: new Date().toISOString(), condoId: db.ui.condo, msgs: db.conversaSindi }); db.historicoSindi = db.historicoSindi.slice(0, 30); db.conversaSindi = []; salvar(); desenharSindi(); };
acoes.sindiCondo = (_, el) => { db.ui.condo = el.value; salvar(); render(); desenharSindi(); };
// as conversas anteriores: tocar reabre; a lixeira apaga (com desfazer). Ficam só neste aparelho.
const listaConversas = () => db.historicoSindi.length ? `<div class="hist-lista">${db.historicoSindi.map((h, i) => `<div class="hist-item">
    <button class="hist-abre" data-act="sindiRetomar" data-arg="${i}"><span class="t">${esc(h.msgs[0]?.texto || 'Conversa')}</span><span class="small muted">${haQuanto(h.quando)}${h.condoId ? ` · ${esc(nomeCondo(h.condoId))}` : ''}</span></button>
    <button class="btn icone" data-act="sindiApagarConversa" data-arg="${i}" aria-label="Excluir esta conversa" title="Excluir">${ic('lixo', 18)}</button></div>`).join('')}</div>
  <div class="row mt"><span class="small muted">Ficam só neste aparelho.</span><span class="spacer"></span><button class="link small" data-act="sindiApagarTodas">Excluir todas</button></div>`
  : '<p class="muted">Nenhuma conversa guardada. Ao começar uma nova, a anterior fica aqui.</p>';
const redesenharConversas = () => { const c = $('#modal.show #modalTitulo')?.textContent === 'Conversas anteriores' && $('#modal .body'); if (c) c.innerHTML = listaConversas(); };
acoes.sindiHist = () => abrirModal({ titulo: 'Conversas anteriores', corpo: listaConversas() });
acoes.sindiApagarConversa = i => {
  const [h] = db.historicoSindi.splice(Number(i), 1); if (!h) return;
  salvar(); render(); redesenharConversas();
  toast('Conversa excluída.', { desfazer: () => { db.historicoSindi.splice(Number(i), 0, h); setTimeout(redesenharConversas); } });
};
acoes.sindiApagarTodas = () => confirmar(`Excluir as ${db.historicoSindi.length} conversas anteriores? Não dá para desfazer.`, () => { db.historicoSindi = []; toast('Pronto. Excluí as conversas anteriores.'); }, 'Excluir todas');
acoes.sindiRetomar = i => { const h = db.historicoSindi.splice(Number(i), 1)[0]; if (db.conversaSindi.length) db.historicoSindi.unshift({ quando: new Date().toISOString(), condoId: db.ui.condo, msgs: db.conversaSindi }); db.conversaSindi = h.msgs; db.ui.condo = h.condoId || ''; conversaReaberta = Date.now(); salvar(); fecharModal(); render(); if (document.body.dataset.rota !== 'home') abrirSindi(); };
acoes.sindiSug = t => { $('#sindiTexto').value = t; acoes.sindiEnviar(); };
function desenharSindi() {
  $('#sindiCondo').innerHTML = `<option value="">Todos os condomínios</option>${db.condominios.map(c => `<option value="${c.id}" ${c.id === db.ui.condo ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}`;
  const sug = ['Minha agenda de hoje', 'O que eu devo fazer hoje?', 'O que está atrasado?', 'Quem está esperando resposta?', 'O que vence esta semana?', 'Orçamentos em aberto', 'Telefone do fornecedor do elevador', 'Quantos extintores tem?', 'Quais áreas comuns tem?', 'Qual o horário da piscina?', 'Contratos que vencem'];
  const falas = db.conversaSindi.map((m, i) => m.de === 'eu' ? `<div class="fala dir"><div class="msg">${esc(m.texto)}${(m.arquivos || []).length ? `<div class="anexos-msg">${m.arquivos.map(a => chipAnexo(a)).join('')}</div>` : ''}</div></div>` : `<div class="fala"><img class="av" src="img/sindi-icone.png" alt=""><div class="msg ia">${falaSindi(m, i)}</div></div>`).join('') + falaAgora();
  const lugar = $('#svLateral'); if (lugar && !lugar.firstChild) lugar.innerHTML = sindiViva(44, true);
  const noPainel = $('#painelMsgs'); // no Painel, a mesma conversa ocupa a tela
  if (noPainel) { noPainel.innerHTML = falas; $('#content').scrollTop = 1e6; }
  $('#sindiMsgs').innerHTML = db.conversaSindi.length ? db.conversaSindi.map((m, i) => m.de === 'eu' ? `<div class="fala dir"><div class="msg">${esc(m.texto)}${(m.arquivos || []).length ? `<div class="anexos-msg">${m.arquivos.map(a => chipAnexo(a)).join('')}</div>` : ''}</div></div>` : `<div class="fala"><img class="av" src="img/sindi-icone.png" alt=""><div class="msg ia">${falaSindi(m, i)}</div></div>`).join('') + falaAgora()
    : `<div style="text-align:center"><img src="img/sindi-acenando.png" alt="Sindi acenando" style="height:110px"></div><div class="fala"><img class="av" src="img/sindi-icone.png" alt=""><div class="msg ia">Oi, ${esc(nomeUser(db.ui.userId).split(' ')[0])}! Eu sou a Sindi. Como está o prédio hoje? Pode perguntar do prédio, de atividades, orçamentos, contatos e documentos. Eu mostro de onde tirei cada resposta.</div></div><div class="sug">${sug.map(s => `<button class="btn" data-act="sindiSug" data-arg="${esc(s)}">${esc(s)}</button>`).join('')}</div>`;
  $('#sindiMsgs').scrollTop = 1e6;
}
// resposta pelas regras: vale sem a IA, e quando ela falha (ia.js)
function responderSindi(q) {
  const lembrar = pedidoDeLembrar(q); if (lembrar) return lembrar;
  const ficha = responderFicha(q); if (ficha) return ficha;
  const t = semAcento(q), agenda = agendaNaConversa(t); if (agenda) return agenda; const A = doCondo(db.atividades).filter(aberta);
  const lista = (L, vazio) => L.length ? '<ul style="padding-left:18px;margin:6px 0">' + L.slice(0, 8).map(a => `<li><a href="#/atividade/${a.id}">#${a.num} ${esc(a.assunto)}</a> <span class="small muted">· ${esc(nomeCondo(a.condoId))} · ${fmt(a.prazo)}</span></li>`).join('') + '</ul>' + (L.length > 8 ? `<span class="small muted">…e mais ${L.length - 8}.</span>` : '') : vazio;
  if (/fazer hoje|meu dia|hoje/.test(t)) { const L = A.filter(a => a.responsavel === db.ui.userId && a.prazo && diasAte(a.prazo) <= 0); return { html: `<b>Para hoje (atrasadas e vencendo):</b>${lista(L, '<p>Nada vencendo hoje para você. Fica tranquilo.</p>')}`, fonte: 'Atividades' }; }
  if (/esperando|sem resposta|responder|falta responder/.test(t)) { const L = semResposta(A); return { html: `<b>${conta(L.length, 'morador esperando', 'moradores esperando')} a primeira resposta:</b>${lista(L, '<p>Ninguém esperando. Todos já tiveram resposta.</p>')}`, fonte: 'Atividades' }; }
  if (/atrasad/.test(t)) return { html: `<b>${A.filter(atrasada).length} atividades atrasadas:</b>${lista(A.filter(atrasada), '<p>Nenhuma atrasada.</p>')}`, fonte: 'Atividades' };
  if (/semana|vence|vencem|proxim/.test(t) && !/contrato|apolice|documento|seguro|avcb|mandato|venciment|garantia/.test(t)) { const L = A.filter(a => a.prazo && diasAte(a.prazo) >= 0 && diasAte(a.prazo) <= 7); return { html: `<b>Vencem nos próximos 7 dias:</b>${lista(L, '<p>Nada vence esta semana.</p>')}`, fonte: 'Atividades' }; }
  if (/orcamento/.test(t)) { const L = doCondo(db.orcamentos).filter(o => !['Aprovado', 'Cancelado'].includes(o.status)); return { html: L.length ? '<b>Orçamentos em aberto:</b><ul style="padding-left:18px">' + L.map(o => `<li><a href="#/orcamento/${o.id}">#${o.num} ${esc(o.titulo)}</a> · ${o.propostas.filter(p => p.valor > 0).length}/3 cotações</li>`).join('') + '</ul>' : 'Nenhum orçamento em aberto.', fonte: 'Orçamentos' }; }
  if (/contrato|apolice|documento|seguro|avcb|mandato|venciment|garantia/.test(t)) { const L = vencimentos(); return { html: L.length ? '<b>O que tem data para vencer:</b><ul style="padding-left:18px">' + L.slice(0, 8).map(v => `<li>${esc(v.titulo)} · ${esc(nomeCondo(v.condoId))} · ${fmt(v.data)} (${faltam(v.data)})</li>`).join('') + '</ul><a href="#/vencimentos">Ver todos os vencimentos</a>' : 'Ainda não há nada com data de vencimento.', fonte: 'Vencimentos' }; }
  if (/telefone|contato|fornecedor|whats|email/.test(t)) {
    const termos = t.split(/[^a-z0-9]+/).filter(w => w.length > 3 && !['telefone', 'contato', 'fornecedor', 'whats', 'email', 'qual'].includes(w));
    const f = db.fornecedores.find(f => { const alvo = semAcento(f.servicos + ' ' + f.nome); return termos.some(w => alvo.includes(w)); });
    if (f) return { html: `<b>${esc(f.nome)}</b> (${esc(f.servicos)})<br>Contato: ${esc(f.contato)} · ${esc(f.celular)}<br>${esc(f.email)}`, fonte: 'Fornecedores' };
  }
  if (/relatorio|manutenc/.test(t)) { const L = doCondo(db.atividades).filter(a => a.tipo.startsWith('Manutenção')); return { html: `<b>${L.length} manutenções</b> (${L.filter(a => a.status === 'Resolvido').length} concluídas, ${L.filter(atrasada).length} atrasadas):${lista(L, '')}`, fonte: 'Atividades · tipo Manutenção' }; }
  const r = buscarBase(q); if (r) return { html: esc(r.resposta), fonte: r.fonte };
  const L = doCondo(db.atividades).filter(a => semAcento(a.assunto + ' ' + a.descricao).split(/\s+/).some(w => w.length > 4 && t.includes(w)));
  if (L.length) return { html: `<b>Encontrei estas atividades:</b>${lista(L, '')}`, fonte: 'Busca em atividades' };
  return { html: 'Essa eu ainda não sei. Me pergunta de atividades atrasadas, do que vence na semana, de orçamentos, documentos ou do contato de um fornecedor?' };
}
