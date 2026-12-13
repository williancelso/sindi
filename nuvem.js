// Dados da equipe online.
// Dois jeitos, o mesmo funcionamento: quem entra vê os mesmos condomínios, atividades e conversas,
// e as mudanças de um chegam na tela dos outros sozinhas.
//  · No link público (GitHub Pages): banco Supabase, com entrada por e-mail só para a equipe (config.js).
//  · Como página do Claude: banco do próprio Claude.
// O que é de cada pessoa (filtros, usuário escolhido, conversa com a Sindi) fica no navegador dela.
// Sem banco configurado (abrindo o index.html no computador), tudo continua só no navegador.
const HOSPEDADO = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const PESSOAIS = new Set(['ui', 'conversaSindi', 'historicoSindi']);
const nuvem = { tipo: '', gravar: null, enviados: {}, fila: Promise.resolve(), timer: 0, pendente: false, pronto: false, sb: null, email: '' };
let capDownloads = null, capDitado = null;

// a mesma informação sempre vira o mesmo texto, mesmo que o banco mude a ordem dos campos
const canonico = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(c => [c, x[c]])) : x);

// ---------- enviar o que mudou ----------
function sincronizar() {
  if (!nuvem.gravar || !nuvem.pronto) return;
  clearTimeout(nuvem.timer);
  nuvem.timer = setTimeout(enviarMudancas, 500);
}
function enviarMudancas() {
  for (const k of Object.keys(db)) {
    if (PESSOAIS.has(k)) continue;
    const c = canonico(db[k]);
    if (c === nuvem.enviados[k]) continue;
    nuvem.enviados[k] = c;
    const valor = db[k];
    nuvem.fila = nuvem.fila.then(() => nuvem.gravar(k, valor))
      .catch(() => { delete nuvem.enviados[k]; faixa('Não consegui salvar online agora. Tento de novo na próxima mudança.'); });
  }
}

// ---------- receber ----------
function receber(chave, valor) {
  if (!chave || PESSOAIS.has(chave)) return false;
  const c = canonico(valor);
  if (c === nuvem.enviados[chave]) return false;
  db[chave] = valor; nuvem.enviados[chave] = c;
  return true;
}
// não redesenha a tela no meio de um formulário: espera a pessoa terminar
function redesenharQuandoPuder() {
  const ocupado = $('#modal').classList.contains('show') || $('#paleta').classList.contains('show') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
  if (ocupado) { nuvem.pendente = true; return; }
  nuvem.pendente = false; render();
}
setInterval(() => { if (nuvem.pendente) redesenharQuandoPuder(); }, 1500);
function primeiraCarga() { nuvem.pronto = true; vincularUsuario(); completarDados(); render(); }

function conectarNuvem() {
  if (HOSPEDADO && window.claude && window.claude.use) return conectarClaude();
  if (typeof SUPABASE !== 'undefined' && SUPABASE.url && window.supabase) return conectarSupabase();
}

