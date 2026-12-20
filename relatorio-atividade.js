// Relatório da atividade: a atividade vira um documento para imprimir ou salvar em PDF, no papel da Sindi.
// Pedido da equipe em 19/12/2026: o relatório saía como uma cópia da tela.
// Traz os dados, a descrição, as fotos (da atividade, da visita ou do checklist de onde veio), o checklist,
// os orçamentos, os acompanhamentos, a solução e os anexos do encerramento. "Só o que é público" tira os internos.
let relSoPublico = false;

// a página A4, com o prédio e o número no alto e a página embaixo, só enquanto o relatório está aberto
function paginaDoRelatorio(a) {
  $('#pagRelatorio')?.remove();
  if (!a) return;
  const cs = t => JSON.stringify(String(t)).replace(/</g, '\\3C '), caixa = 'font-family:Nunito,sans-serif;font-size:7.5pt;color:#5B7DA3;';
  document.head.insertAdjacentHTML('beforeend', `<style id="pagRelatorio">@media print{
    @page{size:A4;margin:22mm 20mm 20mm;
      @top-left{content:${cs(nomeCondo(a.condoId).toUpperCase())};${caixa}letter-spacing:.28em;font-weight:700}
      @top-right{content:${cs(`ATIVIDADE #${a.num}`)};${caixa}letter-spacing:.28em;font-weight:700}
      @bottom-left{content:${cs(`Relatório feito com a Sindi em ${fmt(hojeIso())}`)};${caixa}}
      @bottom-right{content:counter(page) " de " counter(pages);${caixa}color:#2E3A4F;font-weight:700}}}</style>`);
}
addEventListener('hashchange', () => { if (!/^#\/atividade-pdf\//.test(location.hash)) paginaDoRelatorio(null); });

// foto ou PDF guardado num registro: a foto aparece, o PDF vira um cartão com o nome
const ehFotoRef = f => !/\.pdf$/i.test(f.arquivo || '');
function anexosHtml(reg, item, podeTirar) {
  const L = fotosDe(reg, item); if (!L.length) return '';
  depois(() => carregarFotos());
  return `<div class="anexos">${L.map(f => ehFotoRef(f)
    ? `<button type="button" class="anexo-foto" data-act="verFoto" data-arg="${reg.id}|${f.k}" aria-label="Ver ${esc(f.arquivo || 'a foto')}"><img data-foto="${esc(f.arquivoId)}" alt=""></button>`
    : `<span class="anexo-doc"><button type="button" class="link" data-act="abrirAnexo" data-arg="${reg.id}|${f.k}">${ic('pasta', 16)} ${esc(f.arquivo || 'Documento')}</button>${podeTirar ? `<button type="button" class="link" data-act="tirarAnexo" data-arg="${reg.id}|${f.k}" aria-label="Tirar ${esc(f.arquivo || 'o documento')}">×</button>` : ''}</span>`).join('')}</div>`;
}
acoes.abrirAnexo = arg => { const [r, k] = doArg(arg); return r?.[k] ? abrirArquivo(r[k]) : toast('Esse arquivo não está mais aqui.'); };
// dentro de uma janela aberta (o encerramento), o anexo recém-posto sai na hora, sem trocar a janela
acoes.tirarAnexo = arg => {
  const [r, k] = doArg(arg), f = r?.[k]; if (!f) return;
  const tirar = () => { delete r[k]; apagarArquivo(f.arquivoId); salvar(); const el = $('#finAnexos'); if (el) el.innerHTML = anexosHtml(r, f.item, true); else render(); };
  if ($('#modal').classList.contains('show')) return tirar();
  confirmar(`Tirar ${f.arquivo || 'este arquivo'}? Não dá para desfazer.`, tirar, 'Tirar');
};

// as fotos que contam a história: as da atividade e as do lugar de onde ela veio
function fotosDoRelatorio(a) {
  const v = a.visitaId && visita(a.visitaId), o = a.veioDe && ativ(a.veioDe.ativId);
  return [...fotosDe(a, 'pedido').map(f => ({ ...f, de: 'Foto da atividade' })),
    ...(v ? fotosDe(v, a.visitaItem).map(f => ({ ...f, de: `Visita de ${fmt(iso(v.chegouEm))}` })) : []),
    ...(o ? fotosDe(o, a.veioDe.item).map(f => ({ ...f, de: `Checklist #${a.veioDe.num}` })) : [])].filter(ehFotoRef);
}

rotas['atividade-pdf'] = id => {
  const a = ativ(id); if (!a) return '<h1>Atividade não encontrada</h1><p><a href="#/atividades">Ver as atividades</a></p>';
  const c = condo(a.condoId) || {}, orcs = db.orcamentos.filter(o => o.atividadeId === a.id), F = fotosDoRelatorio(a), finais = fotosDe(a, 'final');
  const acomp = a.acompanhamentos.filter(x => !relSoPublico || x.publico), internos = a.acompanhamentos.length - a.acompanhamentos.filter(x => x.publico).length;
  const ck = a.checklist?.length ? fasesDe(a).flatMap(f => respostas(a, f)) : [];
  depois(() => { paginaDoRelatorio(a); carregarFotos(); document.title = `Atividade ${a.num} – ${a.assunto}`; }); // o título vira o nome do PDF
  const dado = (t, v) => `<div><span>${t}</span><b>${v || '—'}</b></div>`;
  // a versão pública não traz o nome do morador nem os valores dos orçamentos
  const solicitante = a.solicitante === 'Morador' ? (a.morador && !relSoPublico ? `${esc(a.morador.nome)}, unidade ${esc(a.morador.unidade)}` : 'Morador') : 'Equipe';
  const temInterno = internos || orcs.length || (a.solicitante === 'Morador' && a.morador);
  const secao = (t, corpo) => corpo ? `<section class="r-secao"><h2>${t}</h2>${corpo}</section>` : '';
  return `<div class="row no-print mb"><button class="btn sm" data-go="#/atividade/${a.id}">← Voltar à atividade</button><span class="spacer"></span>
      ${temInterno ? `<label class="chk" title="Tira o nome do morador, os valores dos orçamentos e os acompanhamentos internos"><input type="checkbox" data-chg="relSoPublico" ${relSoPublico ? 'checked' : ''}> Só o que é público</label>` : ''}
      <button class="btn pri" data-act="imprimirRelatorio">Imprimir ou salvar em PDF</button></div>
  <article class="relatorio-papel">
    <header class="r-topo"><div><div class="r-etq">Relatório da atividade · #${a.num}</div><div class="r-condo">${esc(c.nome || '')}</div>${enderecoCurto(c) ? `<div class="r-end">${esc(enderecoCurto(c))}</div>` : ''}</div>
      ${c.logo ? `<img class="r-logo" src="${esc(c.logo)}" alt="">` : `<div class="r-sindi">${ROSTO_PAPEL}<span>Sindi</span></div>`}</header>
    <h1>${esc(a.assunto)}${predinhoM()}</h1>
    <div class="r-faixa">
      <div class="${a.status === 'Resolvido' ? 'ok' : ''}"><span>Situação</span><b>${esc(a.status)}</b></div>
      <div class="${atrasada(a) ? 'atraso' : ''}"><span>Prazo</span><b>${fmt(a.prazo) || '—'}</b></div>
      <div><span>Responsável</span><b>${esc(nomeUser(a.responsavel))}</b></div>
      <div><span>Concluída em</span><b>${fmt(a.fechamento) || '—'}</b></div></div>
    <div class="r-dados">${dado('Tipo', esc(a.tipo))}${dado('Categoria', esc(a.categoria))}${dado('Prioridade', esc(a.prioridade))}${dado('Origem', esc(a.origem))}
      ${dado('Solicitante', solicitante)}${dado('Fornecedor', a.fornecedorId ? esc(nomeForn(a.fornecedorId)) : '')}${dado('Aberta em', fmt(a.abertura))}${dado('Repetição', esc(checklist(a.checklistId) ? quandoRepete(checklist(a.checklistId)) : a.recorrencia))}</div>
    ${secao('O que foi relatado', `<p class="r-texto">${esc(a.descricao) || 'Sem descrição.'}</p>`)}
    ${secao(F.length === 1 ? 'Foto' : 'Fotos', F.length ? `<div class="r-fotos">${F.map(f => `<figure><img data-foto="${esc(f.arquivoId)}" alt="${esc(f.de)}"><figcaption>${esc(f.de)}${f.em ? ` · ${fmt(iso(f.em))} às ${horaDe(f.em)}` : ''}</figcaption></figure>`).join('')}</div>` : '')}
    ${secao('Checklist', ck.length ? `<div class="r-ck">${ck.filter(x => x.sit || !deUso(x)).map(x => `<div><span>${esc(nomeConferido(a, x))}${x.obs ? `<small>${esc(x.obs)}</small>` : ''}</span><b class="${x.sit === 'Não conforme' ? 'nao' : ''}">${esc(x.sit || 'Não conferido')}</b></div>`).join('')}</div>` : '')}
    ${relSoPublico ? '' : secao(orcs.length === 1 ? 'Orçamento' : 'Orçamentos', orcs.map(o => `<div class="r-orc"><div class="r-orc-cab"><b>#${o.num} ${esc(o.titulo)}</b><span>${esc(o.status)}</span></div>
      ${(o.propostas || []).filter(p => p.valor || p.status === 'Aprovada').map(p => `<div class="r-linha"><span>${esc(nomeForn(p.fornecedorId))}</span><span>${p.valor ? brl(p.valor) : '—'}${p.status === 'Aprovada' ? ' · aprovada' : ''}</span></div>`).join('') || '<p class="r-nada">Ainda sem propostas com valor.</p>'}</div>`).join(''))}
    ${secao('Acompanhamentos', acomp.length ? `<ol class="r-linha-tempo">${acomp.map(x => `<li><div class="r-quando">${fmt(x.data)} · ${esc(nomeUser(x.autor))}${x.publico ? '' : ' · interno'}</div><p>${esc(x.texto)}</p></li>`).join('')}</ol>` : '')}
    ${a.solucao || finais.length ? `<section class="r-secao r-solucao"><h2>Solução</h2>${a.solucao ? `<p class="r-texto">${esc(a.solucao)}</p>` : ''}
      ${finais.length ? `<p class="r-anexos">Anexos: ${finais.map(f => esc(f.arquivo || 'arquivo')).join(', ')}.</p>` : ''}</section>` : ''}
    <footer class="r-fim">${a.status === 'Resolvido' ? `Resolvida em ${fmt(a.fechamento)}${a.abertura ? `, ${Math.max(0, Math.round((dataDe(a.fechamento) - dataDe(a.abertura)) / 86400000))} dia(s) depois de aberta` : ''}.` : `${esc(a.status)}. Relatório de ${fmt(hojeIso())}.`}</footer>
  </article>`;
};
acoes.relSoPublico = (_, el) => { relSoPublico = el.checked; render(); };
acoes.imprimirRelatorio = () => imprimir();
