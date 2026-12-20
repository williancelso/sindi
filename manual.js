// Manual do morador: as regras de convivência de cada prédio, num PDF com a cara da Sindi para entregar ao morador.
// O rascunho sai do cadastro (garagem, áreas comuns, regras de notificação, contato) e, com a IA ligada, da convenção
// e do regimento guardados em Documentos. A IA só escreve o que os documentos dizem; o síndico revisa cada parte
// antes de imprimir, porque é texto de regra e quem assina é ele. Fica em c.manual. Visual aprovado por Willian em 19/12/2026.

// as partes do manual, na ordem em que saem. O servidor (banco/funcoes/sindi-ia) tem a mesma lista de chaves
const PARTES_MANUAL = [
  ['uso', 'Uso do condomínio', 'predio'], ['obras', 'Obras e reformas', 'rolo'], ['barulho', 'Barulho e sossego', 'lua'], ['mudancas', 'Mudanças', 'caixa'],
  ['animais', 'Animais', 'pata'], ['fachada', 'Fachada, janelas e varandas', 'janela'], ['circulacao', 'Corredores e halls', 'porta'], ['lixo', 'Lixo e limpeza', 'regador'],
  ['portaria', 'Portaria e visitantes', 'interfone'], ['encomendas', 'Correspondência e encomendas', 'correio'], ['garagem', 'Garagem', 'carro'], ['areas', 'Áreas comuns', 'sol'],
  ['seguranca', 'Segurança', 'guardachuva'], ['criancas', 'Crianças', 'plantinha'], ['funcionarios', 'Funcionários', 'chaves'], ['aluguel', 'Aluguel e venda', 'predio'],
  ['multas', 'Advertências e multas', 'papel'], ['reclamacoes', 'Dúvidas e reclamações', 'interfone'],
];
const COM_HORARIO = ['obras', 'mudancas'];
// a IA escreve em três partes, para cada uma responder rápido. Vão num pedido só: a função lê os documentos uma vez
// e guarda no cache, e as outras duas partes aproveitam (banco/funcoes/sindi-ia)
const GRUPOS_MANUAL = [PARTES_MANUAL.slice(0, 6), PARTES_MANUAL.slice(6, 12), PARTES_MANUAL.slice(12)].map(g => g.map(p => p[0]));

