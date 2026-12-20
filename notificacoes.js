// Notificações a moradores: rascunho, jurídico, envio, defesa e decisão.
// Três cuidados para ela valer e ser justa: citar a regra do regimento, juntar as provas e tratar todos igual.
// A regra citada fica aprendida: na próxima notificação da mesma infração no mesmo prédio, ela já vem escrita.
// Cada prédio pode ter as próprias regras (c.regrasNotif), lidas do regimento ou da convenção; sem elas, vale o padrão
// (db.config.regras). O que o regimento proíbe fica em regrasNotif.artigos e aparece como sugestão na notificação.
// Ao criar, a Sindi já procura a regra infringida: primeiro no que leu do regimento; com a IA ligada, no próprio documento.
// Envio: "Mandar para a administradora" abre o e-mail ao setor de notificações e infrações da ficha e leva a notificação
// para "Enviada ao morador". Ali ela espera o comprovante de recebimento, registrado à mão com o protocolo assinado;
// os prazos de defesa e de correção passam a contar do recebimento.
const SITUACOES = ['Rascunho', 'Com o jurídico', 'Para enviar', 'Enviada ao morador', 'Defesa recebida', 'Concluída'];
let abaNotif = 'Todas';
const corSit = s => ({ Rascunho: '', 'Com o jurídico': 'roxo', 'Para enviar': 'laranja', 'Enviada ao morador': 'azul', 'Defesa recebida': 'laranja', Concluída: 'verde' }[s]);
const notif = id => db.notificacoes.find(n => n.id === id);
const mesmo = (a, b) => semAcento(a).trim() === semAcento(b).trim();
// as outras da mesma infração neste prédio, dentro da janela: são a medida do tratamento igual
const regrasDe = cid => ({ ...db.config.regras, ...(condo(cid)?.regrasNotif || {}) });
const casosIguais = (condoId, infracao, menos) => db.notificacoes.filter(n => n.id !== menos && n.condoId === condoId && mesmo(n.infracao, infracao) && n.decisao !== 'Cancelada' && n.situacao !== 'Rascunho' && diasAte(n.dataFato) >= -regrasDe(condoId).janela).sort((a, b) => b.dataFato.localeCompare(a.dataFato));
// a etapa conta só as que já foram decididas e mantidas: a que ainda espera defesa não pesa contra o morador
function etapaSugerida(condoId, unidade, infracao, ignorarId) {
  const r = regrasDe(condoId), antes = casosIguais(condoId, infracao, ignorarId).filter(n => mesmo(n.unidade, unidade) && n.situacao === 'Concluída' && n.decisao === 'Mantida');
  return { etapa: r.escada[Math.min(antes.length, r.escada.length - 1)], reincidencias: antes.length };
}
const regraConhecida = (condoId, infracao) => db.notificacoes.filter(n => n.condoId === condoId && n.regra && mesmo(n.infracao, infracao)).sort((a, b) => b.num - a.num)[0]?.regra || '';
const regimentoDe = cid => db.documentos.find(d => d.condoId === cid && d.tipo === 'Regimento interno') || db.documentos.find(d => d.condoId === cid && d.tipo === 'Convenção');
const prazoNotif = (x, k) => x[k] ? `${fmt(x[k])}${x.situacao === 'Concluída' ? '' : ` (${faltam(x[k])})`}` : '';

rotas.notificacoes = () => {
  let L = doCondo(db.notificacoes);
  const n = s => L.filter(x => x.situacao === s).length;
  if (abaNotif !== 'Todas') L = L.filter(x => x.situacao === abaNotif);
  return `<div class="row"><div><h1>Notificações a moradores</h1><p class="sub">Com a regra, as provas e o mesmo tratamento para todos.</p></div><span class="spacer"></span>
    <button class="btn" data-act="regrasNotif">Regras de notificação</button><button class="btn pri" data-act="novaNotif">+ Nova notificação</button></div>
  ${abas([['Todas', 'Todas'], ...SITUACOES.map(s => [s, `${s} (${n(s)})`])], abaNotif, 'abaNotif')}
  ${tabela([{ t: '#', f: x => x.num }, { t: 'Infração', f: x => `<b>${esc(x.infracao)}</b><div class="small muted">${esc(nomeCondo(x.condoId))} · unidade ${esc(x.unidade)}</div>` }, { t: 'Etapa', f: x => tag(x.etapa, x.etapa === 'Multa' ? 'laranja' : '') }, { t: 'Situação', f: x => tag(x.situacao, corSit(x.situacao)) + (x.situacao === 'Enviada ao morador' && !x.recebidaEm ? '<div class="small muted">esperando o recebimento</div>' : '') }, { t: 'Data do fato', f: x => fmt(x.dataFato) }, { t: 'Corrigir até', f: x => x.corrigidoEm ? tag('Corrigido', 'verde') : fmt(x.prazoCorrigir) }, { t: 'Defesa até', f: x => fmt(x.prazoDefesa) }],
    L.sort((a, b) => b.num - a.num), { busca: 'notificação', attrs: x => `data-go="#/notificacao/${x.id}"` })}`;
};
acoes.abaNotif = a => { abaNotif = a; render(); };
acoes.novaNotif = () => formulario({ titulo: 'Nova notificação', textoSalvar: 'Criar rascunho', campos: [
  { k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true }, { k: 'unidade', rotulo: 'Unidade', obrig: true },
  { k: 'infracao', rotulo: 'Infração', obrig: true, dica: 'Ex.: Barulho após as 22h', sugestoes: () => [...new Set([...db.config.catalogo, ...db.notificacoes.map(n => n.infracao)])] }, { k: 'dataFato', rotulo: 'Data do fato', tipo: 'date', obrig: true },
  { k: 'provas', rotulo: 'O que aconteceu', tipo: 'textarea', inteiro: true, dica: 'Ex.: registro da portaria às 23h40. Isto fica só com a equipe.' }], largo: true, valores: { condoId: db.ui.condo, dataFato: hojeIso() },
  aoSalvar: d => {
    d.infracao = d.infracao[0].toUpperCase() + d.infracao.slice(1);
    const s = etapaSugerida(d.condoId, d.unidade, d.infracao), x = { id: uid('n'), num: Math.max(0, ...db.notificacoes.map(y => y.num)) + 1, ...d, regra: regraConhecida(d.condoId, d.infracao), etapa: s.etapa, situacao: 'Rascunho', prazoDefesa: '', prazoCorrigir: '', decisao: '' };
    const provavel = !x.regra && regraProvavel(x); if (provavel) Object.assign(x, { regra: provavel, regraDaSindi: true });
    db.notificacoes.push(x); setTimeout(() => { location.hash = '#/notificacao/' + x.id; if (!x.regra) procurarRegra(x.id); });
    toast(provavel ? 'Rascunho pronto. Achei no regimento a regra que combina. Confira.' : x.regra ? 'Rascunho pronto. Já pus a regra que você citou da outra vez.' : 'Rascunho pronto.');
  } });

