// A página do conselheiro (conselho.html). O link traz a chave dele depois do #, que não vai para o servidor do site.
// Só lê o que o síndico mandou para o conselho daquele prédio e guarda a resposta (banco/008).
const CHAVE_DELE = location.hash.slice(1);
let dados = null, vendo = '', rascunho = '';

// na demonstração, os dados estão neste mesmo navegador
function demonstracao() { try { const d = JSON.parse(localStorage.getItem('sindi-v1')), m = CHAVE_DELE && d.conselheiros.find(x => x.chave === CHAVE_DELE); return m ? { d, m } : null; } catch (e) { return null; } }
async function chamar(funcao, resto) {
  const r = await fetch(`${SUPABASE.url}/rest/v1/rpc/${funcao}`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ chave: CHAVE_DELE, ...resto }) });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw Object.assign(new Error(), { codigo: e.code }); }
  return r.status === 204 ? null : r.json();
}
async function ler() {
  const x = demonstracao(); if (!x) return chamar('conselho_ler');
  const { d, m } = x, c = d.condominios.find(y => y.id === m.condoId) || {};
  return { id: m.id, nome: m.nome, predio: { nome: c.nome, logo: c.logo }, consultas: d.consultas.filter(q => q.condoId === m.condoId).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).map(q => ({ ...q, votos: Object.fromEntries(Object.keys(q).filter(k => k.startsWith('voto_')).map(k => [k.slice(5), q[k]])) })) };
}
async function responder(q, voto, comentario) {
  const x = demonstracao(); if (!x) return chamar('conselho_responder', { consulta: q, voto, comentario });
  x.d.consultas.find(y => y.id === q)['voto_' + x.m.id] = { nome: x.m.nome, voto, comentario, em: new Date().toISOString() };
  localStorage.setItem('sindi-v1', JSON.stringify(x.d));
}

