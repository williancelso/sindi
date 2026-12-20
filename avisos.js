// Avisos da equipe, no acompanhamento da atividade (no lugar dos antigos "Seguidores", que não avisavam ninguém).
// Quem escreve o acompanhamento escolhe quem avisar, por onde (e-mail, WhatsApp) e quando (agora ou num dia).
// O aviso fica no próprio acompanhamento: c.aviso = { para: [ids da equipe], canais: ['email', 'whatsapp'], quando: 'aaaa-mm-dd', mandadoEm, como }.
// Hoje a Sindi abre o e-mail ou o WhatsApp pronto e anota que mandou. Quando houver envio automático pelo servidor,
// ele lê os mesmos avisos (avisosParaMandar) e manda sozinho, sem mudar a tela.
const CANAIS_AVISO = [['email', 'E-mail'], ['whatsapp', 'WhatsApp']];
const equipeAtiva = () => db.usuarios.filter(u => u.status !== 'Inativo');
// os avisos que já podem sair e ainda não saíram; com quem, só os que essa pessoa escreveu
const avisosParaMandar = (ate = hojeIso(), quem) => db.atividades.flatMap(a => (a.acompanhamentos || []).map((c, i) => ({ a, c, i })))
  .filter(({ c }) => c.aviso && !c.aviso.mandadoEm && c.aviso.quando <= ate && (!quem || c.autor === quem));
const assuntoDoAviso = a => `${nomeCondo(a.condoId)} · #${a.num} ${a.assunto}`;
// o link leva à atividade, sem nada do que vem depois do # (onde fica a chave do espaço)
const textoDoAviso = (a, c) => [assuntoDoAviso(a), c.texto, `Ver a atividade: ${location.href.split('#')[0]}#/atividade/${a.id}`, nomeUser(c.autor)].join('\n\n');
const nomesJuntos = ids => juntar(ids.map(id => (nomeUser(id) || '').split(' ')[0]).filter(Boolean));

// a linha do aviso dentro do acompanhamento
function linhaDoAviso(a, c, i) {
  const av = c.aviso; if (!av) return '';
  if (av.mandadoEm) return `<div class="aviso-linha">${ic('check', 14)} Avisei ${esc(nomesJuntos(av.para))}${av.como ? ` por ${av.como === 'email' ? 'e-mail' : 'WhatsApp'}` : ''}.</div>`;
  const ja = av.quando <= hojeIso(), feitos = av.mandadoPara || [], faltam = av.para.filter(id => !feitos.includes(id));
  if (feitos.length) return `<div class="aviso-linha">${ic('check', 14)} Avisei ${esc(nomesJuntos(feitos))}. Falta ${esc(nomesJuntos(faltam))}. <button class="link" data-act="mandarAviso" data-arg="${a.id}|${i}">Avisar agora</button></div>`;
  return `<div class="aviso-linha">${ic('relogio', 14)} Aviso para ${esc(nomesJuntos(av.para))}${ja ? '' : ` em ${fmt(av.quando)}`}.${ja ? ` <button class="link" data-act="mandarAviso" data-arg="${a.id}|${i}">Avisar agora</button>` : ''}</div>`;
}

// os campos de aviso embaixo do acompanhamento novo: quem, quando e por onde
function camposDoAviso() {
  const L = equipeAtiva().filter(u => u.id !== db.ui.userId); if (!L.length) return '';
  return `<div class="avisar mt"><div class="row"><span class="small muted">Avisar</span>${L.map(u => `<label class="opc"><input type="checkbox" class="acompAvisar" value="${esc(u.id)}" data-chg="acompAvisar"><span>${esc(u.nome)}</span></label>`).join('')}</div>
    <div class="row mt" id="acompMais" hidden><label class="small muted aviso-quando">Quando <select id="acompQuando" data-chg="acompQuando"><option value="">Agora</option><option value="dia">Num dia</option></select></label>
      <input type="date" id="acompDia" min="${somaDias(hojeIso(), 1)}" hidden aria-label="Dia do aviso">
      <span class="small muted">Por</span>${CANAIS_AVISO.map(([k, t]) => `<label class="opc"><input type="checkbox" class="acompCanal" value="${k}" checked><span>${t}</span></label>`).join('')}</div></div>`;
}
acoes.acompAvisar = () => { $('#acompMais').hidden = !$$('.acompAvisar').some(x => x.checked); };
acoes.acompQuando = (_, el) => { $('#acompDia').hidden = el.value !== 'dia'; if (el.value === 'dia') $('#acompDia').focus(); };
// lê o que foi marcado; devolve nulo quando ninguém foi escolhido e falso quando falta algo
function avisoMarcado() {
  const para = $$('.acompAvisar').filter(x => x.checked).map(x => x.value); if (!para.length) return null;
  const canais = $$('.acompCanal').filter(x => x.checked).map(x => x.value), noDia = $('#acompQuando').value === 'dia', dia = $('#acompDia').value;
  if (!canais.length) { toast('Escolha por onde avisar: e-mail ou WhatsApp.'); return false; }
  if (noDia && !(dia > hojeIso())) { toast('Escolha o dia do aviso.'); $('#acompDia').focus(); return false; }
  return { para, canais, quando: noDia ? dia : hojeIso() };
}

