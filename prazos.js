// Prazos: o que cada equipamento exige e de onde vem o prazo, e tudo o que vence num lugar só.

// ================= PRAZOS DE MANUTENÇÃO =================
// Cada prazo leva um selo. "A confirmar" quer dizer que não achei a regra: quem decide é o responsável técnico.
const SELOS = {
  Norma: ['azul', 'Regra oficial ou técnica que vale no país todo.'],
  'Lei local': ['azul', 'Muda de cidade para cidade ou de estado para estado.'],
  'Boa prática': ['verde', 'Costume do mercado e do contrato. Não achei lei que obrigue este prazo.'],
  'A confirmar': ['laranja', 'Ainda não achei a regra. Confirme com o responsável técnico ou com o manual do fabricante.'],
};
const PORTARIA_EXT = 'Portaria Inmetro 58/2022';
const NORMAS = { // por categoria de equipamento. A primeira obrigação é a principal
  Extintor: [{ id: 'manut', nome: 'Inspeção e manutenção dos extintores', meses: 12, selo: 'Norma', fonte: PORTARIA_EXT + ': 12 meses, ou 6 nos de CO₂', para: i => /co2|co₂|carbon/.test(semAcento(i.nome)) ? 6 : 12 },
    { id: 'pressao', nome: 'Teste de pressão dos extintores', meses: 60, selo: 'Norma', fonte: PORTARIA_EXT + ': no máximo 5 anos' }],
  Elevador: [{ id: 'manut', nome: 'Manutenção preventiva do elevador', meses: 1, selo: 'Boa prática', fonte: 'Contrato de manutenção. Algumas cidades pedem também um relatório anual' }],
  'Caixa d’água': [{ id: 'manut', nome: 'Limpeza e desinfecção da caixa d’água', meses: 6, selo: 'Lei local', fonte: 'São Paulo pede a cada 6 meses; o Rio Grande do Sul, uma vez por ano' }],
  'Para-raios (SPDA)': [{ id: 'manut', nome: 'Inspeção do para-raios', meses: 12, selo: 'A confirmar', fonte: 'NBR 5419: conferir o prazo na versão atual' }],
  Gerador: [{ id: 'manut', nome: 'Teste e manutenção do gerador', meses: 1, selo: 'A confirmar' }],
  Bomba: [{ id: 'manut', nome: 'Revisão das bombas', meses: 6, selo: 'A confirmar' }],
  Hidrante: [{ id: 'manut', nome: 'Teste de mangueiras e hidrantes', meses: 12, selo: 'Boa prática', fonte: 'Orientação da Prefeitura do Rio: teste anual das mangueiras' }],
  'Portão automático': [{ id: 'manut', nome: 'Revisão do portão', meses: 3, selo: 'A confirmar' }],
  'Iluminação de emergência': [{ id: 'manut', nome: 'Teste das luminárias de emergência', meses: 1, selo: 'A confirmar' }],
  Piscina: [{ id: 'manut', nome: 'Análise da água da piscina', meses: 1, selo: 'A confirmar' }],
  Playground: [{ id: 'manut', nome: 'Inspeção de segurança dos brinquedos', meses: 6, selo: 'A confirmar' }],
  Outro: [],
};
const PASSOS = Object.fromEntries(Object.entries(PASSO_MESES).map(([nome, m]) => [m, nome])); // 12 → 'Anual'
const cadaQuanto = m => ({ 0: 'Não se aplica aqui', 1: 'todo mês', 12: 'todo ano' }[m] || (m % 12 ? `a cada ${m} meses` : `a cada ${m / 12} anos`));