// os desenhos: formas chapadas nas cores da Sindi, até três por ícone
const CORES_M = { C: '#8FB3D1', T: '#5B7DA3', P: '#E9B99C', N: '#2E3A4F', W: '#F5F8FB', S: '#7A9A7E' };
const ICONES_MANUAL = {
  predio: '<path d="M6 18 L20 6 L34 18 Z" fill="T"/><rect x="9" y="16" width="22" height="19" rx="2" fill="C"/><rect x="17" y="25" width="6" height="10" rx="1.5" fill="P"/>',
  rolo: '<rect x="6" y="7" width="22" height="11" rx="3" fill="C"/><rect x="28" y="10" width="5" height="5" rx="1.5" fill="T"/><path d="M30.5 15 V22 H18 V27" fill="none" stroke="T" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><rect x="15" y="27" width="6" height="9" rx="2" fill="P"/>',
  lua: '<path d="M24 6 A13 13 0 1 0 34 26 A10 10 0 0 1 24 6 Z" fill="T"/><ellipse cx="14" cy="29" rx="9" ry="5" fill="C"/><ellipse cx="21" cy="27" rx="7" ry="6" fill="C"/>',
  caixa: '<path d="M6 14 L20 8 L34 14 V30 L20 35 L6 30 Z" fill="C"/><path d="M6 14 L20 20 L34 14 M20 20 V35" fill="none" stroke="T" stroke-width="2" stroke-linejoin="round"/><rect x="24" y="22" width="6" height="4" rx="1" fill="P" transform="rotate(-20 27 24)"/>',
  pata: '<ellipse cx="20" cy="27" rx="8" ry="7" fill="T"/><circle cx="10" cy="18" r="3.6" fill="C"/><circle cx="16" cy="11" r="3.6" fill="C"/><circle cx="24" cy="11" r="3.6" fill="C"/><circle cx="30" cy="18" r="3.6" fill="C"/><ellipse cx="20" cy="28" rx="3" ry="2.2" fill="P"/>',
  janela: '<rect x="8" y="5" width="24" height="24" rx="3" fill="C"/><path d="M20 6 V28 M9 17 H31" stroke="T" stroke-width="2.4"/><rect x="6" y="30" width="28" height="6" rx="2" fill="P"/>',
  porta: '<rect x="11" y="5" width="18" height="31" rx="3" fill="C"/><rect x="14" y="9" width="12" height="9" rx="1.5" fill="T" opacity=".5"/><circle cx="25" cy="23" r="2" fill="P"/><rect x="6" y="34" width="28" height="3" rx="1.5" fill="T"/>',
  regador: '<path d="M9 15 H25 V30 Q25 33 22 33 H12 Q9 33 9 30 Z" fill="C"/><path d="M25 19 L34 12" stroke="T" stroke-width="3" stroke-linecap="round"/><path d="M12 15 Q17 7 22 15" fill="none" stroke="T" stroke-width="2.4" stroke-linecap="round"/><circle cx="33" cy="18" r="1.6" fill="P"/><circle cx="35" cy="23" r="1.6" fill="P"/>',
  interfone: '<rect x="11" y="4" width="18" height="32" rx="4" fill="T"/><rect x="14" y="8" width="12" height="9" rx="2" fill="C"/><circle cx="20" cy="26" r="3.4" fill="P"/>',
  correio: '<rect x="18" y="22" width="4" height="14" fill="T"/><path d="M7 14 Q7 8 13 8 H27 Q33 8 33 14 V24 H7 Z" fill="C"/><rect x="11" y="13" width="12" height="3" rx="1.5" fill="T"/><path d="M28 6 V16" stroke="T" stroke-width="2"/><rect x="28" y="5" width="6" height="4" rx="1" fill="P"/>',
  carro: '<path d="M8 21 L11 13 Q12 11 14 11 H26 Q28 11 29 13 L32 21 Z" fill="C"/><rect x="5" y="20" width="30" height="10" rx="3.5" fill="T"/><circle cx="12" cy="30" r="3.6" fill="N"/><circle cx="28" cy="30" r="3.6" fill="N"/><rect x="8" y="23" width="4" height="2.6" rx="1.2" fill="P"/><rect x="28" y="23" width="4" height="2.6" rx="1.2" fill="P"/>',
  sol: '<circle cx="16" cy="15" r="8" fill="P"/><ellipse cx="22" cy="29" rx="12" ry="6" fill="C"/><ellipse cx="17" cy="27" rx="7" ry="6" fill="C"/><path d="M16 2 V4 M5 15 H3 M8 7 L6.5 5.5 M24 7 L25.5 5.5" stroke="T" stroke-width="2" stroke-linecap="round"/>',
  guardachuva: '<path d="M4 20 Q20 0 36 20 Z" fill="C"/><path d="M20 19 V31 Q20 35 16 35 Q13 35 13 32" fill="none" stroke="T" stroke-width="2.6" stroke-linecap="round"/><circle cx="20" cy="7" r="1.8" fill="P"/>',
  plantinha: '<path d="M12 24 H28 L26 35 H14 Z" fill="P"/><path d="M20 24 V14" stroke="S" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="14" cy="13" rx="6" ry="3.6" fill="S" transform="rotate(-25 14 13)"/><ellipse cx="26" cy="11" rx="6" ry="3.6" fill="C" transform="rotate(25 26 11)"/>',
  chaves: '<circle cx="14" cy="14" r="8" fill="P"/><circle cx="14" cy="14" r="3" fill="W"/><path d="M19 19 L33 33 M27 27 L30 24 M31 31 L34 28" stroke="T" stroke-width="3" stroke-linecap="round"/>',
  papel: '<path d="M9 4 H25 L32 11 V36 H9 Z" fill="C"/><path d="M14 16 H27 M14 21 H27 M14 26 H22" stroke="T" stroke-width="2" stroke-linecap="round"/><circle cx="27" cy="30" r="4" fill="P"/>',
};
const iconeManual = (k, cls = 'm-ico') => `<span class="${cls}"><svg viewBox="0 0 40 40" aria-hidden="true">${(ICONES_MANUAL[k] || ICONES_MANUAL.predio).replace(/"([CTPNWS])"/g, (_, c) => `"${CORES_M[c]}"`)}</svg></span>`;
// o predinho que fecha o título: azul telhado no fundo claro, branco nuvem (janelas em sálvia) no fundo de cor
const predinhoM = (corpo = CORES_M.T, jan = CORES_M.W) => `<span class="m-predinho" aria-hidden="true"><svg viewBox="0 0 40 50"><path d="M0 19 L20 2 L40 19 Z" fill="${corpo}"/><rect x="4" y="17" width="32" height="33" fill="${corpo}"/>${[[10, 27], [23, 27], [10, 39], [23, 39]].map(([x, y]) => `<rect x="${x}" y="${y}" width="7" height="7" fill="${jan}"/>`).join('')}</svg></span>`;
// a Sindi acenando, parada (no papel ela não se mexe)
const SINDI_PAPEL = `<svg class="m-sindi" viewBox="0 14 120 136" role="img" aria-label="Sindi"><ellipse cx="60" cy="142" rx="36" ry="4.5" fill="#5B7DA3" opacity=".25"/><ellipse cx="47" cy="137" rx="9" ry="4.5" fill="#5B7DA3"/><ellipse cx="73" cy="137" rx="9" ry="4.5" fill="#5B7DA3"/><path d="M32 58 Q32 50 40 50 H80 Q88 50 88 58 V135 H32 Z" fill="#8FB3D1"/><ellipse cx="27" cy="102" rx="6" ry="11" fill="#8FB3D1"/><ellipse cx="95" cy="82" rx="6" ry="11" fill="#8FB3D1" transform="rotate(-30 95 82)"/><path d="M26 54 L60 27 L94 54" fill="none" stroke="#5B7DA3" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>${[[39, 95], [71, 95], [39, 112], [71, 112]].map(([x, y]) => `<rect x="${x}" y="${y}" width="10" height="10" rx="1.5" fill="#F5F8FB"/>`).join('')}<path d="M53 135 V117 Q53 113 57 113 H63 Q67 113 67 117 V135 Z" fill="#E9B99C"/><circle cx="42" cy="80" r="5" fill="#E9B99C"/><circle cx="78" cy="80" r="5" fill="#E9B99C"/><ellipse cx="50" cy="71" rx="3.2" ry="4.2" fill="#2E3A4F"/><ellipse cx="70" cy="71" rx="3.2" ry="4.2" fill="#2E3A4F"/><path d="M54 80 Q60 85 66 80" fill="none" stroke="#2E3A4F" stroke-width="2.2" stroke-linecap="round"/></svg>`;
const ROSTO_PAPEL = `<svg viewBox="16 18 88 74" aria-hidden="true"><path d="M32 58 Q32 50 40 50 H80 Q88 50 88 58 V92 H32 Z" fill="#8FB3D1" stroke="#F5F8FB" stroke-width="3"/><path d="M26 54 L60 27 L94 54" fill="none" stroke="#F5F8FB" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="42" cy="80" r="5" fill="#E9B99C"/><circle cx="78" cy="80" r="5" fill="#E9B99C"/><ellipse cx="50" cy="71" rx="3.2" ry="4.2" fill="#2E3A4F"/><ellipse cx="70" cy="71" rx="3.2" ry="4.2" fill="#2E3A4F"/><path d="M54 80 Q60 85 66 80" fill="none" stroke="#2E3A4F" stroke-width="2.2" stroke-linecap="round"/></svg>`;

