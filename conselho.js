// Espaço do conselho: cada conselheiro abre o próprio link, sem senha, e vê só o que o síndico mandou.
//
// db.conselheiros: quem é, de qual prédio e a chave do link. Tirar a pessoa daqui desliga o link na hora.
// db.consultas: o que foi mandado. O conteúdo é uma cópia do dia do envio: o que mudar depois não muda
// o que o conselho leu. As respostas ficam em voto_<conselheiro>, gravadas pelo banco (banco/008).
// A página que o conselheiro abre é conselho.html (conselho-pagina.js), que também usa este arquivo.
const membrosDe = cid => db.conselheiros.filter(m => m.condoId === cid);
const consulta = id => db.consultas.find(q => q.id === id);
const consultasDe = cid => db.consultas.filter(q => q.condoId === cid).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
const votosDe = q => Object.keys(q).filter(k => k.startsWith('voto_')).map(k => ({ id: k.slice(5), ...q[k] })).sort((a, b) => a.em.localeCompare(b.em));
// quem saiu do conselho depois de responder continua contando nesta consulta
function placar(q) {
  const V = votosDe(q), total = new Set([...membrosDe(q.condoId).map(m => m.id), ...V.map(v => v.id)]).size, sim = V.filter(v => v.voto === 'Aprovo').length, nao = V.filter(v => v.voto === 'Não aprovo').length;
  return { V, total, sim, nao, aprovou: sim > total / 2, recusou: nao > 0 && nao >= total / 2,
    texto: q.tipo === 'resumo' ? `${V.length} de ${total} ${V.length === 1 ? 'leu' : 'leram'}` : !V.length ? 'ninguém respondeu ainda' : `${V.length} de ${total} ${V.length === 1 ? 'respondeu' : 'responderam'}: ${[sim && conta(sim, 'aprova', 'aprovam'), nao && conta(nao, 'não aprova', 'não aprovam')].filter(Boolean).join(' e ')}` };
}
// acompanha os checklists do prédio: quem tem Sim no cadastro, ou é subsíndico e ninguém disse o contrário (banco/010 faz a mesma conta)
const ehSub = funcao => /sub[- ]?sindic/.test(semAcento(funcao));
const acompanha = m => (m.checklists || (ehSub(m.funcao) ? 'Sim' : 'Não')) === 'Sim';
const linkConselho = m => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}conselho.html#${chaveDe(m)}`;
const chaveNova = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(30)))).replace(/\+/g, '-').replace(/\//g, '_');
// A chave dos links do conselho e da portaria: no banco fica só o resumo dela (chaveSha). A chave inteira fica
// na memória desta página, para mandar o link logo depois de criar. Na demonstração, sem banco, ela fica no registro.
const chavesNovas = {};
const resumoDaChave = async k => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)))].map(b => b.toString(16).padStart(2, '0')).join('');
const noBanco = () => typeof COMPARTILHADO !== 'undefined' && COMPARTILHADO;
function darChave(colecao, x) {
  const k = chaveNova(); chavesNovas[x.id] = k; delete x.chaveSha;
  if (noBanco()) delete x.chave; else x.chave = k;
  resumoDaChave(k).then(s => { const y = db[colecao].find(z => z.id === x.id); if (y && chavesNovas[x.id] === k) { y.chaveSha = s; salvar(); } });
}
const chaveDe = x => chavesNovas[x.id] || x.chave || '';
// os links de antes guardavam a chave inteira: no banco passa a ficar só o resumo, e o link continua abrindo
function resumirChavesAntigas() {
  if (!noBanco()) return;
  for (const colecao of ['conselheiros', 'terceiros']) for (const x of db[colecao] || []) if (x.chave) {
    const k = x.chave; resumoDaChave(k).then(s => { const y = db[colecao].find(z => z.id === x.id); if (y && y.chave === k) { y.chaveSha = s; delete y.chave; salvar(); } });
  }
}
// sem a chave na memória, mandar o link de novo é fazer um novo
function semChaveGuardada(colecao, x, mandar) {
  confirmar(`Por segurança, eu não guardo o link de ${x.nome} depois de mandar. Faço um novo? O anterior para de abrir.`, () => { darChave(colecao, x); setTimeout(mandar, 60); }, 'Fazer um link novo');
}

