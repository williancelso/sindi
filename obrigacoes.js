// Obrigações legais: a lista do que todo prédio precisa ter em dia. O síndico preenche a validade e anexa o documento.
// Cada obrigação preenchida é um documento (tipo "Obrigação legal", ou AVCB e apólice de seguro), e por isso aparece em Vencimentos.

const OBRIGACOES_LEGAIS = [
  { grupo: 'Incêndio, gás e eletricidade', itens: [
    { id: 'avcb', nome: 'AVCB · Auto de Vistoria do Corpo de Bombeiros', tipo: 'AVCB' },
    { id: 'art-gas', nome: 'ART do sistema de gás' },
    { id: 'estanqueidade', nome: 'Teste de estanqueidade' },
    { id: 'art-eletrica', nome: 'ART do sistema elétrico' },
    { id: 'nr10', nome: 'NR10' },
    { id: 'extintores', nome: 'Recarga dos extintores', inventario: 'Extintor' },
    { id: 'brigada', nome: 'Formação de brigada de incêndio' },
    { id: 'mangueiras', nome: 'Teste hidrostático das mangueiras de incêndio', inventario: 'Hidrante' },
    { id: 'pcf', nome: 'Manutenção preventiva das portas corta-fogo (PCF)' }] },
  { grupo: 'Água e higiene', itens: [
    { id: 'dedetizacao', nome: 'Dedetização e desratização' },
    { id: 'caixa-agua', nome: 'Limpeza da caixa d’água', inventario: 'Caixa d’água' },
    { id: 'caixa-gordura', nome: 'Limpeza da caixa de gordura' },
    { id: 'potabilidade', nome: 'Análise de potabilidade da água' }] },
  { grupo: 'Seguro e equipamentos', itens: [
    { id: 'seguro', nome: 'Seguro do prédio', tipo: 'Apólice de seguro' },
    { id: 'spda', nome: 'Para-raios (SPDA)', inventario: 'Para-raios (SPDA)' },
    { id: 'ria', nome: 'RIA · Relatório de Inspeção Anual dos elevadores' },
    { id: 'gerador', nome: 'Gerador: atestado de funcionamento', inventario: 'Gerador' },
    { id: 'pressurizacao', nome: 'Atestado de pressurização das escadas' },
    { id: 'elevador-contrato', nome: 'Contrato de manutenção dos elevadores com empresa habilitada' }] },
  { grupo: 'Prédio e prestação de contas', itens: [
    { id: 'ago', nome: 'AGO · assembleia anual de contas, orçamento e, quando acaba o mandato, eleição (Código Civil, art. 1.350)' },
    { id: 'autovistoria', nome: 'Autovistoria ou inspeção predial, quando a lei da cidade pede' }] },
  { grupo: 'Funcionários próprios', func: true, itens: [
    { id: 'epi', nome: 'Treinamento de EPI' },
    { id: 'cipa', nome: 'CIPA · curso de prevenção de acidentes' },
    { id: 'pgr', nome: 'PGR · Programa de Gerenciamento de Riscos' },
    { id: 'pcmso', nome: 'PCMSO · controle de saúde ocupacional e ASO' },
    { id: 'esocial', nome: 'eSocial e FGTS em dia, todo mês' }] },
];
const OBRIG_ITENS = OBRIGACOES_LEGAIS.flatMap(g => g.itens.map(o => ({ ...o, func: !!g.func })));
const TIPOS_OBRIG = ['Obrigação legal', 'AVCB', 'Apólice de seguro'];
const ehObrigacao = d => TIPOS_OBRIG.includes(d.tipo);

// o documento mais novo que cumpre a obrigação neste prédio
const docDaObrig = (cid, o) => db.documentos.filter(d => d.condoId === cid && (d.obrig === o.id || (!d.obrig && o.tipo && d.tipo === o.tipo)))
  .sort((a, b) => (b.vigencia || '').localeCompare(a.vigencia || ''))[0];