// ---------- Supabase (link público) ----------
async function conectarSupabase() {
  const sb = window.supabase.createClient(SUPABASE.url, SUPABASE.chave, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } });
  nuvem.sb = sb;
  abrindo(true);
  const { data } = await sb.auth.getSession();
  if (/[?&]code=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash); // tira o código do link de acesso
  if (!data.session) { abrindo(false); telaEntrada(); return; }
  nuvem.email = String(data.session.user.email || '').toLowerCase();
  const eq = await sb.from('equipe').select('email, nome, papel').eq('email', nuvem.email).maybeSingle();
  if (eq.error) { abrindo(false); faixa('Não consegui falar com o banco da equipe. Recarregue a página para tentar de novo.'); return; }
  if (!eq.data) { abrindo(false); telaSemAcesso(); return; }
  nuvem.tipo = 'supabase'; nuvem.pessoa = eq.data;
  nuvem.gravar = async (k, v) => { const r = await sb.from('estado').upsert({ chave: k, dados: v }); if (r.error) throw r.error; };
  const est = await sb.from('estado').select('chave, dados');
  abrindo(false);
  if (est.error) { faixa('Não consegui buscar os dados da equipe. Recarregue a página para tentar de novo.'); return; }
  sb.channel('estado').on('postgres_changes', { event: '*', schema: 'public', table: 'estado' }, p => {
    if (nuvem.pronto && p.new && receber(p.new.chave, p.new.dados)) redesenharQuandoPuder();
  }).subscribe();
  if (!est.data.length) return oferecerComeco();
  for (const l of est.data) receber(l.chave, l.dados);
  primeiraCarga();
}
// quem entra aparece como ele mesmo: se ainda não for usuário do sistema, vira um, com o nome da equipe
function vincularUsuario() {
  if (!nuvem.email) return;
  let u = db.usuarios.find(x => String(x.email || '').toLowerCase() === nuvem.email);
  if (!u) { u = { id: uid('u'), nome: nuvem.pessoa?.nome || nuvem.email, email: nuvem.email, papel: nuvem.pessoa?.papel || '', status: 'Ativo' }; db.usuarios.push(u); salvar(); }
  if (db.ui.userId !== u.id) { db.ui.userId = u.id; guardado.gravar(CHAVE, JSON.stringify(db)); }
}
acoes.sair = async () => {
  if (nuvem.sb) await nuvem.sb.auth.signOut();
  try { localStorage.removeItem(CHAVE); } catch (e) { /* sem armazenamento local */ }
  location.reload();
};
function telaEntrada() {
  document.body.insertAdjacentHTML('beforeend', `<div id="entrada" class="entrada"><div class="cartao">
    <img class="cena" src="img/cena-jardim.png" alt="A Sindi acenando no jardim do prédio">
    <div class="miolo"><div class="etiqueta">Equipe</div><h1 class="titulo-calmo">Entrar na Sindi</h1>
      <p class="muted">Digite o seu e-mail. Eu mando um link de acesso, sem senha.</p>
      <form id="frmEntrada" novalidate><label class="f"><span>Seu e-mail</span><input type="email" id="emailEntrada" autocomplete="email" inputmode="email" required></label>
        <button class="btn pri" id="btnEntrada" type="submit">Receber o link de acesso</button></form>
      <p id="msgEntrada" class="small" role="status"></p></div></div></div>`);
  const inp = $('#emailEntrada'); setTimeout(() => inp.focus(), 50);
  $('#frmEntrada').addEventListener('submit', async e => {
    e.preventDefault();
    const email = inp.value.trim().toLowerCase(), msg = $('#msgEntrada'), btn = $('#btnEntrada');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Esse e-mail parece incompleto. Confere?'; return; }
    btn.disabled = true; msg.textContent = 'Mandando…';
    const r = await nuvem.sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } });
    btn.disabled = false;
    msg.textContent = r.error
      ? (/rate|seconds|limit/i.test(r.error.message) ? 'Muitos pedidos seguidos. Espere um minuto e tente de novo.' : 'Não consegui mandar o link agora. Tenta de novo daqui a pouco?')
      : `Pronto. Mandei o link para ${email}. Abra o e-mail neste aparelho e toque em entrar.`;
  });
}
function telaSemAcesso() {
  document.body.insertAdjacentHTML('beforeend', `<div id="entrada" class="entrada"><div class="cartao"><div class="miolo" style="text-align:center">
    <img src="img/sindi-pensando.png" alt="" style="height:130px"><h1 class="titulo-calmo">Quase lá</h1>
    <p class="muted">O e-mail <b>${esc(nuvem.email)}</b> ainda não está na equipe. Peça para quem cuida da Sindi liberar o seu acesso.</p>
    <button class="btn" data-act="sair">Entrar com outro e-mail</button></div></div></div>`);
}

// ---------- página do Claude ----------
async function conectarClaude() {
  claude.use('downloads').then(c => { capDownloads = c; }, () => {});
  claude.use('dictation').then(c => { capDitado = c; }, () => {});
  abrindo(true);
  const limite = setTimeout(() => { abrindo(false); faixa('Ainda não consegui buscar os dados da equipe. O que você fizer agora fica só neste navegador.'); }, 10000);
  const api = await claude.use('db').catch(() => null);
  if (!api) { clearTimeout(limite); abrindo(false); faixa('Entre na sua conta do Claude para ver os dados da equipe. Por enquanto, tudo fica só neste navegador.'); return; }
  nuvem.tipo = 'claude';
  nuvem.gravar = (k, v) => api.doc('estado/' + k).set({ chave: k, json: JSON.stringify(v), por: nomeUser(db.ui.userId), em: Date.now() });
  api.collection('estado').onSnapshot(snap => {
    if (snap.metadata && snap.metadata.fromCache && !snap.docs.length) return; // espera a resposta do servidor
    clearTimeout(limite); abrindo(false); faixa('');
    if (!snap.docs.length) { if (!nuvem.pronto) oferecerComeco(); return; }
    let mudou = false;
    for (const d of snap.docs) { const x = d.data(); try { if (x && receber(x.chave, JSON.parse(x.json))) mudou = true; } catch (e) { /* documento estragado: fica o que já está aqui */ } }
    if (!nuvem.pronto) return primeiraCarga();
    if (mudou) redesenharQuandoPuder();
  }, () => { clearTimeout(limite); abrindo(false); faixa('Perdi a conexão com os dados da equipe. Recarregue a página para tentar de novo.'); });
}

// ---------- primeiro acesso, sem dados ainda ----------
function oferecerComeco() {
  abrirModal({ titulo: 'Ainda não há dados da equipe', corpo: '<p>Este é o primeiro acesso. Quer começar com os condomínios e atividades de exemplo? Depois dá para editar tudo.</p>',
    rodape: '<button class="btn" data-fechar>Agora não</button><button class="btn pri" id="btnComecar">Começar com o exemplo</button>',
    aoAbrir: () => { $('#btnComecar').onclick = () => { primeiraCarga(); enviarMudancas(); fecharModal(); toast('Pronto. Os dados da equipe estão online.'); }; } });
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
