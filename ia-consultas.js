// ---------- As consultas da Sindi: o que ela procura sozinha no sistema, como o Claude faz com as ferramentas dele ----------
// A IA (na função sindi-ia) pede "procurar", "listar", "abrir" ou "numeros"; quem responde é este arquivo, aqui no
// navegador, com os mesmos dados que a pessoa vê na tela. Telefone, e-mail, CPF, conta de banco e nome de morador
// não saem daqui: a IA vê a unidade, não a pessoa.
const LIMITE_CONSULTA = 30000; // letras por resposta de ferramenta
// a conta do prédio sai inteira: banco, número do banco, tipo, agência, conta, titular e Pix
const PRIVADOS = new Set(['email', 'telefone', 'celular', 'contato', 'contatos', 'cpf', 'rg', 'banco', 'bancoNum', 'tipoConta', 'agencia', 'conta', 'titular', 'pix', 'chave', 'senha', 'assinatura', 'whats', 'whatsapp']);
const cortaIA = (t, n) => { t = String(t ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n) + '…' : t; };
const ondeIA = x => x.condoId ? nomeCondo(x.condoId) : 'todos os prédios';
const dataIA = s => s ? `${fmt(s)} (${faltam(s)})` : '';
const linhaIA = (col, x, ...partes) => `- [${col}/${x.id}] ${partes.filter(Boolean).join(' | ')}`;
const desdeIA = n => somaDias(hojeIso(), -n);

// uma linha por registro, com o código que a IA usa para citar e para abrir
const LINHA_IA = {
  atividades: a => linhaIA('atividades', a, `#${a.num} ${a.assunto}`, ondeIA(a), `${a.tipo}, ${a.categoria}`, a.prioridade, a.status, a.prazo && `prazo ${dataIA(a.prazo)}`, a.fechamento && `concluída em ${fmt(a.fechamento)}`,
    a.responsavel && `com ${nomeUser(a.responsavel)}`, a.fornecedorId && `fornecedor ${nomeForn(a.fornecedorId)}`, ehPedido(a) && `pedido de morador${a.morador?.unidade ? `, unidade ${a.morador.unidade}` : ''}${aberta(a) && !respostaDe(a).em ? ', ainda sem resposta' : ''}`,
    cortaIA(a.descricao, 240), a.acompanhamentos?.length && `último andamento em ${fmt(a.acompanhamentos.at(-1).data)}: ${cortaIA(a.acompanhamentos.at(-1).texto, 160)}`),
  condominios: c => linhaIA('condominios', c, c.nome, [c.bairro, c.cidade].filter(Boolean).join(', '), c.sindico && `síndico ${c.sindico}`),
  eventos: e => linhaIA('eventos', e, e.titulo, e.titulo !== e.tipo && e.tipo, ondeIA(e), dataIA(e.data), horarioDe(e), e.local, e.obs && nomeDaObs(e.tipo).toLowerCase() + ': ' + cortaIA(e.obs, 200)),
  orcamentos: o => linhaIA('orcamentos', o, `#${o.num} ${o.titulo}`, ondeIA(o), o.status, o.prazo && `prazo ${dataIA(o.prazo)}`, (o.propostas || []).map(p => `${nomeForn(p.fornecedorId)}: ${p.valor > 0 ? brl(p.valor) : 'sem valor ainda'}`).join(', ')),
  pagamentos: p => linhaIA('pagamentos', p, p.titulo, ondeIA(p), brl(p.valor), p.status, `vence ${dataIA(p.vencimento)}`),
  documentos: d => linhaIA('documentos', d, `${d.tipo}: ${d.titulo}`, ondeIA(d), d.vigencia && `vale até ${dataIA(d.vigencia)}`, d.texto && 'tem texto (abra para ler)'),
  baseIA: k => linhaIA('baseIA', k, ondeIA(k), `${k.pergunta}: ${cortaIA(k.resposta, 300)}`),
  notificacoes: n => linhaIA('notificacoes', n, `#${n.num || ''} unidade ${n.unidade}`, ondeIA(n), n.infracao, n.etapa, n.situacao, n.dataFato && `fato em ${fmt(n.dataFato)}`),
  visitas: v => linhaIA('visitas', v, ondeIA(v), fmt(iso(v.chegouEm)), nomeUser(v.autor), v.saiuEm ? '' : 'em andamento'),
  fornecedores: f => linhaIA('fornecedores', f, f.nome, f.servicos),
  usuarios: u => `- ${u.nome}, ${u.papel}${u.status === 'Inativo' ? ' (inativo)' : ''}${u.id === db.ui.userId ? ' (é quem está falando com você)' : ''}`,
  lembretes: l => `- ${ondeIA(l)}: ${cortaIA(l.texto, 400)}`,
};
const linhaDe = (col, x) => (LINHA_IA[col] || (y => linhaIA(col, y, y.titulo || y.nome || y.assunto || y.pergunta || '', y.condoId && ondeIA(y))))(x);
const COLECOES_IA = ['atividades', 'orcamentos', 'eventos', 'documentos', 'pagamentos', 'notificacoes', 'visitas', 'baseIA', 'fornecedores', 'condominios', 'checklists', 'terceiros', 'conselheiros', 'lembretes'];

