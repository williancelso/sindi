// Dados da equipe online, no banco Supabase (config.js).
// Dois jeitos de entrar: pelo link do espaço (sem login, para testes) ou com login (só a equipe).
// Nos dois, quem entra vê os mesmos condomínios, atividades e conversas,
// e as mudanças de um chegam na tela dos outros sozinhas.
//
// Cada atividade, conversa, fornecedor, campo da configuração etc. é uma linha própria no banco
// (tabela "registro"). O app manda só os campos que mudaram e o banco junta com o que já está lá.
// Assim, duas pessoas mexendo ao mesmo tempo não apagam o trabalho uma da outra.
//
// O que é de cada pessoa (filtros, usuário escolhido, conversa com a Sindi) fica no navegador dela.
// Sem banco configurado (abrindo o index.html no computador), tudo continua só no navegador.
// Como página do Claude, o app usa os downloads e o ditado do Claude, sem banco.
const HOSPEDADO = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const COM_LOGIN = !HOSPEDADO && typeof SUPABASE !== 'undefined' && !!SUPABASE.url && SUPABASE.login;
// espaço por link: a chave vem no endereço uma vez e fica guardada, para a pessoa voltar direto
const CHAVE_ESPACO = 'sindi-espaco';
// resgate (#meu-trabalho): abre o que a pessoa preencheu neste navegador sem link (guardado em sindi-v1),
// mesmo que depois ela tenha criado um espaço. O link do espaço fica guardado à parte, sem se perder.
if (location.hash === '#meu-trabalho') {
  const antes = guardado.ler(CHAVE_ESPACO); if (antes) guardado.gravar(CHAVE_ESPACO + '-antes', antes);
  guardado.gravar(CHAVE_ESPACO, ''); guardado.gravar('sindi-local', '1');
  history.replaceState(null, '', location.pathname + location.search + '#/home');
}
const ESPACO = (() => {
  if (HOSPEDADO || COM_LOGIN || typeof SUPABASE === 'undefined' || !SUPABASE.url) return '';
  const m = /^#espaco=([\w-]{20,})$/.exec(location.hash);
  if (m) { guardado.gravar(CHAVE_ESPACO, m[1]); history.replaceState(null, '', location.pathname + location.search); return m[1]; }
  return guardado.ler(CHAVE_ESPACO) || '';
})();
const COMPARTILHADO = COM_LOGIN || !!ESPACO; // os dados ficam no banco, não no navegador
if (ESPACO) CHAVE = CHAVE_ESPACO + '-pessoa'; // a demonstração que a pessoa tinha neste navegador fica intacta
const PESSOAIS = new Set(['ui', 'conversaSindi', 'historicoSindi']);
// em lista, cada item é um registro; o id dele vem daqui (o padrão é o campo "id")
const ID_NA_LISTA = { lixeira: x => x.item && x.item.id, triagem: x => x.id || x.assunto }; // a triagem de antes não tinha id: o assunto continua valendo para ela
const nuvem = {
  tipo: '', sb: null, email: '', pessoa: null, gravar: null,
  pronto: false, pendente: false, timer: 0, fila: Promise.resolve(),
  base: {},   // o que o banco tem, como este navegador viu por último: { tipo, v } ou { tipo, itens: { id: registro } }
  ordem: {},  // posição de cada item nas listas: ordem[parte][id]
  versao: 0, envios: 0, falhou: false, // espaço por link: até onde já leu, quantos envios fez, se o último falhou
  parado: 0,  // hora do último erro que não se resolve tentando de novo (espaço cheio): espera antes de repetir
  espera: null, // mudanças que chegaram antes da primeira leitura terminar
  pendentes: [], // envios que o banco ainda não confirmou; ficam também no aparelho, para não se perderem ao fechar
  eu: null,      // espaço por link: { usuario, cuida, geral }. usuario vazio = entrou pelo link geral da equipe
  pessoas: null, // quem da equipe tem o próprio link (sem a chave)
  relogio: 0,
  meus: new Map() // itens que este navegador acabou de pôr numa lista (ex.: um acompanhamento), para não sumirem se outra pessoa gravar a mesma lista junto
};
const CHAVE_PENDENTE = CHAVE_ESPACO + '-pendente';
const MAX_LOTE = 400; // o banco recusa lote grande: o envio vai em partes
let capDownloads = null, capDitado = null;

// ---------- utilidades ----------
// a mesma informação sempre vira o mesmo texto, mesmo que o banco mude a ordem dos campos
const canonico = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(c => [c, x[c]])) : x);
const iguais = (a, b) => canonico(a) === canonico(b);
const copia = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const objeto = v => !!v && typeof v === 'object' && !Array.isArray(v);
const tipoDe = v => Array.isArray(v) ? 'lista' : objeto(v) ? 'mapa' : 'valor';
// no banco, todo registro é um objeto: texto, número e lista vão embrulhados
const embrulha = v => objeto(v) ? v : { $v: v };
const desembrulha = d => objeto(d) && Object.keys(d).length === 1 && '$v' in d ? d.$v : d;
const idNaLista = (parte, x) => { const f = ID_NA_LISTA[parte]; const id = objeto(x) ? (f ? f(x) : x.id) : undefined; return id === undefined || id === null ? '' : String(id); };
// [id, registro] de cada item de uma parte, na ordem da tela
// duas pessoas criando item ao mesmo tempo podem cair na mesma posição: aí desempata pelo id
const antesNaLista = (o1, id1, o2, id2) => o1 < o2 || (o1 === o2 && id1 < id2);
const registrosDe = (parte, v) => Array.isArray(v) ? v.map(x => [idNaLista(parte, x), embrulha(x)]) : Object.entries(v).map(([k, x]) => [k, embrulha(x)]);
function diferenca(antes, agora) {
  const dados = {}, removidas = [];
  for (const k of Object.keys(agora)) if (!(k in antes) || !iguais(antes[k], agora[k])) dados[k] = agora[k];
  for (const k of Object.keys(antes)) if (!(k in agora)) removidas.push(k);
  return Object.keys(dados).length || removidas.length ? { dados, removidas } : null;
}
// o que fica no navegador quando os dados estão no banco: só o que é da pessoa
function soDaPessoa() {
  if (!COMPARTILHADO) return db;
  const fica = { versao: db.versao };
  for (const k of PESSOAIS) if (db[k] !== undefined) fica[k] = db[k];
  return fica;
}

