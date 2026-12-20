// Cadastro grátis (banco/016_cadastro_gratis.sql): quem abre o site sem link cria o próprio espaço, sem login.
// Pede só o nome da pessoa e o do condomínio. O app gera a chave do link aqui (aleatória, 43 letras);
// o banco guarda só o resumo dela. O link é a entrada: quem perde o link perde o acesso, por isso ele aparece
// logo na entrada, com botões para copiar e mandar para o próprio WhatsApp.
//
// O espaço grátis começa limpo: o condomínio da pessoa, ela na equipe e os modelos da Sindi (checklists gerais,
// categorias, mensagens automáticas). Cuida de um condomínio só; o banco também confere.
const LIMITES_GRATIS = { condominios: 1, iaPedidos: 40, arquivosMb: 30 };
const planoGratis = () => !!ESPACO && nuvem.eu?.plano === 'gratis';
const podeCadastrarGratis = () => !COMPARTILHADO && !HOSPEDADO && typeof SUPABASE !== 'undefined' && !!SUPABASE.url;
const CHAVE_NOVO = CHAVE_ESPACO + '-novo';

function novaChave() {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// os dados de um espaço novo: nada dos exemplos, só o que serve para qualquer prédio
function dadosDoZero(nome, condominio) {
  const d = criarDadosIniciais(), cid = uid('c'), u = uid('u');
  const MODELOS = ['checklists', 'gatilhos'];
  for (const k of Object.keys(d)) if (Array.isArray(d[k]) && !MODELOS.includes(k)) d[k] = [];
  d.checklists = d.checklists.filter(c => !c.condoId);
  d.inventario = {}; d.series = {};
  d.condominios = [{ id: cid, nome: condominio, slug: emLink(condominio) || 'condominio', fluxoMorador: 'Aprovação', criadoEm: hojeIso() }];
  d.usuarios = [{ id: u, nome, email: '', papel: 'Síndico', status: 'Ativo' }];
  d.empresa = { ...d.empresa, nome, email: '', telefone: '', grupoWhats: '' };
  Object.assign(d.config, { iaPorCondo: { [cid]: true }, sindicoPrincipal: u, filtrosSalvos: [], relatoriosSalvos: [],
    appModulos: { [cid]: { chamados: true, compartilhadas: true, documentos: true, notificacoes: true, sindi: true } } });
  d.ui = { condo: cid, viewAtiv: 'lista', userId: u, boasVindasVisto: true }; // a apresentação vem depois do link (mostrarLinkNovo)
  return d;
}

acoes.comecarGratis = () => {
  if (!podeCadastrarGratis()) return;
  formulario({ titulo: 'Começar grátis', textoSalvar: 'Criar meu espaço', campos: [
    { k: '_sobre', inteiro: true, desenhar: () => `<p class="sem-margem-topo">Grátis para cuidar de um condomínio. Sem senha: você entra por um link só seu.</p>` },
    { k: 'nome', rotulo: 'Seu nome', obrig: true, inteiro: true, dica: 'Ex.: Ana Ribeiro' },
    { k: 'condominio', rotulo: 'Nome do condomínio', obrig: true, inteiro: true, dica: 'Ex.: Residencial das Palmeiras' }],
    aoSalvar: d => {
      if (d.nome.length < 2 || d.condominio.length < 2) { toast('Escreva o seu nome e o nome do condomínio.'); return false; }
      setTimeout(() => criarEspacoGratis(d), 60);
    } });
};

async function criarEspacoGratis(d) {
  const chave = novaChave();
  abrindo(true);
  try {
    const r = await fetch(`${SUPABASE.url}/rest/v1/rpc/espaco_criar_gratis`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json' },
      body: JSON.stringify({ chave, nome: d.condominio.slice(0, 120) }), signal: AbortSignal.timeout(20000) });
    if (!r.ok) { const e = await r.json().catch(() => ({})); throw Object.assign(new Error(e.message || 'erro'), { codigo: e.code }); }
  } catch (e) {
    abrindo(false);
    return toast(e.codigo === '54000' ? 'Muitos espaços foram criados daqui hoje. Tente de novo amanhã?' : 'Não consegui criar agora. Confira a internet e tente de novo.');
  }
  // o espaço novo não leva nada de outro espaço que este navegador tenha aberto antes; a demonstração fica intacta
  esquecerEspaco();
  guardado.gravar(CHAVE_ESPACO + '-pessoa', JSON.stringify(dadosDoZero(d.nome.slice(0, 120), d.condominio.slice(0, 120))));
  guardado.gravar(CHAVE_ESPACO, chave);
  guardado.gravar(CHAVE_NOVO, '1');
  history.replaceState(null, '', location.pathname + location.search);
  location.reload();
}

