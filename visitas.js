// Visita do síndico: chegou, conferiu, fotografou, saiu. No fim, o relatório está pronto, com hora e fotos.
//
// Cada visita é um registro em db.visitas. Ao chegar, ela guarda o roteiro: o que vale olhar naquele dia.
// As respostas ficam em campos próprios, como nos checklists: ver_<item>, reg_<anotação> e foto_<arquivo>.
// O vistoriador também puxa um checklist do prédio: lista_<checklist> guarda a cópia dos itens, e cada item
// conferido fica em vl_<checklist>-<item>, com a hora. Corrigir deixa rastro: a marcação de antes fica em antes[] e o
// relatório mostra a correção. Cada área (grupo) tem a foto do local, guardada com o item vf_<checklist>-<área>.
// O checklist marcado como "da visita" entra sozinho na chegada, e os grupos dele são as áreas do prédio. Na visita,
// cada área abre com a observação (reg_ com lista e area) ou a tarefa, que já vira atividade; o checklist dela é opcional.
// No relatório, cada parte pode ficar de fora (v.fora).
const visita = id => db.visitas.find(v => v.id === id);
const minhaVisita = () => db.visitas.find(v => !v.saiuEm && v.autor === db.ui.userId && condo(v.condoId));
const horaDe = s => new Date(s).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
function duracao(v) { const m = Math.max(1, Math.round((new Date(v.saiuEm || Date.now()) - new Date(v.chegouEm)) / 60000)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; }
const anotacoes = v => Object.keys(v).filter(k => k.startsWith('reg_')).map(k => ({ k, ...v[k] })).sort((a, b) => a.em.localeCompare(b.em));
const vistos = v => v.roteiro.map(r => ({ ...r, k: 'ver_' + r.id, ...v['ver_' + r.id] }));
const nFotos = v => Object.keys(v).filter(k => k.startsWith('foto_')).length;
const listasDa = v => Object.keys(v).filter(k => k.startsWith('lista_')).map(k => ({ k, id: k.slice(6), ...v[k] }));
const itensDaLista = (v, l) => l.itens.map(i => ({ ...i, k: `vl_${l.id}-${i.id}`, ...v[`vl_${l.id}-${i.id}`] }));
const naoConformesDaVisita = v => listasDa(v).flatMap(l => itensDaLista(v, l).filter(x => x.sit === 'Não conforme' && !x.ativ).map(x => ({ ...x, t: `${x.texto}: ${x.obs} · ${l.nome}` })));
const itemNaVisita = (v, k) => listasDa(v).flatMap(l => itensDaLista(v, l)).find(x => x.k === k);
const chaveArea = g => semAcento(g).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'geral';
const fotoDoLocal = (l, g) => `vf_${l.id}-${chaveArea(g)}`;
const listaMexida = (v, l) => itensDaLista(v, l).some(x => x.sit || fotosDe(v, x.k).length) || gruposDe(l.itens).some(g => fotosDe(v, fotoDoLocal(l, g)).length);
const apagarFotos = (v, k) => { for (const f of fotosDe(v, k)) { delete v[f.k]; apagarArquivo(f.arquivoId); } };
// o nome que aparece na foto: o item ou a área
const rotuloNaVisita = (v, k) => { for (const l of listasDa(v)) { const i = itensDaLista(v, l).find(x => x.k === k); if (i) return i.texto; const g = gruposDe(l.itens).find(n => fotoDoLocal(l, n) === k); if (g !== undefined) return `Foto do local · ${g || l.nome}`; } return vistos(v).find(x => x.k === k)?.t || ''; };
// como ficou o item, com a hora; se foi corrigido, o que era antes
const quandoNa = (v, s) => iso(s) === iso(v.chegouEm) ? `às ${horaDe(s)}` : `em ${fmt(iso(s)).slice(0, 5)} às ${horaDe(s)}`;
const marcaHora = (v, x) => { const a = x.antes?.at(-1); return a ? `corrigido ${quandoNa(v, x.corrigidoEm)} (antes: ${a.sit.toLowerCase()} ${quandoNa(v, a.em)})` : x.em ? quandoNa(v, x.em) : ''; };
// os checklists que entram sozinhos em toda visita a este prédio
const listasDaVisita = cid => db.checklists.filter(k => k.visita && k.itens?.length && (!k.condoId || k.condoId === cid));
const porNaVisita = (v, ck) => { v['lista_' + ck.id] = { nome: ck.nome, itens: itensCopia(ck) }; };
const ultimaVisita = cid => db.visitas.filter(v => v.condoId === cid && v.saiuEm).sort((a, b) => b.chegouEm.localeCompare(a.chegouEm))[0];

// o que vale olhar hoje neste prédio. Assunto entre vizinhos não entra: o relatório vai para outras pessoas
function montarRoteiro(cid) {
  const ab = db.atividades.filter(a => a.condoId === cid && aberta(a) && !reservado(a));
  const motivo = a => a.checklist?.length ? 'checklist para fazer' : atrasada(a) ? 'atrasada ' + faltam(a.prazo) : ehPedido(a) && !respostaDe(a).em ? 'morador esperando resposta' : a.prazo && diasAte(a.prazo) <= 7 ? 'vence ' + faltam(a.prazo) : '';
  return [...ab.filter(a => motivo(a) && (!a.checklist?.length || a.prazo <= hojeIso())).sort((a, b) => (a.prazo || '9').localeCompare(b.prazo || '9')).map(a => ({ id: a.id, ativ: a.id, t: a.assunto, d: `#${a.num} · ${motivo(a)}` })),
    ...vencimentos(cid).filter(v => v.tipo === 'Obrigação legal' && v.perto && !v.ativ).map((v, i) => ({ id: 'v' + i, t: v.titulo, d: `${v.detalhe ? v.detalhe + ' · ' : ''}${v.falta < 0 ? 'venceu' : 'vence'} ${faltam(v.data)}` }))].slice(0, 15);
}
acoes.chegar = cid => {
  const atual = minhaVisita(); if (atual) { location.hash = '#/visita/' + atual.id; return toast(`Você já está em visita no ${nomeCondo(atual.condoId)}.`); }
  const comecar = condoId => { const v = { id: uid('v'), condoId, autor: db.ui.userId, chegouEm: new Date().toISOString(), saiuEm: '', recado: '', roteiro: montarRoteiro(condoId) }; listasDaVisita(condoId).forEach(ck => porNaVisita(v, ck)); db.visitas.unshift(v); salvar(); setTimeout(() => { location.hash = '#/visita/' + v.id; }); };
  cid = cid || db.ui.condo; if (cid) return comecar(cid);
  formulario({ titulo: 'Começar a visita', textoSalvar: 'Começar', campos: [{ k: 'condoId', rotulo: 'Em qual?', tipo: 'select', opcoes: optCondos, obrig: true }], aoSalvar: d => comecar(d.condoId) });
};

rotas.visitas = () => {
  const L = doCondo(db.visitas), agora = L.filter(v => !v.saiuEm), feitas = L.filter(v => v.saiuEm).sort((a, b) => b.chegouEm.localeCompare(a.chegouEm));
  return `<div class="row"><div><h1>Visitas</h1><p class="sub">Você olha o prédio. Eu monto o relatório.</p></div><span class="spacer"></span>${minhaVisita() ? '' : '<button class="btn pri" data-act="chegar">Começar a visita</button>'}</div>
  ${agora.map(v => `<div class="card chama mb row"><div style="flex:1"><b>${esc(nomeCondo(v.condoId))}</b><div class="small muted">${esc(nomeUser(v.autor))} chegou às ${horaDe(v.chegouEm)}${iso(v.chegouEm) === hojeIso() ? '' : ' de ' + fmt(iso(v.chegouEm))}</div></div><button class="btn pri" data-go="#/visita/${v.id}">${v.autor === db.ui.userId ? 'Continuar a visita' : 'Acompanhar'}</button></div>`).join('')}
  ${tabela([{ t: 'Prédio', f: v => `<b>${esc(nomeCondo(v.condoId))}</b><div class="small muted">${esc(nomeUser(v.autor))}</div>` }, { t: 'Dia', f: v => `<span class="nq">${fmt(iso(v.chegouEm))}</span><div class="small muted">${horaDe(v.chegouEm)} às ${horaDe(v.saiuEm)}</div>` }, { t: 'Tempo', f: duracao },
    { t: 'Conferidos', f: v => `${vistos(v).filter(x => x.sit).length} de ${v.roteiro.length}` }, { t: 'Fotos', f: nFotos }, { t: 'Atenção', f: v => { const n = [...vistos(v), ...anotacoes(v)].filter(x => x.sit === 'Atenção').length; return n ? tag(n, 'laranja') : '—'; } }], feitas, { busca: 'visita', vazio: 'Nenhuma visita ainda. Quando chegar no prédio, toque em “Começar a visita”.', attrs: v => `data-go="#/visita/${v.id}"` })}`;
};

rotas.visita = id => {
  const v = visita(id); if (!v || !condo(v.condoId)) return '<h1>Visita não encontrada</h1><p><a href="#/visitas">Ver todas as visitas</a></p>';
  depois(() => carregarFotos());
  return v.saiuEm ? relatorioVisita(v) : areaAberta?.arg.startsWith(v.id + '|') && areaDaVisita(areaAberta.arg).g !== undefined ? areaVista(v) : visitaAberta(v);
};
function visitaAberta(v) {
  const bt = (x, sit, t) => `<button class="btn sm ${x.sit === sit ? 'on' : ''}" data-act="${sit === 'Certo' ? 'visitaCerto' : 'visitaAtencao'}" data-arg="${v.id}|${x.k}" aria-pressed="${x.sit === sit}">${t}</button>`;
  const L = vistos(v), N = anotacoes(v).reverse(), lista = x => ativ(x.ativ)?.checklist?.length;
  return `<div class="etiqueta">Visita em andamento</div><h1>${esc(nomeCondo(v.condoId))}</h1><p class="sub">${esc(nomeUser(v.autor))} chegou às ${horaDe(v.chegouEm)}, há ${duracao(v)}.</p>
  <div class="row mb acoes-visita"><button class="btn pri" data-act="visitaFoto" data-arg="${v.id}">Tirar foto</button><button class="btn" data-act="visitaNota" data-arg="${v.id}">Anotar</button><button class="btn" data-act="visitaLista" data-arg="${v.id}">+ Checklist</button><span class="spacer"></span><button class="btn ok" data-act="visitaSair" data-arg="${v.id}">${ic('check', 17)} Terminar a visita</button></div>
  ${listasDa(v).length ? '' : `<section class="card chama mb"><h3>Este prédio ainda não tem as áreas</h3><p class="small muted" style="margin-top:0">${db.checklists.some(k => k.itens?.length && (!k.condoId || k.condoId === v.condoId)) ? 'Puxe um checklist do prédio. Para ele entrar sozinho nas próximas visitas, marque “É o checklist da visita” ao editar.' : 'Escolha as áreas do prédio uma vez. Depois elas aparecem sozinhas toda vez que alguém começar uma visita.'}</p>
    <div class="row">${db.checklists.some(k => k.itens?.length && (!k.condoId || k.condoId === v.condoId)) ? `<button class="btn pri" data-act="visitaLista" data-arg="${v.id}">Puxar um checklist</button>` : ''}<button class="btn" data-act="checklistDaVisita" data-arg="${v.id}">Escolher as áreas do prédio</button></div></section>`}
  ${areasHtml(v)}
  <section class="card mb"><h3>Para olhar hoje · ${L.filter(x => x.sit).length} de ${L.length}</h3>${L.length ? L.map(x => `<div class="ck-item"><div class="ck-texto"><b>${esc(x.t)}</b><div class="small muted">${esc(x.d)}</div>${x.obs ? `<div class="small">${esc(x.obs)}</div>` : ''}</div>
      <div class="ck-botoes">${lista(x) ? `<button class="btn sm" data-go="#/atividade/${x.ativ}">Fazer o checklist</button>` : ''}${bt(x, 'Certo', 'Está certo')}${bt(x, 'Atenção', 'Precisa de atenção')}<button class="btn sm" data-act="ckFoto" data-arg="${v.id}|${x.k}">+ Foto</button></div>${fotosHtml(v, x.k)}</div>`).join('') : '<p class="muted" style="margin:0">Nada pendente por aqui. Dê uma volta e me conte o que viu.</p>'}</section>
  <section class="card"><h3>O que você anotou</h3>${N.length ? N.map(x => notaVisita(v, x, true)).join('') : '<p class="muted" style="margin:0">Uma foto e uma frase já bastam.</p>'}</section>`;
}
// ---------- as áreas na visita ----------
let areaAberta = null; // { arg: visita|checklist|n.º da área, k: a anotação que está sendo escrita, texto, ck: mostra o checklist da área }
const notasDaArea = (v, l, g) => anotacoes(v).filter(n => n.lista === l.id && (n.area || '') === g);
const areasDaVisita = v => listasDa(v).flatMap(l => gruposDe(l.itens).map((g, gi) => ({ l, g, arg: `${v.id}|${l.id}|${gi}` })));
function situacaoArea(v, l, g) {
  const N = notasDaArea(v, l, g), I = itensDaLista(v, l).filter(x => (x.grupo || '') === g), horas = [...N, ...I, ...fotosDe(v, fotoDoLocal(l, g))].map(x => x.em).filter(Boolean).sort();
  const tarefas = [...N, ...I].filter(x => x.ativ).length;
  return { tarefas, problema: tarefas > 0 || I.some(x => x.sit === 'Não conforme'), visitada: horas.length > 0, ultima: horas.at(-1) };
}
// na visita aberta, as áreas do prédio em blocos: um toque abre a área
function areasHtml(v) {
  const A = areasDaVisita(v); if (!A.length) return '';
  const S = A.map(a => ({ ...a, s: situacaoArea(v, a.l, a.g) }));
  return `<section class="card mb"><div class="row"><h3 style="flex:1">Áreas do prédio</h3><span class="small muted nq">${S.filter(a => a.s.visitada).length} de ${A.length} visitadas</span></div>
    <p class="small muted" style="margin-top:0">Toque na área para anotar o que viu ou criar uma tarefa.</p>
    <div class="areas-grade">${S.map(({ l, g, arg, s }) => `<button class="area-bloco ${s.problema ? 'ruim' : s.visitada ? 'pronta' : ''}" data-act="abrirArea" data-arg="${arg}"><b>${esc(g || l.nome)}</b><span>${s.tarefas ? conta(s.tarefas, 'tarefa', 'tarefas') : s.problema ? 'Com problema' : s.visitada ? 'Visitada às ' + horaDe(s.ultima) : 'Ainda não'}</span></button>`).join('')}</div></section>`;
}
// a área aberta: a observação e os dois caminhos (salvar ou criar a tarefa). O checklist da área fica guardado num botão
function areaVista(v) {
  const { l, g, gi, I } = areaDaVisita(areaAberta.arg), k = areaAberta.k, N = notasDaArea(v, l, g).filter(n => n.k !== k).reverse(), arg = areaAberta.arg;
  return `<div class="row mb"><button class="btn sm" data-act="fecharArea">← Todas as áreas</button></div>
  <div class="etiqueta">${esc(nomeCondo(v.condoId))}</div><div class="row"><h1 style="flex:1">${esc(g || l.nome)}</h1><button class="btn icone" data-act="visitaEditarArea" data-arg="${arg}" aria-label="Editar a área">${ic('editar', 18)}</button><button class="btn icone" data-act="visitaTirarArea" data-arg="${arg}" aria-label="Tirar a área">${ic('lixo', 18)}</button></div>
  <section class="card mb"><label class="f"><span>Observação</span><textarea id="arTexto" data-chg="areaTexto" placeholder="O que você viu nesta área? Ex.: lâmpada queimada perto do elevador">${esc(areaAberta.texto || '')}</textarea></label>
    <div class="row"><button class="btn sm" data-act="ditar" data-arg="arTexto">${ic('microfone', 16)} Falar</button><button class="btn sm" data-act="areaFoto">${ic('camera', 16)} Tirar foto</button></div>${v[k] ? fotosHtml(v, k) : ''}
    <div class="row mt"><button class="btn" data-act="areaTarefa">Criar tarefa</button><button class="btn pri" data-act="areaSalvar">Salvar observação</button></div></section>
  ${N.length ? `<section class="card mb"><h3>Anotado nesta área</h3>${N.map(n => notaVisita(v, n, true)).join('')}</section>` : ''}
  ${I.length ? `<div class="row mb"><button class="btn sm" data-act="areaChecklist">${areaAberta.ck ? 'Esconder' : 'Ver'} o checklist da área · ${I.filter(x => x.sit).length} de ${I.length}</button></div>${areaAberta.ck ? cartaoArea(v, l, g, gi) : ''}` : ''}`;
}
acoes.abrirArea = arg => { areaAberta = { arg, k: 'reg_' + uid('r'), texto: '', ck: false }; render(); $('#content').scrollTop = 0; scrollTo(0, 0); };
acoes.fecharArea = () => { areaAberta = null; render(); };
acoes.areaTexto = (a, el) => { if (areaAberta) areaAberta.texto = el.value; };
acoes.areaChecklist = () => { areaAberta.ck = !areaAberta.ck; render(); };
// a foto entra na anotação que está sendo escrita; se a pessoa sair sem escrever, fica como foto da área
acoes.areaFoto = () => { const { v, l, g } = areaDaVisita(areaAberta.arg), k = areaAberta.k; areaAberta.texto = $('#arTexto').value;
  fotografar(v.id, k, () => { if (!v[k]) { v[k] = { texto: '', sit: '', em: new Date().toISOString(), lista: l.id, area: g }; salvar(); render(); } }); };
function guardarNotaArea(comTarefa) {
  const { v, l, g } = areaDaVisita(areaAberta.arg), k = areaAberta.k, texto = limpa($('#arTexto').value), lugar = g || l.nome;
  if (!texto) return toast(comTarefa ? 'Escreva o que precisa ser feito.' : 'Escreva o que você viu.');
  const n = v[k] = { ...(v[k] || {}), texto, sit: comTarefa ? 'Atenção' : '', em: v[k]?.em || new Date().toISOString(), lista: l.id, area: g };
  if (comTarefa) { const a = criarAtividade({ condoId: v.condoId, tipo: 'Manutenção corretiva', ...classificarVisita(texto, v.condoId), assunto: `${lugar}: ${texto}`, origem: 'Visita', solicitante: 'Equipe', responsavel: v.autor, prazo: somaDias(hojeIso(), 7), descricao: `Visto na visita de ${fmt(iso(v.chegouEm))}, em ${lugar}.`, visitaId: v.id, visitaItem: k });
    n.ativ = a.id; toast(`Pode deixar. Criei a tarefa #${a.num}.`); } else toast('Anotei.');
  areaAberta = null; salvar(); render();
}
acoes.areaSalvar = () => guardarNotaArea(false);
acoes.areaTarefa = () => guardarNotaArea(true);
// o checklist da área (opcional): um toque no quadradinho = conforme; "Problema" pede o que não está certo e abre a câmera
function cartaoArea(v, l, g, gi) {
  const A = itensDaLista(v, l).filter(x => (x.grupo || '') === g), k = fotoDoLocal(l, g), tem = fotosDe(v, k).length;
  const linha = x => { const semFoto = x.sit === 'Não conforme' && !fotosDe(v, x.k).length;
    return `<div class="ck-linha ${x.sit === 'Conforme' ? 'ok' : x.sit ? 'ruim' : ''}"><button class="caixa" ${x.sit ? 'disabled' : `data-act="visitaConforme" data-arg="${v.id}|${x.k}"`} aria-label="${x.sit ? esc(x.sit) : 'Marcar como conforme'}">${x.sit === 'Conforme' ? ic('check', 16) : x.sit ? '!' : ''}</button>
      <div class="ck-texto"><span>${esc(x.texto)}</span>${x.sit ? `<div class="small muted">${x.sit} ${marcaHora(v, x)}</div>` : ''}${x.obs ? `<div class="small">${esc(x.obs)}</div>` : ''}</div>
      <div class="ck-botoes">${x.sit ? `<button class="link" data-act="visitaCorrigir" data-arg="${v.id}|${x.k}">Corrigir</button>` : `<button class="btn sm" data-act="visitaNaoConforme" data-arg="${v.id}|${x.k}">Problema</button>`}<button class="btn sm ${semFoto ? 'pri' : ''}" data-act="ckFoto" data-arg="${v.id}|${x.k}">${semFoto ? 'Foto do problema' : '+ Foto'}</button></div>${fotosHtml(v, x.k)}</div>`; };
  return `<section class="card mb area-card"><p class="small muted" style="margin:0">Toque no quadradinho quando estiver conforme. Se tiver problema, toque em “Problema”.</p>
    ${A.map(linha).join('')}
    <div class="ck-linha foto-local"><span class="caixa vazia">${ic('camera', 15)}</span><div class="ck-texto"><span>Foto do local</span>${tem ? '' : '<div class="small muted">Ainda sem foto</div>'}</div><div class="ck-botoes"><button class="btn sm" data-act="ckFoto" data-arg="${v.id}|${k}">${tem ? '+ Foto' : 'Tirar a foto'}</button></div>${fotosHtml(v, k)}</div>
    ${A.some(x => !x.sit) ? `<div class="row mt"><button class="btn sm" data-act="visitaAreaConforme" data-arg="${v.id}|${l.id}|${gi}">${ic('check', 15)} Tudo conforme nesta área</button></div>` : ''}</section>`;
}
// os itens no relatório, em grupos como no checklist, com a foto de cada local
function itensConferidos(v, l) {
  const marca = x => x.sit ? `${tag(x.sit, x.sit === 'Conforme' ? 'verde' : 'laranja')} <span class="small muted">${marcaHora(v, x)}</span>` : tag('Não conferido');
  const local = g => { const k = fotoDoLocal(l, g); return fotosDe(v, k).length ? `<div class="ck-item foto-local"><div class="ck-texto"><b>Foto do local</b></div>${fotosHtml(v, k)}</div>` : ''; };
  return emGrupos(itensDaLista(v, l), x => `<div class="ck-item"><div class="ck-texto"><b>${esc(x.texto)}</b>${x.obs ? `<div class="small">${esc(x.obs)}</div>` : ''}${x.ativ && ativ(x.ativ) ? `<div class="small muted"><a href="#/atividade/${x.ativ}">#${ativ(x.ativ).num} ${esc(ativ(x.ativ).status)}</a></div>` : ''}</div>
    <div class="ck-marca">${marca(x)}${x.sit ? ` <button class="link no-print" data-act="visitaCorrigir" data-arg="${v.id}|${x.k}">Corrigir</button>` : ''}</div>${fotosHtml(v, x.k)}</div>`, (s, g) => s + local(g))
    + `<div class="row no-print mt"><button class="link" data-act="visitaTirarLista" data-arg="${v.id}|${l.k}">Excluir este checklist da visita</button></div>`;
}
acoes.visitaLista = id => {
  const v = visita(id), L = db.checklists.filter(k => (!k.condoId || k.condoId === v.condoId) && k.itens?.length && !v['lista_' + k.id]);
  if (!L.length) return toast(db.checklists.some(k => !k.condoId || k.condoId === v.condoId) ? 'Os checklists deste prédio já estão na visita.' : 'Este prédio ainda não tem checklist. Dá para criar em Checklists.');
  formulario({ titulo: 'Puxar um checklist', textoSalvar: 'Puxar', campos: [{ k: 'ck', rotulo: 'Qual?', tipo: 'select', semVazio: true, opcoes: L.map(k => ({ v: k.id, t: k.nome })) }],
    aoSalvar: d => porNaVisita(v, checklist(d.ck)) });
};
// monta o checklist da visita e já põe nesta visita
acoes.checklistDaVisita = id => { const v = visita(id); montarChecklist({ condoId: v.condoId, nome: 'Vistoria do prédio', visita: true }, ck => porNaVisita(v, ck)); };
acoes.visitaConforme = arg => { const [v, k] = naVisita(arg); if (v[k]?.sit) return; v[k] = { sit: 'Conforme', obs: '', em: new Date().toISOString() }; salvar(); render(); };
// o problema: o que não está certo e, no mesmo toque, a câmera para a foto
acoes.visitaNaoConforme = arg => { const [v, k] = naVisita(arg), i = itemNaVisita(v, k); if (!i || i.sit) return;
  formulario({ titulo: i.texto, campos: [{ k: 'obs', rotulo: 'O que não está certo?', tipo: 'textarea', obrig: true, dica: 'Ex.: duas cadeiras quebradas' }, { k: 'foto', rotulo: 'Tirar a foto do problema agora', tipo: 'check' }], valores: { foto: true }, textoSalvar: 'Marcar',
    aoSalvar: d => { v[k] = { sit: 'Não conforme', obs: limpa(d.obs), em: new Date().toISOString() }; if (d.foto) fotografar(v.id, k); } }); };
// corrigir deixa rastro: o que era antes fica guardado e aparece no relatório
acoes.visitaCorrigir = arg => { const [v, k] = naVisita(arg), i = itemNaVisita(v, k); if (!i?.sit) return;
  formulario({ titulo: 'Corrigir: ' + i.texto, campos: [{ k: 'sit', rotulo: 'Como está?', tipo: 'opcao', opcoes: ['Conforme', 'Não conforme'] }, { k: 'obs', rotulo: 'O que não está certo? (só se não estiver conforme)', tipo: 'textarea' }], valores: { sit: i.sit, obs: i.obs }, textoSalvar: 'Corrigir',
    aoSalvar: d => { const obs = d.sit === 'Conforme' ? '' : limpa(d.obs); if (d.sit === 'Não conforme' && !obs) { toast('Diga o que não está certo.'); return false; }
      if (d.sit === i.sit && obs === (i.obs || '')) return;
      const { sit, obs: antes, em, corrigidoEm, ...resto } = v[k]; v[k] = { ...resto, sit: d.sit, obs, em, corrigidoEm: new Date().toISOString(), antes: [...(v[k].antes || []), { sit, obs: antes, em: corrigidoEm || em }] }; } }); };
const marcarConforme = (v, F) => { const em = new Date().toISOString(); F.forEach(x => { v[x.k] = { sit: 'Conforme', obs: '', em }; }); };
// a área da visita: v|checklist|n.º da área
const areaDaVisita = arg => { const [v, resto] = naVisita(arg), [lid, gi] = resto.split('|'), lk = 'lista_' + lid, l = { id: lid, k: lk, ...v[lk] }, g = l.itens ? gruposDe(l.itens)[gi] : undefined;
  return { v, l, g, gi: Number(gi), I: l.itens ? itensDaLista(v, l).filter(x => (x.grupo || '') === g) : [], ck: checklist(lid) }; };
acoes.visitaAreaConforme = arg => { const { v, l, g, I } = areaDaVisita(arg), F = I.filter(x => !x.sit);
  confirmar(`Marcar ${F.length === 1 ? 'o item que falta' : `os ${F.length} itens que faltam`} em ${g || l.nome} como conforme, com a hora de agora?`, () => marcarConforme(v, F), 'Marcar'); };
// editar a área: muda nesta visita (o que já foi marcado fica) e, se quiser, no checklist do prédio
acoes.visitaEditarArea = arg => { const { v, l, g, I, ck } = areaDaVisita(arg);
  formulario({ titulo: 'Editar a área', campos: [...(g ? [{ k: 'nome', rotulo: 'Nome da área', obrig: true }] : []), { k: 'itens', rotulo: 'O que olhar, um por linha', tipo: 'textarea', dica: 'O que já foi marcado nesta visita fica.' }, ...(ck ? [{ k: 'tambem', rotulo: 'Mudar também no checklist do prédio, para as próximas visitas', tipo: 'check' }] : [])],
    valores: { nome: g, itens: I.map(x => x.texto).join('\n'), tambem: true },
    aoSalvar: d => { const nome = g ? limpa(d.nome) : '', linhas = [...new Set(d.itens.split('\n').map(limpa).filter(Boolean))], marcados = I.filter(x => x.sit || fotosDe(v, x.k).length);
      if (!linhas.length && !marcados.length) { toast('Para tirar a área, use a lixeira.'); return false; }
      const novos = itens => linhas.map(t => { const ja = itens.find(i => (i.grupo || '') === g && semAcento(i.texto) === semAcento(t)); return { ...(ja || { id: uid('t') }), texto: t, grupo: nome }; });
      const emLugar = (itens, N) => { const p = itens.findIndex(i => (i.grupo || '') === g), R = itens.filter(i => (i.grupo || '') !== g); R.splice(p < 0 ? R.length : p, 0, ...N); return R; };
      const naVisitaNova = novos(l.itens); marcados.filter(x => !naVisitaNova.some(n => n.id === x.id)).forEach(x => naVisitaNova.push({ id: x.id, texto: x.texto, grupo: nome }));
      v[l.k].itens = emLugar(l.itens, naVisitaNova);
      if (nome !== g) { for (const f of fotosDe(v, fotoDoLocal(l, g))) v[f.k].item = fotoDoLocal(l, nome); notasDaArea(v, l, g).forEach(n => { v[n.k].area = nome; }); }
      if (d.tambem && ck) ck.itens = emLugar(ck.itens, novos(ck.itens)); } }); };
// tirar a área: desta visita e, se quiser, do checklist do prédio. O que foi marcado nela e as fotos saem junto
acoes.visitaTirarArea = arg => { const { v, l, g, I, ck } = areaDaVisita(arg), mexida = I.some(x => x.sit || fotosDe(v, x.k).length) || fotosDe(v, fotoDoLocal(l, g)).length;
  const doPredio = ck && ck.itens.some(i => (i.grupo || '') !== g);
  const tirar = tambem => { I.forEach(x => { apagarFotos(v, x.k); delete v[x.k]; }); apagarFotos(v, fotoDoLocal(l, g));
    v[l.k].itens = l.itens.filter(i => (i.grupo || '') !== g); if (!v[l.k].itens.length) delete v[l.k];
    if (tambem) ck.itens = ck.itens.filter(i => (i.grupo || '') !== g); areaAberta = null; salvar(); fecharModal(); render(); };
  abrirModal({ titulo: `Tirar ${g || l.nome}`, corpo: `<p>${mexida ? 'O que já foi marcado nesta área e as fotos saem junto.' : 'A área sai desta visita.'}</p>`,
    rodape: `<button class="btn" data-fechar>Cancelar</button>${doPredio ? '<button class="btn" id="taPredio">Tirar também do checklist do prédio</button>' : ''}<button class="btn pri" id="taVisita">Tirar desta visita</button>`,
    aoAbrir: () => { $('#taVisita').onclick = () => tirar(false); if (doPredio) $('#taPredio').onclick = () => tirar(true); } }); };
acoes.visitaTirarLista = arg => { const [v, lk] = naVisita(arg), l = { id: lk.slice(6), ...v[lk] };
  confirmar(`Tirar o checklist ${l.nome} da visita?${listaMexida(v, l) ? ' O que já foi marcado nele e as fotos saem junto.' : ''}`, () => {
    itensDaLista(v, l).forEach(x => { apagarFotos(v, x.k); delete v[x.k]; }); gruposDe(l.itens).forEach(g => apagarFotos(v, fotoDoLocal(l, g))); delete v[lk]; }, 'Tirar'); };

const notaVisita = (v, x, mexe) => `<div class="ck-item"><div class="ck-texto"><b>${esc(x.texto || 'Foto')}</b> ${x.sit ? tag('Precisa de atenção', 'laranja') : ''}<div class="small muted">${x.lista ? esc(x.area || v['lista_' + x.lista]?.nome || '') + ' · ' : ''}${horaDe(x.em)}${x.ativ && ativ(x.ativ) ? ` · <a href="#/atividade/${x.ativ}">#${ativ(x.ativ).num} ${esc(ativ(x.ativ).status)}</a>` : ''}</div></div>${mexe ? `<div class="ck-botoes"><button class="btn sm" data-act="visitaNota" data-arg="${v.id}|${x.k}">Editar</button></div>` : ''}${fotosHtml(v, x.k)}</div>`;
const naVisita = arg => { const i = arg.indexOf('|'); return [visita(i < 0 ? arg : arg.slice(0, i)), i < 0 ? '' : arg.slice(i + 1)]; };
acoes.visitaCerto = arg => { const [v, k] = naVisita(arg); v[k] = v[k]?.sit === 'Certo' ? { sit: '' } : { sit: 'Certo', obs: '', em: new Date().toISOString() }; salvar(); render(); };
acoes.visitaAtencao = arg => { const [v, k] = naVisita(arg); formulario({ titulo: vistos(v).find(x => x.k === k).t, campos: [{ k: 'obs', rotulo: 'O que você viu?', tipo: 'textarea', obrig: true, dica: 'Ex.: o vazamento aumentou' }], valores: v[k], aoSalvar: d => { v[k] = { sit: 'Atenção', obs: limpa(d.obs), em: new Date().toISOString() }; } }); };
// a foto entra na hora, com o horário certo; a frase vem depois
acoes.visitaFoto = id => anexar(ref => { const v = visita(id); if (!v) return; const k = 'reg_' + uid('r'); v[k] = { texto: '', sit: '', em: new Date().toISOString() }; v['foto_' + ref.arquivoId] = { ...ref, item: k }; toast('Foto guardada.'); setTimeout(() => acoes.visitaNota(id + '|' + k), 60); }, true);
acoes.visitaNota = arg => {
  const [v, k] = naVisita(arg), x = v[k] || {};
  abrirModal({ titulo: k ? 'O que é isso?' : 'Anotar', corpo: `${k ? fotosHtml(v, k) : ''}<label class="f"><span>O que você viu</span><textarea id="vsTexto" placeholder="Ex.: lâmpada queimada no hall do 3º andar">${esc(x.texto || '')}</textarea></label><button type="button" class="btn sm" data-act="ditar" data-arg="vsTexto">${ic('microfone', 16)} Falar</button>
    <label class="chk mt"><input type="checkbox" id="vsAtencao" ${x.sit ? 'checked' : ''}> Precisa de atenção</label>`,
    rodape: `${k ? '<button class="btn danger" id="vsTirar">Tirar</button>' : ''}<button class="btn" data-fechar>${k ? 'Deixar só a foto' : 'Cancelar'}</button><button class="btn pri" id="btnSalvar">Salvar</button>`,
    aoAbrir: bg => {
      carregarFotos(bg);
      const pronto = () => { salvar(); fecharModal(); render(); };
      $('#btnSalvar').onclick = () => { const texto = limpa($('#vsTexto').value); if (!texto) return toast('Me conta o que você viu.'); v[k || 'reg_' + uid('r')] = { ...x, texto, sit: $('#vsAtencao').checked ? 'Atenção' : '', em: x.em || new Date().toISOString() }; pronto(); };
      if (k) $('#vsTirar').onclick = () => { for (const f of fotosDe(v, k)) { delete v[f.k]; apagarArquivo(f.arquivoId); } delete v[k]; pronto(); };
    } });
};
acoes.visitaSair = id => {
  const v = visita(id), L = vistos(v), ruins = [...L, ...anotacoes(v)].filter(x => x.sit === 'Atenção' && !x.ativ).map(x => ({ ...x, t: x.t ? `${x.t}: ${x.obs}` : x.texto })).concat(naoConformesDaVisita(v)), falta = L.filter(x => !x.sit).length, semVisita = areasDaVisita(v).filter(a => !situacaoArea(v, a.l, a.g).visitada);
  // esqueceu de terminar: a hora da saída é perguntada, e o relatório diz que foi informada depois
  const ultima = [v.chegouEm, ...[...L, ...anotacoes(v), ...listasDa(v).flatMap(l => itensDaLista(v, l)), ...Object.values(v).filter(f => f?.arquivoId)].map(x => x.em).filter(Boolean)].sort().at(-1), esqueceu = Date.now() - new Date(ultima) > 3 * 3600000;
  const local = s => { const d = new Date(s); return `${iso(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  abrirModal({ titulo: 'Terminar a visita', corpo: `${semVisita.length ? `<p>${semVisita.length === 1 ? 'Uma área ficou' : `${semVisita.length} áreas ficaram`} sem visita: ${esc(semVisita.map(a => a.g || a.l.nome).join(', '))}.</p>` : ''}${falta ? `<p>${conta(falta, 'item ficou', 'itens ficaram')} sem conferir. No relatório, ${falta === 1 ? 'ele aparece' : 'eles aparecem'} como “ficou para a próxima”.</p>` : ''}
    ${esqueceu ? `<label class="f"><span>A que horas você saiu?</span><input type="datetime-local" id="vsSaida" value="${local(ultima)}" min="${local(v.chegouEm)}" max="${local(Date.now())}"></label>` : ''}
    ${ruins.length ? `<p>Deixe marcado o que eu devo abrir como atividade:</p>${ruins.map(x => `<label class="chk ck-abrir"><input type="checkbox" value="${esc(x.k)}" checked><span>${esc(x.t)}</span></label>`).join('')}` : ''}
    <label class="f mt"><span>Recado para o relatório (opcional)</span><textarea id="vsRecado" placeholder="Ex.: prédio limpo, portaria em ordem"></textarea></label>`,
    rodape: `<button class="btn" data-fechar>Voltar</button><button class="btn ok" id="btnFin">${ic('check', 17)} Terminar</button>`,
    aoAbrir: bg => { $('#btnFin').onclick = () => {
      const saida = esqueceu ? new Date($('#vsSaida').value) : new Date(); if (!(saida >= new Date(v.chegouEm)) || saida > Date.now() + 60000) return toast('Essa hora não fecha com a chegada. Confere?');
      const abrir = $$('.ck-abrir input:checked', bg).map(i => i.value), dia = fmt(iso(v.chegouEm));
      for (const x of ruins) if (abrir.includes(x.k)) { const a = criarAtividade({ condoId: v.condoId, tipo: 'Manutenção corretiva', ...classificarVisita(x.t, v.condoId), assunto: x.t, origem: 'Visita', solicitante: 'Equipe', responsavel: v.autor, prazo: somaDias(hojeIso(), 7), descricao: `Visto na visita de ${dia}.`, visitaId: v.id, visitaItem: x.k }); v[x.k] = { ...v[x.k], ativ: a.id }; }
      for (const x of L) if (x.sit && x.ativ && ativ(x.ativ)) ativ(x.ativ).acompanhamentos.push({ data: hojeIso(), autor: v.autor, texto: `Visto na visita de ${dia}: ${x.sit === 'Certo' ? 'está certo' : x.obs}.`, publico: false });
      Object.assign(v, { saiuEm: saida.toISOString(), saidaDepois: esqueceu, recado: $('#vsRecado').value.trim() });
      salvar(); fecharModal(); render(); $('#content').scrollTop = 0; toast('Pode deixar. O relatório da visita está pronto.');
    }; } });
};
const classificarVisita = (texto, cid) => { const c = classificar(texto, cid); return { categoria: c.categoria, prioridade: c.prioridade }; };

// ---------- relatório ----------
function partesDaVisita(v) {
  const L = vistos(v), N = anotacoes(v);
  return { feitos: L.filter(x => x.sit), ficou: L.filter(x => !x.sit), N, novas: [...L, ...N, ...listasDa(v).flatMap(l => itensDaLista(v, l))].filter(x => x.ativ && ativ(x.ativ)?.visitaId === v.id).map(x => ativ(x.ativ)) };
}
const rodapeVisita = v => v.saidaDepois ? 'A hora da chegada foi marcada na hora. A da saída foi informada depois.' : 'Os horários foram marcados na hora, pelo aparelho de quem visitou.';
function relatorioVisita(v) {
  const c = condo(v.condoId), P = partesDaVisita(v), info = (t, x) => `<div><b>${t}</b>${x}</div>`, fora = new Set(v.fora || []);
  // cada parte pode ficar de fora do relatório: na tela ela fica apagada, na impressão e no texto copiado some
  const caixa = (s, t, corpo) => corpo ? `<section class="card mb parte ${fora.has(s) ? 'fora' : ''}"><div class="row"><h3 style="flex:1">${t}</h3><label class="chk no-print entra"><input type="checkbox" data-chg="visitaParte" data-arg="${v.id}|${s}" ${fora.has(s) ? '' : 'checked'}> No relatório</label></div>${corpo}</section>` : '';
  return `<div class="row no-print mb"><button class="btn sm" data-go="#/visitas">← Visitas</button><span class="spacer"></span><button class="btn" data-act="copiarVisita" data-arg="${v.id}">Copiar em texto</button><button class="btn pri" data-act="imprimirResumo">Imprimir ou salvar em PDF</button>${menuMais([`<button data-act="excluirVisita" data-arg="${v.id}">Excluir a visita</button>`])}</div>
  <article class="resumo"><div class="row">${c.logo ? `<img src="${esc(c.logo)}" alt="" class="logo-resumo">` : ''}<div><div class="etiqueta">${esc(c.nome)}</div><h1>Visita de ${fmt(iso(v.chegouEm))}</h1></div></div>
    <div class="info mb quatro">${info('Chegada', horaDe(v.chegouEm))}${info('Saída', horaDe(v.saiuEm))}${info('Tempo no prédio', duracao(v))}${info('Quem foi', esc(nomeUser(v.autor)))}</div>
    ${caixa('recado', 'Recado', v.recado && `<p style="white-space:pre-wrap;margin:0">${esc(v.recado)}</p>`)}
    ${caixa('conferido', 'O que foi conferido', P.feitos.map(x => `<div class="ck-item"><div class="ck-texto"><b>${esc(x.t)}</b> ${tag(x.sit === 'Certo' ? 'Está certo' : 'Precisa de atenção', x.sit === 'Certo' ? 'verde' : 'laranja')}${x.obs ? `<div class="small">${esc(x.obs)}</div>` : ''}<div class="small muted">${horaDe(x.em)}</div></div>${fotosHtml(v, x.k)}</div>`).join(''))}
    ${listasDa(v).filter(l => itensDaLista(v, l).some(x => x.sit)).map(l => { const I = itensDaLista(v, l); return caixa(l.k, `${esc(l.nome)} · ${I.filter(x => x.sit === 'Conforme').length} de ${I.length} conforme`, itensConferidos(v, l)); }).join('')}
    ${caixa('anotado', 'O que foi anotado', P.N.map(x => notaVisita(v, x)).join(''))}
    ${caixa('atividades', 'Atividades abertas a partir da visita', P.novas.map(a => `<div class="fileira row"><div><b>${esc(a.assunto)}</b><div class="small muted">#${a.num} · ${esc(a.status)}</div></div><span class="nq">até ${fmt(a.prazo).slice(0, 5)}</span></div>`).join(''))}
    ${caixa('ficou', 'Ficou para a próxima', P.ficou.map(x => `<div class="fileira"><b>${esc(x.t)}</b><div class="small muted">${esc(x.d)}</div></div>`).join(''))}
    <p class="small muted">${rodapeVisita(v)}</p></article>`;
}
acoes.copiarVisita = id => {
  const v = visita(id), P = partesDaVisita(v), fora = new Set(v.fora || []), bloco = (s, t, L) => !fora.has(s) && L.length && `*${t}*\n${L.map(x => '• ' + x).join('\n')}`;
  copiar([`*Visita · ${nomeCondo(v.condoId)} · ${fmt(iso(v.chegouEm))}*`, `${nomeUser(v.autor)}, das ${horaDe(v.chegouEm)} às ${horaDe(v.saiuEm)} (${duracao(v)})`, !fora.has('recado') && v.recado,
    bloco('conferido', 'O que foi conferido', P.feitos.map(x => `${x.t}: ${x.sit === 'Certo' ? 'está certo' : x.obs}`)), ...listasDa(v).map(l => bloco(l.k, l.nome, itensDaLista(v, l).filter(x => x.sit).map(x => `${x.texto}: ${x.sit.toLowerCase()} ${marcaHora(v, x)}${x.obs ? ` (${x.obs})` : ''}`))),
    bloco('anotado', 'O que foi anotado', P.N.map(x => `${horaDe(x.em)} ${x.area ? x.area + ': ' : ''}${x.texto || 'foto'}`)), bloco('atividades', 'Atividades abertas', P.novas.map(a => `#${a.num} ${a.assunto}`)), bloco('ficou', 'Ficou para a próxima', P.ficou.map(x => x.t)),
    nFotos(v) && `${conta(nFotos(v), 'foto', 'fotos')} no relatório em PDF.`].filter(Boolean).join('\n\n'), 'Relatório copiado. Agora é só colar.');
};
acoes.visitaParte = (arg, el) => { const [v, s] = naVisita(arg); v.fora = el.checked ? (v.fora || []).filter(x => x !== s) : [...new Set([...(v.fora || []), s])]; salvar(); render(); };
acoes.excluirVisita = id => { const v = visita(id); db.visitas = db.visitas.filter(x => x !== v); salvar(); location.hash = '#/visitas'; toast('Visita excluída. As atividades que nasceram dela continuam.', { desfazer: () => { db.visitas.unshift(v); } }); };
// na atividade que nasceu da visita: as fotos daquele dia
function cartaoVisita(a) {
  const v = a.visitaId && visita(a.visitaId); if (!v) return '';
  depois(() => carregarFotos());
  return `<div class="card mt"><div class="row"><h3 style="flex:1">Veio da visita de ${fmt(iso(v.chegouEm))}</h3><button class="btn sm" data-go="#/visita/${v.id}">Abrir a visita</button></div>${fotosHtml(v, a.visitaItem)}</div>`;
}
// com uma visita aberta, qualquer outra tela mostra o caminho de volta
function faixaVisita(rota) {
  const v = rota !== 'visita' && minhaVisita(); if (!v) return;
  $('#content').insertAdjacentHTML('afterbegin', `<a class="volta-visita no-print" href="#/visita/${v.id}">${ic('visita', 22)}<span>Visita em andamento no <b>${esc(nomeCondo(v.condoId))}</b></span><span class="nq">Voltar</span></a>`);
}