// ---------- o rascunho ----------
const docsDoManual = cid => db.documentos.filter(d => d.condoId === cid && ['Convenção', 'Regimento interno'].includes(d.tipo));
const enderecoCurto = c => [[c.endereco, c.numero].filter(Boolean).join(', '), c.bairro, [c.cidade, c.uf].filter(Boolean).join('/')].filter(Boolean).join(' · ');
const parteVazia = () => ({ itens: [], horarios: [], nota: '', destaque: '', cuidado: '', base: '' });

// o que o cadastro já sabe. Roda de novo a cada abertura: número de vaga e área comum ficam sempre em dia.
// O manual vai aos moradores: só entra o que a ficha marca como público (fichaPublica), e as regras que valem no prédio (regrasDe)
function doCadastro(cheio) {
  const c = fichaPublica(cheio), n = v => Number(v) || 0, g = {};
  if (c.garagem === 'Sim') {
    g.numeros = [[n(c.vagas), 'vagas de carro', 'vaga de carro'], [n(c.vagasPcd), 'vagas PCD', 'vaga PCD'], [n(c.vagasIdoso), 'vagas de idoso', 'vaga de idoso'], [n(c.vagasMoto), 'vagas de moto', 'vaga de moto']].filter(x => x[0]).map(([v, p, s]) => [v, v === 1 ? s : p]);
    g.tipos = [[n(c.vagasTravadas), 'Travadas'], [n(c.vagasLivres), 'Livres']].filter(x => x[0]);
    const R = (c.vagasReservadas || []).filter(v => v.numero);
    g.fatos = [c.rotativas === 'Sim' ? 'As vagas são rotativas, com sorteio.' : '', R.length ? `Vagas reservadas: ${juntar(R.map(v => `${v.tipo} ${linhaVaga(v)}`))}.` : ''].filter(Boolean);
  }
  const r = regrasDe(cheio.id), multas = r ? [r.escada?.length && `Etapas, na ordem: ${r.escada.join(', ').toLowerCase()}.`, r.prazoDefesa && `Depois de notificado, você tem ${conta(r.prazoDefesa, 'dia útil', 'dias úteis')} para se defender.`, r.julga && `Quem julga a defesa: ${r.julga.toLowerCase()}.`, r.multa && `Multa: ${r.multa}.`].filter(Boolean) : [];
  const contato = ehPublico(cheio, 'contato') ? [c.telefone && `Telefone do condomínio: ${c.telefone}.`, c.email && `E-mail: ${c.email}.`].filter(Boolean) : [];
  return { garagem: c.garagem === 'Não' ? null : g, areas: areasDe(c), multas, contato };
}
function manualDe(c) {
  if (!c.manual) c.manual = { lema: 'O que combinamos para todo mundo morar bem aqui.', abertura: `Este manual junta as regras da Convenção e do Regimento Interno do ${c.nome} num jeito fácil de consultar. No fim de cada parte, a base mostra de onde a regra vem.`, partes: {} };
  for (const [k] of PARTES_MANUAL) c.manual.partes[k] = { ...parteVazia(), ...(c.manual.partes[k] || {}) };
  return c.manual;
}
// a parte tem o que mostrar? Vazia não sai no PDF
function temConteudo(k, p, cad) {
  return !!(p.itens.length || p.horarios.length || p.nota || p.destaque || (k === 'garagem' && cad.garagem && (cad.garagem.numeros?.length || cad.garagem.fatos?.length))
    || (k === 'areas' && cad.areas.length) || (k === 'multas' && cad.multas.length) || (k === 'reclamacoes' && cad.contato.length));
}
const noManual = (k, p, cad) => p.fora !== true && temConteudo(k, p, cad);

