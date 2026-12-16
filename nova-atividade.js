// Nova atividade: a pessoa escreve, fala ou fotografa, a Sindi prepara (com a IA ou pelas regras) e a pessoa confere antes de cadastrar.
const MAX_FOTOS_NOVA = 4;
const pedidoVazio = () => ({ texto: '', condoId: undefined, origem: 'Portal Web', conversaId: '', fotos: [], recado: '' });
let pedidoNovo = pedidoVazio(); // o que a pessoa contou. Fica aqui até cadastrar, então voltar não perde nada
let rascunhos = [];             // o que falta conferir: mais de um quando o relato tinha mais de um problema
let cadastradas = [];           // o que já entrou nesta leva
let preparando = null;          // espera da IA

function comecarNova(dados = {}) {
  soltarFotos(); pedidoNovo = { ...pedidoVazio(), ...dados }; rascunhos = []; cadastradas = []; preparando = null;
}
// foto escolhida que não ficou em nenhuma atividade não precisa continuar guardada
function soltarFotos() { for (const f of pedidoNovo.fotos) if (!cadastradas.some(id => ativ(id)?.['foto_' + f.arquivoId])) apagarArquivo(f.arquivoId); }
// rascunho que veio pronto, da conversa com a Sindi
const abrirNova = () => { if (location.hash === '#/nova') render(); else location.hash = '#/nova'; };
function conferirNova(L) { comecarNova(); rascunhos = L.map(completarRascunho); abrirNova(); }
const completarRascunho = r => ({ abertura: hojeIso(), origem: pedidoNovo.origem, responsavel: db.ui.userId, fotos: [], ...r, ...pedidoDaConversa(pedidoNovo.conversaId) });

