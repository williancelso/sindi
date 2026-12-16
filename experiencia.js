// Experiência: busca rápida, atalhos, boas-vindas, menu no celular e o jeito da Sindi responder.

// ---------- ícones dos botões fixos da página ----------
function iconesFixos() {
  const por = (sel, nome, tam = 18) => { const b = $(sel); if (b && !b.querySelector('svg')) b.insertAdjacentHTML('afterbegin', ic(nome, tam)); };
  por('[data-act="abrirMenu"]', 'menu', 20);
  por('.busca-gatilho .ic-busca', 'busca', 18);
  por('#sindiPainel [data-act="sindiHist"]', 'relogio');
  por('#sindiPainel [data-act="sindiLimpar"]', 'mais');
  por('#sindiPainel [data-act="sindiFechar"]', 'fechar');
  por('#sindiPainel [data-act="ditar"]', 'microfone');
  por('#sindiPainel [data-act="sindiEnviar"]', 'enviar');
  const k = $('.busca-gatilho kbd'); if (k && !/Mac|iPhone|iPad/.test(navigator.platform)) k.textContent = 'Ctrl K';
}

// ---------- menu no celular ----------
acoes.abrirMenu = () => document.body.classList.add('menu-aberto');
acoes.fecharMenu = () => document.body.classList.remove('menu-aberto');
window.addEventListener('hashchange', acoes.fecharMenu);
// no celular, o botão da Sindi sai da frente enquanto a pessoa desce a tela e volta quando ela sobe
let alturaAntes = 0;
$('#content').addEventListener('scroll', e => {
  const y = e.target.scrollTop; if (Math.abs(y - alturaAntes) < 12) return;
  document.body.classList.toggle('descendo', y > alturaAntes && y > 60); alturaAntes = y;
}, { passive: true });

