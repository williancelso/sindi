// A página do conselheiro (conselho.html). O link traz a chave dele depois do #, que não vai para o servidor do site.
// Só lê o que o síndico mandou para o conselho daquele prédio e guarda a resposta (banco/008).
// Quem acompanha os checklists vê também os do prédio, sem mudar nada (banco/010).
// a chave fica guardada neste aparelho e sai da barra de endereço (não vai para o histórico nem para quem olhar a tela)
const GUARDA_CHAVE = 'sindi-conselho';
const CHAVE_DELE = (() => {
  const h = location.hash.slice(1);
  try { if (h) { localStorage.setItem(GUARDA_CHAVE, h); history.replaceState(null, '', location.pathname + location.search); return h; } return localStorage.getItem(GUARDA_CHAVE) || ''; } catch (e) { return h; }
})();
let dados = null, vendo = '', rascunho = '';

// na demonstração, os dados estão neste mesmo navegador
function demonstracao() { try { const d = JSON.parse(localStorage.getItem('sindi-v1')), m = CHAVE_DELE && d.conselheiros.find(x => x.chave === CHAVE_DELE); return m ? { d, m } : null; } catch (e) { return null; } }
async function chamar(funcao, resto) {
  const r = await fetch(`${SUPABASE.url}/rest/v1/rpc/${funcao}`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ chave: CHAVE_DELE, ...resto }) });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw Object.assign(new Error(), { codigo: e.code }); }
  return r.status === 204 ? null : r.json();
}
// arquivos.js busca as fotos por aqui: com a chave do conselheiro, só vêm as dos checklists do prédio dele
const ESPACO = !demonstracao();
const pedir = (_, x) => chamar('conselho_foto', x);
async function ler() {
  const x = demonstracao(); if (!x) return chamar('conselho_ler');
  const { d, m } = x, c = d.condominios.find(y => y.id === m.condoId) || {};
  return { id: m.id, nome: m.nome, predio: { nome: c.nome, logo: c.logo }, consultas: d.consultas.filter(q => q.condoId === m.condoId).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).map(q => ({ ...q, votos: Object.fromEntries(Object.keys(q).filter(k => k.startsWith('voto_')).map(k => [k.slice(5), q[k]])) })),
    checklists: acompanha(m) ? { modelos: d.checklists.filter(k => k.condoId === m.condoId || (!k.condoId && d.atividades.some(a => a.checklistId === k.id && a.condoId === m.condoId))),
      atividades: d.atividades.filter(a => a.condoId === m.condoId && (a.checklistId || a.veioDe)).map(a => ({ ...a, quem: d.usuarios.find(u => u.id === a.responsavel)?.nome })) } : null };
}
// checklists.js lê de db, como no app
function receber(novo) { dados = novo; db = novo.checklists || { modelos: [], atividades: [] }; db.checklists = db.modelos; }
async function responder(q, voto, comentario) {
  const x = demonstracao(); if (!x) return chamar('conselho_responder', { consulta: q, voto, comentario });
  x.d.consultas.find(y => y.id === q)['voto_' + x.m.id] = { nome: x.m.nome, voto, comentario, em: new Date().toISOString() };
  localStorage.setItem('sindi-v1', JSON.stringify(x.d));
}