rotas.notificacao = id => {
  const x = notif(id); if (!x) return '<h1>Notificação não encontrada</h1><p><a href="#/notificacoes">Ver todas</a></p>';
  depois(() => carregarFotos());
  const s = etapaSugerida(x.condoId, x.unidade, x.infracao, x.id), rascunho = x.situacao === 'Rascunho', casos = casosIguais(x.condoId, x.infracao, x.id), doc = regimentoDe(x.condoId);
  const passos = { Rascunho: [['juridico', 'Mandar para o jurídico', ''], ['paraEnviar', 'Aprovar para envio', 'pri']], 'Com o jurídico': [['voltar', 'Voltar ao rascunho', ''], ['paraEnviar', 'Jurídico aprovou', 'pri']], 'Para enviar': [['voltar', 'Voltar ao rascunho', ''], ['enviar', 'Já foi enviada', ''], ['administradora', 'Mandar para a administradora', 'pri']],
    'Enviada ao morador': [['semDefesa', 'Prazo acabou sem defesa', ''], ['defesa', 'Registrar defesa', 'pri']], 'Defesa recebida': [['cancelar', 'Cancelar (defesa aceita)', ''], ['manter', 'Manter a notificação', 'pri']], Concluída: [] }[x.situacao];
  const foiEnviada = ['Enviada ao morador', 'Defesa recebida', 'Concluída'].includes(x.situacao);
  if (x.situacao === 'Enviada ao morador' && !(x.recebidaEm && x.prazoDefesa && x.prazoDefesa < hojeIso())) passos.shift(); // o prazo só acaba depois de o morador receber
  return `<div class="row no-print"><button class="btn sm" data-go="#/notificacoes">← Notificações</button><span class="spacer"></span>${menuMais([botaoHistorico('notificacoes', x.id), ...(rascunho ? [`<button data-act="excluirNotif" data-arg="${x.id}">Excluir o rascunho</button>`] : [])], 'sm')}</div>
  <div class="mt no-print"><div class="etiqueta">Notificação #${x.num} · ${esc(nomeCondo(x.condoId))} · unidade ${esc(x.unidade)}</div><h1>${esc(x.infracao)}</h1><div class="row">${tag(x.situacao, corSit(x.situacao))}${tag(x.etapa)}${x.decisao ? tag('Decisão: ' + x.decisao, x.decisao === 'Mantida' ? 'laranja' : 'verde') : ''}${x.corrigidoEm ? tag('Corrigido em ' + fmt(x.corrigidoEm), 'verde') : ''}</div></div>
  <div class="grid mt tres-dois ficha-ativ"><div>
    <section class="card mb no-print"><h3>1. A regra</h3>${rascunho && procurandoRegra.has(x.id) ? '<p class="small muted ia-pensando">Estou procurando a regra no regimento…</p>' : ''}${rascunho && x.regraDaSindi && x.regra ? '<p class="small muted" style="margin:0 0 6px">Achei esta regra no regimento. Confira antes de mandar.</p>' : ''}${rascunho ? `<label class="f"><span>O que o regimento ou a convenção diz sobre isto</span><textarea id="notifRegra" data-chg="notifCampo" data-arg="${x.id}|regra" placeholder="Ex.: Art. 12 do Regimento Interno: silêncio das 22h às 8h.">${esc(x.regra || '')}</textarea></label>${sugestoesDeRegra(x)}${doc?.texto ? `<details class="small"><summary>Ver o que tenho do ${esc(doc.titulo.toLowerCase())}</summary><p style="white-space:pre-wrap">${esc(doc.texto)}</p></details>` : ''}<div class="row">${doc?.arquivoId ? `<button class="btn sm" data-act="abrirDoc" data-arg="${doc.id}">Abrir o ${esc(doc.titulo.toLowerCase())}</button>` : ''}${doc && ia.ligada && !procurandoRegra.has(x.id) ? `<button class="btn sm ia" data-act="procurarRegra" data-arg="${x.id}">Procurar a regra com a Sindi</button>` : ''}</div>` : `<p style="white-space:pre-wrap;margin:0">${esc(x.regra) || '<span class="muted">Nenhuma regra citada.</span>'}</p>`}</section>
    <section class="card mb no-print"><h3>2. As provas</h3>${rascunho ? `<label class="f"><span>O que aconteceu (só a equipe vê)</span><textarea data-chg="notifCampo" data-arg="${x.id}|provas">${esc(x.provas || '')}</textarea></label>` : `<p style="white-space:pre-wrap">${esc(x.provas) || '<span class="muted">Sem descrição.</span>'}</p>`}${fotosHtml(x, 'prova')}${rascunho ? `<button class="btn sm" data-act="ckFoto" data-arg="${x.id}|prova">+ Foto</button><p class="small muted" style="margin:8px 0 0">As fotos vão junto no documento. Cuidado para não aparecer quem reclamou.</p>` : ''}</section>
    <section class="card mb no-print"><h3>3. O mesmo tratamento para todos</h3>
      <p>${s.reincidencias ? `É a ${s.reincidencias + 1}ª vez desta unidade` : 'É a primeira vez desta unidade'} nos últimos ${regrasDe(x.condoId).janela} dias. O passo do prédio é <b>${esc(s.etapa)}</b>.</p>
      ${rascunho ? `<label class="f"><span>Etapa</span><select data-chg="notifCampo" data-arg="${x.id}|etapa">${[...new Set([...regrasDe(x.condoId).escada, x.etapa])].map(e => `<option ${e === x.etapa ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label>${x.etapa === 'Multa' ? `<label class="f"><span>Valor da multa (R$)</span><input type="number" min="0" step="any" data-chg="notifCampo" data-arg="${x.id}|valor" value="${x.valor || ''}"></label>` : ''}` : ''}
      ${x.etapa !== s.etapa && !foiEnviada || x.motivoEtapa ? `<div class="card chama"><b>Aqui o passo é outro: ${esc(x.etapa)}.</b>${rascunho ? `<label class="f" style="margin-top:8px"><span>Por que tratar diferente?</span><textarea data-chg="notifCampo" data-arg="${x.id}|motivoEtapa" placeholder="Ex.: houve dano à área comum.">${esc(x.motivoEtapa || '')}</textarea></label>` : `<p class="small" style="margin:6px 0 0">${esc(x.motivoEtapa || 'Sem motivo escrito.')}</p>`}</div>` : ''}
      ${casos.length ? `<p class="small muted" style="margin:12px 0 0">Nesta mesma infração, neste prédio:</p>${casos.slice(0, 8).map(n => `<div class="fileira row small"><div><a href="#/notificacao/${n.id}">Unidade ${esc(n.unidade)}</a> · ${fmt(n.dataFato)}</div><span>${esc(n.etapa)}${n.decisao ? ', ' + esc(n.decisao.toLowerCase()) : ''}</span></div>`).join('')}` : '<p class="small muted" style="margin:0">Nenhuma outra unidade foi notificada por isto neste prédio.</p>'}</section>
    ${x.defesa ? `<section class="card mb no-print"><h3>Defesa do morador</h3><p style="white-space:pre-wrap;margin:0">${esc(x.defesa)}</p></section>` : ''}
  </div><div>
    ${passos.length ? `<div class="acao-principal no-print row mb">${passos.map(([k, t, cor]) => `<button class="btn ${cor}" data-act="passoNotif" data-arg="${x.id}|${k}">${t}</button>`).join('')}</div>` : ''}
    ${foiEnviada ? `<section class="card mb no-print"><h3>Prazos</h3><div class="fileira row"><div>Corrigir até</div><span>${x.corrigidoEm ? 'corrigido em ' + fmt(x.corrigidoEm) : prazoNotif(x, 'prazoCorrigir') || '—'}</span></div><div class="fileira row"><div>Defesa até</div><span>${prazoNotif(x, 'prazoDefesa') || '—'}</span></div>${x.corrigidoEm ? '' : `<button class="btn sm mt" data-act="passoNotif" data-arg="${x.id}|corrigiu">O morador corrigiu</button>`}${x.recebidaEm ? '<p class="small muted" style="margin:8px 0 0">Os prazos contam do dia em que o morador recebeu.</p>' : ''}</section>
      <section class="card mb no-print"><h3>Recebimento do morador</h3>${x.recebidaEm ? `<p style="margin:0">Recebida em <b>${fmt(x.recebidaEm)}</b>.</p>${anexosHtml(x, 'recebimento')}<button class="link" data-act="passoNotif" data-arg="${x.id}|recebimento">Mudar</button>`
        : `<p class="small muted" style="margin:0 0 10px">Esperando o comprovante de recebimento, que a administradora devolve por e-mail.</p><button class="btn sm pri" data-act="passoNotif" data-arg="${x.id}|recebimento">Registrar recebimento</button>`}</section>` : ''}
    <section class="card doc-notif"><div class="etiqueta no-print">${foiEnviada ? 'O documento' : 'Como o documento vai ficar'}</div><div class="texto" style="white-space:pre-wrap">${esc(textoNotificacao(x))}</div>${fotosHtml(x, 'prova')}</section>
    <div class="row mt no-print"><button class="btn sm" data-act="copiarNotif" data-arg="${x.id}">${ic('copiar', 15)} Copiar o texto</button><button class="btn sm" data-act="imprimirResumo">Imprimir ou salvar em PDF</button><button class="btn sm" data-act="mandarNotif" data-arg="${x.id}">Mandar por e-mail</button></div>
  </div></div>`;
};
const QUEM_JULGA = { Conselho: 'pelo conselho', Síndico: 'pelo síndico', Assembleia: 'pela assembleia' };
function textoNotificacao(x) {
  const r = regrasDe(x.condoId), n = fotosDe(x, 'prova').length, ate = (data, dias) => data ? `até ${fmt(data)}` : `em até ${dias} dias úteis`;
  return [`${nomeCondo(x.condoId)}\n${db.empresa.nome}`, `À unidade ${x.unidade}`, `Em ${fmt(x.dataFato)}, registramos: ${x.infracao}.${n ? ` ${n === 1 ? 'A foto segue' : 'As fotos seguem'} neste documento.` : ''}`,
    x.regra ? `O que diz a regra do condomínio:\n${x.regra}` : 'Isto está em desacordo com o Regimento Interno e a Convenção do condomínio.',
    `Etapa: ${x.etapa}.${x.etapa === 'Multa' ? x.valor ? ` Valor: ${brl(x.valor)}.` : r.multa ? ` Valor: ${r.multa}, como diz o regimento.` : '' : ''}\nAs etapas são as mesmas para todas as unidades: ${r.escada.map((e, i) => `${i + 1}ª vez, ${e.toLowerCase()}`).join('; ')}.`,
    `Pedimos que a situação seja corrigida ${ate(x.prazoCorrigir, r.prazoRegularizar)}.\nSe quiser se defender, escreva para a administração ${ate(x.prazoDefesa, r.prazoDefesa)}. A defesa será julgada ${QUEM_JULGA[r.julga] || 'pelo condomínio'}.`, 'Atenciosamente,\nAdministração'].join('\n\n');
}
acoes.notifCampo = (arg, el) => { const [id, k] = arg.split('|'), x = notif(id); x[k] = k === 'valor' ? Number(el.value || 0) : el.value.trim(); if (k === 'regra') delete x.regraDaSindi; if (k === 'etapa' && x.etapa === etapaSugerida(x.condoId, x.unidade, x.infracao, x.id).etapa) delete x.motivoEtapa; salvar();
  if (k === 'etapa') render(); else $('.doc-notif .texto').textContent = textoNotificacao(x); // sem redesenhar a tela: a pessoa pode estar indo tocar num botão
};
acoes.copiarNotif = id => copiar(textoNotificacao(notif(id)), 'Texto copiado. Agora é só colar.');
acoes.excluirNotif = id => { const x = notif(id); db.notificacoes = db.notificacoes.filter(n => n !== x); salvar(); location.hash = '#/notificacoes'; toast('Rascunho excluído.', { desfazer: () => db.notificacoes.push(x) }); };
acoes.passoNotif = arg => {
  const [id, k] = arg.split('|'), x = notif(id), r = regrasDe(x.condoId), ir = s => { x.situacao = s; salvar(); render(); toast('Notificação: ' + s.toLowerCase() + '.'); };
  if (k === 'voltar') return ir('Rascunho');
  if (k === 'juridico') return acoes.mandarNotif(id + '|juridico'); // a situação muda quando o e-mail sai
  if (k === 'paraEnviar') {
    const falta = [!x.regra && 'a regra do regimento', !x.provas && !fotosDe(x, 'prova').length && 'alguma prova', x.etapa !== etapaSugerida(x.condoId, x.unidade, x.infracao, x.id).etapa && !x.motivoEtapa && 'o motivo de tratar esta unidade diferente'].filter(Boolean);
    return falta.length ? confirmar(`Falta ${juntar(falta)}. Sem isso, fica mais fácil o morador contestar. Quer aprovar assim mesmo?`, () => { x.situacao = 'Para enviar'; }, 'Aprovar assim mesmo') : ir('Para enviar');
  }
  if (k === 'enviar') { marcarEnviada(x); return ir('Enviada ao morador'); }
  if (k === 'administradora') return acoes.mandarNotif(id + '|envio');
  if (k === 'recebimento') return registrarRecebimento(x);
  if (k === 'corrigiu') { x.corrigidoEm = hojeIso(); salvar(); render(); return toast('Anotei que o morador corrigiu.', { desfazer: () => { delete x.corrigidoEm; } }); }
  if (k === 'defesa') return formulario({ titulo: 'Registrar defesa', campos: [{ k: 'defesa', rotulo: 'O que o morador alegou?', tipo: 'textarea', obrig: true }], valores: x, aoSalvar: d => { x.defesa = d.defesa; x.situacao = 'Defesa recebida'; toast(`Defesa registrada. Quem julga: ${r.julga}.`); } });
  Object.assign(x, { decisao: k === 'cancelar' ? 'Cancelada' : 'Mantida', decididaEm: hojeIso(), decididaPor: db.ui.userId, semDefesa: k === 'semDefesa' || undefined });
  ir('Concluída'); setTimeout(() => acoes.mandarNotif(id + '|decisao'), 60); // o morador precisa saber da decisão
};
// mandada: os prazos começam a contar hoje; quando o recebimento chega, contam do dia em que o morador recebeu
function marcarEnviada(x) {
  const r = regrasDe(x.condoId); x.situacao = 'Enviada ao morador';
  x.prazoDefesa = somaDiasUteis(hojeIso(), r.prazoDefesa); x.prazoCorrigir = somaDiasUteis(hojeIso(), r.prazoRegularizar); x.enviadaEm = hojeIso();
  db.envios.unshift({ id: uid('m'), quando: new Date().toISOString(), gatilho: 'Notificação ao morador', para: 'Unidade ' + x.unidade, texto: `${x.etapa}: ${x.infracao}`, condoId: x.condoId });
}
// o comprovante que a administradora devolve: o dia em que o morador recebeu e o protocolo assinado
function registrarRecebimento(x) {
  const r = regrasDe(x.condoId), lista = () => anexosHtml(x, 'recebimento', true);
  abrirModal({ titulo: 'Recebimento do morador', corpo: `<label class="f"><span>Dia em que o morador recebeu *</span><input type="date" id="rcDia" value="${x.recebidaEm || hojeIso()}" min="${x.enviadaEm || ''}" max="${hojeIso()}"></label>
    <div class="f"><span>Protocolo de recebimento assinado</span><div id="finAnexos">${lista()}</div><button type="button" class="btn sm" id="rcAnexar">${ic('pasta', 16)} Anexar o protocolo (PDF ou foto)</button></div>
    <p class="small muted">Os prazos de defesa (${r.prazoDefesa} dias úteis) e de correção (${r.prazoRegularizar} dias úteis) passam a contar deste dia.</p>`,
    rodape: '<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnSalvar">Guardar</button>',
    aoAbrir: bg => {
      $('#rcAnexar').onclick = () => anexar(ref => { x['foto_' + ref.arquivoId] = { ...ref, item: 'recebimento', em: new Date().toISOString() }; toast('Protocolo guardado.'); setTimeout(() => { const el = $('#finAnexos', bg); if (el) { el.innerHTML = lista(); carregarFotos(el); } }); });
      $('#btnSalvar').onclick = () => {
        const dia = $('#rcDia').value; if (!dia || dia > hojeIso()) return toast('Confere o dia do recebimento?');
        Object.assign(x, { recebidaEm: dia, prazoDefesa: somaDiasUteis(dia, r.prazoDefesa), prazoCorrigir: somaDiasUteis(dia, r.prazoRegularizar) });
        salvar(); fecharModal(); render(); toast(`Anotei. A defesa vai até ${fmt(x.prazoDefesa)}.`);
      };
    } });
}

// a regra que a Sindi acha sozinha: a do que ela leu do regimento que mais combina com a infração e o relato
function regraProvavel(x) {
  const A = regrasDe(x.condoId).artigos || [], palavras = semAcento(`${x.infracao} ${x.provas || ''}`).toLowerCase().match(/[a-z]{4,}/g) || [];
  const L = A.map(t => ({ t, n: new Set(palavras.filter(p => semAcento(t).toLowerCase().includes(p.slice(0, 5)))).size })).filter(a => a.n >= 1).sort((a, b) => b.n - a.n);
  return L.length && (L.length === 1 || L[0].n > L[1].n) ? L[0].t : '';
}
// com a IA ligada, ela lê o regimento ou a convenção do prédio e cita o artigo
const procurandoRegra = new Set();
async function procurarRegra(id, pediu) {
  const x = notif(id), c = x && condo(x.condoId); if (!c || x.situacao !== 'Rascunho') return;
  if (!ia.ligada) return pediu && toast('Para procurar no regimento, a IA precisa estar ligada.');
  const { docs, arquivos: A } = await lerDocsParaManual(c);
  if (!docs.length && !A.length) return pediu && toast('Guarde o regimento ou a convenção em Documentos e eu procuro.');
  procurandoRegra.add(id); redesenharQuandoPuder(); // quem está digitando não perde o que escreveu
  try {
    const r = await pedirIA('regra', { infracao: x.infracao, relato: x.provas || '', docs, arquivos: A }, 125000), y = notif(id);
    if (!y || y.situacao !== 'Rascunho') return;
    if (r?.regra && (pediu || !y.regra || y.regraDaSindi)) { Object.assign(y, { regra: r.regra, regraDaSindi: true }); salvar(); toast('Achei a regra no regimento. Confira.'); }
    else if (pediu && !r?.regra) toast('Não achei uma regra sobre isto. Escreva a que vale.');
  } catch (e) { if (pediu) toast(motivoIA(e)); }
  finally { procurandoRegra.delete(id); if (location.hash === '#/notificacao/' + id) redesenharQuandoPuder(); }
}
acoes.procurarRegra = id => procurarRegra(id, true);

// o que o regimento do prédio proíbe e combina com a infração: um toque e vira a regra citada
function sugestoesDeRegra(x) {
  const A = regrasDe(x.condoId).artigos || [], palavras = semAcento(x.infracao).toLowerCase().match(/[a-z]{4,}/g) || [];
  const L = A.map((t, i) => ({ t, i, n: palavras.filter(p => semAcento(t).toLowerCase().includes(p.slice(0, 5))).length })).filter(a => a.n).sort((a, b) => b.n - a.n).slice(0, 3);
  if (!A.length) return '';
  return `${L.length ? `<p class="small muted" style="margin:0 0 6px">No que li do regimento, isto combina:</p>${L.map(a => `<div class="fileira row small"><div style="flex:1">${esc(a.t)}</div><button class="btn sm" data-act="usarArtigo" data-arg="${x.id}|${a.i}">Usar</button></div>`).join('')}` : ''}
    <details class="small"><summary>As ${A.length} regras do que não pode, lidas do regimento</summary>${A.map((t, i) => `<div class="fileira row"><div style="flex:1">${esc(t)}</div><button class="btn sm" data-act="usarArtigo" data-arg="${x.id}|${i}">Usar</button></div>`).join('')}</details>`;
}
acoes.usarArtigo = arg => { const [id, i] = arg.split('|'), x = notif(id); x.regra = regrasDe(x.condoId).artigos[i]; salvar(); render(); toast('Pronto. A regra está na notificação.'); };

// lê o regimento ou a convenção por regras simples: prazos, quem julga, as etapas, a multa e o que é proibido.
// Devolve só o que achou, com o trecho de onde tirou, para a pessoa conferir.
function lerRegimento(texto) {
  const trechos = String(texto || '').replace(/\r/g, '').split(/\n+|(?<=[.;])\s+(?=(?:Art(?:igo)?\.?\s*\d|§|Par[áa]grafo|[IVX]+\s*[-–]))/).map(s => s.replace(/\s+/g, ' ').trim()).filter(s => s.length > 12);
  const plano = s => semAcento(s).toLowerCase(), achou = {}, de = {}, artigos = [];
  const dias = s => { const m = plano(s).match(/(\d{1,3})\s*(?:\([a-z ]+\)\s*)?dias?/); return m ? Number(m[1]) : null; };
  const guarda = (k, v, t) => { if (v != null && v !== '' && achou[k] === undefined) { achou[k] = v; de[k] = t; } };
  for (const t of trechos) {
    const s = plano(t);
    if (/(defesa|recurso|contest|impugn|recorrer)/.test(s) && /dias?/.test(s)) guarda('prazoDefesa', dias(t), t);
    if (/(regulariz|sanar|corrig|cessar|adequa)/.test(s) && /dias?/.test(s)) guarda('prazoRegularizar', dias(t), t);
    if (/reincid/.test(s)) { const m = s.match(/(\d{1,3})\s*(mes|meses|dias|ano|anos)\b/); if (m) { const n = Number(m[1]); guarda('janela', /^mes/.test(m[2]) ? (n % 12 ? n * 30 : n / 12 * 365) : /^ano/.test(m[2]) ? n * 365 : n, t); } else if (/\bano\b|anual/.test(s)) guarda('janela', 365, t); }
    if (/(defesa|recurso)/.test(s)) { const j = /assembleia/.test(s) ? 'Assembleia' : /conselho/.test(s) ? 'Conselho' : /sindico/.test(s) ? 'Síndico' : ''; guarda('julga', j || undefined, t); }
    if (/multa/.test(s)) { const m = t.match(/multa[^.;]*?((?:\d+(?:[.,]\d+)?|uma|duas|tr[eê]s|cinco|dez)\s*(?:%|por cento|vezes?|x)?[^.;]*?(?:taxa|cota|contribui[cç][aã]o)(?:\s+(?:condominial|mensal|ordin[aá]ria))?)/i); if (m) guarda('multa', m[1].trim(), t); }
    if (/(proibid|vedad|nao (e|sera) permitid|nao e admitid|nao podera|e defeso|fica proibid)/.test(s)) artigos.push(t.slice(0, 400));
  }
  const tudo = plano(trechos.join(' '));
  if (/advertencia/.test(tudo) || /multa/.test(tudo)) {
    const escada = [/(orientacao|verbal)/.test(tudo) && 'Orientação', /advertencia/.test(tudo) && 'Advertência', /(segunda advertencia|nova advertencia|reincidencia[^.]*advertencia)/.test(tudo) && 'Advertência', /multa/.test(tudo) && 'Multa'].filter(Boolean);
    const t = trechos.find(x => /advertencia|multa/.test(plano(x))); guarda('escada', escada, t);
  }
  return { achou, de, artigos: [...new Set(artigos)].slice(0, 60) };
}

const ROTULOS_REGRA = { prazoDefesa: 'Prazo de defesa', prazoRegularizar: 'Prazo para corrigir', janela: 'Repetição contada por', julga: 'Quem julga a defesa', escada: 'Etapas', multa: 'Multa' };
// as regras de um prédio, ou o padrão (cid vazio). Trocar o prédio abre a janela de novo
acoes.regrasNotif = cid => {
  cid = cid === undefined ? db.ui.condo || '' : cid;
  const c = condo(cid), r = regrasDe(cid), doc = c && regimentoDe(cid), proprio = !!c?.regrasNotif;
  let artigos = r.artigos || [];
  const campo = (k, rotulo, tipo = 'text', extra = '') => `<label class="f"><span>${rotulo}</span><input type="${tipo}" id="rg_${k}" value="${esc(k === 'escada' ? r.escada.join(', ') : k === 'juridico' ? c.emailJuridico || '' : r[k] ?? '')}" ${extra}></label>`;
  const listaArtigos = () => artigos.length ? `<details class="small"><summary>${conta(artigos.length, 'regra', 'regras')} do que não pode${c ? ' neste prédio' : ''}</summary>${artigos.map(t => `<div class="fileira">${esc(t)}</div>`).join('')}</details>` : '';
  abrirModal({ titulo: 'Regras de notificação', largo: true, corpo: `<label class="f"><span>De qual prédio</span><select id="rgPredio"><option value="">Padrão, para os prédios sem regra própria</option>${db.condominios.map(x => `<option value="${x.id}" ${x.id === cid ? 'selected' : ''}>${esc(x.nome)}${x.regrasNotif ? ' · regras próprias' : ''}</option>`).join('')}</select></label>
    ${c ? `<div class="card mb">${doc?.texto ? `<p class="small" style="margin-top:0">Eu leio o ${esc(doc.titulo.toLowerCase())} e preencho os prazos, as etapas, a multa e o que não pode. Você confere antes de salvar.</p><button class="btn sm ia" id="rgLer">Ler o ${esc(doc.titulo.toLowerCase())}</button>` : `<p class="small" style="margin:0">Para eu ler as regras, coloque o texto do regimento ou da convenção nos documentos do prédio.</p>`}<div id="rgAchei"></div></div>
      ${proprio ? '' : '<p class="small muted">Este prédio usa as regras padrão. Ao salvar, ele passa a ter as próprias.</p>'}` : ''}
    <div class="grid g2">${campo('prazoDefesa', 'Prazo de defesa (dias úteis)', 'number', 'min="1"')}${campo('prazoRegularizar', 'Prazo para corrigir (dias úteis)', 'number', 'min="1"')}${campo('janela', 'Contar repetição por quantos dias', 'number', 'min="1"')}
      <label class="f"><span>Quem julga a defesa</span><select id="rg_julga">${['Conselho', 'Síndico', 'Assembleia'].map(x => `<option ${x === r.julga ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div>
    ${campo('escada', 'Etapas, na ordem (separe por vírgula)')}<small class="muted">A primeira vez usa a primeira etapa, a segunda vez usa a segunda, e assim por diante.</small>
    ${campo('multa', 'A multa, como o regimento diz (opcional)', 'text', 'placeholder="Ex.: uma taxa condominial"')}
    ${c ? campo('juridico', 'E-mail do jurídico (opcional)', 'text', 'inputmode="email" autocapitalize="off"') : ''}
    <div id="rgArtigos">${listaArtigos()}</div>`,
    rodape: `${proprio ? '<button class="btn esquerda" id="rgPadrao">Voltar ao padrão</button>' : ''}<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnSalvar">Salvar</button>`,
    aoAbrir: () => {
      $('#rgPredio').onchange = e => { fecharModal(); setTimeout(() => acoes.regrasNotif(e.target.value), 60); };
      if ($('#rgLer')) $('#rgLer').onclick = () => {
        const { achou, de, artigos: A } = lerRegimento(doc.texto), K = Object.keys(achou);
        for (const k of K) { const el = $('#rg_' + k); if (el) el.value = k === 'escada' ? achou.escada.join(', ') : achou[k]; }
        if (A.length) { artigos = A; $('#rgArtigos').innerHTML = listaArtigos(); }
        $('#rgAchei').innerHTML = K.length || A.length ? `<p class="small" style="margin:10px 0 4px"><b>Li e preenchi.</b> Confira cada um antes de salvar:</p>${K.map(k => `<div class="fileira small"><b>${ROTULOS_REGRA[k]}:</b> ${esc(k === 'escada' ? achou.escada.join(', ') : k === 'janela' ? achou[k] + ' dias' : String(achou[k]))}<div class="muted">“${esc(de[k].slice(0, 220))}”</div></div>`).join('')}${A.length ? `<div class="fileira small"><b>O que não pode:</b> ${conta(A.length, 'regra', 'regras')}. Elas aparecem como sugestão em cada notificação.</div>` : ''}`
          : '<p class="small" style="margin:10px 0 0">Li, mas não achei prazos nem etapas escritos de um jeito que eu reconheça. Preencha à mão, por favor.</p>';
      };
      if ($('#rgPadrao')) $('#rgPadrao').onclick = () => confirmar(`Voltar o ${c.nome} às regras padrão? As regras próprias dele saem.`, () => { delete c.regrasNotif; }, 'Voltar ao padrão');
      $('#btnSalvar').onclick = () => {
        const v = k => $('#rg_' + k)?.value.trim() || '', escada = v('escada').split(',').map(s => s.trim()).filter(Boolean), juridico = v('juridico');
        if (!escada.length) return toast('Escreva pelo menos uma etapa.');
        if (!(Number(v('prazoDefesa')) >= 1) || !(Number(v('prazoRegularizar')) >= 1)) return toast('Os prazos de defesa e de correção precisam de pelo menos 1 dia útil.');
        if (juridico && listaDeEmails(juridico).some(x => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x))) return toast('Confere o e-mail do jurídico?');
        const d = { prazoDefesa: Math.round(Number(v('prazoDefesa'))), prazoRegularizar: Math.round(Number(v('prazoRegularizar'))), janela: Number(v('janela')) || 365, julga: $('#rg_julga').value, escada, multa: v('multa'), artigos };
        if (c) { c.regrasNotif = d; if (juridico) c.emailJuridico = juridico; else delete c.emailJuridico; } else Object.assign(db.config.regras, d);
        salvar(); fecharModal(); render(); toast(c ? `Anotei as regras do ${c.nome}.` : 'Anotei as regras padrão.');
      };
    } });
};

