// Agenda do síndico: reuniões, assembleias, cafés e vistorias de todos os prédios num calendário só.
// db.eventos guarda um registro por compromisso: tipo, prédio (vazio quando é de todos), nome, dia, horário, local e observação (na reunião de conselho, na assembleia e no café, são as pautas).

// cada tipo tem a sua cor, da paleta da marca. O laranja (calêndula) e o amarelo (camomila) entraram na paleta a pedido de Willian, em 17/12/2026
const COMPROMISSOS = { 'Reunião de conselho': 'calendula', Assembleia: 'camomila', 'Café com síndico': 'ceu', Vistoria: 'salvia', Outro: 'nuvem' };
const nomeDaObs = tipo => ['Reunião de conselho', 'Assembleia', 'Café com síndico'].includes(tipo) ? 'Pautas' : 'Observação';
const CAMPOS_COMPROMISSO = [{ k: 'tipo', rotulo: 'O que é', tipo: 'opcao', opcoes: Object.keys(COMPROMISSOS), obrig: true, inteiro: true },
  { k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: () => [{ v: '', t: 'Nenhum em especial' }, ...optCondos()], semVazio: true }, { k: 'titulo', rotulo: 'Nome, se quiser outro', dica: 'Ex.: Assembleia de eleição' },
  { k: 'data', rotulo: 'Dia', tipo: 'date', obrig: true }, { k: 'local', rotulo: 'Onde', dica: 'Ex.: Salão de festas' }, { k: 'hora', rotulo: 'Começa às', tipo: 'time' }, { k: 'fim', rotulo: 'Termina às', tipo: 'time' },
  { k: 'obs', rotulo: 'Pautas ou observação', inteiro: true, desenhar: (v, d) => `<label class="f"><span id="nomeDaObs">${nomeDaObs(d.tipo)}</span><textarea name="obs">${esc(v)}</textarea></label>` }];
// o nome do campo acompanha o tipo escolhido
document.addEventListener('change', e => { if (e.target.name === 'tipo' && $('#nomeDaObs')) $('#nomeDaObs').textContent = nomeDaObs(e.target.value); });
const compromisso = id => db.eventos.find(e => e.id === id);
const horarioDe = e => e.hora ? e.hora + (e.fim ? ' às ' + e.fim : '') : 'Dia todo';
let mesAgenda = ''; // vazio é o mês de hoje

rotas.agenda = () => {
  const mes = mesAgenda || mesDe(hojeIso()), primeiro = mes + '-01', ultimo = somaDias(somaMeses(primeiro, 1), -1);
  const recuo = s => (dataDe(s).getDay() + 6) % 7; // a semana começa na segunda
  const ini = somaDias(primeiro, -recuo(primeiro)), fim = somaDias(ultimo, 6 - recuo(ultimo)), porDia = {};
  for (const e of doCondo(db.eventos).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''))) (porDia[e.data] = porDia[e.data] || []).push(e);
  const evento = e => `<button class="ev cor-${COMPROMISSOS[e.tipo] || 'nuvem'} ${e.data < hojeIso() ? 'passou' : ''}" data-act="verCompromisso" data-arg="${e.id}" title="${esc([e.titulo, e.condoId && nomeCondo(e.condoId)].filter(Boolean).join(' · '))}"><b>${esc(e.titulo)}</b>${e.condoId ? `<span>${esc(nomeCondo(e.condoId))}</span>` : ''}<span>${horarioDe(e)}</span></button>`;
  const dias = []; for (let s = ini; s <= fim; s = somaDias(s, 1)) {
    const d = dataDe(s), classes = [mesDe(s) !== mes && 'fora', s === hojeIso() && 'hoje', [0, 6].includes(d.getDay()) && 'folga'].filter(Boolean).join(' ');
    dias.push(`<div class="d ${classes}" data-act="novoCompromisso" data-arg="${s}"><button class="num" data-sem="${DIAS_SEMANA[d.getDay()]}" data-act="novoCompromisso" data-arg="${s}" aria-label="Marcar em ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}">${d.getDate()}</button>${(porDia[s] || []).map(evento).join('')}</div>`);
  }
  return `<div class="row"><div><h1>Agenda do síndico</h1><p class="sub">Os compromissos de ${db.ui.condo ? 'um prédio só' : 'todos os prédios'}. Toque num dia ou em + Compromisso para marcar.</p></div><span class="spacer"></span><button class="btn" data-go="#/dia">Meu dia</button><button class="btn pri" data-act="novoCompromisso">+ Compromisso</button></div>
  <div class="row mb"><button class="btn sm" data-act="mesAgenda" data-arg="-1" aria-label="Mês anterior">${ic('voltar', 16)}</button><b class="mes-agenda" role="status">${nomeMes(mes)}</b><button class="btn sm" data-act="mesAgenda" data-arg="1" aria-label="Próximo mês">${ic('avancar', 16)}</button><button class="btn sm" data-act="mesAgenda" data-arg="0">Hoje</button></div>
  <div class="cal agenda">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(x => `<div class="h">${x}</div>`).join('')}${dias.join('')}</div>
  <div class="row mt legenda" role="group" aria-label="Marcar por tipo">${Object.entries(COMPROMISSOS).map(([t, cor]) => `<button class="btn sm" data-act="novoCompromisso" data-arg="|${t}"><i class="cor-${cor}"></i>${t}</button>`).join('')}</div>`;
};
acoes.mesAgenda = n => { mesAgenda = n === '0' ? '' : mesDe(somaMeses((mesAgenda || mesDe(hojeIso())) + '-01', Number(n))); render(); };

