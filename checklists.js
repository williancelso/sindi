// Checklists: o que conferir em cada lugar do prédio, com repetição e ligação com o inventário.
//
// db.checklists guarda o modelo: nome, prédio, local, itens e quando se repete.
// Cada dia de conferência é uma atividade do tipo Vistoria (checklistId aponta para o modelo): assim ela
// aparece também em Atividades, no calendário e nos atrasos. Existe uma por vez: ao finalizar, nasce a próxima.
// As respostas ficam em campos próprios da atividade, um por item (ck_<item>) e um por foto (foto_<arquivo>),
// para duas pessoas conferirem ao mesmo tempo sem uma apagar a marcação da outra (nuvem.js junta por campo).
// Lugar de festa confere duas vezes: na entrada (check-in, ck_) e na saída (checkout, co_). Com o termo,
// a entrega e a devolução da chave ficam em termo_entrega e termo_devolucao, com as assinaturas.
// Cada item pode ter um grupo (Móveis, Eletros...) e uma foto de como ele é, para quem confere tirar a dúvida.
// Checklist único do zelador: cada área pode ter a própria repetição, os dias e uma hora para estar pronta (ck.areas[nome] = {repete, inicio, dias, hora}).
// No dia, a conferência traz só as áreas daquele dia. A área "Depois de cada uso" fica à parte e não conta para finalizar.
// Cada área tem a foto do local (local_<área>), que é opcional.
const REPETE = ['Não se repete', 'Diária', 'Semanal', 'Quinzenal', 'Mensal', 'Trimestral', 'Semestral', 'Anual', 'Personalizada']; // Personalizada: a pessoa escolhe os dias da semana
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const checklist = id => db.checklists.find(c => c.id === id);
// na personalizada, os dias escolhidos; na semanal, o dia da semana do início
const diasDe = ck => ck.dias?.length ? ck.dias : [String(dataDe(ck.inicio || hojeIso()).getDay())];
const porSemana = ck => ['Semanal', 'Personalizada'].includes(ck.recorrencia);
const repete = ck => !!ck && (ck.recorrencia !== 'Não se repete' || porArea(ck)) && !!ck.condoId;
const APOS_USO = 'Depois de cada uso';
const deUso = x => (x.grupo || '') === APOS_USO;
// cada área pode ter a própria repetição (ck.areas[nome].repete, contada do início dela ou do checklist).
// A área sem repetição própria segue a do checklist; sem dias marcados, entra em todos os dias dele
const REPETE_AREA = ['Diária', 'Semanal', 'Quinzenal', 'Mensal', 'Trimestral', 'Semestral', 'Anual'];
const porArea = ck => !!ck?.areas && Object.values(ck.areas).some(x => x?.repete);
const regraDaArea = (ck, g) => { const x = ck.areas?.[g]; return x?.repete ? { recorrencia: x.repete === 'Semanal' && x.dias?.length ? 'Personalizada' : x.repete, dias: x.dias || [], inicio: x.inicio || ck.inicio, fim: ck.fim } : null; };
function areaNoDia(ck, g, data) {
  const r = regraDaArea(ck, g), dia = String(dataDe(data).getDay());
  if (r) return proximaPelaRegra(r, data) === data;
  const x = ck.areas?.[g];
  if (x?.dias?.length && !x.dias.includes(dia)) return false;
  return !porArea(ck) || ck.recorrencia === 'Não se repete' || proximaPelaRegra(ck, data) === data;
}
// os itens que entram num dia
function itensDoDia(ck, data) {
  const L = itensCopia(ck); if (!data || !ck.areas) return L;
  return L.filter(i => deUso(i) || areaNoDia(ck, i.grupo || '', data));
}
const temNoDia = (ck, data) => !ck.areas || itensDoDia(ck, data).some(i => !deUso(i));
const horaDaArea = (ck, g) => ck?.areas?.[g]?.hora || '';
const diasDaArea = (ck, g) => (ck?.areas?.[g]?.dias || []).slice().sort((a, b) => ((+a || 7) - (+b || 7)));
const quandoArea = (ck, g) => [regraDaArea(ck, g) ? quandoRepete({ ...regraDaArea(ck, g), condoId: 'x' }) : diasDaArea(ck, g).length && diasDaArea(ck, g).map(d => DIAS_SEMANA[d]).join(', '), horaDaArea(ck, g) && 'até ' + horaDaArea(ck, g).replace(/^0/, '').replace(':00', 'h').replace(':', 'h')].filter(Boolean).join(' · ');

// até 15/12/2026 eram os modelos da Vistoria guiada, com os itens num texto só
const deModeloAntigo = m => ({ id: m.id, nome: m.nome, condoId: m.condoId || '', local: '', categoria: m.categoria || '', comando: m.comando || '', responsavel: '', recorrencia: 'Não se repete', dias: [], inicio: '', fim: '',
  itens: String(m.itens || '').split('\n').map(x => x.trim()).filter(Boolean).map((texto, i) => ({ id: 't' + i, texto })) });

// ---------- datas ----------
// a primeira data do checklist a partir de um dia (contando ele); nulo quando já terminou
function dataDoChecklist(ck, de) {
  if (!porArea(ck)) return proximaPelaRegra(ck, de);
  const ini = ck.inicio || hojeIso(); let s = de > ini ? de : ini;
  for (let n = 0; n < 800; n++, s = somaDias(s, 1)) { if (ck.fim && s > ck.fim) return null; if (temNoDia(ck, s)) return s; }
  return null;
}
function proximaPelaRegra(ck, de) {
  const ini = ck.inicio || hojeIso(); let s = de > ini ? de : ini;
  const passo = PASSO_MESES[ck.recorrencia];
  if (porSemana(ck)) { const dias = diasDe(ck); while (!dias.includes(String(dataDe(s).getDay()))) s = somaDias(s, 1); }
  else if (ck.recorrencia === 'Quinzenal') s = somaDias(ini, Math.ceil(Math.round((dataDe(s) - dataDe(ini)) / 86400000) / 14) * 14);
  else if (passo) { // sempre contado do início: dia 31 vira o último dia nos meses curtos e volta a ser 31 depois
    const i = dataDe(ini), no = k => { const ultimo = new Date(i.getFullYear(), i.getMonth() + k * passo + 1, 0).getDate(); return iso(new Date(i.getFullYear(), i.getMonth() + k * passo, Math.min(i.getDate(), ultimo))); };
    let k = 0; while (no(k) < s) k++; s = no(k);
  } else if (ck.recorrencia !== 'Diária') return null;
  return ck.fim && s > ck.fim ? null : s;
}
function quandoRepete(ck) {
  if (porArea(ck)) return 'Cada área no seu ritmo';
  if (!repete(ck)) return 'Quando precisar';
  const dia = dataDe(ck.inicio), cada = { Trimestral: 'A cada 3 meses', Semestral: 'A cada 6 meses' }[ck.recorrencia];
  if (ck.recorrencia === 'Diária' || (porSemana(ck) && diasDe(ck).length === 7)) return 'Todos os dias';
  if (porSemana(ck)) return 'Toda semana: ' + diasDe(ck).map(d => DIAS_SEMANA[d]).join(', ');
  if (ck.recorrencia === 'Quinzenal') return 'A cada 15 dias, ' + DIAS_SEMANA[dia.getDay()];
  if (ck.recorrencia === 'Anual') return 'Todo ano, em ' + fmt(ck.inicio).slice(0, 5);
  return `${cada || 'Todo mês'}, dia ${dia.getDate()}`;
}

// ---------- ocorrências ----------
const ocorrencias = ck => db.atividades.filter(a => a.checklistId === ck.id);
const comecou = a => Object.keys(a).some(k => /^(ck|co|foto|termo)_/.test(k));
const ultimaAberta = ck => ocorrencias(ck).filter(aberta).sort((a, b) => a.prazo < b.prazo ? 1 : -1)[0];
const itensCopia = ck => ck.itens.map(i => ({ ...i }));
const jeitoDe = ck => ({ etapas: !!ck.etapas, termo: !!ck.termo, detalhes: !!ck.detalhes });
function criarOcorrencia(ck, data, condoId = ck.condoId) {
  const fixo = `${ck.id}-${data}`; // o mesmo dia tem sempre o mesmo id: duas pessoas finalizando juntas não criam duas
  const livre = ck.condoId && !ativ(fixo) && !db.lixeira.some(l => l.item.id === fixo);
  return criarAtividade({ id: livre ? fixo : uid('a'), checklistId: ck.id, condoId, tipo: 'Vistoria', categoria: ck.categoria || 'Áreas comuns', assunto: ck.nome, prioridade: 'Normal', origem: 'Interno', solicitante: 'Equipe',
    responsavel: ck.responsavel || db.ui.userId, abertura: data, prazo: data, descricao: '', checklist: itensDoDia(ck, data), ...jeitoDe(ck) });
}
// o próximo dia livre do checklist; dia já feito ou tirado da agenda não volta
function diaLivre(ck, depoisDe, menos) {
  let s = dataDoChecklist(ck, depoisDe && somaDias(depoisDe, 1) > hojeIso() ? somaDias(depoisDe, 1) : hojeIso());
  const ocupado = id => db.atividades.some(a => a.id === id && a !== menos) || db.lixeira.some(l => l.item.id === id);
  for (let n = 0; s && (ocupado(`${ck.id}-${s}`) || !temNoDia(ck, s)) && n < 800; n++) s = dataDoChecklist(ck, somaDias(s, 1));
  return s;
}
// garante a próxima conferência depois de um dia
function proximaOcorrencia(ck, depoisDe) {
  if (!repete(ck)) return null;
  const ja = ultimaAberta(ck); if (ja) return ja;
  const s = diaLivre(ck, depoisDe);
  return s ? criarOcorrencia(ck, s) : null;
}
// datas que ainda vão virar atividade, depois da que está aberta
function agendadas(ck, ate) {
  if (!repete(ck)) return [];
  const ab = ultimaAberta(ck), L = [];
  let s = dataDoChecklist(ck, ab && ab.prazo >= hojeIso() ? somaDias(ab.prazo, 1) : hojeIso());
  while (s && s <= ate && L.length < 400) { if (!ativ(`${ck.id}-${s}`) && temNoDia(ck, s)) L.push(s); s = dataDoChecklist(ck, somaDias(s, 1)); }
  return L;
}
// depois de mudar o modelo: a conferência aberta acompanha, se ninguém começou a marcar
function acertarAberta(ck) {
  for (const a of ocorrencias(ck).filter(x => aberta(x) && !comecou(x))) {
    const serve = (!ck.condoId || a.condoId === ck.condoId) && (a.prazo <= hojeIso() || (repete(ck) && diaLivre(ck, '', a) === a.prazo));
    if (serve) Object.assign(a, { assunto: ck.nome, categoria: ck.categoria || a.categoria, responsavel: ck.responsavel || a.responsavel, checklist: itensDoDia(ck, a.prazo) });
    else db.atividades = db.atividades.filter(x => x !== a);
  }
  // a que já começou ganha o jeito novo de conferir e a foto de referência, sem perder as marcações
  for (const a of ocorrencias(ck).filter(aberta)) {
    Object.assign(a, jeitoDe(ck));
    (a.checklist || []).forEach(c => { const m = ck.itens.find(i => i.id === c.id); if (m) { if (m.foto) c.foto = m.foto; else delete c.foto; c.grupo = m.grupo || ''; } });
  }
  proximaOcorrencia(ck);
}

