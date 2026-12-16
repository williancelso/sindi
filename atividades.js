// Início, Painel e Atividades (lista, prioridade, calendário, kanban, cadastro por IA, ficha, estatísticas).
const TIPOS = ['Chamado', 'Vistoria', 'Manutenção de conservação', 'Manutenção obrigatória', 'Manutenção corretiva', 'Obra', 'Reportes de condômino'];
const STATUS = ['Pendente', 'Em andamento', 'Aguardando assembleia', 'Resolvido'];
const PRIOS = ['Urgente', 'Alta', 'Normal', 'Baixa'];
const ORIGENS = ['Portal Web', 'WhatsApp', 'App do morador', 'Morador', 'Interno', 'Inventário', 'Checklist', 'Visita'];
const PASSO_MESES = { Mensal: 1, Bimestral: 2, Trimestral: 3, Semestral: 6, Anual: 12, 'A cada 2 anos': 24, 'A cada 3 anos': 36, 'A cada 5 anos': 60 };
const RECORR = ['Não se repete', 'Semanal', ...Object.keys(PASSO_MESES)];
const corPrio = p => ({ Urgente: 'vermelho', Alta: 'laranja', Normal: 'azul' }[p] || '');
const corStatus = s => ({ Resolvido: 'verde', 'Em andamento': 'azul', 'Aguardando assembleia': 'roxo' }[s] || 'laranja');
const atrasada = a => a.status !== 'Resolvido' && a.prazo && dataDe(a.prazo) < hoje();
const aberta = a => a.status !== 'Resolvido';
const proxData = (s, rec) => rec === 'Semanal' ? somaDias(s, 7) : PASSO_MESES[rec] ? somaMeses(s, PASSO_MESES[rec]) : null;
const ativ = id => db.atividades.find(a => a.id === id);
const tmr = lista => { const r = lista.filter(a => a.status === 'Resolvido' && a.fechamento); return r.length ? Math.round(r.reduce((s, a) => s + Math.max(0, (dataDe(a.fechamento) - dataDe(a.abertura)) / 86400000), 0) / r.length) : 0; };

const CAMPOS_ATIV = [
  { k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true },
  { k: 'tipo', rotulo: 'Tipo de atividade', tipo: 'select', opcoes: TIPOS, obrig: true, semVazio: true },
  { k: 'categoria', rotulo: 'Grupo › categoria', tipo: 'select', opcoes: optCats(), semVazio: true },
  { k: 'assunto', rotulo: 'Assunto', obrig: true },
  { k: 'prioridade', rotulo: 'Prioridade', tipo: 'select', opcoes: PRIOS, padrao: 'Normal', semVazio: true },
  { k: 'origem', rotulo: 'Origem', tipo: 'select', opcoes: ORIGENS, padrao: 'Portal Web', semVazio: true },
  { k: 'solicitante', rotulo: 'Solicitante', tipo: 'select', opcoes: ['Equipe', 'Morador'], padrao: 'Equipe', semVazio: true },
  { k: 'responsavel', rotulo: 'Responsável', tipo: 'select', opcoes: optUsers },
  { k: 'fornecedorId', rotulo: 'Fornecedor', tipo: 'select', opcoes: optForns },
  { k: 'abertura', rotulo: 'Data de abertura / agendamento', tipo: 'date' },
  { k: 'prazo', rotulo: 'Prazo (SLA)', tipo: 'date' },
  { k: 'recorrencia', rotulo: 'Repetição', tipo: 'select', opcoes: RECORR, semVazio: true },
  { k: 'compartilhada', rotulo: 'Compartilhar com os condôminos', tipo: 'check' },
  { k: 'descricao', rotulo: 'Descrição', tipo: 'textarea', inteiro: true },
];

function criarAtividade(d) {
  d = Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined));
  const num = Math.max(1000, ...db.atividades.map(a => a.num), ...db.lixeira.map(l => l.item.num || 0)) + 1;
  const a = { id: uid('a'), num, status: 'Pendente', abertura: hojeIso(), acompanhamentos: [], solucao: '', recorrencia: 'Não se repete', origem: 'Portal Web', ...d };
  if (a.prazo && !a.checklistId) a.prazo = ajusteFimDeSemana(a.prazo); // checklist vale no dia escolhido, mesmo no fim de semana
  a.seguidores = a.seguidores || [db.ui.userId];
  if (a.recorrencia !== 'Não se repete' && !a.serieId) { a.serieId = a.id; db.series[a.id] = modeloSerie(a); }
  receberPedido(a);
  db.atividades.unshift(a);
  const resumo = `#${a.num} ${a.assunto} (${nomeCondo(a.condoId)})`;
  disparar('Atividade criada', { resumo, condoId: a.condoId, a });
  if (a.responsavel) disparar('Atividade atribuída', { resumo: resumo + ' para ' + nomeUser(a.responsavel), condoId: a.condoId, a });
  if (a.fornecedorId) disparar('Atividade criada com fornecedor', { resumo: resumo + ' para ' + nomeForn(a.fornecedorId), condoId: a.condoId, a });
  return a;
}
// o modelo de uma série recorrente: é dele que sai a próxima ocorrência
const CAMPOS_SERIE = ['condoId', 'tipo', 'categoria', 'assunto', 'prioridade', 'responsavel', 'fornecedorId', 'recorrencia', 'compartilhada', 'descricao', 'origem', 'obrig'];
const modeloSerie = a => ({ ...Object.fromEntries(CAMPOS_SERIE.map(k => [k, a[k]])), checklist: (a.checklist || []).map(c => ({ texto: c.texto, ok: false })), itens: a.itens || [] });