// o que se sabe de uma obrigação (última vez, atividade na agenda, comprovante). A principal fica no próprio item;
// as outras, em item.outras[id], com os mesmos nomes de campo
const doItem = (i, o) => o.id === 'manut' ? i : i.outras?.[o.id] || {};
const mudarDoItem = (i, o, d) => { if (o.id === 'manut') Object.assign(i, d); else i.outras = { ...i.outras, [o.id]: { ...i.outras?.[o.id], ...d } }; };
// o prazo de referência, ou o que a equipe definiu para este prédio
const chavePrazo = (i, o) => `${i.categoria}.${o.id}${o.para && o.para(i) !== o.meses ? '.' + o.para(i) : ''}`;
const referencia = (i, o) => o.para ? o.para(i) : o.meses;
const mesesDe = (cid, i, o) => lerInv(cid).prazos?.[chavePrazo(i, o)] ?? referencia(i, o);
const naAgenda = st => { const a = st.atividadeId && ativ(st.atividadeId); return a && aberta(a) ? a : null; };
// todas as obrigações dos itens de um prédio, com a próxima data
function obrigacoes(cid) {
  return lerInv(cid).itens.flatMap(i => (NORMAS[i.categoria] || []).map(o => {
    const st = doItem(i, o), meses = mesesDe(cid, i, o), a = naAgenda(st);
    return { cid, i, o, st, meses, a, prox: a?.prazo || (meses && st.ultimaManut ? somaMeses(st.ultimaManut, meses) : '') };
  }));
}
const valem = cid => obrigacoes(cid).filter(x => x.meses > 0);
const argObrig = x => `${x.cid}|${x.i.id}|${x.o.id}`;
const acharObrig = arg => { const [cid, item, ob] = arg.split('|'); return obrigacoes(cid).find(x => x.i.id === item && x.o.id === ob); };
const selo = o => `<span title="${esc(SELOS[o.selo][1])}">${tag(o.selo, SELOS[o.selo][0])}</span>`;

// a lista que aparece no inventário do prédio
function tabelaObrigacoes(cid) {
  return tabela([{ t: 'Obrigação', f: x => `<b>${esc(x.o.nome)}</b><div class="small muted">${esc(x.i.nome)}</div>` },
    { t: 'De onde vem', f: x => `${selo(x.o)}${x.o.fonte ? `<div class="small muted">${esc(x.o.fonte)}</div>` : ''}` },
    { t: 'Prazo aqui', f: x => `${cadaQuanto(x.meses)}${x.meses !== referencia(x.i, x.o) ? `<div class="small muted">mudado para este prédio</div>` : ''}` },
    { t: 'Próxima', f: x => !x.meses ? '—' : x.prox ? `<span class="${diasAte(x.prox) < 0 ? 'tag vermelho' : ''}">${fmt(x.prox)}</span>` : '<span class="muted">falta a última data</span>' },
    { t: '', f: x => !x.meses ? '' : x.a ? `<a href="#/atividade/${x.a.id}">na agenda</a>` : `<button class="btn sm" data-act="agendarItem" data-arg="${argObrig(x)}">Agendar</button>` }],
  obrigacoes(cid), { attrs: x => `data-act="editObrig" data-arg="${argObrig(x)}"` });
}
// prazo, última vez e comprovante de uma obrigação
acoes.editObrig = arg => {
  const x = acharObrig(arg); if (!x) return;
  const ref = referencia(x.i, x.o), opcoes = [...new Set([ref, ...Object.keys(PASSOS).map(Number)])].sort((a, b) => a - b).map(m => ({ v: m, t: cadaQuanto(m) }));
  formulario({ titulo: x.o.nome, campos: [
    { k: 'origem', desenhar: () => `<div class="card small mb">${selo(x.o)} <b>${esc(x.i.nome)}</b>. Prazo de referência: ${cadaQuanto(ref)}.${x.o.fonte ? ` ${esc(x.o.fonte)}.` : ''}<br><span class="muted">${esc(SELOS[x.o.selo][1])}</span></div>`, ler: () => '' },
    { k: 'ultimaManut', rotulo: 'Quando foi feita pela última vez', tipo: 'date' },
    { k: 'meses', rotulo: 'Prazo neste prédio', tipo: 'select', semVazio: true, opcoes: [...opcoes, { v: 0, t: cadaQuanto(0) }], nota: 'Vale para todos os itens iguais deste condomínio.' },
    { k: 'comprovante', rotulo: 'Comprovante (laudo, certificado ou nota)', tipo: 'arquivo', aceita: TIPOS_ARQUIVO.join(','), nota: x.st.arquivoId ? `Já tem: ${x.st.arquivo}. Escolha outro só para trocar.` : 'PDF ou foto, até 10 MB.' }],
  valores: { ultimaManut: x.st.ultimaManut || '', meses: x.meses },
  aoSalvar: d => {
    const problema = d.comprovante && problemaNoArquivo(d.comprovante); if (problema) { toast(problema); return false; }
    const I = inv(x.cid), meses = Number(d.meses), k = chavePrazo(x.i, x.o), item = I.itens.find(i => i.id === x.i.id);
    I.prazos = { ...I.prazos, [k]: meses }; if (meses === ref) delete I.prazos[k];
    mudarDoItem(item, x.o, { ultimaManut: d.ultimaManut });
    if (meses !== x.meses) for (const y of obrigacoes(x.cid)) if (y.a && y.i.categoria === x.i.categoria && y.o.id === x.o.id) repetirA(y.a, y.meses); // o que já está na agenda segue o prazo novo
    if (d.comprovante) guardarArquivo(d.comprovante, comprovanteDe(x));
  } });
};
function repetirA(a, meses) {
  a.recorrencia = PASSOS[meses] || 'Não se repete';
  if (a.recorrencia === 'Não se repete') { delete db.series[a.serieId]; delete a.serieId; } else { a.serieId = a.serieId || a.id; db.series[a.serieId] = modeloSerie(a); }
}
const comprovanteDe = x => ref => { const item = inv(x.cid).itens.find(i => i.id === x.i.id); if (!item) return apagarArquivo(ref.arquivoId); const velho = doItem(item, x.o).arquivoId; mudarDoItem(item, x.o, ref); apagarArquivo(velho); toast('Comprovante guardado.'); };
acoes.anexarObrig = arg => anexar(comprovanteDe(acharObrig(arg)));
acoes.abrirObrig = arg => abrirArquivo(acharObrig(arg).st);