// ---------- a folha: o mesmo desenho aqui e na página do conselheiro ----------
function folhaDoConselho(q) {
  const x = q.conteudo;
  if (q.tipo === 'orcamento') return `${x.texto ? `<p class="quebra-linhas">${esc(x.texto)}</p>` : ''}
    <div class="card chama mb"><div class="etiqueta">O síndico indica</div><b style="font-size:19px">${esc(x.indicada.nome)}</b><div style="font-size:24px">${brl(x.indicada.valor)}</div>${x.indicada.obs ? `<p class="small" style="margin:6px 0 0">${esc(x.indicada.obs)}</p>` : ''}</div>
    ${x.outras.length ? `<section class="card mb"><h3>As outras propostas</h3>${x.outras.map(p => `<div class="fileira row"><div><b>${esc(p.nome)}</b>${p.obs ? `<div class="small muted">${esc(p.obs)}</div>` : ''}</div><span class="nq">${brl(p.valor)}</span></div>`).join('')}</section>` : '<p class="small muted">Só esta proposta foi recebida.</p>'}`;
  return `<p class="sub">${esc(x.frase)}</p><div class="grid g4 numeros mb">${x.numeros.map(([v, t]) => `<div class="card"><b>${esc(v)}</b><div class="muted">${esc(t)}</div></div>`).join('')}</div>
    ${x.recado ? `<div class="card mb"><h3>Recado do síndico</h3><p class="quebra-linhas sem-margem">${esc(x.recado)}</p></div>` : ''}
    ${x.partes.map(p => `<section class="card mb parte"><h3>${esc(p.t)}</h3>${p.linhas.map(l => `<div class="fileira row"><div><b>${esc(l.t)}</b>${l.d ? `<div class="small muted">${esc(l.d)}</div>` : ''}</div>${l.cor ? tag(l.lado, l.cor) : `<span class="nq">${esc(l.lado)}</span>`}</div>`).join('') || `<p class="muted sem-margem">${esc(p.vazio)}</p>`}${p.pe ? `<p class="total">${esc(p.pe)}</p>` : ''}</section>`).join('')}
    <p class="small muted">${esc(x.rodape)}</p>`;
}
const horaDoVoto = s => `${fmt(iso(s)).slice(0, 5)} às ${new Date(s).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
const respostasDoConselho = V => V.map(v => `<div class="fileira"><b>${esc(v.nome)}</b> ${tag(v.voto, v.voto === 'Não aprovo' ? 'laranja' : 'verde')} <span class="small muted">${horaDoVoto(v.em)}</span>${v.comentario ? `<div class="small quebra-linhas">${esc(v.comentario)}</div>` : ''}</div>`).join('');

// ---------- a tela da equipe ----------
rotas.conselho = cid => {
  const c = condo(cid) || condo(db.ui.condo) || db.condominios[0]; if (!c) return '<h1>Conselho</h1><p class="sub">Cadastre um condomínio para começar.</p>';
  const M = membrosDe(c.id), Q = consultasDe(c.id), nomes = new Set(M.map(m => semAcento(m.nome))), sug = (c.corpo || []).filter(x => x.nome && !nomes.has(semAcento(x.nome)));
  return `<div class="row"><div><h1>Conselho</h1><p class="sub">Cada conselheiro abre o próprio link, sem senha. Vê só o que você mandar e, se você deixar, os checklists do prédio.</p></div><span class="spacer"></span><select data-chg="conselhoDe" aria-label="Condomínio" style="width:auto;max-width:100%">${db.condominios.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
  <section class="card mb"><h3>Quem é do conselho</h3>
    ${M.map(m => `<div class="fileira row"><div><b>${esc(m.nome)}</b>${m.funcao || acompanha(m) ? `<div class="small muted">${[esc(m.funcao), acompanha(m) && 'acompanha os checklists'].filter(Boolean).join(' · ')}</div>` : ''}</div><button class="btn sm" data-act="convidar" data-arg="${m.id}">Mandar o link</button>${menuMais([`<button data-act="editMembro" data-arg="${m.id}">Editar</button>`, `<button data-act="trocarLinkMembro" data-arg="${m.id}">Trocar o link</button>`, `<button data-act="tirarMembro" data-arg="${m.id}">Tirar do conselho</button>`], 'sm')}</div>`).join('') || '<p class="muted">Ninguém ainda. Coloque a primeira pessoa e mande o link para ela.</p>'}
    <div class="row mt">${sug.map(x => `<button class="btn sm" data-act="novoMembro" data-arg="${c.id}|${x.id}">+ ${esc(x.nome)} (${esc(x.funcao.toLowerCase())})</button>`).join('')}<button class="btn ${sug.length ? 'sm' : 'pri'}" data-act="novoMembro" data-arg="${c.id}|">+ ${sug.length ? 'Outra pessoa' : 'Colocar no conselho'}</button></div></section>
  <section class="card"><h3>O que você mandou</h3>${Q.map(q => { const p = placar(q); return `<div class="fileira row click" data-act="verConsulta" data-arg="${q.id}" tabindex="0"><div><b>${esc(q.titulo)}</b><div class="small muted">${q.tipo === 'resumo' ? 'Resumo do mês' : 'Orçamento'} · mandado em ${fmt(iso(q.criadoEm))} · ${p.texto}</div></div>${q.situacao === 'Aberta' ? tag(q.tipo === 'orcamento' && p.aprovou ? 'Conselho aprova' : 'Aberta', p.aprovou ? 'verde' : 'azul') : tag(q.desfecho || 'Encerrada')}</div>`; }).join('') || `<p class="muted sem-margem">Nada ainda. Mande o <a href="#/resumo/${c.id}">resumo do mês</a> ou peça a opinião sobre um <a href="#/orcamentos">orçamento</a>.</p>`}</section>`;
};
acoes.conselhoDe = (_, el) => { location.hash = '#/conselho/' + el.value; };
const CAMPOS_MEMBRO = [{ k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'funcao', rotulo: 'Função', dica: 'Ex.: Presidente do conselho' }, { k: 'telefone', rotulo: 'WhatsApp (opcional)', tipo: 'tel', nota: 'Com ele, eu abro a conversa com o recado já escrito.' },
  { k: 'checklists', rotulo: 'Acompanha os checklists do prédio?', tipo: 'opcao', opcoes: ['Sim', 'Não'], nota: 'Vê as datas, o resultado e as fotos, sem mudar nada. Para o subsíndico já vale Sim.' }];
acoes.novoMembro = arg => { const [condoId, x, funcao = ''] = arg.split('|'), de = (condo(condoId).corpo || []).find(y => y.id === x); formulario({ titulo: 'Colocar no conselho', campos: CAMPOS_MEMBRO, valores: de ? { ...de, telefone: String(de.telefone || '').split(',')[0], checklists: ehSub(de.funcao) ? 'Sim' : '' } : { funcao, checklists: ehSub(funcao) ? 'Sim' : '' }, aoSalvar: d => { const m = { id: uid('m'), condoId, ...d, criadoEm: hojeIso() }; darChave('conselheiros', m); db.conselheiros.push(m); setTimeout(() => acoes.convidar(m.id), 60); } }); };
const membro = id => db.conselheiros.find(m => m.id === id);
acoes.editMembro = id => formulario({ titulo: 'Editar', campos: CAMPOS_MEMBRO, valores: { ...membro(id), checklists: acompanha(membro(id)) ? 'Sim' : membro(id).checklists }, aoSalvar: d => Object.assign(membro(id), d) });
acoes.trocarLinkMembro = id => confirmar(`Trocar o link de ${membro(id).nome}? O de agora para de abrir, e você manda o novo.`, () => { darChave('conselheiros', membro(id)); setTimeout(() => acoes.convidar(id), 60); }, 'Trocar');
acoes.tirarMembro = id => confirmar(`Tirar ${membro(id).nome} do conselho? O link para de abrir na hora. As respostas que já deu continuam guardadas.`, () => { db.conselheiros = db.conselheiros.filter(m => m.id !== id); }, 'Tirar');

// na tela de Checklists: quem acompanha pelo link, ou o botão para dar o acesso ao subsíndico
function quemAcompanha() {
  const cid = db.ui.condo, M = db.conselheiros.filter(m => acompanha(m) && condo(m.condoId) && (!cid || m.condoId === cid));
  const sub = cid && !M.length && (condo(cid).corpo || []).find(x => x.nome && ehSub(x.funcao)), ja = sub && membrosDe(cid).find(m => semAcento(m.nome) === semAcento(sub.nome));
  const pe = !cid ? '<p class="small muted" style="margin:10px 0 0">Para dar o acesso, escolha o condomínio lá em cima.</p>' : M.length ? `<button class="link" data-go="#/conselho/${cid}">Dar acesso a outra pessoa</button>`
    : `<button class="btn" data-act="${ja ? 'liberarChecklists' : 'novoMembro'}" data-arg="${ja ? ja.id : sub ? `${cid}|${sub.id}` : `${cid}||Subsíndico`}">Dar acesso ${sub ? 'a ' + esc(sub.nome) : 'ao subsíndico'}</button>`;
  return `<section class="card mt"><h3>Quem acompanha</h3><p class="small muted">O subsíndico abre o próprio link, sem senha. Vê as datas, o resultado e as fotos dos checklists do prédio dele, sem mudar nada.</p>
    ${M.map(m => `<div class="fileira row"><div><b>${esc(m.nome)}</b><div class="small muted">${[m.funcao, !cid && nomeCondo(m.condoId)].filter(Boolean).map(esc).join(' · ')}</div></div><button class="btn sm" data-act="convidar" data-arg="${m.id}">Mandar o link</button></div>`).join('')}${pe}</section>`;
}
acoes.liberarChecklists = id => { membro(id).checklists = 'Sim'; salvar(); render(); acoes.convidar(id); };

// ---------- avisar: o WhatsApp da pessoa abre com o recado pronto, ou ela copia ----------
const soNaDemo = () => ESPACO ? '' : '<p class="small muted">Nesta demonstração, o link abre só neste navegador. No espaço da equipe, abre em qualquer aparelho.</p>';
function avisarMembros(titulo, texto, M, intro = '') {
  const zap = (m, t) => { const n = String(m.telefone || '').replace(/\D/g, ''); return n.length >= 10 ? `<a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${n.length <= 11 ? '55' + n : n}?text=${encodeURIComponent(t)}">Abrir no WhatsApp</a>` : ''; };
  abrirModal({ titulo, corpo: `${intro}${M.map(m => `<div class="fileira row"><div><b>${esc(m.nome)}</b></div>${zap(m, texto(m))}<button class="btn sm" data-aviso="${m.id}">${ic('copiar', 15)} Copiar o recado</button></div>`).join('')}${soNaDemo()}`, rodape: '<button class="btn pri" data-fechar>Pronto</button>',
    aoAbrir: bg => { $$('[data-aviso]', bg).forEach(b => { b.onclick = () => copiar(texto(membro(b.dataset.aviso)), 'Recado copiado. Agora é só colar.'); }); } });
}
acoes.convidar = id => { const m = membro(id); if (!chaveDe(m)) return semChaveGuardada('conselheiros', m, () => acoes.convidar(id)); avisarMembros('Mandar o link', x => `Oi, ${x.nome.split(' ')[0]}. Este é o seu acesso ao espaço do conselho do ${nomeCondo(x.condoId)}:\n${linkConselho(x)}\n\n${acompanha(x) ? 'Nele você acompanha os checklists do prédio. ' : ''}É só abrir, sem senha. O link é só seu, por favor não repasse.`, [m], `<p>O link é só de ${esc(m.nome)}: o que for respondido por ele fica nesse nome.</p>`); };
function avisarConsulta(q) { avisarMembros('Mandei. Agora avise cada um', m => `Oi, ${m.nome.split(' ')[0]}. ${q.tipo === 'resumo' ? `O resumo de ${q.titulo.toLowerCase()} do ${nomeCondo(q.condoId)} está pronto para o conselho ler` : `Preciso da sua opinião sobre um orçamento do ${nomeCondo(q.condoId)}: ${q.titulo}`}. Está aqui:\n${linkConselho(m)}`, membrosDe(q.condoId)); }
// sem ninguém no conselho, primeiro convida
function temConselho(cid) { if (membrosDe(cid).length) return true; abrirModal({ titulo: 'Falta colocar o conselho', corpo: `<p>Ainda não tem ninguém no conselho do ${esc(nomeCondo(cid))}. Coloque os nomes, e cada um recebe o próprio link.</p>`, rodape: `<button class="btn" data-fechar>Agora não</button><button class="btn pri" data-go="#/conselho/${cid}">Colocar o conselho</button>` }); return false; }
// mandar de novo troca o conteúdo: as respostas eram sobre o anterior, então começam de novo
function mandarConsulta(q) {
  const velha = consulta(q.id), nova = { ...q, criadoEm: new Date().toISOString(), situacao: 'Aberta', autor: db.ui.userId };
  if (velha) { for (const k of Object.keys(velha)) delete velha[k]; Object.assign(velha, nova); } else db.consultas.unshift(nova);
  setTimeout(() => avisarConsulta(nova), 60);
}
const seJaMandou = (q, seguir) => q && votosDe(q).length ? confirmar(`Já mandei isto em ${fmt(iso(q.criadoEm))}, e ${conta(votosDe(q).length, 'pessoa respondeu', 'pessoas responderam')}. Se mandar de novo, as respostas recomeçam.`, () => setTimeout(seguir, 60), 'Mandar de novo') : seguir();

