// Notificações a moradores: rascunho, jurídico, envio, defesa e decisão.
// Três cuidados para ela valer e ser justa: citar a regra do regimento, juntar as provas e tratar todos igual.
// A regra citada fica aprendida: na próxima notificação da mesma infração no mesmo prédio, ela já vem escrita.
const SITUACOES = ['Rascunho', 'Com o jurídico', 'Para enviar', 'Enviada ao morador', 'Defesa recebida', 'Concluída'];
let abaNotif = 'Todas';
const corSit = s => ({ Rascunho: '', 'Com o jurídico': 'roxo', 'Para enviar': 'laranja', 'Enviada ao morador': 'azul', 'Defesa recebida': 'laranja', Concluída: 'verde' }[s]);
const notif = id => db.notificacoes.find(n => n.id === id);
const mesmo = (a, b) => semAcento(a).trim() === semAcento(b).trim();
// as outras da mesma infração neste prédio, dentro da janela: são a medida do tratamento igual
const casosIguais = (condoId, infracao, menos) => db.notificacoes.filter(n => n.id !== menos && n.condoId === condoId && mesmo(n.infracao, infracao) && n.decisao !== 'Cancelada' && n.situacao !== 'Rascunho' && diasAte(n.dataFato) >= -db.config.regras.janela).sort((a, b) => b.dataFato.localeCompare(a.dataFato));
function etapaSugerida(condoId, unidade, infracao, ignorarId) {
  const r = db.config.regras, antes = casosIguais(condoId, infracao, ignorarId).filter(n => mesmo(n.unidade, unidade));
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
  ${tabela([{ t: '#', f: x => x.num }, { t: 'Infração', f: x => `<b>${esc(x.infracao)}</b><div class="small muted">${esc(nomeCondo(x.condoId))} · unidade ${esc(x.unidade)}</div>` }, { t: 'Etapa', f: x => tag(x.etapa, x.etapa === 'Multa' ? 'laranja' : '') }, { t: 'Situação', f: x => tag(x.situacao, corSit(x.situacao)) }, { t: 'Data do fato', f: x => fmt(x.dataFato) }, { t: 'Corrigir até', f: x => x.corrigidoEm ? tag('Corrigido', 'verde') : fmt(x.prazoCorrigir) }, { t: 'Defesa até', f: x => fmt(x.prazoDefesa) }],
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
    db.notificacoes.push(x); setTimeout(() => { location.hash = '#/notificacao/' + x.id; }); toast(x.regra ? 'Rascunho pronto. Já pus a regra que você citou da outra vez.' : 'Rascunho pronto.');
  } });