// vale aqui? Os de funcionário só quando o prédio tem funcionário próprio
// o mesmo campo da ficha do prédio (Sobre o prédio): "Sim", "Não" ou "Não sei"
const temFuncionario = c => c.funcProprio === 'Sim';
const obrigVale = (c, o) => !(c.obrigFora || []).includes(o.id) && (!o.func || temFuncionario(c));
// as categorias do inventário que a lista já cobre com data, para Vencimentos não mostrar duas vezes
const inventarioCoberto = cid => new Set(OBRIG_ITENS.filter(o => o.inventario && docDaObrig(cid, o)?.vigencia).map(o => o.inventario));
const outrasObrig = cid => db.documentos.filter(d => d.condoId === cid && d.tipo === 'Obrigação legal' && !OBRIG_ITENS.some(o => o.id === d.obrig));
// como está cada obrigação que vale no prédio
function situacaoObrig(cid) {
  const c = condo(cid), L = OBRIG_ITENS.filter(o => obrigVale(c, o)).map(o => docDaObrig(cid, o));
  const dias = d => diasAte(d.vigencia);
  return { total: L.length, semData: L.filter(d => !d?.vigencia).length, vencidas: L.filter(d => d?.vigencia && dias(d) < 0).length, perto: L.filter(d => d?.vigencia && dias(d) >= 0 && dias(d) <= AVISO['Obrigação legal']).length };
}

