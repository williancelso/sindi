// Pedidos dos moradores: quem cuida, o próximo passo e a primeira resposta. Ninguém fica esperando sem a equipe saber.
const ehPedido = a => a.solicitante === 'Morador' || ['WhatsApp', 'App do morador', 'Morador'].includes(a.origem);
const PASSOS_PEDIDO = ['Conferir no local', 'Falar com o fornecedor', 'Marcar uma visita', 'Pedir orçamento', 'Falar com o zelador', 'Levar para a assembleia'];

// o prazo da primeira resposta vem do assunto, em Configurações do WhatsApp › Triagem. Sem assunto conhecido, vale o padrão
function horasParaResponder(texto) {
  const { assunto } = triar(texto), t = assunto && db.triagem.find(x => x.assunto === assunto);
  return Number(t?.prazoHoras) || Number(db.config.respostaHoras) || 24;
}
// quando o pedido chega, guarda até quando a primeira resposta precisa sair
function receberPedido(a) {
  if (!ehPedido(a) || a.responderAte) return;
  a.responderAte = new Date(Date.now() + horasParaResponder(`${a.assunto} ${a.descricao || ''}`) * 3600000).toISOString();
}
const conversaDe = a => db.conversas.find(c => c.atividadeId === a.id);
// a primeira resposta conta quando a equipe fala com o morador: pelo botão, num acompanhamento público ou na conversa
function respostaDe(a) {
  const publico = a.acompanhamentos.find(x => x.publico), c = conversaDe(a);
  const em = a.respondidoEm || publico?.data || (c?.msgs.some(m => m.de === 'equipe') ? c.ultimaEm : '');
  // pedido de antes deste controle: conta a partir do fim do dia em que chegou
  const ate = a.responderAte ? new Date(a.responderAte) : new Date(dataDe(a.abertura || hojeIso()).getTime() + (24 + (Number(db.config.respostaHoras) || 24)) * 3600000);
  return { em, ate, passou: !em && ate < new Date() };
}
const semResposta = L => L.filter(a => aberta(a) && ehPedido(a) && !respostaDe(a).em).sort((a, b) => respostaDe(a).ate - respostaDe(b).ate);
// "responder até hoje, 18:30" ou "esperando há 3 dias"
function esperaDe(a) {
  const { ate, passou } = respostaDe(a), h = ate.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (!passou) return `responder até ${faltam(iso(ate)).replace(/^em \d+ dias$/, fmt(iso(ate)).slice(0, 5))}, ${h}`;
  const horas = Math.max(1, Math.round((Date.now() - ate) / 3600000));
  return `a resposta atrasou ${horas < 24 ? conta(horas, 'hora', 'horas') : conta(Math.round(horas / 24), 'dia', 'dias')}`;
}
const tagResposta = a => !ehPedido(a) || !aberta(a) || respostaDe(a).em ? '' : tag(respostaDe(a).passou ? 'Morador esperando' : 'Falta responder', respostaDe(a).passou ? 'vermelho' : 'laranja');

// na ficha da atividade
function cartaoPedido(a) {
  if (!ehPedido(a)) return '';
  const r = respostaDe(a), c = conversaDe(a), quem = a.morador ? `${esc(a.morador.nome)}${a.morador.unidade ? ' · unidade ' + esc(a.morador.unidade) : ''}` : c ? esc(c.contato) : '';
  const info = (t, v) => `<div><b>${t}</b>${v}</div>`;
  return `<div class="card mb ${aberta(a) && r.passou ? 'chama' : ''}"><div class="row mb"><h3 style="flex:1;margin:0">${ic('balao', 28)} Pedido do morador</h3>${r.em ? tag('Respondido em ' + fmt(iso(r.em.length > 10 ? r.em : dataDe(r.em))), 'verde') : aberta(a) ? tag(esperaDe(a)[0].toUpperCase() + esperaDe(a).slice(1), r.passou ? 'vermelho' : 'laranja') : ''}</div>
    <div class="info duas">${info('Quem pediu', `${quem} <a href="#" data-act="vincularMorador" data-arg="${a.id}">${quem ? 'trocar' : 'Dizer quem foi'}</a>`)}${info('Quem cuida', a.responsavel ? esc(nomeUser(a.responsavel)) : 'Ninguém ainda')}${info('Próximo passo', esc(a.proximoPasso || '') || '<span class="muted">Ainda não definido</span>')}${info('Previsão', fmt(a.prazo))}</div>
    ${aberta(a) ? `<div class="row mt"><button class="btn ${r.em ? '' : 'pri'}" data-act="responderMorador" data-arg="${a.id}">${r.em ? 'Dar notícia ao morador' : 'Responder ao morador'}</button>${c ? `<button class="btn" data-act="abrirConversa" data-arg="${c.id}">Ver a conversa</button>` : ''}</div>` : ''}</div>`;
}
acoes.abrirConversa = id => { wa.conv = id; wa.fila = 'Todas'; wa.aba = 'Todas'; location.hash = '#/whatsapp'; };