rotas.notificacao = id => {
  const x = notif(id); if (!x) return '<h1>Notificação não encontrada</h1><p><a href="#/notificacoes">Ver todas</a></p>';
  depois(() => carregarFotos());
  const s = etapaSugerida(x.condoId, x.unidade, x.infracao, x.id), rascunho = x.situacao === 'Rascunho', casos = casosIguais(x.condoId, x.infracao, x.id), doc = regimentoDe(x.condoId);
  const passos = { Rascunho: [['juridico', 'Mandar para o jurídico', ''], ['paraEnviar', 'Aprovar para envio', 'pri']], 'Com o jurídico': [['voltar', 'Voltar ao rascunho', ''], ['paraEnviar', 'Jurídico aprovou', 'pri']], 'Para enviar': [['voltar', 'Voltar ao rascunho', ''], ['enviar', 'Enviar ao morador', 'pri']],
    'Enviada ao morador': [['semDefesa', 'Prazo acabou sem defesa', ''], ['defesa', 'Registrar defesa', 'pri']], 'Defesa recebida': [['cancelar', 'Cancelar (defesa aceita)', ''], ['manter', 'Manter a notificação', 'pri']], Concluída: [] }[x.situacao];
  const foiEnviada = ['Enviada ao morador', 'Defesa recebida', 'Concluída'].includes(x.situacao);
  return `<div class="row no-print"><button class="btn sm" data-go="#/notificacoes">← Notificações</button><span class="spacer"></span>${menuMais([botaoHistorico('notificacoes', x.id), ...(rascunho ? [`<button data-act="excluirNotif" data-arg="${x.id}">Excluir o rascunho</button>`] : [])], 'sm')}</div>
  <div class="mt no-print"><div class="etiqueta">Notificação #${x.num} · ${esc(nomeCondo(x.condoId))} · unidade ${esc(x.unidade)}</div><h1>${esc(x.infracao)}</h1><div class="row">${tag(x.situacao, corSit(x.situacao))}${tag(x.etapa)}${x.decisao ? tag('Decisão: ' + x.decisao, x.decisao === 'Mantida' ? 'laranja' : 'verde') : ''}${x.corrigidoEm ? tag('Corrigido em ' + fmt(x.corrigidoEm), 'verde') : ''}</div></div>
  <div class="grid mt tres-dois ficha-ativ"><div>
    <section class="card mb no-print"><h3>1. A regra</h3>${rascunho ? `<label class="f"><span>O que o regimento ou a convenção diz sobre isto</span><textarea id="notifRegra" data-chg="notifCampo" data-arg="${x.id}|regra" placeholder="Ex.: Art. 12 do Regimento Interno: silêncio das 22h às 8h.">${esc(x.regra || '')}</textarea></label>${doc?.texto ? `<details class="small"><summary>Ver o que tenho do ${esc(doc.titulo.toLowerCase())}</summary><p style="white-space:pre-wrap">${esc(doc.texto)}</p></details>` : ''}${doc?.arquivoId ? `<button class="btn sm" data-act="abrirDoc" data-arg="${doc.id}">Abrir o ${esc(doc.titulo.toLowerCase())}</button>` : ''}` : `<p style="white-space:pre-wrap;margin:0">${esc(x.regra) || '<span class="muted">Nenhuma regra citada.</span>'}</p>`}</section>
    <section class="card mb no-print"><h3>2. As provas</h3>${rascunho ? `<label class="f"><span>O que aconteceu (só a equipe vê)</span><textarea data-chg="notifCampo" data-arg="${x.id}|provas">${esc(x.provas || '')}</textarea></label>` : `<p style="white-space:pre-wrap">${esc(x.provas) || '<span class="muted">Sem descrição.</span>'}</p>`}${fotosHtml(x, 'prova')}${rascunho ? `<button class="btn sm" data-act="ckFoto" data-arg="${x.id}|prova">+ Foto</button><p class="small muted" style="margin:8px 0 0">As fotos vão junto no documento. Cuidado para não aparecer quem reclamou.</p>` : ''}</section>
    <section class="card mb no-print"><h3>3. O mesmo tratamento para todos</h3>
      <p>${s.reincidencias ? `É a ${s.reincidencias + 1}ª vez desta unidade` : 'É a primeira vez desta unidade'} nos últimos ${db.config.regras.janela} dias. O passo do prédio é <b>${esc(s.etapa)}</b>.</p>
      ${rascunho ? `<label class="f"><span>Etapa</span><select data-chg="notifCampo" data-arg="${x.id}|etapa">${[...new Set([...db.config.regras.escada, x.etapa])].map(e => `<option ${e === x.etapa ? 'selected' : ''}>${esc(e)}</option>`).join('')}</select></label>${x.etapa === 'Multa' ? `<label class="f"><span>Valor da multa (R$)</span><input type="number" min="0" step="any" data-chg="notifCampo" data-arg="${x.id}|valor" value="${x.valor || ''}"></label>` : ''}` : ''}
      ${x.etapa !== s.etapa && !foiEnviada || x.motivoEtapa ? `<div class="card chama"><b>Aqui o passo é outro: ${esc(x.etapa)}.</b>${rascunho ? `<label class="f" style="margin-top:8px"><span>Por que tratar diferente?</span><textarea data-chg="notifCampo" data-arg="${x.id}|motivoEtapa" placeholder="Ex.: houve dano à área comum.">${esc(x.motivoEtapa || '')}</textarea></label>` : `<p class="small" style="margin:6px 0 0">${esc(x.motivoEtapa || 'Sem motivo escrito.')}</p>`}</div>` : ''}
      ${casos.length ? `<p class="small muted" style="margin:12px 0 0">Nesta mesma infração, neste prédio:</p>${casos.slice(0, 8).map(n => `<div class="fileira row small"><div><a href="#/notificacao/${n.id}">Unidade ${esc(n.unidade)}</a> · ${fmt(n.dataFato)}</div><span>${esc(n.etapa)}${n.decisao ? ', ' + esc(n.decisao.toLowerCase()) : ''}</span></div>`).join('')}` : '<p class="small muted" style="margin:0">Nenhuma outra unidade foi notificada por isto neste prédio.</p>'}</section>
    ${x.defesa ? `<section class="card mb no-print"><h3>Defesa do morador</h3><p style="white-space:pre-wrap;margin:0">${esc(x.defesa)}</p></section>` : ''}
  </div><div>
    ${passos.length ? `<div class="acao-principal no-print row mb">${passos.map(([k, t, cor]) => `<button class="btn ${cor}" data-act="passoNotif" data-arg="${x.id}|${k}">${t}</button>`).join('')}</div>` : ''}
    ${foiEnviada ? `<section class="card mb no-print"><h3>Prazos</h3><div class="fileira row"><div>Corrigir até</div><span>${x.corrigidoEm ? 'corrigido em ' + fmt(x.corrigidoEm) : prazoNotif(x, 'prazoCorrigir') || '—'}</span></div><div class="fileira row"><div>Defesa até</div><span>${prazoNotif(x, 'prazoDefesa') || '—'}</span></div>${x.corrigidoEm ? '' : `<button class="btn sm mt" data-act="passoNotif" data-arg="${x.id}|corrigiu">O morador corrigiu</button>`}</section>` : ''}
    <section class="card doc-notif"><div class="etiqueta no-print">${foiEnviada ? 'O documento' : 'Como o documento vai ficar'}</div><div class="texto" style="white-space:pre-wrap">${esc(textoNotificacao(x))}</div>${fotosHtml(x, 'prova')}</section>
    <div class="row mt no-print"><button class="btn sm" data-act="copiarNotif" data-arg="${x.id}">${ic('copiar', 15)} Copiar o texto</button><button class="btn sm" data-act="imprimirResumo">Imprimir ou salvar em PDF</button></div>
  </div></div>`;
};
const QUEM_JULGA = { Conselho: 'pelo conselho', Síndico: 'pelo síndico', Assembleia: 'pela assembleia' };
function textoNotificacao(x) {
  const r = db.config.regras, n = fotosDe(x, 'prova').length, ate = (data, dias) => data ? `até ${fmt(data)}` : `em até ${dias} dias úteis`;
  return [`${nomeCondo(x.condoId)}\n${db.empresa.nome}`, `À unidade ${x.unidade}`, `Em ${fmt(x.dataFato)}, registramos: ${x.infracao}.${n ? ` ${n === 1 ? 'A foto segue' : 'As fotos seguem'} neste documento.` : ''}`,
    x.regra ? `O que diz a regra do condomínio:\n${x.regra}` : 'Isto está em desacordo com o Regimento Interno e a Convenção do condomínio.',
    `Etapa: ${x.etapa}.${x.etapa === 'Multa' && x.valor ? ` Valor: ${brl(x.valor)}.` : ''}\nAs etapas são as mesmas para todas as unidades: ${r.escada.map((e, i) => `${i + 1}ª vez, ${e.toLowerCase()}`).join('; ')}.`,
    `Pedimos que a situação seja corrigida ${ate(x.prazoCorrigir, r.prazoRegularizar)}.\nSe quiser se defender, escreva para a administração ${ate(x.prazoDefesa, r.prazoDefesa)}. A defesa será julgada ${QUEM_JULGA[r.julga] || 'pelo condomínio'}.`, 'Atenciosamente,\nAdministração'].join('\n\n');
}
acoes.notifCampo = (arg, el) => { const [id, k] = arg.split('|'), x = notif(id); x[k] = k === 'valor' ? Number(el.value || 0) : el.value.trim(); if (k === 'etapa' && x.etapa === etapaSugerida(x.condoId, x.unidade, x.infracao, x.id).etapa) delete x.motivoEtapa; salvar();
  if (k === 'etapa') render(); else $('.doc-notif .texto').textContent = textoNotificacao(x); // sem redesenhar a tela: a pessoa pode estar indo tocar num botão
};
acoes.copiarNotif = id => copiar(textoNotificacao(notif(id)), 'Texto copiado. Agora é só colar.');
acoes.excluirNotif = id => { const x = notif(id); db.notificacoes = db.notificacoes.filter(n => n !== x); salvar(); location.hash = '#/notificacoes'; toast('Rascunho excluído.', { desfazer: () => db.notificacoes.push(x) }); };
acoes.passoNotif = arg => {
  const [id, k] = arg.split('|'), x = notif(id), r = db.config.regras, ir = s => { x.situacao = s; salvar(); render(); toast('Notificação: ' + s.toLowerCase() + '.'); };
  if (k === 'voltar') return ir('Rascunho');
  if (k === 'juridico') return ir('Com o jurídico');
  if (k === 'paraEnviar') {
    const falta = [!x.regra && 'a regra do regimento', !x.provas && !fotosDe(x, 'prova').length && 'alguma prova', x.etapa !== etapaSugerida(x.condoId, x.unidade, x.infracao, x.id).etapa && !x.motivoEtapa && 'o motivo de tratar esta unidade diferente'].filter(Boolean);
    return falta.length ? confirmar(`Falta ${juntar(falta)}. Sem isso, fica mais fácil o morador contestar. Quer aprovar assim mesmo?`, () => { x.situacao = 'Para enviar'; }, 'Aprovar assim mesmo') : ir('Para enviar');
  }
  if (k === 'enviar') {
    x.prazoDefesa = somaDiasUteis(hojeIso(), r.prazoDefesa); x.prazoCorrigir = somaDiasUteis(hojeIso(), r.prazoRegularizar); x.enviadaEm = hojeIso();
    db.envios.unshift({ id: uid('m'), quando: new Date().toISOString(), gatilho: 'Notificação ao morador', para: 'Unidade ' + x.unidade, texto: `${x.etapa}: ${x.infracao}`, condoId: x.condoId });
    return ir('Enviada ao morador');
  }
  if (k === 'corrigiu') { x.corrigidoEm = hojeIso(); salvar(); render(); return toast('Anotei que o morador corrigiu.', { desfazer: () => { delete x.corrigidoEm; } }); }
  if (k === 'defesa') return formulario({ titulo: 'Registrar defesa', campos: [{ k: 'defesa', rotulo: 'O que o morador alegou?', tipo: 'textarea', obrig: true }], valores: x, aoSalvar: d => { x.defesa = d.defesa; x.situacao = 'Defesa recebida'; toast(`Defesa registrada. Quem julga: ${r.julga}.`); } });
  x.decisao = k === 'cancelar' ? 'Cancelada' : 'Mantida'; ir('Concluída');
};
acoes.regrasNotif = () => { const r = db.config.regras; formulario({ titulo: 'Regras de notificação', largo: true, campos: [
  { k: 'prazoDefesa', rotulo: 'Prazo de defesa (dias úteis)', tipo: 'number' }, { k: 'prazoRegularizar', rotulo: 'Prazo para corrigir (dias úteis)', tipo: 'number' },
  { k: 'janela', rotulo: 'Contar repetição por quantos dias', tipo: 'number' }, { k: 'julga', rotulo: 'Quem julga a defesa', tipo: 'select', opcoes: ['Conselho', 'Síndico', 'Assembleia'], semVazio: true },
  { k: 'escada', rotulo: 'Etapas, na ordem (separe por vírgula)', inteiro: true, nota: 'A primeira vez usa a primeira etapa, a segunda vez usa a segunda, e assim por diante. Confira com o regimento de cada prédio.' }], valores: { ...r, escada: r.escada.join(', ') },
  aoSalvar: d => { const escada = d.escada.split(',').map(s => s.trim()).filter(Boolean); if (!escada.length) { toast('Escreva pelo menos uma etapa.'); return false; } Object.assign(r, d, { escada }); } }); };
