// Checklists: o que conferir em cada lugar do prédio, com repetição e ligação com o inventário.
//
// db.checklists guarda o modelo: nome, prédio, local, itens e quando se repete.
// Cada dia de conferência é uma atividade do tipo Vistoria (checklistId aponta para o modelo): assim ela
// aparece também em Atividades, no calendário e nos atrasos. Existe uma por vez: ao finalizar, nasce a próxima.
// As respostas ficam em campos próprios da atividade, um por item (ck_<item>) e um por foto (foto_<arquivo>),
// para duas pessoas conferirem ao mesmo tempo sem uma apagar a marcação da outra (nuvem.js junta por campo).
const REPETE = ['Não se repete', 'Diária', 'Semanal', 'Quinzenal', 'Mensal', 'Trimestral', 'Semestral', 'Anual'];
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const checklist = id => db.checklists.find(c => c.id === id);
const repete = ck => !!ck && ck.recorrencia !== 'Não se repete' && !!ck.condoId;

// até 15/12/2026 eram os modelos da Vistoria guiada, com os itens num texto só
const deModeloAntigo = m => ({ id: m.id, nome: m.nome, condoId: m.condoId || '', local: '', categoria: m.categoria || '', comando: m.comando || '', responsavel: '', recorrencia: 'Não se repete', dias: [], inicio: '', fim: '',
  itens: String(m.itens || '').split('\n').map(x => x.trim()).filter(Boolean).map((texto, i) => ({ id: 't' + i, texto })) });

// ---------- datas ----------
// a primeira data do checklist a partir de um dia (contando ele); nulo quando já terminou
function dataDoChecklist(ck, de) {
  const ini = ck.inicio || hojeIso(); let s = de > ini ? de : ini;
  const passo = PASSO_MESES[ck.recorrencia];
  if (ck.recorrencia === 'Semanal') { const dias = ck.dias?.length ? ck.dias : [String(dataDe(ini).getDay())]; while (!dias.includes(String(dataDe(s).getDay()))) s = somaDias(s, 1); }
  else if (ck.recorrencia === 'Quinzenal') s = somaDias(ini, Math.ceil(Math.round((dataDe(s) - dataDe(ini)) / 86400000) / 14) * 14);
  else if (passo) { // sempre contado do início: dia 31 vira o último dia nos meses curtos e volta a ser 31 depois
    const i = dataDe(ini), no = k => { const ultimo = new Date(i.getFullYear(), i.getMonth() + k * passo + 1, 0).getDate(); return iso(new Date(i.getFullYear(), i.getMonth() + k * passo, Math.min(i.getDate(), ultimo))); };
    let k = 0; while (no(k) < s) k++; s = no(k);
  } else if (ck.recorrencia !== 'Diária') return null;
  return ck.fim && s > ck.fim ? null : s;
}
function quandoRepete(ck) {
  if (!repete(ck)) return 'Quando precisar';
  const dia = dataDe(ck.inicio), cada = { Trimestral: 'A cada 3 meses', Semestral: 'A cada 6 meses' }[ck.recorrencia];
  if (ck.recorrencia === 'Diária' || (ck.recorrencia === 'Semanal' && ck.dias.length === 7)) return 'Todos os dias';
  if (ck.recorrencia === 'Semanal') return 'Toda semana: ' + ck.dias.map(d => DIAS_SEMANA[d]).join(', ');
  if (ck.recorrencia === 'Quinzenal') return 'A cada 15 dias, ' + DIAS_SEMANA[dia.getDay()];
  if (ck.recorrencia === 'Anual') return 'Todo ano, em ' + fmt(ck.inicio).slice(0, 5);
  return `${cada || 'Todo mês'}, dia ${dia.getDate()}`;
}

