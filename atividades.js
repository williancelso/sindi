// Painel (a tela de abertura) e Atividades (lista, prioridade, calendário, kanban, ficha, estatísticas). O cadastro fica em nova-atividade.js.
const TIPOS = ['Chamado', 'Vistoria', 'Manutenção de conservação', 'Manutenção obrigatória', 'Manutenção corretiva', 'Obra', 'Reportes de condômino'];
const STATUS = ['Pendente', 'Em andamento', 'Aguardando assembleia', 'Resolvido'];
const PRIOS = ['Urgente', 'Alta', 'Normal', 'Baixa'];
const ORIGENS = ['Portal Web', 'WhatsApp', 'App do morador', 'Morador', 'Interno', 'Inventário', 'Checklist', 'Visita'];
const PASSO_MESES = { Mensal: 1, Bimestral: 2, Trimestral: 3, Semestral: 6, Anual: 12, 'A cada 2 anos': 24, 'A cada 3 anos': 36, 'A cada 5 anos': 60 };
const RECORR = ['Não se repete', 'Semanal', ...Object.keys(PASSO_MESES)];
const corPrio = p => ({ Urgente: 'vermelho', Alta: 'laranja', Normal: 'azul' }[p] || '');
const corStatus = s => ({ Resolvido: 'verde', 'Em andamento': 'azul', 'Aguardando assembleia': 'roxo' }[s] || 'laranja');
const proxData = (s, rec) => rec === 'Semanal' ? somaDias(s, 7) : PASSO_MESES[rec] ? somaMeses(s, PASSO_MESES[rec]) : null;
// a próxima data de uma série sai da data planejada (antes do ajuste de fim de semana) e do dia do mês escolhido no começo.
// Assim a série não escorrega: o sábado que virou sexta não puxa as próximas, e o dia 31 volta a ser 31 depois de fevereiro
function proxDaSerie(planejada, rec, dia) {
  if (!planejada) return null;
  if (rec === 'Semanal') return somaDias(planejada, 7);
  const passo = PASSO_MESES[rec]; if (!passo) return null;
  const x = dataDe(planejada), alvo = new Date(x.getFullYear(), x.getMonth() + passo, 1);
  alvo.setDate(Math.min(dia || x.getDate(), new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate()));
  return iso(alvo);
}
const ativ = id => db.atividades.find(a => a.id === id);
const tmr = lista => { const r = lista.filter(a => a.status === 'Resolvido' && a.fechamento); return r.length ? Math.round(r.reduce((s, a) => s + Math.max(0, (dataDe(a.fechamento) - dataDe(a.abertura)) / 86400000), 0) / r.length) : 0; };

const CAMPOS_ATIV = [
  { k: 'condoId', rotulo: 'Condomínio', tipo: 'select', opcoes: optCondos, obrig: true },
  { k: 'tipo', rotulo: 'Tipo de atividade', tipo: 'select', opcoes: TIPOS, obrig: true, semVazio: true },
  { k: 'categoria', rotulo: 'Grupo › categoria', tipo: 'select', opcoes: optCats(), semVazio: true },
  { k: 'assunto', rotulo: 'Assunto', obrig: true },
  { k: 'prioridade', rotulo: 'Prioridade', tipo: 'select', opcoes: PRIOS, padrao: 'Normal', semVazio: true },
  { k: 'origem', rotulo: 'Origem', tipo: 'select', opcoes: ORIGENS, padrao: 'Portal Web', semVazio: true },
  { k: 'solicitante', rotulo: 'Solicitante', tipo: 'select', opcoes: ['Equipe', 'Morador'], padrao: 'Equipe', semVazio: true },
  { k: 'responsavel', rotulo: 'Responsável', tipo: 'select', opcoes: optUsers },
  { k: 'fornecedorId', rotulo: 'Fornecedor', tipo: 'select', opcoes: optForns },
  { k: 'abertura', rotulo: 'Data de abertura / agendamento', tipo: 'date' },
  { k: 'prazo', rotulo: 'Prazo (SLA)', tipo: 'date' },
  { k: 'recorrencia', rotulo: 'Repetição', tipo: 'select', opcoes: RECORR, semVazio: true },
  { k: 'compartilhada', rotulo: 'Compartilhar com os condôminos', tipo: 'check' },
  { k: 'descricao', rotulo: 'Descrição', tipo: 'textarea', inteiro: true },
];

function criarAtividade(d) {
  d = Object.fromEntries(Object.entries(d).filter(([, v]) => v !== undefined));
  const num = Math.max(1000, ...db.atividades.map(a => a.num), ...db.lixeira.map(l => l.item.num || 0)) + 1;
  const a = { id: uid('a'), num, status: 'Pendente', abertura: hojeIso(), acompanhamentos: [], solucao: '', recorrencia: 'Não se repete', origem: 'Portal Web', ...d };
  if (a.prazo && !a.checklistId && a.recorrencia !== 'Não se repete') a.dataSerie = a.dataSerie || a.prazo; // a data planejada, de onde sai a próxima
  if (a.prazo && !a.checklistId) a.prazo = prazoUtil(a.prazo); // checklist vale no dia escolhido, mesmo no fim de semana
  if (a.recorrencia !== 'Não se repete' && !a.serieId) { a.serieId = a.id; db.series[a.id] = modeloSerie(a); }
  receberPedido(a);
  db.atividades.unshift(a);
  const resumo = `#${a.num} ${a.assunto} (${nomeCondo(a.condoId)})`;
  disparar('Atividade criada', { resumo, condoId: a.condoId, a });
  if (a.responsavel) disparar('Atividade atribuída', { resumo: resumo + ' para ' + nomeUser(a.responsavel), condoId: a.condoId, a });
  if (a.fornecedorId) disparar('Atividade criada com fornecedor', { resumo: resumo + ' para ' + nomeForn(a.fornecedorId), condoId: a.condoId, a });
  return a;
}
// o modelo de uma série recorrente: é dele que sai a próxima ocorrência
const CAMPOS_SERIE = ['condoId', 'tipo', 'categoria', 'assunto', 'prioridade', 'responsavel', 'fornecedorId', 'recorrencia', 'compartilhada', 'descricao', 'origem', 'obrig'];
const modeloSerie = a => ({ ...Object.fromEntries(CAMPOS_SERIE.map(k => [k, a[k]])), dia: (a.dataSerie || a.prazo) ? dataDe(a.dataSerie || a.prazo).getDate() : undefined, checklist: (a.checklist || []).map(c => ({ texto: c.texto, ok: false })), itens: a.itens || [] });

// ================= INÍCIO =================
// O Painel é a conversa com a Sindi, como no Claude: limpo, para perguntar e começar o dia.
// Sem conversa, a saudação, a caixa grande, uma linha do dia e sugestões. Depois da primeira pergunta, a conversa ocupa a tela.
// É a mesma conversa do botão da Sindi nas outras telas. Os números e as listas que moravam aqui estão no topo de Atividades.
const SUGESTOES_PAINEL = ['Minha agenda de hoje', 'O que está atrasado?', 'Quem está esperando resposta?'];
const PARADA = 3 * 3600e3; // conversa parada há mais de 3 horas vai para as conversas anteriores, e o Painel volta limpo
function compositor(id, envia, dica) {
  return `<div class="voz-faixa ${voz.estado}" ${voz.ativa ? '' : 'hidden'} data-act="vozInterromper"><img src="img/sindi-icone.png" alt=""><span class="voz-onda" aria-hidden="true"><i></i><i></i><i></i></span><span class="voz-txt" aria-live="polite">${VOZ_ESTADOS[voz.estado] || ''}</span><button class="btn sm" data-act="vozConversa">Encerrar</button></div>
  <div class="anexos-fila" ${anexosSindi.length ? '' : 'hidden'}>${anexosSindi.map((a, i) => chipAnexo(a, i)).join('')}</div>
  <div class="compor ps-compor"><textarea id="${id}" rows="1" placeholder="${dica}" aria-label="Mensagem para a Sindi"></textarea>
    <button class="btn icone" data-act="anexarSindi" aria-label="Anexar foto ou PDF" title="Anexar foto ou PDF">${ic('clipe', 20)}</button><button class="btn icone" data-act="ditar" data-arg="${id}" aria-label="Falar" title="Falar">${ic('microfone', 20)}</button><button class="btn pri icone b-voz" data-act="vozConversa" aria-label="Conversar por voz" title="Conversar por voz">${ic('voz', 20)}</button><button class="btn pri icone b-enviar" data-act="${envia}" aria-label="Enviar" title="Enviar">${ic('enviar', 18)}</button></div>`;
}
rotas.home = () => {
  const ultima = db.conversaSindi.at(-1);
  if (ultima && !sindiPensando && !voz.ativa && !(Date.now() - Math.max(new Date(ultima.em || 0), conversaReaberta) < PARADA)) acoes.sindiLimpar();
  if (db.conversaSindi.length) {
    depois(desenharSindi);
    return `<div class="painel-sindi conversando"><div class="row ps-topo"><button class="sv-toque" data-act="sindiCarinho" aria-label="Sindi">${sindiViva(64)}</button><span class="etiqueta sem-margem">Conversa com a Sindi</span><span class="spacer"></span><button class="btn sm" data-act="sindiHist">${ic('relogio', 15)} Conversas</button><button class="btn sm" data-act="painelNova">${ic('mais', 15)} Nova conversa</button></div>
      <div class="msgs" id="painelMsgs" aria-live="polite"></div><div class="ps-baixo">${compositor('painelTexto', 'painelEnviar', 'Responder à Sindi…')}<p class="small muted ps-aviso">A Sindi pode errar. Confira o que for importante.</p></div></div>`;
  }
  const h = new Date().getHours(), nome = esc(nomeUser(db.ui.userId).split(' ')[0]);
  const saud = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const dataHoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  // aviso marcado para hoje também chama para o Meu dia, onde ele está
  const passos = primeirosPassos(db.ui.condo), avisosHoje = avisosParaMandar(hojeIso(), db.ui.userId).length, temHoje = avisosHoje > 0 || compromissosEntre(hojeIso(), hojeIso()).length > 0;
  return `<div class="painel-sindi">
    <div class="ps-ola"><button class="sv-toque" data-act="sindiCarinho" aria-label="Sindi">${sindiViva(128)}</button><div class="etiqueta">${esc(dataHoje)}</div><h1>${saud}, ${nome}</h1></div>
    ${compositor('painelTexto', 'painelEnviar', 'Como posso ajudar hoje?')}
    <div class="sug ps-sug">${temHoje ? `<a class="btn" href="#/dia">${ic('agenda', 16)} Meu dia${avisosHoje ? ` · ${conta(avisosHoje, 'aviso', 'avisos')}` : ''}</a>` : ''}${SUGESTOES_PAINEL.filter(s => !(temHoje && /agenda/i.test(s))).map(s => `<button class="btn" data-act="painelSug" data-arg="${esc(s)}">${esc(s)}</button>`).join('')}<a class="btn" href="#/nova">${ic('mais', 16)} Cadastrar atividade</a></div>
    ${recentes()}
    ${passos ? `<div class="ps-passos">${passos}</div>` : ''}
  </div>`;
};
// na primeira vez no Painel ela acena; tocar nela também faz acenar
acoes.sindiCarinho = () => sindiHumor(sv.humor === 'tristinha' ? 'tristinha' : 'acenando', 2400);
const _homeAntes = rotas.home;
rotas.home = () => { const h = _homeAntes(); if (!sv.acenou) { sv.acenou = true; depois(() => sindiHumor('acenando', 2600)); } return h; };
// a conversa reaberta não volta para o arquivo logo em seguida
let conversaReaberta = 0;
function haQuanto(d) {
  const min = (Date.now() - new Date(d)) / 6e4;
  return min < 60 ? 'agora há pouco' : min < 1440 ? `há ${Math.round(min / 60)} h` : min < 2880 ? 'ontem' : new Date(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
}
// no Painel, só um acesso discreto; a lista fica numa janela à parte, como no Claude
const recentes = () => db.historicoSindi.length ? `<button class="ps-hist" data-act="sindiHist">${ic('relogio', 16)} Conversas anteriores</button>` : '';
acoes.painelEnviar = () => {
  const el = $('#painelTexto'), q = el?.value.trim() || (anexosSindi.length ? 'O que tem neste arquivo?' : ''); if (!q || sindiPensando) return;
  el.value = ''; return enviarSindi(q);
};
acoes.painelSug = t => { $('#painelTexto').value = t; return acoes.painelEnviar(); };
acoes.painelNova = () => { acoes.sindiLimpar(); render(); setTimeout(() => $('#painelTexto')?.focus(), 50); };
// Enter envia, Shift+Enter pula linha; a caixa cresce com o texto
document.addEventListener('keydown', e => { if (e.target.id === 'painelTexto' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); acoes.painelEnviar(); } });
document.addEventListener('input', e => { if (e.target.id === 'painelTexto') { e.target.style.height = 'auto'; e.target.style.height = Math.min(e.target.scrollHeight, 220) + 'px'; } });