// ================= INÍCIO =================
rotas.home = () => {
  const L = doCondo(db.atividades);
  const ab = L.filter(aberta);
  const sete = ab.filter(a => a.prazo && diasAte(a.prazo) >= 0 && diasAte(a.prazo) <= 7);
  const minhas = ab.filter(a => a.responsavel === db.ui.userId);
  const venc = vencimentos().filter(v => v.perto), passou = venc.filter(v => v.falta < 0 && !v.ativ).length, perto = venc.filter(v => v.falta >= 0 && !v.ativ).length; // o que já é atividade conta lá
  const espera = semResposta(ab), esperaPassou = espera.filter(a => respostaDe(a).passou).length;
  const orcPend = doCondo(db.orcamentos).filter(o => !['Aprovado', 'Cancelado'].includes(o.status)).length;
  const atr = ab.filter(atrasada), minhasAtr = minhas.filter(atrasada), minhasHoje = minhas.filter(a => a.prazo && diasAte(a.prazo) === 0);
  const naoLidas = doCondo(db.conversas).filter(c => !c.lida && c.status !== 'Encerrada').length;
  const h = new Date().getHours(); const nome = esc(nomeUser(db.ui.userId).split(' ')[0]);
  const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const dataHoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const passos = primeirosPassos(db.ui.condo);
  // o resumo da Sindi: primeiro o que ela viu, depois o próximo passo
  const primeira = espera.find(a => respostaDe(a).passou) || minhasAtr[0] || atr[0] || minhasHoje[0];
  const partes = [espera.length && `${conta(espera.length, 'morador esperando', 'moradores esperando')} resposta`, atr.length && `${atr.length} atividade${atr.length > 1 ? 's' : ''} atrasada${atr.length > 1 ? 's' : ''}`, minhasHoje.length && `${minhasHoje.length} vencendo hoje com você`, naoLidas && `${naoLidas} conversa${naoLidas > 1 ? 's' : ''} sem ler`, passou && conta(passou, 'vencimento que passou da data', 'vencimentos que passaram da data'), perto && `${conta(perto, 'vencimento chegando', 'vencimentos chegando')}`].filter(Boolean);
  const resumo = partes.length ? `Já vi aqui: ${partes.length > 1 ? partes.slice(0, -1).join(', ') + ' e ' + partes.at(-1) : partes[0]}.${primeira ? ` Quer começar por <a href="#/atividade/${primeira.id}">${esc(primeira.assunto)}</a>?` : ''}` : passos ? 'Este prédio é novo por aqui. Vamos montar juntos? Os primeiros passos estão logo abaixo.' : 'Está tudo em dia por aqui. Aproveita o café com calma.';
  const kpi = (n, txt, icone, ir, atencao) => `<div class="card kpi ${atencao ? 'atencao' : ''}" data-go="${ir}" role="link" tabindex="0">${ic(icone, 42)}<div><div class="n">${n}</div><div class="muted">${txt}</div></div></div>`;
  const lista = (titulo, itens, ir, lado) => `<div class="card"><h3>${titulo}<span class="spacer"></span>${tag(itens.length, itens.length ? 'laranja' : 'verde')}</h3>${itens.length ? `<div class="lista-ativ">${itens.slice(0, 5).map(a => `
      <div class="it" data-go="#/atividade/${a.id}" role="link" tabindex="0">
        <div style="flex:1;min-width:0"><b>${esc(a.assunto)}</b><div class="small muted">${esc(nomeCondo(a.condoId))} · ${esc(a.tipo)}</div></div>
        ${lado ? lado(a) : `<span class="small ${atrasada(a) ? 'tag vermelho' : 'muted'}">${fmt(a.prazo)}</span>`}</div>`).join('')}</div>${itens.length > 5 || ir ? `<button class="link mt" data-go="${ir || '#/atividades'}">Ver tudo${itens.length > 5 ? ` (${itens.length})` : ''}</button>` : ''}` : '<div class="vazio"><img src="img/sindi-resolvido.png" alt="Sindi feliz"><span>Tudo resolvido por aqui.</span></div>'}</div>`;
  return `<div class="ola">
    <div><div class="etiqueta">${esc(dataHoje)}</div><h1>${saud}, ${nome}</h1><p class="sub" style="margin-bottom:0">Como está o prédio hoje?</p>
      <div class="fala-sindi"><img class="av" src="img/sindi-icone.png" alt="" style="width:36px;height:36px;border-radius:11px"><div class="msg ia">${resumo}</div></div>
      <div class="atalhos-rapidos"><a class="btn pri" href="#/nova">${ic('mais', 18)} Cadastrar atividade</a><button class="btn" data-act="sindi">Fala com a Sindi</button></div></div>
    <img class="cena" src="img/cena-jardim.png" alt="A Sindi acenando no jardim do prédio, com sol e nuvens">
  </div>
  ${passos}
  <div class="grid g4 kpis">
    ${kpi(atr.length, 'Atrasadas', 'guarda-chuva', '#/atividades/atrasadas', atr.length > 0)}
    ${kpi(sete.length, 'Vencem em 7 dias', 'calendario', '#/atividades/avencer')}
    ${kpi(ab.filter(a => a.status === 'Em andamento').length, 'Em andamento', 'regador', '#/atividades/andamento')}
    ${kpi(ab.filter(a => a.status === 'Aguardando assembleia').length, 'Aguardando assembleia', 'balao', '#/atividades/assembleia')}
    ${kpi(espera.length, 'Moradores esperando resposta', 'interfone', '#/atividades/esperando', esperaPassou > 0)}
    ${kpi(tmr(L) + ' dias', 'Tempo médio para resolver', 'nuvem', '#/estatisticas')}
    ${kpi(orcPend, 'Orçamentos em aberto', 'orcamento', '#/orcamentos')}
    ${kpi(venc.length, 'Vencidos ou perto de vencer', 'pasta', '#/vencimentos', venc.some(v => v.falta < 0))}
  </div>
  <section class="secao"><div class="etiqueta">Com você</div><div class="grid g3">
    ${lista('Atrasadas', minhasAtr, '#/atividades/atrasadas')}
    ${lista('Vencem hoje', minhasHoje)}
    ${lista('Nos próximos dias', minhas.filter(a => a.prazo && diasAte(a.prazo) > 0 && diasAte(a.prazo) <= 7), '#/atividades/avencer')}
  </div></section>
  <section class="secao"><div class="etiqueta">Moradores e equipe</div><div class="grid g2">
    ${lista('Esperando a primeira resposta', espera, '#/atividades/esperando', tagResposta)}
    ${lista('Equipe: atrasadas', ab.filter(a => atrasada(a) && a.responsavel !== db.ui.userId))}
    ${lista('Equipe: vencem hoje', ab.filter(a => a.responsavel !== db.ui.userId && a.prazo && diasAte(a.prazo) === 0))}
    ${lista('Equipe: próximos dias', ab.filter(a => a.responsavel !== db.ui.userId && a.prazo && diasAte(a.prazo) > 0 && diasAte(a.prazo) <= 7))}
  </div></section>
  <section class="secao"><div class="etiqueta">Novidades da Sindi</div><div class="card"><ul class="lista-predinho">${NOVIDADES.map(([d, t]) => `<li><b>${d}</b> · ${t}</li>`).join('')}</ul></div></section>`;
};
const NOVIDADES = [
  ['dez/2026', 'Visitas: chegou, conferiu, fotografou, saiu. O relatório fica pronto, com a hora de cada coisa.'],
  ['dez/2026', 'Conselho: cada conselheiro recebe um link, lê o resumo do mês e dá a opinião sobre orçamentos.'],
  ['dez/2026', 'Histórico de tudo: quem mudou, quando, e como era antes.'],
  ['dez/2026', 'Conta de valor alto pede o ok de uma segunda pessoa. Você escolhe o valor em Pagamentos, em Mais.'],
  ['dez/2026', 'Notificação com a regra do regimento, as fotos, o prazo para corrigir e o mesmo tratamento para todos.'],
  ['dez/2026', 'Meus prédios: quem precisa de você aparece primeiro.'],
  ['dez/2026', 'Vencimentos: AVCB, seguro, mandato, contratos e manutenções na mesma lista, com o comprovante.'],
  ['dez/2026', 'Pedido de morador tem prazo de resposta, próximo passo e mensagem pronta.'],
  ['dez/2026', 'Resumo do mês de cada prédio, pronto para o conselho.'],
  ['dez/2026', 'Telas mais leves: filtros e botões menos usados ficam guardados, e tudo cabe no celular.'],
  ['dez/2026', 'Se você começou a escrever, tocar fora da janela não apaga mais nada.'],
];

// ================= DASHBOARD =================
rotas.dashboard = () => {
  const L = doCondo(db.atividades);
  const res = L.filter(a => a.status === 'Resolvido');
  const dentro = res.filter(a => a.fechamento && a.prazo && a.fechamento <= a.prazo).length;
  const n = (v, t, ir) => `<div class="card ${ir ? 'abre' : ''}" ${ir ? `data-go="${ir}" role="link" tabindex="0"` : ''}><div class="n" style="font-size:26px;font-weight:700">${v}</div><div class="muted">${t}</div></div>`;
  return `<h1>Painel</h1><p class="sub">Indicadores de atividades e manutenções${db.ui.condo ? ' · ' + esc(nomeCondo(db.ui.condo)) : ''}.</p>
  <div class="grid g4 numeros">${n(L.length, 'Atividades', '#/atividades/')}${n(res.length, 'Concluídas')}${n(dentro, 'Feitas dentro do prazo')}${n(res.length - dentro, 'Feitas fora do prazo')}
  ${n(tmr(L) + ' dias', 'Tempo médio para resolver', '#/estatisticas')}${n(L.filter(atrasada).length, 'Atrasadas', '#/atividades/atrasadas')}${n(L.filter(a => a.status === 'Em andamento').length, 'Em andamento', '#/atividades/andamento')}${n(L.filter(a => a.status === 'Aguardando assembleia').length, 'Aguardando assembleia', '#/atividades/assembleia')}</div>
  <div class="grid g2 mt">
    <div class="card"><h3>Distribuição por grupo</h3><p class="small muted">Clique num grupo para ver as categorias dele.</p>${contar(L, a => grupoDe(a.categoria)).map(([g, v]) => `<div class="hbar" style="cursor:pointer" role="button" tabindex="0" aria-expanded="${dashGrupo === g}" data-act="dashGrupo" data-arg="${esc(g)}"><span>${dashGrupo === g ? '▾ ' : ''}${esc(g)}</span><div class="bar"><i style="width:${v / L.length * 100}%"></i></div><b>${v}</b></div>${dashGrupo === g ? `<div style="margin:0 0 8px 16px">${barras(contar(L.filter(a => grupoDe(a.categoria) === g), a => a.categoria))}</div>` : ''}`).join('') || '<p class="muted">Sem dados.</p>'}</div>
    <div class="card"><h3>Por tipo</h3>${barras(contar(L, a => a.tipo))}</div>
    <div class="card"><h3>Por prioridade</h3>${barras(PRIOS.map(p => [p, L.filter(a => a.prioridade === p).length]))}</div>
    <div class="card"><h3>Por origem</h3>${barras(contar(L, a => a.origem))}</div>
    <div class="card"><h3>Por condomínio</h3>${barras(contar(L, a => nomeCondo(a.condoId)))}</div>
    <div class="card"><h3>Por status</h3>${barras(STATUS.map(s => [s, L.filter(a => a.status === s).length]))}</div>
  </div>`;
};