function agendar(x) {
  const prazo = x.prox || somaDias(hojeIso(), 7);
  const a = criarAtividade({ condoId: x.cid, tipo: 'Manutenção obrigatória', categoria: { Extintor: 'Incêndio', Hidrante: 'Incêndio', Elevador: 'Elevadores', Bomba: 'Hidráulica', 'Caixa d’água': 'Limpeza' }[x.i.categoria] || 'Geral',
    assunto: `${x.o.nome} · ${x.i.nome}`, prioridade: diasAte(prazo) < 0 ? 'Alta' : 'Normal', origem: 'Inventário', responsavel: db.ui.userId, fornecedorId: x.i.fornecedorId || '', prazo, abertura: hojeIso(),
    recorrencia: PASSOS[x.meses] || 'Não se repete', itens: [x.i.id], obrig: x.o.id });
  mudarDoItem(inv(x.cid).itens.find(i => i.id === x.i.id), x.o, { atividadeId: a.id });
}
acoes.agendarItem = arg => { agendar(acharObrig(arg)); salvar(); render(); toast('Pronto, agendei a manutenção.'); };
acoes.agendarTodos = cid => { const L = valem(cid).filter(x => !x.a); L.forEach(agendar); salvar(); render(); toast(`${L.length} manutenções agendadas`); };
// terminou uma manutenção que nasceu do inventário: o item guarda a data e passa a apontar para a próxima
function manutencaoFeita(a, proxima) {
  if (a.origem !== 'Inventário' && !a.obrig) return;
  for (const i of lerInv(a.condoId).itens.filter(i => (a.itens || []).includes(i.id))) {
    const o = (NORMAS[i.categoria] || []).find(o => o.id === (a.obrig || 'manut'));
    if (o) mudarDoItem(i, o, { ultimaManut: a.fechamento, atividadeId: proxima ? proxima.id : '' });
  }
}

