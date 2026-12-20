// Histórico: quem mudou o quê, quando, e como era antes. Só de leitura: ninguém edita nem apaga.
//
// No espaço por link, quem anota é o banco (banco/008), a cada gravação. Na demonstração, anotarHistorico()
// compara os dados a cada salvar() e guarda no próprio navegador, no mesmo formato.
// "Quem" é o nome escolhido no topo da tela, porque a entrada por link não pede senha.
const CHAVE_HISTORICO = 'sindi-historico';

// ---------- anotar, na demonstração ----------
let historicoBase = null, historicoTimer = 0;
const FORA_DO_HISTORICO = new Set(['versao', 'envios', 'series', 'lixeira']), CAMPOS_FORA = new Set(['msgs', 'ultimaEm', 'lida', 'chave']);
const historicoLocal = () => { try { return JSON.parse(guardado.ler(CHAVE_HISTORICO)) || []; } catch (e) { return []; } };
function retratoDoBanco() { return Object.fromEntries(Object.keys(db).filter(k => !PESSOAIS.has(k) && !FORA_DO_HISTORICO.has(k)).map(k => [k, Object.fromEntries(registrosDe(k, db[k]).filter(([id]) => id).map(([id, r]) => [id, copia(r)]))])); }
function comecarHistorico() { if (!COMPARTILHADO) historicoBase = retratoDoBanco(); } // depois de abrir: o que o próprio sistema completa não é mudança de ninguém
function anotarHistorico() {
  if (!historicoBase) return;
  clearTimeout(historicoTimer); historicoTimer = setTimeout(fecharAnotacao, 400);
}
function fecharAnotacao() {
  clearTimeout(historicoTimer); if (!historicoBase) return;
  const agora = retratoDoBanco(), em = new Date().toISOString(), quem = nomeUser(db.ui.userId), novas = [];
  const soEm = (a, b) => a.filter(x => !b.some(y => iguais(x, y)));
  for (const parte of Object.keys(agora)) {
    const A = historicoBase[parte]; if (!A) continue; // parte nova do sistema: não é mudança de ninguém
    for (const id of new Set([...Object.keys(A), ...Object.keys(agora[parte])])) {
      const a = A[id] || {}, d = agora[parte][id] || {}; if (iguais(a, d)) continue;
      const acao = !A[id] ? 'criou' : !agora[parte][id] ? 'apagou' : 'mudou', antes = {}, depois = {}, r = { ...a, ...d };
      if (acao !== 'criou') for (const k of new Set([...Object.keys(a), ...Object.keys(d)])) {
        if (CAMPOS_FORA.has(k) || iguais(a[k], d[k])) continue;
        let va = a[k], vd = d[k]; if (Array.isArray(va) && Array.isArray(vd)) { const x = soEm(va, vd); vd = soEm(vd, va); va = x; if (!va.length && !vd.length) continue; }
        if (va !== undefined) antes[k] = va; if (acao === 'mudou' && vd !== undefined) depois[k] = vd;
      }
      if (acao !== 'criou' && !Object.keys(antes).length && !Object.keys(depois).length) continue;
      novas.push({ colecao: parte, registro_id: id, predio: ['condominios', 'inventario'].includes(parte) ? id : r.condoId || null, rotulo: r.assunto || r.titulo || r.nome || r.infracao || r.contato || null, quem, acao, antes, depois, em });
    }
  }
  historicoBase = agora; if (!novas.length) return;
  const L = historicoLocal(), n = (L[0]?.id || 0) + 1;
  // trocou tudo de uma vez (backup ou volta ao exemplo): uma linha só
  const entram = novas.length > 80 ? [{ colecao: '', registro_id: '', predio: null, rotulo: null, quem, acao: 'trocou', antes: {}, depois: {}, em }] : novas;
  guardado.gravar(CHAVE_HISTORICO, JSON.stringify([...entram.map((x, i) => ({ id: n + i, ...x })).reverse(), ...L].slice(0, 300)));
}
window.addEventListener('pagehide', fecharAnotacao);

async function lerHistorico(parte, id, antesDe) {
  if (ESPACO) return pedir('espaco_historico', { da_parte: parte || null, do_registro: id || null, do_predio: id ? null : db.ui.condo || null, antes_de: antesDe || null });
  if (COMPARTILHADO) return [];
  fecharAnotacao();
  return historicoLocal().filter(h => (!parte || h.colecao === parte) && (!id || h.registro_id === id) && (id || !db.ui.condo || h.predio === db.ui.condo) && (!antesDe || h.id < antesDe)).slice(0, 60);
}