// ---------- a IA lê a convenção e o regimento ----------
async function lerDocsParaManual(c) {
  const D = docsDoManual(c.id);
  return {
    docs: D.filter(d => d.texto).map(d => ({ titulo: `${d.tipo}: ${d.titulo}`, texto: d.texto.slice(0, 60000) })).slice(0, 3),
    arquivos: D.filter(d => !d.texto && d.arquivoId && /\.pdf$/i.test(d.arquivo || '')).map(d => d.arquivoId).slice(0, 2),
  };
}
acoes.manualLer = async cid => {
  const c = condo(cid); if (!c) return;
  if (!ia.ligada) return toast('Para eu ler os documentos, a IA precisa estar ligada.');
  const { docs, arquivos: A } = await lerDocsParaManual(c);
  if (!docs.length && !A.length) return toast('Guarde a convenção ou o regimento em Documentos e eu leio.');
  const m = manualDe(c), cad = doCadastro(c), sobre = [`Prédio: ${c.nome}.`, cad.areas.length && `Áreas comuns: ${cad.areas.join(', ')}.`, c.garagem && `Tem garagem: ${c.garagem}.`].filter(Boolean).join(' ');
  const jaRevisado = PARTES_MANUAL.some(([k]) => m.partes[k].revisada);
  const ir = async () => {
    m.lendo = true; render();
    // a resposta diz quantas partes deram certo (feitos) e, se alguma faltou, por quê (faltou)
    let r = null, erro = null;
    try { r = await pedirIA('manual', { grupos: GRUPOS_MANUAL, docs, arquivos: A, sobre }, 150000); } catch (e) { erro = e; }
    delete m.lendo;
    let feitas = 0;
    if (r) { ia.usadas += Number(r.feitos) || 1; for (const s of r.secoes || []) if (m.partes[s.k]) { Object.assign(m.partes[s.k], { itens: s.itens, horarios: s.horarios, nota: s.nota, destaque: s.destaque, cuidado: s.cuidado, base: s.base, revisada: false }); feitas++; } }
    const falhou = erro ? { reason: erro } : r?.faltou ? { reason: { motivo: r.faltou } } : null;
    if (feitas) { m.lidoEm = hojeIso(); m.lidoDe = [...docs.map(d => d.titulo), ...A.map(id => docsDoManual(cid).find(d => d.arquivoId === id)?.titulo).filter(Boolean)]; }
    salvar(); render();
    toast(feitas && !falhou ? 'Pronto. Li os documentos e escrevi cada parte. Confira antes de imprimir.' : feitas ? 'Escrevi parte do manual. ' + motivoIA(falhou.reason) : motivoIA(falhou?.reason));
  };
  jaRevisado ? confirmar('Ler de novo troca o texto das partes que você já revisou. Seguir?', ir, 'Ler de novo') : ir();
};