rotas.nova = () => {
  depois(() => { carregarFotos(); if (ouvindo) marcarDitado(ouvindo.id, true); });
  if (rascunhos.length) return revisaoAtividade();
  if (preparando) return `<div class="nova"><img src="img/sindi-pensando.png" alt="Sindi pensando" class="sindi-nova"><h1>Já estou vendo.</h1><p class="sub" role="status">${pedidoNovo.fotos.length ? 'Olho as fotos e separo o que precisa de atividade.' : 'Leio o que você contou e separo o que precisa de atividade.'} Leva alguns segundos.</p><button class="btn" data-act="voltarNova">Cancelar</button></div>`;
  const p = pedidoNovo, escolhido = p.condoId ?? db.ui.condo ?? '';
  return `<div class="row"><button class="btn sm" data-go="#/atividades">← Voltar</button></div>
  <div class="nova">
    <img src="img/sindi-pensando.png" alt="Sindi pensando" class="sindi-nova"><h1>O que aconteceu no prédio?</h1>
    <p class="sub">${ia.ligada ? 'Escreve, fala ou manda uma foto' : 'Escreve ou fala'}. Eu preparo a atividade, com prazo e fornecedor, e você confere antes de salvar.</p>
    ${p.recado ? `<div class="card mb aviso-nova" role="status">${esc(p.recado)}</div>` : ''}
    <div class="card">
      <label class="f"><span>Condomínio</span><select id="novaCondo"><option value="">Deixe a Sindi descobrir pelo texto</option>${db.condominios.map(c => `<option value="${c.id}" ${c.id === escolhido ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
      <textarea id="novaTexto" aria-label="O que aconteceu no prédio" placeholder="Ex.: O elevador do bloco A está parando entre andares, urgente.">${esc(p.texto)}</textarea>
      <div class="mt" id="novaFotos">${fotosDoPedido(p.fotos)}</div>
      <div class="row"><button class="btn" data-act="ditar" data-arg="novaTexto">${ic('microfone', 17)} Falar</button>${botaoFoto()}<span class="spacer"></span><button class="btn ia" data-act="gerarAtiv">Pode deixar comigo</button></div>
      ${ia.ligada ? `<p class="small muted mt" style="margin-bottom:0">O texto e as fotos passam pela IA da Anthropic. <button class="link" data-act="sobreIA">Saber mais</button></p>` : ''}
    </div>
    <p class="muted mt">Prefere fazer manualmente? Comece pelo tipo:</p>
    <div class="row" style="justify-content:center">${TIPOS.map(t => `<button class="btn sm" data-act="manualTipo" data-arg="${t}">${t}</button>`).join('')}</div>
  </div>`;
};
acoes.sobreIA = () => abrirModal({ titulo: 'O que vai para a IA', corpo: `<p>${PRIVACIDADE_IA}</p><p>A Anthropic não usa esses pedidos para treinar a IA. Mesmo assim, evite mandar documento de gente ou foto de rosto.</p>`, rodape: '<button class="btn pri" data-fechar>Entendi</button>' });

// ---------- fotos ----------
const botaoFoto = () => `<button type="button" class="btn" data-act="fotoNova">${ic('camera', 17)} Foto</button>`;
acoes.fotoNova = () => escolherArquivo(L => { pedidoNovo.guardando = receberFotosNova(L); }, true, true);
const fotosDoPedido = L => L.length ? `<div class="ck-fotos">${L.map(f => `<span class="foto-nova"><img data-foto="${esc(f.arquivoId)}" alt="Foto escolhida"><button type="button" data-act="tirarFotoNova" data-arg="${esc(f.arquivoId)}" aria-label="Tirar esta foto">${ic('fechar', 14)}</button></span>`).join('')}</div>` : '';
const desenharFotosNova = () => { const el = $('#novaFotos'); if (el) { el.innerHTML = fotosDoPedido(rascunhos[0]?.fotos || pedidoNovo.fotos); carregarFotos(el); } };
async function receberFotosNova(arqs) {
  const p = pedidoNovo, r = rascunhos[0], guardadas = [];
  for (const arq of arqs) {
    if (p.fotos.length >= MAX_FOTOS_NOVA) { toast(`Aqui cabem ${MAX_FOTOS_NOVA} fotos. As outras você põe na atividade depois.`); break; }
    const ref = await guardarUm(arq, true); if (!ref) continue;
    if (pedidoNovo !== p) return apagarArquivo(ref.arquivoId); // a pessoa já foi para outra
    p.fotos.push(ref); r?.fotos.push(ref); guardadas.push(ref); desenharFotosNova();
  }
  if (guardadas.length) toast(guardadas.length === 1 ? 'Foto guardada.' : 'Fotos guardadas.');
}
acoes.tirarFotoNova = id => {
  if (rascunhos.length) rascunhos[0].fotos = rascunhos[0].fotos.filter(f => f.arquivoId !== id); // se sobrar sem dona, sai no fim
  else { pedidoNovo.fotos = pedidoNovo.fotos.filter(f => f.arquivoId !== id); apagarArquivo(id); }
  desenharFotosNova();
};
document.addEventListener('input', e => { if (e.target.id === 'novaTexto') pedidoNovo.texto = e.target.value; });
document.addEventListener('change', e => {
  if (e.target.id === 'novaCondo') pedidoNovo.condoId = e.target.value;
  if (e.target.closest('#frmAtiv') && rascunhos.length) Object.assign(rascunhos[0], lerCampos(CAMPOS_ATIV, $('#frmAtiv'))); // a tela pode se redesenhar sem perder o que foi ajustado
});

// ---------- preparar ----------
acoes.gerarAtiv = async () => {
  const p = pedidoNovo, vez = preparando = {};
  await p.guardando; if (preparando !== vez) return;
  const texto = p.texto.trim(), condoId = p.condoId ?? db.ui.condo ?? '', soFoto = !texto && p.fotos.length;
  const parar = recado => { if (preparando !== vez) return; preparando = null; p.recado = recado; if (location.hash === '#/nova') render(); };
  if (!texto && !soFoto) { preparando = null; return toast(ia.ligada ? 'Me conta o que aconteceu ou manda uma foto.' : 'Me conta o que aconteceu primeiro.'); }
  if (soFoto && !ia.ligada) { preparando = null; return toast('Ainda não sei ler a foto sozinha. Me conta em poucas palavras?'); }
  let L = null, nota = '';
  if (ia.ligada) {
    render();
    try {
      const r = await prepararComIA(texto, condoId, p.fotos);
      if (!r.rascunhos.length) return parar(r.recado || 'Não achei nada para resolver aí. Me conta um pouco mais?');
      L = r.rascunhos;
    } catch (e) {
      if (soFoto) return parar(motivoIA(e) + ' Me conta em poucas palavras o que a foto mostra?');
      nota = motivoIA(e) + ' Preenchi do jeito simples, então confere com calma.';
    }
    if (preparando !== vez) return; // cancelou enquanto esperava
  }
  preparando = null; p.recado = '';
  rascunhos = (L || [{ ...classificar(texto, condoId), fotos: [...p.fotos] }]).map(r => completarRascunho({ ...r, nota })); cadastradas = [];
  if (location.hash === '#/nova') { render(); $('#content').scrollTop = 0; } else toast('O rascunho está pronto em Nova atividade.');
};
acoes.manualTipo = t => { rascunhos = [completarRascunho({ tipo: t, prioridade: 'Normal', condoId: pedidoNovo.condoId ?? db.ui.condo ?? '', descricao: pedidoNovo.texto.trim(), fotos: [...pedidoNovo.fotos], manual: true })]; cadastradas = []; render(); };

// ---------- conferir ----------
function revisaoAtividade() {
  const r = rascunhos[0], total = cadastradas.length + rascunhos.length, varias = rascunhos.length > 1;
  return `<div class="row"><button class="btn sm" data-act="voltarNova">← Voltar</button></div>
  <div style="max-width:820px;margin:16px auto">
    ${total > 1 ? `<div class="etiqueta">Atividade ${cadastradas.length + 1} de ${total}</div>` : ''}
    <h1>${r.manual ? 'Preencha os campos da atividade' : 'Confira o que a Sindi anotou'}</h1>
    <p class="sub">${r.manual ? 'Cadastro manual.' : varias && !cadastradas.length ? `Separei em ${rascunhos.length}, uma para cada problema. Ajuste o que quiser.` : 'Já vi aqui e preenchi o que deu. Ajuste o que quiser.'}</p>
    ${r.nota ? `<p class="small muted" role="status">${esc(r.nota)}</p>` : ''}
    ${r.agora ? `<div class="card mb aviso-nova"><b>Antes de tudo:</b> ${esc(r.agora)}</div>` : ''}
    ${r.faltando?.length ? `<div class="card mb" style="background:var(--salvia-t)"><b>A Sindi precisa saber:</b><ul>${r.faltando.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>` : ''}
    <div class="card"><form class="grid g2" id="frmAtiv" onsubmit="return false">${CAMPOS_ATIV.map(f => `<div style="${f.inteiro ? 'grid-column:1/-1' : ''}">${campo(f, r[f.k])}</div>`).join('')}</form>
    <div id="novaFotos">${fotosDoPedido(r.fotos)}</div>
    <div class="row">${botaoFoto()}<span class="spacer"></span>${varias ? '<button class="btn" data-act="pularNova">Pular esta</button>' : '<button class="btn" data-act="voltarNova">Cancelar</button>'}<button class="btn pri" data-act="salvarNova">${varias ? 'Cadastrar e ver a próxima' : 'Cadastrar atividade'}</button></div></div>
  </div>`;
}
// volta para o relato, do jeito que estava. Se algo desta leva já entrou, termina por aqui
acoes.voltarNova = () => { preparando = null; rascunhos = []; cadastradas.length ? terminarNova() : render(); };
acoes.pularNova = () => seguirNova();
acoes.salvarNova = () => {
  const r = rascunhos[0], d = lerCampos(CAMPOS_ATIV, $('#frmAtiv'));
  const falta = CAMPOS_ATIV.filter(f => f.obrig && !d[f.k]); if (falta.length) return toast('Preencha: ' + falta.map(f => f.rotulo).join(', '));
  const fotos = Object.fromEntries(r.fotos.map(f => ['foto_' + f.arquivoId, { ...f, item: 'pedido' }]));
  const a = criarAtividade({ ...d, ...(d.solicitante === 'Morador' && r.morador ? { morador: r.morador } : {}), ...fotos, abertura: d.abertura || hojeIso() });
  const c = !cadastradas.length && db.conversas.find(x => x.id === pedidoNovo.conversaId); if (c) c.atividadeId = a.id;
  r.aoCadastrar?.(a); cadastradas.push(a.id); salvar(); seguirNova();
};
function seguirNova() {
  rascunhos.shift(); if (!rascunhos.length) return cadastradas.length ? terminarNova() : acoes.voltarNova();
  render(); $('#content').scrollTop = 0;
}
function terminarNova() {
  const L = cadastradas, a = ativ(L[0]);
  comecarNova();
  location.hash = L.length === 1 ? '#/atividade/' + a.id : '#/atividades';
  toast(L.length === 1 ? `Anotei. Atividade #${a.num} cadastrada.` : `Anotei. ${L.length} atividades cadastradas.`);
}

// ---------- na página da atividade ----------
const cartaoFotos = a => { const F = fotosHtml(a, 'pedido'); if (!F && !aberta(a)) return ''; depois(() => carregarFotos()); return `<h3>Fotos</h3>${F}${aberta(a) ? `<button class="btn sm no-print" data-act="ckFoto" data-arg="${a.id}|pedido">${ic('camera', 16)} Pôr foto</button>` : ''}`; };