// ---------- dizer em português ----------
const PARTES_HIST = { atividades: ['a atividade', '#/atividade/'], conversas: ['a conversa com'], orcamentos: ['o orçamento', '#/orcamento/'], pagamentos: ['o pagamento'], documentos: ['o documento'], fornecedores: ['o fornecedor'], condominios: ['a ficha do', '#/condominio/'], inventario: ['o inventário do'], notificacoes: ['a notificação', '#/notificacao/'],
  funcionarios: ['o funcionário'], checklists: ['o checklist'], visitas: ['a visita', '#/visita/'], eventos: ['o compromisso'], resumos: ['o resumo do mês'], conselheiros: ['o conselheiro'], consultas: ['o envio ao conselho'], usuarios: ['o usuário'], baseIA: ['o que eu sei sobre'], paraRevisar: ['uma resposta para revisar'], triagem: ['a triagem de'], gatilhos: ['a mensagem automática'], config: ['a configuração'], empresa: ['os dados da empresa'], categorias: ['as categorias de'] };
const NOMES_CAMPO = { status: 'Status', situacao: 'Situação', fechamento: 'Concluída em', solucao: 'Solução', acompanhamentos: 'Acompanhamento', seguidores: 'Quem segue', propostas: 'Proposta', etapa: 'Etapa', decisao: 'Decisão', provas: 'Provas', defesa: 'Defesa', prazoDefesa: 'Prazo de defesa', prazoCorrigir: 'Prazo para corrigir', regra: 'Regra citada', corrigidoEm: 'Corrigido em', enviadaEm: 'Enviada em', motivoEtapa: 'Por que tratar diferente', responderAte: 'Responder até', respondidoEm: 'Respondido em', proximoPasso: 'Próximo passo',
  pagoEm: 'Pago em', registradoPor: 'Registrado por', aprovadoPor: 'Aprovado por', aprovadoEm: 'Aprovado em', conselhoAprovou: 'Aprovado pelo conselho', arquivo: 'Arquivo', corpo: 'Corpo diretivo', setores: 'Contatos da administradora', prestadores: 'Prestadores', itens: 'Itens', locais: 'Locais', prazos: 'Prazos das manutenções', recado: 'Recado', chegouEm: 'Chegada', saiuEm: 'Saída', fila: 'Fila', gravidade: 'Gravidade', cadastroPendente: 'Cadastro', morador: 'Morador',
  feriasTiradas: 'Férias tiradas', desfecho: 'Desfecho', infracao: 'Infração', dataFato: 'Data do fato', unidade: 'Unidade', anexos: 'Anexos', resposta: 'Resposta', palavras: 'Palavras', ativo: 'Ligado', escada: 'Etapas', janela: 'Janela de reincidência (dias)', prazoRegularizar: 'Prazo para regularizar (dias úteis)', julga: 'Quem julga a defesa', logo: 'Logo', obrig: 'Manutenção obrigatória' };
