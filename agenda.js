// Agenda do síndico: reuniões, assembleias, cafés e vistorias de todos os prédios num calendário só.
// db.eventos guarda um registro por compromisso: tipo, prédio (vazio quando é de todos), nome, dia, horário, local e observação (na reunião de conselho, na assembleia e no café, são as pautas).

// cada tipo tem a sua cor, da paleta da marca. O laranja (calêndula) e o amarelo (camomila) entraram na paleta a pedido de Willian, em 17/12/2026
const COMPROMISSOS = { 'Reunião de conselho': 'calendula', Assembleia: 'camomila', 'Café com síndico': 'ceu', Vistoria: 'salvia', Outro: 'nuvem' };
const nomeDaObs = tipo => ['Reunião de conselho', 'Assembleia', 'Café com síndico'].includes(tipo) ? 'Pautas' : 'Observação';
const CAMPOS_COMPROMISSO = [{ k: 'tipo', rotulo: 'O que é', tipo: 'opcao', opcoes: Object.keys(COMPROMISSOS), obrig: true, inteiro: true },
  { k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: () => [{ v: '', t: 'Nenhum em especial' }, ...optCondos()], semVazio: true }, { k: 'titulo', rotulo: 'Nome, se quiser outro', dica: 'Ex.: Assembleia de eleição' },
  { k: 'data', rotulo: 'Dia', tipo: 'date', obrig: true }, { k: 'local', rotulo: 'Onde', dica: 'Ex.: Salão de festas' }, { k: 'hora', rotulo: 'Começa às', tipo: 'time' }, { k: 'fim', rotulo: 'Termina às', tipo: 'time' },
  { k: 'obs', rotulo: 'Pautas ou observação', inteiro: true, desenhar: (v, d) => `<label class="f"><span id="nomeDaObs">${nomeDaObs(d.tipo)}</span><textarea name="obs">${esc(v)}</textarea></label>` }];
// o nome do campo acompanha o tipo escolhido
document.addEventListener('change', e => { if (e.target.name === 'tipo' && $('#nomeDaObs')) $('#nomeDaObs').textContent = nomeDaObs(e.target.value); });
const compromisso = id => db.eventos.find(e => e.id === id);
const horarioDe = e => e.hora ? e.hora + (e.fim ? ' às ' + e.fim : '') : 'Dia todo';
let mesAgenda = ''; // vazio é o mês de hoje

rotas.agenda = () => {
  const mes = mesAgenda || mesDe(hojeIso()), primeiro = mes + '-01', ultimo = somaDias(somaMeses(primeiro, 1), -1);
  const recuo = s => (dataDe(s).getDay() + 6) % 7; // a semana começa na segunda
  const ini = somaDias(primeiro, -recuo(primeiro)), fim = somaDias(ultimo, 6 - recuo(ultimo)), porDia = {};
  for (const e of doCondo(db.eventos).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''))) (porDia[e.data] = porDia[e.data] || []).push(e);
  const evento = e => `<button class="ev cor-${COMPROMISSOS[e.tipo] || 'nuvem'} ${e.data < hojeIso() ? 'passou' : ''}" data-act="verCompromisso" data-arg="${e.id}" title="${esc([e.titulo, e.condoId && nomeCondo(e.condoId)].filter(Boolean).join(' · '))}"><b>${esc(e.titulo)}</b>${e.condoId ? `<span>${esc(nomeCondo(e.condoId))}</span>` : ''}<span>${horarioDe(e)}</span></button>`;
  const dias = []; for (let s = ini; s <= fim; s = somaDias(s, 1)) {
    const d = dataDe(s), classes = [mesDe(s) !== mes && 'fora', s === hojeIso() && 'hoje', [0, 6].includes(d.getDay()) && 'folga'].filter(Boolean).join(' ');
    dias.push(`<div class="d ${classes}" data-act="novoCompromisso" data-arg="${s}"><button class="num" data-sem="${DIAS_SEMANA[d.getDay()]}" data-act="novoCompromisso" data-arg="${s}" aria-label="Marcar em ${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}">${d.getDate()}</button>${(porDia[s] || []).map(evento).join('')}</div>`);
  }
  return `<div class="row"><div><h1>Agenda do síndico</h1><p class="sub">Os compromissos de ${db.ui.condo ? 'um prédio só' : 'todos os prédios'}. Toque num dia para marcar.</p></div><span class="spacer"></span><button class="btn pri" data-act="novoCompromisso">+ Compromisso</button></div>
  <div class="row mb"><button class="btn sm" data-act="mesAgenda" data-arg="-1" aria-label="Mês anterior">${ic('voltar', 16)}</button><b class="mes-agenda" role="status">${nomeMes(mes)}</b><button class="btn sm" data-act="mesAgenda" data-arg="1" aria-label="Próximo mês">${ic('avancar', 16)}</button><button class="btn sm" data-act="mesAgenda" data-arg="0">Hoje</button></div>
  <div class="row mb legenda" role="group" aria-label="Marcar por tipo">${Object.entries(COMPROMISSOS).map(([t, cor]) => `<button class="btn sm" data-act="novoCompromisso" data-arg="|${t}"><i class="cor-${cor}"></i>${t}</button>`).join('')}</div>
  <div class="cal agenda">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(x => `<div class="h">${x}</div>`).join('')}${dias.join('')}</div>`;
};
acoes.mesAgenda = n => { mesAgenda = n === '0' ? '' : mesDe(somaMeses((mesAgenda || mesDe(hojeIso())) + '-01', Number(n))); render(); };