// mandar a notificação por e-mail para a administradora, o jurídico e a equipe, sem sair daqui
acoes.mandarNotif = arg => {
  const [id, de] = arg.split('|'), x = notif(id), c = condo(x.condoId), S = c.setores || [], n = fotosDe(x, 'prova').length;
  const adm2 = S.filter(s => /notifica|infra/.test(semAcento(`${s.cargo || ''} ${s.nome || ''}`)) && s.email); // só o setor de notificações e infrações da ficha
  // o que vai à administradora para chegar ao morador leva só a notificação: o relato da equipe fica com a equipe e o jurídico
  const decisao = de === 'decisao' && `Decisão de ${fmt(x.decididaEm)}: ${x.decisao === 'Cancelada' ? 'a defesa foi aceita e a notificação está cancelada.' : x.semDefesa ? 'o prazo de defesa acabou sem defesa, e a notificação fica mantida.' : `a defesa foi analisada ${QUEM_JULGA[regrasDe(x.condoId).julga] || 'pelo condomínio'}, e a notificação fica mantida.`}`;
  const texto = [`Olá!`, decisao ? `Segue a decisão sobre a notificação #${x.num} da unidade ${x.unidade} do ${c.nome}, para avisar o morador.` : `${de === 'juridico' ? 'Segue a notificação para o parecer do jurídico' : 'Segue a notificação'} da unidade ${x.unidade} do ${c.nome}.${de === 'envio' ? ' Por favor, entregue ao morador e nos devolva o protocolo de recebimento assinado.' : ` Situação: ${x.situacao.toLowerCase()}.`}`,
    decisao, !decisao && textoNotificacao(x), !decisao && de !== 'envio' && x.provas && `O que aconteceu (só para a equipe, não vai ao morador):\n${x.provas}`, !decisao && n && `${conta(n, 'foto', 'fotos')} de prova no documento em PDF.`, db.usuarios.find(u => u.id === db.ui.userId)?.nome].filter(Boolean).join('\n\n');
  janelaEmail({ titulo: de === 'envio' ? 'Mandar para a administradora' : de === 'decisao' ? 'Avisar a decisão' : de === 'juridico' ? 'Mandar para o jurídico' : 'Mandar a notificação por e-mail', assunto: `${decisao ? 'Decisão da notificação' : 'Notificação'} #${x.num} · ${c.nome} · unidade ${x.unidade} · ${x.infracao}`, texto, rodapeTexto: decisao ? 'O e-mail abre pronto.' : 'O e-mail abre pronto. Para mandar as fotos, anexe o PDF do documento.',
    para: [
      { rotulo: 'Administradora', de: 'da administradora', valor: adm2.flatMap(s => listaDeEmails(s.email)).join(', '), nota: adm2.length ? `Está na ficha do prédio (${adm2.map(s => s.cargo).join(', ')}).` : 'A ficha do prédio ainda não tem o setor de notificações e infrações. Escreva uma vez e eu guardo lá.',
        guardar: L => { (c.setores = c.setores || []).push({ id: uid('x'), cargo: 'Notificações e infrações', nome: '', email: L, telefone: '', acesso: 'Interno' }); }, marcado: de !== 'juridico' },
      { rotulo: 'Jurídico', de: 'do jurídico', valor: c.emailJuridico || '', nota: c.emailJuridico ? 'Está nas regras de notificação do prédio.' : 'Ainda não tenho. Escreva uma vez e eu guardo nas regras do prédio.', guardar: L => { c.emailJuridico = L; }, marcado: de === 'juridico' || (!de && !!c.emailJuridico) },
      { rotulo: 'Equipe', de: 'da equipe', valor: db.empresa.email || '', nota: db.empresa.email ? 'O e-mail da empresa, em Configurações.' : '', guardar: L => { db.empresa.email = L; }, marcado: de !== 'juridico' || !!db.empresa.email }],
    aoMandar: de === 'envio' ? () => { marcarEnviada(x); salvar(); render(); toast('Enviada. Agora espero o comprovante de recebimento do morador.'); }
      : de === 'juridico' ? () => { x.situacao = 'Com o jurídico'; salvar(); render(); toast('Mandei para o jurídico. Quando ele aprovar, é só tocar em "Jurídico aprovou".'); } : null });
};
