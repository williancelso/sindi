// A página da portaria (portaria.html). O link traz a chave depois do #, que não vai para o servidor do site.
// Mostra as conferências abertas dos checklists de festa do prédio: a portaria marca a entrada e a saída,
// anota, tira foto e colhe as assinaturas do termo da chave (banco/011). Quem finaliza é a equipe, no app.
// A conferência é desenhada pelo mesmo checklists.js do app; aqui, salvar() manda só os campos que mudaram.
// a chave fica guardada neste aparelho e sai da barra de endereço (não vai para o histórico nem para quem olhar a tela)
const GUARDA_CHAVE = 'sindi-portaria';
const CHAVE_DELA = (() => {
  const h = location.hash.slice(1);
  try { if (h) { localStorage.setItem(GUARDA_CHAVE, h); history.replaceState(null, '', location.pathname + location.search); return h; } return localStorage.getItem(GUARDA_CHAVE) || ''; } catch (e) { return h; }
})();
const COM_LOGIN = false;
let dados = null, vendo = '', base = {};

// na demonstração, os dados estão neste mesmo navegador
function demonstracao() { try { const d = JSON.parse(localStorage.getItem('sindi-v1')), x = CHAVE_DELA && (d.terceiros || []).find(y => y.chave === CHAVE_DELA); return x ? { d, x } : null; } catch (e) { return null; } }
async function chamar(funcao, resto) {
  const r = await fetch(`${SUPABASE.url}/rest/v1/rpc/${funcao}`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ chave: CHAVE_DELA, ...resto }) });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw Object.assign(new Error(), { codigo: e.code }); }
  return r.status === 204 ? null : r.json();
}
const ESPACO = !demonstracao();
// arquivos.js grava e lê fotos e assinaturas por aqui, sempre ligadas à conferência aberta
const pedir = (funcao, x) => funcao === 'espaco_arquivo_gravar' ? chamar('portaria_arquivo_gravar', { ...x, atividade: vendo })
  : funcao === 'espaco_arquivo_ler' ? chamar('portaria_arquivo', x) : Promise.resolve(null); // apagar: o arquivo que ninguém cita sai sozinho
const ativ = id => db.atividades.find(a => a.id === id);
const visita = () => null;

const doDaPortaria = (d, x) => {
  const modelos = d.checklists.filter(k => daPortaria(k) && (k.condoId === x.condoId || !k.condoId)), ids = new Set(modelos.map(k => k.id));
  return d.atividades.filter(a => a.condoId === x.condoId && aberta(a) && ids.has(a.checklistId)).map(a => ({ ...a }));
};
async function ler() {
  const y = demonstracao(); if (!y) return chamar('portaria_ler');
  const { d, x } = y, c = d.condominios.find(z => z.id === x.condoId) || {};
  return { id: x.id, nome: x.nome, predio: { nome: c.nome, logo: c.logo }, modelos: d.checklists.filter(k => daPortaria(k) && (k.condoId === x.condoId || !k.condoId)), atividades: doDaPortaria(d, x) };
}
// o que a portaria pode mudar numa conferência
const DELA = /^(ck|co|foto|termo)_/;
const camposDe = a => Object.fromEntries(Object.entries(a).filter(([k]) => DELA.test(k)).map(([k, v]) => [k, JSON.stringify(v)]));
function receber(novo) {
  dados = novo; db = { checklists: novo.modelos, atividades: novo.atividades, lixeira: [], notificacoes: [], visitas: [], usuarios: [], ui: {} };
  base = Object.fromEntries(novo.atividades.map(a => [a.id, camposDe(a)]));
}
async function gravar(id, campos, removidas) {
  const y = demonstracao(); if (!y) return chamar('portaria_gravar', { atividade: id, campos, removidas });
  const a = y.d.atividades.find(b => b.id === id); if (!a || !aberta(a)) throw Object.assign(new Error(), { codigo: 'P0003' });
  Object.assign(a, campos); removidas.forEach(k => delete a[k]); localStorage.setItem('sindi-v1', JSON.stringify(y.d));
}
// no lugar do salvar do app: manda só o que mudou, um pedido de cada vez
let fila = Promise.resolve();
salvar = () => {
  for (const a of db.atividades) {
    const antes = base[a.id] || {}, agora = camposDe(a), campos = {}, removidas = Object.keys(antes).filter(k => !(k in agora));
    for (const k of Object.keys(agora)) if (agora[k] !== antes[k]) campos[k] = a[k];
    if (!Object.keys(campos).length && !removidas.length) continue;
    base[a.id] = agora;
    fila = fila.then(() => gravar(a.id, campos, removidas)).catch(er => { if (er.codigo === 'P0003') { toast('A equipe já finalizou esta conferência.'); atualizar(true); } else if (er.codigo === 'P0002') semLink(); else { toast('Não consegui guardar agora. Confira a internet e tente de novo.'); atualizar(true); } });
  }
};
render = () => desenhar();