// confere e guarda; falso deixa o formulário aberto
function guardarCompromisso(d, e) {
  const aviso = d.tipo === 'Outro' && !d.titulo ? 'Dá um nome para eu saber o que é.' : d.fim && !d.hora ? 'Falta a hora em que começa.' : d.fim && d.fim <= d.hora ? 'O fim ficou antes do começo.' : '';
  if (aviso) { toast(aviso); return false; }
  d.titulo = d.titulo || d.tipo; mesAgenda = mesDe(d.data);
  if (e) Object.assign(e, d);
  else { const id = uid('g'); db.eventos.push({ id, ...d }); if (d.condoId) setTimeout(() => acoes.mandarGerencia(id), 60); } // marcou, já pode mandar
  toast(`Anotei: ${d.titulo}, ${fmt(d.data)}${d.hora ? ' às ' + d.hora : ''}.`);
}
acoes.novoCompromisso = arg => { const [data, tipo] = (arg || '').split('|'); formulario({ titulo: 'Novo compromisso', campos: CAMPOS_COMPROMISSO, largo: true, valores: { data: data || hojeIso(), tipo, condoId: db.ui.condo }, aoSalvar: d => guardarCompromisso(d) }); };
acoes.editarCompromisso = id => { const e = compromisso(id); formulario({ titulo: 'Editar compromisso', historico: 'eventos|' + id, campos: CAMPOS_COMPROMISSO, largo: true, valores: { ...e, titulo: e.titulo === e.tipo ? '' : e.titulo }, aoSalvar: d => guardarCompromisso(d, compromisso(id)) }); };
acoes.verCompromisso = id => {
  const e = compromisso(id), info = (t, v) => v ? `<div><b>${t}</b>${esc(v)}</div>` : '';
  abrirModal({ titulo: e.titulo, corpo: `<div class="info duas">${info('O que é', e.tipo)}${info('Condomínio', e.condoId && nomeCondo(e.condoId))}${info('Dia', dataDe(e.data).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }))}${info('Horário', horarioDe(e))}${info('Onde', e.local)}</div>${e.obs ? `<h3 class="mt">${nomeDaObs(e.tipo)}</h3><p style="white-space:pre-wrap">${esc(e.obs)}</p>` : ''}${e.condoId ? `<button class="btn mt" data-act="mandarGerencia" data-arg="${id}">Mandar para a gerência</button>` : ''}`,
    rodape: `<button class="btn danger esquerda" data-act="excluirCompromisso" data-arg="${id}">Excluir</button><button class="btn" data-fechar>Fechar</button><button class="btn pri" data-act="editarCompromisso" data-arg="${id}">Editar</button>` });
};
acoes.excluirCompromisso = id => { const e = compromisso(id); db.eventos = db.eventos.filter(x => x.id !== id); salvar(); fecharModal(); render(); toast(`${e.titulo} saiu da agenda.`, { desfazer: () => { db.eventos.push(e); } }); };