// confere e guarda; falso deixa o formulário aberto
function guardarCompromisso(d, e) {
  const mudou = e && e.condoId && ['data', 'hora', 'fim', 'local'].some(k => (d[k] || '') !== (e[k] || ''));
  const aviso = d.tipo === 'Outro' && !d.titulo ? 'Dê um nome para eu saber o que é.' : d.fim && !d.hora ? 'Falta a hora em que começa.' : d.fim && d.fim <= d.hora ? 'O fim ficou antes do começo.' : '';
  if (aviso) { toast(aviso); return false; }
  d.titulo = d.titulo || d.tipo; mesAgenda = mesDe(d.data);
  if (e) { Object.assign(e, d); if (mudou && e.data >= hojeIso()) setTimeout(() => avisarGerencia(e, 'remarcado'), 60); } // remarcou: a gerência precisa saber
  else { const id = uid('g'); db.eventos.push({ id, ...d }); if (d.condoId && PEDE_PAUTA.includes(d.tipo)) setTimeout(() => acoes.mandarGerencia(id), 60); } // 60: conselho, assembleia e café abrem o e-mail sozinhos; o resto manda pelo botão
  toast(`Anotei: ${d.titulo}, ${fmt(d.data)}${d.hora ? ' às ' + d.hora : ''}.`);
}
acoes.novoCompromisso = arg => { const [data, tipo] = (arg || '').split('|'); formulario({ titulo: 'Novo compromisso', campos: CAMPOS_COMPROMISSO, largo: true, valores: { data: data || hojeIso(), tipo, condoId: db.ui.condo }, aoSalvar: d => guardarCompromisso(d) }); };
acoes.editarCompromisso = id => { const e = compromisso(id); formulario({ titulo: 'Editar compromisso', historico: 'eventos|' + id, campos: CAMPOS_COMPROMISSO, largo: true, valores: { ...e, titulo: e.titulo === e.tipo ? '' : e.titulo }, aoSalvar: d => guardarCompromisso(d, compromisso(id)) }); };
acoes.verCompromisso = id => {
  const e = compromisso(id), info = (t, v) => v ? `<div><b>${t}</b>${esc(v)}</div>` : '';
  abrirModal({ titulo: e.titulo, corpo: `<div class="info duas">${info('O que é', e.tipo)}${info('Condomínio', e.condoId && nomeCondo(e.condoId))}${info('Dia', dataDe(e.data).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}${info('Horário', horarioDe(e))}${info('Onde', e.local)}</div>${e.obs ? `<h3 class="mt">${nomeDaObs(e.tipo)}</h3><p class="quebra-linhas">${esc(e.obs)}</p>` : ''}${e.condoId ? `<button class="btn mt" data-act="mandarGerencia" data-arg="${id}">Mandar para a gerência</button>` : ''}`,
    rodape: `<button class="btn danger esquerda" data-act="excluirCompromisso" data-arg="${id}">Excluir</button><button class="btn" data-fechar>Fechar</button><button class="btn pri" data-act="editarCompromisso" data-arg="${id}">Editar</button>` });
};
acoes.excluirCompromisso = id => { const e = compromisso(id); db.eventos = db.eventos.filter(x => x.id !== id); salvar(); fecharModal(); render(); toast(`${e.titulo} saiu da agenda.`, { desfazer: () => { db.eventos.push(e); } });
  if (e.condoId && e.data >= hojeIso()) setTimeout(() => avisarGerencia(e, 'cancelado'), 60); }; // cancelou: a gerência também