const primeiroNome = a => (a.morador?.nome || conversaDe(a)?.contato || '').replace(/\(.*\)/, '').trim().split(' ')[0];
function textoAoMorador(a, d) {
  const nome = primeiroNome(a), ja = respostaDe(a).em;
  return [`Oi${nome ? ', ' + nome : ''}! ${ja ? 'Tenho notícia do seu pedido' : 'Anotei o seu pedido'}: ${a.assunto} (nº ${a.num}).`, d.responsavel && `Quem cuida é ${nomeUser(d.responsavel)}.`,
    d.proximoPasso && `Próximo passo: ${d.proximoPasso.replace(/\.$/, '').replace(/^./, x => x.toLowerCase())}.`, a.prazo && diasAte(a.prazo) >= 0 && `A previsão é até ${fmt(a.prazo)}.`, 'Te aviso quando andar.'].filter(Boolean).join(' ');
}
acoes.responderMorador = id => {
  const a = ativ(id), c = conversaDe(a);
  const campos = [{ k: 'responsavel', rotulo: 'Quem cuida', tipo: 'select', opcoes: optUsers, obrig: true }, { k: 'proximoPasso', rotulo: 'Próximo passo', sugestoes: () => PASSOS_PEDIDO, dica: 'Ex.: Marcar uma visita', obrig: true }, { k: 'texto', rotulo: 'Mensagem para o morador', tipo: 'textarea', inteiro: true, obrig: true }];
  const valores = { responsavel: a.responsavel || db.ui.userId, proximoPasso: a.proximoPasso || '' };
  formulario({ titulo: 'Responder ao morador', largo: true, textoSalvar: 'Guardar a resposta', campos, valores: { ...valores, texto: textoAoMorador(a, valores) }, aoSalvar: d => {
    Object.assign(a, { responsavel: d.responsavel, proximoPasso: d.proximoPasso, respondidoEm: a.respondidoEm || new Date().toISOString() });
    if (a.status === 'Pendente') a.status = 'Em andamento';
    a.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: d.texto, publico: true });
    if (c) { novaMsg(c, { de: 'equipe', autor: db.ui.userId, texto: assinar(d.texto), hora: horaAgora() }); c.lida = true; if (['Pendentes', 'IA'].includes(c.fila)) c.fila = 'Em andamento'; }
    copiar(d.texto, 'Resposta guardada e copiada. Agora é só colar no WhatsApp do morador.');
  } });
  // a mensagem acompanha os campos, até a pessoa escrever do jeito dela
  const f = $('#modal form'), texto = $('[name="texto"]', f); let mexeu = false;
  texto.style.minHeight = '150px';
  f.insertAdjacentHTML('beforeend', '<p class="small muted" style="grid-column:1/-1;margin:0">O WhatsApp ainda não está ligado. Ao guardar, eu copio a mensagem para você colar na conversa.</p>');
  f.addEventListener('input', e => { if (e.target === texto) { mexeu = true; return; } if (!mexeu) texto.value = textoAoMorador(a, lerCampos(campos, f)); });
};
// atividade que nasce de uma conversa já sabe quem pediu
function pedidoDaConversa(id) {
  const c = id && db.conversas.find(x => x.id === id); if (!c || c.tipo !== 'Morador') return {};
  return { solicitante: 'Morador', morador: { nome: c.contato.replace(/ \(.*\)$/, ''), unidade: c.unidade || '', contato: '' } };
}