// ---------- a tela de revisão ----------
const linhasM = t => String(t || '').split('\n').map(l => l.trim().replace(/^[-•·]\s*/, '')).filter(Boolean);
const horariosEmTexto = H => H.map(h => `${h.dia}: ${h.pode === false ? 'não pode' : h.hora}`).join('\n');
const horariosDoTexto = t => linhasM(t).map(l => { const [dia, ...resto] = l.split(':'), hora = resto.join(':').trim(); return dia && hora ? { dia: dia.trim(), hora: /^n[aã]o\b/i.test(hora) ? 'Não pode' : hora, pode: !/^n[aã]o\b/i.test(hora) } : null; }).filter(Boolean);
function resumoParte(k, p, cad) {
  if (p.fora) return 'Fora do manual';
  if (!temConteudo(k, p, cad)) return 'Vazia, não entra';
  const n = p.itens.length + (k === 'garagem' ? cad.garagem?.fatos?.length || 0 : k === 'multas' ? cad.multas.length : k === 'reclamacoes' ? cad.contato.length : 0);
  return ([n && conta(n, 'regra', 'regras'), p.horarios.length && 'horários', p.base && 'com base'].filter(Boolean).join(' · ') || 'Só uma observação') + (p.revisada ? ' · revisada' : '');
}
const doCadastroTexto = (k, cad) => k === 'garagem' && cad.garagem ? [...(cad.garagem.numeros || []).map(([v, t]) => `${v} ${t}`), ...(cad.garagem.tipos || []).map(([v, t]) => `${v} ${t.toLowerCase()}`), ...(cad.garagem.fatos || [])].join(' · ')
  : k === 'areas' ? cad.areas.join(', ') : k === 'multas' ? cad.multas.join(' ') : k === 'reclamacoes' ? cad.contato.join(' ') : '';