// ---------- ocorrências ----------
const ocorrencias = ck => db.atividades.filter(a => a.checklistId === ck.id);
const comecou = a => Object.keys(a).some(k => /^(ck|foto)_/.test(k));
const ultimaAberta = ck => ocorrencias(ck).filter(aberta).sort((a, b) => a.prazo < b.prazo ? 1 : -1)[0];
const itensCopia = ck => ck.itens.map(i => ({ ...i }));
function criarOcorrencia(ck, data, condoId = ck.condoId) {
  const fixo = `${ck.id}-${data}`; // o mesmo dia tem sempre o mesmo id: duas pessoas finalizando juntas não criam duas
  const livre = ck.condoId && !ativ(fixo) && !db.lixeira.some(l => l.item.id === fixo);
  return criarAtividade({ id: livre ? fixo : uid('a'), checklistId: ck.id, condoId, tipo: 'Vistoria', categoria: ck.categoria || 'Áreas comuns', assunto: ck.nome, prioridade: 'Normal', origem: 'Interno', solicitante: 'Equipe',
    responsavel: ck.responsavel || db.ui.userId, abertura: data, prazo: data, descricao: '', checklist: itensCopia(ck) });
}
// o próximo dia livre do checklist; dia já feito ou tirado da agenda não volta
function diaLivre(ck, depoisDe, menos) {
  let s = dataDoChecklist(ck, depoisDe && somaDias(depoisDe, 1) > hojeIso() ? somaDias(depoisDe, 1) : hojeIso());
  const ocupado = id => db.atividades.some(a => a.id === id && a !== menos) || db.lixeira.some(l => l.item.id === id);
  while (s && ocupado(`${ck.id}-${s}`)) s = dataDoChecklist(ck, somaDias(s, 1));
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
  while (s && s <= ate && L.length < 400) { if (!ativ(`${ck.id}-${s}`)) L.push(s); s = dataDoChecklist(ck, somaDias(s, 1)); }
  return L;
}
// depois de mudar o modelo: a conferência aberta acompanha, se ninguém começou a marcar
function acertarAberta(ck) {
  for (const a of ocorrencias(ck).filter(x => aberta(x) && !comecou(x))) {
    const serve = (!ck.condoId || a.condoId === ck.condoId) && (a.prazo <= hojeIso() || (repete(ck) && diaLivre(ck, '', a) === a.prazo));
    if (serve) Object.assign(a, { assunto: ck.nome, categoria: ck.categoria || a.categoria, responsavel: ck.responsavel || a.responsavel, checklist: itensCopia(ck) });
    else db.atividades = db.atividades.filter(x => x !== a);
  }
  proximaOcorrencia(ck);
}