rotas.obrigacoes = cid => {
  const c = condo(cid) || condo(db.ui.condo) || db.condominios[0]; if (!c) return '<h1>Obrigações legais</h1><p class="sub">Cadastre um condomínio para começar.</p>';
  const s = situacaoObrig(c.id), emDia = s.total - s.semData - s.vencidas - s.perto;
  const validade = d => !d?.vigencia ? '<span class="muted">sem data</span>' : `<span class="tag ${diasAte(d.vigencia) < 0 ? 'vermelho' : diasAte(d.vigencia) <= AVISO['Obrigação legal'] ? 'laranja' : 'verde'}">${fmt(d.vigencia)}</span><div class="small muted">${faltam(d.vigencia)}</div>`;
  const linha = o => {
    const d = docDaObrig(c.id, o), vale = obrigVale(c, o), arg = `${c.id}|${o.id}`;
    return `<div class="fileira row obrig ${vale ? '' : 'fora'}" data-act="preencherObrig" data-arg="${arg}" tabindex="0" role="button">
      <div style="flex:1 1 240px"><b>${esc(o.nome)}</b>${d && nomeForn(d.fornecedorId) !== '—' ? `<div class="small muted">${esc(nomeForn(d.fornecedorId))}</div>` : ''}${!vale ? `<div class="small muted">${o.func && !temFuncionario(c) ? 'Só quando houver funcionário próprio.' : 'Não se aplica neste prédio.'}</div>` : ''}</div>
      ${vale ? `<div style="min-width:120px">${validade(d)}</div>
      <div class="row">${d?.arquivoId ? `<button class="btn sm" data-act="abrirDoc" data-arg="${d.id}" title="${esc(d.arquivo)}">Abrir</button>` : d ? `<button class="btn sm" data-act="anexarDoc" data-arg="${d.id}">Anexar</button>` : `<button class="btn sm" data-act="preencherObrig" data-arg="${arg}">Preencher</button>`}
      ${o.func ? '' : `<button class="btn sm" data-act="obrigFora" data-arg="${arg}">Não se aplica</button>`}</div>`
      : o.func ? '' : `<button class="btn sm" data-act="obrigFora" data-arg="${arg}">Volta a valer</button>`}</div>`;
  };
  const outras = outrasObrig(c.id);
  return `<div class="row"><div><h1>Obrigações legais</h1><p class="sub">Preencha a validade e anexe o documento. Eu aviso ${AVISO['Obrigação legal']} dias antes de vencer.</p></div><span class="spacer"></span>
    <select data-chg="obrigacoesDe" aria-label="Condomínio" style="width:auto;max-width:280px">${db.condominios.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
  <p class="mb">${[emDia && `${emDia} em dia`, s.perto && `${s.perto} perto de vencer`, s.vencidas && conta(s.vencidas, 'vencida', 'vencidas'), s.semData && `${s.semData} sem data`].filter(Boolean).join(' · ') || 'Nada para preencher.'}</p>
  ${OBRIGACOES_LEGAIS.map(g => `<section class="secao"><div class="etiqueta">${g.grupo}</div><div class="card">
    ${g.func ? `<label class="row mb" style="gap:8px"><input type="checkbox" data-chg="funcionarioProprio" data-arg="${c.id}" ${temFuncionario(c) ? 'checked' : ''}> Este prédio tem funcionário próprio</label>` : ''}
    ${g.itens.map(o => linha({ ...o, func: !!g.func })).join('')}</div></section>`).join('')}
  <section class="secao"><div class="etiqueta">Outras obrigações</div><div class="card">
    ${outras.map(d => `<div class="fileira row obrig" data-act="editDoc" data-arg="${d.id}" tabindex="0" role="button"><div style="flex:1 1 240px"><b>${esc(d.titulo)}</b></div><div style="min-width:120px">${validade(d)}</div>
      <div class="row">${d.arquivoId ? `<button class="btn sm" data-act="abrirDoc" data-arg="${d.id}">Abrir</button>` : `<button class="btn sm" data-act="anexarDoc" data-arg="${d.id}">Anexar</button>`}</div></div>`).join('') || '<p class="small muted" style="margin:0 0 8px">Alguma que não está na lista? Cadastre aqui.</p>'}
    <button class="btn sm" data-act="outraObrig" data-arg="${c.id}">+ Outra obrigação</button></div></section>`;
};
acoes.obrigacoesDe = (_, el) => { location.hash = '#/obrigacoes/' + el.value; };
acoes.funcionarioProprio = (cid, el) => { const c = condo(cid); c.funcProprio = el.checked ? 'Sim' : 'Não'; delete c.funcionarioProprio; salvar(); render(); };
acoes.obrigFora = arg => {
  const [cid, id] = arg.split('|'), c = condo(cid), fora = new Set(c.obrigFora || []);
  fora.has(id) ? fora.delete(id) : fora.add(id); c.obrigFora = [...fora]; salvar(); render();
};
acoes.outraObrig = cid => acoes.novoDoc({ condoId: cid, tipo: 'Obrigação legal', assistente: true });
// validade, empresa e comprovante. O documento nasce na primeira vez
acoes.preencherObrig = arg => {
  const [cid, id] = arg.split('|'), o = OBRIG_ITENS.find(x => x.id === id), doc = docDaObrig(cid, o);
  formulario({ titulo: o.nome, historico: doc ? 'documentos|' + doc.id : undefined, campos: [
    { k: 'vigencia', rotulo: 'Válido até', tipo: 'date' },
    { k: 'fornecedorId', rotulo: 'Empresa que fez', tipo: 'select', opcoes: optForns },
    { k: 'novoArquivo', rotulo: 'Documento (laudo, certificado, atestado ou apólice)', tipo: 'arquivo', aceita: TIPOS_ARQUIVO.join(','), nota: doc?.arquivoId ? `Já tem: ${doc.arquivo}. Escolha outro só para trocar.` : 'PDF ou foto, até 10 MB.' }],
  valores: doc || {}, textoSalvar: 'Guardar',
  aoSalvar: d => salvarDoc({ ...d, condoId: cid, tipo: o.tipo || 'Obrigação legal', titulo: doc?.titulo || o.nome, obrig: o.id, moradores: doc?.moradores ?? false, assistente: doc?.assistente ?? true }, doc) });
};