// ---------- enviar o que mudou ----------
function sincronizar() {
  if (!nuvem.gravar || !nuvem.pronto) return;
  clearTimeout(nuvem.timer);
  nuvem.timer = setTimeout(enviarMudancas, 500);
}
// item novo numa lista ganha uma posição entre os vizinhos, sem mexer na posição dos outros
function posicionarNovos(regs, ord) {
  for (let i = 0; i < regs.length; i++) {
    const id = regs[i][0]; if (!id || ord[id] !== undefined) continue;
    let antes, depois;
    for (let j = i - 1; j >= 0 && antes === undefined; j--) antes = ord[regs[j][0]];
    for (let j = i + 1; j < regs.length && depois === undefined; j++) depois = ord[regs[j][0]];
    ord[id] = antes === undefined ? (depois === undefined ? 0 : depois - 1) : depois === undefined ? antes + 1 : (antes + depois) / 2;
  }
}
// o que ainda não foi confirmado fica guardado no aparelho; na próxima abertura, volta para a tela e sobe
function guardarPendentes() {
  if (!COMPARTILHADO) return;
  guardado.gravar(CHAVE_PENDENTE, nuvem.pendentes.length ? JSON.stringify({ e: ESPACO.slice(-8) || nuvem.email, lotes: nuvem.pendentes.map(p => p.lote) }) : '');
}
function reaplicarPendentes() {
  let g; try { g = JSON.parse(guardado.ler(CHAVE_PENDENTE) || 'null'); } catch (e) { g = null; }
  guardado.gravar(CHAVE_PENDENTE, '');
  if (!g || g.e !== (ESPACO.slice(-8) || nuvem.email) || !Array.isArray(g.lotes)) return;
  for (const lote of g.lotes) for (const r of lote) {
    if (r.colecao === '_') { if (r.acao === 'substituir' && r.dados?.tipo === 'valor') db[r.id] = copia(r.dados.v); continue; }
    const local = db[r.colecao]; if (local === undefined || PESSOAIS.has(r.colecao)) continue;
    const lista = Array.isArray(local), pos = lista ? local.findIndex(x => idNaLista(r.colecao, x) === r.id) : -1;
    const atual = lista ? local[pos] : local[r.id];
    if (r.acao === 'apagar') { if (lista) { if (pos >= 0) local.splice(pos, 1); } else delete local[r.id]; continue; }
    if (r.acao === 'substituir') { const v = desembrulha(copia(r.dados)); if (lista) pos >= 0 ? (local[pos] = v) : local.push(v); else local[r.id] = v; continue; }
    if (r.acao === 'juntar' && objeto(atual)) { Object.assign(atual, copia(r.dados)); for (const k of r.removidas || []) delete atual[k]; }
  }
}
// lista mudada aqui: guarda os itens novos por um tempo (ver receber)
function anotarMeus(parte, id, antes, agora) {
  const hora = Date.now();
  for (const [k, v] of Object.entries(agora)) {
    if (!Array.isArray(v)) continue;
    const ja = new Set((Array.isArray(antes?.[k]) ? antes[k] : []).map(canonico));
    const novos = v.filter(x => !ja.has(canonico(x)));
    if (novos.length) nuvem.meus.set(`${parte}|${id}|${k}`, { hora, itens: novos.map(copia) });
  }
  for (const [c, m] of nuvem.meus) if (hora - m.hora > 120000) nuvem.meus.delete(c);
}
function enviarMudancas() {
  const lote = [];
  for (const parte of Object.keys(db)) {
    if (PESSOAIS.has(parte)) continue;
    const v = copia(db[parte]), tipo = tipoDe(v);
    let b = nuvem.base[parte];
    if (!b || b.tipo !== tipo) { // parte nova no banco (ou que mudou de forma)
      if (b && b.itens) for (const id of Object.keys(b.itens)) lote.push({ acao: 'apagar', colecao: parte, id });
      lote.push({ acao: 'substituir', colecao: '_', id: parte, dados: tipo === 'valor' ? { tipo, v } : { tipo } });
      b = nuvem.base[parte] = tipo === 'valor' ? { tipo, v: copia(v) } : { tipo, itens: {} };
      nuvem.ordem[parte] = {};
      if (tipo === 'valor') continue;
    }
    if (tipo === 'valor') {
      if (!iguais(v, b.v)) { lote.push({ acao: 'substituir', colecao: '_', id: parte, dados: { tipo, v } }); b.v = copia(v); }
      continue;
    }
    const regs = registrosDe(parte, v), ord = nuvem.ordem[parte] || (nuvem.ordem[parte] = {}), vistos = new Set();
    if (tipo === 'lista') posicionarNovos(regs, ord);
    for (const [id, reg] of regs) {
      if (!id || vistos.has(id)) continue;
      vistos.add(id);
      const antes = b.itens[id];
      if (!antes) lote.push({ acao: 'substituir', colecao: parte, id, dados: reg, ordem: tipo === 'lista' ? ord[id] : null });
      else { const d = diferenca(antes, reg); if (!d) continue; anotarMeus(parte, id, antes, d.dados); lote.push({ acao: 'juntar', colecao: parte, id, dados: d.dados, removidas: d.removidas }); }
      b.itens[id] = copia(reg);
    }
    for (const id of Object.keys(b.itens)) if (!vistos.has(id)) { lote.push({ acao: 'apagar', colecao: parte, id }); delete b.itens[id]; delete ord[id]; }
  }
  if (!lote.length) return;
  // o que falhou antes já entrou de novo neste envio (esquecer): sai da lista de pendentes
  nuvem.pendentes = nuvem.pendentes.filter(p => !p.falhou);
  nuvem.envios++;
  const quem = nomeUser(db.ui.userId); // vai para o histórico
  for (let i = 0; i < lote.length; i += MAX_LOTE) {
    const p = { lote: lote.slice(i, i + MAX_LOTE), falhou: false };
    nuvem.pendentes.push(p);
    nuvem.fila = nuvem.fila.then(() => nuvem.gravar(p.lote, quem)).then(() => {
      nuvem.pendentes = nuvem.pendentes.filter(x => x !== p); guardarPendentes();
      if (!nuvem.pendentes.some(x => x.falhou)) { nuvem.falhou = false; nuvem.parado = 0; faixa(''); }
    }, e => {
      esquecer(p.lote); p.falhou = true; nuvem.falhou = true; guardarPendentes();
      faixa(avisoDoErro(e));
    });
  }
  guardarPendentes();
}
// o erro diz se adianta tentar de novo: sem internet, sim; espaço cheio ou link vencido, não
function avisoDoErro(e) {
  const msg = String(e?.message || '');
  if (e?.codigo === 'P0002') { nuvem.parado = Infinity; return 'Esse link não vale mais. O que você fez agora ficou guardado neste aparelho. Peça o link novo para a equipe.'; }
  if (/espaço cheio/.test(msg)) { nuvem.parado = Date.now(); return 'O espaço da equipe chegou ao limite. O que você fez ficou guardado neste aparelho. Fale com quem cuida da Sindi.'; }
  if (/plano grátis/.test(msg)) { nuvem.parado = Date.now(); return 'No plano grátis eu cuido de um condomínio. O segundo ficou só neste aparelho: apague um dos dois para eu guardar o resto.'; }
  if (/ação desconhecida|lote grande/.test(msg)) { nuvem.parado = Date.now(); return 'Não consegui guardar uma mudança no banco. Ela ficou neste aparelho, e eu tento de novo daqui a pouco.'; }
  return ESPACO ? 'Sem conexão com o banco agora. O que você fez ficou guardado neste aparelho e sobe quando a conexão voltar.' : 'Não consegui salvar online agora. Tento de novo na próxima mudança.';
}
// o envio falhou: desfaz o que este navegador achava que o banco já tinha, para mandar de novo.
// Na junção, só os campos mandados voltam a contar como mudados: o resto que outra pessoa mudou não é regravado
function esquecer(lote) {
  for (const r of lote) {
    if (r.colecao === '_') { delete nuvem.base[r.id]; continue; }
    const b = nuvem.base[r.colecao]; if (!b || !b.itens) continue;
    if (r.acao === 'apagar') b.itens[r.id] = {};
    else if (r.acao === 'juntar' && objeto(b.itens[r.id])) { const it = b.itens[r.id]; for (const k of Object.keys(r.dados || {})) delete it[k]; for (const k of r.removidas || []) it[k] = null; }
    else delete b.itens[r.id];
  }
}
// listas dentro de um registro (acompanhamentos, mensagens): junta o que veio do banco com o que foi posto aqui,
// para que duas pessoas escrevendo ao mesmo tempo não apaguem o item uma da outra
function juntarListas(parte, id, antes, banco, aqui, meu) {
  for (const [k, s] of Object.entries(banco)) {
    if (!Array.isArray(s)) continue;
    const temS = new Set(s.map(canonico)), a0 = Array.isArray(antes?.[k]) ? antes[k] : [], temA = new Set(a0.map(canonico));
    if (meu && k in meu.dados && Array.isArray(aqui?.[k])) {
      const l = aqui[k], temL = new Set(l.map(canonico));
      // fica o que está aqui (menos o que outra pessoa tirou), e entra o que outra pessoa pôs
      meu.dados[k] = [...l.filter(x => !(temA.has(canonico(x)) && !temS.has(canonico(x)))), ...s.filter(x => !temA.has(canonico(x)) && !temL.has(canonico(x)))];
      continue;
    }
    // sem mudança pendente aqui: o banco pode ter perdido um item que este navegador acabou de mandar,
    // quando a outra pessoa gravou a lista dela por cima. Se o banco também ganhou itens novos, foi isso: devolve o nosso
    const m = nuvem.meus.get(`${parte}|${id}|${k}`);
    if (!m || Date.now() - m.hora > 120000 || !s.some(x => !temA.has(canonico(x)))) continue;
    const faltam = m.itens.filter(x => !temS.has(canonico(x)));
    if (faltam.length) banco[k] = [...s, ...faltam];
  }
}