let dashGrupo = '';
acoes.dashGrupo = g => { dashGrupo = dashGrupo === g ? '' : g; render(); };

// ================= ATIVIDADES =================
const fa = { tipo: 'Todas', busca: '', status: 'Abertas', preset: '', mes: 0, de: '', ate: '', cal: 'mes', dia: '' };
const PRESETS = { esperando: 'Esperando resposta', atrasadas: 'Atrasadas', avencer: 'Vencem em 7 dias', semprazo: 'Sem prazo', andamento: 'Em andamento', assembleia: 'Aguardando assembleia', agenda: 'Agenda (futuras)' };
function filtrarAtividades(semTipo) {
  let L = doCondo(db.atividades);
  if (!semTipo && fa.tipo !== 'Todas') L = L.filter(a => a.tipo === fa.tipo);
  if (fa.status === 'Abertas') L = L.filter(aberta); else if (fa.status !== 'Todas') L = L.filter(a => a.status === fa.status);
  const p = fa.preset;
  if (p === 'esperando') L = semResposta(L);
  if (p === 'atrasadas') L = L.filter(atrasada);
  if (p === 'avencer') L = L.filter(a => aberta(a) && a.prazo && diasAte(a.prazo) >= 0 && diasAte(a.prazo) <= 7);
  if (p === 'semprazo') L = L.filter(a => aberta(a) && !a.prazo);
  if (p === 'andamento') L = L.filter(a => a.status === 'Em andamento');
  if (p === 'assembleia') L = L.filter(a => a.status === 'Aguardando assembleia');
  if (p === 'agenda') L = L.filter(a => aberta(a) && a.abertura > hojeIso());
  if (fa.de) L = L.filter(a => a.prazo && a.prazo >= fa.de);
  if (fa.ate) L = L.filter(a => a.prazo && a.prazo <= fa.ate);
  if (fa.busca) { const b = semAcento(fa.busca); L = L.filter(a => semAcento(`${a.num} ${a.assunto} ${a.categoria} ${a.descricao}`).includes(b)); }
  return L.sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999'));
}
rotas.atividades = (preset) => {
  if (preset !== undefined) { fa.preset = preset; if (preset) fa.status = 'Abertas'; }
  const L = filtrarAtividades();
  const base = filtrarAtividades(true);
  const v = db.ui.viewAtiv;
  const usados = [fa.status !== 'Abertas', fa.preset, fa.de || fa.ate, fa.tipo !== 'Todas'].filter(Boolean).length;
  const vis = [['lista', 'Lista'], ['prioridade', 'Prioridade'], ['calendario', 'Calendário'], ['kanban', 'Kanban']];
  let corpo = '';
  if (v === 'lista') corpo = tabela([
    { t: 'Nº', f: a => '#' + a.num },
    { t: 'Atividade', f: a => `<b>${esc(a.assunto)}</b><div class="small muted">${esc(nomeCondo(a.condoId))} · ${tag(a.tipo)} ${tagResposta(a)}</div>` },
    { t: 'Prioridade', f: a => tag(a.prioridade, corPrio(a.prioridade)) },
    { t: 'Prazo', f: a => a.prazo ? `<span class="${atrasada(a) ? 'tag vermelho' : ''}">${fmt(a.prazo)}</span>${aberta(a) ? `<div class="small muted">${faltam(a.prazo)}</div>` : ''}` : '<span class="muted">sem prazo</span>' },
    { t: 'Status', f: a => `<select data-chg="statusLinha" data-arg="${a.id}" style="width:auto" aria-label="Status da #${a.num}">${STATUS.map(s => `<option ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}</select>` },
    { t: 'Responsável', f: a => `<select data-chg="respLinha" data-arg="${a.id}" style="width:auto" aria-label="Responsável pela #${a.num}"><option value="">—</option>${db.usuarios.map(u => `<option value="${u.id}" ${u.id === a.responsavel ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select>` },
  ], L, { attrs: a => `data-go="#/atividade/${a.id}"`, vazio: 'Nenhuma atividade com esses filtros.' });
  if (v === 'prioridade') corpo = `<div class="kanban">${PRIOS.map(p => colunaCards(p, L.filter(a => a.prioridade === p), false)).join('')}</div>`;
  if (v === 'kanban') { corpo = `<div class="kanban">${STATUS.map(s => colunaCards(s, (fa.status === 'Abertas' && s === 'Resolvido' ? doCondo(db.atividades).filter(a => a.status === 'Resolvido' && (fa.tipo === 'Todas' || a.tipo === fa.tipo)) : L).filter(a => a.status === s), true)).join('')}</div>`; depois(ligarKanban); }
  if (v === 'calendario') corpo = calendario(L);
  return `<div class="row mb"><div><h1>Atividades</h1><p class="sub">Chamados, manutenções, obras e vistorias num lugar só.</p></div><span class="spacer"></span>
    <button class="btn pri" data-go="#/nova">+ Cadastrar</button>${menuMais([`<button data-act="relatorioAtiv">Relatórios</button>`, `<button data-go="#/estatisticas">Estatísticas</button>`, `<button data-act="lixeira">Lixeira (${db.lixeira.length})</button>`, `<button data-act="manualAtiv">Ver manual</button>`])}</div>
  <div class="card mb filtros ${fa.mais ? 'aberto' : ''}">
    <div class="row"><input id="busca" type="search" placeholder="Assunto, nº ou categoria" aria-label="Pesquisar atividades" value="${esc(fa.busca)}">
      <select class="extra-cel" data-chg="faStatus" aria-label="Status">${['Abertas', 'Todas', ...STATUS].map(s => `<option ${s === fa.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select class="extra-cel" data-chg="faPreset" aria-label="Prazo"><option value="">Qualquer prazo</option>${Object.entries(PRESETS).map(([k, t]) => `<option value="${k}" ${k === fa.preset ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button class="btn abre-filtros ${fa.mais ? 'on' : ''}" data-act="faMais" aria-expanded="${!!fa.mais}">Filtros${usados ? ` <b>${usados}</b>` : ''}</button></div>
    <div class="row mt extra"><label class="small muted">Prazo de <input type="date" data-chg="faDe" value="${fa.de}"></label><label class="small muted">até <input type="date" data-chg="faAte" value="${fa.ate}"></label>
      ${db.config.filtrosSalvos.length ? `<select data-chg="usarFiltro" aria-label="Filtros salvos"><option value="">Filtros salvos…</option>${db.config.filtrosSalvos.map((f, i) => `<option value="${i}">${esc(f.nome)}</option>`).join('')}</select>` : ''}<button class="btn sm" data-act="salvarFiltro">Salvar este filtro</button>${usados ? '<button class="link" data-act="faLimpar">Limpar filtros</button>' : ''}</div>
    <div class="row small mt extra-cel tipos" role="group" aria-label="Tipo de atividade">${['Todas', ...TIPOS].map(t => `<button class="btn sm ${t === fa.tipo ? 'on' : ''}" data-act="faTipo" data-arg="${t}">${t} <b>${t === 'Todas' ? base.length : base.filter(a => a.tipo === t).length}</b></button>`).join('')}</div>
  </div>
  <div class="row mb"><span class="small muted" role="status">${L.length} ${L.length === 1 ? 'atividade' : 'atividades'}</span><span class="spacer"></span><div class="modos" role="group" aria-label="Jeito de ver">${vis.map(([k, t]) => `<button class="btn sm ${k === v ? 'on' : ''}" aria-pressed="${k === v}" data-act="viewAtiv" data-arg="${k}">${t}</button>`).join('')}</div></div>${corpo}`;
};
function colunaCards(titulo, itens, arrastar) {
  return `<div class="col" data-col="${titulo}"><h3><span>${titulo}</span>${tag(itens.length)}</h3>${itens.map(a => `
    <div class="kcard" ${arrastar ? `draggable="true" data-id="${a.id}"` : ''} data-go="#/atividade/${a.id}">
      <div class="row small">${tag(a.tipo)}<span class="muted">#${a.num}</span></div>
      <div class="t">${esc(a.assunto)}</div>
      <div class="row small"><span class="muted">${esc(nomeCondo(a.condoId))}</span><span class="spacer"></span><span class="${atrasada(a) ? 'tag vermelho' : 'muted'}">${fmt(a.prazo)}</span></div>
    </div>`).join('') || '<p class="small muted">Vazio</p>'}</div>`;
}
function ligarKanban() {
  $$('.kcard[draggable]').forEach(c => c.addEventListener('dragstart', e => e.dataTransfer.setData('id', c.dataset.id)));
  $$('.col').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', () => col.classList.remove('over'));
    col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('over'); mudarStatus(e.dataTransfer.getData('id'), col.dataset.col); });
  });
}
// dias em que uma atividade que se repete ainda vai aparecer, até uma data
function previstas(a, ate) {
  if (!a.prazo || !aberta(a)) return [];
  if (a.checklistId) { const ck = checklist(a.checklistId); return ck && ultimaAberta(ck) === a ? agendadas(ck, ate) : []; }
  const rec = (db.series[a.serieId] || a).recorrencia, L = [];
  for (let p = proxData(a.prazo, rec); p && p <= ate && L.length < 60; p = proxData(p, rec)) L.push(ajusteFimDeSemana(p));
  return L;
}
function eventosDoPeriodo(L, ate) {
  const evs = {};
  const add = (dia, a, prev) => (evs[dia] = evs[dia] || []).push({ a, prev });
  for (const a of L) {
    if (a.prazo) add(a.prazo, a, false);
    for (const p of previstas(a, iso(ate))) add(p, a, true);
  }
  return evs;
}
function calendario(L) {
  const modos = `<span class="spacer"></span>${[['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia']].map(([k, t]) => `<button class="btn sm ${fa.cal === k ? 'on' : ''}" data-act="calModo" data-arg="${k}">${t}</button>`).join('')}`;
  if (fa.cal !== 'mes') {
    const d0 = fa.dia || hojeIso(); const ini = fa.cal === 'dia' ? d0 : somaDias(d0, -dataDe(d0).getDay()); const n = fa.cal === 'dia' ? 1 : 7;
    const evs = eventosDoPeriodo(L, dataDe(somaDias(ini, n)));
    const dias = [...Array(n)].map((_, i) => somaDias(ini, i));
    return `<div class="row mb"><button class="btn sm" data-act="mes" data-arg="-1" aria-label="Anterior">${ic('voltar', 16)}</button><b style="min-width:200px;text-align:center">${fa.cal === 'dia' ? dataDe(ini).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Semana de ' + fmt(ini) + ' a ' + fmt(dias[6])}</b><button class="btn sm" data-act="mes" data-arg="1" aria-label="Próximo">${ic('avancar', 16)}</button><button class="btn sm" data-act="mes" data-arg="0">Hoje</button>${modos}</div>
      <div class="grid semana" style="--dias:${n}">${dias.map(s => `<div class="card" ${s === hojeIso() ? 'style="border-color:var(--ceu)"' : ''}><b>${dataDe(s).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' })}</b>
        ${(evs[s] || []).map(({ a, prev }) => `<div class="kcard ${prev ? 'muted' : ''}" style="margin-top:8px;${prev ? 'border-style:dashed' : ''}" data-go="#/atividade/${a.id}"><div class="small">${prev ? 'prevista · ' : ''}${tag(a.tipo)}</div><div class="t">${esc(a.assunto)}</div><div class="small muted">${esc(nomeCondo(a.condoId))} · ${esc(nomeUser(a.responsavel))}</div></div>`).join('') || '<p class="small muted">Nada agendado.</p>'}</div>`).join('')}</div>`;
  }
  const base = hoje(); base.setDate(1); base.setMonth(base.getMonth() + fa.mes);
  const ini = new Date(base); ini.setDate(1 - ini.getDay());
  const fimMes = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  const evs = {};
  const add = (dia, html) => (evs[dia] = evs[dia] || []).push(html);
  for (const a of L) {
    if (a.prazo) add(a.prazo, `<span class="ev ${atrasada(a) ? 'atr' : ''}" data-go="#/atividade/${a.id}" title="${esc(a.assunto)}">${esc(a.assunto)}</span>`);
    for (const p of previstas(a, iso(fimMes))) add(p, `<span class="ev prev" data-go="#/atividade/${a.id}" title="Prevista: ${esc(a.assunto)}">${ic('repetir', 12)} ${esc(a.assunto)}</span>`);
  }
  const dias = []; const d = new Date(ini);
  for (let i = 0; i < 42; i++) { const s = iso(d); dias.push(`<div class="d ${d.getMonth() !== base.getMonth() ? 'fora' : ''} ${s === hojeIso() ? 'hoje' : ''}"><span class="num" data-sem="${DIAS_SEMANA[d.getDay()]}">${d.getDate()}</span>${(evs[s] || []).join('')}</div>`); d.setDate(d.getDate() + 1); }
  return `<div class="row mb"><button class="btn sm" data-act="mes" data-arg="-1" aria-label="Anterior">${ic('voltar', 16)}</button><b style="min-width:160px;text-align:center">${base.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</b><button class="btn sm" data-act="mes" data-arg="1" aria-label="Próximo">${ic('avancar', 16)}</button><button class="btn sm" data-act="mes" data-arg="0">Hoje</button>
    <span class="small muted">Tracejado: ainda vai se repetir.</span>${modos}</div>
    <div class="cal">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(x => `<div class="h">${x}</div>`).join('')}${dias.join('')}</div>`;
}
acoes.mes = n => { const passo = { mes: 1, semana: 7, dia: 1 }[fa.cal]; if (fa.cal === 'mes') fa.mes = n === '0' ? 0 : fa.mes + Number(n); else fa.dia = n === '0' ? hojeIso() : somaDias(fa.dia || hojeIso(), Number(n) * passo); render(); };
acoes.calModo = m => { fa.cal = m; fa.dia = fa.dia || hojeIso(); render(); };
acoes.faDe = (_, el) => { fa.de = el.value; render(); };
acoes.faAte = (_, el) => { fa.ate = el.value; render(); };
acoes.salvarFiltro = () => formulario({ titulo: 'Salvar este filtro', campos: [{ k: 'nome', rotulo: 'Nome do filtro', obrig: true, dica: 'Ex.: Urgentes do Jardim' }], aoSalvar: d => { db.config.filtrosSalvos.push({ nome: d.nome, f: { tipo: fa.tipo, busca: fa.busca, status: fa.status, preset: fa.preset, de: fa.de, ate: fa.ate } }); toast('Filtro salvo.'); } });
acoes.usarFiltro = (_, el) => { const f = db.config.filtrosSalvos[el.value]; if (!f) return; Object.assign(fa, f.f); location.hash = '#/atividades/' + (fa.preset || ''); render(); };
acoes.viewAtiv = v => { db.ui.viewAtiv = v; salvar(); render(); };
acoes.faMais = () => { fa.mais = !fa.mais; render(); };
acoes.faLimpar = () => { Object.assign(fa, { tipo: 'Todas', busca: '', status: 'Abertas', preset: '', de: '', ate: '' }); if (location.hash === '#/atividades/') render(); else location.hash = '#/atividades/'; };
acoes.faTipo = t => { fa.tipo = t; render(); };
acoes.faStatus = (_, el) => { fa.status = el.value; render(); };
acoes.faPreset = (_, el) => { location.hash = '#/atividades/' + el.value; };
acoes.statusLinha = (id, el) => mudarStatus(id, el.value);
acoes.respLinha = (id, el) => { const a = ativ(id); a.responsavel = el.value; salvar(); if (el.value) disparar('Atividade atribuída', { resumo: `#${a.num} ${a.assunto} para ${nomeUser(el.value)}`, condoId: a.condoId }); toast('Responsável atualizado'); };
document.addEventListener('input', e => { if (e.target.id === 'busca') { fa.busca = e.target.value; clearTimeout(e.target._t); e.target._t = setTimeout(() => { const pos = e.target.selectionStart; render(); const b = $('#busca'); b.focus(); b.setSelectionRange(pos, pos); }, 250); } });

function mudarStatus(id, status) {
  const a = ativ(id); if (!a || a.status === status) return render();
  if (status === 'Resolvido') return finalizar(id);
  const reaberta = a.status === 'Resolvido';
  a.status = status; a.fechamento = '';
  a.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: `Status alterado para "${status}".`, publico: false });
  if (reaberta) disparar('Atividade reaberta', { resumo: `#${a.num} ${a.assunto}`, condoId: a.condoId });
  salvar(); render(); toast('Status: ' + status);
}
// fecha a atividade, dispara os avisos e devolve a próxima ocorrência, quando ela se repete
function concluir(a, solucao, publico = true) {
  a.status = 'Resolvido'; a.solucao = solucao; a.fechamento = hojeIso();
  a.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: 'Finalizada: ' + corrigir(solucao), publico });
  const resumo = `#${a.num} ${a.assunto} foi concluída`;
  disparar('Atividade finalizada', { resumo, condoId: a.condoId, a, semMorador: !ehPedido(a) });
  if (a.compartilhada) disparar('Atividade compartilhada finalizada', { resumo, condoId: a.condoId, a });
  if (a.tipo.startsWith('Manutenção')) disparar('Manutenção finalizada', { resumo, condoId: a.condoId, a });
  if (a.tipo === 'Obra') disparar('Obra finalizada', { resumo, condoId: a.condoId, a });
  const ck = checklist(a.checklistId); if (ck) return proximaOcorrencia(ck, a.prazo);
  const modelo = db.series[a.serieId];
  const nova = !modelo || modelo.recorrencia === 'Não se repete' || !a.prazo ? null : criarAtividade({ ...modelo, serieId: a.serieId, status: 'Pendente', solucao: '', fechamento: '', acompanhamentos: [], checklist: modelo.checklist.map(c => ({ ...c })),
    abertura: proxData(a.abertura || a.prazo, modelo.recorrencia), prazo: proxData(a.prazo, modelo.recorrencia) });
  manutencaoFeita(a, nova);
  return nova;
}
function finalizar(id) {
  const a = ativ(id);
  if (a.checklist?.length) return finalizarChecklist(a);
  abrirModal({ titulo: 'Finalizar atividade #' + a.num, corpo: `<p><b>${esc(a.assunto)}</b></p><label class="f"><span>O que foi feito (solução) *</span><textarea id="solucao"></textarea></label>
    ${a.recorrencia !== 'Não se repete' ? `<p class="small muted">Esta atividade se repete (${a.recorrencia}). Ao finalizar, a próxima ocorrência é criada sozinha.</p>` : ''}`,
    rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn ok" id="btnFin">${ic('check', 17)} Finalizar</button>`,
    aoAbrir: () => {
      $('#btnFin').onclick = () => {
        const s = $('#solucao').value.trim(); if (!s) return toast('Me conta o que foi feito.');
        const nova = concluir(a, s);
        salvar(); fecharModal(); render(); insightsFinal(a, nova);
      };
    } });
}