// ---------- busca rápida (⌘K ou /) ----------
const busca = { q: '', i: 0, itens: [] };
function itensBusca(q) {
  const t = semAcento(q.trim());
  const tem = (...xs) => !t || xs.some(x => semAcento(String(x ?? '')).includes(t));
  const L = [];
  const add = (grupo, icone, titulo, detalhe, fazer) => L.push({ grupo, icone, titulo, detalhe, fazer });
  [['Cadastrar atividade', 'prancheta', () => location.hash = '#/nova'], ['Cheguei no prédio', 'visita', () => acoes.chegar()], ['Cadastrar condomínio', 'predinho', () => acoes.novoCondo()], ['Simular mensagem de morador', 'interfone', () => { location.hash = '#/whatsapp'; setTimeout(() => acoes.simular(), 60); }],
    ['Ensinar a Sindi', 'plantinha', () => { abaIA = 'ensinar'; location.hash = '#/ia'; render(); }], ['Novo orçamento', 'orcamento', () => { location.hash = '#/orcamentos'; setTimeout(() => acoes.novoOrc(), 60); }],
    ['Novo fornecedor', 'ferramentas', () => { location.hash = '#/fornecedores'; setTimeout(() => acoes.novoForn(), 60); }], ['Nova notificação', 'correio', () => { location.hash = '#/notificacoes'; setTimeout(() => acoes.novaNotif(), 60); }]]
    .filter(([n]) => tem(n)).forEach(([n, i, f]) => add('Fazer agora', i, n, '', f));
  MENU.filter(m => m[0] !== 'grp' && tem(m[2], m[3])).forEach(m => add('Ir para', m[1], m[2], m[3], () => location.hash = '#/' + m[0]));
  if (t) {
    doCondo(db.atividades).filter(a => tem('#' + a.num, a.assunto, a.descricao, a.categoria)).slice(0, 6).forEach(a => add('Atividades', 'prancheta', `#${a.num} ${a.assunto}`, `${nomeCondo(a.condoId)} · ${a.status}`, () => location.hash = '#/atividade/' + a.id));
    doCondo(db.checklists).filter(c => tem(c.nome, c.local)).slice(0, 4).forEach(c => add('Checklists', 'lupa', c.nome, quandoRepete(c), () => location.hash = '#/checklist/' + c.id));
    doCondo(db.conversas).filter(c => tem(c.contato, c.unidade, c.msgs.at(-1)?.texto)).slice(0, 4).forEach(c => add('Conversas', 'interfone', c.contato, c.msgs.at(-1)?.texto || '', () => { wa.conv = c.id; wa.fila = 'Todas'; wa.aba = 'Todas'; location.hash = '#/whatsapp'; render(); }));
    db.fornecedores.filter(f => tem(f.nome, f.servicos, f.contato)).slice(0, 4).forEach(f => add('Fornecedores', 'ferramentas', f.nome, `${f.servicos} · ${f.celular || ''}`, () => { location.hash = '#/fornecedores'; setTimeout(() => acoes.editForn(f.id), 60); }));
    doCondo(db.documentos).filter(d => tem(d.titulo, d.tipo)).slice(0, 4).forEach(d => add('Documentos', 'pasta', d.titulo, nomeCondo(d.condoId), () => { location.hash = '#/documentos'; setTimeout(() => acoes.editDoc(d.id), 60); }));
    doCondo(db.orcamentos).filter(o => tem('#' + o.num, o.titulo)).slice(0, 4).forEach(o => add('Orçamentos', 'orcamento', `#${o.num} ${o.titulo}`, nomeCondo(o.condoId), () => location.hash = '#/orcamento/' + o.id));
    doCondo(db.notificacoes).filter(n => tem(n.infracao, n.unidade)).slice(0, 4).forEach(n => add('Notificações', 'correio', n.infracao, `${nomeCondo(n.condoId)} · unidade ${n.unidade}`, () => location.hash = '#/notificacao/' + n.id));
    db.condominios.filter(c => tem(c.nome)).forEach(c => add('Condomínios', 'predinho', c.nome, 'Ver só este condomínio', () => { db.ui.condo = c.id; salvar(); render(); toast('Mostrando só o ' + c.nome + '.'); }));
    db.condominios.filter(c => tem(c.nome, 'ficha ' + c.nome)).forEach(c => add('Condomínios', 'predinho', 'Ficha do ' + c.nome, 'Estrutura, contatos, garagem, conta', () => location.hash = '#/condominio/' + c.id));
    add('Perguntar à Sindi', 'balao', `“${q.trim()}”`, 'Ela procura nas atividades, documentos e no que sabe', () => { abrirSindi(); $('#sindiTexto').value = q.trim(); acoes.sindiEnviar(); });
  }
  return L;
}
function desenharBusca() {
  const p = $('#paleta'); busca.itens = itensBusca(busca.q); busca.i = Math.min(busca.i, Math.max(0, busca.itens.length - 1));
  let grupo = '';
  $('.paleta .res', p).innerHTML = busca.itens.length ? busca.itens.map((x, i) => {
    const cab = x.grupo !== grupo ? `<div class="etiqueta">${esc(grupo = x.grupo)}</div>` : '';
    return `${cab}<button class="item ${i === busca.i ? 'on' : ''}" data-i="${i}" role="option" aria-selected="${i === busca.i}">${ic(x.icone, 22)}<span class="t">${esc(x.titulo)}${x.detalhe ? `<span class="small muted">${esc(x.detalhe)}</span>` : ''}</span>${i === busca.i ? '<kbd>Enter</kbd>' : ''}</button>`;
  }).join('') : `<div class="vazio"><img src="img/sindi-pensando.png" alt=""><span>Não achei nada com isso. Tenta outra palavra?</span></div>`;
  const on = $('.paleta .item.on', p); on && on.scrollIntoView({ block: 'nearest' });
}
acoes.busca = () => {
  const p = $('#paleta');
  p.innerHTML = `<div class="paleta"><div class="campo-busca">${ic('busca', 20)}<input id="buscaTexto" placeholder="Buscar atividade, conversa, fornecedor… ou perguntar à Sindi" autocomplete="off" aria-label="Buscar"><kbd>Esc</kbd></div><div class="res" role="listbox"></div>
    <div class="rodape small muted"><span><kbd>↑</kbd><kbd>↓</kbd> escolher</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Esc</kbd> fechar</span></div></div>`;
  p.classList.add('show'); busca.q = ''; busca.i = 0; desenharBusca();
  const inp = $('#buscaTexto'); inp.focus();
  inp.oninput = () => { busca.q = inp.value; busca.i = 0; desenharBusca(); };
  inp.onkeydown = e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); busca.i = Math.min(busca.i + 1, busca.itens.length - 1); desenharBusca(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); busca.i = Math.max(busca.i - 1, 0); desenharBusca(); }
    if (e.key === 'Enter') { e.preventDefault(); escolherBusca(busca.i); }
  };
  p.onclick = e => { const b = e.target.closest('.item'); if (b) return escolherBusca(Number(b.dataset.i)); if (e.target === p) fecharBusca(); };
};
function escolherBusca(i) { const x = busca.itens[i]; if (!x) return; fecharBusca(); x.fazer(); }
function fecharBusca() { const p = $('#paleta'); p.classList.remove('show'); p.innerHTML = ''; }