const meuVoto = q => q.votos[dados.id];
const espera = q => q.situacao === 'Aberta';
function desenhar() {
  const ct = $('#content'), P = dados.predio || {}, q = dados.consultas.find(x => x.id === vendo);
  const ck = db.modelos.find(x => 'ck_' + x.id === vendo);
  if (ck) { ct.innerHTML = folhaDoChecklist(ck, P); $$('details[open]', ct).forEach(d => carregarFotos(d)); return; }
  const topo = `${P.logo ? `<img src="${esc(P.logo)}" alt="" class="logo-resumo">` : ''}`;
  if (!q) {
    const linha = x => `<button class="card cartao-conselho ${espera(x) && !meuVoto(x) ? 'chama' : ''}" data-ver="${esc(x.id)}"><span><b>${esc(x.titulo)}</b><span class="small muted">${x.tipo === 'resumo' ? 'Resumo do mês' : 'Orçamento'} · ${fmt(iso(x.criadoEm))}</span></span>${espera(x) && !meuVoto(x) ? tag(x.tipo === 'resumo' ? 'Para ler' : 'Espera a sua resposta', 'laranja') : tag(meuVoto(x)?.voto || 'Encerrada', meuVoto(x) ? 'verde' : '')}</button>`;
    const falta = dados.consultas.filter(x => espera(x) && !meuVoto(x)), resto = dados.consultas.filter(x => !falta.includes(x));
    ct.innerHTML = `<div class="row">${topo}<div><div class="etiqueta">Conselho · ${esc(P.nome || '')}</div><h1>Oi, ${esc(dados.nome.split(' ')[0])}</h1></div></div><p class="sub">${falta.length ? `${falta.length === 1 ? 'Tem uma coisa esperando' : `Tem ${falta.length} coisas esperando`} por você.` : dados.consultas.length ? 'Está tudo respondido. Obrigada.' : dados.checklists ? 'Aqui você acompanha os checklists do prédio.' : 'Por enquanto, nada espera por você.'}</p>
      ${falta.map(linha).join('')}${resto.length ? `${falta.length ? '<h3 class="mt">O que você já viu</h3>' : ''}${resto.map(linha).join('')}` : ''}${dados.consultas.length || dados.checklists ? '' : '<p class="muted">O síndico ainda não mandou nada. Quando mandar, aparece aqui.</p>'}${dados.checklists ? listaDeChecklists() : ''}`;
    return;
  }
  const meu = meuVoto(q), outros = Object.entries(q.votos).filter(([id]) => id !== dados.id).map(([, v]) => v).sort((a, b) => a.em.localeCompare(b.em));
  ct.innerHTML = `<article class="resumo"><button class="btn sm mb" data-voltar>← Voltar</button><div class="etiqueta">${q.tipo === 'resumo' ? 'Resumo do mês' : 'Orçamento'} · ${esc(P.nome || '')}</div><h1>${esc(q.titulo)}</h1>${folhaDoConselho(q)}
    <section class="card mb no-print"><h3>${!espera(q) ? esc(q.desfecho || 'Encerrada') : meu ? 'A sua resposta' : q.tipo === 'resumo' ? 'Leu tudo?' : 'Você aprova esta proposta?'}</h3>
      ${meu ? `<p>${tag(meu.voto, meu.voto === 'Não aprovo' ? 'laranja' : 'verde')} <span class="small muted">${horaDoVoto(meu.em)}</span></p>` : ''}
      ${espera(q) ? `<label class="f"><span>${q.tipo === 'resumo' ? 'Quer perguntar ou dizer alguma coisa? (opcional)' : 'Comentário (opcional)'}</span><textarea id="comentario" maxlength="1000">${esc(rascunho || meu?.comentario || '')}</textarea></label>
      <div class="row">${(q.tipo === 'resumo' ? [['Li', meu ? 'Guardar o comentário' : 'Li o resumo', 'pri']] : [['Aprovo', 'Aprovo', 'pri'], ['Não aprovo', 'Não aprovo', '']]).map(([v, t, c]) => `<button class="btn ${c}" data-voto="${v}">${t}</button>`).join('')}</div>
      ${meu && q.tipo !== 'resumo' ? '<p class="small muted" style="margin:10px 0 0">Dá para mudar enquanto o síndico não encerrar.</p>' : ''}` : meu?.comentario ? `<p class="small" style="white-space:pre-wrap">${esc(meu.comentario)}</p>` : ''}</section>
    ${outros.length ? `<section class="card mb"><h3>O que o conselho respondeu</h3>${respostasDoConselho(outros)}</section>` : ''}</article>`;
}