// ---------- receber ----------
// aplica uma linha que mudou no banco. Se a pessoa aqui mudou campos que ainda não foram enviados,
// esses campos ficam como ela deixou (e seguem no próximo envio); o resto vem do banco.
function receber(evento, linha) {
  const parte = linha.colecao, id = linha.id;
  if (parte === '_') {
    if (evento === 'apagar' || PESSOAIS.has(id)) return false;
    const tipo = linha.dados.tipo, b = nuvem.base[id];
    if (tipo === 'valor') {
      if (b && b.tipo === 'valor' && iguais(b.v, linha.dados.v)) return false;
      nuvem.base[id] = { tipo, v: copia(linha.dados.v) }; db[id] = copia(linha.dados.v);
      return true;
    }
    if (b && b.tipo === tipo) return false;
    nuvem.base[id] = { tipo, itens: {} }; nuvem.ordem[id] = {};
    if (tipoDe(db[id]) !== tipo) db[id] = tipo === 'lista' ? [] : {};
    return true;
  }
  if (PESSOAIS.has(parte)) return false;
  const b = nuvem.base[parte], local = db[parte];
  if (!b || !b.itens || local === undefined) return false;
  const lista = Array.isArray(local), ord = nuvem.ordem[parte] || (nuvem.ordem[parte] = {});
  const pos = lista ? local.findIndex(x => idNaLista(parte, x) === id) : -1;
  const aqui = lista ? (pos >= 0 ? embrulha(local[pos]) : undefined) : (id in local ? embrulha(local[id]) : undefined);
  if (evento === 'apagar') {
    if (!(id in b.itens) && aqui === undefined) return false;
    delete b.itens[id]; delete ord[id];
    if (lista) { if (pos >= 0) local.splice(pos, 1); } else delete local[id];
    return true;
  }
  const antes = b.itens[id];
  if (linha.ordem !== null && linha.ordem !== undefined) ord[id] = linha.ordem;
  if (antes && iguais(antes, linha.dados)) return false; // é o eco do que este navegador mandou
  b.itens[id] = copia(linha.dados);
  if (antes && aqui === undefined) return false; // apagado aqui, ainda não enviado: segue apagado
  const novo = copia(linha.dados);
  const meu = antes && aqui ? diferenca(antes, aqui) : null;
  if (objeto(novo)) juntarListas(parte, id, antes, novo, aqui, meu);
  if (meu) { Object.assign(novo, meu.dados); for (const k of meu.removidas) delete novo[k]; }
  const valor = desembrulha(novo);
  // muda o mesmo objeto, sem trocar por outro: um formulário aberto continua editando o registro certo
  const alvo = lista ? local[pos] : local[id];
  if (objeto(alvo) && objeto(valor)) { for (const k of Object.keys(alvo)) if (!(k in valor)) delete alvo[k]; Object.assign(alvo, valor); }
  else if (!lista) local[id] = valor;
  else if (pos >= 0) local[pos] = valor;
  else { // item novo: entra no lugar dele na lista
    const o = ord[id] ?? 0, j = local.findIndex(x => { const xi = idNaLista(parte, x); return antesNaLista(o, id, ord[xi] ?? 0, xi); });
    j < 0 ? local.push(valor) : local.splice(j, 0, valor);
  }
  return true;
}
function chegou(evento, linha) {
  if (nuvem.espera) { nuvem.espera.push([evento, linha]); return; }
  if (!receber(evento, linha)) return;
  // muitas linhas de uma vez: guarda, sincroniza e redesenha uma vez só, no fim
  if (chegou.lote) return; chegou.lote = true;
  setTimeout(() => { chegou.lote = false; guardarLocal(); sincronizar(); redesenharQuandoPuder(); }); // sincronizar manda o que ficou pendente aqui
}
// não redesenha a tela no meio de um formulário: espera a pessoa terminar
function redesenharQuandoPuder() {
  const ocupado = $('#modal').classList.contains('show') || $('#paleta').classList.contains('show') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
  if (ocupado) { nuvem.pendente = true; return; }
  nuvem.pendente = false; render();
}
setInterval(() => { if (nuvem.pendente) redesenharQuandoPuder(); }, 1500);