// ---------- atalhos do teclado ----------
const ATALHOS = [['⌘K ou /', 'Buscar ou perguntar à Sindi'], ['N', 'Cadastrar atividade'], ['S', 'Abrir a conversa com a Sindi'], ['G e depois I', 'Ir para o Início'], ['G e depois A', 'Ir para Atividades'], ['G e depois C', 'Ir para Conversas'], ['?', 'Ver os atalhos'], ['Esc', 'Fechar janela, busca ou conversa']];
acoes.atalhos = () => abrirModal({ titulo: 'Atalhos do teclado', corpo: `<div class="atalhos">${ATALHOS.map(([k, t]) => `<div class="row"><span style="flex:1">${t}</span>${k.split(' ').map(p => ['e', 'ou', 'depois'].includes(p) ? `<span class="small muted">${p}</span>` : `<kbd>${p}</kbd>`).join(' ')}</div>`).join('')}</div>` });
let gEspera = 0;
document.addEventListener('keydown', e => {
  if (fechado()) return; // antes de entrar, os atalhos não abrem nada
  const digitando = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#paleta').classList.contains('show') ? fecharBusca() : acoes.busca(); return; }
  if (e.key === 'Escape') {
    if ($('#paleta').classList.contains('show')) return fecharBusca();
    if ($('#modal').classList.contains('show')) return fecharSeVazio();
    const aberto = $('details.mais[open]'); if (aberto) { aberto.open = false; return $('summary', aberto).focus(); }
    if (document.body.classList.contains('menu-aberto')) return acoes.fecharMenu();
    if ($('#sindiPainel').classList.contains('show')) return acoes.sindiFechar();
    return;
  }
  if (digitando || e.metaKey || e.ctrlKey || e.altKey || $('#modal').classList.contains('show') || $('#paleta').classList.contains('show')) return;
  const k = e.key.toLowerCase();
  if (gEspera && Date.now() - gEspera < 1200) { gEspera = 0; const r = { i: 'home', a: 'atividades', c: 'whatsapp', p: 'dashboard', o: 'orcamentos', d: 'documentos' }[k]; if (r) { location.hash = '#/' + r; e.preventDefault(); } return; }
  if (k === 'g') { gEspera = Date.now(); return; }
  if (k === '/') { e.preventDefault(); acoes.busca(); }
  if (k === 'n') { e.preventDefault(); location.hash = '#/nova'; }
  if (k === 's') { e.preventDefault(); abrirSindi(); setTimeout(() => $('#sindiTexto').focus(), 50); }
  if (e.key === '?') { e.preventDefault(); acoes.atalhos(); }
});