// ---------- checklists do prédio, só para acompanhar ----------
function listaDeChecklists() {
  const dia = ck => ultimaAberta(ck)?.prazo || '9999', L = [...db.modelos].sort((a, b) => dia(a).localeCompare(dia(b)));
  const linha = ck => { const prox = ultimaAberta(ck), ult = ultimaFeita(ck);
    return `<button class="card cartao-conselho" data-ver="ck_${esc(ck.id)}"><span><b>${esc(ck.nome)}</b><span class="small muted">${[quandoRepete(ck), prox?.prazo && `próxima em ${fmt(prox.prazo)}`, ult && `última em ${fmt(ult.fechamento)}`].filter(Boolean).join(' · ')}</span></span>${prox && atrasada(prox) ? tag('Atrasada', 'laranja') : ult ? resultado(ult) : ''}</button>`; };
  return `<h3 class="mt">Checklists do prédio</h3>${L.map(linha).join('') || '<p class="muted">Ainda não tem checklist neste prédio.</p>'}`;
}
// um item conferido: como estava, o que foi visto, a atividade que nasceu dele e as fotos
// com check-in e checkout, o item mostra as duas marcações
function itemConferido(a, P) {
  const x = P[0], G = P.map(y => geradaPor(a, y)).filter(Boolean), fase = y => a.etapas ? `<span class="small muted">${FASES[y.fase]}</span> ` : '';
  return `<div class="ck-item"><div class="ck-texto"><b>${esc(x.texto)}</b>${P.filter(y => y.obs).map(y => `<div class="small">${a.etapas ? `<b>${FASES[y.fase]}:</b> ` : ''}${esc(y.obs)}</div>`).join('')}${G.map(g => `<div class="small muted">Atividade #${esc(g.num)}: ${esc(g.status.toLowerCase())}${aberta(g) ? g.prazo ? `, prazo ${fmt(g.prazo)}` : '' : ` em ${fmt(g.fechamento)}`}</div>`).join('')}</div>
    <span>${P.map(y => fase(y) + (y.sit ? tag(y.sit, y.sit === 'Conforme' ? 'verde' : 'laranja') : tag('A conferir'))).join(' ')}</span>${P.map(y => fotosHtml(a, y.k)).join('')}</div>`;
}
function folhaDoChecklist(ck, P) {
  const por = k => (a, b) => (a[k] || '').localeCompare(b[k] || ''), O = ocorrencias(ck), ab = O.filter(aberta).sort(por('prazo')), feitas = O.filter(a => !aberta(a)).sort(por('fechamento')).reverse().slice(0, 12);
  const itens = a => respostas(a).map((x, i) => itemConferido(a, fasesDe(a).map(f => respostas(a, f)[i]))).join('') + (a.termo && (a.termo_entrega || a.termo_devolucao) ? cartaoTermo(a, true) : ''), quem = a => a.quem ? `<div class="small muted">${esc(a.quem)}</div>` : '';
  const dia = s => !s ? 'Sem data' : `${fmt(s)} <span class="small muted">${DIAS_SEMANA[dataDe(s).getDay()]}</span>`;
  const bloco = (a, data, lado, abrir) => `<details ${abrir ? 'open' : ''}><summary><div><b>${dia(data)}</b>${quem(a)}</div>${lado}</summary>${itens(a)}</details>`;
  return `<article class="resumo"><button class="btn sm mb" data-voltar>← Voltar</button><div class="etiqueta">Checklist · ${esc(P.nome || '')}</div><h1>${esc(ck.nome)}</h1><p class="sub">${[esc(ck.local), quandoRepete(ck)].filter(Boolean).join(' · ')}</p>
    ${ab.length ? `<section class="card mb conferencias"><h3>${ab.length === 1 ? 'Próxima conferência' : 'Próximas conferências'}</h3>${ab.map(a => bloco(a, a.prazo, `${atrasada(a) ? tag('Atrasada', 'laranja') : ''}${comecou(a) ? resultado(a) : ''}`, comecou(a))).join('')}</section>` : ''}
    <section class="card mb conferencias"><h3>O que já foi conferido</h3>${feitas.map((a, i) => bloco(a, a.fechamento, resultado(a), !i)).join('') || '<p class="muted" style="margin:0">Nada ainda. Quando alguém conferir, aparece aqui.</p>'}</section></article>`;
}
// as fotos de um dia só são buscadas quando ele é aberto
document.addEventListener('toggle', e => { if (e.target.open) carregarFotos(e.target); }, true);
// aqui a foto só abre: quem tira é a equipe
acoes.verFoto = arg => {
  const [id, k] = arg.split('|'), f = db.atividades.find(a => a.id === id)?.[k]; if (!f) return;
  abrirModal({ titulo: `Foto · ${fmt(f.arquivoEm)}`, largo: true, corpo: `<div class="ck-foto-grande"><img data-foto="${esc(f.arquivoId)}" alt="Foto da conferência"></div>`, rodape: '<button class="btn pri" data-fechar>Fechar</button>', aoAbrir: carregarFotos });
};

document.addEventListener('click', async e => {
  if (!dados) return;
  const ver = e.target.closest('[data-ver]'), voto = e.target.closest('[data-voto]');
  if (ver || e.target.closest('[data-voltar]')) { vendo = ver ? ver.dataset.ver : ''; rascunho = ''; desenhar(); scrollTo(0, 0); return; }
  if (!voto) return;
  const bts = $$('[data-voto]'); bts.forEach(b => { b.disabled = true; });
  rascunho = $('#comentario').value;
  try { await responder(vendo, voto.dataset.voto, rascunho.trim()); rascunho = ''; receber(await ler()); desenhar(); toast('Anotei a sua resposta. Obrigada.'); }
  catch (er) { if (er.codigo === 'P0003') { toast('O síndico já encerrou esta consulta.'); await atualizar(); } else if (er.codigo === 'P0002') semLink(); else { toast('Não consegui guardar agora. Confira a internet e tente de novo.'); bts.forEach(b => { b.disabled = false; }); } }
});
function semLink() { try { localStorage.removeItem(GUARDA_CHAVE); } catch (e) { /* sem armazenamento */ } $('#content').innerHTML = '<div class="card vazio"><img src="img/sindi-pensando.png" alt=""><span>Este link não vale mais. Peça um novo ao síndico.</span></div>'; dados = null; }
async function atualizar() {
  try { const novo = await ler(); if (JSON.stringify(novo) === JSON.stringify(dados)) return; rascunho = $('#comentario')?.value || ''; receber(novo); desenhar(); }
  catch (e) { if (e.codigo === 'P0002') semLink(); else if (!dados) $('#content').innerHTML = '<div class="card vazio"><img src="img/sindi-pensando.png" alt=""><span>Não consegui abrir agora. Confira a internet e recarregue a página.</span></div>'; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && dados) atualizar(); });
addEventListener('hashchange', () => location.reload());
CHAVE_DELE.length < 30 ? semLink() : atualizar();
