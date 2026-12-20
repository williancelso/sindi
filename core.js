// Núcleo: dados, utilidades, modal, formulários, rotas e IA local.
// para celulares e navegadores mais antigos (iPhone com iOS 15, por exemplo), que ainda não têm estes recursos
if (!Array.prototype.at) for (const T of [Array, String]) Object.defineProperty(T.prototype, 'at', { configurable: true, writable: true, value(i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; } });
if (typeof AbortSignal !== 'undefined' && !AbortSignal.timeout) AbortSignal.timeout = ms => { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; };
let CHAVE = 'sindi-v1'; // com o espaço por link, nuvem.js troca por outra
let db;
function carregar() {
  try { db = JSON.parse(guardado.ler(CHAVE)); } catch (e) { db = null; }
  if (!db || db.versao !== 1) { db = criarDadosIniciais(); salvar(); }
  completarDados();
}
// dados salvos antes de um módulo novo recebem os campos que faltam, sem perder nada
function completarDados() {
  // a lixeira guarda por 90 dias; depois, sai de vez
  if (Array.isArray(db.lixeira)) { const limite = somaDias(hojeIso(), -90), antes = db.lixeira.length; db.lixeira = db.lixeira.filter(l => !l.quando || l.quando >= limite); if (db.lixeira.length !== antes) setTimeout(salvar); }
  // o campo do funcionário próprio tinha dois nomes: fica o da ficha do prédio
  for (const c of db.condominios || []) if ('funcionarioProprio' in c) { if (c.funcionarioProprio && c.funcProprio !== 'Sim') c.funcProprio = 'Sim'; delete c.funcionarioProprio; }
  const ini = criarDadosIniciais();
  // nomes antigos da conversa com a Sindi (antes de 13/12/2026): leva o que já estava salvo para os nomes novos
  for (const [velho, novo] of [['maria', 'conversaSindi'], ['mariaHistorico', 'historicoSindi']]) if (db[velho] !== undefined) { if (db[novo] === undefined) db[novo] = db[velho]; delete db[velho]; }
  if (db.modelosVistoria) { if (!db.checklists) db.checklists = db.modelosVistoria.map(deModeloAntigo); delete db.modelosVistoria; } // viraram Checklists em 15/12/2026
  for (const k of Object.keys(ini)) if (db[k] === undefined) db[k] = ini[k];
  for (const k of Object.keys(ini.config)) if (db.config[k] === undefined) db.config[k] = ini.config[k];
  for (const k of Object.keys(ini.categorias)) if (!db.categorias[k]) db.categorias[k] = ini.categorias[k];
  if (!db.usuarios.some(u => u.id === db.ui.userId)) db.ui.userId = ini.ui.userId; // usuário de antes que não existe mais
  // condomínios de antes da ficha: os de exemplo ganham a ficha pronta, os outros só o que é padrão
  for (const c of db.condominios) {
    const ex = ini.condominios.find(x => x.id === c.id) || {};
    for (const k of Object.keys(ex)) if (c[k] === undefined) c[k] = ex[k];
    if (!c.slug) c.slug = linkLivre(c.nome, c.id);
    if (!c.fluxoMorador) c.fluxoMorador = 'Aprovação';
    // o contato solto da administradora virou o SAC, e dois serviços mudaram de nome (15/12/2026)
    if ((c.admContato || c.admEmail) && !(c.setores || []).some(s => s.id === 'sac')) {
      const telefone = (String(c.admContato || '').match(/[(+\d][\d\s().-]{6,}\d/) || [''])[0];
      c.setores = [...(c.setores || []), { id: 'sac', cargo: 'SAC', nome: String(c.admContato || '').replace(telefone, '').replace(/^[\s·,;:|-]+|[\s·,;:|-]+$/g, ''), telefone, email: c.admEmail || '', acesso: ehPublico(c, 'administracao') ? 'Público' : 'Interno' }];
    }
    delete c.admContato; delete c.admEmail;
    for (const p of c.prestadores || []) p.servico = { 'Câmeras': 'Câmeras (CFTV)', 'Gás': 'Gás de cozinha' }[p.servico] || p.servico;
  }
  for (const a of db.atividades) {
    if (!a.solicitante) a.solicitante = ['WhatsApp', 'App do morador', 'Morador'].includes(a.origem) ? 'Morador' : 'Equipe';
    if (a.recorrencia && a.recorrencia !== 'Não se repete' && !a.serieId && a.status !== 'Resolvido') { a.serieId = a.id; db.series[a.id] = modeloSerie(a); }
  }
  for (const c of db.conversas) { if (!c.tipo) c.tipo = { Fornecedores: 'Fornecedor', Grupos: 'Grupo' }[c.fila] || 'Morador'; if (!c.ultimaEm) c.ultimaEm = new Date().toISOString(); }
  salvar();
}
// o navegador pode recusar o armazenamento (aba anônima, página hospedada): nesse caso segue sem ele
const guardado = { ler: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, gravar: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento local */ } } };
// com os dados no banco, o navegador guarda só o que é da pessoa
function guardarLocal() { guardado.gravar(CHAVE, JSON.stringify(typeof soDaPessoa === 'function' ? soDaPessoa() : db)); }
function salvar() { guardarLocal(); if (typeof sincronizar === 'function') { sincronizar(); anotarHistorico(); } }

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// datas (sempre no formato AAAA-MM-DD, hora local)
const hoje = () => { const x = new Date(); x.setHours(0, 0, 0, 0); return x; };
const iso = dt => { const x = new Date(dt); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const hojeIso = () => iso(hoje());
const dataDe = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const somaDias = (s, n) => { const x = dataDe(s); x.setDate(x.getDate() + n); return iso(x); };
// dia 31 mais um mês cai no último dia do mês seguinte (28 ou 30), não no começo do outro
const somaMeses = (s, n) => { const x = dataDe(s), d = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(d, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return iso(x); };
const somaDiasUteis = (s, n) => { const x = dataDe(s); while (n > 0) { x.setDate(x.getDate() + 1); if (x.getDay() !== 0 && x.getDay() !== 6) n--; } return iso(x); };
const aberta = a => a.status !== 'Resolvido';
const atrasada = a => aberta(a) && a.prazo && dataDe(a.prazo) < hoje();
const diasAte = s => s ? Math.round((dataDe(s) - hoje()) / 86400000) : null;
// a data dita do jeito que a gente fala: "há 2 dias", "hoje", "em 5 dias"
const faltam = s => { const d = diasAte(s); return d === 0 ? 'hoje' : d === 1 ? 'amanhã' : d === -1 ? 'ontem' : d < 0 ? `há ${-d} dias` : `em ${d} dias`; };
const fmt = s => { if (!s) return '—'; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };
const brl = v => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const ajusteFimDeSemana = s => { // sábado vai para sexta, domingo para segunda; se a sexta já passou, vai para segunda
  const x = dataDe(s); if (x.getDay() === 6) x.setDate(x.getDate() - 1); if (x.getDay() === 0) x.setDate(x.getDate() + 1);
  if (x < hoje() && dataDe(s) >= hoje()) x.setDate(x.getDate() + 3);
  return iso(x);
};
// 57: o prazo que caiu no fim de semana muda, e a pessoa fica sabendo
const NOME_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const prazoUtil = s => { const p = ajusteFimDeSemana(s);
  if (p !== s) { const de = NOME_DIA[dataDe(s).getDay()]; setTimeout(() => toast(`${de[0].toUpperCase() + de.slice(1)}: passei para ${NOME_DIA[dataDe(p).getDay()]}, ${fmt(p).slice(0, 5)}.`), 400); }
  return p; };

// nomes
const condo = id => db.condominios.find(c => c.id === id);
const nomeCondo = id => condo(id)?.nome || '—';
const nomeUser = id => db.usuarios.find(u => u.id === id)?.nome || '—';
const forn = id => db.fornecedores.find(f => f.id === id);
const nomeForn = id => forn(id)?.nome || '—';
const doCondo = lista => lista.filter(x => !db.ui.condo || !x.condoId || x.condoId === db.ui.condo); // sempre uma lista nova: ordenar na tela não mexe nos dados
const optCondos = () => db.condominios.map(c => ({ v: c.id, t: c.nome }));
const optUsers = () => db.usuarios.map(u => ({ v: u.id, t: u.nome }));
const optForns = () => db.fornecedores.map(f => ({ v: f.id, t: f.nome + ' · ' + f.servicos }));
const cats = (onde = 'atividades') => db.categorias[onde].map(c => c.nome);
const optCats = (onde = 'atividades') => () => db.categorias[onde].map(c => ({ v: c.nome, t: c.grupo + ' › ' + c.nome }));
const grupoDe = (nome, onde = 'atividades') => db.categorias[onde].find(c => c.nome === nome)?.grupo || 'Outros';
// correção leve de texto (Preferências › correção pela Sindi)
const corrigir = t => !db.config.correcaoTexto ? t : (t = t.trim().replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').replace(/\bvc\b/gi, 'você').replace(/(^|\s)q(?=\s+[a-zà-ú])/g, '$1que').replace(/\btb\b/gi, 'também'), t ? t[0].toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.') : t);

// os botões menos usados ficam guardados em "Mais"
const menuMais = (botoes, tam = '') => `<details class="mais"><summary class="btn ${tam}">Mais ${ic('abaixo', 14)}</summary><div class="mais-lista">${botoes.join('')}</div></details>`;
function tag(txt, cor = '') { return `<span class="tag ${cor}">${esc(txt)}</span>`; }
// aviso curto no rodapé; com { desfazer }, mostra o botão para voltar atrás
function toast(msg, { desfazer } = {}) {
  const t = $('#toast');
  t.innerHTML = `<img src="img/sindi-icone.png" alt=""><span>${esc(msg)}</span>${desfazer ? `<button class="link-claro" id="btnDesfazer">${ic('desfazer', 16)} Desfazer</button>` : ''}`;
  t.classList.add('show'); clearTimeout(t._h);
  if (desfazer) { t.style.pointerEvents = 'auto'; $('#btnDesfazer').onclick = () => { desfazer(); salvar(); render(); t.classList.remove('show'); }; }
  else t.style.pointerEvents = 'none';
  t._h = setTimeout(() => t.classList.remove('show'), desfazer ? 6000 : Math.max(2800, msg.length * 60)); // texto maior fica mais tempo
}
function baixar(nome, conteudo, tipo = 'text/plain') {
  // hospedada no Claude, a página não baixa arquivos sozinha: pede ao Claude, que confirma com a pessoa
  if (typeof capDownloads !== 'undefined' && capDownloads) return capDownloads.save({ filename: nome, data: conteudo }).then(() => toast('Pronto, guardei o arquivo.'), e => { if (e && e.code !== 'declined') mostrarParaCopiar(nome, conteudo); });
  if (typeof HOSPEDADO !== 'undefined' && HOSPEDADO) return mostrarParaCopiar(nome, conteudo);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo + ';charset=utf-8' }));
  a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function mostrarParaCopiar(nome, conteudo) {
  abrirModal({ titulo: nome, largo: true, corpo: `<p class="muted sem-margem-topo">Aqui não dá para baixar o arquivo. Copie o conteúdo e cole onde precisar.</p><textarea readonly class="texto-codigo">${esc(conteudo)}</textarea>`,
    rodape: `<button class="btn" data-fechar>Fechar</button><button class="btn pri" id="btnCopiarArq">Copiar</button>`,
    aoAbrir: () => { $('#btnCopiarArq').onclick = () => navigator.clipboard.writeText(conteudo).then(() => toast('Copiado.'), () => toast('Não consegui copiar. Selecione o texto e copie.')); } });
}
// imprimir não funciona dentro do Claude: lá, o caminho é gerar em Word ou Excel
function imprimir() {
  if (typeof HOSPEDADO !== 'undefined' && HOSPEDADO) return toast('Aqui não dá para imprimir. Gere o relatório em Word ou Excel e imprima por lá.');
  setTimeout(() => window.print(), 300);
}
// a célula que começa com = + - @ vira texto: a planilha não roda fórmula vinda de um campo
const semFormula = v => { const s = String(v ?? ''); return /^[=+\-@\t\r]/.test(s) ? "'" + s : s; };
function csv(linhas) { return '﻿' + linhas.map(l => l.map(c => `"${semFormula(c).replace(/"/g, '""')}"`).join(';')).join('\n'); }
// 63: imprime só uma tabela (a mesma do Excel), sem a tela em volta
function imprimirTabela(html) {
  if (typeof HOSPEDADO !== 'undefined' && HOSPEDADO) return toast('Aqui não dá para imprimir. Gere o relatório em Word ou Excel e imprima por lá.');
  const d = document.createElement('div'); d.id = 'soImprimir'; d.innerHTML = html; document.body.append(d); document.body.classList.add('imprime-so');
  const fim = () => { d.remove(); document.body.classList.remove('imprime-so'); removeEventListener('afterprint', fim); };
  addEventListener('afterprint', fim); setTimeout(() => window.print(), 100);
}