const NOMES_CONFIG = { regras: 'regras de notificação', respostaHoras: 'prazo para responder ao morador', segundaAprovacao: 'segunda aprovação', iaLigada: 'Sindi respondendo', iaPorCondo: 'Sindi por condomínio', catalogo: 'lista de infrações', appModulos: 'aplicativo dos moradores', agenda: 'horário de atendimento', acompPublicos: 'acompanhamentos públicos', correcaoTexto: 'correção de texto', sindicoPrincipal: 'síndico principal', nome: 'nome', cnpj: 'CNPJ', email: 'e-mail', telefone: 'telefone', grupoWhats: 'grupo de WhatsApp' };
const TECNICOS = new Set(['id', 'num', 'serieId', 'dataSerie', 'decididaPor', 'checklistId', 'arquivoId', 'arquivoEm', 'slug', 'saidaDepois', 'atividadeId', 'orcamentoId', 'outras', 'conteudo', 'escolha', 'criadoEm', 'autor', 'visitaId', 'visitaItem', 'veioDe', 'ativ', 'roteiro', 'condoId', 'abertura', 'aprovadoValor']);
let rotulosHist = null;
function nomeDoCampo(parte, k) {
  // os nomes vêm dos próprios formulários
  rotulosHist = rotulosHist || Object.fromEntries(Object.entries({ atividades: CAMPOS_ATIV, eventos: CAMPOS_COMPROMISSO, fornecedores: CAMPOS_FORN, documentos: CAMPOS_DOC, pagamentos: CAMPOS_PAG, usuarios: CAMPOS_USER, baseIA: CAMPOS_BASE, gatilhos: CAMPOS_GATILHO, conselheiros: CAMPOS_MEMBRO, condominios: SECOES_CONDO.flatMap(s => s.campos || []) }).map(([p, L]) => [p, Object.fromEntries(L.map(f => [f.k, f.rotulo]))]));
  if (k === '$v') return '';
  if (k.startsWith('foto_')) return 'Foto'; if (k.startsWith('ck_') || k.startsWith('ver_')) return 'Conferência'; if (k.startsWith('reg_')) return 'Anotação'; if (k.startsWith('voto_')) return 'Resposta do conselho';
  return rotulosHist[parte]?.[k] || NOMES_CAMPO[k] || k.replace(/([A-Z])/g, ' $1').toLowerCase().replace(/^./, x => x.toUpperCase());
}
function dizerValor(k, v) {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (v === true) return 'sim'; if (v === false) return 'não';
  if (['responsavel', 'autor', 'registradoPor', 'aprovadoPor'].includes(k) || (k === 'seguidores' && typeof v === 'string')) return nomeUser(v);
  if (k === 'fornecedorId') return nomeForn(v); if (['valor', 'conselhoAprovou'].includes(k)) return brl(v); if (k === 'logo') return 'imagem';
  if (Array.isArray(v)) return v.map(x => dizerValor(k, x)).filter(Boolean).join('; ');
  if (typeof v === 'object') return k === 'propostas' ? `${nomeForn(v.fornecedorId)}${v.valor ? ', ' + brl(v.valor) : ''} (${String(v.status || '').toLowerCase()})`
    : [v.arquivo, v.voto, v.sit, v.r, v.texto, v.obs, v.comentario, v.nome, v.titulo, v.t, v.funcao || v.servico || v.cargo, v.telefone].filter(x => typeof x === 'string' && x).join(', ') || Object.entries(v).filter(([c]) => !TECNICOS.has(c)).map(([c, x]) => `${c.startsWith('$') ? '' : nomeDoCampo('', c) + ': '}${dizerValor(c, x)}`).join(', ');
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return fmt(s); if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return horaDoVoto(s);
  return s.length > 180 ? s.slice(0, 180) + '…' : s;
}
// uma linha do histórico em partes prontas para desenhar; nulo quando só mudou coisa interna
function dizerMudanca(h) {
  if (h.acao === 'trocou') return { frase: 'trocou todos os dados (backup ou volta ao exemplo)', mudas: [] };
  const [nome, ir] = PARTES_HIST[h.colecao] || ['um registro'], minusculo = NOMES_CONFIG[h.registro_id];
  const qual = h.colecao === 'inventario' ? nomeCondo(h.registro_id) : h.colecao === 'visitas' ? nomeCondo(h.predio) : h.colecao === 'resumos' ? nomeMes(h.registro_id.slice(-7)) : ['config', 'empresa', 'categorias'].includes(h.colecao) ? minusculo || h.registro_id : h.rotulo || (h.colecao === 'triagem' ? h.registro_id : '');
  const mudas = h.acao !== 'mudou' ? [] : [...new Set([...Object.keys(h.antes), ...Object.keys(h.depois)])].filter(k => !TECNICOS.has(k)).map(k => {
    const a = dizerValor(k, h.antes[k]), d = dizerValor(k, h.depois[k]), lista = Array.isArray(h.depois[k] ?? h.antes[k]);
    return a === d ? null : { campo: nomeDoCampo(h.colecao, k), antes: a, depois: d || (lista && a ? '' : 'vazio'), saiu: lista && a && !d };
  }).filter(Boolean);
  if (h.acao === 'mudou' && !mudas.length) return null;
  const L = { atividades: 'atividades', orcamentos: 'orcamentos', condominios: 'condominios', visitas: 'visitas', notificacoes: 'notificacoes' }[h.colecao], existe = L && db[L].some(x => x.id === h.registro_id);
  return { frase: `${{ criou: 'criou', apagou: 'apagou', voltou: 'trouxe de volta' }[h.acao] || 'mudou'} ${nome}`, qual, ir: existe ? ir + h.registro_id : '', mudas };
}