const meuVoto = q => q.votos[dados.id];
const aberta = q => q.situacao === 'Aberta';
function desenhar() {
  const ct = $('#content'), P = dados.predio || {}, q = dados.consultas.find(x => x.id === vendo);
  const topo = `${P.logo ? `<img src="${esc(P.logo)}" alt="" class="logo-resumo">` : ''}`;
  if (!q) {
    const linha = x => `<button class="card cartao-conselho ${aberta(x) && !meuVoto(x) ? 'chama' : ''}" data-ver="${esc(x.id)}"><span><b>${esc(x.titulo)}</b><span class="small muted">${x.tipo === 'resumo' ? 'Resumo do mês' : 'Orçamento'} · ${fmt(iso(x.criadoEm))}</span></span>${aberta(x) && !meuVoto(x) ? tag(x.tipo === 'resumo' ? 'Para ler' : 'Espera a sua resposta', 'laranja') : tag(meuVoto(x)?.voto || 'Encerrada', meuVoto(x) ? 'verde' : '')}</button>`;
    const falta = dados.consultas.filter(x => aberta(x) && !meuVoto(x)), resto = dados.consultas.filter(x => !falta.includes(x));
    ct.innerHTML = `<div class="row">${topo}<div><div class="etiqueta">Conselho · ${esc(P.nome || '')}</div><h1>Oi, ${esc(dados.nome.split(' ')[0])}</h1></div></div><p class="sub">${falta.length ? `${falta.length === 1 ? 'Tem uma coisa esperando' : `Tem ${falta.length} coisas esperando`} por você.` : 'Está tudo respondido. Obrigada.'}</p>
      ${falta.map(linha).join('')}${resto.length ? `${falta.length ? '<h3 class="mt">O que você já viu</h3>' : ''}${resto.map(linha).join('')}` : ''}${dados.consultas.length ? '' : '<p class="muted">O síndico ainda não mandou nada. Quando mandar, aparece aqui.</p>'}`;
    return;
  }
  const meu = meuVoto(q), outros = Object.entries(q.votos).filter(([id]) => id !== dados.id).map(([, v]) => v).sort((a, b) => a.em.localeCompare(b.em));
  ct.innerHTML = `<article class="resumo"><button class="btn sm mb" data-voltar>← Voltar</button><div class="etiqueta">${q.tipo === 'resumo' ? 'Resumo do mês' : 'Orçamento'} · ${esc(P.nome || '')}</div><h1>${esc(q.titulo)}</h1>${folhaDoConselho(q)}
    <section class="card mb no-print"><h3>${!aberta(q) ? esc(q.desfecho || 'Encerrada') : meu ? 'A sua resposta' : q.tipo === 'resumo' ? 'Leu tudo?' : 'Você aprova esta proposta?'}</h3>
      ${meu ? `<p>${tag(meu.voto, meu.voto === 'Não aprovo' ? 'laranja' : 'verde')} <span class="small muted">${horaDoVoto(meu.em)}</span></p>` : ''}
      ${aberta(q) ? `<label class="f"><span>${q.tipo === 'resumo' ? 'Quer perguntar ou dizer alguma coisa? (opcional)' : 'Comentário (opcional)'}</span><textarea id="comentario" maxlength="1000">${esc(rascunho || meu?.comentario || '')}</textarea></label>
      <div class="row">${(q.tipo === 'resumo' ? [['Li', meu ? 'Guardar o comentário' : 'Li o resumo', 'pri']] : [['Aprovo', 'Aprovo', 'pri'], ['Não aprovo', 'Não aprovo', '']]).map(([v, t, c]) => `<button class="btn ${c}" data-voto="${v}">${t}</button>`).join('')}</div>
      ${meu && q.tipo !== 'resumo' ? '<p class="small muted" style="margin:10px 0 0">Dá para mudar enquanto o síndico não encerrar.</p>' : ''}` : meu?.comentario ? `<p class="small" style="white-space:pre-wrap">${esc(meu.comentario)}</p>` : ''}</section>
    ${outros.length ? `<section class="card mb"><h3>O que o conselho respondeu</h3>${respostasDoConselho(outros)}</section>` : ''}</article>`;
}
document.addEventListener('click', async e => {
  const ver = e.target.closest('[data-ver]'), voto = e.target.closest('[data-voto]');
  if (ver || e.target.closest('[data-voltar]')) { vendo = ver ? ver.dataset.ver : ''; rascunho = ''; desenhar(); scrollTo(0, 0); return; }
  if (!voto) return;
  const bts = $$('[data-voto]'); bts.forEach(b => { b.disabled = true; });
  rascunho = $('#comentario').value;
  try { await responder(vendo, voto.dataset.voto, rascunho.trim()); rascunho = ''; dados = await ler(); desenhar(); toast('Anotei a sua resposta. Obrigada.'); }
  catch (er) { if (er.codigo === 'P0003') { toast('O síndico já encerrou esta consulta.'); await atualizar(); } else if (er.codigo === 'P0002') semLink(); else { toast('Não consegui guardar agora. Confira a internet e tente de novo.'); bts.forEach(b => { b.disabled = false; }); } }
});
function semLink() { $('#content').innerHTML = '<div class="card vazio"><img src="img/sindi-pensando.png" alt=""><span>Este link não vale mais. Peça um novo ao síndico.</span></div>'; dados = null; }
async function atualizar() {
  try { const novo = await ler(); if (JSON.stringify(novo) === JSON.stringify(dados)) return; rascunho = $('#comentario')?.value || ''; dados = novo; desenhar(); }
  catch (e) { if (e.codigo === 'P0002') semLink(); else if (!dados) $('#content').innerHTML = '<div class="card vazio"><img src="img/sindi-pensando.png" alt=""><span>Não consegui abrir agora. Confira a internet e recarregue a página.</span></div>'; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && dados) atualizar(); });
addEventListener('hashchange', () => location.reload());
CHAVE_DELE.length < 30 ? semLink() : atualizar();