acoes.mandarResumo = arg => {
  const [cid, mes] = arg.split('|'); if (!temConselho(cid)) return;
  const id = `r_${cid}_${mes}`;
  seJaMandou(consulta(id), () => { mandarConsulta({ id, condoId: cid, tipo: 'resumo', titulo: nomeMes(mes).replace(/^./, x => x.toUpperCase()), conteudo: copiaDoResumo(resumoDoMes(cid, mes)) }); salvar(); render(); });
};
const copiaDoResumo = R => ({ frase: fraseDoResumo(R), numeros: numerosDoResumo(R), recado: R.recado, partes: partesDoResumo(R).map(([t, L, vazio, pe]) => ({ t, vazio, pe: pe || '', linhas: L.map(x => ({ t: x.t, d: x.d || '', lado: x.lado, cor: x.cor || '' })) })), rodape: rodapeDoResumo(R) });

acoes.mandarOrcamento = oid => {
  const o = orc(oid), P = o.propostas.filter(p => p.valor > 0).sort((a, b) => a.valor - b.valor); if (!temConselho(o.condoId)) return;
  if (!P.length) return toast('Preencha pelo menos uma proposta primeiro.');
  const id = 'o_' + o.id, velha = consulta(id);
  seJaMandou(velha, () => formulario({ titulo: 'Pedir a opinião do conselho', textoSalvar: 'Mandar ao conselho', campos: [
    { k: 'fornecedorId', rotulo: 'Qual proposta você indica?', tipo: 'select', semVazio: true, opcoes: P.map(p => ({ v: p.fornecedorId, t: `${nomeForn(p.fornecedorId)} · ${brl(p.valor)}` })) },
    { k: 'texto', rotulo: 'O que o conselho precisa saber', tipo: 'textarea', dica: 'Ex.: o vazamento está aumentando e este fornecedor começa na segunda.' }], valores: { texto: velha?.conteudo.texto, fornecedorId: velha?.escolha.fornecedorId },
    aoSalvar: d => {
      const nomeia = p => ({ nome: nomeForn(p.fornecedorId), valor: p.valor, obs: p.obs || '' }), boa = P.find(p => p.fornecedorId === d.fornecedorId);
      o.etapa = 'Aprovação do conselho';
      mandarConsulta({ id, condoId: o.condoId, tipo: 'orcamento', titulo: o.titulo, orcamentoId: o.id, escolha: { fornecedorId: boa.fornecedorId, valor: boa.valor }, conteudo: { texto: d.texto, indicada: nomeia(boa), outras: P.filter(p => p !== boa).map(nomeia) } });
    } }));
};
function encerrarConsulta(q, desfecho) { if (q && q.situacao === 'Aberta') Object.assign(q, { situacao: 'Encerrada', desfecho }); }