// ---------- boas-vindas (na primeira vez, e quando pedir de novo) ----------
const PASSOS_BV = [
  { img: 'img/cena-jardim.png', cena: true, etiqueta: 'Boas-vindas', titulo: 'Oi! Eu sou a Sindi.', texto: 'Eu cuido do condomínio com você: atividades, conversas com os moradores, orçamentos, documentos e o que vence. Você respira, eu resolvo.' },
  { img: 'img/sindi-padrao.png', etiqueta: '01 · Início', titulo: 'Todo dia, o que importa primeiro', texto: 'No Início eu separo o que está atrasado, o que vence hoje e o que os moradores pediram. É por onde começar a manhã.' },
  { img: 'img/sindi-pensando.png', etiqueta: '02 · Busca', titulo: 'Achou, resolveu', texto: 'Aperte ⌘K (ou /) em qualquer tela para achar uma atividade, um fornecedor ou um documento. Se não achar, eu respondo.' },
  { img: 'img/sindi-plantao.png', etiqueta: '03 · WhatsApp', titulo: 'Eu atendo os moradores', texto: 'Respondo as dúvidas pelo que você me ensinou e passo para a equipe o que precisa de gente. Emergência eu aviso na hora, até de noite.' },
  { img: 'img/sindi-resolvido.png', etiqueta: '04 · Comigo', titulo: 'Pode deixar comigo', texto: 'Estou sempre no cantinho da tela. Me chama para perguntar o que vence na semana ou o telefone do encanador.' },
];
acoes.boasVindas = () => {
  let i = 0;
  const mostrar = () => {
    const p = PASSOS_BV[i];
    abrirModal({ titulo: 'Boas-vindas à Sindi', largo: true,
      corpo: `<div class="bv ${p.cena ? 'cena' : ''}">${p.cena ? `<img class="bv-cena" src="${p.img}" alt="A Sindi acenando no jardim do prédio">` : `<img class="bv-sindi" src="${p.img}" alt="">`}
        <div class="bv-txt"><div class="etiqueta">${p.etiqueta}</div><h2 class="titulo-calmo">${p.titulo}</h2><p>${p.texto}</p></div></div>
        <div class="bv-pontos">${PASSOS_BV.map((_, j) => `<span class="${j === i ? 'on' : ''}"></span>`).join('')}</div>`,
      rodape: `<button class="link" data-fechar>Pular</button><span class="spacer"></span>${i ? '<button class="btn" id="bvVolta">Voltar</button>' : ''}<button class="btn pri" id="bvVai">${i < PASSOS_BV.length - 1 ? 'Continuar' : 'Começar'}</button>`,
      aoAbrir: () => {
        $('#bvVai').onclick = () => { if (++i < PASSOS_BV.length) mostrar(); else { fecharModal(); toast('Pronto. Conte comigo.'); } };
        const v = $('#bvVolta'); if (v) v.onclick = () => { i--; mostrar(); };
      } });
    $('#modal .modal').classList.add('modal-bv');
  };
  db.ui.boasVindasVisto = true; salvar(); mostrar();
};

// ---------- a Sindi pensa um instante antes de responder ----------
acoes.sindiEnviar = () => {
  const q = $('#sindiTexto').value.trim(); if (!q) return;
  db.conversaSindi.push({ de: 'eu', texto: q }); salvar(); $('#sindiTexto').value = ''; desenharSindi();
  $('#sindiMsgs').insertAdjacentHTML('beforeend', `<div class="fala" id="sindiPensa"><img class="av" src="img/sindi-icone.png" alt=""><div class="msg ia pensando" aria-label="A Sindi está procurando"><span></span><span></span><span></span></div></div>`);
  $('#sindiMsgs').scrollTop = 1e6;
  setTimeout(() => { db.conversaSindi.push({ de: 'ia', ...responderSindi(q) }); salvar(); desenharSindi(); }, 650);
};

// ---------- começo (chamado depois de carregar os dados) ----------
function comecarExperiencia() {
  iconesFixos();
  if (!db.ui.boasVindasVisto && !location.hash.startsWith('#/cadastro')) setTimeout(acoes.boasVindas, 400);
}

// cartões e linhas clicáveis também abrem com Enter (para quem navega pelo teclado)
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || /INPUT|TEXTAREA|SELECT|BUTTON|A/.test(e.target.tagName)) return;
  const g = e.target.closest('[data-go],[data-act]'); if (g && g === e.target) { e.preventDefault(); g.click(); }
});