// ---------- tela ----------
let historicoVisto = { chave: '', linhas: [], acabou: false };
rotas.historico = (parte = '', id = '') => {
  const chave = `${parte}|${id}|${db.ui.condo}`; if (historicoVisto.chave !== chave) historicoVisto = { chave, linhas: [], acabou: false };
  depois(() => buscarHistorico(parte, id));
  return `${id ? '<button class="btn sm mb" data-act="voltarDoHistorico">← Voltar</button>' : ''}<h1>Histórico</h1><p class="sub">${id ? 'Tudo o que mudou aqui, do mais novo para o mais antigo.' : 'Quem mudou o quê, e quando. Ninguém edita nem apaga esta lista.'}</p>
  <section class="card" id="historico">${desenharHistorico()}</section>
  <p class="small muted mt">${ESPACO ? 'O banco anota sozinho, desde 16/12/2026, e guarda por dois anos. O nome é o que está escolhido no topo da tela: como a entrada é pelo link, sem senha, vale a confiança de cada um usar o próprio nome.' : 'Nesta demonstração, guardo as últimas 300 mudanças feitas neste navegador.'} As conversas do WhatsApp ficam na própria conversa.</p>`;
};
acoes.voltarDoHistorico = () => history.back();
acoes.historicoDe = arg => { if (modalMexido) return fecharSeVazio(); const [parte, id] = arg.split('|'); fecharModal(); location.hash = `#/historico/${parte}/${encodeURIComponent(id)}`; };
async function buscarHistorico(parte, id, mais) {
  const V = historicoVisto, quero = V.chave;
  try {
    const L = await lerHistorico(parte, id, mais ? V.linhas.at(-1)?.id : null); if (historicoVisto.chave !== quero) return;
    if (mais) V.linhas.push(...L); else { const ja = new Set(L.map(x => x.id)); V.linhas = [...L, ...V.linhas.filter(x => !ja.has(x.id) && L.length && x.id < L.at(-1).id)]; }
    if (mais || V.linhas.length <= 60) V.acabou = L.length < 60;
    V.leu = true;
  } catch (e) { V.erro = !V.linhas.length; }
  const el = $('#historico'); if (el) el.innerHTML = desenharHistorico();
}
acoes.maisHistorico = () => { const [parte, id] = historicoVisto.chave.split('|'); buscarHistorico(parte, id, true); };
function desenharHistorico() {
  const V = historicoVisto; if (V.erro) return '<p class="muted" style="margin:0">Não consegui ler o histórico agora. Confira a internet e recarregue.</p>';
  let dia = ''; const linhas = V.linhas.map(h => {
    const m = dizerMudanca(h); if (!m) return '';
    const d = iso(h.em), novo = d !== dia; dia = d;
    return `${novo ? `<h3 class="dia-hist">${d === hojeIso() ? 'Hoje' : fmt(d)}</h3>` : ''}<div class="fileira"><div><b>${esc(h.quem || 'Alguém')}</b> ${esc(m.frase)} ${m.ir ? `<a href="${m.ir}">${esc(m.qual)}</a>` : m.qual ? `<b>${esc(m.qual)}</b>` : ''}</div>
      ${m.mudas.map(x => `<div class="small muda">${x.campo ? `<span class="muted">${esc(x.campo)}:</span> ` : ''}${x.saiu ? `saiu ${esc(x.antes)}` : `${x.antes ? `<s>${esc(x.antes)}</s> → ` : ''}${esc(x.depois)}`}</div>`).join('')}
      <div class="small muted">${horaDe(h.em)}${h.predio && h.colecao !== 'condominios' && condo(h.predio) ? ' · ' + esc(nomeCondo(h.predio)) : ''}</div></div>`;
  }).join('');
  return (linhas || `<p class="muted" style="margin:0">${V.leu ? 'Nada mudou ainda. Assim que alguém mexer em alguma coisa, aparece aqui.' : 'Buscando…'}</p>`) + (V.leu && !V.acabou && V.linhas.length >= 60 ? '<button class="btn sm mt" data-act="maisHistorico">Mostrar mais</button>' : '');
}
const botaoHistorico = (parte, id) => `<button data-act="historicoDe" data-arg="${parte}|${esc(id)}">Histórico</button>`;