acoes.verConsulta = id => {
  const q = consulta(id), p = placar(q), resp = new Set(p.V.map(v => v.id)), falta = membrosDe(q.condoId).filter(m => !resp.has(m.id));
  abrirModal({ titulo: q.titulo, largo: true, corpo: `<p class="small muted">Mandado em ${fmt(iso(q.criadoEm))} por ${esc(nomeUser(q.autor))}. ${q.desfecho ? esc(q.desfecho) + '.' : ''}</p>
    <section class="card mb"><h3>Respostas · ${p.texto}</h3>${respostasDoConselho(p.V)}${falta.length && q.situacao === 'Aberta' ? `<p class="small muted" style="margin:10px 0 0">${falta.length === 1 ? 'Falta' : 'Faltam'} ${esc(juntar(falta.map(m => m.nome)))}.</p>` : ''}</section>
    <div class="etiqueta">O que o conselho recebeu</div>${folhaDoConselho(q)}`,
    rodape: `${q.situacao === 'Aberta' ? `<button class="btn" data-act="encerrarConsulta" data-arg="${id}">Encerrar</button><button class="btn" data-act="lembrarConselho" data-arg="${id}">Avisar de novo</button>` : ''}${q.orcamentoId && orc(q.orcamentoId) && !location.hash.endsWith(q.orcamentoId) ? `<button class="btn" data-go="#/orcamento/${q.orcamentoId}">Abrir o orçamento</button>` : ''}<button class="btn pri" data-fechar>Fechar</button>` });
};
acoes.encerrarConsulta = id => confirmar('Encerrar? O conselho continua lendo, mas não responde mais.', () => encerrarConsulta(consulta(id), 'Encerrada pelo síndico'), 'Encerrar');
acoes.lembrarConselho = id => avisarConsulta(consulta(id));