// ---------- modal e formulários ----------
function abrirModal({ titulo, corpo, rodape, largo, aoAbrir }) {
  const bg = $('#modal');
  modalVoltaFoco = document.activeElement;
  bg.innerHTML = `<div class="modal ${largo ? 'wide' : ''}"><header><h2 id="modalTitulo">${esc(titulo)}</h2><button class="btn icone" data-fechar aria-label="Fechar" title="Fechar (Esc)">${ic('fechar', 18)}</button></header>
    <div class="body">${corpo}</div>${rodape !== undefined ? `<footer>${rodape}</footer>` : ''}</div>`;
  bg.setAttribute('aria-labelledby', 'modalTitulo');
  bg.classList.add('show');
  modalMexido = false;
  bg.oninput = e => { if (e.target.matches('textarea,input:not([type=checkbox]):not([type=radio])')) modalMexido = true; };
  bg.onclick = e => { if (e.target === bg) return fecharSeVazio(); if (e.target.closest('[data-fechar]')) fecharModal(); };
  bg.onkeydown = e => { if (e.key !== 'Tab') return; const f = $$('button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])', bg).filter(x => x.offsetParent !== null); if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); } };
  aoAbrir && aoAbrir(bg);
  // o foco vai para o primeiro campo; sem campo, para o botão principal
  setTimeout(() => { const f = $('.modal .body input:not([type=checkbox]):not([type=radio]):not([type=color]), .modal .body select, .modal .body textarea', bg) || $('.modal footer .pri, .modal footer .ok', bg); f && f.focus(); }, 30);
}
let modalVoltaFoco = null, modalMexido = false;