// ================= VENCIMENTOS =================
// com quantos dias de antecedência eu aviso. Contrato e mandato pedem mais tempo: renegociar, cancelar ou marcar assembleia.
// A manutenção que vem do inventário avisa com 30 dias, porque muitas são mensais
const AVISO = { Contrato: 90, Documento: 60, Mandato: 90, 'Obrigação legal': 60, Garantia: 60, Notificação: 5 }, AVISO_INVENTARIO = 30;
const tipoVenc = d => d.tipo === 'Contrato' ? 'Contrato' : ehObrigacao(d) ? 'Obrigação legal' : 'Documento';
const ROTULO_VENC = { Contrato: 'Contratos', Documento: 'Documentos', Mandato: 'Mandato', 'Obrigação legal': 'Obrigações legais', Garantia: 'Garantias', Notificação: 'Notificações' };
const doArquivo = (st, abrir, anexar, arg) => st.arquivoId ? `<button class="btn sm" data-act="${abrir}" data-arg="${arg}" title="${esc(st.arquivo)}">Abrir</button>` : `<button class="btn sm" data-act="${anexar}" data-arg="${arg}">Anexar</button>`;
function vencimentos(cid = db.ui.condo) {
  const L = [], pulados = new Set(), meu = x => !cid || x.condoId === cid, predios = db.condominios.filter(c => !cid || c.id === cid);
  const add = v => L.push({ ...v, falta: diasAte(v.data), perto: diasAte(v.data) <= (v.aviso ?? AVISO[v.tipo]) });
  for (const d of db.documentos) if (d.vigencia && meu(d)) add({ tipo: tipoVenc(d), condoId: d.condoId, titulo: d.titulo, detalhe: [['Contrato', 'Obrigação legal'].includes(d.tipo) ? nomeForn(d.fornecedorId) : d.tipo, d.renovacao === 'Automática' && 'renova sozinho'].filter(x => x && x !== '—').join(', '), data: d.vigencia, abre: `data-act="editDoc" data-arg="${d.id}"`, prova: doArquivo(d, 'abrirDoc', 'anexarDoc', d.id) });
  for (const c of predios) {
    if (c.mandato) add({ tipo: 'Mandato', condoId: c.id, titulo: 'Mandato do síndico', detalhe: c.sindico || '', data: c.mandato, abre: `data-go="#/condominio/${c.id}/administracao"`, prova: ataDe(c.id)?.arquivoId ? `<button class="btn sm" data-act="abrirDoc" data-arg="${ataDe(c.id).id}">Abrir ata</button>` : `<button class="btn sm" data-act="incluirAta" data-arg="${c.id}">Incluir ata</button>` });
    const coberto = inventarioCoberto(c.id); // a lista de obrigações já tem data para esta categoria
    for (const x of valem(c.id)) if (x.o.id === 'manut' && coberto.has(x.i.categoria)) { if (x.a) pulados.add(x.a.id); } else if (x.prox) add({ tipo: 'Obrigação legal', aviso: AVISO_INVENTARIO, condoId: c.id, titulo: x.o.nome, detalhe: x.i.nome, data: x.prox, ativ: x.a?.id, abre: x.a ? `data-go="#/atividade/${x.a.id}"` : `data-act="editObrig" data-arg="${argObrig(x)}"`, prova: doArquivo(x.st, 'abrirObrig', 'anexarObrig', argObrig(x)) });
    for (const i of lerInv(c.id).itens) if (i.garantia) add({ tipo: 'Garantia', condoId: c.id, titulo: 'Garantia: ' + i.nome, detalhe: i.local || '', data: i.garantia, abre: `data-act="editItem" data-arg="${c.id}|${i.id}"` });
  }
  // as notificações que o morador já recebeu: até quando ele pode se defender e corrigir
  for (const x of db.notificacoes) if (meu(x) && x.situacao === 'Enviada ao morador' && x.recebidaEm) {
    const vai = { tipo: 'Notificação', condoId: x.condoId, detalhe: `#${x.num} ${x.infracao}`, abre: `data-go="#/notificacao/${x.id}"` };
    if (x.prazoDefesa) add({ ...vai, titulo: `Defesa da unidade ${x.unidade}`, data: x.prazoDefesa });
    if (x.prazoCorrigir && !x.corrigidoEm) add({ ...vai, titulo: `Correção da unidade ${x.unidade}`, data: x.prazoCorrigir });
  }
  // a manutenção obrigatória que a equipe abriu à mão, sem item do inventário
  const doInventario = new Set([...L.map(v => v.ativ), ...pulados]);
  for (const a of db.atividades) if (a.tipo === 'Manutenção obrigatória' && aberta(a) && a.prazo && meu(a) && !doInventario.has(a.id)) add({ tipo: 'Obrigação legal', aviso: AVISO_INVENTARIO, condoId: a.condoId, titulo: a.assunto, detalhe: nomeForn(a.fornecedorId) === '—' ? '' : nomeForn(a.fornecedorId), data: a.prazo, ativ: a.id, abre: `data-go="#/atividade/${a.id}"` });
  return L.sort((a, b) => a.data.localeCompare(b.data));
}
// o que todo prédio costuma ter e ainda está sem data aqui
function semData(c) {
  const temTipo = t => db.documentos.some(d => d.condoId === c.id && d.tipo === t && d.vigencia), n = valem(c.id).filter(x => !x.prox).length, ob = situacaoObrig(c.id).semData;
  const botaoDoc = (t, titulo) => `<button class="btn sm" data-act="docQueFalta" data-arg="${c.id}|${t}|${titulo}">`;
  return [!c.mandato && `<button class="btn sm" data-go="#/condominio/${c.id}/administracao">Fim do mandato</button>`, ob && `<button class="btn sm" data-go="#/obrigacoes/${c.id}">${conta(ob, 'obrigação legal', 'obrigações legais')}</button>`, !temTipo('Contrato') && botaoDoc('Contrato', '') + 'Contratos</button>',
    n && `<button class="btn sm" data-go="#/inventario/${c.id}">${conta(n, 'item do inventário', 'itens do inventário')}</button>`].filter(Boolean);
}
acoes.docQueFalta = arg => { const [condoId, tipo, titulo] = arg.split('|'); acoes.novoDoc({ condoId, tipo, titulo }); };