// no orçamento: o que o conselho disse, ou o botão para perguntar
function cartaoConselho(o) {
  const q = consulta('o_' + o.id), fechado = ['Aprovado', 'Cancelado'].includes(o.status); if (!q) return '';
  const p = placar(q);
  return `<div class="card mt ${p.recusou ? 'chama' : ''}"><div class="row"><h3 class="cresce sem-margem">Conselho · ${p.texto}</h3>${p.aprovou ? tag('Conselho aprova', 'verde') : p.recusou ? tag('Conselho não aprova', 'laranja') : ''}<button class="btn sm" data-act="verConsulta" data-arg="${q.id}">Ver</button></div>
    <p class="small muted" style="margin:4px 0 0">Indicada: ${esc(q.conteudo.indicada.nome)}, ${brl(q.conteudo.indicada.valor)}.</p>${respostasDoConselho(p.V)}${fechado || p.V.length ? '' : '<p class="small muted" style="margin:6px 0 0">Quando alguém responder, aparece aqui sozinho.</p>'}</div>`;
}
// o conselho aprovou esta proposta, com este valor?
const aprovadaPeloConselho = (o, p) => { const q = consulta('o_' + o.id); return !!q && q.escolha.fornecedorId === p.fornecedorId && Number(q.escolha.valor) === Number(p.valor) && placar(q).aprovou; };
function avisoDoConselho(o, p) {
  const q = consulta('o_' + o.id); if (!q) return '';
  if (q.escolha.fornecedorId !== p.fornecedorId || Number(q.escolha.valor) !== Number(p.valor)) return ` O conselho foi consultado sobre outra proposta: ${q.conteudo.indicada.nome}, ${brl(q.conteudo.indicada.valor)}.`;
  const r = placar(q); return r.aprovou ? ' O conselho aprova.' : r.recusou ? ' O conselho não aprova esta proposta.' : ` No conselho, ${r.texto}.`;
}

// na demonstração, a resposta dada na outra aba deste navegador chega aqui
window.addEventListener('storage', e => {
  if (typeof COMPARTILHADO === 'undefined' || COMPARTILHADO || e.key !== CHAVE || !e.newValue) return;
  let mudou = false;
  for (const q of JSON.parse(e.newValue).consultas || []) { const meu = consulta(q.id); if (!meu || meu.criadoEm !== q.criadoEm) continue; for (const k of Object.keys(q)) if (k.startsWith('voto_') && JSON.stringify(meu[k]) !== JSON.stringify(q[k])) { meu[k] = q[k]; mudou = true; } }
  if (mudou) { salvar(); redesenharQuandoPuder(); }
});
