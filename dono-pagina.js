// A área do dono da Sindi (dono.html, banco/017_area_do_dono.sql). O link traz a chave do dono depois do #,
// que não vai para o servidor do site; ela fica neste aparelho e sai da barra de endereço.
// Mostra todos os espaços (os grátis, com o contato de quem criou), gera um link novo de entrada,
// troca o plano e apaga espaço grátis. O banco confere a chave do dono a cada pedido.
const GUARDA_DONO = 'sindi-dono';
const CHAVE_DONO = (() => {
  const h = location.hash.slice(1);
  try { if (h) { localStorage.setItem(GUARDA_DONO, h); history.replaceState(null, '', location.pathname + location.search); return h; } return localStorage.getItem(GUARDA_DONO) || ''; } catch (e) { return h; }
})();
let espacos = [], filtro = '', carregado = 0;

async function chamar(funcao, resto) {
  const r = await fetch(`${SUPABASE.url}/rest/v1/rpc/${funcao}`, { method: 'POST', headers: { apikey: SUPABASE.chave, 'Content-Type': 'application/json' },
    body: JSON.stringify({ chave: CHAVE_DONO, ...resto }), signal: AbortSignal.timeout(20000) });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw Object.assign(new Error(e.message || 'erro'), { codigo: e.code }); }
  return r.status === 204 ? null : r.json();
}
const novaChave = () => { const b = new Uint8Array(32); crypto.getRandomValues(b); return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const linkDoEspaco = chave => `${location.origin}${location.pathname.replace(/dono\.html$/, '')}#espaco=${chave}`;
const quando = s => { if (!s) return '—'; const d = new Date(s); return `${fmt(iso(d))} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const hojeAqui = s => s && iso(new Date(s)) === hojeIso();
const soDigitos = t => String(t || '').replace(/\D/g, '');
const zap = (tel, texto) => { const n = soDigitos(tel); return `https://wa.me/${n.length <= 11 ? '55' + n : n}?text=${encodeURIComponent(texto)}`; };
const espaco = id => espacos.find(e => e.id === id);
const quem = e => e.contato?.nome || (e.plano === 'equipe' ? 'Equipe' : 'Sem nome');

async function atualizar() {
  try { espacos = await chamar('dono_listar'); carregado = Date.now(); desenhar(); }
  catch (e) {
    $('#content').innerHTML = `<div class="vazio vazio-folgado"><img src="img/sindi-pensando.png" alt="" class="alto-110"><h1 class="titulo-calmo">Área do dono</h1>
      <p class="muted">${e.codigo === '42501' || !CHAVE_DONO ? 'Abra esta página pelo seu link de dono.' : 'Não consegui falar com o banco. Confira a internet.'}</p>
      <button class="btn pri" onclick="location.reload()">Tentar de novo</button></div>`;
  }
}

function desenhar() {
  const g = espacos.filter(e => e.plano === 'gratis'), busca = semAcento(filtro);
  const lista = espacos.filter(e => !busca || semAcento([e.nome, ...(e.condominios || []), ...Object.values(e.contato || {})].join(' ')).includes(busca));
  const chips = [[espacos.length, 'espaços'], [g.length, 'grátis'], [espacos.filter(e => hojeAqui(e.criado_em)).length, 'criados hoje'],
    [espacos.filter(e => hojeAqui(e.usado_em)).length, 'usaram hoje'], [espacos.reduce((s, e) => s + (e.ia_hoje || 0), 0), 'pedidos à IA hoje']];
  $('#content').innerHTML = `<div class="etiqueta">Dono da Sindi</div><h1>Área do dono</h1>
    <p class="sub">Todos os cadastros. Atualizado às ${quando(new Date(carregado).toISOString()).slice(-5)}.</p>
    <div class="nums-linha mb">${chips.map(([n, t]) => `<span class="num-chip"><b>${n}</b> ${t}</span>`).join('')}</div>
    <div class="row mb"><input id="buscaDono" class="cresce" placeholder="Buscar por prédio, nome, cidade, telefone ou e-mail" aria-label="Buscar" value="${esc(filtro)}">
      <button class="btn" data-act="donoAtualizar">Atualizar</button><button class="btn" data-act="donoPlanilha">Baixar planilha</button></div>
    ${tabela([
      { t: 'Condomínio', f: e => `<b>${esc((e.condominios || [])[0] || e.nome)}</b>${(e.condominios || []).length > 1 ? ` <span class="small muted">+${e.condominios.length - 1}</span>` : ''}<div>${tag(e.plano === 'gratis' ? 'Grátis' : 'Equipe', e.plano === 'gratis' ? '' : 'ok')}</div>` },
      { t: 'Quem criou', f: e => `${esc(quem(e))}<div class="small muted">${esc(e.contato?.papel || '')}</div>` },
      { t: 'Contato', f: e => [e.contato?.telefone && `<a href="${zap(e.contato.telefone, `Oi, ${quem(e).split(' ')[0]}! Aqui é da Sindi.`)}" target="_blank" rel="noopener">${esc(e.contato.telefone)}</a>`,
        e.contato?.email && `<a href="mailto:${esc(e.contato.email)}">${esc(e.contato.email)}</a>`].filter(Boolean).join('<br>') || '—' },
      { t: 'Cidade', f: e => `${esc(e.contato?.cidade || '—')}${e.contato?.unidades ? `<div class="small muted">${esc(e.contato.unidades)} unidades</div>` : ''}` },
      { t: 'Criado', f: e => quando(e.criado_em) },
      { t: 'Último uso', f: e => quando(e.usado_em) },
      { t: 'Uso', f: e => `<span class="small">${e.registros} registros · ${e.pessoas} na equipe<br>IA hoje: ${e.ia_hoje} · ${e.arquivos_mb} MB</span>` },
      { t: '', f: e => `<div class="row"><button class="btn sm pri" data-act="donoLink" data-arg="${e.id}">Mandar link novo</button>
        <button class="btn sm" data-act="donoPlano" data-arg="${e.id}">${e.plano === 'gratis' ? 'Liberar plano equipe' : 'Voltar ao grátis'}</button>
        ${e.plano === 'gratis' ? `<button class="btn sm" data-act="donoApagar" data-arg="${e.id}">Apagar</button>` : ''}</div>` }
    ], lista, { vazio: busca ? 'Nada com essa busca.' : 'Ninguém se cadastrou ainda.' })}`;
  const b = $('#buscaDono'); b.oninput = () => { filtro = b.value; const pos = b.selectionStart; desenhar(); const n = $('#buscaDono'); n.focus(); n.setSelectionRange(pos, pos); };
}

acoes.donoAtualizar = () => atualizar().then(() => toast('Atualizado.'));
// o link de antes não pode ser lido (o banco guarda só o resumo): mandar de novo é gerar um novo, e o antigo para
acoes.donoLink = id => { const e = espaco(id); confirmar(`Gerar um link novo para ${quem(e)} (${(e.condominios || [])[0] || e.nome})? O link de agora para de abrir. Os dados continuam todos lá.`, async () => {
  const chave = novaChave();
  try { await chamar('dono_trocar_link', { espaco: id, nova_chave: chave }); } catch (x) { return toast('Não consegui gerar agora. Tente de novo.'); }
  const link = linkDoEspaco(chave), texto = `Oi, ${quem(e).split(' ')[0]}! Aqui é da Sindi. Este é o seu novo link de entrada: ${link}\nGuarde bem: é por ele que você entra.`;
  setTimeout(() => abrirModal({ titulo: 'Link novo pronto', corpo: `<p>Mande para ${esc(quem(e))}. O de antes já não abre.</p><textarea readonly class="min-alto-90" aria-label="Link novo">${esc(link)}</textarea>`,
    rodape: `${e.contato?.email ? `<a class="btn" href="mailto:${esc(e.contato.email)}?subject=${encodeURIComponent('Seu link da Sindi')}&body=${encodeURIComponent(texto)}">Mandar por e-mail</a>` : ''}
      <button class="btn" id="btnCopiarDono">Copiar</button>${e.contato?.telefone ? `<a class="btn pri" href="${zap(e.contato.telefone, texto)}" target="_blank" rel="noopener">Mandar no WhatsApp</a>` : ''}`,
    aoAbrir: () => { $('#btnCopiarDono').onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => toast('Link copiado.'), () => toast('Selecione o link e copie.')); } }), 80);
}, 'Gerar link novo'); };
acoes.donoPlano = id => { const e = espaco(id), vai = e.plano === 'gratis' ? 'equipe' : 'gratis';
  confirmar(vai === 'equipe' ? `Liberar o plano equipe para ${quem(e)}? Sai o limite de um condomínio e a IA usa o limite geral.` : `Voltar ${quem(e)} para o plano grátis? Volta o limite de um condomínio.`, async () => {
    try { await chamar('dono_plano', { espaco: id, plano: vai }); await atualizar(); toast('Pronto, troquei o plano.'); } catch (x) { toast('Não consegui trocar agora. Tente de novo.'); }
  }, vai === 'equipe' ? 'Liberar' : 'Voltar ao grátis'); };
acoes.donoApagar = id => { const e = espaco(id);
  confirmar(`Apagar o espaço de ${quem(e)} (${(e.condominios || [])[0] || e.nome})? Somem os dados, os arquivos e o histórico. Não dá para desfazer.`, async () => {
    try { await chamar('dono_apagar', { espaco: id }); await atualizar(); toast('Apaguei o espaço.'); } catch (x) { toast('Não consegui apagar agora. Tente de novo.'); }
  }, 'Apagar de vez'); };
acoes.donoPlanilha = () => baixar(`sindi-cadastros-${hojeIso()}.csv`, csv([['Condomínio', 'Plano', 'Nome', 'Papel', 'WhatsApp', 'E-mail', 'Cidade', 'Unidades', 'Criado', 'Último uso', 'Registros', 'IA hoje'],
  ...espacos.map(e => [(e.condominios || [])[0] || e.nome, e.plano, e.contato?.nome || '', e.contato?.papel || '', e.contato?.telefone || '', e.contato?.email || '', e.contato?.cidade || '', e.contato?.unidades || '',
    quando(e.criado_em), quando(e.usado_em), String(e.registros), String(e.ia_hoje)])]), 'text/csv');

atualizar();
setInterval(() => { if (!document.hidden && !$('#modal').classList.contains('show') && document.activeElement?.id !== 'buscaDono') atualizar(); }, 30000);