// ---------- respostas ----------
const chaveItem = (c, i, fase = 'ck') => fase + '_' + (c.id ?? 'n' + i); // itens de antes não tinham id: vale a posição
const FASES = { ck: 'Check-in', co: 'Checkout' };
const fasesDe = a => a.etapas ? ['ck', 'co'] : ['ck'];
const respostas = (a, fase = 'ck') => (a.checklist || []).map((c, i) => ({ ...c, k: chaveItem(c, i, fase), fase, ...(a[chaveItem(c, i, fase)] || { sit: fase === 'ck' && c.ok ? 'Conforme' : '' }) }));
const todasRespostas = a => fasesDe(a).flatMap(f => respostas(a, f));
const naoConformes = a => todasRespostas(a).filter(x => x.sit === 'Não conforme');
// o que conta para o dia: o de depois do uso só entra quando alguém marcou
const contaveis = a => todasRespostas(a).filter(x => !deUso(x) || x.sit);
// o nome do item com a fase, quando a conferência tem entrada e saída
const nomeConferido = (a, x) => a.etapas ? `${x.texto}, no ${FASES[x.fase].toLowerCase()}` : x.texto;
// os itens na ordem, cada grupo junto, com o título antes do primeiro
const gruposDe = L => [...new Set(L.map(x => x.grupo || ''))];
// envolve recebe também o grupo e a posição dele, para pôr algo no fim de cada grupo
function emGrupos(L, linha, envolve = s => s, titulo = g => esc(g)) {
  return gruposDe(L).map((g, gi) => `${g ? `<h4 class="ck-grupo">${titulo(g)}</h4>` : ''}${envolve(L.filter(x => (x.grupo || '') === g).map(linha).join(''), g, gi)}`).join('');
}
// o título da área: os dias e a hora dela, em letra menor
const tituloArea = ck => g => `${esc(g)}${g !== APOS_USO && quandoArea(ck, g) ? ` <span class="ck-quando">${esc(quandoArea(ck, g))}</span>` : ''}`;
function resultado(a) {
  const r = contaveis(a), ruins = naoConformes(a).length, feitos = r.filter(x => x.sit).length;
  if (a.status !== 'Resolvido') return feitos ? tag(`${feitos} de ${r.length}`, 'azul') : '—';
  return ruins ? tag(`${ruins} não conforme${ruins > 1 ? 's' : ''}`, 'laranja') : tag('Tudo conforme', 'verde');
}
const limpa = t => String(t || '').trim().replace(/[.\s]+$/, '');
// a atividade que cuida deste item e ainda está aberta, se houver: o mesmo problema não vira duas
const cuidando = (a, x) => db.atividades.find(b => b.veioDe && aberta(b) && b.condoId === a.condoId && (x.itemId ? (b.itens || []).includes(x.itemId) : b.veioDe.item === x.k && (a.checklistId ? b.veioDe.checklistId === a.checklistId : b.veioDe.ativId === a.id)));
const geradaPor = (a, x) => db.atividades.find(b => b.veioDe && b.veioDe.ativId === a.id && b.veioDe.item === x.k);
// última vez que um item do inventário foi conferido
function ultimaConferencia(itemId) {
  const a = db.atividades.filter(b => b.status === 'Resolvido' && (b.checklist || []).some(c => c.itemId === itemId)).sort((x, y) => x.fechamento < y.fechamento ? 1 : -1)[0];
  return a && { a, x: respostas(a).find(x => x.itemId === itemId) };
}

// ================= LISTA =================
rotas.checklists = () => {
  const L = doCondo(db.checklists);
  return `<div class="row"><div><h1>Checklists</h1><p class="sub">O que conferir em cada lugar do prédio, no dia certo.</p></div><span class="spacer"></span><button class="btn pri" data-act="novoChecklist">+ Novo checklist</button></div>
  ${tabela([{ t: 'Checklist', f: c => `<b>${esc(c.nome)}</b><div class="small muted">${esc(c.condoId ? nomeCondo(c.condoId) : 'Todos os condomínios')}${c.local ? ' · ' + esc(c.local) : ''}</div>` }, { t: 'Itens', f: c => c.itens.length }, { t: 'Repetição', f: c => esc(quandoRepete(c)) },
    { t: 'Próxima', f: c => { const a = ultimaAberta(c); return a ? `<span class="${atrasada(a) ? 'tag vermelho' : ''}">${fmt(a.prazo)}</span>` : '—'; } },
    { t: 'Última', f: c => { const a = ultimaFeita(c); return a ? `${fmt(a.fechamento)} ${resultado(a)}` : '—'; } },
    { t: '', f: c => `<button class="btn sm" data-act="fazerChecklist" data-arg="${c.id}">Fazer agora</button>` }],
    L, { attrs: c => `data-go="#/checklist/${c.id}"`, vazio: 'Nenhum checklist ainda. Comece por um lugar, como o salão de festas.' })}${quemAcompanha()}`;
};
rotas.vistorias = rotas.checklists; // endereço de antes
const ultimaFeita = ck => ocorrencias(ck).filter(a => !aberta(a)).sort((a, b) => a.fechamento < b.fechamento ? 1 : -1)[0];