// ---------- respostas ----------
const chaveItem = (c, i) => 'ck_' + (c.id ?? 'n' + i); // itens de antes não tinham id: vale a posição
const respostas = a => (a.checklist || []).map((c, i) => ({ ...c, k: chaveItem(c, i), ...(a[chaveItem(c, i)] || { sit: c.ok ? 'Conforme' : '' }) }));
const naoConformes = a => respostas(a).filter(x => x.sit === 'Não conforme');
const fotosDe = (a, item) => Object.keys(a).filter(k => k.startsWith('foto_') && a[k].item === item).map(k => ({ k, ...a[k] }));
function resultado(a) {
  const r = respostas(a), ruins = naoConformes(a).length, feitos = r.filter(x => x.sit).length;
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
    L, { attrs: c => `data-go="#/checklist/${c.id}"`, vazio: 'Nenhum checklist ainda. Comece por um lugar, como o salão de festas.' })}`;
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
  return `<div class="row"><button class="btn sm" data-go="#/checklists">← Checklists</button><span class="spacer"></span><button class="btn sm" data-act="editarChecklist" data-arg="${id}">Editar</button><button class="btn sm" data-act="copiarChecklist" data-arg="${id}">Copiar para outro prédio</button><button class="btn sm danger" data-act="excluirChecklist" data-arg="${id}">Excluir</button></div>
  <div class="row mt mb"><div><h1 style="margin:0">${esc(ck.nome)}</h1><p class="muted" style="margin:4px 0 0">${esc(ck.condoId ? nomeCondo(ck.condoId) : 'Todos os condomínios')}${ck.local ? ' · ' + esc(ck.local) : ''}</p></div><span class="spacer"></span><button class="btn pri" data-act="fazerChecklist" data-arg="${id}">Fazer agora</button></div>
  <div class="grid tres-dois"><div class="card"><h3>Ocorrências</h3>
      <div class="row mb ck-filtro"><label>Status<select data-chg="fckStatus">${['Próximas', 'Pendentes', 'Agendadas', 'Concluídas', 'Todas'].map(s => `<option ${s === fck.status ? 'selected' : ''}>${s}</option>`).join('')}</select></label>
        <label>De<input type="date" data-chg="fckDe" value="${fck.de}"></label><label>Até<input type="date" data-chg="fckAte" value="${fck.ate}"></label></div>
      ${tabela([{ t: 'Dia', f: l => `<span class="ck-dia">${fmt(l.dia)} <span class="small muted">${DIAS_SEMANA[dataDe(l.dia).getDay()]}</span></span>` }, { t: 'Status', f: l => l.a && atrasada(l.a) ? tag('Atrasada', 'vermelho') : tag(l.st, { Pendente: 'laranja', Concluída: 'verde' }[l.st] || '') }, { t: 'Resultado', f: l => l.a ? resultado(l.a) : '—' },
        { t: '', f: l => l.a ? `<button class="btn sm" data-go="#/atividade/${l.a.id}">Abrir #${l.a.num}</button>` : '' }], linhas.slice(0, fck.mais), { vazio: 'Nada neste filtro.' })}
      ${linhas.length > fck.mais ? `<button class="link mt" data-act="fckMais">Ver mais (${linhas.length - fck.mais})</button>` : ''}</div>
    <div><div class="card"><h3>Série</h3><div class="info ck-info">${info('Repetição', esc(quandoRepete(ck)))}${info('Responsável', esc(ck.responsavel ? nomeUser(ck.responsavel) : '—'))}${repete(ck) ? info('Início', fmt(ck.inicio)) + info('Término', ck.fim ? fmt(ck.fim) : 'Sem término') : ''}${info('Pendentes', ab.length)}${info('Concluídas', feitas.length)}</div>
      ${repete(ck) ? `<p class="small muted" style="margin:12px 0 0">Mais ${contadas} agendada${contadas === 1 ? '' : 's'} até ${fmt(ck.fim && ck.fim < emSeisMeses ? ck.fim : emSeisMeses)}.</p>` : ''}</div>
      <div class="card mt"><h3>Itens (${ck.itens.length})</h3><ul class="ck-itens">${ck.itens.map(i => `<li>${esc(i.texto)}${i.itemId ? ' <span class="small muted">· inventário</span>' : ''}</li>`).join('')}</ul></div></div></div>`;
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
acoes.copiarChecklist = id => { const { id: _, ...ck } = checklist(id); montarChecklist({ ...ck, condoId: '', responsavel: '', itens: ck.itens.map(i => ({ texto: i.texto })) }); };
function montarChecklist(ck) {
  const novo = !ck.id, itens = ck.itens || [], marcados = new Set(itens.filter(i => i.itemId).map(i => i.itemId));
  const doInventario = cid => (cid && db.inventario[cid]?.itens) || [];
  const existe = id => doInventario(ck.condoId).some(i => i.id === id);
  const campos1 = [{ k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: () => [{ v: '', t: 'Todos (sem repetição)' }, ...optCondos()], semVazio: true }, { k: 'nome', rotulo: 'Nome', obrig: true, dica: 'Ex.: Salão de festas' },
    { k: 'local', rotulo: 'Local', dica: 'Ex.: Salão de festas', sugestoes: () => [...new Set([...(db.inventario[ck.condoId]?.locais || []), ...SUG_LOCAIS])] }, { k: 'responsavel', rotulo: 'Quem confere', tipo: 'select', opcoes: optUsers, padrao: novo ? db.ui.userId : '' }];
  const campos2 = [{ k: 'recorrencia', rotulo: 'Repetição', tipo: 'opcao', opcoes: REPETE, padrao: 'Não se repete' }, { k: 'dias', rotulo: 'Em quais dias?', tipo: 'multi', opcoes: [1, 2, 3, 4, 5, 6, 0].map(d => ({ v: String(d), t: DIAS_SEMANA[d] })) },
    { k: 'inicio', rotulo: 'Início', tipo: 'date', padrao: hojeIso() }, { k: 'fim', rotulo: 'Término (vazio = sem término)', tipo: 'date' }];
  const todos = [...campos1, ...campos2];
  const C = Object.fromEntries(todos.map(f => [f.k, campo(f, ck[f.k] || undefined)]));
  abrirModal({ titulo: novo ? 'Novo checklist' : 'Editar checklist', largo: true,
    corpo: `<form id="frmCk" onsubmit="return false"><div class="grid g2">${campos1.map(f => `<div>${C[f.k]}</div>`).join('')}</div>${C.recorrencia}<div class="ck-dias">${C.dias}</div><div class="grid g2 ck-prazos"><div>${C.inicio}</div><div>${C.fim}</div></div>
      <h3>O que conferir</h3><div id="ckInv"></div>
      <label class="f"><span>Outros itens, um por linha</span><textarea id="ckOutros" style="min-height:130px" placeholder="Mesas&#10;Cadeiras&#10;Iluminação">${esc(itens.filter(i => !i.itemId || !existe(i.itemId)).map(i => i.texto).join('\n'))}</textarea></label>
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
      $('#btnSalvar').onclick = () => {
        const d = lerCampos(todos, bg);
        if (!d.nome) return toast('Falta só o nome.');
        const inventario = doInventario(d.condoId), lista = [], vistos = new Set();
        const por = i => { if (vistos.has(i.id)) return; vistos.add(i.id); lista.push({ id: i.id, itemId: i.id, texto: i.nome + (i.local && semAcento(i.local) !== semAcento(d.local) ? ` (${i.local})` : '') }); };
        inventario.filter(i => marcados.has(i.id)).forEach(por);
        const escritos = $('#ckOutros').value.split('\n').map(x => x.trim()).filter((x, i, L) => x && L.findIndex(y => semAcento(y) === semAcento(x)) === i);
        if (!lista.length && !escritos.length) return toast('Diz pelo menos um item para conferir.');
        if (d.recorrencia !== 'Não se repete') {
          if (!d.condoId) return toast('Para repetir, escolha o condomínio.');
          if (d.recorrencia === 'Semanal' && !d.dias.length) return toast('Escolha os dias da semana.');
          d.inicio = d.inicio || hojeIso();
          if (d.fim && d.fim < d.inicio) return toast('O término ficou antes do início.');
          d.dias = d.recorrencia === 'Semanal' ? d.dias : [];
        } else Object.assign(d, { dias: [], inicio: '', fim: '' });
        const guardar = d.condoId && $('#ckGuardar').checked;
        for (const texto of escritos) {
          const t = semAcento(texto), ja = inventario.find(i => semAcento(i.nome) === t && semAcento(i.local) === semAcento(d.local));
          if (ja) { por(ja); continue; }
          if (guardar && !SO_CONFERE.test(t)) {
            const I = inv(d.condoId), i = { id: uid('i'), nome: texto, categoria: 'Outro', qtd: 1, local: d.local };
            if (d.local && !I.locais.some(l => semAcento(l) === semAcento(d.local))) I.locais.push(d.local);
            I.itens.push(i); por(i); continue;
          }
          lista.push({ id: itens.find(i => !i.itemId && semAcento(i.texto) === t)?.id || uid('t'), texto });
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
function cartaoChecklist(a) {
  const R = respostas(a), ab = aberta(a), feitos = R.filter(x => x.sit).length, ck = checklist(a.checklistId);
  if (!R.length) return `<div class="card mt"><div class="row"><h3 style="flex:1">Checklist da vistoria</h3><button class="btn sm ia" data-act="checklist" data-arg="${a.id}">Montar checklist com a Sindi</button></div><p class="muted small">Eu monto os itens a partir do assunto e da descrição.</p></div>`;
  depois(() => carregarFotos());
  const linha = x => {
    const g = geradaPor(a, x) || (x.sit === 'Não conforme' && ab ? cuidando(a, x) : null), bt = (sit, t) => `<button class="btn sm ${x.sit === sit ? 'on' : ''}" data-act="${sit === 'Conforme' ? 'ckConforme' : 'ckNaoConforme'}" data-arg="${a.id}|${x.k}" aria-pressed="${x.sit === sit}">${t}</button>`;
    return `<div class="ck-item"><div class="ck-texto"><b>${esc(x.texto)}</b>${!ab ? ' ' + (x.sit ? tag(x.sit, x.sit === 'Conforme' ? 'verde' : 'laranja') : '') : ''}${x.obs ? `<div class="small">${esc(x.obs)}</div>` : ''}${g ? `<div class="small"><a href="#/atividade/${g.id}">#${g.num} ${esc(g.status)}</a></div>` : ''}</div>
      ${ab ? `<div class="ck-botoes">${bt('Conforme', 'Conforme')}${bt('Não conforme', 'Não conforme')}<button class="btn sm" data-act="ckFoto" data-arg="${a.id}|${x.k}">+ Foto</button></div>` : ''}${fotosHtml(a, x.k)}</div>`;
  };
  return `<div class="card mt"><div class="row"><h3 style="flex:1">Checklist · ${feitos} de ${R.length}</h3>${ck ? `<button class="link" data-go="#/checklist/${ck.id}">Ver a série</button>` : ''}</div>
    ${R.map(linha).join('')}
    ${ab ? `<div class="row mt">${feitos < R.length ? `<button class="btn" data-act="ckResto" data-arg="${a.id}">${ic('check', 16)} O resto está conforme</button>` : `<button class="btn ok" data-act="finalizarAtiv" data-arg="${a.id}">${ic('check', 17)} Finalizar</button>`}<button class="link" data-act="ckMaisItem" data-arg="${a.id}">+ Item só desta vez</button></div>` : ''}</div>`;
}
const doArg = arg => { const i = arg.indexOf('|'); return [ativ(arg.slice(0, i)), arg.slice(i + 1)]; };
acoes.ckConforme = arg => { const [a, k] = doArg(arg), era = respostas(a).find(x => x.k === k).sit; a[k] = { sit: era === 'Conforme' ? '' : 'Conforme' }; salvar(); render(); };
acoes.ckResto = id => { const a = ativ(id); respostas(a).filter(x => !x.sit).forEach(x => { a[x.k] = { sit: 'Conforme' }; }); salvar(); render(); };
acoes.ckMaisItem = id => formulario({ titulo: 'Mais um item', campos: [{ k: 'texto', rotulo: 'O que conferir', obrig: true }], aoSalvar: d => { const a = ativ(id); a.checklist = [...a.checklist, { id: uid('t'), texto: d.texto }]; } });
acoes.ckNaoConforme = arg => {
  const [a, k] = doArg(arg), x = respostas(a).find(r => r.k === k);
  abrirModal({ titulo: x.texto + ': não conforme', corpo: `<label class="f"><span>O que aconteceu? *</span><textarea id="ckObs" placeholder="Ex.: quebrada">${esc(x.obs || '')}</textarea></label><div id="ckFotos">${fotosHtml(a, k)}</div><button class="btn sm" id="ckAddFoto">+ Foto</button>`,
    rodape: '<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnSalvar">Salvar</button>',
    aoAbrir: bg => {
      carregarFotos(bg);
      $('#ckAddFoto').onclick = () => fotografar(a.id, k, () => { const el = $('#ckFotos'); if (el) { el.innerHTML = fotosHtml(ativ(a.id), k); carregarFotos(el); } });
      $('#btnSalvar').onclick = () => { const obs = $('#ckObs').value.trim(); if (!obs) return toast('Me conta o que aconteceu.'); const at = ativ(a.id); if (!at) return fecharModal(); at[k] = { sit: 'Não conforme', obs: limpa(obs) }; salvar(); fecharModal(); render(); };
    } });
};
acoes.checklist = id => { const a = ativ(id); a.checklist = gerarChecklist(a).map(c => ({ id: uid('t'), texto: c.texto })); salvar(); render(); };

// ---------- fotos ----------
function fotografar(id, item, aoFim) {
  anexar(ref => { const a = ativ(id); if (!a) return; a['foto_' + ref.arquivoId] = { ...ref, item }; toast('Foto guardada.'); setTimeout(() => aoFim && aoFim()); }, true);
}
acoes.ckFoto = arg => { const [a, k] = doArg(arg); fotografar(a.id, k); };
const fotosHtml = (a, item) => { const F = fotosDe(a, item); return F.length ? `<div class="ck-fotos">${F.map(f => `<button type="button" data-act="verFoto" data-arg="${a.id}|${f.k}" aria-label="Ver a foto"><img data-foto="${esc(f.arquivoId)}" alt=""></button>`).join('')}</div>` : ''; };
const fotosLidas = {}; // arquivoId -> endereço da imagem, para não buscar de novo a cada desenho da tela
const lerFoto = id => fotosLidas[id] = fotosLidas[id] || arquivos().ler(id).then(b => b ? URL.createObjectURL(b) : '').catch(() => { delete fotosLidas[id]; return ''; });
const carregarFotos = (raiz = document) => $$('img[data-foto]', raiz).forEach(async img => { const url = await lerFoto(img.dataset.foto); if (url) img.src = url; else img.parentElement.classList.add('sem-foto'); });
acoes.verFoto = arg => {
  const [a, k] = doArg(arg), f = a?.[k]; if (!f) return;
  if ($('#modal').classList.contains('show')) return; // dentro de um formulário, a miniatura não troca a janela
  const x = respostas(a).find(r => r.k === f.item);
  abrirModal({ titulo: `${x ? x.texto : 'Foto'} · ${fmt(f.arquivoEm)}`, largo: true, corpo: `<div class="ck-foto-grande"><img data-foto="${esc(f.arquivoId)}" alt="Foto de ${esc(x?.texto || 'conferência')}"></div>`,
    rodape: `${aberta(a) ? '<button class="btn" id="ckTirar">Tirar foto da lista</button>' : ''}<button class="btn pri" data-fechar>Fechar</button>`,
    aoAbrir: bg => { carregarFotos(bg); if ($('#ckTirar')) $('#ckTirar').onclick = () => confirmar('Tirar esta foto? Ela é apagada e não dá para desfazer.', () => { delete a[k]; apagarArquivo(f.arquivoId); }, 'Tirar'); } });
};

// ---------- finalizar ----------
function finalizarChecklist(a) {
  const R = respostas(a), faltam = R.filter(x => !x.sit).length, ruins = naoConformes(a);
  if (faltam) { render(); return toast(faltam === 1 ? 'Falta 1 item para conferir.' : `Faltam ${faltam} itens para conferir.`); }
  const fechar = escolhidos => {
    const novas = ruins.filter(x => escolhidos.includes(x.k)).map(x => abrirDoItem(a, x));
    for (const x of ruins) { const b = cuidando(a, x); if (b && !novas.includes(b)) b.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: `Continua não conforme no checklist #${a.num}: ${x.obs}.`, publico: false }); }
    const resumo = ruins.length ? `${R.length} itens conferidos, ${ruins.length} não conforme${ruins.length > 1 ? 's' : ''}: ${ruins.map(x => `${x.texto} (${x.obs})`).join('; ')}.` : `${R.length} itens conferidos, tudo conforme.`;
    const prox = concluir(a, resumo, false);
    salvar(); fecharModal(); render(); feito(a, novas, prox);
  };
  if (!ruins.length) return fechar([]);
  abrirModal({ titulo: 'Abrir atividade para resolver?', corpo: `<p>${ruins.length === 1 ? 'Um item não está conforme.' : `${ruins.length} itens não estão conformes.`} Deixe marcado o que eu devo abrir. Cada atividade fica ligada a este checklist.</p>
    ${ruins.map(x => { const b = cuidando(a, x); return `<label class="chk ck-abrir"><input type="checkbox" value="${esc(x.k)}" ${b ? '' : 'checked'}><span><b>${esc(x.texto)}</b> · ${esc(x.obs)}${b ? `<br><span class="small muted">A #${b.num} já cuida disso. Anoto nela que continua.</span>` : ''}</span></label>`; }).join('')}`,
    rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn ok" id="btnFin">${ic('check', 17)} Finalizar</button>`,
    aoAbrir: bg => { $('#btnFin').onclick = () => fechar($$('.ck-abrir input:checked', bg).map(i => i.value)); } });
}
function abrirDoItem(a, x) {
  const local = checklist(a.checklistId)?.local || a.assunto;
  return criarAtividade({ condoId: a.condoId, tipo: 'Manutenção corretiva', categoria: a.categoria, assunto: `${x.texto}: ${x.obs} · ${local}`, prioridade: 'Normal', origem: 'Checklist', solicitante: 'Equipe', responsavel: a.responsavel, prazo: somaDias(hojeIso(), 7),
    descricao: `Visto no checklist #${a.num} (${a.assunto}), em ${fmt(hojeIso())}.\n${x.texto}: ${x.obs}.`, itens: x.itemId ? [x.itemId] : [], veioDe: { ativId: a.id, num: a.num, data: hojeIso(), item: x.k, checklistId: a.checklistId || '' } });
}
function feito(a, novas, prox) {
  const L = [...novas.map(n => `<li>Abri a <a href="#/atividade/${n.id}" data-fechar>#${n.num} ${esc(n.assunto)}</a></li>`), prox ? `<li>A próxima conferência é em ${fmt(prox.prazo)}.</li>` : ''].filter(Boolean);
  abrirModal({ titulo: 'Checklist feito', corpo: `<div class="row"><img src="img/sindi-resolvido.png" alt="Sindi comemorando" style="height:110px"><div style="flex:1;min-width:200px"><p><b>${esc(a.assunto)}</b><br>${esc(a.solucao)}</p>${L.length ? `<ul class="lista-predinho">${L.join('')}</ul>` : ''}</div></div>`, rodape: '<button class="btn pri" data-fechar>Fechar</button>' });
}
// na atividade que nasceu de um checklist: de onde veio e as fotos daquele dia
function cartaoOrigem(b) {
  if (!b.veioDe) return '';
  const a = ativ(b.veioDe.ativId); depois(() => carregarFotos());
  return `<div class="card mt"><div class="row"><h3 style="flex:1">Veio do checklist #${b.veioDe.num}, de ${fmt(b.veioDe.data)}</h3>${a ? `<button class="btn sm" data-go="#/atividade/${a.id}">Abrir checklist</button>` : ''}</div>${a ? fotosHtml(a, b.veioDe.item) || '<p class="small muted">Esse item ficou sem foto naquele dia.</p>' : '<p class="small muted">Esse checklist foi excluído.</p>'}</div>`;
}
