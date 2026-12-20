// Cadastro grátis (banco/016_cadastro_gratis.sql): quem abre o site sem link cria o próprio espaço, sem login.
// Pede o contato de quem cria (nome, WhatsApp, e-mail, papel) e o básico do condomínio (nome, cidade, unidades).
// O contato vai para a área do dono (dono.html), para a equipe da Sindi falar com a pessoa e mandar o link de novo. O app gera a chave do link aqui (aleatória, 43 letras);
// o banco guarda só o resumo dela. O link é a entrada: quem perde o link perde o acesso, por isso ele aparece
// logo na entrada, com botões para copiar e mandar para o próprio WhatsApp.
//
// O espaço grátis começa limpo: o condomínio da pessoa, ela na equipe e os modelos da Sindi (checklists gerais,
// categorias, mensagens automáticas). Cuida de um condomínio só; o banco também confere.
const LIMITES_GRATIS = { condominios: 1, iaPedidos: 300, arquivosMb: 30 };
const planoGratis = () => !!ESPACO && nuvem.eu?.plano === 'gratis';
const podeCadastrarGratis = () => !COMPARTILHADO && !HOSPEDADO && typeof SUPABASE !== 'undefined' && !!SUPABASE.url;
const CHAVE_NOVO = CHAVE_ESPACO + '-novo';