function desenhar() {
  const ct = $('#content'), P = dados.predio || {}, a = ativ(vendo);
  if (a) { ct.innerHTML = `<article class="resumo"><button class="btn sm mb" data-voltar>← Voltar</button><div class="etiqueta">${esc(P.nome || '')}</div><h1>${esc(a.assunto)}</h1><p class="sub">${fmt(a.prazo)}, ${DIAS_SEMANA[dataDe(a.prazo).getDay()]}</p>${cartaoChecklist(a, false, true)}</article>`; carregarFotos(ct); return; }
  const L = [...db.atividades].sort((x, y) => x.prazo < y.prazo ? -1 : 1);
  const situacao = x => { const R = contaveis(x), feitos = R.filter(r => r.sit).length; return x.termo_devolucao ? tag('Chave devolvida', 'verde') : x.termo_entrega ? tag('Chave entregue', 'azul') : feitos ? tag(`${feitos} de ${R.length}`, 'azul') : tag('A fazer', 'laranja'); };
  ct.innerHTML = `<div class="row">${P.logo ? `<img src="${esc(P.logo)}" alt="" class="logo-resumo">` : ''}<div><div class="etiqueta">${esc(dados.nome)} · ${esc(P.nome || '')}</div><h1>Conferências</h1></div><button class="btn sm" data-atualizar style="margin-left:auto">Atualizar</button></div>
    <p class="sub">${L.length ? 'Toque na conferência para marcar a entrada, a saída e o termo da chave.' : 'Nada para conferir agora. Quando a equipe marcar uma festa, ela aparece aqui.'}</p>
    ${L.map(x => `<button class="card cartao-conselho ${x.prazo <= hojeIso() ? 'chama' : ''}" data-ver="${esc(x.id)}"><span><b>${esc(x.assunto)}</b><span class="small muted">${fmt(x.prazo)}, ${DIAS_SEMANA[dataDe(x.prazo).getDay()]}${x.prazo === hojeIso() ? ' · hoje' : ''}</span></span>${situacao(x)}</button>`).join('')}`;
}
document.addEventListener('click', e => {
  if (!dados) return;
  if (e.target.closest('[data-atualizar]')) { atualizar(true).then(() => toast('Pronto, está em dia.')); return; }
  const ver = e.target.closest('[data-ver]');
  if (ver || e.target.closest('[data-voltar]')) { vendo = ver ? ver.dataset.ver : ''; desenhar(); scrollTo(0, 0); }
});
function semLink() { try { localStorage.removeItem(GUARDA_CHAVE); } catch (e) { /* sem armazenamento */ } $('#content').innerHTML = '<div class="card vazio"><img src="img/sindi-pensando.png" alt=""><span>Este link não vale mais. Peça um novo à equipe do síndico.</span></div>'; dados = null; }
// busca de novo ao voltar para a página; com uma janela aberta, espera ela fechar
async function atualizar(forcar) {
  if (!forcar && $('#modal').classList.contains('show')) return;
  try { await fila; const novo = await ler(); if (!forcar && dados && JSON.stringify(novo) === JSON.stringify(dados)) return; receber(novo); if (vendo && !ativ(vendo)) vendo = ''; desenhar(); }
  catch (e) { if (e.codigo === 'P0002') semLink(); else if (!dados) $('#content').innerHTML = '<div class="card vazio"><img src="img/sindi-pensando.png" alt=""><span>Não consegui abrir agora. Confira a internet e recarregue a página.</span></div>'; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && dados) atualizar(); });
// a tela da portaria fica aberta o dia todo: a cada 2 minutos olha se a equipe marcou festa nova
setInterval(() => { if (!document.hidden && dados) atualizar(); }, 120000);
addEventListener('hashchange', () => location.reload());
CHAVE_DELA.length < 30 ? semLink() : atualizar(true);