// o que a Sindi tira de uma atividade que acabou de ser resolvida
function insightsFinal(a, nova) {
  const dias = Math.max(0, Math.round((dataDe(a.fechamento) - dataDe(a.abertura)) / 86400000));
  const iguais = db.atividades.filter(x => x.id !== a.id && x.status === 'Resolvido' && x.categoria === a.categoria && x.fechamento);
  const media = tmr(iguais);
  const repetidas = db.atividades.filter(x => x.id !== a.id && x.condoId === a.condoId && x.categoria === a.categoria && diasAte(x.abertura) >= -90).length;
  const noPrazo = !a.prazo || a.fechamento <= a.prazo;
  abrirModal({ titulo: 'Resolvido', corpo: `<div class="row"><img src="img/sindi-resolvido.png" alt="Sindi comemorando" style="height:110px"><div style="flex:1">
    <p><b>#${a.num} ${esc(a.assunto)}</b> foi resolvida em <b>${dias} dia(s)</b>${iguais.length ? `, ${dias <= media ? 'mais rápido que' : 'acima da'} média de ${media} dia(s) em ${esc(a.categoria)}` : ''}.</p>
    <ul class="lista-predinho"><li>${noPrazo ? 'Dentro do prazo.' : 'Passou do prazo de ' + fmt(a.prazo) + '.'}</li>
      ${repetidas >= 2 ? `<li>Já são ${repetidas + 1} atividades de ${esc(a.categoria)} neste condomínio em 90 dias. Vale olhar a causa ou o inventário.</li>` : ''}
      ${a.fornecedorId ? `<li>Fornecedor: ${esc(nomeForn(a.fornecedorId))}. Que tal registrar a avaliação dele em Fornecedores?</li>` : ''}
      ${nova ? `<li>Já agendei a próxima ocorrência para ${fmt(nova.prazo)} (#${nova.num}).</li>` : ''}</ul></div></div>`,
    rodape: `<button class="btn pri" data-fechar>Fechar</button>` });
}

// ================= CADASTRO (IA ou manual) =================
let rascunhoAtiv = null;
rotas.nova = () => {
  if (rascunhoAtiv) return revisaoAtividade();
  const pre = db.ui.textoNova || ''; const preCondo = db.ui.condoNova || db.ui.condo || '';
  return `<div class="row"><button class="btn sm" data-go="#/atividades">← Voltar</button></div>
  <div style="max-width:680px;margin:20px auto;text-align:center">
    <img src="img/sindi-pensando.png" alt="Sindi pensando" class="sindi-nova"><h1>O que aconteceu no prédio?</h1>
    <p class="sub">Conta em poucas palavras ou fala. A Sindi anota, sugere prazo e fornecedor, e você confere antes de salvar.</p>
    <div class="card" style="text-align:left">
      <label class="f"><span>Condomínio</span><select id="novaCondo"><option value="">Deixe a Sindi descobrir pelo texto</option>${db.condominios.map(c => `<option value="${c.id}" ${c.id === preCondo ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
      <textarea id="novaTexto" aria-label="O que aconteceu no prédio" placeholder="Ex.: O elevador do bloco A está parando entre andares, urgente.">${esc(pre)}</textarea>
      <div class="row mt"><button class="btn" data-act="ditar" data-arg="novaTexto">Falar</button>
      <label class="btn">Anexar foto<input type="file" accept="image/*" id="novaFoto" hidden></label><span id="fotoNome" class="small muted"></span>
      <span class="spacer"></span><button class="btn ia" data-act="gerarAtiv">Pode deixar comigo</button></div>
    </div>
    <p class="muted mt">Prefere fazer manualmente? Comece pelo tipo:</p>
    <div class="row" style="justify-content:center">${TIPOS.map(t => `<button class="btn sm" data-act="manualTipo" data-arg="${t}">${t}</button>`).join('')}</div>
  </div>`;
};
document.addEventListener('change', e => { if (e.target.id === 'novaFoto' && e.target.files[0]) { db.ui.fotoNova = e.target.files[0].name; $('#fotoNome').textContent = 'Anexo: ' + e.target.files[0].name; } });
acoes.gerarAtiv = () => {
  const t = $('#novaTexto').value.trim(); if (!t) return toast('Me conta o que aconteceu primeiro.');
  rascunhoAtiv = { ...classificar(t, $('#novaCondo').value), abertura: hojeIso(), origem: db.ui.origemNova || 'Portal Web', responsavel: db.ui.userId, anexos: db.ui.fotoNova ? [db.ui.fotoNova] : [], conversaId: db.ui.conversaNova || '', ...pedidoDaConversa(db.ui.conversaNova) };
  db.ui.textoNova = ''; db.ui.condoNova = ''; db.ui.fotoNova = ''; render();
};
acoes.manualTipo = t => { rascunhoAtiv = { tipo: t, prioridade: 'Normal', abertura: hojeIso(), condoId: db.ui.condo || '', responsavel: db.ui.userId, faltando: [], manual: true }; render(); };
function revisaoAtividade() {
  const r = rascunhoAtiv;
  return `<div class="row"><button class="btn sm" data-act="voltarNova">← Voltar</button></div>
  <div style="max-width:820px;margin:16px auto">
    <h1>${r.manual ? 'Preencha os campos da atividade' : 'Confira o que a Sindi anotou'}</h1>
    <p class="sub">${r.manual ? 'Cadastro manual.' : 'Já vi aqui e preenchi o que deu. Ajuste o que quiser.'}</p>
    ${r.faltando?.length ? `<div class="card mb" style="background:var(--salvia-t)"><b>A Sindi precisa saber:</b><ul>${r.faltando.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
    <div class="card"><form class="grid g2" id="frmAtiv" onsubmit="return false">${CAMPOS_ATIV.map(f => `<div style="${f.inteiro ? 'grid-column:1/-1' : ''}">${campo(f, r[f.k])}</div>`).join('')}</form>
    <div class="row"><span class="spacer"></span><button class="btn" data-act="voltarNova">Cancelar</button><button class="btn pri" data-act="salvarNova">Cadastrar atividade</button></div></div>
  </div>`;
}
acoes.voltarNova = () => { rascunhoAtiv = null; render(); };
acoes.salvarNova = () => {
  const d = lerCampos(CAMPOS_ATIV, $('#frmAtiv'));
  const falta = CAMPOS_ATIV.filter(f => f.obrig && !d[f.k]); if (falta.length) return toast('Preencha: ' + falta.map(f => f.rotulo).join(', '));
  const extra = { anexos: rascunhoAtiv.anexos || [], ...(d.solicitante === 'Morador' && rascunhoAtiv.morador ? { morador: rascunhoAtiv.morador } : {}) };
  const conv = rascunhoAtiv.conversaId; rascunhoAtiv = null; db.ui.origemNova = ''; db.ui.conversaNova = '';
  const a = criarAtividade({ ...d, ...extra, abertura: d.abertura || hojeIso() });
  if (conv) { const c = db.conversas.find(x => x.id === conv); if (c) c.atividadeId = a.id; }
  salvar(); location.hash = '#/atividade/' + a.id; toast('Anotei. Atividade #' + a.num + ' cadastrada.');
};

// ================= FICHA DA ATIVIDADE =================
const CHECKLISTS = {
  'salao|festa|churrasq': ['Mesas', 'Cadeiras', 'Churrasqueira, grelha e utensílios', 'Geladeira', 'Freezer', 'Fogão', 'Pia e bancada', 'Iluminação', 'Ventiladores', 'Banheiros', 'Piso e paredes', 'Portas e fechaduras', 'Limpeza geral'],
  'portaria': ['Interfone funcionando', 'Câmeras gravando', 'Livro de ocorrências em dia', 'Controle de acesso de visitantes', 'Iluminação externa'],
  'piscina': ['Água limpa e tratada (pH e cloro)', 'Bordas e piso sem risco de queda', 'Placas de regras visíveis', 'Ralo com proteção', 'Chuveiros funcionando'],
  'garagem': ['Iluminação', 'Sinalização das vagas', 'Portão automático', 'Extintores', 'Sem infiltrações ou vazamentos'],
  'avcb|incendio': ['Extintores na validade', 'Hidrantes e mangueiras', 'Iluminação de emergência', 'Rotas de fuga desobstruídas', 'Alarme de incêndio testado', 'Sinalização de saída'],
};
function gerarChecklist(a) {
  const t = semAcento(a.assunto + ' ' + a.descricao);
  const k = Object.keys(CHECKLISTS).find(k => new RegExp(k).test(t));
  return (k ? CHECKLISTS[k] : ['Estado geral de conservação', 'Limpeza', 'Iluminação', 'Itens de segurança', 'Sinais de infiltração ou rachaduras']).map(texto => ({ texto, ok: false }));
}
rotas.atividade = id => {
  const a = ativ(id); if (!a) return `<p>Atividade não encontrada. <a href="#/atividades">Voltar</a></p>`;
  const orcs = db.orcamentos.filter(o => o.atividadeId === a.id);
  const itensInv = (db.inventario[a.condoId]?.itens || []);
  const vinc = itensInv.filter(i => (a.itens || []).includes(i.id));
  const info = (t, v) => `<div><b>${t}</b>${v}</div>`;
  return `<div class="row no-print"><button class="btn sm" data-go="#/atividades">← Atividades</button><span class="spacer"></span>
    <button class="btn sm" data-act="editarAtiv" data-arg="${a.id}">Editar</button>${menuMais([`<button data-act="compartilharAtiv" data-arg="${a.id}">${a.compartilhada ? 'Parar de compartilhar' : 'Compartilhar com condôminos'}</button>`, `<button data-act="emailForn" data-arg="${a.id}">E-mail ao fornecedor</button>`, `<button data-act="imprimirFicha">Gerar relatório</button>`, `<button data-act="duplicarAtiv" data-arg="${a.id}">Duplicar</button>`, botaoHistorico('atividades', a.id), `<button data-act="excluirAtiv" data-arg="${a.id}">Excluir</button>`], 'sm')}</div>
  <div class="mt"><div class="etiqueta">#${a.num} · ${esc(nomeCondo(a.condoId))}</div><h1>${esc(a.assunto)}</h1><div class="row">${tag(a.status, corStatus(a.status))}${atrasada(a) ? tag(`Atrasada, venceu ${faltam(a.prazo)}`, 'vermelho') : aberta(a) && a.prazo ? tag(`Vence ${faltam(a.prazo)}`) : ''}</div></div>
  <div class="grid mt tres-dois ficha-ativ">
    <div>
      ${cartaoPedido(a)}
      <div class="card">
        <div class="row mb">${tag(a.tipo)}${tag(a.prioridade, corPrio(a.prioridade))}${a.compartilhada ? tag('Compartilhada com condôminos', 'verde') : ''}</div>
        <div class="info">${info('Categoria', esc(a.categoria || '—'))}${info('Origem', esc(a.origem))}${info('Responsável', esc(nomeUser(a.responsavel)))}
          ${info('Fornecedor', esc(nomeForn(a.fornecedorId)))}${info('Aberta em', fmt(a.abertura))}${info('Prazo', `<span class="${atrasada(a) ? 'tag vermelho' : ''}">${fmt(a.prazo)}</span>`)}
          ${info('Repetição', checklist(a.checklistId) ? esc(quandoRepete(checklist(a.checklistId))) : esc(a.recorrencia) + (a.serieId ? ' · série' : ''))}${info('Concluída em', fmt(a.fechamento))}${info('Anexos', (a.anexos || []).map(esc).join(', ') || '—')}
          ${info('Grupo', esc(grupoDe(a.categoria)))}${info('Solicitante', a.solicitante === 'Morador' ? (a.morador ? `${esc(a.morador.nome)} · unidade ${esc(a.morador.unidade)}` : 'Morador') : 'Equipe')}${info('Compartilhada', a.compartilhada ? 'Sim, com os condôminos' : `Não <a href="#" data-act="compartilharAtiv" data-arg="${a.id}">compartilhar</a>`)}</div>
        <h3 class="mt">Descrição</h3><p style="white-space:pre-wrap">${esc(a.descricao) || '<span class="muted">Sem descrição.</span>'}</p>
        ${a.solucao ? `<h3>Solução</h3><p>${esc(a.solucao)}</p>` : ''}
      </div>
      ${cartaoOrigem(a)}${cartaoVisita(a)}
      ${a.tipo === 'Vistoria' || a.checklist?.length ? cartaoChecklist(a) : ''}
      <div class="card mt"><h3>Acompanhamentos (${a.acompanhamentos.length})</h3>
        <div class="timeline">${a.acompanhamentos.slice().reverse().map(c => `<div class="it ${c.publico ? '' : 'int'}"><div class="small muted">${fmt(c.data)} · ${esc(nomeUser(c.autor))} · ${c.publico ? 'público' : 'interno'}</div>${esc(c.texto)}</div>`).join('') || '<p class="muted">Nenhum acompanhamento ainda.</p>'}</div>
        <textarea id="novoAcomp" aria-label="Novo acompanhamento" placeholder="Escreva um acompanhamento…" class="mt"></textarea>
        <div class="row mt"><label class="chk"><input type="checkbox" id="acompPub" ${db.config.acompPublicos ? 'checked' : ''}> Visível para os condôminos</label><span class="spacer"></span><button class="btn pri" data-act="addAcomp" data-arg="${a.id}">Adicionar acompanhamento</button></div>
      </div>
    </div>
    <div>
      <div class="acao-principal">${a.status === 'Resolvido' ? `<button class="btn" style="width:100%" data-act="reabrir" data-arg="${a.id}">${ic('desfazer', 16)} Reabrir atividade</button>` : `<button class="btn ok" style="width:100%;padding:11px" data-act="finalizarAtiv" data-arg="${a.id}">${ic('check', 18)} Finalizar</button>`}
      <div class="card mt"><label class="f"><span>Status</span><select data-chg="statusLinha" data-arg="${a.id}">${STATUS.map(s => `<option ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div></div>
      <div class="card mt"><div class="row"><h3 style="flex:1">Orçamentos</h3><button class="btn sm ia" data-act="novoOrcDeAtiv" data-arg="${a.id}">+ Criar orçamento</button></div>
        ${orcs.map(o => `<div class="row" style="padding:6px 0;cursor:pointer" data-go="#/orcamento/${o.id}"><span style="flex:1">#${o.num} ${esc(o.titulo)}</span>${tag(o.status, o.status === 'Aprovado' ? 'verde' : 'laranja')}</div>`).join('') || '<p class="muted small">Nenhum orçamento.</p>'}</div>
      <div class="card mt"><h3>Seguidores</h3><p class="small muted">Quem segue recebe os avisos desta atividade.</p>
        <div class="row">${(a.seguidores || []).map(u => `<span class="tag azul">${esc(nomeUser(u))} <a href="#" data-act="deixarSeguir" data-arg="${a.id}|${u}">×</a></span>`).join('') || '<span class="small muted">Ninguém segue ainda.</span>'}</div>
        <select data-chg="seguir" data-arg="${a.id}" class="mt" aria-label="Adicionar seguidor"><option value="">+ Adicionar seguidor…</option>${db.usuarios.filter(u => !(a.seguidores || []).includes(u.id)).map(u => `<option value="${u.id}">${esc(u.nome)}</option>`).join('')}</select></div>
      ${a.checklistId ? '' : `<div class="card mt"><h3>Itens do inventário</h3>
        ${vinc.map(i => `<div class="row small" style="padding:4px 0"><span style="flex:1">${esc(i.nome)} · ${esc(i.local || '')}</span><button class="btn sm" data-act="desvincItem" data-arg="${a.id}|${i.id}">×</button></div>`).join('') || '<p class="muted small">Nenhum item vinculado.</p>'}
        ${itensInv.length ? `<select data-chg="vincItem" data-arg="${a.id}" class="mt" aria-label="Vincular item do inventário"><option value="">+ Vincular item…</option>${itensInv.filter(i => !vinc.includes(i)).map(i => `<option value="${i.id}">${esc(i.nome)}</option>`).join('')}</select>` : '<p class="small muted">Este condomínio ainda não tem inventário.</p>'}</div>`}
    </div>
  </div>`;
};
acoes.finalizarAtiv = id => finalizar(id);
acoes.reabrir = id => mudarStatus(id, 'Pendente');
acoes.addAcomp = id => { const t = $('#novoAcomp').value.trim(); if (!t) return toast('Escreve o acompanhamento primeiro.'); ativ(id).acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: corrigir(t), publico: $('#acompPub').checked }); salvar(); render(); };
acoes.seguir = (id, el) => { if (!el.value) return; const a = ativ(id); a.seguidores = [...(a.seguidores || []), el.value]; salvar(); render(); };
acoes.deixarSeguir = arg => { const [id, u] = arg.split('|'); const a = ativ(id); a.seguidores = (a.seguidores || []).filter(x => x !== u); salvar(); render(); };
acoes.vincularMorador = id => { const a = ativ(id); formulario({ titulo: 'Vincular morador', campos: [{ k: 'nome', rotulo: 'Nome do morador', obrig: true }, { k: 'unidade', rotulo: 'Unidade', obrig: true }, { k: 'contato', rotulo: 'WhatsApp ou e-mail' }], valores: a.morador || {}, aoSalvar: d => { a.morador = d; a.solicitante = 'Morador'; } }); };
acoes.editarAtiv = id => {
  const a = ativ(id);
  const aplicar = (d, serie) => { const mudouResp = d.responsavel && d.responsavel !== a.responsavel; Object.assign(a, d); if (a.prazo && !a.checklistId) a.prazo = ajusteFimDeSemana(a.prazo);
    if (a.serieId) { if (serie) { if (a.recorrencia === 'Não se repete') delete db.series[a.serieId]; else db.series[a.serieId] = modeloSerie(a); } }
    else if (a.recorrencia !== 'Não se repete') { a.serieId = a.id; db.series[a.id] = modeloSerie(a); }
    if (mudouResp) disparar('Atividade atribuída', { resumo: `#${a.num} ${a.assunto} para ${nomeUser(a.responsavel)}`, condoId: a.condoId, a }); };
  formulario({ titulo: 'Editar atividade #' + a.num, campos: a.checklistId ? CAMPOS_ATIV.filter(f => f.k !== 'recorrencia') : CAMPOS_ATIV, valores: a, largo: true, textoSalvar: a.serieId ? 'Continuar' : 'Salvar', aoSalvar: d => {
    if (!a.serieId) return aplicar(d, false);
    setTimeout(() => abrirModal({ titulo: 'Esta atividade faz parte de uma série', corpo: `<p>A mudança vale só para esta ocorrência ou para a série inteira, incluindo as próximas?</p>`,
      rodape: `<button class="btn" id="btnSo">Só esta ocorrência</button><button class="btn pri" id="btnSerie">A série inteira</button>`,
      aoAbrir: () => { $('#btnSo').onclick = () => { aplicar(d, false); salvar(); fecharModal(); render(); toast('Alterei só esta ocorrência.'); }; $('#btnSerie').onclick = () => { aplicar(d, true); salvar(); fecharModal(); render(); toast('Alterei a série inteira.'); }; } }));
  } });
};
acoes.duplicarAtiv = id => { const a = ativ(id), semRespostas = Object.fromEntries(Object.entries(a).filter(([k]) => !/^(ck|foto)_/.test(k)));
  const n = criarAtividade({ ...semRespostas, id: undefined, num: undefined, serieId: undefined, checklistId: undefined, veioDe: undefined, checklist: a.checklist?.map(c => ({ ...c, ok: false })), status: 'Pendente', acompanhamentos: [], solucao: '', fechamento: '', abertura: hojeIso() }); salvar(); location.hash = '#/atividade/' + n.id; toast('Duplicada como #' + n.num); };
acoes.compartilharAtiv = id => { const a = ativ(id); a.compartilhada = !a.compartilhada; salvar(); render(); };
acoes.emailForn = id => { const a = ativ(id); const f = forn(a.fornecedorId); if (!f) return toast('Defina um fornecedor na atividade.'); location.href = `mailto:${f.email}?subject=${encodeURIComponent(`${nomeCondo(a.condoId)} · #${a.num} ${a.assunto}`)}&body=${encodeURIComponent(`Olá, ${f.contato || f.nome}!\n\n${a.descricao || a.assunto}\n\nPrazo: ${fmt(a.prazo)}\n\nObrigado,\n${db.empresa.nome}`)}`; };
// excluir não pede confirmação: vai para a lixeira e o aviso traz o "Desfazer"
acoes.imprimirFicha = () => imprimir();
acoes.excluirAtiv = id => { const a = ativ(id); db.atividades = db.atividades.filter(x => x.id !== id); db.lixeira.unshift({ item: a, quando: hojeIso(), por: db.ui.userId });
  const ck = aberta(a) && checklist(a.checklistId), seguinte = ck && !ultimaAberta(ck) ? proximaOcorrencia(ck, a.prazo) : null; // tirar um dia da agenda não para a série
  salvar(); location.hash = '#/atividades';
  toast(`#${a.num} foi para a lixeira.`, { desfazer: () => { db.lixeira = db.lixeira.filter(l => l.item.id !== a.id); if (seguinte) db.atividades = db.atividades.filter(x => x.id !== seguinte.id); db.atividades.unshift(a); location.hash = '#/atividade/' + a.id; } }); };
acoes.vincItem = (id, el) => { if (!el.value) return; const a = ativ(id); a.itens = [...(a.itens || []), el.value]; salvar(); render(); };
acoes.desvincItem = arg => { const [id, item] = arg.split('|'); const a = ativ(id); a.itens = (a.itens || []).filter(x => x !== item); salvar(); render(); };
acoes.lixeira = () => abrirModal({ titulo: 'Lixeira', largo: true, corpo: db.lixeira.length ? db.lixeira.map((l, i) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--linha)"><div style="flex:1"><b>#${l.item.num} ${esc(l.item.assunto)}</b><div class="small muted">${esc(nomeCondo(l.item.condoId))} · excluída em ${fmt(l.quando)} por ${esc(nomeUser(l.por))}</div></div><button class="btn sm" data-act="restaurar" data-arg="${i}">Restaurar</button></div>`).join('') : '<p class="muted">A lixeira está vazia.</p>' });
acoes.restaurar = i => { const [l] = db.lixeira.splice(Number(i), 1); db.atividades.unshift(l.item); salvar(); fecharModal(); render(); toast('Pode deixar. Restaurei com anexos e acompanhamentos.'); };
acoes.manualAtiv = () => abrirModal({ titulo: 'Manual do módulo de Atividades', largo: true, corpo: `
  <p>Chamados, manutenções, obras e vistorias vivem num lugar só. Os botões de tipo recortam a lista com um clique. Em <b>Filtros</b> ficam as datas e os filtros salvos.</p>
  <h3>As quatro visões</h3><ul><li><b>Lista:</b> troque status e responsável direto na linha.</li><li><b>Prioridade:</b> do urgente ao baixo.</li><li><b>Calendário:</b> por mês, semana ou dia; as recorrentes já aparecem previstas (tracejado).</li><li><b>Kanban:</b> arraste o cartão entre as colunas para mudar o status.</li></ul>
  <h3>Cadastro com a Sindi</h3><p>Descreva ou fale o problema. A Sindi sugere tipo, categoria, prioridade, prazo e fornecedor, e você revisa. Escreva "resolver em 3 dias" para definir o prazo.</p>
  <h3>Regras de agenda</h3><ul><li>Prazo no sábado vai para sexta; no domingo, para segunda. Os <a href="#/checklists" data-fechar>checklists</a> são a exceção: ficam no dia escolhido.</li><li>Ao finalizar uma atividade recorrente, a próxima ocorrência é criada sozinha. Ao editar, você escolhe se muda só esta ocorrência ou a série inteira.</li></ul>
  <h3>Mensagens automáticas</h3><p>Criar, atribuir, finalizar e reabrir atividades dispara os gatilhos ligados em <a href="#/gatilhos">Mensagens automáticas</a>.</p>` });
acoes.relatorioAtiv = () => {
  const cols = [['num', 'Nº'], ['condo', 'Condomínio'], ['assunto', 'Assunto'], ['descricao', 'Descrição'], ['status', 'Status'], ['tipo', 'Tipo'], ['prioridade', 'Prioridade'], ['abertura', 'Cadastrado em'], ['prazo', 'Prazo'], ['fechamento', 'Resolução'], ['solucao', 'Solução'], ['resp', 'Responsável'], ['forn', 'Fornecedor'], ['categoria', 'Categoria']];
  const L = filtrarAtividades();
  const MODELOS = { Completo: cols.map(c => c[0]), Resumo: ['num', 'condo', 'assunto', 'status', 'prazo', 'resp'], 'Para o conselho': ['condo', 'assunto', 'tipo', 'status', 'abertura', 'fechamento', 'solucao', 'forn'], Manutenções: ['num', 'condo', 'assunto', 'categoria', 'prazo', 'fechamento', 'forn'] };
  const meus = db.config.relatoriosSalvos;
  abrirModal({ titulo: 'Relatório de atividades', largo: true, corpo: `<p><b>${L.length}</b> atividades serão exportadas, com os filtros aplicados na lista.</p>
    <div class="row mb"><span class="small muted">Modelos:</span>${Object.keys(MODELOS).map(m => `<button class="btn sm relModelo" data-cols="${MODELOS[m].join(',')}">${m}</button>`).join('')}
      ${meus.length ? `<span class="small muted">Meus relatórios:</span>${meus.map(m => `<button class="btn sm relModelo" data-cols="${m.cols.join(',')}" data-fmt="${m.fmt}">${esc(m.nome)}</button>`).join('')}` : ''}</div>
    <label class="f"><span>Formato</span><select id="relFmt"><option value="xls">Excel (.${HOSPEDADO ? 'csv' : 'xls'})</option><option value="csv">CSV</option><option value="doc">Word (.${HOSPEDADO ? 'html' : 'doc'})</option><option value="print" ${HOSPEDADO ? 'hidden' : ''}>PDF (imprimir)</option><option value="json">JSON</option></select></label>
    <div class="grid g3">${cols.map(([k, t]) => `<label class="chk"><input type="checkbox" class="relCol" value="${k}" checked> ${t}</label>`).join('')}</div>
    <div class="row mt"><input id="relNome" placeholder="Nome para salvar em Meus relatórios (opcional)" style="max-width:360px"></div>`,
    rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnRel">Gerar</button>`,
    aoAbrir: () => {
      $$('.relModelo').forEach(b => b.onclick = () => { const c = b.dataset.cols.split(','); $$('.relCol').forEach(x => x.checked = c.includes(x.value)); if (b.dataset.fmt) $('#relFmt').value = b.dataset.fmt; });
      $('#btnRel').onclick = () => {
      const sel = $$('.relCol').filter(c => c.checked).map(c => c.value);
      const val = (a, k) => ({ condo: nomeCondo(a.condoId), resp: nomeUser(a.responsavel), forn: nomeForn(a.fornecedorId), abertura: fmt(a.abertura), prazo: fmt(a.prazo), fechamento: fmt(a.fechamento) }[k] ?? a[k]);
      const f = $('#relFmt').value; const nome = $('#relNome').value.trim();
      if (nome) db.config.relatoriosSalvos.push({ nome, cols: sel, fmt: f });
      const cab = sel.map(k => cols.find(c => c[0] === k)[1]);
      const htmlTabela = `<table border="1" cellpadding="4" style="border-collapse:collapse;font-family:Arial;font-size:11px"><tr>${cab.map(c => `<th style="background:#8FB3D1">${esc(c)}</th>`).join('')}</tr>${L.map(a => `<tr>${sel.map(k => `<td>${esc(val(a, k))}</td>`).join('')}</tr>`).join('')}</table>`;
      const doc = t => `<html><head><meta charset="utf-8"></head><body><h2>Relatório de atividades · ${fmt(hojeIso())}</h2>${t}</body></html>`;
      // hospedada no Claude só saem formatos abertos: Excel vira .csv e Word vira .html (os dois abrem direto)
      if (f === 'xls') HOSPEDADO ? baixar('atividades.csv', csv([cab, ...L.map(a => sel.map(k => val(a, k)))]), 'text/csv') : baixar('atividades.xls', doc(htmlTabela), 'application/vnd.ms-excel');
      if (f === 'doc') HOSPEDADO ? baixar('atividades.html', doc(htmlTabela), 'text/html') : baixar('atividades.doc', doc(htmlTabela), 'application/msword');
      if (f === 'csv') baixar('atividades.csv', csv([cab, ...L.map(a => sel.map(k => val(a, k)))]), 'text/csv');
      if (f === 'json') baixar('atividades.json', JSON.stringify(L.map(a => Object.fromEntries(sel.map(k => [k, val(a, k)]))), null, 2), 'application/json');
      if (f === 'print') { salvar(); fecharModal(); db.ui.viewAtiv = 'lista'; render(); imprimir(); return; }
      salvar(); fecharModal(); toast(nome ? 'Relatório gerado e salvo em Meus relatórios.' : 'Relatório gerado.');
    }; } });
};

// ================= ESTATÍSTICAS =================
rotas.estatisticas = () => {
  const L = doCondo(db.atividades);
  const res = L.filter(a => a.status === 'Resolvido');
  const meses = [...Array(6)].map((_, i) => { const d = hoje(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return iso(d).slice(0, 7); });
  return `<div class="row"><button class="btn sm" data-go="#/atividades">← Atividades</button></div><h1 class="mt">Estatísticas de atividades</h1><p class="sub">${L.length} atividades · ${res.length} resolvidas</p>
  <div class="grid g2">
    <div class="card"><h3>Quem mais resolveu</h3>${barras(contar(res, a => nomeUser(a.responsavel)))}</div>
    <div class="card"><h3>Atividades por condomínio</h3>${barras(contar(L, a => nomeCondo(a.condoId)))}</div>
    <div class="card"><h3>Atividades por categoria</h3>${barras(contar(L, a => a.categoria))}</div>
    <div class="card"><h3>Volume mensal (abertas no mês)</h3>${barras(meses.map(m => [m.split('-').reverse().join('/'), L.filter(a => (a.abertura || '').startsWith(m)).length]))}</div>
  </div>`;
};
