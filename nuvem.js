// Dados online.
// Quando a Sindi roda hospedada no Claude, os dados da equipe ficam no banco do próprio Claude:
// quem abre o link vê os mesmos condomínios, atividades e conversas, e as mudanças chegam sozinhas.
// O que é de cada pessoa (filtros, usuário escolhido, conversa com a Sindi) fica no navegador dela.
// Aberta direto do computador (index.html ou servidor.mjs), tudo continua só no navegador, como antes.
const HOSPEDADO = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const PESSOAIS = new Set(['ui', 'conversaSindi', 'historicoSindi']);
const nuvem = { api: null, enviados: {}, fila: Promise.resolve(), timer: 0, pendente: false, pronto: false };
let capDownloads = null, capDitado = null;

// ---------- enviar o que mudou ----------
function sincronizar() {
  if (!nuvem.api || !nuvem.pronto) return;
  clearTimeout(nuvem.timer);
  nuvem.timer = setTimeout(enviarMudancas, 500);
}
function enviarMudancas() {
  for (const k of Object.keys(db)) {
    if (PESSOAIS.has(k)) continue;
    const j = JSON.stringify(db[k]);
    if (j === nuvem.enviados[k]) continue;
    nuvem.enviados[k] = j;
    nuvem.fila = nuvem.fila
      .then(() => nuvem.api.doc('estado/' + k).set({ chave: k, json: j, por: nomeUser(db.ui.userId), em: Date.now() }))
      .catch(() => { delete nuvem.enviados[k]; faixa('Não consegui salvar online agora. Tento de novo na próxima mudança.'); });
  }
}

// ---------- receber ----------
function aplicarRecebidos(docs) {
  let mudou = false;
  for (const d of docs) {
    const x = d.data(); if (!x || !x.chave || PESSOAIS.has(x.chave) || x.json === nuvem.enviados[x.chave]) continue;
    try { db[x.chave] = JSON.parse(x.json); nuvem.enviados[x.chave] = x.json; mudou = true; } catch (e) { /* documento estragado: fica o que já está aqui */ }
  }
  return mudou;
}
// não redesenha a tela no meio de um formulário: espera a pessoa terminar
function redesenharQuandoPuder() {
  const ocupado = $('#modal').classList.contains('show') || $('#paleta').classList.contains('show') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
  if (ocupado) { nuvem.pendente = true; return; }
  nuvem.pendente = false; render();
}
setInterval(() => { if (nuvem.pendente) redesenharQuandoPuder(); }, 1500);

async function conectarNuvem() {
  if (!HOSPEDADO || !window.claude || !window.claude.use) return;
  claude.use('downloads').then(c => { capDownloads = c; }, () => {});
  claude.use('dictation').then(c => { capDitado = c; }, () => {});
  abrindo(true);
  const limite = setTimeout(() => { abrindo(false); faixa('Ainda não consegui buscar os dados da equipe. O que você fizer agora fica só neste navegador.'); }, 10000);
  const api = await claude.use('db').catch(() => null);
  if (!api) { clearTimeout(limite); abrindo(false); faixa('Entre na sua conta do Claude para ver os dados da equipe. Por enquanto, tudo fica só neste navegador.'); return; }
  nuvem.api = api;
  api.collection('estado').onSnapshot(snap => {
    if (snap.metadata && snap.metadata.fromCache && !snap.docs.length) return; // espera a resposta do servidor
    clearTimeout(limite); abrindo(false); faixa('');
    if (!snap.docs.length) { if (!nuvem.pronto) oferecerComeco(); return; }
    const primeira = !nuvem.pronto;
    const mudou = aplicarRecebidos(snap.docs);
    nuvem.pronto = true;
    if (primeira) { completarDados(); render(); return; }
    if (mudou) redesenharQuandoPuder();
  }, () => { clearTimeout(limite); abrindo(false); faixa('Perdi a conexão com os dados da equipe. Recarregue a página para tentar de novo.'); });
}
function oferecerComeco() {
  abrirModal({ titulo: 'Ainda não há dados da equipe', corpo: '<p>Este é o primeiro acesso. Quer começar com os condomínios e atividades de exemplo? Depois dá para editar tudo.</p>',
    rodape: '<button class="btn" data-fechar>Agora não</button><button class="btn pri" id="btnComecar">Começar com o exemplo</button>',
    aoAbrir: () => { $('#btnComecar').onclick = () => { nuvem.pronto = true; enviarMudancas(); fecharModal(); toast('Pronto. Os dados da equipe estão online.'); }; } });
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