let filtroVenc = 'Todos';
acoes.filtroVenc = t => { filtroVenc = t; render(); };
rotas.vencimentos = () => {
  const tudo = vencimentos(), tipos = Object.keys(AVISO).filter(t => tudo.some(v => v.tipo === t));
  if (!tipos.includes(filtroVenc)) filtroVenc = 'Todos';
  const L = tudo.filter(v => filtroVenc === 'Todos' || v.tipo === filtroVenc), incompletos = filtroVenc === 'Todos' ? db.condominios.filter(c => !db.ui.condo || c.id === db.ui.condo).map(c => [c, semData(c)]).filter(x => x[1].length) : [];
  const parte = (t, itens, cor, vazio) => itens.length || vazio ? `<section class="secao"><div class="etiqueta">${t} · ${itens.length}</div>${itens.length ? tabela([{ t: 'O que', f: v => `<b>${esc(v.titulo)}</b><div class="small muted">${[nomeCondo(v.condoId), v.detalhe].filter(Boolean).map(esc).join(' · ')}</div>` }, { t: 'Tipo', f: v => tag(v.tipo) },
    { t: 'Vence', f: v => `<span class="${cor ? 'tag ' + cor : ''}">${fmt(v.data)}</span><div class="small muted">${faltam(v.data)}</div>` }, { t: 'Comprovante', f: v => v.prova || '—' }], itens, { attrs: v => v.abre }) : `<div class="card vazio"><img src="img/sindi-resolvido.png" alt=""><span class="cuidado">${vazio}</span></div>`}</section>` : '';
  return `<div class="row"><div><h1>Vencimentos</h1><p class="sub">Tudo o que tem data para vencer, com o comprovante junto.</p></div><span class="spacer"></span><div class="row"><button class="btn" data-act="novoDoc">+ Documento</button><button class="btn pri" data-act="novoContrato">+ Contrato</button></div></div>
  <div class="modos mb" role="group" aria-label="Tipo de vencimento">${['Todos', ...tipos].map(t => `<button class="btn sm ${t === filtroVenc ? 'on' : ''}" aria-pressed="${t === filtroVenc}" data-act="filtroVenc" data-arg="${t}">${ROTULO_VENC[t] || t} <b>${t === 'Todos' ? tudo.length : tudo.filter(v => v.tipo === t).length}</b></button>`).join('')}</div>
  <p class="small muted">Eu aviso 60 dias antes. Nos contratos são 90, para dar tempo de renegociar ou cancelar, e no mandato também, porque precisa de assembleia. Nas obrigações legais, 60, nas manutenções que vêm do inventário, 30, e nos prazos das notificações, 5. As contas a pagar ficam em <a href="#/pagamentos">Pagamentos</a>.</p>
  ${parte('Já venceu', L.filter(v => v.falta < 0), 'vermelho')}
  ${parte('Perto de vencer', L.filter(v => v.falta >= 0 && v.perto), 'laranja', 'Nada perto de vencer. Pode respirar.')}
  ${parte('Em dia', L.filter(v => !v.perto), '')}
  ${incompletos.length ? `<section class="secao"><div class="etiqueta">Ainda sem data</div><div class="card"><p class="small muted sem-margem-topo">Sem a data, eu não consigo avisar. Toque para preencher.</p>${incompletos.map(([c, f]) => `<div class="row fileira"><b style="flex:1 1 220px">${esc(c.nome)}</b><div class="row">${f.join('')}</div></div>`).join('')}</div></section>` : ''}`;
};