// logo depois de criar: o link é a chave, então ele aparece antes de tudo
function mostrarLinkNovo() {
  if (guardado.ler(CHAVE_NOVO) !== '1') return;
  guardado.gravar(CHAVE_NOVO, '');
  const link = linkEspaco(), texto = `Meu link de entrada na Sindi: ${link}`;
  abrirModal({ titulo: 'Seu espaço está pronto', corpo: `<p>Este link é a sua entrada. Sem ele, não dá para abrir o espaço em outro aparelho.</p>
      <textarea readonly class="min-alto-90" aria-label="Seu link de entrada">${esc(link)}</textarea>
      <p class="small muted">Guarde num lugar seguro e não passe para quem não é da equipe: quem tem o link entra.</p>`,
    rodape: `<a class="btn" href="https://wa.me/?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener">Mandar para o meu WhatsApp</a><button class="btn" id="btnCopiarNovo">Copiar</button><button class="btn pri" id="btnComecarNovo">Começar</button>`,
    aoAbrir: () => { $('#btnCopiarNovo').onclick = () => copiar(link, 'Link copiado.'); $('#btnComecarNovo').onclick = () => { fecharModal(); setTimeout(acoes.boasVindas, 300); }; } });
}

// no plano grátis, um condomínio: o segundo nem começa
function barrarNoGratis() {
  if (!planoGratis() || db.condominios.length < LIMITES_GRATIS.condominios) return false;
  abrirModal({ titulo: 'Um condomínio no plano grátis', corpo: `<p>No plano grátis eu cuido de um condomínio: o ${esc(db.condominios[0]?.nome || 'seu')}.</p>
      <p class="muted">Para trocar, apague o que está aqui em Meus prédios e cadastre o outro. Para cuidar de mais prédios, fale com a equipe da Sindi.</p>`,
    rodape: '<button class="btn pri" data-fechar>Entendi</button>' });
  return true;
}

const cartaoPlano = () => planoGratis()
  ? `<div class="card mt max-640"><h3>Plano grátis</h3><p class="small muted">Um condomínio, até ${LIMITES_GRATIS.iaPedidos} pedidos por dia para a IA e ${LIMITES_GRATIS.arquivosMb} MB de arquivos. O resto funciona igual.</p></div>`
  : podeCadastrarGratis()
    ? `<div class="card mt max-640"><h3>Use com o seu prédio</h3><p class="small muted">Isto é uma demonstração, com dados de exemplo. Crie o seu espaço grátis para cuidar de um condomínio de verdade.</p><button class="btn pri" data-act="comecarGratis">Começar grátis</button></div>`
    : '';

// o botão do topo e o endereço #comecar, só na demonstração
function prepararCadastro() {
  const b = $('#btnGratis'); if (b) b.hidden = !podeCadastrarGratis();
  const abrirSePedido = () => { if (location.hash === '#comecar' && podeCadastrarGratis()) { history.replaceState(null, '', location.pathname + location.search + '#/home'); render(); acoes.comecarGratis(); } };
  window.addEventListener('hashchange', abrirSePedido);
  abrirSePedido();
}