// junta as linhas sem passar do limite e diz quantas ficaram de fora, para ela não achar que viu tudo
function emLinhas(titulo, L, max = 60) {
  let t = `${titulo}: ${L.length ? L.length : 'nada'}.`, n = 0;
  while (n < L.length && n < max && t.length + L[n].length < LIMITE_CONSULTA) t += '\n' + L[n++];
  if (n < L.length) t += `\n(mais ${L.length - n}. Peça com outro filtro, por prédio ou por data, ou procure por palavra.)`;
  return t;
}
// o registro inteiro em "campo: valor", sem os dados de contato e sem fotos
function porExtenso(x, fundo = 0) {
  if (x == null || x === '') return '';
  if (typeof x !== 'object') return typeof x === 'string' && /^data:|^blob:/.test(x) ? '' : nomeDoCodigo(x) || String(x);
  if (Array.isArray(x)) return x.slice(-30).map(y => porExtenso(y, fundo + 1)).filter(Boolean).map(y => (typeof y === 'string' && y.includes('\n') ? '\n' : '') + (fundo ? '  '.repeat(fundo) : '') + '• ' + y).join('\n');
  return Object.entries(x).filter(([k, v]) => !PRIVADOS.has(k) && !/foto|arquivo|imagem|^id$|Id$|_id$/.test(k) && v !== '' && v != null && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => { const t = porExtenso(v, fundo + 1); return t ? `${k}: ${t}` : ''; }).filter(Boolean).join(fundo ? '; ' : '\n');
}
// códigos de pessoa, prédio e fornecedor aparecem pelo nome
const nomeDoCodigo = x => typeof x === 'string' && x.length < 24 && (db.usuarios.find(u => u.id === x)?.nome || db.condominios.find(c => c.id === x)?.nome || db.fornecedores.find(f => f.id === x)?.nome);
const noPredioIA = (x, predio) => !predio || !x.condoId || x.condoId === predio;
const predioDe = p => db.condominios.some(c => c.id === p) ? p : (db.ui.condo || '');