// ---------- mandar para a gerência: o e-mail abre pronto, com o endereço que está na ficha do prédio ----------
const gerentesDe = c => (c.setores || []).filter(x => /^geren/.test(semAcento(x.cargo || '')));
function recadoGerencia(e, nome, motivo) {
  return [`Olá${nome ? ', ' + nome.split(' ')[0] : ''}!`, motivo === 'cancelado' ? 'O compromisso abaixo foi cancelado:' : motivo === 'remarcado' ? 'O compromisso mudou. Fica assim:' : 'Segue o compromisso marcado:',
    [`Condomínio: ${nomeCondo(e.condoId)}`, `O que é: ${e.titulo}${e.tipo !== 'Outro' && !semAcento(e.titulo).includes(semAcento(e.tipo)) ? ` (${e.tipo.toLowerCase()})` : ''}`, `Dia: ${dataDe(e.data).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`, `Horário: ${e.hora ? horarioDe(e) : 'a confirmar'}`, e.local && `Onde: ${e.local}`].filter(Boolean).join('\n'),
    e.obs && `${nomeDaObs(e.tipo)}:\n${e.obs}`, ['Atenciosamente,', db.usuarios.find(u => u.id === db.ui.userId)?.nome].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
}
acoes.mandarGerencia = id => avisarGerencia(compromisso(id));
function avisarGerencia(e, motivo) {
  const c = condo(e.condoId); if (!c) return;
  const G = gerentesDe(c), com = G.filter(x => x.email), nome = com.length === 1 ? com[0].nome : '';
  janelaEmail({ titulo: motivo === 'cancelado' ? 'Avisar a gerência do cancelamento' : motivo === 'remarcado' ? 'Avisar a gerência da mudança' : 'Mandar para a gerência', assunto: `${motivo === 'cancelado' ? 'Cancelado: ' : motivo === 'remarcado' ? 'Mudou: ' : ''}${e.titulo} · ${c.nome} · ${fmt(e.data)}`, texto: recadoGerencia(e, nome, motivo),
    para: [{ rotulo: 'E-mail da gerência', valor: com.flatMap(x => listaDeEmails(x.email)).join(', '), nota: com.length ? `Está na ficha do prédio${nome ? ', com ' + nome : ''}.` : 'Ainda não tenho. Escreva uma vez e eu guardo na ficha do prédio.',
      guardar: L => { if (G[0]) G[0].email = L; else (c.setores = c.setores || []).push({ id: uid('x'), cargo: 'Gerente', nome: '', email: L, telefone: '', acesso: 'Interno' }); } }] });
}

// ---------- meu dia: cada compromisso com a pauta, os documentos do prédio e o que está pendente lá ----------
// Vale sem a IA. Com a IA ligada, "Montar com a IA" leva o pedido para a conversa, onde ela lê os documentos marcados "Usar com a Sindi".
const PEDE_PAUTA = ['Reunião de conselho', 'Assembleia', 'Café com síndico'];
const QUANDO_DIA = { hoje: ['Hoje', 0, 0], amanha: ['Amanhã', 1, 1], semana: ['Próximos 7 dias', 0, 6] };
const compromissosEntre = (de, ate) => doCondo(db.eventos).filter(e => e.data >= de && e.data <= ate).sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
const semPauta = e => PEDE_PAUTA.includes(e.tipo) && !limpa(e.obs || '');
function pendenciasDe(cid) {
  const A = db.atividades.filter(a => a.condoId === cid && aberta(a)), decidir = A.filter(a => a.status === 'Aguardando assembleia');
  return { decidir, atrasadas: A.filter(a => atrasada(a) && !decidir.includes(a)), espera: semResposta(A), vencendo: vencimentos(cid).filter(v => v.falta <= 60).sort((a, b) => a.data.localeCompare(b.data)),
    orcamentos: db.orcamentos.filter(o => o.condoId === cid && !['Aprovado', 'Cancelado'].includes(o.status)) };
}
const docsDaReuniao = cid => db.documentos.filter(d => d.condoId === cid && (['Convenção', 'Regimento interno'].includes(d.tipo) || /^Ata /.test(d.tipo)));
// a pauta que eu sugiro, só com o que já está no sistema
function pautaSugerida(e) {
  const P = e.condoId ? pendenciasDe(e.condoId) : { decidir: [], orcamentos: [], vencendo: [], atrasadas: [] }, L = [];
  if (e.tipo === 'Assembleia' && e.condoId && docsDaReuniao(e.condoId).some(d => /^Ata /.test(d.tipo))) L.push('Leitura da ata anterior');
  if (e.tipo === 'Café com síndico') L.push('Ouvir os moradores: sugestões e reclamações');
  // a assembleia anual aprova as contas e o orçamento; com o mandato acabando (até 90 dias depois dela), elege o síndico (Código Civil, art. 1.350)
  const c = e.tipo === 'Assembleia' && e.condoId && condo(e.condoId), fimMandato = c?.mandato ? Math.round((dataDe(c.mandato) - dataDe(e.data)) / 86400000) : null;
  const eleicao = fimMandato !== null && fimMandato >= -30 && fimMandato <= 90;
  if (c && (eleicao || /\bago\b|ordinaria/.test(semAcento(e.titulo || '')))) L.push('Prestação de contas do síndico', 'Previsão orçamentária e valor da taxa para o próximo período');
  if (eleicao) L.push(`Eleição do síndico e do conselho (o mandato ${fimMandato < 0 ? 'acabou' : 'vai até'} ${fmt(c.mandato)})`);
  P.decidir.forEach(a => L.push(`${a.assunto} (aguarda decisão, #${a.num})`));
  P.orcamentos.forEach(o => L.push(`Orçamento #${o.num}: ${o.titulo}${o.propostas?.length ? `, ${conta(o.propostas.length, 'proposta', 'propostas')}` : ''}`));
  P.vencendo.forEach(v => L.push(`${v.titulo}: ${v.falta < 0 ? 'venceu' : 'vence'} em ${fmt(v.data)}`));
  P.atrasadas.slice(0, 5).forEach(a => L.push(`Andamento: ${a.assunto} (#${a.num}, atrasada)`));
  L.push('Assuntos gerais');
  return L.map((t, i) => `${i + 1}. ${t}`).join('\n');
}
function cartaoPreparo(e, comDia) {
  const c = e.condoId && condo(e.condoId), P = c && pendenciasDe(c.id), docs = c ? docsDaReuniao(c.id) : [];
  const ultima = c && db.visitas.filter(v => v.condoId === c.id && v.saiuEm).sort((a, b) => b.chegouEm.localeCompare(a.chegouEm))[0];
  const grupo = (titulo, L, linha) => L.length ? `<li><b>${titulo}</b><ul>${L.slice(0, 5).map(x => `<li>${linha(x)}</li>`).join('')}${L.length > 5 ? `<li class="muted">e mais ${L.length - 5}</li>` : ''}</ul></li>` : '';
  const ativ = a => `<a href="#/atividade/${a.id}">#${a.num} ${esc(a.assunto)}</a>`;
  const pendente = c ? [grupo('Aguardando decisão', P.decidir, ativ), grupo('Orçamentos em aberto', P.orcamentos, o => `<a href="#/orcamento/${o.id}">#${o.num} ${esc(o.titulo)}</a> · ${esc(o.status)}`),
    grupo('Vence nos próximos 60 dias', P.vencendo, v => `${esc(v.titulo)} · ${v.falta < 0 ? 'venceu' : 'vence'} em ${fmt(v.data)}`), grupo('Atrasadas', P.atrasadas, ativ),
    P.espera.length ? `<li><b>${conta(P.espera.length, 'morador esperando', 'moradores esperando')} a primeira resposta</b></li>` : '',
    ultima ? `<li>Última visita: <a href="#/visita/${ultima.id}">${fmt(iso(ultima.chegouEm))}</a></li>` : ''].join('') : '';
  const pauta = !PEDE_PAUTA.includes(e.tipo) ? '' : semPauta(e)
    ? `<div class="aviso-pauta"><p><b>Ainda sem pauta.</b> Eu já separei o que está pendente no prédio para você começar.</p><div class="row"><button class="btn sm pri" data-act="montarPauta" data-arg="${e.id}">Montar a pauta</button>${ia.ligada && c ? `<button class="btn sm" data-act="pautaComIA" data-arg="${e.id}">Montar com a IA</button>` : ''}</div></div>`
    : `<h4>Pauta</h4><p class="pauta-texto">${esc(e.obs)}</p><button class="link" data-act="montarPauta" data-arg="${e.id}">Mexer na pauta</button>`;
  const leitura = !c ? '' : docs.length ? `<h4>Documentos do prédio</h4><ul class="docs-preparo">${docs.map(d => `<li>${esc(d.titulo)}${d.tipo !== d.titulo ? ` <span class="small muted">· ${esc(d.tipo)}</span>` : ''}${d.assistente && d.texto ? ' ' + tag('Eu já li', 'verde') : ''}${d.arquivoId ? ` <button class="link" data-act="abrirDoc" data-arg="${d.id}">Abrir</button>` : ''}</li>`).join('')}</ul>`
    : PEDE_PAUTA.includes(e.tipo) ? `<p class="small muted">Ainda não tenho a convenção, o regimento nem atas deste prédio. Se você guardar em <a href="#/documentos">Documentos</a> com “Usar com a Sindi”, eu uso para montar a pauta.</p>` : '';
  return `<section class="card mb preparo cor-${COMPROMISSOS[e.tipo] || 'nuvem'}"><div class="row"><div class="cresce encolhe"><div class="etiqueta">${comDia ? fmt(e.data) + ' · ' : ''}${esc(horarioDe(e))} · ${esc(e.tipo)}</div><h3 style="margin:2px 0">${esc(e.titulo)}</h3><div class="small muted">${[c && c.nome, e.local].filter(Boolean).map(esc).join(' · ') || 'Sem prédio marcado'}</div></div><button class="btn sm" data-act="verCompromisso" data-arg="${e.id}">Abrir</button></div>
    ${pauta}${e.tipo === 'Vistoria' && c ? `<div class="row mt"><button class="btn sm pri" data-act="chegar" data-arg="${c.id}">Começar a visita</button></div>` : ''}
    ${pendente ? `<h4>Para chegar preparado</h4><ul class="preparo-lista">${pendente}</ul>` : c ? '<p class="small muted">Nada pendente neste prédio. Fica tranquilo.</p>' : ''}${leitura}</section>`;
}
rotas.dia = (q = 'hoje') => {
  const [nome, a, b] = QUANDO_DIA[q] || QUANDO_DIA.hoje, L = compromissosEntre(somaDias(hojeIso(), a), somaDias(hojeIso(), b)), falta = L.filter(semPauta).length;
  const fala = !L.length ? 'Nada marcado. Dá para cuidar do que está pendente com calma.' : `${nome === 'Hoje' ? 'Hoje você tem' : nome === 'Amanhã' ? 'Amanhã você tem' : 'Nos próximos 7 dias você tem'} ${conta(L.length, 'compromisso', 'compromissos')}${L[0].hora && a === b ? `, o primeiro às ${L[0].hora}` : ''}.${falta ? ` ${falta === 1 ? 'Um ainda está' : falta + ' ainda estão'} sem pauta: eu já separei o que pode entrar.` : ''}`;
  return `<div class="row"><div><div class="etiqueta">${esc(new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}</div><h1>Meu dia</h1></div><span class="spacer"></span><button class="btn" data-go="#/agenda">Ver a agenda</button></div>
  <div class="fala-sindi mb"><img class="av" src="img/sindi-icone.png" alt="" style="width:36px;height:36px;border-radius:11px"><div class="msg ia">${fala}</div></div>
  ${avisosDoDia()}
  <div class="row mb" role="group" aria-label="Quando">${Object.entries(QUANDO_DIA).map(([k, [t]]) => `<button class="btn sm ${k === q || (!QUANDO_DIA[q] && k === 'hoje') ? 'on' : ''}" data-go="#/dia/${k}">${t}</button>`).join('')}</div>
  ${L.map(e => cartaoPreparo(e, a !== b)).join('') || `<div class="card vazio"><button class="btn pri" data-act="novoCompromisso">+ Compromisso</button></div>`}`;
};
// a pauta: abre com o que eu sugeri, a pessoa tira ou muda o que quiser
acoes.montarPauta = id => {
  const e = compromisso(id); if (!e) return toast('Esse compromisso não está mais na agenda.');
  abrirModal({ titulo: `Pauta: ${e.titulo}`, corpo: `${semPauta(e) ? '<p class="small muted sem-margem-topo">Eu juntei o que está pendente no prédio. Tire ou mude o que quiser.</p>' : ''}<label class="f"><span>Pauta</span><textarea id="ptTexto" rows="10">${esc(e.obs || pautaSugerida(e))}</textarea></label>${e.obs ? `<button type="button" class="link" id="ptSugerir">Trocar pelo que eu sugiro</button>` : ''}`,
    rodape: '<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnSalvar">Guardar a pauta</button>',
    aoAbrir: () => { if ($('#ptSugerir')) $('#ptSugerir').onclick = () => { $('#ptTexto').value = pautaSugerida(e); };
      $('#btnSalvar').onclick = () => { e.obs = $('#ptTexto').value.trim(); salvar(); fecharModal(); render(); toast(e.obs ? 'Pauta guardada.' : 'Tirei a pauta.'); }; } });
};
// com a IA: o pedido vai para a conversa, com o prédio certo escolhido para ela ver os documentos dele
acoes.pautaComIA = id => {
  const e = compromisso(id); if (db.ui.condo && db.ui.condo !== e.condoId) { db.ui.condo = e.condoId; salvar(); render(); }
  abrirSindi(); acoes.sindiSug(`Monte a pauta de ${e.titulo} do ${nomeCondo(e.condoId)}, ${fmt(e.data)}${e.hora ? ' às ' + e.hora : ''}. Use a convenção, o regimento, as atas e o que está pendente no prédio. Diga também o que eu devo levar.`);
};
// na conversa: "minha agenda", "o que tenho amanhã", "monta a pauta da reunião"
function agendaNaConversa(t) {
  if (!/agenda|compromisso|o que (eu )?tenho|meu dia|pauta|reunia|reunioes/.test(t)) return null;
  const q = /amanha/.test(t) ? 'amanha' : /semana|proxim/.test(t) ? 'semana' : 'hoje', [nome, a, b] = QUANDO_DIA[q], L = compromissosEntre(somaDias(hojeIso(), a), somaDias(hojeIso(), b));
  if (/pauta/.test(t)) {
    const e = L.find(x => PEDE_PAUTA.includes(x.tipo)) || compromissosEntre(hojeIso(), somaDias(hojeIso(), 30)).find(x => PEDE_PAUTA.includes(x.tipo));
    if (!e) return { html: 'Não achei reunião, assembleia nem café marcados nos próximos 30 dias. <button class="link" data-act="novoCompromisso">Marcar um</button>', fonte: 'Agenda' };
    return { html: `<b>Pauta para ${esc(e.titulo)}</b> <span class="small muted">· ${esc(nomeCondo(e.condoId))} · ${fmt(e.data)}</span><p class="pauta-texto">${esc(semPauta(e) ? pautaSugerida(e) : e.obs)}</p><button class="btn sm" data-act="montarPauta" data-arg="${e.id}">${semPauta(e) ? 'Conferir e guardar' : 'Mexer na pauta'}</button>`, fonte: semPauta(e) ? 'O que está pendente no prédio' : 'Agenda' };
  }
  const minhas = q === 'hoje' ? doCondo(db.atividades).filter(x => aberta(x) && x.responsavel === db.ui.userId && x.prazo && diasAte(x.prazo) <= 0).length : 0;
  const linha = e => `<li><b>${a !== b ? fmt(e.data) + ' · ' : ''}${esc(horarioDe(e))}</b> ${esc(e.titulo)}${e.condoId ? ` · ${esc(nomeCondo(e.condoId))}` : ''}${e.local ? ` · ${esc(e.local)}` : ''}${semPauta(e) ? ' ' + tag('sem pauta', 'laranja') : ''}</li>`;
  return { html: `<b>${nome}: ${L.length ? conta(L.length, 'compromisso', 'compromissos') : 'nada marcado'}</b>${L.length ? `<ul style="padding-left:18px;margin:6px 0">${L.map(linha).join('')}</ul><a href="#/dia/${q}">Ver o preparo de cada um</a>` : ''}${minhas ? `<p>E ${conta(minhas, 'atividade sua vence', 'atividades suas vencem')} hoje ou já ${minhas > 1 ? 'passaram' : 'passou'} do prazo. <a href="#/atividades/atrasadas">Ver</a></p>` : ''}`, fonte: 'Agenda' };
}
