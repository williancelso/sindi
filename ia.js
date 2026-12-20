// A IA de verdade. Quem fala com ela é a função "sindi-ia" do Supabase (banco/funcoes/sindi-ia), que guarda a chave.
// Ela prepara e a pessoa aprova: nada daqui cadastra, envia ou muda alguma coisa sozinho.
// Só existe no espaço por link. Na demonstração, sem a chave ou quando ela falha, valem as regras do core.js.
let ia = { ligada: false };
// o que eu digo quando não consigo pensar com calma (o motivo vem da função sindi-ia)
const MOTIVOS_IA = {
  limite: 'Estou com muita coisa hoje. Tento de novo amanhã?', credito: 'Fiquei sem crédito para pensar. Avisa quem cuida do sistema?', chave: 'Minha chave não foi aceita. Avisa quem cuida do sistema?',
  grande: 'Ficou muita coisa para eu ler de uma vez.', recusa: 'Essa eu prefiro não responder.', ocupada: 'Estou com muita coisa agora. Tento de novo em um minuto?',
};
const motivoIA = e => MOTIVOS_IA[e?.motivo] || 'Não consegui pensar com calma agora.';
// junta o Parar com o prazo: o que vier primeiro interrompe o pedido
const juntarSinais = (...L) => {
  L = L.filter(Boolean); if (AbortSignal.any) return AbortSignal.any(L);
  const c = new AbortController(); for (const s of L) { if (s.aborted) c.abort(); else s.addEventListener('abort', () => c.abort(), { once: true }); }
  return c.signal;
};

async function pedirIA(tarefa, dados, espera = 100000) {
  const r = await fetch(`${SUPABASE.url}/functions/v1/sindi-ia`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ chave: ESPACO, tarefa, ...dados }), signal: AbortSignal.timeout(espera) });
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

// Telefone, e-mail, CPF e dados de banco (banco, agência, conta, Pix) que estejam no meio de um texto não vão para a IA
// (as consultas estão em ia-consultas.js). O telefone pode vir com hífen, ponto ou espaço: "11 98765 4321" também sai
const semContato = t => t.replace(/\S+@\S+\.\w+/g, '[e-mail]').replace(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g, '[documento]')
  .replace(/\bpix\b\s*(?:\(?chave\)?\s*)?[:\-]?\s*[^\s,;|·]+/gi, 'Pix [dado bancário]')
  .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '[dado bancário]') // chave Pix aleatória
  .replace(/\bbanco\s*(?::\s*[^\n,;|]{1,40}|\d{3}\b)/gi, 'Banco [dado bancário]')
  .replace(/\bag(?:[eê]ncia\b|\.)\s*(?:n[º°o.]*\s*)?[:\-]?\s*\d[\d.\-xX]*/gi, 'Agência [dado bancário]')
  .replace(/\b(?:conta(?:\s+(?:corrente|poupan[cç]a))?|c\/c)\s*(?:com d[ií]gito\s*)?(?:n[º°o.]*\s*)?[:\-]?\s*\d[\d.\-xX]*/gi, 'Conta [dado bancário]')
  .replace(/(\+?55\s?)?\(?\b\d{2}\)?[\s.]?9?\s?\d{4}[\s.-]\d{4}\b(?!\/)/g, '[telefone]')
  .replace(/(\+?55\s?)?\(?\b\d{2}\)?\s?9?\d{4}-?\d{4}\b(?!\/)/g, '[telefone]')
  .replace(/\b9\d{4}\s\d{4}\b/g, '[telefone]');