const CONSULTAS = {
  procurar({ texto, onde, predio }) {
    predio = predioDe(predio);
    const termos = semAcento(String(texto || '')).split(/[^a-z0-9]+/).filter(t => t.length >= 3 || /\d/.test(t));
    if (!termos.length) return 'Me diga uma palavra para procurar.';
    const precisa = Math.max(1, Math.ceil(termos.length * 0.6)), achados = [];
    for (const col of COLECOES_IA.filter(c => !onde || c === onde)) for (const x of (db[col] || [])) {
      if (!noPredioIA(x, predio)) continue;
      const tudo = semAcento(porExtenso(x) + ' ' + (col === 'atividades' ? '#' + x.num : ''));
      const nota = termos.filter(t => tudo.includes(t)).length;
      if (nota >= precisa) achados.push({ nota, col, x, quando: x.fechamento || x.data || x.prazo || x.chegouEm || x.em || '' });
    }
    achados.sort((a, b) => b.nota - a.nota || String(b.quando).localeCompare(String(a.quando)));
    return emLinhas(`Achei para "${texto}"${predio ? ` em ${nomeCondo(predio)}` : ''}`, achados.map(a => linhaDe(a.col, a.x)), 25);
  },
  listar({ o_que, predio, de, ate }) {
    predio = predioDe(predio);
    const meus = col => (db[col] || []).filter(x => noPredioIA(x, predio)), noPeriodo = (d, padraoDe = '', padraoAte = '9') => d && d >= (de || padraoDe) && d <= (ate || padraoAte);
    const ab = meus('atividades').filter(aberta), porPrazo = (a, b) => (a.prazo || '9').localeCompare(b.prazo || '9');
    const L = {
      atividades_abertas: () => ab.sort(porPrazo).map(LINHA_IA.atividades),
      atividades_atrasadas: () => ab.filter(atrasada).sort(porPrazo).map(LINHA_IA.atividades),
      vencem_em_7_dias: () => ab.filter(a => a.prazo && diasAte(a.prazo) >= 0 && diasAte(a.prazo) <= 7).sort(porPrazo).map(LINHA_IA.atividades),
      moradores_esperando_resposta: () => semResposta(ab).map(a => LINHA_IA.atividades(a) + ` | ${respostaDe(a).passou ? 'passou do prazo de resposta' : 'dentro do prazo de resposta'}`),
      atividades_concluidas: () => meus('atividades').filter(a => !aberta(a) && noPeriodo(a.fechamento, desdeIA(60))).sort((a, b) => b.fechamento.localeCompare(a.fechamento)).map(LINHA_IA.atividades),
      agenda: () => meus('eventos').filter(e => noPeriodo(e.data, hojeIso(), somaDias(hojeIso(), 30))).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora)).map(LINHA_IA.eventos),
      vencimentos: () => vencimentos(predio).filter(v => noPeriodo(v.data, '', somaDias(hojeIso(), 120))).sort((a, b) => a.data.localeCompare(b.data)).map(v => `- ${v.titulo}${v.detalhe ? ` (${v.detalhe})` : ''} | ${v.tipo} | ${ondeIA(v)} | ${dataIA(v.data)}`),
      orcamentos: () => meus('orcamentos').filter(o => o.status !== 'Cancelado').map(LINHA_IA.orcamentos),
      pagamentos: () => meus('pagamentos').filter(p => de || ate ? noPeriodo(p.vencimento) : p.status !== 'Pago' || p.vencimento >= desdeIA(60)).sort((a, b) => a.vencimento.localeCompare(b.vencimento)).map(LINHA_IA.pagamentos),
      documentos: () => meus('documentos').map(LINHA_IA.documentos),
      notificacoes: () => meus('notificacoes').filter(n => noPeriodo(n.dataFato, desdeIA(365))).map(LINHA_IA.notificacoes),
      visitas: () => meus('visitas').filter(v => noPeriodo(iso(v.chegouEm), desdeIA(90))).sort((a, b) => String(b.chegouEm).localeCompare(String(a.chegouEm))).map(LINHA_IA.visitas),
      ensinamentos: () => db.baseIA.filter(k => noPredioIA(k, predio)).map(LINHA_IA.baseIA),
      lembretes: () => db.lembretes.filter(l => noPredioIA(l, predio)).map(LINHA_IA.lembretes),
      equipe: () => db.usuarios.map(LINHA_IA.usuarios),
      fornecedores: () => db.fornecedores.map(LINHA_IA.fornecedores),
      predios: () => db.condominios.map(LINHA_IA.condominios),
      conversas_whatsapp: () => [`- abertas: ${meus('conversas').filter(c => c.status !== 'Encerrada').length}, das quais ${meus('conversas').filter(c => c.status !== 'Encerrada' && c.gravidade === 'Emergência').length} de emergência. O conteúdo fica na tela Conversas.`],
    }[o_que];
    if (!L) return 'Não conheço essa lista.';
    return emLinhas(`${o_que.replace(/_/g, ' ')}${predio ? ` em ${nomeCondo(predio)}` : ' em todos os prédios'}${de || ate ? ` (de ${de ? fmt(de) : 'antes'} até ${ate ? fmt(ate) : 'depois'})` : ''}`, L());
  },
  abrir({ codigo }) {
    const [col, id] = String(codigo || '').replace(/[[\]]/g, '').split('/'), x = COLECOES_IA.concat('usuarios').includes(col) && db[col]?.find?.(y => y.id === id);
    if (!x) return `Não achei ${codigo}.`;
    let t = linhaDe(col, x);
    if (col === 'condominios') t += '\nFicha: ' + [...TOPICOS.filter(s => !['banco', 'contato'].includes(s.k)).flatMap(s => linhasDosCampos(x, s)),
      ...['corpo', 'prestadores', 'setores'].flatMap(k => (x[k] || []).filter(y => y.nome).map(y => `${y[LISTAS_FICHA[k].chave]}${k === 'setores' ? ' da administradora' : ''}: ${y.nome}`))].join('; ');
    if (col === 'atividades' && x.morador) t += `\nPedido de morador da unidade ${x.morador.unidade || '(sem unidade)'}.`;
    t += '\n\nTudo o que está no registro:\n' + porExtenso(col === 'atividades' ? { ...x, morador: undefined } : x);
    return t.length > LIMITE_CONSULTA ? t.slice(0, LIMITE_CONSULTA) + '…' : t;
  },
  numeros({ predio }) {
    predio = predioDe(predio);
    const at = db.atividades.filter(x => noPredioIA(x, predio)), ab = at.filter(aberta), espera = semResposta(ab), venc = vencimentos(predio).filter(v => v.perto);
    return [`Panorama de ${predio ? nomeCondo(predio) : 'todos os prédios'}, hoje (${hojePorExtenso()}):`,
      `- atividades abertas: ${ab.length}; atrasadas: ${ab.filter(atrasada).length}; vencem em 7 dias: ${ab.filter(a => a.prazo && diasAte(a.prazo) >= 0 && diasAte(a.prazo) <= 7).length}; em andamento: ${ab.filter(a => a.status === 'Em andamento').length}; aguardando assembleia: ${ab.filter(a => a.status === 'Aguardando assembleia').length}`,
      `- moradores esperando a primeira resposta: ${espera.length} (${espera.filter(a => respostaDe(a).passou).length} passaram do prazo)`,
      `- tempo médio para resolver: ${tmr(at)} dias`,
      `- orçamentos em aberto: ${db.orcamentos.filter(o => noPredioIA(o, predio) && !['Aprovado', 'Cancelado'].includes(o.status)).length}`,
      `- vencidos ou perto de vencer: ${venc.length} (${venc.filter(v => v.falta < 0).length} já venceram)`,
      `- compromissos hoje: ${compromissosEntre(hojeIso(), hojeIso()).filter(e => noPredioIA(e, predio)).length}`].join('\n');
  },
};
// o que aparece na conversa enquanto ela consulta, como os passos do Claude
const PASSOS_IA = {
  procurar: e => `Procurei “${cortaIA(e.texto, 40)}”${e.onde ? ` em ${e.onde}` : ''}`,
  listar: e => `Vi ${String(e.o_que || 'a lista').replace(/_/g, ' ')}${e.predio && nomeCondo(e.predio) ? ` de ${nomeCondo(e.predio)}` : ''}`,
  abrir: e => { const [col, id] = String(e.codigo || '').split('/'), x = db[col]?.find?.(y => y.id === id); return `Abri ${x ? cortaIA(x.assunto || x.titulo || x.nome || x.pergunta || 'o registro', 40) : 'um registro'}`; },
  numeros: () => 'Olhei o panorama',
  preparar_atividade: e => `Preparei: ${cortaIA(e.assunto, 40)}`,
  sugerir_lembrete: () => 'Separei algo para lembrar',
  propor_acao: e => `Preparei: ${String(e.acao || 'uma ação').replace(/_/g, ' ')}`,
  indicar_fornecedor: e => `Separei ${cortaIA(e.nome || 'um fornecedor', 40)}`,
};
function consultar(nome, entrada) {
  try {
    const f = CONSULTAS[nome];
    return f ? semContato(f(entrada || {})) : 'Ferramenta desconhecida.';
  } catch (e) { console.error(e); return 'Não consegui consultar isso agora.'; }
}
// o resumo curto que vai em toda pergunta: o resto ela busca sozinha
function orientacaoIA() {
  return semContato([`A pessoa está olhando: ${db.ui.condo ? nomeCondo(db.ui.condo) : 'todos os prédios'}.`,
    CONSULTAS.numeros({}),
    emLinhas('O que a equipe pediu para eu lembrar (vale para as próximas conversas)', db.lembretes.filter(l => !l.condoId || !db.ui.condo || l.condoId === db.ui.condo).map(LINHA_IA.lembretes), 40),
    emLinhas('Equipe', db.usuarios.filter(u => u.status !== 'Inativo').map(LINHA_IA.usuarios), 40)].join('\n\n'));
}
