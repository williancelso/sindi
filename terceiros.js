// Terceiros: um link para quem não é da equipe fazer só uma parte do trabalho, sem senha. Hoje, a portaria.
//
// A portaria abre portaria.html#<chave> (portaria-pagina.js) e vê as conferências abertas dos checklists do prédio
// que pedem o termo da chave ou o check-in e checkout, como o salão em dia de festa. Ela marca a entrada e a saída,
// anota, fotografa e colhe as assinaturas do termo. Não finaliza nem vê o resto do espaço (banco/011).
// db.terceiros: quem é, de qual prédio e a chave do link. Tirar daqui desliga o link na hora.
const terceiro = id => db.terceiros.find(x => x.id === id);
const linkPortaria = x => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}portaria.html#${chaveDe(x)}`;
const daPortaria = ck => !!(ck.termo || ck.etapas);
const checklistsDaPortaria = cid => db.checklists.filter(k => daPortaria(k) && (k.condoId === cid || (!k.condoId && ocorrencias(k).some(a => a.condoId === cid))));

rotas.terceiros = cid => {
  const c = condo(cid) || condo(db.ui.condo) || db.condominios[0]; if (!c) return '<h1>Terceiros</h1><p class="sub">Cadastre um condomínio para começar.</p>';
  const T = db.terceiros.filter(x => x.condoId === c.id), CK = checklistsDaPortaria(c.id);
  return `<div class="row"><div><h1>Terceiros</h1><p class="sub">Um link para a portaria fazer o check-in, o checkout e o termo da chave, sem senha.</p></div><span class="spacer"></span><select data-chg="terceirosDe" aria-label="Condomínio" style="width:auto;max-width:280px">${db.condominios.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
  <section class="card mb"><h3>Quem tem o link</h3>
    ${T.map(x => `<div class="fileira row"><div><b>${esc(x.nome)}</b><div class="small muted">desde ${fmt(x.criadoEm)}</div></div><span class="spacer"></span><button class="btn sm" data-act="mandarLinkTerceiro" data-arg="${x.id}">Mandar o link</button>${menuMais([`<button data-act="trocarLinkTerceiro" data-arg="${x.id}">Trocar o link</button>`, `<button data-act="tirarTerceiro" data-arg="${x.id}">Tirar o acesso</button>`], 'sm')}</div>`).join('') || '<p class="muted">Ninguém de fora tem link neste prédio.</p>'}
    <div class="row mt"><button class="btn ${T.length ? 'sm' : 'pri'}" data-act="novoTerceiro" data-arg="${c.id}">+ ${T.length ? 'Outro acesso' : 'Dar o link à portaria'}</button></div></section>
  <section class="card"><h3>O que a portaria vê</h3>
    ${CK.map(k => { const ab = ocorrencias(k).filter(a => aberta(a) && a.condoId === c.id).sort((a, b) => a.prazo < b.prazo ? -1 : 1)[0];
      return `<div class="fileira row click" data-go="#/checklist/${k.id}"><div><b>${esc(k.nome)}</b><div class="small muted">${[k.etapas && 'check-in e checkout', k.termo && 'termo da chave'].filter(Boolean).join(' · ')}</div></div><span class="nq">${ab ? 'aberta, ' + fmt(ab.prazo) : 'nada aberto'}</span></div>`; }).join('')
      || `<p class="muted">Nenhum checklist deste prédio pede o termo ainda. No checklist do salão, em Editar, marque “Na entrada e na saída” ou “Com o termo de entrega e devolução da chave”.</p>`}
    <p class="small muted" style="margin:12px 0 0">A portaria marca a entrada e a saída, anota, tira foto e colhe as assinaturas. A conferência aparece para ela no dia, e quem finaliza é a equipe.</p></section>`;
};
acoes.terceirosDe = (_, el) => { location.hash = '#/terceiros/' + el.value; };
const CAMPOS_TERCEIRO = [{ k: 'nome', rotulo: 'Quem usa', obrig: true, padrao: 'Portaria', dica: 'Ex.: Portaria' }, { k: 'telefone', rotulo: 'WhatsApp (opcional)', tipo: 'tel', nota: 'Com ele, eu abro a conversa com o recado já escrito.' }];
acoes.novoTerceiro = cid => formulario({ titulo: 'Dar o link', campos: CAMPOS_TERCEIRO, aoSalvar: d => { const x = { id: uid('tc'), condoId: cid, ...d, criadoEm: hojeIso() }; darChave('terceiros', x); db.terceiros.push(x); setTimeout(() => acoes.mandarLinkTerceiro(x.id), 60); } });
acoes.trocarLinkTerceiro = id => confirmar(`Trocar o link de ${terceiro(id).nome}? O de agora para de abrir, e você manda o novo.`, () => { darChave('terceiros', terceiro(id)); setTimeout(() => acoes.mandarLinkTerceiro(id), 60); }, 'Trocar');
acoes.tirarTerceiro = id => confirmar(`Tirar o acesso de ${terceiro(id).nome}? O link para de abrir na hora. O que já foi marcado continua guardado.`, () => { db.terceiros = db.terceiros.filter(x => x.id !== id); }, 'Tirar');
acoes.mandarLinkTerceiro = id => {
  if (!chaveDe(terceiro(id))) return semChaveGuardada('terceiros', terceiro(id), () => acoes.mandarLinkTerceiro(id));
  const x = terceiro(id), texto = `Olá! Este é o acesso da ${x.nome.toLowerCase()} do ${nomeCondo(x.condoId)}:\n${linkPortaria(x)}\n\nNele vocês fazem o check-in e o checkout do espaço e colhem a assinatura do termo da chave. É só abrir, sem senha. Por favor, não repasse.`;
  const n = String(x.telefone || '').replace(/\D/g, ''), zap = n.length >= 10 ? `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${n.length <= 11 ? '55' + n : n}?text=${encodeURIComponent(texto)}">Abrir no WhatsApp</a>` : '';
  abrirModal({ titulo: 'Mandar o link', corpo: `<p>Quem abrir este link vê só as conferências de festa deste prédio. Vale guardar no tablet da portaria.</p><div class="card recado"><p class="sem-margem">${esc(texto)}</p></div>${soNaDemo()}`,
    rodape: `${zap}<button class="btn" id="copiarLinkT">${ic('copiar', 15)} Copiar o recado</button><button class="btn pri" data-fechar>Pronto</button>`,
    aoAbrir: () => { $('#copiarLinkT').onclick = () => copiar(texto, 'Recado copiado. Agora é só colar.'); } });
};