// ---------- primeira leitura ----------
async function lerTudo(sb) {
  const linhas = [];
  for (let de = 0; ; de += 1000) {
    const r = await sb.from('registro').select('colecao, id, dados, ordem').order('colecao').order('id').range(de, de + 999);
    if (r.error) throw r.error;
    linhas.push(...r.data);
    if (r.data.length < 1000) return linhas;
  }
}
// monta os dados a partir das linhas do banco; diz se o banco já tinha algo
function montar(linhas) {
  const partes = {}, porParte = {};
  for (const l of linhas) if (l.colecao === '_') partes[l.id] = l.dados; else (porParte[l.colecao] = porParte[l.colecao] || []).push(l);
  for (const [parte, m] of Object.entries(partes)) {
    if (PESSOAIS.has(parte)) continue;
    if (m.tipo === 'valor') { db[parte] = copia(m.v); nuvem.base[parte] = { tipo: 'valor', v: copia(m.v) }; continue; }
    const ls = porParte[parte] || [], b = nuvem.base[parte] = { tipo: m.tipo, itens: {} };
    if (m.tipo === 'lista') {
      const ord = nuvem.ordem[parte] = {};
      ls.sort((x, y) => antesNaLista(x.ordem ?? 0, x.id, y.ordem ?? 0, y.id) ? -1 : 1);
      db[parte] = ls.map(l => { b.itens[l.id] = copia(l.dados); ord[l.id] = l.ordem ?? 0; return desembrulha(copia(l.dados)); });
    } else {
      db[parte] = {};
      for (const l of ls) { b.itens[l.id] = copia(l.dados); db[parte][l.id] = desembrulha(copia(l.dados)); }
    }
  }
  if (partes.modelosVistoria && !partes.checklists) delete db.checklists; // banco de antes dos Checklists: valem os modelos que a equipe tinha, não os de exemplo (completarDados)
  return Object.keys(partes).length > 0;
}
function primeiraCarga() {
  nuvem.pronto = true;
  const fila = nuvem.espera || []; nuvem.espera = null;
  for (const [ev, l] of fila) receber(ev, l);
  reaplicarPendentes(); // o que ficou sem subir da última vez volta para a tela e sobe agora
  completarDados(); resumirChavesAntigas(); vincularUsuario();
  abrirSistema();
  sincronizar();
}

// ---------- antes de entrar ----------
const fechado = () => document.body.classList.contains('fechado');
// com os dados no banco, o sistema só aparece depois de ler o que está lá
function fecharAteEntrar() { if (COMPARTILHADO) document.body.classList.add('fechado'); return COMPARTILHADO; }
function abrirSistema() { if (!fechado()) return render(); document.body.classList.remove('fechado'); render(); comecarExperiencia(); }