function novaChave() {
  const b = new Uint8Array(32); crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// os dados de um espaço novo: nada dos exemplos, só o que serve para qualquer prédio
function dadosDoZero(f) {
  const nome = f.nome.slice(0, 120), condominio = f.condominio.slice(0, 120), d = criarDadosIniciais(), cid = uid('c'), u = uid('u');
  const MODELOS = ['checklists', 'gatilhos'];
  for (const k of Object.keys(d)) if (Array.isArray(d[k]) && !MODELOS.includes(k)) d[k] = [];
  d.checklists = d.checklists.filter(c => !c.condoId);
  d.inventario = {}; d.series = {};
  d.condominios = [{ id: cid, nome: condominio, slug: emLink(condominio) || 'condominio', fluxoMorador: 'Aprovação', criadoEm: hojeIso(), ...(f.cidade ? { cidade: f.cidade } : {}), ...(f.unidades ? { unidades: Number(f.unidades) } : {}) }];
  d.usuarios = [{ id: u, nome, email: f.email || '', telefone: f.telefone || '', papel: f.papel || 'Síndico', status: 'Ativo' }];
  d.empresa = { ...d.empresa, nome, email: f.email || '', telefone: f.telefone || '', grupoWhats: '' };
  Object.assign(d.config, { iaPorCondo: { [cid]: true }, sindicoPrincipal: u, filtrosSalvos: [], relatoriosSalvos: [],
    appModulos: { [cid]: { chamados: true, compartilhadas: true, documentos: true, notificacoes: true, sindi: true } } });
  d.ui = { condo: cid, viewAtiv: 'lista', userId: u, boasVindasVisto: true }; // a apresentação vem depois do link (mostrarLinkNovo)
  return d;
}

const CAMPOS_CADASTRO = [
    { k: 'nome', rotulo: 'Seu nome', obrig: true, dica: 'Ex.: Ana Ribeiro' },
    { k: 'telefone', rotulo: 'WhatsApp', obrig: true, tipo: 'tel', dica: 'Ex.: (11) 98888-7777' },
    { k: 'email', rotulo: 'E-mail', tipo: 'email', dica: 'Ex.: ana@email.com' },
    { k: 'papel', rotulo: 'Você é', tipo: 'select', opcoes: ['Síndico profissional', 'Síndico morador', 'Administradora', 'Subsíndico ou conselheiro', 'Outro'] },
    { k: 'condominio', rotulo: 'Nome do condomínio', obrig: true, dica: 'Ex.: Residencial das Palmeiras' },
    { k: 'cidade', rotulo: 'Cidade', dica: 'Ex.: Vitória' },
    { k: 'unidades', rotulo: 'Quantas unidades', tipo: 'number' },
    { k: '_lgpd', inteiro: true, desenhar: () => `<p class="small muted sem-margem">A equipe da Sindi usa o seu contato só para falar com você sobre a Sindi e mandar o seu link, se você perder.</p>` }];
// devolve o que falta, ou nada se está tudo certo
function faltaNoCadastro(d) {
  if (d.nome.length < 2 || d.condominio.length < 2) return 'Escreva o seu nome e o nome do condomínio.';
  if (String(d.telefone).replace(/\D/g, '').length < 10) return 'Confira o WhatsApp, com o DDD.';
  return '';
}
// quem já trabalhou na Sindi deste navegador (antes de existir o cadastro) continua com o que preencheu
const CHAVE_LOCAL = 'sindi-local';
function trabalhoNoNavegador() {
  const semente = new Set(); const d0 = criarDadosIniciais();
  for (const k of Object.keys(d0)) if (Array.isArray(d0[k])) for (const x of d0[k]) if (x && x.id) semente.add(k + ':' + x.id);
  let novos = 0; for (const k of Object.keys(db)) if (Array.isArray(db[k])) for (const x of db[k]) if (x && x.id && !semente.has(k + ':' + x.id)) novos++;
  const mudancas = historicoLocal().length;
  return novos || mudancas ? { novos, mudancas, predios: db.condominios.filter(c => c.criadoEm).map(c => c.nome) } : null;
}
acoes.comecarGratis = () => { if (podeCadastrarGratis()) { guardado.gravar(CHAVE_LOCAL, ''); location.hash = ''; telaDeEntrada(); } };

// ---------- a tela de entrada: o cadastro vem antes do sistema ----------
// Aparece para quem abre a Sindi sem um link de espaço. Devolve true quando aparece (o sistema espera).
function telaDeEntrada() {
  if (!podeCadastrarGratis() || ESPACO) return false;
  if (guardado.ler(CHAVE_LOCAL) === '1' && location.hash !== '#comecar') return false;
  const meu = trabalhoNoNavegador();
  fecharModal(); document.body.classList.add('fechado');
  $('#entrada')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div id="entrada" class="entrada entrada-cadastro"><div class="cartao">
    <img class="cena" src="img/cena-jardim.png" alt="A Sindi acenando no jardim do prédio">
    <div class="miolo">${meu ? `<div class="aviso-pauta abaixo-10"><b>Neste navegador está o que você já preencheu na Sindi</b>${meu.predios.length ? `: ${esc(meu.predios.join(', '))}` : ''}.
      <p class="small sem-margem">Nada foi apagado. Abra para continuar de onde parou.</p><button class="btn pri acima-8" id="btnMeuTrabalho">Abrir o que eu já preenchi</button></div>` : ''}
      <div class="etiqueta">Sindi · Gestão de condomínio</div><h1 class="titulo-calmo">Comece a usar a <span class="junto">Sindi <span class="predinho" aria-hidden="true"></span></span></h1>
      <p class="muted sem-margem-topo">Grátis para cuidar de um condomínio. Sem senha: você recebe um link só seu e entra por ele.</p>
      <form class="grid g2" id="formEntrada" onsubmit="return false">${CAMPOS_CADASTRO.map(f => `<div class="${f.inteiro ? 'linha-inteira' : ''}">${campo(f, '')}</div>`).join('')}</form>
      <p id="msgEntrada" role="status" aria-live="polite"></p>
      <button class="btn pri" id="btnEntrar">Criar meu espaço</button>
      <p class="small muted centro acima-12">Já tem o seu link? Abra o link que você recebeu.</p>
    </div></div></div>`);
  const raiz = $('#entrada'), msg = t => { $('#msgEntrada').textContent = t; };
  // o celular sugere nome, telefone e e-mail, e abre o teclado certo em cada campo
  for (const [k, auto, modo] of [['nome', 'name'], ['telefone', 'tel', 'tel'], ['email', 'email', 'email'], ['cidade', 'address-level2'], ['unidades', 'off', 'numeric']]) {
    const el = $(`[name="${k}"]`, raiz); if (!el) continue; el.autocomplete = auto; if (modo) el.inputMode = modo;
  }
  $('#formEntrada').addEventListener('input', e => e.target.closest('.falta')?.classList.remove('falta'));
  $('#formEntrada').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#btnEntrar').click(); } });
  $('#btnEntrar').onclick = () => {
    const d = lerCampos(CAMPOS_CADASTRO, raiz), falta = CAMPOS_CADASTRO.filter(f => f.obrig && !d[f.k]);
    if (falta.length) { falta.forEach(f => $(`[name="${f.k}"]`, raiz)?.closest('.f')?.classList.add('falta')); $(`[name="${falta[0].k}"]`, raiz)?.focus(); return msg('Falta só: ' + falta.map(f => f.rotulo).join(', ')); }
    const erro = faltaNoCadastro(d); if (erro) return msg(erro);
    // um toque só: com a internet lenta, o segundo toque não cria outro espaço
    const b = $('#btnEntrar'); if (b.disabled) return;
    b.disabled = true; b.textContent = 'Criando o seu espaço…'; msg('');
    criarEspacoGratis(d).finally(() => { if (document.contains(b)) { b.disabled = false; b.textContent = 'Criar meu espaço'; } });
  };
  if (meu) $('#btnMeuTrabalho').onclick = () => { guardado.gravar(CHAVE_LOCAL, '1'); raiz.remove(); document.body.classList.remove('fechado'); history.replaceState(null, '', location.pathname + location.search + '#/home'); render(); comecarExperiencia(); };
  else setTimeout(() => $('[name="nome"]', raiz)?.focus(), 50);
  return true;
}

async function criarEspacoGratis(d) {
  const chave = novaChave();
  abrindo(true);
  try {
    const r = await fetch(`${SUPABASE.url}/rest/v1/rpc/espaco_criar_gratis`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json' },
      body: JSON.stringify({ chave, nome: d.condominio.slice(0, 120), contato: { nome: d.nome, telefone: d.telefone, email: d.email, papel: d.papel, cidade: d.cidade, unidades: d.unidades ? String(d.unidades) : '' } }), signal: AbortSignal.timeout(20000) });
    if (!r.ok) { const e = await r.json().catch(() => ({})); throw Object.assign(new Error(e.message || 'erro'), { codigo: e.code }); }
  } catch (e) {
    abrindo(false);
    const t = e.codigo === '54000' ? 'Muitos espaços foram criados daqui hoje. Tente de novo amanhã?' : 'Não consegui criar agora. Confira a internet e tente de novo.';
    return $('#msgEntrada') ? ($('#msgEntrada').textContent = t) : toast(t);
  }
  // o espaço novo não leva nada de outro espaço que este navegador tenha aberto antes; a demonstração fica intacta
  esquecerEspaco();
  guardado.gravar(CHAVE_ESPACO + '-pessoa', JSON.stringify(dadosDoZero(d)));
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
  const abrirSePedido = () => { if (location.hash === '#comecar' && !$('#entrada')) telaDeEntrada(); };
  window.addEventListener('hashchange', abrirSePedido);
  abrirSePedido();
}