rotas.manual = id => {
  const c = condo(id); if (!c) return '<h1>Condomínio não encontrado</h1>';
  const m = manualDe(c), cad = doCadastro(c), D = docsDoManual(id), entram = PARTES_MANUAL.filter(([k]) => noManual(k, m.partes[k], cad)).length;
  const campo = (k, nome, rotulo, valor, dica, area) => `<label class="f"><span>${rotulo}</span>${area ? `<textarea data-chg="manualCampo" data-arg="${k}|${nome}" rows="${Math.max(3, String(valor).split('\n').length + 1)}" placeholder="${esc(dica)}">${esc(valor)}</textarea>` : `<input data-chg="manualCampo" data-arg="${k}|${nome}" value="${esc(valor)}" placeholder="${esc(dica)}">`}</label>`;
  return `<div class="row mb no-print"><button class="btn sm" data-go="#/condominio/${id}">← ${esc(c.nome)}</button></div>
  <div class="row"><h1 class="sem-margem cresce">Manual do morador</h1><button class="btn pri" data-go="#/manual-pdf/${id}" ${entram ? '' : 'disabled'}>Ver e imprimir</button></div>
  <p class="sub">As regras de convivência do ${esc(c.nome)}, num PDF para entregar a cada morador. Confira cada parte: é texto de regra, e quem assina é você.</p>
  <section class="card mb">${m.lendo ? `<p class="sem-margem">${ic('relogio', 20)} Lendo ${D.length > 1 ? 'os documentos' : 'o documento'}… leva um minuto.</p>`
    : D.length ? `<div class="row"><div style="flex:1;min-width:220px"><b>${m.lidoEm ? `Li em ${fmt(m.lidoEm)}` : 'Eu leio e escrevo cada parte'}</b><div class="small muted">${esc(juntar(D.map(d => semAcento(d.titulo).toLowerCase() === semAcento(d.tipo).toLowerCase() ? d.tipo.toLowerCase() : `${d.tipo.toLowerCase()} (${d.titulo})`)))}${D.some(d => d.texto || /\.pdf$/i.test(d.arquivo || '')) ? '' : '. Para eu ler, o documento precisa ter o texto ou o PDF.'}</div></div>
      <button class="btn ia" data-act="manualLer" data-arg="${id}" ${ESPACO ? '' : 'disabled title="Só no espaço por link, com a IA ligada"'}>${m.lidoEm ? 'Ler de novo' : 'Ler com a Sindi'}</button></div>`
    : `<p class="sem-margem">Guarde a convenção e o regimento em <a href="#/documentos">Documentos</a> e eu escrevo as regras. Enquanto isso, o que vem da ficha do prédio já está aqui, e você pode escrever o resto.</p>`}</section>
  <section class="card mb"><h3 class="sem-margem-topo">Capa e abertura</h3>${campo('', 'lema', 'Frase da capa', m.lema, 'Uma frase curta')}${campo('', 'abertura', 'Abertura', m.abertura, '', true)}</section>
  <p class="small muted">${conta(entram, 'parte entra', 'partes entram')} no manual. Parte vazia fica de fora sozinha.</p>
  <div class="m-partes">${PARTES_MANUAL.map(([k, titulo, icone], i) => { const p = m.partes[k], cadTxt = doCadastroTexto(k, cad); return `<details class="card m-parte ${noManual(k, p, cad) ? '' : 'apagada'}" data-parte="${k}"><summary>${iconeManual(icone, 'm-ico-sm')}<b>${String(i + 1).padStart(2, '0')} · ${esc(p.titulo || titulo)}</b><span class="small muted">${resumoParte(k, p, cad)}</span></summary>
    <div class="m-edita">${cadTxt ? `<p class="small m-cad">${ic('predinho', 16)} Da ficha do prédio: ${esc(cadTxt)}</p>` : ''}
      ${campo(k, 'titulo', 'Título', p.titulo || titulo, titulo)}
      ${campo(k, 'itens', 'Regras, uma por linha', p.itens.join('\n'), 'Ex.: Avise a administração antes de começar a obra.', true)}
      ${COM_HORARIO.includes(k) ? campo(k, 'horarios', 'Horários, um por linha', horariosEmTexto(p.horarios), 'Segunda a sexta: 8h às 18h\nDomingo e feriado: não pode', true) : ''}
      <div class="grid g2">${campo(k, 'nota', 'O que a convenção não diz (opcional)', p.nota, 'Ex.: A convenção não marca horário de silêncio.')}${campo(k, 'base', 'Base (artigos)', p.base, 'Ex.: Convenção, art. 6º')}
      ${campo(k, 'destaque', 'Destaque (opcional)', p.destaque, 'A regra que mais se esquece')}${campo(k, 'cuidado', 'Frase de cuidado (opcional)', p.cuidado, 'Ex.: O sossego do vizinho vale o dia inteiro.')}</div>
      <div class="row"><label class="chk"><input type="checkbox" data-chg="manualFora" data-arg="${k}" ${p.fora ? '' : 'checked'}> No manual</label><span class="spacer"></span><label class="chk"><input type="checkbox" data-chg="manualRevisada" data-arg="${k}" ${p.revisada ? 'checked' : ''}> Revisei</label></div></div></details>`; }).join('')}</div>`;
};
// guarda na hora, sem redesenhar a tela: a parte aberta continua aberta
const manualAtual = () => condo(location.hash.split('/')[2]);
function marcarResumo(k) {
  const c = manualAtual(), el = k && $(`.m-parte[data-parte="${k}"]`); if (!c || !el) return;
  const cad = doCadastro(c), p = c.manual.partes[k];
  $('summary .small', el).textContent = resumoParte(k, p, cad); el.classList.toggle('apagada', !noManual(k, p, cad));
}
acoes.manualCampo = (arg, el) => {
  const c = manualAtual(); if (!c) return;
  const [k, nome] = arg.split('|'), m = manualDe(c), v = el.value.trim();
  if (!k) m[nome] = v;
  else { const p = m.partes[k]; p[nome] = nome === 'itens' ? linhasM(v) : nome === 'horarios' ? horariosDoTexto(v) : nome === 'titulo' ? (v === PARTES_MANUAL.find(x => x[0] === k)[1] ? '' : v) : v; }
  salvar(); marcarResumo(k);
};
acoes.manualFora = (k, el) => { const c = manualAtual(); if (!c) return; manualDe(c).partes[k].fora = !el.checked; salvar(); marcarResumo(k); };
acoes.manualRevisada = (k, el) => { const c = manualAtual(); if (!c) return; manualDe(c).partes[k].revisada = el.checked; salvar(); marcarResumo(k); };