// ---------- e-mail pronto: abre no Gmail ou no programa de e-mail, com o texto escrito ----------
// para: [{ rotulo, de ('do jurídico'), valor, nota, guardar(lista) }]. Com mais de um destino, cada um tem a sua caixa de marcar.
// O endereço que ainda não estava guardado é guardado por guardar(), na primeira vez.
const listaDeEmails = t => String(t || '').split(/[,;\s]+/).filter(Boolean);
// aoMandar: o que fazer depois que o e-mail abriu pronto (a notificação muda de etapa, a atividade anota o envio)
function janelaEmail({ titulo, para, assunto, texto, rodapeTexto = 'O e-mail abre pronto. Falta só você tocar em enviar.', aoMandar }) {
  const varios = para.length > 1;
  const destinos = () => {
    const todos = [];
    for (const [i, d] of para.entries()) {
      if (varios && !$('#emailMarca' + i).checked) continue;
      const L = listaDeEmails($('#emailPara' + i).value);
      if (!L.length || L.some(x => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x))) { toast(L.length ? `Pode conferir o e-mail${varios ? ' ' + d.de : ''}? Parece que falta um pedaço.` : `Falta o e-mail${varios ? ` ${d.de}. Escreva ou desmarque.` : ' para mandar.'}`); $('#emailPara' + i).focus(); return ''; }
      if (!d.valor && d.guardar) { d.guardar(L.join(', ')); salvar(); }
      todos.push(...L);
    }
    if (!todos.length) { toast('Marque para quem vai.'); return ''; }
    return [...new Set(todos)].map(x => encodeURIComponent(x).replace('%40', '@')).join(',');
  };
  abrirModal({ titulo, corpo: `${para.map((d, i) => `<div class="f para-email">${varios ? `<label class="chk"><input type="checkbox" id="emailMarca${i}" ${d.marcado === false ? '' : 'checked'}> ${esc(d.rotulo)}</label>` : `<span>${esc(d.rotulo)}</span>`}
      <input type="text" inputmode="email" autocapitalize="off" id="emailPara${i}" aria-label="${esc(d.rotulo)}" value="${esc(d.valor || '')}"><small class="muted">${esc(d.nota || (d.valor ? '' : 'Ainda não tenho. Escreva uma vez e eu guardo.'))}</small></div>`).join('')}
    <div class="card mt recado"><b>${esc(assunto)}</b><p>${esc(texto)}</p></div><p class="small muted">${esc(rodapeTexto)} <button class="link" id="copiarRecado">Copiar o texto</button></p>`,
    rodape: '<button class="btn esquerda" data-fechar>Agora não</button><button class="btn" id="noGmail">Abrir no Gmail</button><button class="btn pri" id="noEmail">Abrir no e-mail</button>',
    aoAbrir: () => {
      const partes = t => encodeURIComponent(t.replace(/\n/g, '\r\n'));
      $('#copiarRecado').onclick = () => copiar(texto, 'Texto copiado. Agora é só colar.');
      $('#noGmail').onclick = () => { const to = destinos(); if (!to) return; window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${to}&su=${partes(assunto)}&body=${partes(texto)}`, '_blank', 'noopener'); fecharModal(); aoMandar && aoMandar(); };
      $('#noEmail').onclick = () => { const to = destinos(); if (!to) return; window.open(`mailto:${to}?subject=${partes(assunto)}&body=${partes(texto)}`, '_self'); fecharModal(); aoMandar && aoMandar(); };
    } });
}
// tocar fora ou apertar Esc não joga fora o que a pessoa já escreveu
// trocar de tela (menu, voltar do navegador) com uma janela em que a pessoa já escreveu: fica onde está, para não perder o texto
let telaAnterior = location.hash, voltandoTela = false;
function trocouDeTela() {
  if (voltandoTela) { voltandoTela = false; return; }
  if (location.hash.startsWith('#espaco=')) return location.reload();
  if (fechado()) return;
  if ($('#modal').classList.contains('show') && modalMexido) {
    voltandoTela = true; location.hash = telaAnterior;
    return toast('Você já começou a escrever aqui. Guarde ou feche no X antes de sair.');
  }
  telaAnterior = location.hash;
  fecharModal(); render(); $('#content').scrollTop = 0;
}
function fecharSeVazio() { if (modalMexido) return toast('Você já começou a escrever aqui. Guarde ou feche no X.'); fecharModal(); }
function fecharModal() { const bg = $('#modal'); if (!bg.classList.contains('show')) return; bg.classList.remove('show'); bg.innerHTML = ''; modalVoltaFoco && modalVoltaFoco.focus && document.contains(modalVoltaFoco) && modalVoltaFoco.focus(); }

const opcoes = o => (typeof o === 'function' ? o() : o).map(x => typeof x === 'object' ? x : { v: x, t: x });
// várias entradas do mesmo tipo (telefones, e-mails). Ficam guardadas num texto só, separadas por vírgula
const variasEntradas = (nome, tipo, valor, rotulo) => { const L = String(valor || '').split(/[,;]\s*/).filter(Boolean); return `<div class="varias">${(L.length ? L : ['']).map(v => `<input type="${tipo}" name="${nome}" value="${esc(v)}" aria-label="${esc(rotulo)}">`).join('')}<button type="button" class="link" data-act="maisUma">+ ${tipo === 'tel' ? 'Outro telefone' : 'Outro e-mail'}</button></div>`; };
const lerVarias = (nome, raiz) => $$(`[name="${nome}"]`, raiz).map(x => x.value.trim()).filter(Boolean).join(', ');
// f.desenhar e f.ler: o campo que se desenha e se lê do próprio jeito
function campo(f, valor, valores = {}) {
  if (f.desenhar) return f.desenhar(valor, valores);
  const v = valor ?? f.padrao ?? '';
  const rot = `<span>${esc(f.rotulo)}${f.obrig ? ' *' : ''}</span>`, nota = f.nota ? `<small class="muted">${esc(f.nota)}</small>` : '', lista = f.sugestoes ? 'lista-' + f.k : '';
  if (f.varios) return `<fieldset class="f opcoes"><legend>${esc(f.rotulo)}</legend>${variasEntradas(f.k, f.tipo, v, f.rotulo)}${nota}</fieldset>`;
  if (f.tipo === 'select') return `<label class="f">${rot}<select name="${f.k}">${f.semVazio ? '' : '<option value="">—</option>'}${opcoes(f.opcoes).map(o => `<option value="${esc(o.v)}" ${String(o.v) === String(v) ? 'selected' : ''}>${esc(o.t)}</option>`).join('')}</select></label>`;
  if (f.tipo === 'textarea') return `<label class="f">${rot}<textarea name="${f.k}" placeholder="${esc(f.dica || '')}">${esc(v)}</textarea></label>`;
  if (f.tipo === 'opcao' || f.tipo === 'multi') return `<fieldset class="f opcoes"><legend>${esc(f.rotulo)}${f.obrig ? ' *' : ''}</legend><div class="row">${opcoes(f.opcoes).map(o => `<label class="opc"><input type="${f.tipo === 'multi' ? 'checkbox' : 'radio'}" name="${f.k}" value="${esc(o.v)}" ${(f.tipo === 'multi' ? (v || []).includes(o.v) : o.v === v) ? 'checked' : ''}><span>${esc(o.t)}</span></label>`).join('')}</div>${nota}</fieldset>`;
  if (f.tipo === 'check') return `<label class="f chk"><input type="checkbox" name="${f.k}" ${v ? 'checked' : ''}> ${esc(f.rotulo)}</label>`;
  if (f.tipo === 'arquivo') return `<label class="f">${rot}<input type="file" name="${f.k}" accept="${f.aceita}">${nota}</label>`;
  return `<label class="f">${rot}<input type="${f.tipo || 'text'}" name="${f.k}" value="${esc(v)}" placeholder="${esc(f.dica || '')}" ${f.tipo === 'number' ? 'step="any" min="0"' : ''} ${lista ? `list="${lista}"` : ''}>${lista ? `<datalist id="${lista}">${f.sugestoes().map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}${nota}</label>`;
}
function lerCampos(campos, raiz = document) {
  const r = {};
  for (const f of campos) {
    if (f.ler) { r[f.k] = f.ler(raiz); continue; }
    if (f.varios) { r[f.k] = lerVarias(f.k, raiz); continue; }
    if (f.tipo === 'opcao') { r[f.k] = $(`[name="${f.k}"]:checked`, raiz)?.value || ''; continue; }
    if (f.tipo === 'multi') { r[f.k] = $$(`[name="${f.k}"]:checked`, raiz).map(x => x.value); continue; }
    const el = $(`[name="${f.k}"]`, raiz); if (!el) continue;
    r[f.k] = f.tipo === 'arquivo' ? el.files[0] : f.tipo === 'check' ? el.checked : f.tipo === 'number' ? Number(el.value || 0) : el.value.trim();
  }
  return r;
}
// historico: 'parte|id' mostra o caminho para o que já mudou neste registro
function formulario({ titulo, campos, valores = {}, aoSalvar, largo, textoSalvar = 'Salvar', historico, esquerda = '' }) { // esquerda: um botão a mais no rodapé, à esquerda
  abrirModal({
    titulo, largo,
    corpo: `<form class="grid ${largo ? 'g2' : ''}" onsubmit="return false">${campos.map(f => `<div class="${f.inteiro ? 'linha-inteira' : ''}">${campo(f, valores[f.k], valores)}</div>`).join('')}</form>`,
    rodape: `${historico ? `<button class="btn esquerda" data-act="historicoDe" data-arg="${historico}">Histórico</button>` : ''}${esquerda}<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnSalvar">${esc(textoSalvar)}</button>`,
    aoAbrir: bg => {
      $('form', bg).addEventListener('input', e => e.target.closest('.falta')?.classList.remove('falta'));
      $('form', bg).addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA') { e.preventDefault(); $('#btnSalvar').click(); } });
      $('#btnSalvar').onclick = () => {
        const d = lerCampos(campos, bg);
        const falta = campos.filter(f => f.obrig && !d[f.k]);
        if (falta.length) {
          const campos = falta.map(f => $(`[name="${f.k}"]`, bg)).filter(Boolean);
          campos.forEach(x => x.closest('.f')?.classList.add('falta')); campos[0]?.focus();
          return toast('Falta só: ' + falta.map(f => f.rotulo).join(', '));
        }
        if (aoSalvar(d) === false) return;
        salvar(); fecharModal(); render();
      };
    },
  });
}
function confirmar(texto, aoSim, rotuloSim = 'Confirmar') {
  abrirModal({ titulo: 'Confirmar', corpo: `<p>${esc(texto)}</p>`, rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnSim">${esc(rotuloSim)}</button>`,
    aoAbrir: () => { $('#btnSim').onclick = () => { aoSim(); salvar(); fecharModal(); render(); }; } });
}

// no celular cada linha vira um cartão: a coluna em negrito é o título e as outras levam o nome da coluna
const textoDe = html => html.replace(/<[^>]+>/g, '').trim();
const buscaTabela = {}; // o que a pessoa procurou em cada lista
function tabela(cols, linhas, { attrs, vazio = 'Nada por aqui ainda.', busca } = {}) {
  if (!linhas.length) return `<div class="tablewrap"><div class="vazio vazio-folgado"><img src="img/sindi-padrao.png" alt="">${vazio}</div></div>`;
  const nome = cols.findIndex(c => String(c.f(linhas[0])).includes('<b>'));
  const celula = (c, i, l) => { const h = String(c.f(l)); return `<td ${i === nome ? 'class="nome"' : h.includes('<select') || textoDe(h).length < 34 ? '' : 'class="longo"'} data-col="${esc(c.t)}">${h}</td>`; };
  // lista comprida ganha um campo para achar rápido
  const procurar = busca && linhas.length > 8;
  if (procurar) depois(() => filtrarTabela(busca));
  return `${procurar ? `<input type="search" class="busca-tabela mb" data-busca="${esc(busca)}" placeholder="Procurar ${esc(busca)}" aria-label="Procurar ${esc(busca)}" value="${esc(buscaTabela[busca] || '')}">` : ''}<div class="tablewrap"><table><thead><tr>${cols.map(c => `<th>${c.t}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr ${attrs ? 'class="click" tabindex="0" ' + attrs(l) : ''}>${cols.map((c, i) => celula(c, i, l)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function filtrarTabela(qual) {
  const campo = $(`[data-busca="${qual}"]`); if (!campo) return;
  const q = semAcento(buscaTabela[qual] = campo.value.trim()), T = campo.nextElementSibling; let achou = 0;
  for (const tr of $$('tbody tr', T)) { tr.hidden = !semAcento(tr.textContent).includes(q); if (!tr.hidden) achou++; }
  $('.nada', T)?.remove();
  if (!achou) T.insertAdjacentHTML('beforeend', '<p class="empty nada">Não achei nada com isso. Quer tentar outra palavra?</p>');
}
document.addEventListener('input', e => { if (e.target.dataset.busca) filtrarTabela(e.target.dataset.busca); });
function abas(lista, atual, acao) {
  return `<div class="tabs" role="tablist">${lista.map(a => { const [k, t] = Array.isArray(a) ? a : [a, a]; return `<button role="tab" aria-selected="${k === atual}" class="${k === atual ? 'on' : ''}" data-act="${acao}" data-arg="${esc(k)}">${esc(t)}</button>`; }).join('')}</div>`;
}
function barras(pares) {
  const max = Math.max(1, ...pares.map(p => p[1]));
  if (!pares.length) return '<p class="muted">Sem dados.</p>';
  return pares.map(([n, v]) => `<div class="hbar"><span>${esc(n)}</span><span class="bar"><i style="width:${(v / max) * 100}%"></i></span><b>${v}</b></div>`).join('');
}
const contar = (lista, fn) => Object.entries(lista.reduce((m, x) => { const k = fn(x) || '—'; m[k] = (m[k] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]);

// ---------- ações, rotas e render ----------
const acoes = {};
const rotas = {};
let depoisRender = [];
const depois = fn => depoisRender.push(fn);
acoes.maisUma = (_, b) => { const novo = b.previousElementSibling.cloneNode(); novo.value = ''; b.before(novo); novo.focus(); };

document.addEventListener('click', e => {
  $$('details.mais[open]').forEach(d => { if (!e.target.closest('summary') || !d.contains(e.target)) d.open = false; });
  const a = e.target.closest('[data-act]');
  if (a && acoes[a.dataset.act]) { e.preventDefault(); acoes[a.dataset.act](a.dataset.arg, a, e); return; }
  if (e.target.closest('select,input,textarea,label')) return;
  const g = e.target.closest('[data-go]');
  if (g) location.hash = g.dataset.go;
});
// 80: linha, cartão ou conversa que abre com o toque também abre com Enter ou espaço
document.addEventListener('keydown', e => {
  if ((e.key !== 'Enter' && e.key !== ' ') || !e.target.matches?.('[role="button"][tabindex]:not(button), [role="link"][tabindex]:not(a)')) return;
  e.preventDefault(); e.target.click();
});
document.addEventListener('change', e => {
  const a = e.target.closest('[data-chg]');
  if (a && acoes[a.dataset.chg]) acoes[a.dataset.chg](a.dataset.arg, a, e);
});

// [rota, ícone, nome, etiqueta da página]
// o menu pela rotina (decisão de Willian, 20/12/2026). O quarto campo é a etiqueta acima do título da tela
const MENU = [
  ['grp', 'Hoje'], ['home', 'painel', 'Painel', 'Hoje'], ['agenda', 'agenda', 'Agenda do síndico', 'Hoje'],
  ['grp', 'Prédios'], ['predios', 'predinho', 'Meus prédios', 'Prédios'], ['documentos', 'pasta', 'Documentos', 'Prédios'], ['contratos', 'chaves', 'Contratos', 'Prédios'], ['obrigacoes', 'guarda-chuva', 'Obrigações legais', 'Prédios'], ['vencimentos', 'calendario', 'Vencimentos', 'Prédios'], ['inventario', 'caixa', 'Inventário', 'Prédios'], ['resumo', 'balao', 'Resumo do mês', 'Prédios'],
  ['grp', 'Operação'], ['atividades', 'prancheta', 'Atividades', 'Operação'], ['visitas', 'visita', 'Visitas', 'Operação'], ['checklists', 'lupa', 'Checklists', 'Operação'],
  ['grp', 'Dinheiro'], ['orcamentos', 'orcamento', 'Orçamentos', 'Dinheiro'], ['pagamentos', 'carteira', 'Pagamentos', 'Dinheiro'], ['fornecedores', 'ferramentas', 'Fornecedores', 'Dinheiro'],
  ['grp', 'Moradores'], ['whatsapp', 'interfone', 'Conversas', 'Moradores'], ['notificacoes', 'correio', 'Notificações', 'Moradores'], ['conselho', 'conselho', 'Conselho', 'Moradores'], ['terceiros', 'chaves', 'Terceiros', 'Moradores'], ['ia', 'plantinha', 'O que a Sindi sabe', 'Moradores'], ['gatilhos', 'regador', 'Mensagens automáticas', 'Moradores'],
  ['grp', 'Ajustes'], ['whatsapp-config', 'ajustes', 'WhatsApp', 'Ajustes'], ['historico', 'historico', 'Histórico', 'Ajustes'], ['conta', 'nuvem', 'Minha conta', 'Ajustes'], ['ajuda', 'guarda-chuva', 'Central de Ajuda', 'Ajustes'],
];
const ROTA_MENU = { dia: 'agenda', atividade: 'atividades', nova: 'atividades', estatisticas: 'atividades', checklist: 'checklists', vistorias: 'checklists', visita: 'visitas', orcamento: 'orcamentos', notificacao: 'notificacoes', condominios: 'predios', condominio: 'predios' };

function render() {
  const partes = (location.hash || '#/home').slice(2).split('/');
  const nome = partes[0] || 'home';
  const ativo = ROTA_MENU[nome] || nome;
  $('#nav').innerHTML = MENU.map(m => m[0] === 'grp' ? `<div class="grp">${m[1]}</div>` :
    `<a href="#/${m[0]}" class="${m[0] === ativo ? 'on' : ''}" ${m[0] === ativo ? 'aria-current="page"' : ''}>${ic(m[1], 22)}<span>${m[2]}</span>${contadorMenu(m[0])}</a>`).join('');
  const opCondos = `<option value="">Todos os condomínios</option>` + db.condominios.map(c => `<option value="${c.id}" ${c.id === db.ui.condo ? 'selected' : ''}>${esc(c.nome)}</option>`).join('');
  for (const s of ['#selCondo', '#selCondoM']) $(s).innerHTML = opCondos + '<option value="+novo">+ Cadastrar condomínio</option>';
  const nu = nomeUser(db.ui.userId);
  $('#usuario').innerHTML = `<button class="avatar-btn" data-act="menuUsuario" aria-label="Menu de ${esc(nu)}"><span class="avatar">${esc(nu.split(' ').map(p => p[0]).slice(0, 2).join(''))}</span><span class="nome">${esc(nu.split(' ')[0])}</span>${ic('abaixo', 16)}</button>`;
  document.body.dataset.rota = nome;
  // no celular o condomínio escolhido fica no menu: aqui a pessoa vê que está olhando um só
  $('#soCondo').innerHTML = db.ui.condo ? `<span>Só ${esc(nomeCondo(db.ui.condo))}</span><button class="link" data-act="verTodos">Ver todos</button>` : '';
  depoisRender = [];
  const fn = rotas[nome] || rotas.home;
  const ct = $('#content');
  ct.innerHTML = fn(...partes.slice(1).map(decodeURIComponent));
  // a etiqueta pequena em caixa alta acima do título, como no brand book
  const h1 = $('h1', ct), m = MENU.find(x => x[0] === ativo), et = $('.etiqueta', ct);
  if (h1 && m && !(et && et.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING)) { // só quando a tela não traz a dela acima do título
    // título dentro de uma linha com botões ao lado: a etiqueta vai acima da linha inteira
    const alvo = h1.parentElement.classList.contains('row') && h1.parentElement.firstElementChild === h1 ? h1.parentElement : h1;
    alvo.insertAdjacentHTML('beforebegin', `<div class="etiqueta">${esc(m[3])}</div>`);
  }
  if (nome !== render._ultima) { ct.classList.remove('entra'); void ct.offsetWidth; ct.classList.add('entra'); render._ultima = nome; }
  faixaVisita(nome);
  const titulo = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : m ? m[2] : '';
  document.title = (titulo ? titulo + ' · ' : '') + 'Sindi';
  // 80: linha ou cartão que abre algo também abre pelo teclado
  $$('[data-act]:not(button):not(a):not(input):not(select):not(textarea):not(label):not([tabindex]), [data-go]:not(button):not(a):not([tabindex])', ct).forEach(el => { el.tabIndex = 0; if (!el.getAttribute('role')) el.setAttribute('role', 'button'); });
  depoisRender.forEach(f => f());
  if (ouvindo?.faixa && !ouvindo.faixa.isConnected) { const el = $('#' + ouvindo.id); if (el) { el.hidden = el.tagName !== 'TEXTAREA'; el.after(ouvindo.faixa); } else pararDitado(); }
}
acoes.verTodos = () => { db.ui.condo = ''; salvar(); render(); };
acoes.trocarCondo = (_, el) => { if (el.value === '+novo') { el.value = db.ui.condo; return acoes.novoCondo(); } db.ui.condo = el.value; salvar(); render(); };
acoes.menuUsuario = () => abrirModal({ titulo: nomeUser(db.ui.userId), corpo: `<p class="muted sem-margem-topo">${esc(db.usuarios.find(u => u.id === db.ui.userId)?.email || '')}</p>
  <div class="menu-lista"><a href="#/conta" data-fechar>${ic('chaves', 22)}<span>Minha conta</span></a><a href="#" data-act="atalhos">${ic('teclado', 20)}<span>Atalhos do teclado</span></a><a href="#" data-act="boasVindas">${ic('sol', 22)}<span>Rever as boas-vindas</span></a></div>
  ${typeof nuvem !== 'undefined' && (nuvem.tipo === 'supabase' || nuvem.eu?.usuario) ? '' : `<div class="etiqueta mt">Entrar como</div><div class="menu-lista">${db.usuarios.filter(u => u.id !== db.ui.userId && u.status === 'Ativo').map(u => `<a href="#" data-act="entrarComo" data-arg="${u.id}"><span class="avatar sm">${esc(u.nome.split(' ').map(p => p[0]).slice(0, 2).join(''))}</span><span>${esc(u.nome)} <span class="small muted">· ${esc(u.papel)}</span></span></a>`).join('')}</div>`}
  ${typeof nuvem !== 'undefined' && nuvem.tipo === 'supabase' ? `<div class="menu-lista mt"><a href="#" data-act="sair">${ic('sair', 20)}<span>Sair <span class="small muted">· ${esc(nuvem.email)}</span></span></a></div>` : typeof ESPACO !== 'undefined' && ESPACO ? `<div class="menu-lista mt"><a href="#" data-act="copiarEspaco">${ic('copiar', 20)}<span>${nuvem.eu?.usuario ? 'Copiar o meu link <span class="small muted">· só para você</span>' : 'Copiar o link para entrar aqui'}</span></a></div>` : '<p class="small muted mt">Neste protótipo não há login: trocar de usuário mostra o sistema do jeito que cada pessoa da equipe vê.</p>'}` });
// número pequeno ao lado do menu: só o que pede atenção
function contadorMenu(rota) {
  const n = rota === 'atividades' ? doCondo(db.atividades).filter(a => aberta(a) && atrasada(a)).length
    : rota === 'whatsapp' ? doCondo(db.conversas).filter(c => !c.lida && c.status !== 'Encerrada').length
    : rota === 'ia' ? db.paraRevisar.length : 0;
  return n ? `<span class="cont" aria-label="${n} pedindo atenção">${n}</span>` : '';
}

// ---------- gatilhos (mensagens automáticas) ----------
const VARIAVEIS = ['{condominio}', '{numero}', '{assunto}', '{prazo}', '{responsavel}', '{fornecedor}', '{prioridade}'];
function preencherVariaveis(msg, a, condoId) {
  const v = { condominio: nomeCondo(a?.condoId || condoId), numero: a ? '#' + a.num : '', assunto: a?.assunto || a?.titulo || '', prazo: fmt(a?.prazo), responsavel: nomeUser(a?.responsavel), fornecedor: nomeForn(a?.fornecedorId), prioridade: a?.prioridade || '' };
  return msg.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
}
function disparar(evento, { resumo, condoId, semMorador, a }) {
  db.gatilhos.filter(g => g.evento === evento && g.ativo && !(semMorador && g.para === 'Morador solicitante')
    && (!g.condoId || g.condoId === condoId) && (!g.prioridade || g.prioridade === a?.prioridade)).forEach(g => {
    db.envios.unshift({ id: uid('m'), quando: new Date().toISOString(), gatilho: g.nome, para: g.para, texto: g.mensagem ? preencherVariaveis(g.mensagem, a, condoId) : resumo, condoId });
    toast('WhatsApp automático: ' + g.nome);
  });
}

// ---------- regras da Sindi (valem sem a IA, e quando ela falha; a IA está em ia.js) ----------
const semAcento = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const REGRAS_IA = [
  { re: /vazam|vazando|infiltra|\bcanos?\b|encanamento|alaga|torneira|esgoto/, tipo: 'Manutenção corretiva', categoria: 'Hidráulica', servico: 'Hidráulica' },
  { re: /elevador/, tipo: 'Manutenção corretiva', categoria: 'Elevadores', servico: 'Elevadores' },
  { re: /extintor|incendio|avcb|hidrante|sprinkler/, tipo: 'Manutenção obrigatória', categoria: 'Incêndio', servico: 'Incêndio' },
  { re: /pintura|pintar|fachada|reforma|\bobras?\b/, tipo: 'Obra', categoria: 'Pintura', servico: 'Pintura' },
  { re: /barulho|som alto|festa|briga|vizinho/, tipo: 'Chamado', categoria: 'Convivência' },
  { re: /vistoria|verificar|inspecionar|conferir/, tipo: 'Vistoria', categoria: 'Áreas comuns' },
  { re: /limpeza|sujo|sujeira|lixo|caixa d.?agua/, tipo: 'Manutenção de conservação', categoria: 'Limpeza', servico: 'Limpeza' },
  { re: /lampada|luz|eletric|energia|curto|tomada|disjuntor/, tipo: 'Manutenção corretiva', categoria: 'Elétrica', servico: 'Elétrica' },
  { re: /portao|interfone|camera|seguranca|cerca/, tipo: 'Chamado', categoria: 'Segurança' },
  { re: /piscina|playground|brinquedo|academia|salao/, tipo: 'Chamado', categoria: 'Áreas comuns' },
];
function classificar(texto, condoId) {
  const t = semAcento(texto);
  const regra = REGRAS_IA.find(r => r.re.test(t)) || { tipo: 'Chamado', categoria: 'Geral' };
  let prioridade = 'Normal';
  // palavras inteiras: "empresa" não é "presa", "gasto" não é "gás"
  if (/\b(urgente|urgencia|presos?|presas?|fogo|fumaca|gas|vazando gas|curto.?circuito|alag\w*|emergencia|cheiro forte|incendio)\b/.test(t)) prioridade = 'Urgente';
  else if (/parad|nao funciona|quebr|vazam|travand|estrag/.test(t)) prioridade = 'Alta';
  else if (/quando puder|sem pressa|melhoria/.test(t)) prioridade = 'Baixa';
  let dias = { Urgente: 1, Alta: 3, Normal: 7, Baixa: 15 }[prioridade];
  const m = t.match(/em (\d+) dias?/); if (m) dias = Number(m[1]);
  if (!condoId) condoId = db.condominios.find(c => semAcento(c.nome).split(' ').filter(w => w.length > 4 && !['condominio', 'residencial', 'edificio'].includes(w)).some(w => t.includes(w)))?.id || db.ui.condo || '';
  const fornecedor = regra.servico ? db.fornecedores.find(f => f.servicos === regra.servico) : null;
  let tipo = regra.tipo;
  if (regra.categoria === 'Elevadores' && !/parad|preso|presa|quebr|barulho/.test(t)) tipo = 'Chamado';
  const frase = texto.trim().split(/[.!?\n]/)[0].trim();
  const assunto = (frase.length > 70 ? frase.slice(0, 67) + '…' : frase).replace(/^./, c => c.toUpperCase());
  const faltando = [];
  if (!condoId) faltando.push('Em qual condomínio?');
  if (texto.trim().split(/\s+/).length < 4) faltando.push('Pode dar mais detalhes do problema?');
  return { condoId, tipo, categoria: regra.categoria, assunto, prioridade, prazo: ajusteFimDeSemana(somaDias(hojeIso(), dias)),
    fornecedorId: fornecedor?.id || '', descricao: texto.trim(), faltando };
}
function triar(texto) {
  const t = semAcento(texto);
  for (const nivel of ['Emergência', 'Demanda']) {
    const a = db.triagem.find(x => x.nivel === nivel && semAcento(x.palavras).split(/\s+/).some(p => p && t.includes(p)));
    if (a) return { nivel, assunto: a.assunto };
  }
  return { nivel: /\?/.test(texto) ? 'Dúvida' : 'Demanda', assunto: '' };
}
// procura no que a Sindi sabe. Com o prédio, só o que vale para ele; para o morador, só documento liberado aos moradores
function buscarBase(texto, condoId = '', paraMorador = false) {
  const t = semAcento(texto);
  let melhor = null, nota = 0;
  for (const k of db.baseIA.filter(k => !condoId || !k.condoId || k.condoId === condoId)) {
    const n = semAcento(k.palavras + ' ' + k.pergunta).split(/\s+/).filter(p => p.length > 3 && t.includes(p)).length;
    if (n > nota) { nota = n; melhor = k; }
  }
  if (melhor) return { resposta: melhor.resposta, fonte: 'Base: ' + melhor.pergunta };
  for (const d of db.documentos.filter(d => d.assistente && d.texto && (!condoId || d.condoId === condoId) && (!paraMorador || d.moradores))) {
    const frase = d.texto.split('.').find(f => semAcento(f).split(/\s+/).some(p => p.length > 4 && t.includes(p)));
    if (frase) return { resposta: frase.trim() + '.', fonte: 'Documento: ' + d.titulo };
  }
  return null;
}
function palavrasChave(texto) {
  const pare = new Set(['para', 'como', 'quando', 'onde', 'qual', 'quais', 'sobre', 'pelo', 'pela', 'com', 'sem', 'mais', 'muito', 'esse', 'essa', 'isso', 'este', 'esta', 'pode', 'deve', 'são', 'está', 'morador', 'moradores']);
  return [...new Set(semAcento(texto).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !pare.has(w)))].slice(0, 8).join(' ');
}
// Ditado por voz (quando o navegador permite). Num texto longo ela continua ouvindo até a pessoa tocar em Parar;
// numa linha só, para sozinha no fim da frase.
let ouvindo = null;
const botaoDitar = id => $(`[data-act="ditar"][data-arg="${id}"]`);
function marcarDitado(id, sim) {
  const b = botaoDitar(id); if (!b) return;
  b.classList.toggle('ouvindo', sim); b.setAttribute('aria-pressed', sim);
  const t = [...b.childNodes].find(n => n.nodeType === 3 && n.data.trim()); if (t) t.data = sim ? ' Parar' : ' Falar';
}
function pararDitado(cancelar) {
  const o = ouvindo; if (!o) return; ouvindo = null; marcarDitado(o.id, false); fecharGravando(o);
  if (cancelar) { o.cancelado = true; const el = $('#' + o.id); if (el) { el.value = o.antes; el.dispatchEvent(new Event('input', { bubbles: true })); } }
  else if (o.base != null) { const el = $('#' + o.id); if (el) ['input', 'change'].forEach(t => el.dispatchEvent(new Event(t, { bubbles: true }))); } // o rascunho que estava na tela fica guardado
  try { cancelar ? o.r.abort() : o.r.stop(); } catch (e) { /* já tinha parado */ }
}
// enquanto ouve, o campo dá lugar a uma faixa de gravação, como no Claude: as ondas da voz, o tempo, cancelar e pronto.
// As ondas seguem o que o reconhecimento de voz está ouvindo: sobem enquanto a pessoa fala e respiram no silêncio.
// (Não abro o microfone uma segunda vez para medir a voz: em alguns navegadores isso fazia o ditado parar de escrever.)
function abrirGravando(o) {
  const el = $('#' + o.id); if (!el) return;
  const f = document.createElement('div'), N = 44;
  f.className = `gravando ${el.tagName === 'TEXTAREA' ? 'longo' : ''}`; f.setAttribute('role', 'status'); f.setAttribute('aria-label', 'Gravando');
  f.innerHTML = `<span class="grav-texto" aria-live="polite"></span><span class="grav-ondas" aria-hidden="true">${'<i></i>'.repeat(N)}</span><span class="grav-tempo">0:00</span><button type="button" class="btn icone" data-act="ditadoCancelar" aria-label="Cancelar" title="Cancelar">${ic('fechar', 17)}</button><button type="button" class="btn icone pri" data-act="ditadoPronto" aria-label="Pronto" title="Pronto">${ic('check', 17)}</button>`;
  o.antes = el.value; o.inicio = Date.now(); o.faixa = f; el.hidden = el.tagName !== 'TEXTAREA'; el.after(f); // no texto longo, o que já foi escrito continua à vista
  const barras = [...f.querySelectorAll('.grav-ondas i')], niveis = Array(N).fill(0.08), tempo = f.querySelector('.grav-tempo');
  o.energia = 0;
  let ultimo = 0;
  const passo = agora => {
    if (ouvindo !== o) return;
    o.quadro = requestAnimationFrame(passo);
    if (agora - ultimo < 70) return; ultimo = agora;
    o.energia = Math.max(o.falando ? 0.45 : 0, o.energia * 0.86);
    const n = 0.12 + 0.06 * Math.sin(agora / 260) + o.energia * (0.35 + 0.65 * Math.random());
    niveis.shift(); niveis.push(Math.max(0.08, n));
    barras.forEach((b, i) => { b.style.transform = `scaleY(${niveis[i]})`; });
    const s = Math.floor((Date.now() - o.inicio) / 1000); tempo.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  o.quadro = requestAnimationFrame(passo);
}
function fecharGravando(o) {
  cancelAnimationFrame(o.quadro);
  o.faixa?.remove(); const el = $('#' + o.id); if (el && o.faixa) { el.hidden = false; el.focus(); }
}
acoes.ditadoPronto = () => pararDitado();
acoes.ditadoCancelar = () => pararDitado(true);
acoes.ditar = id => {
  if (ouvindo) { const este = ouvindo.id === id; pararDitado(); if (este) return; }
  const campo = () => $('#' + id);
  let atual = null; // o ditado desta vez: se a pessoa cancelar, o que chegar depois não entra
  const juntar = (a, b) => (a.trim() && b.trim() ? a.trimEnd() + ' ' : a) + b.trim();
  // o texto aparece enquanto a pessoa fala (como no Claude); a frase pronta substitui o rascunho e fica guardada
  const parcial = t => { const el = campo(); if (!el || atual?.cancelado) return; if (atual.base == null) atual.base = el.value; el.value = juntar(atual.base, t); mostrarNaFaixa(el); };
  const mostrarNaFaixa = el => { const s = atual?.faixa?.querySelector('.grav-texto'); if (s) { s.textContent = el.value.slice(-140); atual.faixa.classList.toggle('com-texto', !!el.value.trim()); } };
  const escrever = t => { if (atual?.cancelado) return; const el = campo(); if (!el) return pararDitado(); if (atual && atual.base != null) { el.value = atual.base; atual.base = null; } el.value = juntar(el.value, t); ['input', 'change'].forEach(t => el.dispatchEvent(new Event(t, { bubbles: true }))); mostrarNaFaixa(el); };
  if (typeof capDitado !== 'undefined' && capDitado) { // hospedada no Claude: o ditado vem do próprio Claude
    if (!capDitado.ligado) { capDitado.ligado = true; capDitado.onFinal(({ text }) => capDitado.escrever(text)); }
    capDitado.escrever = escrever;
    capDitado.start().then(() => toast('Pode falar, estou ouvindo.'), () => toast('Não consegui ouvir. Pode escrever aqui mesmo?'));
    return;
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Este navegador não deixa ditar. No Chrome funciona, ou escreve aqui mesmo.');
  const r = new SR(), longo = campo().tagName === 'TEXTAREA', o = atual = ouvindo = { id, r }; let silencio = 0;
  r.lang = 'pt-BR'; r.interimResults = true;
  r.onresult = e => { silencio = 0; o.energia = 1; let rascunho = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) escrever(e.results[i][0].transcript); else rascunho += e.results[i][0].transcript; }
    if (rascunho.trim()) parcial(rascunho); };
  r.onspeechstart = () => { o.falando = true; }; r.onspeechend = () => { o.falando = false; };
  r.onerror = e => {
    if (ouvindo !== o) return;
    if (longo && e.error === 'no-speech' && ++silencio < 3) return; // uma pausa para pensar não encerra
    pararDitado(); toast(e.error === 'not-allowed' ? 'O navegador não me deixou usar o microfone. Libera nas permissões do site?' : silencio ? 'Parei de ouvir.' : 'Não consegui ouvir. Quer tentar de novo ou escrever?');
  };
  r.onend = () => { if (ouvindo !== o) return; if (!longo || !campo()) return pararDitado(); try { r.start(); } catch (e) { pararDitado(); } };
  r.start(); marcarDitado(id, true); abrirGravando(o);
};
