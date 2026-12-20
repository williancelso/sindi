// Versão nova no ar: a Sindi percebe e oferece atualizar, para ninguém ficar numa tela antiga.
// O publicar.sh põe o número da versão no endereço dos arquivos (?v=...). Sem esse número (servidor local), nada acontece.
const versaoNoTexto = html => (html.match(/atualizacao\.js\?v=(\w+)/) || [])[1];
const versoes = { aberta: versaoNoTexto(document.currentScript.src), adiada: '', conferidoEm: Date.now() };

async function conferirVersao() {
  if (!versoes.aberta || document.hidden || !navigator.onLine || Date.now() - versoes.conferidoEm < 30000) return;
  versoes.conferidoEm = Date.now();
  try {
    // o mesmo endereço que o recarregar usa, conferido com o servidor: o aviso só aparece quando recarregar já traz a nova
    const r = await fetch(location.pathname + location.search, { cache: 'no-cache' });
    const nova = r.ok && versaoNoTexto(await r.text());
    if (nova && nova !== versoes.aberta && nova !== versoes.adiada) avisarVersao(nova);
  } catch (e) { /* sem internet: confere na próxima */ }
}
function avisarVersao(nova) {
  if ($('#versaoNova')) { $('#versaoNova').dataset.versao = nova; return; }
  $('.main').insertAdjacentHTML('afterbegin', `<div id="versaoNova" class="no-print" role="status" data-versao="${esc(nova)}"><img src="img/sindi-icone.png" alt="">
    <p><b>Cheguei com novidades.</b> Termine o que está escrevendo e atualize a tela.</p>
    <button class="link" data-act="adiarVersao">Depois</button><button class="btn pri" data-act="atualizarVersao">Atualizar agora</button></div>`);
}
acoes.adiarVersao = () => { const el = $('#versaoNova'); versoes.adiada = el.dataset.versao; el.remove(); };
// antes de recarregar, espera o que ainda está indo para o banco. Se não foi, fica na tela para não perder nada
acoes.atualizarVersao = async () => {
  const b = $('#versaoNova .btn'); b.disabled = true; b.textContent = 'Atualizando…';
  if (COMPARTILHADO && nuvem.pronto) {
    clearTimeout(nuvem.timer); enviarMudancas(); await nuvem.fila;
    if (nuvem.falhou) { b.disabled = false; b.textContent = 'Atualizar agora'; return toast('Ainda não consegui salvar tudo no banco. Pode tentar de novo daqui a pouco?'); }
  }
  location.reload();
};
setInterval(conferirVersao, 120000);
document.addEventListener('visibilitychange', conferirVersao);