function conectarNuvem() {
  if (HOSPEDADO && window.claude && window.claude.use) return conectarClaude();
  if (ESPACO) return conectarEspaco();
  if (!COM_LOGIN) return;
  carregarSupabase().then(() => conectarSupabase().catch(() => { abrindo(false); avisoFechado('Não consegui falar com o banco da equipe. Recarregue a página para tentar de novo.'); }),
    () => avisoFechado('Não consegui abrir a entrada da Sindi. Confira a internet e recarregue a página.'));
}
// a biblioteca do Supabase só serve para a entrada com login: o espaço por link e a demonstração não a baixam
const LIB_SUPABASE = { src: 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.min.js', integrity: 'sha384-7i/4BYWz4Mn+lJfg2HWfEPfZQ7tmFKF3CTSKlXBpxWjNlLjcg+T6smpHG4gLmU1u' };
const carregarSupabase = () => window.supabase ? Promise.resolve() : new Promise((ok, falha) => {
  const s = document.createElement('script'); Object.assign(s, { src: LIB_SUPABASE.src, integrity: LIB_SUPABASE.integrity, crossOrigin: 'anonymous', onload: ok, onerror: falha }); document.head.append(s);
});

// ---------- espaço por link, sem login ----------
async function pedir(funcao, dados, fechando) {
  const corpo = JSON.stringify({ chave: ESPACO, ...dados });
  // com prazo: um pedido preso (troca de Wi-Fi para 4G) não pode travar a fila de envios
  const r = await fetch(`${SUPABASE.url}/rest/v1/rpc/${funcao}`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json' }, body: corpo, keepalive: !!fechando && corpo.length < 30000, signal: AbortSignal.timeout(20000) });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw Object.assign(new Error(e.message || 'erro'), { codigo: e.code }); }
  return r.status === 204 ? null : r.json();
}
let saindoDaTela = false;
async function conectarEspaco() {
  abrindo(true);
  try {
    nuvem.gravar = (lote, quem) => pedir('espaco_gravar', { lote, quem }, saindoDaTela);
    const r = await pedir('espaco_ler', { desde: 0 });
    nuvem.versao = r.versao; nuvem.tipo = 'espaco'; nuvem.eu = r.eu || null;
    montar(r.linhas); // espaço ainda vazio: começa com os dados de exemplo
    abrindo(false); primeiraCarga();
    oferecerTrazer(); mostrarLinkNovo();
    carregarPessoas().then(() => { if (location.hash.startsWith('#/conta')) redesenharQuandoPuder(); });
    nuvem.relogio = setInterval(buscarNovidades, 3000);
  } catch (e) {
    abrindo(false);
    if (e.codigo !== 'P0002') return avisoFechado('Não consegui falar com o banco. Confira a internet e recarregue a página.');
    esquecerEspaco();
    avisoFechado('Esse link não vale mais. Peça o link novo para quem cuida da equipe, ou recarregue para ver a demonstração.');
  }
}
// pergunta ao banco o que mudou desde a última leitura. Só com a tela à vista
let buscando = false;
async function buscarNovidades() {
  if (buscando || document.hidden || !nuvem.pronto) return;
  buscando = true;
  try {
    if (nuvem.falhou && Date.now() - nuvem.parado > 300000) enviarMudancas(); // erro que não é de conexão: tenta de 5 em 5 minutos
    await nuvem.fila;
    const envios = nuvem.envios, r = await pedir('espaco_ler', { desde: nuvem.versao });
    if (envios === nuvem.envios) { // se algo foi enviado no meio da leitura, ela já nasceu velha: lê de novo na próxima
      nuvem.versao = r.versao;
      for (const l of r.linhas) chegou(l.apagado ? 'apagar' : 'gravar', l);
    }
  } catch (e) { if (e.codigo === 'P0002') linkCortado(); /* sem internet: tenta na próxima */ }
  buscando = false;
}
// o link deixou de valer (cortado ou trocado): a Sindi fecha e o aparelho esquece os dados da equipe
function esquecerEspaco() {
  for (const k of [CHAVE_ESPACO, CHAVE_ESPACO + '-pessoa', CHAVE_PENDENTE, CHAVE_ESPACO + '-trouxe', CHAVE_ESPACO + '-ficou', CHAVE_ESPACO + '-quem']) guardado.gravar(k, '');
}
function linkCortado() {
  if (!nuvem.pronto) return;
  clearInterval(nuvem.relogio); clearTimeout(nuvem.timer); nuvem.pronto = false;
  esquecerEspaco(); fecharModal(); document.body.classList.add('fechado');
  avisoFechado('Este link não abre mais a Sindi. Se ainda faz parte da equipe, peça um link novo para quem cuida dos links.');
}
// saindo da tela: manda na hora o que ainda esperava; voltando, busca na hora
// fechando a página com algo que não subiu: o aparelho guarda, mas a pessoa fica sabendo
window.addEventListener('beforeunload', e => { if (COMPARTILHADO && nuvem.falhou && nuvem.pendentes.length) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('visibilitychange', () => {
  if (!ESPACO || !nuvem.pronto) return;
  if (!document.hidden) return buscarNovidades();
  clearTimeout(nuvem.timer); saindoDaTela = true; enviarMudancas(); nuvem.fila.finally(() => { saindoDaTela = false; });
});
// quem já testava sem o link pode levar para o espaço os condomínios que cadastrou, com tudo o que é deles.
// Pergunta antes: quem tem o link vai ver tudo. A pergunta aparece uma vez só por espaço
// pergunta de novo sempre que há prédio deste navegador que ainda não foi para o espaço nem ficou de fora por escolha
// (antes perguntava uma vez só, e o que a pessoa cadastrava depois ficava preso no navegador)
function oferecerTrazer() {
  const marca = CHAVE_ESPACO + '-trouxe', ficou = CHAVE_ESPACO + '-ficou';
  if (planoGratis()) return guardado.gravar(marca, ESPACO); // o espaço grátis começa limpo, com um condomínio
  let meu, deixados; try { meu = JSON.parse(guardado.ler('sindi-v1')); } catch (e) { meu = null; }
  try { deixados = new Set(JSON.parse(guardado.ler(ficou) || '[]')); } catch (e) { deixados = new Set(); }
  const novos = Array.isArray(meu?.condominios) ? meu.condominios.filter(c => c.criadoEm && !condo(c.id) && !deixados.has(c.id)) : [];
  if (!novos.length) return guardado.gravar(marca, ESPACO);
  const decidir = trazer => { guardado.gravar(marca, ESPACO); if (!trazer) guardado.gravar(ficou, JSON.stringify([...deixados, ...novos.map(c => c.id)])); fecharModal(); if (trazer) { trazerDesteNavegador(meu, novos); salvar(); render(); } };
  abrirModal({ titulo: 'Trazer seus prédios para a equipe?', corpo: `<p>Neste navegador há ${novos.length > 1 ? 'prédios que você cadastrou' : 'um prédio que você cadastrou'} na demonstração: <b>${esc(novos.map(c => c.nome).join(', '))}</b>.</p>
      <p class="muted">Se trouxer, ${novos.length > 1 ? 'eles vêm' : 'ele vem'} com as atividades, fotos e documentos, e todos que têm o link da equipe passam a ver. Se não, ${novos.length > 1 ? 'ficam' : 'fica'} só aqui.</p>`,
    rodape: '<button class="btn" id="btnNaoTrazer">Deixar só aqui</button><button class="btn pri" id="btnTrazer">Trazer para a equipe</button>',
    aoAbrir: () => { $('#btnNaoTrazer').onclick = () => decidir(false); $('#btnTrazer').onclick = () => decidir(true); } });
}
function trazerDesteNavegador(meu, novos) {
  const ids = new Set(novos.map(c => c.id));
  for (const c of novos) { if (db.condominios.some(x => x.slug && x.slug === c.slug)) delete c.slug; db.condominios.push(c); }
  const levados = [];
  for (const k of Object.keys(db)) {
    if (k === 'condominios' || k === 'fornecedores' || k === 'usuarios' || PESSOAIS.has(k) || !Array.isArray(db[k]) || !Array.isArray(meu[k])) continue;
    const tem = new Set(db[k].map(x => idNaLista(k, x)));
    for (const x of meu[k]) {
      const id = idNaLista(k, x); if (!id || tem.has(id) || !ids.has(x.condoId || x.item?.condoId)) continue;
      if (x.num && db[k].some(y => y.num === x.num)) x.num = Math.max(...db[k].map(y => y.num || 0)) + 1; // o número não repete
      db[k].push(x); levados.push(x);
    }
  }
  // fornecedor só vem se algum registro levado fala dele; os usuários da demonstração ficam aqui
  const citados = JSON.stringify([...novos, ...levados]), temForn = new Set(db.fornecedores.map(f => f.id));
  for (const f of meu.fornecedores || []) if (f.id && !temForn.has(f.id) && citados.includes(`"${f.id}"`)) db.fornecedores.push(f);
  for (const [k, x] of Object.entries(meu.series || {})) if (ids.has(x.condoId)) db.series[k] = x;
  for (const id of ids) {
    if (meu.inventario?.[id]) db.inventario[id] = meu.inventario[id];
    for (const m of ['iaPorCondo', 'appModulos']) if (meu.config?.[m]?.[id] !== undefined) db.config[m][id] = meu.config[m][id];
  }
  // os arquivos dos documentos e as fotos deles também sobem
  const comArquivo = [...(meu.documentos || []), ...[...(meu.atividades || []), ...(meu.visitas || []), ...(meu.notificacoes || [])].flatMap(a => Object.keys(a).filter(k => k.startsWith('foto_')).map(k => ({ ...a[k], condoId: a.condoId })))];
  for (const d of comArquivo) if (d.arquivoId && ids.has(d.condoId)) arquivoLocal.ler(d.arquivoId).then(b => b && arquivoNoBanco.guardar(d.arquivoId, b)).catch(() => toast(`Não consegui trazer o arquivo ${d.arquivo}. Anexe de novo?`));
  toast(`Trouxe para a equipe: ${novos.map(c => c.nome).join(', ')}.`);
}
const linkEspaco = () => `${location.origin}${location.pathname}#espaco=${ESPACO}`;
acoes.copiarEspaco = () => copiar(linkEspaco(), nuvem.eu?.usuario ? 'Seu link foi copiado. Ele é só seu: não repasse.' : 'Link copiado. Quem abrir já entra.');

// ---------- o link de cada pessoa ----------
// cada pessoa da equipe entra com o próprio link, e o banco grava no nome dela.
// Quem cuida dos links (o link geral, ou quem foi marcado) gera, manda e corta. Ver banco/013
const linkDaPessoa = id => (nuvem.pessoas || []).find(p => p.usuario === id);
const pelaChaveGeral = () => !!(ESPACO && nuvem.eu && !nuvem.eu.usuario);
const cuidoDosLinks = () => !!(ESPACO && nuvem.eu && nuvem.eu.cuida);
async function carregarPessoas() { if (!ESPACO) return; try { nuvem.pessoas = await pedir('espaco_pessoas', {}); } catch (e) { /* tenta na próxima */ } }
const erroDoLink = e => e.codigo === '42501' ? 'Só quem cuida dos links pode fazer isso.'
  : /não encontrada/.test(e.message) ? 'A pessoa precisa estar Ativa na equipe antes de ganhar o link.'
  : /próprio link/.test(e.message) ? 'Você não pode cortar o seu próprio link.'
  : /seu link antes/.test(e.message) ? 'Entre pelo seu próprio link antes de desligar o geral.'
  : 'Não consegui agora. Confira a internet e tente de novo.';
// antes de pedir algo ao banco sobre a equipe, o que mudou aqui sobe (a pessoa recém-cadastrada, por exemplo)
const subirAntes = () => { clearTimeout(nuvem.timer); enviarMudancas(); return nuvem.fila; };
acoes.linkPessoa = id => {
  const u = db.usuarios.find(x => x.id === id); if (!u) return;
  const tem = linkDaPessoa(id), cuida = tem ? tem.cuida : /síndic|gerente/i.test(u.papel || '');
  abrirModal({ titulo: `Link de entrada de ${u.nome}`,
    corpo: `<p class="sem-margem-topo">${tem ? 'Gerar um novo link faz o de agora parar de abrir na hora.' : `Com o próprio link, ${esc(u.nome.split(' ')[0])} entra direto, sem senha, e o que fizer fica registrado no nome certo.`}</p>
      <label class="chk"><input type="checkbox" id="linkCuida" ${cuida ? 'checked' : ''}> Pode dar e cortar os links da equipe</label>`,
    rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnGerarLink">${tem ? 'Gerar novo link' : 'Gerar o link'}</button>`,
    aoAbrir: () => { $('#btnGerarLink').onclick = async () => {
      const b = $('#btnGerarLink'), cuidaAgora = $('#linkCuida').checked; b.disabled = true; b.textContent = 'Gerando…';
      try { await subirAntes(); const chave = await pedir('espaco_link_pessoa', { usuario: id, cuida: cuidaAgora }); await carregarPessoas(); render(); mostrarLinkPessoa(u, chave); }
      catch (e) { b.disabled = false; b.textContent = tem ? 'Gerar novo link' : 'Gerar o link'; toast(erroDoLink(e)); } }; } });
};
// o link aparece uma vez só: o banco guarda apenas o resumo dele
function mostrarLinkPessoa(u, chave) {
  const link = `${location.origin}${location.pathname}#espaco=${chave}`, meu = u.id === db.ui.userId && pelaChaveGeral();
  const texto = `Olá, ${u.nome.split(' ')[0]}! Este é o seu link para entrar na Sindi:\n${link}\n\nÉ só abrir, sem senha. Ele é só seu: por favor, não repasse.`;
  const zap = linkZap(u.celular || ''), mail = u.email ? `mailto:${encodeURIComponent(u.email)}?subject=${encodeURIComponent('Seu link da Sindi')}&body=${encodeURIComponent(texto)}` : '';
  abrirModal({ titulo: meu ? 'O seu link' : `O link de ${u.nome}`,
    corpo: `<p class="sem-margem-topo">${meu ? 'Guarde como uma chave. Toque em Entrar com o meu link para passar a usar o seu neste aparelho.' : 'Mande pelo WhatsApp ou por e-mail. O link aparece só agora: se ele se perder, gere outro.'}</p><div class="card recado"><p class="sem-margem">${esc(texto)}</p></div>`,
    rodape: `${zap ? `<a class="btn" target="_blank" rel="noopener" href="${zap}?text=${encodeURIComponent(texto)}">WhatsApp</a>` : ''}${mail ? `<a class="btn" href="${mail}">E-mail</a>` : ''}<button class="btn" id="copiarLinkP">${ic('copiar', 15)} Copiar</button>${meu ? '<button class="btn pri" id="entrarMeuLink">Entrar com o meu link</button>' : '<button class="btn pri" data-fechar>Pronto</button>'}`,
    aoAbrir: () => {
      $('#copiarLinkP').onclick = () => copiar(texto, 'Recado copiado. Agora é só colar.');
      const ent = $('#entrarMeuLink');
      if (ent) ent.onclick = () => { ent.disabled = true; subirAntes().finally(() => {
        if (nuvem.pendentes.length) { ent.disabled = false; return toast('Ainda tem mudança subindo. Tente de novo em instantes.'); }
        const trouxe = CHAVE_ESPACO + '-trouxe'; if (guardado.ler(trouxe) === ESPACO) guardado.gravar(trouxe, chave);
        guardado.gravar(CHAVE_ESPACO, chave); location.reload();
      }); };
    } });
}
async function cortarLink(id, aviso) {
  try { await pedir('espaco_cortar_pessoa', { usuario: id }); await carregarPessoas(); render(); toast(aviso || 'Link cortado. A Sindi fechou para essa pessoa.'); }
  catch (e) { toast(erroDoLink(e)); }
}
acoes.cortarLink = id => { const u = db.usuarios.find(x => x.id === id);
  confirmar(`Cortar o link de ${u ? u.nome : 'quem saiu'}? A Sindi fecha na hora, em todos os aparelhos dessa pessoa. O que já foi feito continua guardado.`, () => { cortarLink(id); }, 'Cortar'); };
acoes.desligarGeral = () => confirmar('Desligar o link geral da equipe? Quem ainda entra por ele fica de fora até receber o próprio link. Confira antes se todos já têm o seu.', async () => {
  try { await pedir('espaco_desligar_geral', {}); nuvem.eu.geral = false; render(); toast('Link geral desligado. Agora cada um entra com o seu.'); }
  catch (e) { toast(erroDoLink(e)); } }, 'Desligar');
// quem entra pelo link geral diz quem é, uma vez por aparelho: assim o que fizer fica no nome certo
function perguntarQuemE() {
  const marca = CHAVE_ESPACO + '-quem', ativos = db.usuarios.filter(u => u.status === 'Ativo');
  if (!pelaChaveGeral() || guardado.ler(marca) === ESPACO.slice(-8) || ativos.length < 2) return false;
  abrirModal({ titulo: 'Quem é você?', corpo: `<p class="sem-margem-topo">Assim o que você fizer fica no seu nome.</p>
    <div class="menu-lista">${ativos.map(u => `<a href="#" data-quem="${u.id}"><span class="avatar sm">${esc(u.nome.split(' ').map(p => p[0]).slice(0, 2).join(''))}</span><span>${esc(u.nome)} <span class="small muted">· ${esc(u.papel || '')}</span></span></a>`).join('')}</div>
    <p class="small muted">Não está na lista? Escolha quem cuida da equipe e peça o seu cadastro e o seu link.</p>`,
    aoAbrir: () => $$('#modal [data-quem]').forEach(a => { a.onclick = e => { e.preventDefault();
      db.ui.userId = a.dataset.quem; guardado.gravar(marca, ESPACO.slice(-8)); guardarLocal(); fecharModal(); render();
      if (!db.ui.boasVindasVisto) setTimeout(acoes.boasVindas, 300); }; }) });
  return true;
}
acoes.sairEspaco = () => confirmar('Sair deste espaço neste navegador? Os dados continuam no banco. Para voltar, abra o link de novo.', () => { clearTimeout(nuvem.timer); enviarMudancas(); nuvem.fila.finally(() => { guardado.gravar(CHAVE_ESPACO, ''); location.reload(); }); }, 'Sair');

// ---------- Supabase, com login ----------
async function conectarSupabase() {
  const sb = window.supabase.createClient(SUPABASE.url, SUPABASE.chave, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } });
  nuvem.sb = sb;
  abrindo(true);
  // link de acesso pessoal (#acesso=email~chave): entra direto, sem e-mail
  const acesso = /^#acesso=([^~]+)~([\w-]+)$/.exec(location.hash);
  if (acesso) {
    history.replaceState(null, '', location.pathname + location.search); // o link não fica na barra nem no histórico
    const r = await sb.auth.signInWithPassword({ email: decodeURIComponent(acesso[1]).toLowerCase(), password: acesso[2] });
    if (r.error) { abrindo(false); telaEntrada('Esse link de acesso não vale mais. Peça um novo para a equipe, ou receba um link por e-mail aqui.'); return; }
  }
  const { data } = await sb.auth.getSession();
  if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash); // tira o código do link de acesso
  if (!data.session) { abrindo(false); telaEntrada(); return; }
  nuvem.email = String(data.session.user.email || '').toLowerCase();
  const eq = await sb.from('equipe').select('email, nome, papel').eq('email', nuvem.email).maybeSingle();
  if (eq.error) throw eq.error;
  if (!eq.data) { abrindo(false); telaSemAcesso(); return; }
  nuvem.tipo = 'supabase'; nuvem.pessoa = eq.data;
  nuvem.gravar = async lote => { const r = await sb.rpc('gravar_registros', { lote }); if (r.error) throw r.error; };
  // escuta antes de ler, para não perder nada que mude no meio da leitura
  nuvem.espera = [];
  sb.channel('registro').on('postgres_changes', { event: '*', schema: 'public', table: 'registro' }, p => {
    if (p.eventType === 'DELETE') { if (p.old && p.old.id) chegou('apagar', p.old); }
    else if (p.new && p.new.id) chegou('gravar', p.new);
  }).subscribe();
  const linhas = await lerTudo(sb);
  abrindo(false);
  if (!montar(linhas)) return oferecerComeco();
  primeiraCarga();
}
// quem entra aparece como ele mesmo: se ainda não for usuário do sistema, vira um, com o nome da equipe
function vincularUsuario() {
  // pelo próprio link, o banco diz quem é
  if (nuvem.eu?.usuario && db.usuarios.some(u => u.id === nuvem.eu.usuario)) { db.ui.userId = nuvem.eu.usuario; guardarLocal(); return; }
  if (!nuvem.email) return;
  let u = db.usuarios.find(x => String(x.email || '').toLowerCase() === nuvem.email);
  if (!u) { u = { id: uid('u'), nome: nuvem.pessoa?.nome || nuvem.email, email: nuvem.email, papel: nuvem.pessoa?.papel || '', status: 'Ativo' }; db.usuarios.push(u); }
  db.ui.userId = u.id;
  guardarLocal();
}
acoes.sair = async () => {
  if (nuvem.sb) await nuvem.sb.auth.signOut();
  try { localStorage.removeItem(CHAVE); } catch (e) { /* sem armazenamento local */ }
  location.reload();
};
function telaEntrada(aviso = '') {
  document.body.insertAdjacentHTML('beforeend', `<div id="entrada" class="entrada"><div class="cartao">
    <img class="cena" src="img/cena-jardim.png" alt="A Sindi acenando no jardim do prédio">
    <div class="miolo"><div class="etiqueta">Equipe</div><h1 class="titulo-calmo">Entrar na Sindi</h1>
      <p class="muted">Digite o seu e-mail. Eu mando um link de acesso, sem senha.</p>
      <form id="frmEntrada" novalidate><label class="f"><span>Seu e-mail</span><input type="email" id="emailEntrada" autocomplete="email" inputmode="email" required></label>
        <button class="btn pri" id="btnEntrada" type="submit">Receber o link de acesso</button></form>
      <p id="msgEntrada" class="small" role="status">${esc(aviso)}</p></div></div></div>`);
  const inp = $('#emailEntrada'); setTimeout(() => inp.focus(), 50);
  $('#frmEntrada').addEventListener('submit', async e => {
    e.preventDefault();
    const email = inp.value.trim().toLowerCase(), msg = $('#msgEntrada'), btn = $('#btnEntrada');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Esse e-mail parece incompleto. Pode conferir?'; return; }
    btn.disabled = true; msg.textContent = 'Mandando…';
    const r = await nuvem.sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
    btn.disabled = false;
    msg.textContent = r.error
      ? (/rate|seconds|limit/i.test(r.error.message) ? 'Muitos pedidos seguidos. Espere um minuto e tente de novo.' : 'Não consegui mandar o link agora. Pode tentar de novo daqui a pouco?')
      : `Pronto. Mandei o link para ${email}. Abra o e-mail neste aparelho e toque em entrar.`;
  });
}
function telaSemAcesso() {
  document.body.insertAdjacentHTML('beforeend', `<div id="entrada" class="entrada"><div class="cartao"><div class="miolo centro">
    <img src="img/sindi-pensando.png" alt="" class="alto-130"><h1 class="titulo-calmo">Quase lá</h1>
    <p class="muted">O e-mail <b>${esc(nuvem.email)}</b> ainda não está na equipe. Peça para alguém da equipe cadastrar esse e-mail em Minha conta, na aba Usuários, como Ativo. Depois é só entrar de novo.</p>
    <button class="btn" data-act="sair">Entrar com outro e-mail</button></div></div></div>`);
}
function avisoFechado(texto) {
  document.body.insertAdjacentHTML('beforeend', `<div id="entrada" class="entrada"><div class="cartao"><div class="miolo centro">
    <img src="img/sindi-pensando.png" alt="" class="alto-130"><h1 class="titulo-calmo">Um instante</h1>
    <p class="muted">${esc(texto)}</p><button class="btn pri" onclick="location.reload()">Recarregar</button></div></div></div>`);
}

// ---------- página do Claude: downloads e ditado do Claude ----------
function conectarClaude() {
  claude.use('downloads').then(c => { capDownloads = c; }, () => {});
  claude.use('dictation').then(c => { capDitado = c; }, () => {});
}

// ---------- primeiro acesso, sem dados ainda ----------
function oferecerComeco() {
  abrirSistema();
  abrirModal({ titulo: 'Ainda não há dados da equipe', corpo: '<p>Este é o primeiro acesso. Quer começar com os condomínios e atividades de exemplo? Depois dá para editar tudo.</p>',
    rodape: '<button class="btn" data-fechar>Agora não</button><button class="btn pri" id="btnComecar">Começar com o exemplo</button>',
    aoAbrir: () => { $('#btnComecar').onclick = () => { primeiraCarga(); fecharModal(); toast('Pronto. Os dados da equipe estão online.'); }; } });
}

// ---------- avisos na tela ----------
function abrindo(sim) {
  let el = $('#abrindo');
  if (sim && !el) { document.body.insertAdjacentHTML('beforeend', '<div id="abrindo" role="status"><img src="img/sindi-pensando.png" alt=""><p>Abrindo o prédio…</p></div>'); return; }
  if (!sim && el) el.remove();
}
function faixa(texto) {
  let el = $('#faixa');
  if (!texto) { if (el) el.remove(); return; }
  if (!el) { $('.main').insertAdjacentHTML('afterbegin', '<div id="faixa" role="status"></div>'); el = $('#faixa'); }
  el.textContent = texto;
}