// A resposta da conversa chega aos pedaços: o texto vai aparecendo e, quando ela quer consultar, o app consulta e devolve.
// sinal: o Parar. Quando ele interrompe, a ligação cai e a função do servidor para a IA também
async function pedirIAFluxo(dados, aoTexto, aoPasso = () => {}, sinal) {
  const r = await fetch(`${SUPABASE.url}/functions/v1/sindi-ia`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ chave: ESPACO, tarefa: 'conversar', ...dados }), signal: juntarSinais(sinal, AbortSignal.timeout(120000)) });
  if (!r.ok || !/ndjson/.test(r.headers.get('content-type') || '')) {
    const corpo = await r.json().catch(() => ({})); if (corpo.motivo === 'desligada') ia.ligada = false;
    throw Object.assign(new Error('ia'), { motivo: corpo.motivo });
  }
  const leitor = r.body.getReader(), dec = new TextDecoder(); let resto = '', fim = null;
  for (;;) {
    const { value, done } = await leitor.read(); if (done) break;
    resto += dec.decode(value, { stream: true });
    for (let n; (n = resto.indexOf('\n')) >= 0;) {
      const l = resto.slice(0, n); resto = resto.slice(n + 1); if (!l.trim()) continue;
      const ev = JSON.parse(l); if (ev.t === 'texto') aoTexto(ev.d); else if (ev.t === 'passo') aoPasso(ev.d); else fim = ev;
    }
  }
  if (!fim || fim.t === 'erro') throw Object.assign(new Error('ia'), { motivo: fim?.motivo });
  return fim;
}
// os códigos que ela escreve entre colchetes duplos viram as fontes da resposta; no texto, somem
const marcasDe = t => [...new Set([...t.matchAll(/\[\[([a-zA-Z]+\/[^\]\s]+)\]\]/g)].map(m => m[1]))].slice(0, 12);
const semMarcas = (t, escrevendo) => (escrevendo ? t.replace(/\[\[[^\]]*$/, '') : t).replace(/\s*\[\[[^\]]*\]\]/g, '');
// o que ela está escrevendo agora, com as consultas que já fez (como os passos do Claude)
let aoVivo = null, quadroAoVivo = 0;
// as páginas da internet que ela usou: só o nome do site, pequeno, no pé da resposta
const siteDe = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return ''; } };
const fontesWebHtml = L => { const ok = (L || []).filter(f => /^https?:\/\//.test(f.url) && siteDe(f.url)); return ok.length ? `<div class="fontes-web">Na internet: ${ok.map(f => `<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer" title="${esc(f.titulo || '')}">${esc(siteDe(f.url))}</a>`).join(' · ')}</div>` : ''; };
// o que ela consultou fica recolhido numa linha só, como no Claude; enquanto trabalha, aparece só o passo de agora
const passoVivo = L => L.length ? `<div class="passo-vivo"><span class="pulsa"></span>${esc(L.at(-1))}</div>` : '';
const passosHtml = (L, web) => {
  if (!L.length) return '';
  const naWeb = L.some(p => p.startsWith('Busquei na internet')), noSistema = L.some(p => !p.startsWith('Busquei na internet'));
  const resumo = naWeb && noSistema ? 'Consultei o sistema e a internet' : naWeb ? 'Pesquisei na internet' : 'Consultei o sistema';
  return `<details class="passos-ia"><summary>${resumo}</summary><ul>${L.map(p => `<li>${esc(p)}</li>`).join('')}</ul>${fontesWebHtml(web)}</details>`;
};
// o fornecedor que ela achou na internet vira um cartão: ligar, chamar no WhatsApp, abrir o site ou cadastrar
const soNumeros = t => String(t || '').replace(/\D/g, '');
const comDDI = n => n.length === 10 || n.length === 11 ? '55' + n : n;
const linkZap = t => { const n = comDDI(soNumeros(t)); return n.length >= 12 && n.length <= 13 ? `https://wa.me/${n}` : ''; };
const linkFone = t => { const n = comDDI(soNumeros(t)); return n.length >= 10 ? `tel:+${n}` : ''; };
function cartaoIndicado(x, i, j) {
  const fone = linkFone(x.telefone || x.whatsapp), zap = linkZap(x.whatsapp), site = /^https?:\/\//.test(x.site || '') ? x.site : '';
  return `<div class="indicado"><b>${esc(x.nome)}</b>
    <div class="small">${[x.servico, [x.bairro, x.cidade].filter(Boolean).join(', '), x.telefone || x.whatsapp].filter(Boolean).map(esc).join(' · ')}</div>${x.nota ? `<div class="small muted">${esc(x.nota)}</div>` : ''}
    <div class="indicado-acoes">${fone ? `<a class="btn sm" href="${esc(fone)}">${ic('interfone', 15)} Ligar</a>` : ''}${zap ? `<a class="btn sm" href="${esc(zap)}" target="_blank" rel="noopener noreferrer">${ic('balao', 15)} WhatsApp</a>` : ''}${site ? `<a class="btn sm" href="${esc(site)}" target="_blank" rel="noopener noreferrer">${ic('avancar', 15)} Site</a>` : ''}
    ${x.forn && forn(x.forn) ? `<a class="small" href="#/fornecedores">Cadastrado</a>` : `<button class="btn sm" data-act="cadastrarIndicado" data-arg="${i}|${j}">${ic('mais', 15)} Cadastrar</button>`}</div></div>`;
}
acoes.cadastrarIndicado = arg => {
  const [i, j] = arg.split('|').map(Number), x = db.conversaSindi[i]?.indicados?.[j]; if (!x) return;
  formulario({ titulo: 'Novo fornecedor', campos: CAMPOS_FORN, largo: true, valores: { nome: x.nome, celular: x.whatsapp, telefone: x.telefone && x.telefone !== x.whatsapp ? x.telefone : '', site: x.site, bairro: x.bairro, cidade: x.cidade },
    aoSalvar: d => { const id = uid('f'); db.fornecedores.push({ id, ...d }); x.forn = id; toast(`Pronto. ${d.nome} está em Fornecedores.`); } });
};
const htmlAoVivo = () => { const t = semMarcas(aoVivo.texto, true).trim(); return passoVivo(aoVivo.passos) + (t ? textoFormatado(t) : '<span class="digitando" aria-label="A Sindi está procurando"><span></span><span></span><span></span></span>'); };
// o Parar fica fora do balão que se redesenha a cada pedaço, para o toque não se perder
const botaoParar = () => controleIA ? '<div class="sug"><button class="btn sm" data-act="sindiParar">Parar</button></div>' : '';
const falaAgora = () => !sindiPensando ? '' : (aoVivo && (aoVivo.texto || aoVivo.passos.length) ? `<div class="fala ao-vivo"><img class="av" src="img/sindi-icone.png" alt=""><div class="msg ia">${htmlAoVivo()}</div></div>` : falaPensando) + botaoParar();
// o Parar da resposta que está chegando da IA (nasce em conversarComIA e some quando a resposta termina)
let controleIA = null;
acoes.sindiParar = () => { controleIA?.abort(); };
// a janela da conversa que vai para a IA: as últimas 12 falas, com o começo andando de 8 em 8 (de 12 a 19 falas).
// Assim o começo fica igual por algumas perguntas e o cache da conversa dura
const janelaIA = conversa => { const ini = Math.max(0, conversa.length - 12); return conversa.slice(ini - ini % 8); };
function mostrarAoVivo() {
  if (quadroAoVivo) return;
  quadroAoVivo = requestAnimationFrame(() => {
    quadroAoVivo = 0; if (!aoVivo) return;
    const els = $$('.fala.ao-vivo .msg'); if (!els.length) return desenharSindi();
    for (const el of els) el.innerHTML = htmlAoVivo();
    if ($('#painelMsgs')) $('#content').scrollTop = 1e6;
    $('#sindiMsgs').scrollTop = 1e6;
  });
}
// uma pergunta: ela consulta quantas vezes precisar (até seis rodadas) e responde
async function conversarComIA(conversa, porVoz) {
  const recentes = janelaIA(conversa), arquivos = anexosParaIA(recentes);
  // as fotos vão numeradas na ordem das falas, como a função conta (banco/funcoes/sindi-ia). Quando ela prepara uma
  // atividade, cita esses números, e aqui eles viram a foto da conversa (fala e posição) para ir junto com a atividade
  const fotosNum = [];
  const falas = recentes.map(m => {
    const L = arquivos.get(m.em) || [], todos = anexosDaFala.get(m.em) || [];
    for (const a of L) if (!ehPdf(a)) fotosNum.push({ em: m.em, j: todos.findIndex(x => x.dados === a.dados) });
    // arquivo de três falas atrás não vai mais: fica só o nome, para ela saber que existiu
    const antes = m.de === 'eu' && (m.arquivos || []).length && !L.length ? `\n(Arquivo mandado antes: ${m.arquivos.map(a => a.nome).join(', ')}. Ele não vem mais nesta conversa.)` : '';
    return { de: m.de, texto: semContato(((m.texto ?? soTexto(m.html || '')) + resumoAcoes(m)).slice(0, 4000)) + antes, ...(L.length ? { anexos: L } : {}) };
  });
  const base = { falas, voz: !!porVoz, predio: db.ui.condo, hoje: hojePorExtenso(), listas: listasIA(), contexto: orientacaoIA() };
  const rodada = [], rascunhos = [], lembrar = [], indicados = [], propostas = [], fontes = new Map();
  // o Parar aparece só quando a resposta vem da IA (a resposta por regras é instantânea)
  const controle = controleIA = new AbortController(); desenharSindi();
  aoVivo = { texto: '', passos: [] };
  let nota = '';
  try {
    for (let vez = 0; vez <= 6; vez++) {
      const fim = await pedirIAFluxo({ ...base, rodada }, d => { aoVivo.texto += d; mostrarAoVivo(); if (porVoz) vozAoVivo(semMarcas(aoVivo.texto, true)); }, p => { aoVivo.passos.push(p); mostrarAoVivo(); }, controle.signal);
      ia.usadas++;
      for (const f of fim.fontes || []) fontes.set(f.url, f);
      if (fim.t !== 'ferramentas') { if (fim.cortada) aoVivo.texto += '\n(A resposta ficou longa e eu parei aqui. Quer que eu continue?)'; break; }
      const resultados = fim.chamadas.map(c => {
        aoVivo.passos.push(PASSOS_IA[c.nome]?.(c.entrada || {}) || 'Consultei o sistema');
        if (c.nome === 'preparar_atividade') { rascunhos.push(c.entrada); return 'Rascunho preparado. A pessoa vai conferir e aprovar.'; }
        if (c.nome === 'propor_acao') { const p = prepararAcao(c.entrada || {}); if (p.erro) return { erro: p.erro }; propostas.push(p.acao); return 'O app mostrou o cartão com Confirmar. Nada muda até a pessoa confirmar: não diga que já foi feito.'; }
        if (c.nome === 'indicar_fornecedor') { if (c.entrada?.nome && indicados.length < 3) indicados.push(c.entrada); return 'O app mostrou o cartão com os botões de contato. Não repita nome, telefone nem endereço no texto.'; }
        if (c.nome === 'sugerir_lembrete') { if (c.entrada?.frase) lembrar.push({ texto: String(c.entrada.frase).slice(0, 300) }); return 'Sugestão separada. A pessoa decide se guarda.'; }
        return consultar(c.nome, c.entrada).slice(0, LIMITE_CONSULTA);
      });
      mostrarAoVivo();
      rodada.push({ role: 'assistant', content: fim.conteudo }, { role: 'user', content: fim.chamadas.map((c, i) => resultados[i]?.erro ? { type: 'tool_result', tool_use_id: c.id, content: resultados[i].erro, is_error: true } : { type: 'tool_result', tool_use_id: c.id, content: resultados[i] }) });
      if (aoVivo.texto.trim()) aoVivo.texto += '\n';
    }
  } catch (e) {
    // parou no meio (Parar ou erro): o que já chegou fica, com uma nota curta. Sem nada escrito, vale o plano B, as regras
    if (controle.signal.aborted) nota = 'Parei aqui, como você pediu.';
    else if (semMarcas(aoVivo.texto).trim()) { console.error(e); nota = 'A resposta foi cortada no meio. Guardei o que já tinha chegado.'; }
    else throw e;
  }
  // a foto citada vira a foto da conversa; se ela não citou nenhuma, a da pergunta de agora fica com a primeira atividade
  for (const r of rascunhos) { r.fotosConversa = (r.fotos || []).map(n => fotosNum[Number(n) - 1]).filter(f => f && f.j >= 0); delete r.fotos; }
  const daPergunta = fotosNum.filter(f => f.em === conversa.at(-1)?.em && f.j >= 0);
  if (rascunhos.length && daPergunta.length && !rascunhos.some(r => r.fotosConversa.length)) rascunhos[0].fotosConversa = daPergunta;
  const texto = semMarcas(aoVivo.texto).trim();
  return { texto: texto || (nota ? 'Parei antes de responder. Quando quiser, é só perguntar de novo.' : 'Não consegui montar a resposta agora. Pergunta de novo?'), ...(nota && texto ? { nota } : {}),
    citados: marcasDe(aoVivo.texto), rascunhos, passos: aoVivo.passos, fontesWeb: [...fontes.values()], indicados, acoes: propostas,
    lembrar: lembrar.filter(l => !db.lembretes.some(x => semAcento(x.texto) === semAcento(l.texto))) };
}

// ---------- conversa com a Sindi ----------
// contato, conta de banco e ata têm resposta exata nas fichas: saem daqui mesmo, sem passar pela IA
function respostaReservada(q) {
  if (q.split(/\s+/).length > 10 || !/\bbanc|\bpix\b|agencia|\bcnpj\b|telefone|contato|whats|\bata\b/.test(semAcento(q))) return null;
  const r = responderSindi(q); return ['Ficha do condomínio', 'Fornecedores', 'Documentos'].includes(r.fonte) ? r : null;
}
const soTexto = html => new DOMParser().parseFromString(html.replace(/<(br|li|p)\b/g, '\n<$1'), 'text/html').body.textContent.trim();
async function responder(q, conversa, porVoz) {
  if (!ia.ligada) return { ...responderSindi(q), ...(conversa.at(-1)?.arquivos ? { nota: 'Ainda não consigo ler arquivos aqui: a IA está desligada.' } : {}) };
  const pronta = respostaReservada(q); if (pronta) return pronta;
  const lembrar = pedidoDeLembrar(q); if (lembrar) return lembrar;
  const dia = !/pauta/.test(semAcento(q)) && q.split(/\s+/).length <= 14 && agendaNaConversa(semAcento(q)); if (dia) return dia;
  try { return await conversarComIA(conversa, porVoz); }
  catch (e) { console.error(e); return { ...responderSindi(q), nota: motivoIA(e) + ' Por enquanto, respondi do jeito simples.' }; }
}
let sindiPensando = false;
let textoVivo = ''; // o texto da última resposta como chegou, sem os códigos: a voz (voz.js) fala o que ainda faltava dele
// manda a pergunta e devolve a resposta, que também vai para a conversa (a voz, em voz.js, lê essa resposta)
async function enviarSindi(q, porVoz) {
  if (!q || sindiPensando) return null;
  const conversa = db.conversaSindi; // se a pessoa começar outra conversa enquanto espera, a resposta fica nesta
  const minha = { de: 'eu', texto: q, em: new Date().toISOString() }; pegarAnexos(minha); conversa.push(minha); salvar();
  if (document.body.dataset.rota === 'home' && !$('#painelMsgs')) render(); // no Painel, a primeira pergunta abre a conversa em tela cheia
  sindiPensando = true; desenharSindi(); sindiHumor(sindiSente(q) === 'tristinha' ? 'tristinha' : 'pensando');
  const [r] = await Promise.all([responder(q, conversa, porVoz), new Promise(ok => setTimeout(ok, 650))]);
  const m = { de: 'ia', ...r, em: new Date().toISOString() };
  textoVivo = aoVivo ? semMarcas(aoVivo.texto) : ''; sindiPensando = false; aoVivo = null; controleIA = null;
  conversa.push(m); salvar(); desenharSindi(); if (!voz.ativa) sindiReage(q, m);
  return m;
}
acoes.sindiEnviar = () => { const q = $('#sindiTexto').value.trim() || (anexosSindi.length ? 'O que tem neste arquivo?' : ''); if (!q || sindiPensando) return; $('#sindiTexto').value = ''; return enviarSindi(q); };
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
  if (m.texto === undefined) return `${m.html}${lembretesDaFala(m, i)}${nota}`;
  const achados = (m.citados || []).map(c => { const cod = c.replace(/[[\]]/g, ''), [col, id] = cod.includes('/') ? cod.split('/') : [forn(cod) ? 'fornecedores' : 'condominios', cod], x = CITADOS[col] && db[col]?.find?.(y => y.id === id); return x && { col, x }; }).filter(Boolean);
  const contatos = achados.filter(a => a.col === 'fornecedores').map(({ x }) => `<div class="contato-sindi"><b>${esc(x.nome)}</b><br>${[x.contato, x.celular, x.email].filter(Boolean).map(esc).join(' · ') || 'Ainda sem contato.'}</div>`).join('');
  // os registros que a resposta cita viram links logo abaixo dela (o fornecedor já aparece no cartão de contato)
  const vistos = new Set(), links = achados.filter(a => a.col !== 'fornecedores').map(({ col, x }) => { try { return CITADOS[col](x); } catch (_) { return null; } })
    .filter(l => l && l[1] && !vistos.has(l.join('|')) && vistos.add(l.join('|')));
  const linksHtml = links.length ? `<div class="fontes-web">Veja: ${links.map(([h, t]) => `<a href="${esc(h)}">${esc(t)}</a>`).join(' · ')}</div>` : '';
  const prontas = (m.rascunhos || []).map((r, j) => `<div class="rascunho-sindi"><b>${esc(r.assunto)}</b><div class="small">${[r.predio && nomeCondo(r.predio), r.prioridade, r.prazo && `prazo ${fmt(r.prazo)}`].filter(Boolean).map(esc).join(' · ')}</div>${r.agora ? `<p class="small">${esc(r.agora)}</p>` : ''}
    ${r.ativ ? (ativ(r.ativ) ? `<a href="#/atividade/${r.ativ}">Cadastrada: #${ativ(r.ativ).num}</a>` : '<span class="small">Já foi cadastrada.</span>') : `<button class="btn sm" data-act="conferirRascunho" data-arg="${i}|${j}">Conferir e cadastrar</button>`}</div>`).join('');
  const indicados = (m.indicados || []).map((x, j) => cartaoIndicado(x, i, j)).join(''), propostas = (m.acoes || []).map((x, j) => cartaoAcao(x, i, j)).join('');
  return `${passosHtml(m.passos || [], m.fontesWeb)}${textoFormatado(m.texto)}${linksHtml}${propostas}${indicados}${contatos}${prontas}${lembretesDaFala(m, i)}${nota}`;
}
// a foto mandada na conversa vai junto para a atividade: ela só existe enquanto a página está aberta (ia-anexos.js),
// então aqui é guardada de verdade, como as fotos da Nova atividade. Se a pessoa desistir, sai sozinha (soltarFotos)
const guardandoRascunho = new Set();
acoes.conferirRascunho = async arg => {
  const [i, j] = arg.split('|').map(Number), r = db.conversaSindi[i]?.rascunhos?.[j]; if (!r || guardandoRascunho.has(r)) return;
  guardandoRascunho.add(r);
  const fotos = []; let perdidas = 0;
  try {
    for (const f of (r.fotosConversa || []).slice(0, MAX_FOTOS_NOVA)) {
      const a = anexosDaFala.get(f.em)?.[f.j]; if (!a) { perdidas++; continue; }
      const ref = await guardarUm(new File([Uint8Array.from(atob(a.dados), c => c.charCodeAt(0))], a.nome || 'foto.jpg', { type: a.tipo }), true);
      if (ref) fotos.push(ref);
    }
  } finally { guardandoRascunho.delete(r); }
  conferirNova([{ ...doRascunho(r), fotos, aoCadastrar: a => { r.ativ = a.id; } }]);
  pedidoNovo.fotos.push(...fotos);
  if (perdidas) toast(perdidas === 1 ? 'A foto da conversa não ficou guardada depois que a página recarregou. Você pode pôr na atividade depois.' : 'As fotos da conversa não ficaram guardadas depois que a página recarregou. Você pode pôr na atividade depois.');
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
  return `<div class="row mb"><p class="muted cresce sem-margem">O que a equipe me pediu para lembrar. Uso só na conversa com a equipe; nada daqui vai para os moradores. Para incluir, diga na conversa “lembra que…”.</p><button class="btn" data-act="novoLembrete">+ Lembrete</button></div>`
    + tabela([{ t: 'Lembrete', f: l => esc(l.texto) }, { t: 'Vale para', f: l => esc(l.condoId ? nomeCondo(l.condoId) : 'Todos os prédios') }, { t: 'Guardado', f: l => `<span class="small">${fmt(iso(l.em))} · ${esc(nomeUser(l.autor))}</span>` }, { t: '', f: l => `<button class="btn sm" data-act="tirarLembrete" data-arg="${l.id}">Tirar</button>` }],
      db.lembretes, { attrs: l => `data-act="editarLembrete" data-arg="${l.id}"`, vazio: 'Nenhum lembrete ainda. Na conversa, diga “lembra que…” e eu guardo.' });
}

// ---------- preferências ----------
const PRIVACIDADE_IA = 'Com a IA ligada, o que você escreve, as fotos e os dados dos prédios passam pela Anthropic, a empresa da IA. Isso inclui nomes da ficha, como os do conselho, e números de unidade. Telefone, e-mail, CPF e conta de banco das fichas não vão.';
function cartaoIA() {
  return `<div class="card mt"><b>IA da Sindi</b><p class="small muted">${!ESPACO ? 'Na demonstração eu trabalho por regras. A IA funciona no espaço da equipe.'
    : ia.ligada ? `Ligada. Hoje já usei ${ia.usadas} de ${planoGratis() ? Math.min(ia.limite, LIMITES_GRATIS.iaPedidos) : ia.limite} pedidos. ${PRIVACIDADE_IA}` : ia.semResposta ? 'Agora não consegui me conectar. Enquanto isso, eu trabalho por regras.' : 'Ainda desligada: falta a chave no servidor. Enquanto isso, eu trabalho por regras.'}</p></div>`;
}