// manda o aviso: o e-mail sai para todos de uma vez; o WhatsApp, uma pessoa por vez.
// Cada pessoa avisada fica anotada (mandadoPara); o aviso só conta como mandado quando todos foram avisados
acoes.mandarAviso = arg => {
  const [aid, i] = arg.split('|'), a = ativ(aid), c = a?.acompanhamentos[Number(i)], av = c?.aviso; if (!av) return;
  const P = av.para.map(id => db.usuarios.find(u => u.id === id)).filter(Boolean), texto = textoDoAviso(a, c);
  const emails = av.canais.includes('email') ? P.map(u => u.email).filter(Boolean) : [], zap = u => av.canais.includes('whatsapp') && linkZap(u.celular || '');
  const podeAvisar = u => (emails.length && u.email) || zap(u);
  const marcar = (ids, como) => {
    av.mandadoPara = [...new Set([...(av.mandadoPara || []), ...ids])];
    av.como = !av.como || av.como === como ? como : ''; // e-mail para uns e WhatsApp para outros: não diz por onde
    if (P.filter(podeAvisar).every(u => av.mandadoPara.includes(u.id))) av.mandadoEm = new Date().toISOString();
    salvar();
  };
  const ja = u => (av.mandadoPara || []).includes(u.id);
  const partes = t => encodeURIComponent(t.replace(/\n/g, '\r\n'));
  abrirModal({ titulo: `Avisar sobre #${a.num}`, corpo: `${P.map(u => `<div class="fileira row"><div class="cresce"><b>${esc(u.nome)}</b><div class="small muted">${[u.email, u.celular].filter(Boolean).map(esc).join(' · ') || 'Sem e-mail nem WhatsApp no cadastro da equipe'}</div></div>
      ${zap(u) ? `<a class="btn sm" target="_blank" rel="noopener" data-zap="${esc(u.id)}" href="${zap(u)}?text=${encodeURIComponent(texto)}">${ja(u) ? `${ic('check', 14)} Avisado` : 'WhatsApp'}</a>` : ''}</div>`).join('')}
    ${av.canais.includes('whatsapp') && P.some(u => !zap(u)) ? '<p class="small muted">Para avisar pelo WhatsApp, ponha o número da pessoa em Conta, na equipe.</p>' : ''}
    <div class="card mt recado"><p>${esc(texto)}</p></div>`,
    rodape: `<button class="btn esquerda" data-fechar>Agora não</button>${emails.length ? `<button class="btn pri" id="avEmail">${emails.length > 1 ? 'Abrir o e-mail para todos' : 'Abrir o e-mail'}</button>` : ''}`,
    aoAbrir: bg => {
      $$('[data-zap]', bg).forEach(x => x.addEventListener('click', () => { marcar([x.dataset.zap], 'whatsapp'); x.innerHTML = `${ic('check', 14)} Avisado`; setTimeout(render); }));
      if ($('#avEmail')) $('#avEmail').onclick = () => { marcar(P.filter(u => u.email).map(u => u.id), 'email'); window.open(`mailto:${emails.map(e => encodeURIComponent(e).replace('%40', '@')).join(',')}?subject=${partes(assuntoDoAviso(a))}&body=${partes(texto)}`, '_self'); fecharModal(); render(); };
    } });
};

// no Meu dia: os avisos marcados para hoje que ainda não saíram
function avisosDoDia() {
  const L = avisosParaMandar(hojeIso(), db.ui.userId); if (!L.length) return '';
  return `<section class="card mb"><h3>${L.length === 1 ? 'Um aviso para mandar hoje' : `${L.length} avisos para mandar hoje`}</h3>
    ${L.map(({ a, c, i }) => `<div class="fileira row"><div class="cresce"><b>#${a.num} ${esc(a.assunto)}</b><div class="small muted">Para ${esc(nomesJuntos(c.aviso.para))} · ${esc(nomeCondo(a.condoId))}</div></div><button class="btn sm pri" data-act="mandarAviso" data-arg="${a.id}|${i}">Avisar</button></div>`).join('')}</section>`;
}