// ---------- o resumo que saiu do Painel: agora no topo de Atividades ----------
function visaoAtividades() {
  const L = doCondo(db.atividades), ab = L.filter(aberta), minhas = ab.filter(a => a.responsavel === db.ui.userId);
  const sete = ab.filter(a => a.prazo && diasAte(a.prazo) >= 0 && diasAte(a.prazo) <= 7);
  const venc = vencimentos().filter(v => v.perto), espera = semResposta(ab), esperaPassou = espera.filter(a => respostaDe(a).passou).length;
  const orcPend = doCondo(db.orcamentos).filter(o => !['Aprovado', 'Cancelado'].includes(o.status)).length;
  const atr = ab.filter(atrasada), minhasAtr = minhas.filter(atrasada), minhasHoje = minhas.filter(a => a.prazo && diasAte(a.prazo) === 0);
  const kpi = (n, txt, icone, ir, atencao) => `<button class="num-chip ${atencao ? 'atencao' : ''} ${ir === '#/atividades/' + fa.preset ? 'on' : ''}" data-go="${ir}"><b>${n}</b> ${txt}</button>`;
  const lista = (titulo, itens, ir, lado) => `<div class="card"><h3>${titulo}<span class="spacer"></span>${tag(itens.length, itens.length ? 'laranja' : 'verde')}</h3>${itens.length ? `<div class="lista-ativ">${itens.slice(0, 5).map(a => `
      <div class="it" data-go="#/atividade/${a.id}" role="link" tabindex="0">
        <div class="cresce encolhe"><b>${esc(a.assunto)}</b><div class="small muted">${esc(nomeCondo(a.condoId))} · ${esc(a.tipo)}</div></div>
        ${lado ? lado(a) : `<span class="small ${atrasada(a) ? 'tag vermelho' : 'muted'}">${fmt(a.prazo)}</span>`}</div>`).join('')}</div>${itens.length > 5 || ir ? `<button class="link mt" data-go="${ir || '#/atividades'}">Ver tudo${itens.length > 5 ? ` (${itens.length})` : ''}</button>` : ''}` : '<p class="muted small acima-8">Nada por aqui.</p>'}</div>`;
  return `<div class="nums-linha mb" aria-label="Números das atividades">
    ${kpi(atr.length, 'Atrasadas', 'guarda-chuva', '#/atividades/atrasadas', atr.length > 0)}
    ${kpi(sete.length, 'Vencem em 7 dias', 'calendario', '#/atividades/avencer')}
    ${kpi(ab.filter(a => a.status === 'Em andamento').length, 'Em andamento', 'regador', '#/atividades/andamento')}
    ${kpi(ab.filter(a => a.status === 'Aguardando assembleia').length, 'Aguardando assembleia', 'balao', '#/atividades/assembleia')}
    ${kpi(espera.length, 'Moradores esperando resposta', 'interfone', '#/atividades/esperando', esperaPassou > 0)}
    ${kpi(tmr(L) + ' dias', 'Tempo médio para resolver', 'nuvem', '#/estatisticas')}
    ${kpi(orcPend, 'Orçamentos em aberto', 'orcamento', '#/orcamentos')}
    ${kpi(venc.length, 'Vencidos ou perto de vencer', 'pasta', '#/vencimentos', venc.some(v => v.falta < 0))}
  </div>
  <details class="visao mb" ${db.ui.visaoAberta ? 'open' : ''}><summary>Com você e com a equipe</summary>
    <section class="secao"><div class="etiqueta">Com você</div><div class="grid g3">
      ${lista('Atrasadas', minhasAtr, '#/atividades/atrasadas')}${lista('Vencem hoje', minhasHoje)}${lista('Nos próximos dias', minhas.filter(a => a.prazo && diasAte(a.prazo) > 0 && diasAte(a.prazo) <= 7), '#/atividades/avencer')}
    </div></section>
    <section class="secao"><div class="etiqueta">Moradores e equipe</div><div class="grid g2">
      ${lista('Esperando a primeira resposta', espera, '#/atividades/esperando', tagResposta)}
      ${lista('Equipe: atrasadas', ab.filter(a => atrasada(a) && a.responsavel !== db.ui.userId))}
      ${lista('Equipe: vencem hoje', ab.filter(a => a.responsavel !== db.ui.userId && a.prazo && diasAte(a.prazo) === 0))}
      ${lista('Equipe: próximos dias', ab.filter(a => a.responsavel !== db.ui.userId && a.prazo && diasAte(a.prazo) > 0 && diasAte(a.prazo) <= 7))}
    </div></section></details>`;
}
document.addEventListener('toggle', e => { if (e.target.matches?.('details.visao')) { db.ui.visaoAberta = e.target.open; salvar(); } }, true);
const NOVIDADES = [
  ['dez/2026', 'Cadastro grátis: em Começar grátis, você dá o seu nome e o do condomínio e ganha um espaço só seu, para cuidar de um prédio, sem senha. A entrada é por um link: guarde ele bem.'],
  ['dez/2026', 'Menu pela rotina: Hoje, Prédios, Operação, Dinheiro, Moradores e Ajustes. Meus prédios e Condomínios viraram uma tela só, com a aba Lista e fichas. Em Atividades, os números cabem numa linha e filtram ao tocar; na ficha, a situação é a própria etiqueta, e a Sindi pede o próximo passo quando a atividade atrasa. No quadro, cada cartão tem "Mover para…". Prazo no fim de semana avisa para que dia foi. A Sindi tem um botão Parar, fala frase a frase e não manda dados de banco para a IA. Em Minha conta › Backup, quem cuida dos links atende o pedido de um morador para apagar os dados dele.'],
  ['dez/2026', 'Cada pessoa da equipe agora pode entrar com o próprio link, e o que faz fica no nome dela. Em Minha conta › Usuários, quem cuida dos links gera e manda o link de cada pessoa e corta o de quem sair: a Sindi fecha na hora, em todos os aparelhos. Quando todos tiverem o seu, dá para desligar o link geral.'],
  ['dez/2026', 'Revisão geral, antes do dado real: o que você faz fica guardado no aparelho até o banco confirmar, e restaurar backup pede confirmação e deixa desfazer. Atividade que se repete não escorrega mais de data, não sai dobrada e, ao excluir, pergunta se é só esta ou a série toda. O aviso a cada pessoa fica anotado, e os prazos de defesa e de correção das notificações aparecem em Vencimentos. A Sindi responde ao morador só com o que é do prédio dele.'],
  ['dez/2026', 'Atividade: o relatório sai como documento, com fotos, orçamentos e acompanhamentos. No acompanhamento, você escolhe quem avisar, por e-mail ou WhatsApp, agora ou num dia. Ao finalizar, dá para anexar a nota fiscal e mandar à administradora. Notificações: a Sindi acha a regra no regimento, manda ao setor de infrações e espera o comprovante de recebimento.'],
  ['dez/2026', 'Checklist do zelador: num checklist só, cada área pode ter os próprios dias e uma hora para estar pronta. No dia, aparecem só as áreas daquele dia, cada uma com a foto do local. O que se confere depois de cada uso (churrasqueira, aspirador) fica à parte e não atrasa o dia.'],
  ['dez/2026', 'Manual do morador: na ficha do prédio, a Sindi monta as regras de convivência a partir da ficha, da convenção e do regimento. Você revisa cada parte e imprime um PDF bonito para entregar a cada morador.'],
  ['dez/2026', 'Agora dá para mandar foto ou PDF na conversa com a Sindi, pelo clipe ao lado do microfone (ou colando e arrastando). Ela lê boleto, contrato, orçamento ou foto de problema e responde. O arquivo não fica guardado no sistema.'],
  ['dez/2026', 'A Sindi agora age por você, com confirmação: muda situação, prazo ou quem cuida, anota andamento, conclui, responde o morador, marca e remarca compromissos, abre orçamento e pede proposta. Cada ação vem num cartão com o antes e o depois; só muda quando você toca em Confirmar, e dá para desfazer.'],
  ['dez/2026', 'A Sindi agora busca na internet o que não está no sistema. Fornecedor achado vem num cartão com Ligar, WhatsApp, Site e Cadastrar. O que ela consultou fica recolhido numa linha só, e as respostas ficaram mais curtas.'],
  ['dez/2026', 'A Sindi agora consulta o sistema sozinha, como o Claude: procura, abre os registros e confere antes de responder. A resposta aparece enquanto ela escreve, e você vê o que ela consultou.'],
  ['dez/2026', 'Conversas anteriores com a Sindi: no Painel, logo abaixo das sugestões. Um toque reabre a conversa; a lixeira ao lado exclui (dá para desfazer), e há também Excluir todas.'],
  ['dez/2026', 'O ditado agora mostra o texto enquanto você fala, sem esperar a frase acabar. E a linha do dia no Painel ficou mais limpa: os números levam direto para cada lista.'],
  ['dez/2026', 'A Sindi agora tem rosto no Painel e na conversa: respira, pisca, acena, pensa, comemora com coração e fica tristinha se alguém for grosso. E o ditado voltou a guardar o que você fala em todos os campos.'],
  ['dez/2026', 'Painel novo, limpo: a saudação, uma caixa para conversar com a Sindi e uma linha do dia. Ao perguntar, a conversa ocupa a tela. Os números e as listas da equipe foram para o topo de Atividades, e as novidades vieram para a Ajuda.'],
  ['dez/2026', 'Conversa por voz: com a caixa da conversa vazia, toque nas ondinhas ao lado do microfone, fale, e a Sindi responde em voz alta e volta a ouvir. E, ao ditar em qualquer campo, aparecem as ondas da voz e o tempo, com ✓ para terminar e ✕ para descartar.'],
  ['dez/2026', 'Relatório da visita com capa: no PDF, a primeira página traz a logo, o nome e o endereço do prédio, pronta para mandar aos moradores.'],
  ['dez/2026', 'A Sindi agora lembra: diga “lembra que…” na conversa, ou deixe que ela proponha, e guarde com um toque. Os lembretes ficam em O que a Sindi sabe e são só da equipe.'],
  ['dez/2026', 'Visita do síndico mais simples: “Começar a visita” mostra as áreas do prédio. Toque numa área e escreva o que viu, ou crie a atividade na hora. Os checklists com quadradinhos ficam só em Checklists, para o zelador.'],
  ['dez/2026', 'Meu dia: cada compromisso com a pauta, os documentos do prédio e o que está pendente lá. Sem pauta, eu já separo o que pode entrar. Na conversa, pergunte “minha agenda de hoje”.'],
  ['dez/2026', 'O Início agora se chama Painel, e Condomínios abre a parte de Organização no menu.'],
  ['dez/2026', 'O menu agora segue a ordem do dia: Organização, Operacional e Comunicação. Em Organização ficam Documentos, Contratos e as Obrigações legais, a lista do que o prédio precisa ter em dia, com a validade e o documento anexado.'],
  ['dez/2026', 'Em Vencimentos, os contratos têm a parte deles e aviso 90 dias antes. As manutenções do inventário agora se chamam obrigações legais.'],
  ['dez/2026', 'No salão de festas, cada item é marcado no check-in e no checkout, e o termo da chave é assinado na hora, no tablet. A portaria faz isso pelo link dela, em Terceiros.'],
  ['dez/2026', 'Os checklists têm grupos, como Móveis e Eletros, e a foto de como cada item é. A vistoria também puxa um checklist, e cada parte do relatório pode ficar de fora.'],
  ['dez/2026', 'O orçamento fica dentro da atividade e pode ter partes, como brinquedo, piso e serralheria, com uma proposta aprovada em cada.'],
  ['dez/2026', 'Eu leio o regimento de cada prédio e anoto as regras de notificação. A notificação vai por e-mail para a administradora, o jurídico e a equipe.'],
  ['dez/2026', 'Marcou na Agenda do síndico? O e-mail para a gerência já abre pronto, com dia, horário e pautas.'],
  ['dez/2026', 'O subsíndico acompanha os checklists do prédio dele pelo próprio link, sem senha: datas, resultado e fotos.'],
  ['dez/2026', 'Agenda do síndico: conselho, assembleia, café e vistoria de todos os prédios num calendário, cada um com a sua cor.'],
  ['dez/2026', 'Meus prédios: o pedido do morador agora é a primeira coisa do cartão.'],
  ['dez/2026', 'Checklist com repetição personalizada: você escolhe os dias da semana.'],
  ['dez/2026', 'Na garagem da ficha, vagas PCD e de idoso: quantas estão em uso, quantas sobram, o número e onde ficam.'],
  ['dez/2026', 'Na ficha do prédio, diga quantas torres ou blocos e aparece uma linha para o nome de cada um.'],
  ['dez/2026', 'Meus prédios mostra CNPJ e endereço, com botão de copiar, e as atividades urgentes e de hoje.'],
  ['dez/2026', 'Foto na atividade: fotografe o problema no cadastro, e ela fica guardada junto.'],
  ['dez/2026', 'Nova atividade falando: toque em Falar, conte com calma e toque em Parar.'],
  ['dez/2026', 'Visitas: chegou, conferiu, fotografou, saiu. O relatório fica pronto, com a hora de cada coisa.'],
  ['dez/2026', 'Conselho: cada conselheiro recebe um link, lê o resumo do mês e dá a opinião sobre orçamentos.'],
  ['dez/2026', 'Histórico de tudo: quem mudou, quando, e como era antes.'],
  ['dez/2026', 'Conta de valor alto pede o ok de uma segunda pessoa. Você escolhe o valor em Pagamentos, em Mais.'],
  ['dez/2026', 'Notificação com a regra do regimento, as fotos, o prazo para corrigir e o mesmo tratamento para todos.'],
  ['dez/2026', 'Meus prédios: quem precisa de você aparece primeiro.'],
  ['dez/2026', 'Vencimentos: AVCB, seguro, mandato, contratos e manutenções na mesma lista, com o comprovante.'],
  ['dez/2026', 'Pedido de morador tem prazo de resposta, próximo passo e mensagem pronta.'],
  ['dez/2026', 'Resumo do mês de cada prédio, pronto para o conselho.'],
  ['dez/2026', 'Telas mais leves: filtros e botões menos usados ficam guardados, e tudo cabe no celular.'],
  ['dez/2026', 'Se você começou a escrever, tocar fora da janela não apaga mais nada.'],
];