// ---------- mandar para a gerência: o e-mail abre pronto, com o endereço que está na ficha do prédio ----------
const gerentesDe = c => (c.setores || []).filter(x => /^geren/.test(semAcento(x.cargo || '')));
const listaDeEmails = t => String(t || '').split(/[,;\s]+/).filter(Boolean);
function recadoGerencia(e, nome) {
  return [`Olá${nome ? ', ' + nome.split(' ')[0] : ''}!`, 'Segue o compromisso marcado:',
    [`Condomínio: ${nomeCondo(e.condoId)}`, `O que é: ${e.titulo}${e.tipo !== 'Outro' && !semAcento(e.titulo).includes(semAcento(e.tipo)) ? ` (${e.tipo.toLowerCase()})` : ''}`, `Dia: ${dataDe(e.data).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`, `Horário: ${e.hora ? horarioDe(e) : 'a confirmar'}`, e.local && `Onde: ${e.local}`].filter(Boolean).join('\n'),
    e.obs && `${nomeDaObs(e.tipo)}:\n${e.obs}`, ['Atenciosamente,', db.usuarios.find(u => u.id === db.ui.userId)?.nome].filter(Boolean).join('\n')].filter(Boolean).join('\n\n');
}
acoes.mandarGerencia = id => {
  const e = compromisso(id), c = condo(e.condoId), G = gerentesDe(c), com = G.filter(x => x.email), nome = com.length === 1 ? com[0].nome : '';
  const assunto = `${e.titulo} · ${c.nome} · ${fmt(e.data)}`, texto = recadoGerencia(e, nome);
  // confere o endereço e, se a ficha ainda não tinha, guarda nela
  const endereco = () => {
    const L = listaDeEmails($('#emailGerencia').value);
    if (!L.length || L.some(x => !/^[^@]+@[^@]+\.[^@]+$/.test(x))) { toast(L.length ? 'Confere o e-mail? Parece que falta um pedaço.' : 'Falta só o e-mail da gerência.'); $('#emailGerencia').focus(); return ''; }
    if (!com.length) { if (G[0]) G[0].email = L.join(', '); else (c.setores = c.setores || []).push({ id: uid('x'), cargo: 'Gerente', nome: '', email: L.join(', '), telefone: '', acesso: 'Interno' }); salvar(); }
    return L.map(x => encodeURIComponent(x).replace('%40', '@')).join(',');
  };
  abrirModal({ titulo: 'Mandar para a gerência', corpo: `<label class="f"><span>E-mail da gerência</span><input type="text" inputmode="email" autocapitalize="off" id="emailGerencia" value="${esc(com.flatMap(x => listaDeEmails(x.email)).join(', '))}"><small class="muted">${com.length ? `Está na ficha do prédio${nome ? ', com ' + esc(nome) : ''}.` : 'Ainda não tenho. Escreva uma vez e eu guardo na ficha do prédio.'}</small></label>
    <div class="card mt recado"><b>${esc(assunto)}</b><p>${esc(texto)}</p></div><p class="small muted">O e-mail abre pronto. Falta só você tocar em enviar. <button class="link" id="copiarRecado">Copiar o texto</button></p>`,
    rodape: '<button class="btn esquerda" data-fechar>Agora não</button><button class="btn" id="noGmail">Abrir no Gmail</button><button class="btn pri" id="noEmail">Abrir no e-mail</button>',
    aoAbrir: () => {
      const partes = t => encodeURIComponent(t.replace(/\n/g, '\r\n'));
      $('#copiarRecado').onclick = () => copiar(texto, 'Texto copiado. Agora é só colar.');
      $('#noGmail').onclick = () => { const para = endereco(); if (!para) return; window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${para}&su=${partes(assunto)}&body=${partes(texto)}`, '_blank', 'noopener'); fecharModal(); };
      $('#noEmail').onclick = () => { const para = endereco(); if (!para) return; window.open(`mailto:${para}?subject=${partes(assunto)}&body=${partes(texto)}`, '_self'); fecharModal(); };
    } });
};