// ================= UM CHECKLIST =================
const fck = { status: 'Próximas', de: '', ate: '', mais: 20 };
rotas.checklist = id => {
  const ck = checklist(id); if (!ck) return '<h1>Checklist não encontrado</h1><p><a href="#/checklists">Ver todos os checklists</a></p>';
  if (fck.id !== id) Object.assign(fck, { id, status: 'Próximas', de: '', ate: '', mais: 20 });
  const emSeisMeses = somaMeses(hojeIso(), 6), O = ocorrencias(ck), ab = O.filter(aberta), feitas = O.filter(a => !aberta(a));
  const futuras = agendadas(ck, fck.ate > emSeisMeses ? fck.ate : emSeisMeses);
  const contadas = futuras.filter(s => s <= emSeisMeses).length;
  const nome = a => aberta(a) ? 'Pendente' : 'Concluída';
  const linhas = [...O.map(a => ({ a, dia: aberta(a) ? a.prazo : a.fechamento, st: nome(a) })), ...futuras.map(dia => ({ dia, st: 'Agendada' }))]
    .filter(l => (fck.status === 'Todas' || (fck.status === 'Próximas' ? l.st !== 'Concluída' : l.st === { Pendentes: 'Pendente', Agendadas: 'Agendada', Concluídas: 'Concluída' }[fck.status])) && (!fck.de || l.dia >= fck.de) && (!fck.ate || l.dia <= fck.ate))
    .sort((x, y) => (x.dia < y.dia ? -1 : x.dia > y.dia ? 1 : 0) * (fck.status === 'Concluídas' ? -1 : 1));
  const info = (t, v) => `<div><b>${t}</b>${v}</div>`;
  const agora = ab.filter(a => a.prazo <= hojeIso()).sort((x, y) => x.prazo < y.prazo ? -1 : 1)[0];
  const itemDaSerie = i => `<li><span class="ck-nome">${esc(i.texto)}${i.itemId ? ' <span class="small muted">· inventário</span>' : ''}</span>${i.foto ? `<button class="link" data-act="comoE" data-arg="${id}|${i.id}">Ver como é</button>` : ''}<button class="link" data-act="ckFotoRef" data-arg="${id}|${i.id}">${i.foto ? 'Trocar a foto' : '+ Foto de como é'}</button></li>`;
  return `<div class="row"><button class="btn sm" data-go="#/checklists">← Checklists</button><span class="spacer"></span><button class="btn sm" data-act="editarChecklist" data-arg="${id}">Editar</button>${menuMais([`<button data-act="copiarChecklist" data-arg="${id}">Copiar para outro prédio</button>`, `<button data-act="excluirChecklist" data-arg="${id}">Excluir</button>`], 'sm')}</div>
  <div class="row mt mb"><div><h1 class="sem-margem">${esc(ck.nome)}</h1><p class="muted acima-4">${esc(ck.condoId ? nomeCondo(ck.condoId) : 'Todos os condomínios')}${ck.local ? ' · ' + esc(ck.local) : ''}</p></div><span class="spacer"></span><button class="btn pri" data-act="fazerChecklist" data-arg="${id}">Fazer agora</button></div>
  ${agora ? `<div class="mb">${cartaoChecklist(agora, true)}</div>` : ''}
  <div class="grid tres-dois"><div class="card"><h3>Ocorrências</h3>
      <div class="row mb ck-filtro"><label>Status<select data-chg="fckStatus">${['Próximas', 'Pendentes', 'Agendadas', 'Concluídas', 'Todas'].map(s => `<option ${s === fck.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label>De<input type="date" data-chg="fckDe" value="${fck.de}"></label><label>Até<input type="date" data-chg="fckAte" value="${fck.ate}"></label></div>
      ${tabela([{ t: 'Dia', f: l => `<span class="ck-dia">${fmt(l.dia)} <span class="small muted">${DIAS_SEMANA[dataDe(l.dia).getDay()]}</span></span>` }, { t: 'Status', f: l => l.a && atrasada(l.a) ? tag('Atrasada', 'vermelho') : tag(l.st, { Pendente: 'laranja', Concluída: 'verde' }[l.st] || '') }, { t: 'Resultado', f: l => l.a ? resultado(l.a) : '—' },
        { t: '', f: l => l.a ? `<button class="btn sm" data-go="#/atividade/${l.a.id}">Abrir #${l.a.num}</button>` : '' }], linhas.slice(0, fck.mais), { vazio: 'Nada neste filtro.' })}
      ${linhas.length > fck.mais ? `<button class="link mt" data-act="fckMais">Ver mais (${linhas.length - fck.mais})</button>` : ''}</div>
    <div><div class="card"><h3>Série</h3><div class="info ck-info">${info('Repetição', esc(quandoRepete(ck)))}${info('Responsável', esc(ck.responsavel ? nomeUser(ck.responsavel) : '—'))}${repete(ck) ? info('Início', fmt(ck.inicio)) + info('Término', ck.fim ? fmt(ck.fim) : 'Sem término') : ''}${info('Pendentes', ab.length)}${info('Concluídas', feitas.length)}</div>
      ${repete(ck) ? `<p class="small muted acima-12">Mais ${contadas} agendada${contadas === 1 ? '' : 's'} até ${fmt(ck.fim && ck.fim < emSeisMeses ? ck.fim : emSeisMeses)}.</p>` : ''}</div>
      <div class="card mt"><h3>Itens (${ck.itens.length})</h3>${[ck.etapas && 'Confere na entrada e na saída (check-in e checkout).', ck.termo && 'Pede o termo de entrega e devolução da chave, com assinatura.', ck.detalhes && 'Pede como ficou ao marcar cada item como conforme.'].filter(Boolean).map(x => `<p class="small muted">${x}</p>`).join('')}
        <div class="ck-itens">${emGrupos(ck.itens, itemDaSerie, s => `<ul>${s}</ul>`, tituloArea(ck))}</div><p class="small muted acima-10">A foto de como é o item ajuda quem confere a tirar a dúvida.</p></div></div></div>`;
};
acoes.fckStatus = (_, el) => { fck.status = el.value; fck.mais = 20; render(); };
acoes.fckDe = (_, el) => { fck.de = el.value; fck.mais = 20; render(); };
acoes.fckAte = (_, el) => { fck.ate = el.value; fck.mais = 20; render(); };
acoes.fckMais = () => { fck.mais += 40; render(); };

acoes.fazerChecklist = id => {
  const ck = checklist(id); if (!ck) return;
  const ir = condoId => {
    const a = ocorrencias(ck).find(x => aberta(x) && x.condoId === condoId && x.prazo <= hojeIso()) || criarOcorrencia(ck, hojeIso(), condoId);
    salvar(); setTimeout(() => { location.hash = '#/atividade/' + a.id; });
  };
  if (ck.condoId) return ir(ck.condoId);
  formulario({ titulo: ck.nome, campos: [{ k: 'condoId', rotulo: 'Em qual condomínio?', tipo: 'select', opcoes: optCondos, obrig: true, padrao: db.ui.condo }], textoSalvar: 'Começar', aoSalvar: d => ir(d.condoId) });
};
// excluir tira o modelo e o que ainda não começou; o que já foi feito continua em Atividades
acoes.excluirChecklist = id => {
  const ck = checklist(id), saem = ocorrencias(ck).filter(a => aberta(a) && !comecou(a));
  db.checklists = db.checklists.filter(c => c.id !== id); db.atividades = db.atividades.filter(a => !saem.includes(a));
  salvar(); location.hash = '#/checklists';
  toast(`${ck.nome} foi excluído. O que já foi feito continua em Atividades.`, { desfazer: () => { db.checklists.push(ck); db.atividades.unshift(...saem); } });
};

// ================= CADASTRO =================
// o que se confere, mas não é um objeto do prédio, não vai para o inventário
const SO_CONFERE = /limpeza|limpo|cheiro|odor|organiza|infiltra|rachadura|estado geral|conserva|validade|funcionando|gravando|em dia/;
acoes.novoChecklist = condoId => montarChecklist({ condoId: condoId || db.ui.condo || '' });
acoes.editarChecklist = id => montarChecklist(checklist(id));
acoes.copiarChecklist = id => { const { id: _, ...ck } = checklist(id); montarChecklist({ ...ck, condoId: '', responsavel: '', itens: ck.itens.map(i => ({ texto: i.texto, grupo: i.grupo || '', ...(i.foto ? { foto: i.foto } : {}) })) }); };
// as áreas que um condomínio pode ter, cada uma com o que olhar de forma geral (sem descer ao detalhe)
const AREAS_CONDOMINIO = [
  ['Portaria', ['Limpeza', 'Iluminação', 'Interfone e controle de acesso', 'Câmeras', 'Livro de ocorrências']],
  ['Entrada e calçadas', ['Limpeza de rampa, escadas, corrimão e calçadas', 'Jardins', 'Iluminação']],
  ['Hall de entrada', ['Limpeza de piso, paredes, teto e rodapé', 'Portas e vidros', 'Iluminação']],
  ['Hall dos andares', ['Limpeza', 'Iluminação', 'Piso, paredes e teto']],
  ['Escadas', ['Limpeza', 'Iluminação', 'Corrimão', 'Portas corta-fogo fechadas']],
  ['Elevadores', ['Limpeza das portas por dentro e por fora', 'Espelhos, trilhos e telas', 'Funcionamento']],
  ['Garagem', ['Piso sem manchas de óleo', 'Paredes e teto', 'Iluminação', 'Portões']],
  ['Jardins', ['Irrigação por 30 minutos (menos em dia de chuva)', 'Plantas podadas', 'Limpeza e bancos', 'Iluminação']],
  ['Piscina', ['Água limpa', 'Limpeza', 'Iluminação', 'Mobiliário', 'Banheiros e vestiários']],
  ['Salão de festas', ['Limpeza', 'Iluminação', 'Mobiliário', 'Cozinha e eletrodomésticos', 'Banheiros']],
  ['Churrasqueira', ['Limpeza', 'Iluminação', 'Mobiliário', 'Churrasqueira e utensílios', 'Eletrodomésticos']],
  ['Playground', ['Limpeza', 'Iluminação', 'Brinquedos', 'Piso e cercas']],
  ['Brinquedoteca', ['Limpeza', 'Iluminação', 'Brinquedos e mobiliário', 'Ventilação']],
  ['Academia', ['Limpeza', 'Iluminação', 'Aparelhos', 'Ventilação', 'Bebedouro']],
  ['Salão de jogos', ['Limpeza', 'Iluminação', 'Mesas e jogos', 'Mobiliário']],
  ['Quadra', ['Limpeza', 'Iluminação', 'Piso', 'Redes e alambrado']],
  ['Coworking', ['Limpeza', 'Iluminação', 'Mobiliário', 'Ventilação']],
  ['Espaço pet', ['Limpeza', 'Iluminação', 'Piso e cercas', 'Mobiliário']],
  ['Lava-carros', ['Limpeza', 'Iluminação', 'Torneiras e ralos', 'Equipamentos']],
  ['Lavanderia', ['Limpeza', 'Iluminação', 'Máquinas']],
  ['Bicicletário', ['Limpeza', 'Iluminação', 'Suportes']],
  ['Sauna e spa', ['Limpeza', 'Iluminação', 'Equipamentos', 'Ventilação, sem mofo']],
  ['Espaço beleza', ['Limpeza', 'Iluminação', 'Mobiliário e equipamentos']],
  ['Pista de cooper', ['Limpeza', 'Iluminação', 'Piso']],
  ['Oficina', ['Limpeza', 'Iluminação', 'Ferramentas e equipamentos']],
  ['Depósito de lixo', ['Limpeza', 'Lixeiras e coleta', 'Sem mau cheiro']],
  ['Casa de máquinas e barrilete', ['Bombas', 'Quadro de energia', 'Limpeza', 'Iluminação']],
  ['Caixas d’água', ['Tampas fechadas', 'Sem vazamento']],
  ['Gerador', ['Funcionamento', 'Combustível']],
  ['Segurança contra incêndio', ['Extintores no lugar e na validade', 'Hidrantes, mangueiras, bicos e chaves', 'Portas corta-fogo', 'Iluminação de emergência', 'Sinalização de saída']],
  ['Barrilete e casa de máquinas', ['Bombas', 'Quadro de energia', 'Portas corta-fogo', 'Janelas', 'Iluminação']],
  [APOS_USO, ['Churrasqueira', 'Aspirador de pó', 'Lavadora de alta pressão', 'Salão de festas']]];
const areaDoCatalogo = nome => AREAS_CONDOMINIO.find(([a]) => semAcento(a) === semAcento(nome));

function montarChecklist(ck) {
  if (ck.recorrencia === 'Semanal' && ck.dias?.length) ck = { ...ck, recorrencia: 'Personalizada' }; // até 17/12/2026 os dias ficavam na semanal
  const novo = !ck.id, itens = ck.itens || [], marcados = new Set(itens.filter(i => i.itemId).map(i => i.itemId));
  const doInventario = cid => (cid && db.inventario[cid]?.itens) || [];
  const existe = id => doInventario(ck.condoId).some(i => i.id === id);
  const campos1 = [{ k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: () => [{ v: '', t: 'Todos (sem repetição)' }, ...optCondos()], semVazio: true }, { k: 'nome', rotulo: 'Nome', obrig: true, dica: 'Ex.: Salão de festas' },
    { k: 'local', rotulo: 'Local', dica: 'Ex.: Salão de festas', sugestoes: () => [...new Set([...(db.inventario[ck.condoId]?.locais || []), ...SUG_LOCAIS])] }, { k: 'responsavel', rotulo: 'Quem confere', tipo: 'select', opcoes: optUsers, padrao: novo ? db.ui.userId : '' }];
  const campos2 = [{ k: 'recorrencia', rotulo: 'Repetição', nota: 'Cada área também pode ter a própria repetição, lá embaixo.', tipo: 'opcao', opcoes: REPETE, padrao: 'Não se repete' }, { k: 'dias', rotulo: 'Em quais dias da semana?', tipo: 'multi', opcoes: [1, 2, 3, 4, 5, 6, 0].map(d => ({ v: String(d), t: DIAS_SEMANA[d] })) },
    { k: 'inicio', rotulo: 'Início', tipo: 'date', padrao: hojeIso() }, { k: 'fim', rotulo: 'Término (vazio = sem término)', tipo: 'date' }];
  const todos = [...campos1, ...campos2];
  const C = Object.fromEntries(todos.map(f => [f.k, campo(f, ck[f.k] || undefined)]));
  // os itens escritos: os de um grupo vão para as áreas (com o que o catálogo sugere, desmarcado se não estava); os soltos, para a caixa de texto
  const escritosAntes = itens.filter(i => !i.itemId || !existe(i.itemId));
  const areas = gruposDe(escritosAntes.filter(i => i.grupo)).map(nome => { const tem = escritosAntes.filter(i => i.grupo === nome).map(i => i.texto), cat = areaDoCatalogo(nome)?.[1] || [];
    return { nome, dias: [...(ck.areas?.[nome]?.dias || [])], hora: ck.areas?.[nome]?.hora || '', repete: ck.areas?.[nome]?.repete || '', inicio: ck.areas?.[nome]?.inicio || '', itens: [...cat.filter(x => !tem.some(y => semAcento(y) === semAcento(x))).map(texto => ({ texto, on: false })), ...tem.map(texto => ({ texto, on: true }))] }; });
  const textoAntes = escritosAntes.filter(i => !i.grupo).map(i => i.texto).join('\n');
  abrirModal({ titulo: novo ? 'Novo checklist' : 'Editar checklist', largo: true,
    corpo: `<form id="frmCk" onsubmit="return false"><div class="grid g2">${campos1.map(f => `<div>${C[f.k]}</div>`).join('')}</div>${C.recorrencia}<div class="ck-dias">${C.dias}</div><div class="grid g2 ck-prazos"><div>${C.inicio}</div><div>${C.fim}</div></div>
      <fieldset class="f opcoes"><legend>Jeito de conferir</legend><label class="chk"><input type="checkbox" id="ckEtapas" ${ck.etapas ? 'checked' : ''}> Na entrada e na saída (check-in e checkout), como no salão em dia de festa</label>
        <label class="chk"><input type="checkbox" id="ckTermo" ${ck.termo ? 'checked' : ''}> Com o termo de entrega e devolução da chave, assinado na hora</label>
        <label class="chk"><input type="checkbox" id="ckDetalhes" ${ck.detalhes ? 'checked' : ''}> Pedir como ficou ao marcar cada item como conforme</label></fieldset>
      <h3>O que conferir</h3><div id="ckAreas"></div><div id="ckInv"></div>
      <label class="f"><span>Outros itens, fora das áreas, um por linha</span><textarea id="ckOutros" class="min-alto-150" placeholder="Móveis:&#10;Mesas&#10;Cadeiras&#10;Eletros:&#10;Micro-ondas">${esc(textoAntes)}</textarea><small class="muted">Para separar por área, escolha as áreas acima.</small></label>
      <div class="row"><button type="button" class="btn sm ia" id="ckSugerir">Sugerir itens com a Sindi</button></div>
      <label class="chk mt" id="ckGuardarL"><input type="checkbox" id="ckGuardar" checked> Guardar os objetos novos no inventário do prédio</label></form>`,
    rodape: '<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnSalvar">Salvar</button>',
    aoAbrir: bg => {
      const v = k => $(`[name="${k}"]`, bg).value.trim();
      const desenhar = () => {
        const cid = v('condoId'), L = doInventario(cid), alvo = semAcento(v('local'));
        const grupos = [...new Set(L.map(i => i.local || ''))].sort((a, b) => (semAcento(b) === alvo) - (semAcento(a) === alvo) || a.localeCompare(b));
        $('#ckGuardarL').style.display = cid ? '' : 'none';
        $('#ckInv').innerHTML = !cid ? '' : L.length ? grupos.map(g => `<fieldset class="f opcoes"><legend>${esc(g || 'Sem local')}</legend><div class="row">${L.filter(i => (i.local || '') === g).map(i => `<label class="opc"><input type="checkbox" value="${esc(i.id)}" ${marcados.has(i.id) ? 'checked' : ''}><span>${esc(i.nome)}</span></label>`).join('')}</div></fieldset>`).join('')
          : '<p class="small muted">Este prédio ainda não tem itens no inventário. Escreva abaixo e eu guardo lá também.</p>';
      };
      desenhar();
      $('#ckInv').addEventListener('change', e => e.target.checked ? marcados.add(e.target.value) : marcados.delete(e.target.value));
      $('[name="condoId"]', bg).addEventListener('change', desenhar);
      $('[name="local"]', bg).addEventListener('change', () => { // num checklist novo, o que já está no inventário daquele lugar entra marcado
        const alvo = semAcento(v('local')); if (novo && alvo) doInventario(v('condoId')).filter(i => semAcento(i.local) === alvo).forEach(i => marcados.add(i.id));
        desenhar();
      });
      $('#ckSugerir').onclick = () => {
        const ta = $('#ckOutros'), ja = new Set([...ta.value.split('\n'), ...doInventario(v('condoId')).filter(i => marcados.has(i.id)).map(i => i.nome)].map(x => semAcento(x).trim()));
        const mais = gerarChecklist({ assunto: v('nome') + ' ' + v('local'), descricao: '' }).map(x => x.texto).filter(t => !ja.has(semAcento(t)));
        ta.value = [ta.value.trim(), ...mais].filter(Boolean).join('\n');
      };
      // as áreas: um toque escolhe a área, que já vem com o checklist geral dela; dá para tirar itens e incluir os específicos
      const desenharAreas = foco => {
        const nomes = [...AREAS_CONDOMINIO.map(([a]) => a), ...areas.filter(a => !areaDoCatalogo(a.nome)).map(a => a.nome)], tem = n => areas.some(a => a.nome === n);
        const chip = (attrs, on, t) => `<label class="opc"><input type="checkbox" ${attrs} ${on ? 'checked' : ''}><span>${esc(t)}</span></label>`;
        $('#ckAreas').innerHTML = `<fieldset class="f opcoes"><legend>Áreas do prédio</legend><p class="small muted abaixo-8">Toque nas áreas que o prédio tem. Cada uma já vem com o que olhar de forma geral.</p>
          <div class="row">${nomes.map(n => chip(`data-area="${esc(n)}"`, tem(n), n)).join('')}</div>
          <div class="row mt"><input id="ckNovaArea" aria-label="Nova área" placeholder="Outra área" class="cresce min-160"><button type="button" class="btn sm" data-incluir-area>Incluir área</button></div></fieldset>
          ${areas.map((a, ai) => `<fieldset class="f opcoes"><legend>${esc(a.nome)}</legend><div class="row">${a.itens.map((x, xi) => chip(`data-a="${ai}" data-i="${xi}"`, x.on, x.texto)).join('')}</div>
            ${a.nome === APOS_USO ? '<p class="small muted acima-8">Fica à parte na conferência, para marcar quando alguém usar.</p>' : `<div class="row mt ck-quando-area"><span class="small muted">Repetição</span>${['', ...REPETE_AREA].map(r => `<label class="opc"><input type="radio" name="ckRep${ai}" data-rep="${ai}" value="${r}" ${a.repete === r ? 'checked' : ''}><span>${r || 'A do checklist'}</span></label>`).join('')}</div>
              ${!a.repete || a.repete === 'Semanal' ? `<div class="row mt ck-quando-area"><span class="small muted">${a.repete ? 'Em quais dias' : 'Dias desta área'}</span>${[1, 2, 3, 4, 5, 6, 0].map(d => chip(`data-dia="${ai}" value="${d}"`, a.dias.includes(String(d)), DIAS_SEMANA[d])).join('')}</div>` : ''}
              <div class="row mt ck-quando-area">${a.repete && a.repete !== 'Diária' && !(a.repete === 'Semanal' && a.dias.length) ? `<label class="small muted ck-ate">Começa em <input type="date" data-ini="${ai}" value="${esc(a.inicio)}"></label>` : ''}
              <label class="small muted ck-ate">Pronta até <input type="time" data-hora="${ai}" value="${esc(a.hora)}"></label></div>`}
            <div class="row mt"><input data-novo="${ai}" aria-label="Novo item desta área" placeholder="Algo específico desta área" class="cresce min-160"><button type="button" class="btn sm" data-incluir="${ai}">Incluir</button></div></fieldset>`).join('')}`;
        if (foco) $(foco, bg)?.focus();
      };
      const incluir = ai => { const c = $(`[data-novo="${ai}"]`, bg), t = limpa(c.value); if (!t) return;
        const a = areas[ai], ja = a.itens.find(x => semAcento(x.texto) === semAcento(t)); if (ja) ja.on = true; else a.itens.push({ texto: t, on: true }); desenharAreas(`[data-novo="${ai}"]`); };
      const incluirArea = () => { const t = limpa($('#ckNovaArea').value); if (!t) return; const cat = areaDoCatalogo(t);
        if (!areas.some(a => semAcento(a.nome) === semAcento(t))) areas.push({ nome: cat?.[0] || t, dias: [], hora: '', itens: (cat?.[1] || []).map(texto => ({ texto, on: true })) }); desenharAreas('#ckNovaArea'); };
      desenharAreas();
      $('#ckAreas').addEventListener('change', e => { const x = e.target;
        if (x.dataset.area) { const n = x.dataset.area, i = areas.findIndex(a => a.nome === n);
          if (x.checked && i < 0) areas.push({ nome: n, dias: [], hora: '', itens: (areaDoCatalogo(n)?.[1] || []).map(texto => ({ texto, on: true })) }); else if (!x.checked && i >= 0) areas.splice(i, 1);
          desenharAreas(); }
        else if (x.dataset.a) areas[x.dataset.a].itens[x.dataset.i].on = x.checked;
        else if (x.dataset.dia) { const L = areas[x.dataset.dia].dias, d = x.value; if (x.checked) { if (!L.includes(d)) L.push(d); } else L.splice(L.indexOf(d), 1); }
        else if (x.dataset.hora) areas[x.dataset.hora].hora = x.value;
        else if (x.dataset.ini) areas[x.dataset.ini].inicio = x.value;
        else if (x.dataset.rep) { const a = areas[x.dataset.rep]; a.repete = x.value; if (a.repete && a.repete !== 'Semanal') a.dias = []; desenharAreas(); } });
      $('#ckAreas').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('incluirArea' in b.dataset) incluirArea(); else if (b.dataset.incluir) incluir(b.dataset.incluir); });
      $('#ckAreas').addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (e.target.id === 'ckNovaArea') incluirArea(); else if (e.target.dataset.novo) incluir(e.target.dataset.novo); });
      $('#btnSalvar').onclick = () => {
        const d = lerCampos(todos, bg);
        if (!d.nome) return toast('Falta só o nome.');
        Object.assign(d, { etapas: $('#ckEtapas').checked, termo: $('#ckTermo').checked, detalhes: $('#ckDetalhes').checked });
        const inventario = doInventario(d.condoId), lista = [], vistos = new Set(), antigo = id => itens.find(x => x.id === id);
        const resto = v => ({ grupo: v?.grupo || '', ...(v?.foto ? { foto: v.foto } : {}) });
        const por = (i, grupo) => { if (vistos.has(i.id)) return; vistos.add(i.id); lista.push({ id: i.id, itemId: i.id, texto: i.nome + (i.local && semAcento(i.local) !== semAcento(d.local) ? ` (${i.local})` : ''), ...resto(antigo(i.id)), ...(grupo !== undefined ? { grupo } : {}) }); };
        inventario.filter(i => marcados.has(i.id)).forEach(i => por(i));
        // uma linha com dois-pontos no fim abre um grupo; as de baixo são dele
        const escritos = areas.flatMap(a => a.itens.filter(x => x.on).map(x => ({ texto: x.texto, grupo: a.nome, area: true }))); let grupoAgora = '';
        for (const linha of $('#ckOutros').value.split('\n').map(x => x.trim()).filter(Boolean)) {
          const m = /^(.+?)\s*:$/.exec(linha); if (m) { grupoAgora = m[1]; continue; }
          if (!escritos.some(e => semAcento(e.texto) === semAcento(linha) && e.grupo === grupoAgora)) escritos.push({ texto: linha, grupo: grupoAgora });
        }
        if (!lista.length && !escritos.length) return toast('Diga pelo menos um item para conferir.');
        // a repetição, os dias e a hora de cada área; sem nada, a área segue o checklist
        const quando = Object.fromEntries(areas.filter(a => a.nome !== APOS_USO && (a.dias.length || a.hora || a.repete)).map(a => [a.nome, { dias: a.dias, hora: a.hora, ...(a.repete ? { repete: a.repete } : {}), ...(a.repete && a.inicio ? { inicio: a.inicio } : {}) }]));
        d.areas = Object.keys(quando).length ? quando : null;
        if (porArea(d) && !d.condoId) return toast('Para repetir, escolha o condomínio.');
        if (porArea(d) && d.recorrencia === 'Não se repete') d.inicio = d.inicio || hojeIso();
        if (d.recorrencia !== 'Não se repete') {
          if (!d.condoId) return toast('Para repetir, escolha o condomínio.');
          if (d.recorrencia === 'Personalizada' && !d.dias.length) return toast('Escolha os dias da semana.');
          d.inicio = d.inicio || hojeIso();
          if (d.fim && d.fim < d.inicio) return toast('O término ficou antes do início.');
          d.dias = d.recorrencia === 'Personalizada' ? d.dias : [];
        } else Object.assign(d, { dias: [], ...(porArea(d) ? {} : { inicio: '', fim: '' }) });
        const guardar = d.condoId && $('#ckGuardar').checked;
        for (const { texto, grupo, area } of escritos) {
          const t = semAcento(texto), ja = !area && inventario.find(i => semAcento(i.nome) === t && semAcento(i.local) === semAcento(d.local));
          if (ja) { por(ja, grupo); continue; }
          if (!area && guardar && !SO_CONFERE.test(t)) {
            const I = inv(d.condoId), i = { id: uid('i'), nome: texto, categoria: 'Outro', qtd: 1, local: d.local };
            if (d.local && !I.locais.some(l => semAcento(l) === semAcento(d.local))) I.locais.push(d.local);
            I.itens.push(i); por(i, grupo); continue;
          }
          const v = itens.find(i => !i.itemId && semAcento(i.texto) === t && (i.grupo || '') === grupo && !vistos.has(i.id)) || itens.find(i => !i.itemId && semAcento(i.texto) === t && !vistos.has(i.id));
          if (v) vistos.add(v.id);
          lista.push({ id: v?.id || uid('t'), texto, ...resto(v), grupo });
        }
        d.itens = lista;
        const alvo = novo ? { categoria: '', comando: '', ...d, id: uid('k') } : Object.assign(checklist(ck.id) || ck, d);
        if (novo) db.checklists.push(alvo);
        acertarAberta(alvo);
        salvar(); fecharModal(); render(); location.hash = '#/checklist/' + alvo.id;
        toast(novo ? 'Anotei. Checklist criado.' : 'Checklist atualizado.');
      };
    } });
}

// ================= CONFERIR (dentro da atividade) =================
// naSerie: a mesma conferência, mostrada na página do checklist. naPortaria: pela página da portaria, que não finaliza
function cartaoChecklist(a, naSerie, naPortaria) {
  const ab = aberta(a), F = fasesDe(a), R = contaveis(a), feitos = R.filter(x => x.sit).length, ck = checklist(a.checklistId);
  if (!(a.checklist || []).length) return `<div class="card mt"><div class="row"><h3 class="cresce">Checklist da vistoria</h3><button class="btn sm ia" data-act="checklist" data-arg="${a.id}">Montar checklist com a Sindi</button></div><p class="muted small">Eu monto os itens a partir do assunto e da descrição.</p></div>`;
  depois(() => carregarFotos());
  const porFase = F.map(f => respostas(a, f));
  const bt = (y, sit) => `<button class="btn sm ${y.sit === sit ? 'on' : ''}" data-act="${sit === 'Conforme' ? 'ckConforme' : 'ckNaoConforme'}" data-arg="${a.id}|${y.k}" aria-pressed="${y.sit === sit}">${sit}</button>`;
  const marca = y => y.sit ? `${a.etapas ? `<span class="small muted">${FASES[y.fase]}</span> ` : ''}${tag(y.sit, y.sit === 'Conforme' ? 'verde' : 'laranja')}` : '';
  const linha = x => {
    const P = porFase.map(L => L[x.i]);
    const G = naPortaria ? [] : [...new Set(P.map(y => geradaPor(a, y) || (y.sit === 'Não conforme' && ab ? cuidando(a, y) : null)).filter(Boolean))];
    const notas = P.filter(y => y.obs).map(y => `<div class="small">${a.etapas ? `<b>${FASES[y.fase]}:</b> ` : ''}${esc(y.obs)}</div>`).join('');
    const botoes = ab ? `<div class="ck-fases">${P.map(y => `<div class="ck-botoes">${a.etapas ? `<span class="ck-fase">${FASES[y.fase]}</span>` : ''}${bt(y, 'Conforme')}${bt(y, 'Não conforme')}<button class="btn sm" data-act="ckFoto" data-arg="${a.id}|${y.k}">${ic('camera', 15)} Foto</button><button class="btn sm" data-act="ckAnotar" data-arg="${a.id}|${y.k}">Anotar</button></div>`).join('')}</div>` : '';
    return `<div class="ck-item"><div class="ck-texto"><b>${esc(x.texto)}</b>${x.foto && x.id ? ` <button class="link" data-act="comoE" data-arg="${a.id}|${x.id}">Ver como é</button>` : ''}${ab ? '' : ' ' + P.map(marca).join(' ')}${notas}${G.map(g => `<div class="small"><a href="#/atividade/${g.id}">#${g.num} ${esc(g.status)}</a></div>`).join('')}</div>
      ${botoes}${P.map(y => fotosHtml(a, y.k)).join('')}</div>`;
  };
  const faltaEm = F.find(f => respostas(a, f).some(x => !x.sit && !deUso(x)));
  // cada área fecha com a foto do local (opcional) e avisa, sem alarme, quando passou da hora dela
  const todos = respostas(a).map((x, i) => ({ ...x, i })), doDia = todos.filter(x => !deUso(x)), uso = todos.filter(deUso);
  const passou = g => ab && a.prazo === hojeIso() && horaDaArea(ck, g) && horaAgora() > horaDaArea(ck, g) && doDia.some(x => (x.grupo || '') === g && !x.sit);
  const mexeArea = g => ab && !naPortaria && g && g !== APOS_USO ? ` <span class="ck-area-acoes"><button class="btn icone ck-area-btn" data-act="ckArea" data-arg="${a.id}|${esc(g)}" aria-label="Mudar o nome da área ${esc(g)}">${ic('editar', 15)}</button><button class="btn icone ck-area-btn" data-act="ckTirarArea" data-arg="${a.id}|${esc(g)}" aria-label="Tirar a área ${esc(g)}">${ic('lixo', 15)}</button></span>` : '';
  const tituloG = g => tituloArea(ck)(g) + (passou(g) ? ' ' + tag('Passou da hora', 'laranja') : '') + mexeArea(g);
  // sem modelo, cada grupo é uma área e também ganha a foto do local
  const fimArea = (html, g) => { if (!g || g === APOS_USO || (ck && !ck.areas)) return html; const k = 'local_' + emLink(g);
    return html + `<div class="ck-local">${ab && !naPortaria ? `<button class="btn sm" data-act="ckFoto" data-arg="${a.id}|${k}">${ic('camera', 16)} Foto do local</button>` : ''}${fotosHtml(a, k)}</div>`; };
  const titulo = `${naSerie ? `Conferência de ${fmt(a.prazo)}` : 'Checklist'} · ${feitos} de ${R.length}`;
  return `<div class="card ${naSerie ? '' : 'mt'}"><div class="row"><h3 class="cresce">${titulo}</h3><button class="link" data-act="ckPauta" data-arg="${a.id}">Ver em tópicos</button>${naPortaria ? '' : naSerie ? `<button class="link" data-go="#/atividade/${a.id}">Abrir a atividade #${a.num}</button>` : ck ? `<button class="link" data-go="#/checklist/${ck.id}">Ver a série</button>` : ''}</div>
    ${a.etapas && ab ? '<p class="small muted">Marque cada item na entrada (check-in) e de novo na saída (checkout).</p>' : ''}
    ${emGrupos(doDia, linha, fimArea, tituloG)}
    ${uso.length ? `<div class="ck-uso"><h4 class="ck-grupo">${APOS_USO}</h4><p class="small muted abaixo-6">Confira quando alguém usar. Não conta para finalizar o dia.</p>${uso.map(linha).join('')}</div>` : ''}
    ${ab ? `<div class="row mt">${faltaEm ? `<button class="btn" data-act="ckResto" data-arg="${a.id}|${faltaEm}">${ic('check', 16)} ${a.etapas ? `O resto do ${FASES[faltaEm].toLowerCase()} está conforme` : 'O resto está conforme'}</button>` : naPortaria ? '<p class="small muted sem-margem">Tudo marcado. A equipe finaliza.</p>' : `<button class="btn ok" data-act="finalizarAtiv" data-arg="${a.id}">${ic('check', 17)} Finalizar</button>`}${naPortaria ? '' : `<button class="link" data-act="ckMaisItem" data-arg="${a.id}">${ck ? '+ Item só desta vez' : '+ Item'}</button>`}</div>` : ''}</div>
  ${a.termo ? cartaoTermo(a) : ''}`;
}
const respostaDe_ = (a, k) => todasRespostas(a).find(x => x.k === k);
acoes.ckConforme = arg => { const [a, k] = doArg(arg), era = respostaDe_(a, k); if (a.detalhes && era.sit !== 'Conforme') return anotarItem(arg, 'ok'); const obs = era.sit !== 'Não conforme' && era.obs; a[k] = { sit: era.sit === 'Conforme' ? '' : 'Conforme', ...(obs ? { obs } : {}) }; salvar(); render(); };
acoes.ckResto = arg => { const [id, fase = 'ck'] = arg.split('|'), a = ativ(id); respostas(a, fase).filter(x => !x.sit && !deUso(x)).forEach(x => { a[x.k] = { sit: 'Conforme' }; }); salvar(); render(); };
acoes.ckMaisItem = id => formulario({ titulo: 'Mais um item', campos: [{ k: 'texto', rotulo: 'O que conferir', obrig: true },
  { k: 'grupo', rotulo: 'Área', nota: 'Opcional. Ex.: Salão de jogos. Os itens da mesma área ficam juntos.', sugestoes: () => gruposDe(ativ(id).checklist || []).filter(g => g && g !== APOS_USO) }],
  aoSalvar: d => { const a = ativ(id); a.checklist = [...a.checklist, { id: uid('t'), texto: d.texto, ...(d.grupo ? { grupo: d.grupo } : {}) }]; } });
// não conforme pede o motivo; conforme pede como ficou, quando o checklist pede detalhes ('ok');
// "Anotar" guarda uma nota e fotos sem mudar a marcação
function anotarItem(arg, modo) {
  const [a, k] = doArg(arg), x = respostaDe_(a, k), naoConforme = modo === 'nc', ok = modo === 'ok', precisa = naoConforme || ok || (!modo && x.sit === 'Não conforme');
  const rotulo = ok ? 'Como ficou? *' : precisa ? 'O que aconteceu? *' : 'Observação', dica = ok ? 'Ex.: limpo, troquei duas lâmpadas' : precisa ? 'Ex.: quebrada' : 'Ex.: duas cadeiras estão no depósito';
  abrirModal({ titulo: nomeConferido(a, x) + (naoConforme ? ': não conforme' : ok ? ': conforme' : ''), corpo: `<label class="f"><span>${rotulo}</span><textarea id="ckObs" placeholder="${dica}">${esc(ok && x.sit !== 'Conforme' ? '' : x.obs || '')}</textarea></label><div id="ckFotos">${fotosHtml(a, k)}</div><button class="btn sm" id="ckAddFoto">+ Foto</button>`,
    rodape: '<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnSalvar">Salvar</button>',
    aoAbrir: bg => {
      carregarFotos(bg);
      $('#ckAddFoto').onclick = () => fotografar(a.id, k, () => { const el = $('#ckFotos'); if (el) { el.innerHTML = fotosHtml(comFotos(a.id), k); carregarFotos(el); } });
      $('#btnSalvar').onclick = () => {
        const obs = limpa($('#ckObs').value); if (precisa && !obs) return toast(ok ? 'Me conta como ficou.' : 'Me conta o que aconteceu.');
        const at = comFotos(a.id); if (!at) return fecharModal();
        at[k] = { sit: naoConforme ? 'Não conforme' : ok ? 'Conforme' : respostaDe_(at, k).sit || '', ...(obs ? { obs } : {}) }; salvar(); fecharModal(); render();
      };
    } });
}
acoes.ckNaoConforme = arg => anotarItem(arg, 'nc');
acoes.ckAnotar = arg => anotarItem(arg, '');

// ---------- a área na própria conferência ----------
// mudar o nome ou tirar vale só para esta conferência ou também para as próximas (no modelo)
const areaDoArg = arg => { const i = arg.indexOf('|'), a = ativ(arg.slice(0, i)); return [a, arg.slice(i + 1), a && checklist(a.checklistId)]; };
const VALE = ['Esta e as próximas conferências', 'Só esta conferência'];
// as outras conferências abertas seguem o modelo; esta fica como está, com os itens só desta vez
const seguirModelo = (ck, a) => { const L = a.checklist; acertarAberta(ck); a.checklist = L; };
acoes.ckArea = arg => {
  const [a, g, ck] = areaDoArg(arg); if (!a) return;
  formulario({ titulo: 'Nome da área', valores: { nome: g, vale: VALE[0] },
    campos: [{ k: 'nome', rotulo: 'Nome da área', obrig: true }, ...(ck ? [{ k: 'vale', rotulo: 'Vale para', tipo: 'select', semVazio: true, opcoes: VALE }] : [])],
    aoSalvar: d => {
      const novo = d.nome; if (novo === g) return;
      if (novo === APOS_USO) { toast('Esse nome é da área de depois de cada uso. Escolha outro.'); return false; }
      const de = 'local_' + emLink(g), para = 'local_' + emLink(novo);
      (a.checklist || []).forEach(c => { if ((c.grupo || '') === g) c.grupo = novo; });
      Object.keys(a).filter(x => x.startsWith('foto_') && a[x]?.item === de).forEach(x => { a[x] = { ...a[x], item: para }; });
      if (ck && d.vale === VALE[0]) {
        ck.itens.forEach(i => { if ((i.grupo || '') === g) i.grupo = novo; });
        if (ck.areas?.[g]) { ck.areas[novo] = ck.areas[g]; delete ck.areas[g]; }
        seguirModelo(ck, a);
      }
      toast('Área renomeada.');
    } });
};
acoes.ckTirarArea = arg => {
  const [a, g, ck] = areaDoArg(arg); if (!a) return;
  const n = (a.checklist || []).filter(c => (c.grupo || '') === g).length;
  const tirar = noModelo => {
    if (noModelo && !ck.itens.some(i => (i.grupo || '') !== g)) return toast('O checklist precisa de pelo menos uma área com itens.');
    a.checklist = (a.checklist || []).filter(c => (c.grupo || '') !== g);
    if (noModelo) { ck.itens = ck.itens.filter(i => (i.grupo || '') !== g); if (ck.areas) delete ck.areas[g]; seguirModelo(ck, a); }
    salvar(); fecharModal(); render(); toast('Área tirada.');
  };
  abrirModal({ titulo: 'Tirar a área', corpo: `<p>A área <b>${esc(g)}</b> sai com ${n === 1 ? 'o item dela' : `os ${n} itens dela`}.</p>`,
    rodape: `<button class="btn" data-fechar>Cancelar</button>${ck ? '<button class="btn" id="ckTirarSo">Só desta vez</button><button class="btn pri" id="ckTirarSempre">Desta e das próximas</button>' : '<button class="btn pri" id="ckTirarSo">Tirar</button>'}`,
    aoAbrir: () => { $('#ckTirarSo').onclick = () => tirar(false); if (ck) $('#ckTirarSempre').onclick = () => tirar(true); } });
};

// ---------- a conferência em tópicos, como uma pauta ----------
// cada área é um tópico numerado e cada item um subtópico, com a marcação e a nota. Dá para copiar ou mandar no WhatsApp
function topicosDe(a) {
  const R = fasesDe(a).map(f => respostas(a, f)), L = R[0].map((x, i) => ({ ...x, i }));
  const situacao = y => y.sit ? y.sit + (y.obs ? ': ' + y.obs : '') : 'a conferir';
  const marcaDo = x => R.map(F => F[x.i]).map(y => (a.etapas ? FASES[y.fase] + ': ' : '') + situacao(y)).join('; ');
  return gruposDe(L).map(g => ({ titulo: g || 'Itens', itens: L.filter(x => (x.grupo || '') === g).map(x => ({ texto: x.texto, marca: marcaDo(x), sits: R.map(F => F[x.i].sit) })) }));
}
function pautaTexto(a) {
  const T = topicosDe(a);
  return [`${a.assunto} · ${fmt(a.prazo)}`, ...T.map((t, n) => [`${n + 1}. ${t.titulo}`, ...t.itens.map((x, m) => `   ${n + 1}.${m + 1}. ${x.texto} (${x.marca})`)].join('\n'))].join('\n\n');
}
acoes.ckPauta = id => {
  const a = ativ(id); if (!a) return;
  const T = topicosDe(a), texto = pautaTexto(a);
  const cor = S => S.includes('Não conforme') ? 'laranja' : S.every(x => x === 'Conforme') ? 'verde' : '';
  const corpo = `<p class="small muted sem-margem-topo">${esc(a.assunto)} · ${fmt(a.prazo)}</p><ol class="pauta">${T.map((t, n) => `<li><div class="pauta-topico"><span class="pauta-num">${n + 1}.</span>${esc(t.titulo)}</div>
    <ol>${t.itens.map((x, m) => `<li><span class="pauta-num">${n + 1}.${m + 1}.</span><span class="cresce">${esc(x.texto)}<span class="small muted pauta-marca">${esc(x.marca)}</span></span>${cor(x.sits) ? ' ' + tag(x.sits.includes('Não conforme') ? 'Não conforme' : 'Conforme', cor(x.sits)) : ''}</li>`).join('')}</ol></li>`).join('')}</ol>`;
  abrirModal({ titulo: 'Checklist em tópicos', largo: true, corpo,
    rodape: `<a class="btn esquerda" href="https://wa.me/?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener">Mandar no WhatsApp</a><button class="btn" data-fechar>Fechar</button><button class="btn pri" id="ckCopiarPauta">${ic('copiar', 16)} Copiar</button>`,
    aoAbrir: () => { $('#ckCopiarPauta').onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(texto) : Promise.reject()).then(() => toast('Copiado. É só colar.'), () => mostrarParaCopiar('Checklist em tópicos', texto)); } });
};
acoes.checklist = id => { const a = ativ(id); a.checklist = gerarChecklist(a).map(c => ({ id: uid('t'), texto: c.texto })); salvar(); render(); };

// ---------- foto de como o item é ----------
// fica no modelo; as conferências abertas recebem junto. A foto antiga continua nas conferências já feitas
const itemDe = (dono, itemId) => (checklist(dono)?.itens || comFotos(dono)?.checklist || []).find(i => i.id === itemId);
function trocarFotoRef(ck, itemId, foto) {
  const i = ck.itens.find(x => x.id === itemId); if (!i) return;
  if (foto) i.foto = foto; else delete i.foto;
  ocorrencias(ck).filter(aberta).forEach(a => (a.checklist || []).filter(c => c.id === itemId).forEach(c => { if (foto) c.foto = foto; else delete c.foto; }));
}
acoes.ckFotoRef = arg => { const [ckId, itemId] = arg.split('|'); anexar(ref => { const ck = checklist(ckId); if (!ck) return; trocarFotoRef(ck, itemId, ref); fecharModal(); toast('Foto guardada. Quem conferir vê em “Ver como é”.'); }, true); };
acoes.comoE = arg => {
  const [dono, itemId] = arg.split('|'), i = itemDe(dono, itemId); if (!i?.foto) return;
  const doModelo = !!checklist(dono);
  abrirModal({ titulo: i.texto, largo: true, corpo: `<p class="small muted">Assim é o item quando está certo.</p><div class="ck-foto-grande"><img data-foto="${esc(i.foto.arquivoId)}" alt="Como é: ${esc(i.texto)}"></div>`,
    rodape: `${doModelo ? `<button class="btn esquerda" id="ckTirarRef">Tirar a foto</button><button class="btn" data-act="ckFotoRef" data-arg="${dono}|${itemId}">Trocar</button>` : ''}<button class="btn pri" data-fechar>Fechar</button>`,
    aoAbrir: bg => { carregarFotos(bg); if (doModelo) $('#ckTirarRef').onclick = () => { trocarFotoRef(checklist(dono), itemId, null); salvar(); fecharModal(); render(); toast('Tirei a foto do item.'); }; } });
};

// ---------- termo de entrega e devolução da chave ----------
const TERMO = { entrega: ['Entrega da chave', 'recebeu', 'entregou'], devolucao: ['Devolução da chave', 'devolveu', 'recebeu'] };
const quandoFoi = em => em ? `${fmt(em.slice(0, 10))} às ${em.slice(11, 16)}` : '';
const espacoDe = a => checklist(a.checklistId)?.local || a.assunto;
const declaracao = (a, k, x) => k === 'entrega'
  ? `Eu, ${x.morador}${x.unidade ? `, da unidade ${x.unidade}` : ''}, recebi a chave do espaço ${espacoDe(a)} em ${quandoFoi(x.em)}. O espaço foi conferido comigo na entrada e fico responsável por ele e pelos itens até a devolução.`
  : `Eu, ${x.morador}${x.unidade ? `, da unidade ${x.unidade}` : ''}, devolvi a chave do espaço ${espacoDe(a)} em ${quandoFoi(x.em)}. O espaço foi conferido na saída.`;
function cartaoTermo(a, soLer) {
  const ab = aberta(a) && !soLer, ass = (id, nome, papel) => `<figure class="assinatura">${id ? `<img data-foto="${esc(id)}" alt="Assinatura de ${esc(nome)}">` : ''}<figcaption>${esc(nome)}<span class="small muted"> · ${papel}</span></figcaption></figure>`;
  const bloco = k => {
    const x = a['termo_' + k], [titulo, , porteiro] = TERMO[k];
    if (!x) return `<div class="termo-bloco"><h4>${titulo}</h4>${ab ? `<button class="btn" data-act="preencherTermo" data-arg="${a.id}|${k}">Preencher e assinar</button>` : '<p class="small muted">Não foi preenchida.</p>'}</div>`;
    return `<div class="termo-bloco"><h4>${titulo}</h4><p class="small">${esc(declaracao(a, k, x))}</p><div class="assinaturas">${ass(x.assMorador, x.morador, 'morador')}${ass(x.assPorteiro, x.porteiro, `portaria, ${porteiro}`)}</div>${ab ? `<button class="link no-print" data-act="preencherTermo" data-arg="${a.id}|${k}">Refazer</button>` : ''}</div>`;
  };
  return `<div class="card mt termo"><h3>Termo de responsabilidade, entrega e devolução</h3><div class="termo-blocos">${bloco('entrega')}${bloco('devolucao')}</div></div>`;
}
const quadroAssinar = (k, rotulo) => `<div class="assinar"><span class="small">${rotulo} *</span><canvas width="600" height="240" data-pad="${k}" aria-label="${rotulo}"></canvas><button type="button" class="link" data-limpar="${k}">Limpar</button></div>`;
function prepararAssinaturas(bg) {
  $$('canvas[data-pad]', bg).forEach(cv => {
    const x = cv.getContext('2d'); let riscando = false;
    x.lineWidth = 3.2; x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#2E3A4F';
    const ponto = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = e => { riscando = true; cv.setPointerCapture(e.pointerId); x.beginPath(); x.moveTo(...ponto(e)); x.lineTo(...ponto(e)); x.stroke(); cv.dataset.riscou = '1'; };
    cv.onpointermove = e => { if (!riscando) return; x.lineTo(...ponto(e)); x.stroke(); };
    cv.onpointerup = cv.onpointercancel = () => { riscando = false; };
  });
  $$('[data-limpar]', bg).forEach(b => { b.onclick = () => { const cv = $(`canvas[data-pad="${b.dataset.limpar}"]`, bg); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); delete cv.dataset.riscou; }; });
}
const assinaturaEmArquivo = cv => new Promise(ok => cv.toBlob(b => ok(new File([b], 'assinatura.png', { type: 'image/png' })), 'image/png'));
acoes.preencherTermo = arg => {
  const [id, k] = arg.split('|'), a = comFotos(id), x = a['termo_' + k] || {}, ent = a.termo_entrega || {}, [titulo, morador, porteiro] = TERMO[k];
  const d = new Date(), agora = `${iso(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  abrirModal({ titulo: `${titulo} · ${espacoDe(a)}`, largo: true,
    corpo: `<div class="grid g2"><label class="f"><span>Dia e hora *</span><input type="datetime-local" id="tmEm" value="${esc(x.em || agora)}"></label><label class="f"><span>Unidade</span><input id="tmUnidade" value="${esc(x.unidade || ent.unidade || '')}" placeholder="Ex.: 302 B"></label>
      <label class="f"><span>Morador que ${morador} a chave *</span><input id="tmMorador" value="${esc(x.morador || ent.morador || '')}"></label><label class="f"><span>Porteiro de plantão, que ${porteiro} a chave *</span><input id="tmPorteiro" value="${esc(x.porteiro || '')}"></label></div>
      <p class="small muted">${k === 'entrega' ? 'Ao assinar, o morador recebe a chave e fica responsável pelo espaço e pelos itens conferidos no check-in.' : 'Ao assinar, o morador devolve a chave. O checkout mostra como o espaço ficou.'}</p>
      <div class="grid g2">${quadroAssinar('m', 'Assinatura do morador')}${quadroAssinar('p', 'Assinatura do porteiro')}</div>`,
    rodape: '<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnSalvar">Salvar o termo</button>',
    aoAbrir: bg => {
      prepararAssinaturas(bg);
      $('#btnSalvar').onclick = async () => {
        const v = s => $(s).value.trim(), em = v('#tmEm'), cm = $('canvas[data-pad="m"]', bg), cp = $('canvas[data-pad="p"]', bg);
        const dados = { em, unidade: v('#tmUnidade'), morador: v('#tmMorador'), porteiro: v('#tmPorteiro') };
        if (!em || !dados.morador || !dados.porteiro) return toast('Faltam o dia, o morador ou o porteiro.');
        if (!cm.dataset.riscou || !cp.dataset.riscou) return toast('Falta a assinatura do ' + (!cm.dataset.riscou ? 'morador.' : 'porteiro.'));
        const bt = $('#btnSalvar'); bt.disabled = true;
        const rm = await guardarUm(await assinaturaEmArquivo(cm), true), rp = rm && await guardarUm(await assinaturaEmArquivo(cp), true);
        if (!rm || !rp) { bt.disabled = false; return; }
        const at = comFotos(id); if (!at) return fecharModal();
        at['termo_' + k] = { ...dados, assMorador: rm.arquivoId, assPorteiro: rp.arquivoId };
        salvar(); fecharModal(); render(); toast('Termo assinado. Está guardado nesta conferência.');
      };
    } });
};

// ---------- finalizar ----------
function finalizarChecklist(a, semTermo) {
  const R = contaveis(a), faltam = R.filter(x => !x.sit).length, ruins = naoConformes(a), n = R.length / fasesDe(a).length;
  if (faltam) { render(); return toast(faltam === 1 ? 'Falta 1 item para conferir.' : `Faltam ${faltam} itens para conferir.`); }
  if (a.termo && !a.termo_devolucao && !semTermo) return abrirModal({ titulo: 'Falta o termo', corpo: `<p>${a.termo_entrega ? 'A devolução da chave ainda não foi assinada.' : 'O termo da chave ainda não foi preenchido.'} Quer finalizar assim mesmo?</p>`,
    rodape: '<button class="btn" data-fechar>Voltar</button><button class="btn" id="btnSemTermo">Finalizar assim mesmo</button>', aoAbrir: () => { $('#btnSemTermo').onclick = () => finalizarChecklist(a, true); } });
  const fechar = escolhidos => {
    const novas = ruins.filter(x => escolhidos.includes(x.k)).map(x => abrirDoItem(a, x));
    for (const x of ruins) { const b = cuidando(a, x); if (b && !novas.includes(b)) b.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: `Continua não conforme no checklist #${a.num}: ${x.obs}.`, publico: false }); }
    const conferidos = `${n} ${n === 1 ? 'item conferido' : 'itens conferidos'}${a.etapas ? ' na entrada e na saída' : ''}`;
    const resumo = ruins.length ? `${conferidos}, ${ruins.length} não conforme${ruins.length > 1 ? 's' : ''}: ${ruins.map(x => `${nomeConferido(a, x)} (${x.obs})`).join('; ')}.` : `${conferidos}, tudo conforme.`;
    const prox = concluir(a, resumo, false);
    salvar(); fecharModal(); render(); feito(a, novas, prox);
  };
  if (!ruins.length) return fechar([]);
  abrirModal({ titulo: 'Abrir atividade para resolver?', corpo: `<p>${ruins.length === 1 ? 'Um item não está conforme.' : `${ruins.length} itens não estão conformes.`} Deixe marcado o que eu devo abrir. Cada atividade fica ligada a este checklist.</p>
    ${ruins.map(x => { const b = cuidando(a, x); return `<label class="chk ck-abrir"><input type="checkbox" value="${esc(x.k)}" ${b ? '' : 'checked'}><span><b>${esc(nomeConferido(a, x))}</b> · ${esc(x.obs)}${b ? `<br><span class="small muted">A #${b.num} já cuida disso. Anoto nela que continua.</span>` : ''}</span></label>`; }).join('')}`,
    rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn ok" id="btnFin">${ic('check', 17)} Finalizar</button>`,
    aoAbrir: bg => { $('#btnFin').onclick = () => fechar($$('.ck-abrir input:checked', bg).map(i => i.value)); } });
}
function abrirDoItem(a, x) {
  const local = checklist(a.checklistId)?.local || a.assunto, c = classificar(`${nomeConferido(a, x)} ${x.obs}`, a.condoId); // prioridade e prazo saem do que foi visto
  return criarAtividade({ condoId: a.condoId, tipo: 'Manutenção corretiva', categoria: a.categoria, assunto: `${nomeConferido(a, x)}: ${x.obs} · ${local}`, prioridade: c.prioridade, origem: 'Checklist', solicitante: 'Equipe', responsavel: a.responsavel, prazo: c.prazo,
    descricao: `Visto no checklist #${a.num} (${a.assunto}), em ${fmt(hojeIso())}.\n${nomeConferido(a, x)}: ${x.obs}.`, itens: x.itemId ? [x.itemId] : [], veioDe: { ativId: a.id, num: a.num, data: hojeIso(), item: x.k, checklistId: a.checklistId || '' } });
}
function feito(a, novas, prox) {
  const L = [...novas.map(n => `<li>Abri a <a href="#/atividade/${n.id}" data-fechar>#${n.num} ${esc(n.assunto)}</a></li>`), prox ? `<li>A próxima conferência é em ${fmt(prox.prazo)}.</li>` : ''].filter(Boolean);
  abrirModal({ titulo: 'Checklist feito', corpo: `<div class="row"><img src="img/sindi-resolvido.png" alt="Sindi comemorando" class="alto-110"><div class="cresce min-200"><p><b>${esc(a.assunto)}</b><br>${esc(a.solucao)}</p>${L.length ? `<ul class="lista-predinho">${L.join('')}</ul>` : ''}</div></div>`, rodape: '<button class="btn pri" data-fechar>Fechar</button>' });
}
// na atividade que nasceu de um checklist: de onde veio e as fotos daquele dia
function cartaoOrigem(b) {
  if (!b.veioDe) return '';
  const a = ativ(b.veioDe.ativId); depois(() => carregarFotos());
  return `<div class="card mt"><div class="row"><h3 class="cresce">Veio do checklist #${b.veioDe.num}, de ${fmt(b.veioDe.data)}</h3>${a ? `<button class="btn sm" data-go="#/atividade/${a.id}">Abrir checklist</button>` : ''}</div>${a ? fotosHtml(a, b.veioDe.item) || '<p class="small muted">Esse item ficou sem foto naquele dia.</p>' : '<p class="small muted">Esse checklist foi excluído.</p>'}</div>`;
}