// ================= ATIVIDADES =================
const FA_LIMPO = { tipo: 'Todas', busca: '', status: 'Abertas', preset: '', de: '', ate: '', prioridade: '', origem: '', categoria: '' };
const fa = { ...FA_LIMPO, mes: 0, cal: 'mes', dia: '' };
const PRESETS = { esperando: 'Esperando resposta', atrasadas: 'Atrasadas', avencer: 'Vencem em 7 dias', semprazo: 'Sem prazo', andamento: 'Em andamento', assembleia: 'Aguardando assembleia', agenda: 'Agenda (futuras)' };
const noFiltro = a => ['prioridade', 'origem', 'categoria'].every(k => !fa[k] || (a[k] || '—') === fa[k]);
function filtrarAtividades(semTipo) {
  let L = doCondo(db.atividades).filter(noFiltro);
  if (!semTipo && fa.tipo !== 'Todas') L = L.filter(a => a.tipo === fa.tipo);
  if (fa.status === 'Abertas') L = L.filter(aberta); else if (fa.status !== 'Todas') L = L.filter(a => a.status === fa.status);
  const p = fa.preset;
  if (p === 'esperando') L = semResposta(L);
  if (p === 'atrasadas') L = L.filter(atrasada);
  if (p === 'avencer') L = L.filter(a => aberta(a) && a.prazo && diasAte(a.prazo) >= 0 && diasAte(a.prazo) <= 7);
  if (p === 'semprazo') L = L.filter(a => aberta(a) && !a.prazo);
  if (p === 'andamento') L = L.filter(a => a.status === 'Em andamento');
  if (p === 'assembleia') L = L.filter(a => a.status === 'Aguardando assembleia');
  if (p === 'agenda') L = L.filter(a => aberta(a) && a.abertura > hojeIso());
  if (fa.de) L = L.filter(a => a.prazo && a.prazo >= fa.de);
  if (fa.ate) L = L.filter(a => a.prazo && a.prazo <= fa.ate);
  if (fa.busca) { const b = semAcento(fa.busca); L = L.filter(a => semAcento(`${a.num} ${a.assunto} ${a.categoria} ${a.descricao}`).includes(b)); }
  return L.sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999'));
}
rotas.atividades = (preset) => {
  if (preset !== undefined) { fa.preset = preset; if (preset) fa.status = 'Abertas'; }
  const L = filtrarAtividades();
  const base = filtrarAtividades(true);
  const v = db.ui.viewAtiv;
  const usados = [fa.status !== 'Abertas', fa.preset, fa.de || fa.ate, fa.tipo !== 'Todas', fa.prioridade, fa.origem, fa.categoria].filter(Boolean).length;
  const so = [fa.prioridade && 'prioridade ' + fa.prioridade, fa.origem && 'origem ' + fa.origem, fa.categoria].filter(Boolean).map(x => ' · ' + esc(x)).join('');
  const vis = [['lista', 'Lista'], ['prioridade', 'Prioridade'], ['calendario', 'Calendário'], ['kanban', 'Quadro']];
  let corpo = '';
  if (v === 'lista') corpo = tabela([
    { t: 'Nº', f: a => '#' + a.num },
    { t: 'Atividade', f: a => `<b>${esc(a.assunto)}</b><div class="small muted">${esc(nomeCondo(a.condoId))} · ${tag(a.tipo)} ${tagResposta(a)}</div>` },
    { t: 'Prioridade', f: a => tag(a.prioridade, corPrio(a.prioridade)) },
    { t: 'Prazo', f: a => a.prazo ? `<span class="${atrasada(a) ? 'tag vermelho' : ''}">${fmt(a.prazo)}</span>${aberta(a) ? `<div class="small muted">${faltam(a.prazo)}</div>` : ''}` : '<span class="muted">sem prazo</span>' },
    { t: 'Situação', f: a => `<select data-chg="statusLinha" data-arg="${a.id}" aria-label="Situação da #${a.num}">${STATUS.map(s => `<option ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}</select>` },
    { t: 'Responsável', f: a => `<select data-chg="respLinha" data-arg="${a.id}" aria-label="Responsável pela #${a.num}"><option value="">—</option>${db.usuarios.map(u => `<option value="${u.id}" ${u.id === a.responsavel ? 'selected' : ''}>${esc(u.nome)}</option>`).join('')}</select>` },
  ], L, { attrs: a => `data-go="#/atividade/${a.id}"`, vazio: 'Nenhuma atividade com esses filtros.' });
  if (v === 'prioridade') corpo = `<div class="kanban">${PRIOS.map(p => colunaCards(p, L.filter(a => a.prioridade === p), false)).join('')}</div>`;
  if (v === 'kanban') { corpo = `<div class="kanban">${STATUS.map(s => colunaCards(s, (fa.status === 'Abertas' && s === 'Resolvido' ? doCondo(db.atividades).filter(a => a.status === 'Resolvido' && noFiltro(a) && (fa.tipo === 'Todas' || a.tipo === fa.tipo)) : L).filter(a => a.status === s), true)).join('')}</div>`; depois(ligarKanban); }
  if (v === 'calendario') corpo = calendario(L);
  return `<div class="row mb"><div><h1>Atividades</h1><p class="sub">Chamados, manutenções, obras e vistorias num lugar só.</p></div><span class="spacer"></span>
    <button class="btn pri" data-go="#/nova">+ Cadastrar</button>${menuMais([`<button data-act="relatorioAtiv">Relatórios</button>`, `<button data-go="#/estatisticas">Estatísticas</button>`, `<button data-act="lixeira">Lixeira (${db.lixeira.length})</button>`, `<button data-act="manualAtiv">Ver manual</button>`])}</div>
  ${visaoAtividades()}
  <div class="card mb filtros ${fa.mais ? 'aberto' : ''}">
    <div class="row"><input id="busca" type="search" placeholder="Assunto, nº ou categoria" aria-label="Pesquisar atividades" value="${esc(fa.busca)}">
      <select class="extra-cel" data-chg="faStatus" aria-label="Situação">${['Abertas', 'Todas', ...STATUS].map(s => `<option ${s === fa.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select class="extra-cel" data-chg="faPrioridade" aria-label="Prioridade"><option value="">Qualquer prioridade</option>${PRIOS.map(p => `<option ${p === fa.prioridade ? 'selected' : ''}>${p}</option>`).join('')}</select>
      <select class="extra-cel" data-chg="faPreset" aria-label="Prazo"><option value="">Qualquer prazo</option>${Object.entries(PRESETS).map(([k, t]) => `<option value="${k}" ${k === fa.preset ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button class="btn abre-filtros ${fa.mais ? 'on' : ''}" data-act="faMais" aria-expanded="${!!fa.mais}">Filtros${usados ? ` <b>${usados}</b>` : ''}</button></div>
    <div class="row mt extra"><label class="small muted">Prazo de <input type="date" data-chg="faDe" value="${fa.de}"></label><label class="small muted">até <input type="date" data-chg="faAte" value="${fa.ate}"></label>
      ${db.config.filtrosSalvos.length ? `<select data-chg="usarFiltro" aria-label="Filtros salvos"><option value="">Filtros salvos…</option>${db.config.filtrosSalvos.map((f, i) => `<option value="${i}">${esc(f.nome)}</option>`).join('')}</select>` : ''}<button class="btn sm" data-act="salvarFiltro">Salvar este filtro</button></div>
    <div class="row small mt extra-cel tipos" role="group" aria-label="Tipo de atividade">${['Todas', ...TIPOS].map(t => `<button class="btn sm ${t === fa.tipo ? 'on' : ''}" data-act="faTipo" data-arg="${t}">${t} <b>${t === 'Todas' ? base.length : base.filter(a => a.tipo === t).length}</b></button>`).join('')}</div>
  </div>
  <div class="row mb"><span class="small muted" role="status">${L.length} ${L.length === 1 ? 'atividade' : 'atividades'}${so}</span>${usados ? '<button class="link small" data-act="faLimpar">Limpar filtros</button>' : ''}<span class="spacer"></span><div class="modos" role="group" aria-label="Jeito de ver">${vis.map(([k, t]) => `<button class="btn sm ${k === v ? 'on' : ''}" aria-pressed="${k === v}" data-act="viewAtiv" data-arg="${k}">${t}</button>`).join('')}</div></div>${corpo}`;
};
function colunaCards(titulo, itens, arrastar) {
  return `<div class="col" data-col="${titulo}"><h3><span>${titulo}</span>${tag(itens.length)}</h3>${itens.map(a => `
    <div class="kcard" ${arrastar ? `draggable="true" data-id="${a.id}"` : ''} data-go="#/atividade/${a.id}">
      <div class="row small">${tag(a.tipo)}<span class="muted">#${a.num}</span></div>
      <div class="t">${esc(a.assunto)}</div>
      <div class="row small"><span class="muted">${esc(nomeCondo(a.condoId))}</span><span class="spacer"></span><span class="${atrasada(a) ? 'tag vermelho' : 'muted'}">${fmt(a.prazo)}</span></div>
      ${arrastar ? `<select class="mover-para" data-chg="statusLinha" data-arg="${a.id}" aria-label="Mover a #${a.num} para"><option value="${esc(a.status)}" selected>Mover para…</option>${STATUS.filter(s => s !== a.status).map(s => `<option>${s}</option>`).join('')}</select>` : ''}
    </div>`).join('') || '<p class="small muted">Vazio</p>'}</div>`;
}
function ligarKanban() {
  $$('.kcard[draggable]').forEach(c => c.addEventListener('dragstart', e => e.dataTransfer.setData('id', c.dataset.id)));
  $$('.col').forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', () => col.classList.remove('over'));
    col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('over'); mudarStatus(e.dataTransfer.getData('id'), col.dataset.col); });
  });
}
// dias em que uma atividade que se repete ainda vai aparecer, até uma data
function previstas(a, ate) {
  if (!a.prazo || !aberta(a)) return [];
  if (a.checklistId) { const ck = checklist(a.checklistId); return ck && ultimaAberta(ck) === a ? agendadas(ck, ate) : []; }
  const m = db.series[a.serieId] || a, L = [];
  for (let p = proxDaSerie(a.dataSerie || a.prazo, m.recorrencia, m.dia); p && p <= ate && L.length < 60; p = proxDaSerie(p, m.recorrencia, m.dia)) L.push(ajusteFimDeSemana(p));
  return L;
}
function eventosDoPeriodo(L, ate) {
  const evs = {};
  const add = (dia, a, prev) => (evs[dia] = evs[dia] || []).push({ a, prev });
  for (const a of L) {
    if (a.prazo) add(a.prazo, a, false);
    for (const p of previstas(a, iso(ate))) add(p, a, true);
  }
  return evs;
}
function calendario(L) {
  const modos = `<span class="spacer"></span>${[['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia']].map(([k, t]) => `<button class="btn sm ${fa.cal === k ? 'on' : ''}" data-act="calModo" data-arg="${k}">${t}</button>`).join('')}`;
  if (fa.cal !== 'mes') {
    const d0 = fa.dia || hojeIso(); const ini = fa.cal === 'dia' ? d0 : somaDias(d0, -dataDe(d0).getDay()); const n = fa.cal === 'dia' ? 1 : 7;
    const evs = eventosDoPeriodo(L, dataDe(somaDias(ini, n)));
    const dias = [...Array(n)].map((_, i) => somaDias(ini, i));
    return `<div class="row mb"><button class="btn sm" data-act="mes" data-arg="-1" aria-label="Anterior">${ic('voltar', 16)}</button><b class="min-200 centro">${fa.cal === 'dia' ? dataDe(ini).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Semana de ' + fmt(ini) + ' a ' + fmt(dias[6])}</b><button class="btn sm" data-act="mes" data-arg="1" aria-label="Próximo">${ic('avancar', 16)}</button><button class="btn sm" data-act="mes" data-arg="0">Hoje</button>${modos}</div>
      <div class="grid semana" style="--dias:${n}">${dias.map(s => `<div class="card" ${s === hojeIso() ? 'style="border-color:var(--ceu)"' : ''}><b>${dataDe(s).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' })}</b>
        ${(evs[s] || []).map(({ a, prev }) => `<div class="kcard topo-8 ${prev ? 'muted tracejado' : ''}" data-go="#/atividade/${a.id}"><div class="small">${prev ? 'prevista · ' : ''}${tag(a.tipo)}</div><div class="t">${esc(a.assunto)}</div><div class="small muted">${esc(nomeCondo(a.condoId))} · ${esc(nomeUser(a.responsavel))}</div></div>`).join('') || '<p class="small muted">Nada agendado.</p>'}</div>`).join('')}</div>`;
  }
  const base = hoje(); base.setDate(1); base.setMonth(base.getMonth() + fa.mes);
  const ini = new Date(base); ini.setDate(1 - ini.getDay());
  const fimMes = new Date(base.getFullYear(), base.getMonth() + 1, 0);
  const evs = {};
  const add = (dia, html) => (evs[dia] = evs[dia] || []).push(html);
  for (const a of L) {
    if (a.prazo) add(a.prazo, `<span class="ev ${atrasada(a) ? 'atr' : ''}" data-go="#/atividade/${a.id}" title="${esc(a.assunto)}">${esc(a.assunto)}</span>`);
    for (const p of previstas(a, iso(fimMes))) add(p, `<span class="ev prev" data-go="#/atividade/${a.id}" title="Prevista: ${esc(a.assunto)}">${ic('repetir', 12)} ${esc(a.assunto)}</span>`);
  }
  const dias = []; const d = new Date(ini);
  for (let i = 0; i < 42; i++) { const s = iso(d); dias.push(`<div class="d ${d.getMonth() !== base.getMonth() ? 'fora' : ''} ${s === hojeIso() ? 'hoje' : ''}"><span class="num" data-sem="${DIAS_SEMANA[d.getDay()]}">${d.getDate()}</span>${(evs[s] || []).join('')}</div>`); d.setDate(d.getDate() + 1); }
  return `<div class="row mb"><button class="btn sm" data-act="mes" data-arg="-1" aria-label="Anterior">${ic('voltar', 16)}</button><b class="min-160 centro">${base.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</b><button class="btn sm" data-act="mes" data-arg="1" aria-label="Próximo">${ic('avancar', 16)}</button><button class="btn sm" data-act="mes" data-arg="0">Hoje</button>
    <span class="small muted">Tracejado: ainda vai se repetir.</span>${modos}</div>
    <div class="cal">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(x => `<div class="h">${x}</div>`).join('')}${dias.join('')}</div>`;
}
acoes.mes = n => { const passo = { mes: 1, semana: 7, dia: 1 }[fa.cal]; if (fa.cal === 'mes') fa.mes = n === '0' ? 0 : fa.mes + Number(n); else fa.dia = n === '0' ? hojeIso() : somaDias(fa.dia || hojeIso(), Number(n) * passo); render(); };
acoes.calModo = m => { fa.cal = m; fa.dia = fa.dia || hojeIso(); render(); };
acoes.faDe = (_, el) => { fa.de = el.value; render(); };
acoes.faAte = (_, el) => { fa.ate = el.value; render(); };
acoes.salvarFiltro = () => formulario({ titulo: 'Salvar este filtro', campos: [{ k: 'nome', rotulo: 'Nome do filtro', obrig: true, dica: 'Ex.: Urgentes do Jardim' }], aoSalvar: d => { db.config.filtrosSalvos.push({ nome: d.nome, f: Object.fromEntries(Object.keys(FA_LIMPO).map(k => [k, fa[k]])) }); toast('Filtro salvo.'); } });
acoes.usarFiltro = (_, el) => { const f = db.config.filtrosSalvos[el.value]; if (!f) return; Object.assign(fa, FA_LIMPO, f.f); location.hash = '#/atividades/' + (fa.preset || ''); render(); };
acoes.viewAtiv = v => { db.ui.viewAtiv = v; salvar(); render(); };
acoes.faMais = () => { fa.mais = !fa.mais; render(); };
acoes.faLimpar = () => { Object.assign(fa, FA_LIMPO); if (location.hash === '#/atividades/') render(); else location.hash = '#/atividades/'; };
acoes.faTipo = t => { fa.tipo = t; render(); };
acoes.faStatus = (_, el) => { fa.status = el.value; render(); };
acoes.faPrioridade = (_, el) => { fa.prioridade = el.value; render(); };
acoes.faPreset = (_, el) => { location.hash = '#/atividades/' + el.value; };
acoes.statusLinha = (id, el) => { const v = el.value; if (v === 'Resolvido') el.value = ativ(id)?.status || v; mudarStatus(id, v); };
acoes.respLinha = (id, el) => { const a = ativ(id); a.responsavel = el.value; salvar(); if (el.value) disparar('Atividade atribuída', { resumo: `#${a.num} ${a.assunto} para ${nomeUser(el.value)}`, condoId: a.condoId, a }); toast('Responsável atualizado'); };
document.addEventListener('input', e => { if (e.target.id === 'busca') { fa.busca = e.target.value; clearTimeout(e.target._t); e.target._t = setTimeout(() => { const pos = e.target.selectionStart; render(); const b = $('#busca'); if (b) { b.focus(); b.setSelectionRange(pos, pos); } }, 250); } });

function mudarStatus(id, status) {
  const a = ativ(id); if (!a || a.status === status) return render();
  if (status === 'Resolvido') return finalizar(id);
  const reaberta = a.status === 'Resolvido';
  a.status = status; a.fechamento = '';
  a.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: `Status alterado para "${status}".`, publico: false });
  if (reaberta) disparar('Atividade reaberta', { resumo: `#${a.num} ${a.assunto}`, condoId: a.condoId, a });
  salvar(); render(); toast('Status: ' + status);
}
// fecha a atividade, dispara os avisos e devolve a próxima ocorrência, quando ela se repete
function concluir(a, solucao, publico = true) {
  a.status = 'Resolvido'; a.solucao = solucao; a.fechamento = hojeIso();
  a.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: 'Finalizada: ' + corrigir(solucao), publico });
  const resumo = `#${a.num} ${a.assunto} foi concluída`;
  disparar('Atividade finalizada', { resumo, condoId: a.condoId, a, semMorador: !ehPedido(a) });
  if (a.compartilhada) disparar('Atividade compartilhada finalizada', { resumo, condoId: a.condoId, a });
  if (a.tipo.startsWith('Manutenção')) disparar('Manutenção finalizada', { resumo, condoId: a.condoId, a });
  if (a.tipo === 'Obra') disparar('Obra finalizada', { resumo, condoId: a.condoId, a });
  const ck = checklist(a.checklistId); if (ck) return proximaOcorrencia(ck, a.prazo);
  const nova = proximaDaSerie(a);
  manutencaoFeita(a, nova);
  return nova;
}
// a ocorrência seguinte de uma série. Se já existe uma aberta (reabriu e fechou de novo), não cria outra
function proximaDaSerie(a) {
  const modelo = db.series[a.serieId];
  if (!modelo || modelo.recorrencia === 'Não se repete' || !a.prazo) return null;
  if (db.atividades.some(x => x.id !== a.id && x.serieId === a.serieId && aberta(x))) return null;
  const planejada = proxDaSerie(a.dataSerie || a.prazo, modelo.recorrencia, modelo.dia);
  const { dia, ...campos } = modelo;
  return criarAtividade({ ...campos, serieId: a.serieId, status: 'Pendente', solucao: '', fechamento: '', acompanhamentos: [], checklist: modelo.checklist.map(c => ({ ...c })),
    abertura: proxData(a.abertura || a.prazo, modelo.recorrencia), prazo: planejada, dataSerie: planejada });
}
function finalizar(id) {
  const a = ativ(id);
  if (a.checklist?.length) return finalizarChecklist(a);
  const fin = () => fotosDe(a, 'final'), c = condo(a.condoId) || {};
  abrirModal({ titulo: 'Finalizar atividade #' + a.num, corpo: `<p><b>${esc(a.assunto)}</b></p><label class="f"><span>O que foi feito (solução) *</span><textarea id="solucao"></textarea></label>
    <div class="f"><span>Anexos</span><div id="finAnexos">${anexosHtml(a, 'final', true)}</div><button type="button" class="btn sm" id="finAnexar">${ic('pasta', 16)} Anexar nota fiscal, comprovante ou foto</button></div>
    <label class="chk mt"><input type="checkbox" id="finAdm"> Mandar para a administradora por e-mail (nota fiscal e dados de pagamento)</label>
    <label class="f" id="finPagL" hidden><span>Dados de pagamento</span><textarea id="finPag" placeholder="Ex.: valor R$ 850,00 · PIX CNPJ 00.000.000/0001-00 · vencimento 26/12"></textarea></label>
    ${a.recorrencia !== 'Não se repete' ? `<p class="small muted">Esta atividade se repete (${a.recorrencia}). Ao finalizar, a próxima ocorrência é criada sozinha.</p>` : ''}`,
    rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn ok" id="btnFin">${ic('check', 17)} Finalizar</button>`,
    aoAbrir: bg => {
      const redesenhar = () => { const el = $('#finAnexos', bg); if (el) { el.innerHTML = anexosHtml(a, 'final', true); carregarFotos(el); } };
      $('#finAnexar').onclick = () => anexar(ref => { a['foto_' + ref.arquivoId] = { ...ref, item: 'final', em: new Date().toISOString() }; toast('Anexo guardado.'); setTimeout(redesenhar); });
      $('#finAdm').onchange = e => { $('#finPagL').hidden = !e.target.checked; };
      $('#btnFin').onclick = () => {
        const s = $('#solucao').value.trim(); if (!s) return toast('Me conta o que foi feito.');
        const adm = $('#finAdm').checked, pag = $('#finPag').value.trim();
        const nova = concluir(a, s);
        salvar(); fecharModal(); render();
        if (adm) return setTimeout(() => mandarAdmPagamento(a, pag), 60);
        insightsFinal(a, nova);
      };
    } });
}
// o e-mail ao setor financeiro da administradora, com a solução, o fornecedor, os dados de pagamento e os anexos para juntar
function mandarAdmPagamento(a, pag) {
  const c = condo(a.condoId), S = (c.setores || []).filter(s => /financ/.test(semAcento(`${s.cargo} ${s.nome || ''}`)) && s.email), F = fotosDe(a, 'final');
  const texto = ['Olá!', `Finalizamos a atividade #${a.num} do ${c.nome}: ${a.assunto}.`, `O que foi feito: ${a.solucao}`, a.fornecedorId && `Fornecedor: ${nomeForn(a.fornecedorId)}.`,
    pag && `Dados de pagamento:\n${pag}`, F.length && `Anexos: ${F.map(f => f.arquivo || 'arquivo').join(', ')}.`, db.usuarios.find(u => u.id === db.ui.userId)?.nome].filter(Boolean).join('\n\n');
  janelaEmail({ titulo: 'Mandar para a administradora', assunto: `${c.nome} · #${a.num} ${a.assunto} · nota fiscal e pagamento`, texto,
    rodapeTexto: F.length ? 'O e-mail abre pronto. Junte os anexos: eles estão guardados na atividade.' : 'O e-mail abre pronto. Falta só você tocar em enviar.',
    para: [{ rotulo: 'Financeiro da administradora', valor: S.flatMap(s => listaDeEmails(s.email)).join(', '), nota: S.length ? `Está na ficha do prédio (${S.map(s => s.cargo).join(', ')}).` : 'Ainda não tenho. Escreva uma vez e eu guardo na ficha do prédio.',
      guardar: L => { (c.setores = c.setores || []).push({ id: uid('x'), cargo: 'Financeiro', nome: '', email: L, telefone: '', acesso: 'Interno' }); } }],
    aoMandar: () => { a.mandadaAdm = new Date().toISOString(); a.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: 'Mandei a nota fiscal e os dados de pagamento para a administradora.', publico: false }); salvar(); render(); } });
}

// o que a Sindi tira de uma atividade que acabou de ser resolvida
function insightsFinal(a, nova) {
  const dias = Math.max(0, Math.round((dataDe(a.fechamento) - dataDe(a.abertura)) / 86400000));
  const iguais = db.atividades.filter(x => x.id !== a.id && x.status === 'Resolvido' && x.categoria === a.categoria && x.fechamento);
  const media = tmr(iguais);
  const repetidas = db.atividades.filter(x => x.id !== a.id && x.condoId === a.condoId && x.categoria === a.categoria && diasAte(x.abertura) >= -90 && !x.checklistId && !(a.serieId && x.serieId === a.serieId)).length;
  const noPrazo = !a.prazo || a.fechamento <= a.prazo;
  abrirModal({ titulo: 'Resolvido', corpo: `<div class="row"><img src="img/sindi-resolvido.png" alt="Sindi comemorando" class="alto-110"><div class="cresce">
    <p><b>#${a.num} ${esc(a.assunto)}</b> foi resolvida em <b>${dias} dia(s)</b>${iguais.length ? `, ${dias <= media ? 'mais rápido que' : 'acima da'} média de ${media} dia(s) em ${esc(a.categoria)}` : ''}.</p>
    <ul class="lista-predinho"><li>${noPrazo ? 'Dentro do prazo.' : 'Passou do prazo de ' + fmt(a.prazo) + '.'}</li>
      ${repetidas >= 2 ? `<li>Já são ${repetidas + 1} atividades de ${esc(a.categoria)} neste condomínio em 90 dias. Vale olhar a causa ou o inventário.</li>` : ''}
      ${a.fornecedorId ? `<li>Fornecedor: ${esc(nomeForn(a.fornecedorId))}. Que tal registrar a avaliação dele em Fornecedores?</li>` : ''}
      ${nova ? `<li>Já agendei a próxima ocorrência para ${fmt(nova.prazo)} (#${nova.num}).</li>` : ''}</ul></div></div>`,
    rodape: `<button class="btn pri" data-fechar>Fechar</button>` });
}

// ================= FICHA DA ATIVIDADE =================
const CHECKLISTS = {
  'salao|festa|churrasq': ['Mesas', 'Cadeiras', 'Churrasqueira, grelha e utensílios', 'Geladeira', 'Freezer', 'Fogão', 'Pia e bancada', 'Iluminação', 'Ventiladores', 'Banheiros', 'Piso e paredes', 'Portas e fechaduras', 'Limpeza geral'],
  'portaria': ['Interfone funcionando', 'Câmeras gravando', 'Livro de ocorrências em dia', 'Controle de acesso de visitantes', 'Iluminação externa'],
  'piscina': ['Água limpa e tratada (pH e cloro)', 'Bordas e piso sem risco de queda', 'Placas de regras visíveis', 'Ralo com proteção', 'Chuveiros funcionando'],
  'garagem': ['Iluminação', 'Sinalização das vagas', 'Portão automático', 'Extintores', 'Sem infiltrações ou vazamentos'],
  'avcb|incendio': ['Extintores na validade', 'Hidrantes e mangueiras', 'Iluminação de emergência', 'Rotas de fuga desobstruídas', 'Alarme de incêndio testado', 'Sinalização de saída'],
};
function gerarChecklist(a) {
  const t = semAcento(a.assunto + ' ' + a.descricao);
  const k = Object.keys(CHECKLISTS).find(k => new RegExp(k).test(t));
  return (k ? CHECKLISTS[k] : ['Estado geral de conservação', 'Limpeza', 'Iluminação', 'Itens de segurança', 'Sinais de infiltração ou rachaduras']).map(texto => ({ texto, ok: false }));
}
rotas.atividade = id => {
  const a = ativ(id); if (!a) return `<p>Atividade não encontrada. <a href="#/atividades">Voltar</a></p>`;
  const orcs = db.orcamentos.filter(o => o.atividadeId === a.id);
  const info = (t, v) => `<div><b>${t}</b>${v}</div>`;
  return `<div class="row no-print"><button class="btn sm" data-go="#/atividades">← Atividades</button><span class="spacer"></span>
    <button class="btn sm" data-act="editarAtiv" data-arg="${a.id}">Editar</button>${menuMais([`<button data-act="compartilharAtiv" data-arg="${a.id}">${a.compartilhada ? 'Parar de compartilhar' : 'Compartilhar com condôminos'}</button>`, `<button data-act="emailForn" data-arg="${a.id}">E-mail ao fornecedor</button>`, `<button data-go="#/atividade-pdf/${a.id}">Gerar relatório</button>`, `<button data-act="duplicarAtiv" data-arg="${a.id}">Duplicar</button>`, botaoHistorico('atividades', a.id), `<button data-act="excluirAtiv" data-arg="${a.id}">Excluir</button>`], 'sm')}</div>
  <div class="mt"><div class="etiqueta">#${a.num} · ${esc(nomeCondo(a.condoId))}</div><h1>${esc(a.assunto)}</h1><div class="row"><select class="tag sel-tag ${corStatus(a.status)}" data-chg="statusLinha" data-arg="${a.id}" aria-label="Situação da atividade">${STATUS.map(s => `<option ${s === a.status ? 'selected' : ''}>${s}</option>`).join('')}</select>${atrasada(a) ? tag(`Atrasada, venceu ${faltam(a.prazo)}`, 'vermelho') : aberta(a) && a.prazo ? tag(`Vence ${faltam(a.prazo)}`) : ''}</div></div>
  <div class="grid mt tres-dois ficha-ativ">
    <div>
      ${cartaoPedido(a)}
      <div class="card">
        <div class="row mb">${tag(a.tipo)}${tag(a.prioridade, corPrio(a.prioridade))}${a.compartilhada ? tag('Compartilhada com condôminos', 'verde') : ''}</div>
        <div class="info">${info('Categoria', esc(a.categoria || '—'))}${info('Origem', esc(a.origem))}${info('Responsável', esc(nomeUser(a.responsavel)))}
          ${info('Fornecedor', esc(nomeForn(a.fornecedorId)))}${info('Aberta em', fmt(a.abertura))}${info('Prazo', `<span class="${atrasada(a) ? 'tag vermelho' : ''}">${fmt(a.prazo)}</span>`)}
          ${info('Repetição', checklist(a.checklistId) ? esc(quandoRepete(checklist(a.checklistId))) : esc(a.recorrencia) + (a.serieId ? ' · série' : ''))}${info('Concluída em', fmt(a.fechamento))}${a.anexos?.length ? info('Anexos', a.anexos.map(esc).join(', ')) : ''}
          ${info('Grupo', esc(grupoDe(a.categoria)))}${info('Solicitante', a.solicitante === 'Morador' ? (a.morador ? `${esc(a.morador.nome)} · unidade ${esc(a.morador.unidade)}` : 'Morador') : 'Equipe')}${info('Compartilhada', a.compartilhada ? 'Sim, com os condôminos' : `Não <a href="#" data-act="compartilharAtiv" data-arg="${a.id}">compartilhar</a>`)}</div>
        <h3 class="mt">Descrição</h3><p class="quebra-linhas">${esc(a.descricao) || '<span class="muted">Sem descrição.</span>'}</p>
        ${cartaoFotos(a)}
        ${a.solucao ? `<h3>Solução</h3><p>${esc(a.solucao)}</p>` : ''}
      </div>
      ${cartaoOrigem(a)}${cartaoVisita(a)}
      ${a.tipo === 'Vistoria' || a.checklist?.length ? cartaoChecklist(a) : ''}
      ${orcs.map(cartaoOrcamento).join('')}
      <div class="card mt"><h3>Acompanhamentos (${a.acompanhamentos.length})</h3>
        <div class="timeline">${a.acompanhamentos.map((c, i) => `<div class="it ${c.publico ? '' : 'int'}"><div class="small muted">${fmt(c.data)} · ${esc(nomeUser(c.autor))} · ${c.publico ? 'público' : 'interno'}</div>${esc(c.texto)}${linhaDoAviso(a, c, i)}</div>`).reverse().join('') || '<p class="muted">Nenhum acompanhamento ainda.</p>'}</div>
        <textarea id="novoAcomp" aria-label="Novo acompanhamento" placeholder="Escreva um acompanhamento…" class="mt"></textarea>${camposDoAviso()}
        <div class="row mt"><label class="chk"><input type="checkbox" id="acompPub" ${db.config.acompPublicos ? 'checked' : ''}> Visível para os condôminos</label><span class="spacer"></span><button class="btn pri" data-act="addAcomp" data-arg="${a.id}">Adicionar acompanhamento</button></div>
      </div>
    </div>
    <div>
      <div class="acao-principal">${a.status === 'Resolvido' ? `<button class="btn largura-cheia" data-act="reabrir" data-arg="${a.id}">${ic('desfazer', 16)} Reabrir atividade</button>` : `<button class="btn ok largura-cheia botao-alto" data-act="finalizarAtiv" data-arg="${a.id}">${ic('check', 18)} Finalizar</button>`}</div>
      ${aberta(a) ? cartaoProximoPasso(a) : ''}
      <div class="card mt"><div class="row"><h3 class="cresce">Orçamentos</h3><button class="btn sm ia" data-act="novoOrcDeAtiv" data-arg="${a.id}">+ Criar orçamento</button></div>
        <p class="muted small acima-6">${orcs.length ? `${conta(orcs.length, 'orçamento', 'orçamentos')} na ficha desta atividade.` : 'Nenhum orçamento. Ao criar, ele fica aqui na atividade.'}</p></div>
    </div>
  </div>`;
};
// o próximo passo: atrasada e sem ele, a Sindi pede (com um novo prazo, se for o caso)
const cartaoProximoPasso = a => { const pede = atrasada(a) && !a.proximoPasso;
  return `<div class="card mt ${pede ? 'chama' : ''}"><label class="f"><span>${pede ? 'Está atrasada. Qual é o próximo passo?' : 'Próximo passo'}</span><input id="proxPasso" value="${esc(a.proximoPasso || '')}" placeholder="Ex.: cobrar o fornecedor na segunda"></label>
    ${atrasada(a) ? `<label class="f"><span>Novo prazo (se mudou)</span><input type="date" id="proxPrazo"></label>` : ''}<button class="btn sm" data-act="guardarProxPasso" data-arg="${a.id}">Guardar</button></div>`; };
acoes.guardarProxPasso = id => { const a = ativ(id), t = $('#proxPasso').value.trim(), p = $('#proxPrazo')?.value || '';
  if (!t && !p) return toast('Escreva o próximo passo primeiro.');
  if (t) a.proximoPasso = t;
  if (p && p !== a.prazo) { a.acompanhamentos.push({ data: hojeIso(), autor: db.ui.userId, texto: `Prazo mudou de ${fmt(a.prazo)} para ${fmt(p)}.${t ? ' Próximo passo: ' + t : ''}`, publico: false }); a.prazo = p; if (a.serieId) a.dataSerie = p; }
  salvar(); render(); toast('Pronto, guardei.'); };
acoes.finalizarAtiv = id => finalizar(id);
acoes.reabrir = id => mudarStatus(id, 'Pendente');
acoes.addAcomp = id => {
  const t = $('#novoAcomp').value.trim(); if (!t) return toast('Escreva o acompanhamento primeiro.');
  const aviso = avisoMarcado(); if (aviso === false) return;
  const a = ativ(id), c = { data: hojeIso(), autor: db.ui.userId, texto: corrigir(t), publico: $('#acompPub').checked, ...(aviso ? { aviso } : {}) };
  a.acompanhamentos.push(c); salvar(); render();
  if (aviso && aviso.quando <= hojeIso()) acoes.mandarAviso(`${id}|${a.acompanhamentos.length - 1}`);
  else if (aviso) toast(`Anotei. No dia ${fmt(aviso.quando)}, o aviso aparece no seu Meu dia.`);
};
acoes.vincularMorador = id => { const a = ativ(id); formulario({ titulo: 'Vincular morador', campos: [{ k: 'nome', rotulo: 'Nome do morador', obrig: true }, { k: 'unidade', rotulo: 'Unidade', obrig: true }, { k: 'contato', rotulo: 'WhatsApp ou e-mail' }], valores: a.morador || {}, aoSalvar: d => { a.morador = d; a.solicitante = 'Morador'; } }); };
acoes.editarAtiv = id => {
  const a = ativ(id);
  const aplicar = (d, serie) => { const mudouResp = d.responsavel && d.responsavel !== a.responsavel, mudouPrazo = d.prazo && d.prazo !== a.prazo; Object.assign(a, d);
    if (mudouPrazo && !a.checklistId) a.dataSerie = a.prazo; // data escolhida à mão: a série passa a contar dela
    if (a.prazo && !a.checklistId) a.prazo = prazoUtil(a.prazo);
    if (a.serieId) { if (serie) { if (a.recorrencia === 'Não se repete') delete db.series[a.serieId]; else db.series[a.serieId] = modeloSerie(a); } }
    else if (a.recorrencia !== 'Não se repete') { a.serieId = a.id; db.series[a.id] = modeloSerie(a); }
    if (mudouResp) disparar('Atividade atribuída', { resumo: `#${a.num} ${a.assunto} para ${nomeUser(a.responsavel)}`, condoId: a.condoId, a }); };
  formulario({ titulo: 'Editar atividade #' + a.num, campos: a.checklistId ? CAMPOS_ATIV.filter(f => f.k !== 'recorrencia') : CAMPOS_ATIV, valores: a, largo: true, textoSalvar: a.serieId ? 'Continuar' : 'Salvar', aoSalvar: d => {
    if (!a.serieId) return aplicar(d, false);
    setTimeout(() => abrirModal({ titulo: 'Esta atividade faz parte de uma série', corpo: `<p>A mudança vale só para esta ocorrência ou para a série inteira, incluindo as próximas?</p>`,
      rodape: `<button class="btn" id="btnSo">Só esta ocorrência</button><button class="btn pri" id="btnSerie">A série inteira</button>`,
      aoAbrir: () => { $('#btnSo').onclick = () => { aplicar(d, false); salvar(); fecharModal(); render(); toast('Alterei só esta ocorrência.'); }; $('#btnSerie').onclick = () => { aplicar(d, true); salvar(); fecharModal(); render(); toast('Alterei a série inteira.'); }; } }));
  } });
};
acoes.duplicarAtiv = id => { const a = ativ(id), semRespostas = Object.fromEntries(Object.entries(a).filter(([k]) => !/^(ck|foto)_/.test(k)));
  const n = criarAtividade({ ...semRespostas, id: undefined, num: undefined, serieId: undefined, checklistId: undefined, veioDe: undefined, checklist: a.checklist?.map(c => ({ ...c, ok: false })), status: 'Pendente', acompanhamentos: [], solucao: '', fechamento: '', abertura: hojeIso() }); salvar(); location.hash = '#/atividade/' + n.id; toast('Duplicada como #' + n.num); };
acoes.compartilharAtiv = id => { const a = ativ(id); a.compartilhada = !a.compartilhada; salvar(); render(); };
acoes.emailForn = id => { const a = ativ(id); const f = forn(a.fornecedorId); if (!f) return toast('Defina um fornecedor na atividade.'); location.href = `mailto:${f.email}?subject=${encodeURIComponent(`${nomeCondo(a.condoId)} · #${a.num} ${a.assunto}`)}&body=${encodeURIComponent(`Olá, ${f.contato || f.nome}!\n\n${a.descricao || a.assunto}\n\nPrazo: ${fmt(a.prazo)}\n\nObrigado,\n${db.empresa.nome}`)}`; };
// excluir não pede confirmação: vai para a lixeira e o aviso traz o "Desfazer".
// Numa série que se repete, pergunta antes: só esta (a próxima fica agendada) ou a série toda
acoes.excluirAtiv = id => {
  const a = ativ(id), serie = aberta(a) && !a.checklistId && db.series[a.serieId];
  if (!serie) return excluirAtividade(a, false);
  abrirModal({ titulo: 'Esta atividade se repete', corpo: `<p>Tirar só esta ocorrência ou parar a repetição de <b>${esc(a.assunto)}</b>?</p><p class="small muted">Com "Só esta", a próxima fica agendada para ${fmt(ajusteFimDeSemana(proxDaSerie(a.dataSerie || a.prazo, serie.recorrencia, serie.dia) || a.prazo))}.</p>`,
    rodape: '<button class="btn" id="btnSoEsta">Só esta</button><button class="btn pri" id="btnSerieToda">A série toda</button>',
    aoAbrir: () => { $('#btnSoEsta').onclick = () => { fecharModal(); excluirAtividade(a, false); }; $('#btnSerieToda').onclick = () => { fecharModal(); excluirAtividade(a, true); }; } });
};
function excluirAtividade(a, pararSerie) {
  db.atividades = db.atividades.filter(x => x.id !== a.id); db.lixeira.unshift({ item: a, quando: hojeIso(), por: db.ui.userId });
  const ck = aberta(a) && checklist(a.checklistId), modelo = pararSerie && db.series[a.serieId];
  if (modelo) delete db.series[a.serieId];
  // tirar um dia da agenda não para a série: a próxima entra no lugar
  const seguinte = ck ? (!ultimaAberta(ck) ? proximaOcorrencia(ck, a.prazo) : null) : aberta(a) && !pararSerie ? proximaDaSerie(a) : null;
  salvar(); location.hash = '#/atividades';
  toast(pararSerie ? `#${a.num} foi para a lixeira, e a repetição parou.` : seguinte && !ck ? `#${a.num} foi para a lixeira. A próxima ficou para ${fmt(seguinte.prazo)}.` : `#${a.num} foi para a lixeira.`, { desfazer: () => {
    db.lixeira = db.lixeira.filter(l => l.item.id !== a.id); if (seguinte) db.atividades = db.atividades.filter(x => x.id !== seguinte.id);
    if (modelo) db.series[a.serieId] = modelo;
    db.atividades.unshift(a); location.hash = '#/atividade/' + a.id; } });
}
acoes.lixeira = () => abrirModal({ titulo: 'Lixeira', largo: true, corpo: (db.lixeira.length ? '<p class="small muted sem-margem-topo">O que vem para cá fica 90 dias. Depois, sai de vez.</p>' : '') + (db.lixeira.length ? db.lixeira.map((l, i) => `<div class="row linha-ajuste"><div class="cresce"><b>#${l.item.num} ${esc(l.item.assunto)}</b><div class="small muted">${esc(nomeCondo(l.item.condoId))} · excluída em ${fmt(l.quando)} por ${esc(nomeUser(l.por))}</div></div><button class="btn sm" data-act="restaurar" data-arg="${i}">Restaurar</button></div>`).join('') : '<p class="muted">A lixeira está vazia.</p>') });
acoes.restaurar = i => { const [l] = db.lixeira.splice(Number(i), 1); db.atividades.unshift(l.item); salvar(); fecharModal(); render(); toast('Pode deixar. Restaurei com anexos e acompanhamentos.'); };
acoes.manualAtiv = () => abrirModal({ titulo: 'Manual do módulo de Atividades', largo: true, corpo: `
  <p>Chamados, manutenções, obras e vistorias vivem num lugar só. Os botões de tipo recortam a lista com um clique. Em <b>Filtros</b> ficam as datas e os filtros salvos.</p>
  <h3>As quatro visões</h3><ul><li><b>Lista:</b> troque a situação e o responsável direto na linha.</li><li><b>Prioridade:</b> do urgente ao baixo.</li><li><b>Calendário:</b> por mês, semana ou dia; as recorrentes já aparecem previstas (tracejado).</li><li><b>Kanban:</b> arraste o cartão entre as colunas para mudar o status.</li></ul>
  <h3>Cadastro com a Sindi</h3><p>Descreva ou fale o problema. A Sindi sugere tipo, categoria, prioridade, prazo e fornecedor, e você revisa. Escreva "resolver em 3 dias" para definir o prazo.</p>
  <h3>Regras de agenda</h3><ul><li>Prazo no sábado vai para sexta; no domingo, para segunda. Os <a href="#/checklists" data-fechar>checklists</a> são a exceção: ficam no dia escolhido.</li><li>Ao finalizar uma atividade recorrente, a próxima ocorrência é criada sozinha. Ao editar, você escolhe se muda só esta ocorrência ou a série inteira.</li></ul>
  <h3>Mensagens automáticas</h3><p>Criar, atribuir, finalizar e reabrir atividades dispara os gatilhos ligados em <a href="#/gatilhos">Mensagens automáticas</a>.</p>` });
acoes.relatorioAtiv = () => {
  const cols = [['num', 'Nº'], ['condo', 'Condomínio'], ['assunto', 'Assunto'], ['descricao', 'Descrição'], ['status', 'Situação'], ['tipo', 'Tipo'], ['prioridade', 'Prioridade'], ['abertura', 'Cadastrado em'], ['prazo', 'Prazo'], ['fechamento', 'Resolução'], ['solucao', 'Solução'], ['resp', 'Responsável'], ['forn', 'Fornecedor'], ['categoria', 'Categoria']];
  const L = filtrarAtividades();
  const MODELOS = { Completo: cols.map(c => c[0]), Resumo: ['num', 'condo', 'assunto', 'status', 'prazo', 'resp'], 'Para o conselho': ['condo', 'assunto', 'tipo', 'status', 'abertura', 'fechamento', 'solucao', 'forn'], Manutenções: ['num', 'condo', 'assunto', 'categoria', 'prazo', 'fechamento', 'forn'] };
  const meus = db.config.relatoriosSalvos;
  abrirModal({ titulo: 'Relatório de atividades', largo: true, corpo: `<p><b>${L.length}</b> atividades serão exportadas, com os filtros aplicados na lista.</p>
    <div class="row mb"><span class="small muted">Modelos:</span>${Object.keys(MODELOS).map(m => `<button class="btn sm relModelo" data-cols="${MODELOS[m].join(',')}">${m}</button>`).join('')}
      ${meus.length ? `<span class="small muted">Meus relatórios:</span>${meus.map(m => `<button class="btn sm relModelo" data-cols="${m.cols.join(',')}" data-fmt="${m.fmt}">${esc(m.nome)}</button>`).join('')}` : ''}</div>
    <label class="f"><span>Formato</span><select id="relFmt"><option value="xls">Excel (.${HOSPEDADO ? 'csv' : 'xls'})</option><option value="csv">CSV</option><option value="doc">Word (.${HOSPEDADO ? 'html' : 'doc'})</option><option value="print" ${HOSPEDADO ? 'hidden' : ''}>PDF (imprimir)</option><option value="json">JSON</option></select></label>
    <div class="grid g3">${cols.map(([k, t]) => `<label class="chk"><input type="checkbox" class="relCol" value="${k}" checked> ${t}</label>`).join('')}</div>
    <div class="row mt"><input id="relNome" aria-label="Nome do relatório" placeholder="Nome para salvar em Meus relatórios (opcional)" class="max-360"></div>`,
    rodape: `<button class="btn" data-fechar>Cancelar</button><button class="btn pri" id="btnRel">Gerar</button>`,
    aoAbrir: () => {
      $$('.relModelo').forEach(b => b.onclick = () => { const c = b.dataset.cols.split(','); $$('.relCol').forEach(x => x.checked = c.includes(x.value)); if (b.dataset.fmt) $('#relFmt').value = b.dataset.fmt; });
      $('#btnRel').onclick = () => {
      const sel = $$('.relCol').filter(c => c.checked).map(c => c.value);
      const val = (a, k) => ({ condo: nomeCondo(a.condoId), resp: nomeUser(a.responsavel), forn: nomeForn(a.fornecedorId), abertura: fmt(a.abertura), prazo: fmt(a.prazo), fechamento: fmt(a.fechamento) }[k] ?? a[k]);
      const f = $('#relFmt').value; const nome = $('#relNome').value.trim();
      if (nome) db.config.relatoriosSalvos.push({ nome, cols: sel, fmt: f });
      const cab = sel.map(k => cols.find(c => c[0] === k)[1]);
      const htmlTabela = `<table border="1" cellpadding="4" style="border-collapse:collapse;font-family:Arial;font-size:11px"><tr>${cab.map(c => `<th style="background:#8FB3D1">${esc(c)}</th>`).join('')}</tr>${L.map(a => `<tr>${sel.map(k => `<td>${esc(semFormula(val(a, k)))}</td>`).join('')}</tr>`).join('')}</table>`;
      const doc = t => `<html><head><meta charset="utf-8"></head><body><h2>Relatório de atividades · ${fmt(hojeIso())}</h2>${t}</body></html>`;
      // hospedada no Claude só saem formatos abertos: Excel vira .csv e Word vira .html (os dois abrem direto)
      if (f === 'xls') HOSPEDADO ? baixar('atividades.csv', csv([cab, ...L.map(a => sel.map(k => val(a, k)))]), 'text/csv') : baixar('atividades.xls', doc(htmlTabela), 'application/vnd.ms-excel');
      if (f === 'doc') HOSPEDADO ? baixar('atividades.html', doc(htmlTabela), 'text/html') : baixar('atividades.doc', doc(htmlTabela), 'application/msword');
      if (f === 'csv') baixar('atividades.csv', csv([cab, ...L.map(a => sel.map(k => val(a, k)))]), 'text/csv');
      if (f === 'json') baixar('atividades.json', JSON.stringify(L.map(a => Object.fromEntries(sel.map(k => [k, val(a, k)]))), null, 2), 'application/json');
      if (f === 'print') { salvar(); fecharModal(); imprimirTabela(`<h2>Relatório de atividades · ${fmt(hojeIso())}</h2>${htmlTabela.replace('font-family:Arial;', '')}`); return; }
      salvar(); fecharModal(); toast(nome ? 'Relatório gerado e salvo em Meus relatórios.' : 'Relatório gerado.');
    }; } });
};

// ================= ESTATÍSTICAS =================
rotas.estatisticas = () => {
  const L = doCondo(db.atividades);
  const res = L.filter(a => a.status === 'Resolvido');
  const meses = [...Array(6)].map((_, i) => { const d = hoje(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return iso(d).slice(0, 7); });
  return `<div class="row"><button class="btn sm" data-go="#/atividades">← Atividades</button></div><h1 class="mt">Estatísticas de atividades</h1><p class="sub">${L.length} atividades · ${res.length} resolvidas</p>
  <div class="grid g2">
    <div class="card"><h3>Quem mais resolveu</h3>${barras(contar(res, a => nomeUser(a.responsavel)))}</div>
    <div class="card"><h3>Atividades por condomínio</h3>${barras(contar(L, a => nomeCondo(a.condoId)))}</div>
    <div class="card"><h3>Atividades por categoria</h3>${barras(contar(L, a => a.categoria))}</div>
    <div class="card"><h3>Volume mensal (abertas no mês)</h3>${barras(meses.map(m => [m.split('-').reverse().join('/'), L.filter(a => (a.abertura || '').startsWith(m)).length]))}</div>
  </div>`;
};