// ---------- o papel ----------
// a página A4 e o cabeçalho e rodapé de cada página só valem enquanto o manual está aberto
function paginaDoManual(c) {
  $('#pagManual')?.remove();
  if (!c) return;
  const cs = t => JSON.stringify(String(t)).replace(/</g, '\\3C '), caixa = 'font-family:Nunito,sans-serif;font-size:7.5pt;color:#5B7DA3;';
  document.head.insertAdjacentHTML('beforeend', `<style id="pagManual">@media print{
    @page{size:A4;margin:24mm 22mm 22mm;
      @top-left{content:${cs(c.nome.toUpperCase())};${caixa}letter-spacing:.28em;font-weight:700}
      @top-right{content:"MANUAL DO MORADOR";${caixa}letter-spacing:.28em;font-weight:700}
      @bottom-left{content:${cs(enderecoCurto(c))};${caixa}}
      @bottom-right{content:counter(page);${caixa}color:#2E3A4F;font-weight:700}}
    @page capa{margin:0;@top-left{content:none}@top-right{content:none}@bottom-left{content:none}@bottom-right{content:none}}}</style>`);
}
addEventListener('hashchange', () => { if (!/^#\/manual-pdf\//.test(location.hash)) paginaDoManual(null); });

function parteNoPapel(k, titulo, icone, i, p, cad, primeira) {
  const g = k === 'garagem' && cad.garagem, H = COM_HORARIO.includes(k) ? p.horarios : [];
  const extras = k === 'garagem' && g ? g.fatos || [] : k === 'multas' ? cad.multas : k === 'reclamacoes' ? cad.contato : [];
  return `<section class="m-secao"><div class="m-cab">${iconeManual(icone)}<div><div class="m-etq">Parte ${String(i).padStart(2, '0')}</div><h2>${esc(p.titulo || titulo)}${primeira ? predinhoM() : ''}</h2></div></div>
    ${H.length ? `<div class="m-horas" style="grid-template-columns:repeat(${Math.min(H.length, 4)},1fr)">${H.map(h => `<div class="m-hora ${h.pode === false ? 'nao' : ''}"><div class="m-dia">${esc(h.dia)}</div><div class="m-h">${esc(h.pode === false ? 'Não pode' : h.hora)}</div></div>`).join('')}</div>` : ''}
    ${g && g.numeros?.length ? `<div class="m-numeros">${g.numeros.map(([v, t]) => `<div class="m-num"><b>${v.toLocaleString('pt-BR')}</b><span>${esc(t)}</span></div>`).join('')}</div>` : ''}
    ${g && g.tipos?.length ? `<div class="m-tipos">${g.tipos.map(([v, t]) => `<div><span>${esc(t)}</span><span>${v}</span></div>`).join('')}</div>` : ''}
    ${k === 'areas' && cad.areas.length ? `<div class="m-areas">${cad.areas.map(a => `<span>${esc(a)}</span>`).join('')}</div>` : ''}
    ${p.itens.length || extras.length ? `<ul class="m-lista">${[...extras, ...p.itens].map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
    ${p.cuidado ? `<p class="m-cuidado">${esc(p.cuidado)}</p>` : ''}
    ${p.nota ? `<p class="m-nota">${esc(p.nota)}</p>` : ''}
    ${p.destaque ? `<div class="m-destaque">${esc(p.destaque)}</div>` : ''}
    ${p.base ? `<span class="m-base">Base: ${esc(p.base.replace(/^base:\s*/i, ''))}</span>` : ''}</section>`;
}
rotas['manual-pdf'] = id => {
  const c = condo(id); if (!c) return '<h1>Condomínio não encontrado</h1>';
  const m = manualDe(c), cad = doCadastro(c), P = PARTES_MANUAL.filter(([k]) => noManual(k, m.partes[k], cad));
  depois(() => paginaDoManual(c));
  const pend = P.filter(([k]) => !m.partes[k].revisada).length;
  return `<div class="row no-print mb"><button class="btn sm" data-go="#/manual/${id}">← Voltar a editar</button><span class="spacer"></span><button class="btn pri" data-act="imprimirManual">Imprimir ou salvar em PDF</button></div>
  ${pend ? `<p class="no-print small aviso-logo">${conta(pend, 'parte ainda não foi revisada', 'partes ainda não foram revisadas')}. Confira antes de entregar aos moradores.</p>` : ''}
  <div class="manual-papel">
    <section class="m-folha m-capa"><div class="m-etq">Manual do morador</div><h1>Regras e<br>convivência${predinhoM(CORES_M.W, CORES_M.S)}</h1>${m.lema ? `<p class="m-lema">${esc(m.lema)}</p>` : ''}${SINDI_PAPEL}
      <div class="m-pe"><div>${c.logo ? `<img class="m-logo" src="${esc(c.logo)}" alt="">` : ''}<div class="m-condo">${esc(c.nome)}</div><div class="m-end">${esc(enderecoCurto(c))}</div></div><div class="m-feito">Feito com a Sindi ${ROSTO_PAPEL}</div></div></section>
    <div class="m-miolo">
      ${m.abertura ? `<section class="m-abre"><div class="m-etq">Boas-vindas</div><p>${esc(m.abertura)}</p><div class="m-indice">${P.map(([k, t], i) => `<span><b>${String(i + 1).padStart(2, '0')}</b> ${esc(m.partes[k].titulo || t)}</span>`).join('')}</div></section>` : ''}
      ${P.map(([k, t, icone], i) => parteNoPapel(k, t, icone, i + 1, m.partes[k], cad, i === 0)).join('')}
    </div>
    <section class="m-folha m-capa m-fim"><p class="m-lema">Morar bem é um combinado de todos. Na dúvida, fale com a administração.</p><div class="m-pe"><div><div class="m-condo">${esc(c.nome)}</div><div class="m-end">${esc(enderecoCurto(c))}</div></div><div class="m-feito">Feito com a Sindi ${ROSTO_PAPEL}</div></div></section>
  </div>`;
};
acoes.imprimirManual = () => imprimir();
