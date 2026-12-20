// Condomínios: a lista, a ficha completa de cada prédio e o que a Sindi responde com ela.
// A ficha se guarda sozinha a cada campo. Só o nome é obrigatório.
const AREAS = ['Academia', 'Piscina', 'Quadra', 'Brinquedoteca', 'Playground', 'Salão de festas', 'Salão de jogos', 'Churrasqueira', 'Espaço gourmet', 'Sauna', 'Coworking', 'Cinema', 'Espaço pet', 'Bicicletário', 'Lavanderia', 'Minimercado', 'Horta', 'Jardim'];
const FUNCOES_CORPO = ['Subsíndico', 'Presidente do conselho', 'Conselheiro', 'Suplente'];
const SERVICOS_PREST = ['Portaria', 'Portaria remota', 'Zelador', 'Limpeza', 'Jardim', 'Piscina', 'Academia', 'Elevadores', 'Bombas', 'Gerador', 'Portões', 'Interfone', 'Câmeras (CFTV)', 'Totem de monitoramento', 'Sistema de incêndio', 'Recarga de extintores', 'Gás de cozinha', 'Limpeza de caixa d’água', 'Desentupimento', 'Dedetização', 'Engenharia', 'Garantidora', 'Assessoria jurídica', 'Jurídico de cobrança', 'Mídias', 'Mercadinho', 'Lavanderia', 'Armários inteligentes', 'Outro'];
// os contatos que cada serviço costuma ter. O que não está aqui usa o padrão
const CARGOS_PREST = { Portaria: ['Diretor', 'Gerente', 'Supervisor', 'Financeiro', 'Comercial'], Zelador: [], 'Gás de cozinha': ['SAC'] };
for (const s of ['Portaria remota', 'Garantidora', 'Engenharia', 'Assessoria jurídica', 'Jurídico de cobrança']) CARGOS_PREST[s] = ['Comercial', 'Financeiro', 'SAC'];
for (const s of ['Mercadinho', 'Lavanderia']) CARGOS_PREST[s] = ['Comercial', 'Financeiro', 'Abertura de chamado', 'SAC'];
const cargosDe = servico => CARGOS_PREST[servico] || ['Comercial', 'Financeiro', 'Abertura de chamado'];
const SETORES_ADM = ['SAC', 'Gerente', 'Assistente', 'Financeiro', 'Notificações e infrações', 'Outro'];
const TELEFONES = { k: 'telefone', rotulo: 'Telefone', tipo: 'tel', varios: true }, EMAILS = { k: 'email', rotulo: 'E-mail', tipo: 'email', varios: true };
const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
const qtd = (k, rotulo) => ({ k, rotulo, tipo: 'number', dica: '0' });
const SO_EQUIPE = { interno: true }; // dentro de um tópico público, o que o morador não fica sabendo

// essencial: o que precisa ter para a parte contar como preenchida
const SECOES_CONDO = [
  { k: 'dados', t: 'Dados do condomínio', curto: 'Dados', icone: 'predinho', essencial: ['cnpj', 'endereco'], campos: [
    { k: 'nome', rotulo: 'Nome', obrig: true }, { k: 'cnpj', rotulo: 'CNPJ', dica: '00.000.000/0001-00' }, { k: 'cep', rotulo: 'CEP' }, { k: 'endereco', rotulo: 'Endereço', dica: 'Rua ou avenida' }, { k: 'numero', rotulo: 'Número' }, { k: 'complemento', rotulo: 'Complemento' },
    { k: 'bairro', rotulo: 'Bairro' }, { k: 'cidade', rotulo: 'Cidade' }, { k: 'uf', rotulo: 'Estado', tipo: 'select', opcoes: UFS }] },
  { k: 'contato', t: 'Contato do condomínio', curto: 'Contato', icone: 'correio', essencial: ['telefone'], campos: [{ k: 'email', rotulo: 'E-mail', tipo: 'email' }, { k: 'telefone', rotulo: 'Telefone', tipo: 'tel' }] },
  { k: 'administracao', t: 'Administração', curto: 'Administração', icone: 'chaves', essencial: ['sindico', 'mandatoInicio'], lista: 'setores', campos: [
    { k: 'sindico', rotulo: 'Síndico responsável', sugestoes: () => db.usuarios.map(u => u.nome) }, { k: 'administradora', rotulo: 'Administradora', sugestoes: () => db.fornecedores.map(f => f.nome) },
    { k: 'mandatoInicio', rotulo: 'Início do mandato', tipo: 'date' }, { k: 'mandato', rotulo: 'Fim do mandato', tipo: 'date' },
    { k: 'equipe', rotulo: 'Quem da equipe cuida deste prédio', tipo: 'multi', opcoes: optUsers, inteiro: true, nota: 'Serve para organizar. Por enquanto, toda a equipe continua vendo todos os condomínios.' }] },
  { k: 'corpo', t: 'Corpo diretivo', curto: 'Corpo diretivo', icone: 'balao', essencial: ['corpo'], lista: 'corpo' },
  { k: 'banco', t: 'Conta do condomínio', curto: 'Conta', icone: 'carteira', essencial: ['banco', 'conta'], nota: 'Nos testes, use dados inventados.', campos: [
    { k: 'banco', rotulo: 'Banco' }, { k: 'bancoNum', rotulo: 'Número do banco', dica: 'Ex.: 001' }, { k: 'tipoConta', rotulo: 'Tipo', tipo: 'opcao', opcoes: ['Corrente', 'Poupança'] }, { k: 'agencia', rotulo: 'Agência' }, { k: 'conta', rotulo: 'Conta com dígito' }, { k: 'titular', rotulo: 'Titular' }, { k: 'pix', rotulo: 'Chave Pix' }] },
  { k: 'estrutura', t: 'Estrutura do prédio', curto: 'Estrutura', icone: 'ajustes', essencial: ['torres', 'andares', 'unidades'], campos: [
    { k: 'tipoTorre', rotulo: 'Aqui se fala', tipo: 'opcao', opcoes: ['Torre', 'Bloco'] }, qtd('torres', 'Quantidade de torres ou blocos'), { k: 'nomesTorres', rotulo: 'Nomes das torres ou blocos', inteiro: true, linhas: 'linhasTorres' },
    { titulo: 'Andares e apartamentos', solto: true }, qtd('andares', 'Andares'), qtd('aptosAndar', 'Apartamentos por andar'), { ...qtd('unidades', 'Total de apartamentos'), conta: 'contaAptos' },
    { titulo: 'Sobre o prédio', solto: true }, { k: 'entrega', rotulo: 'Entrega do prédio (habite-se)', tipo: 'date' }, { k: 'construtora', rotulo: 'Construtora', sugestoes: () => db.fornecedores.map(f => f.nome) }, { k: 'funcProprio', rotulo: 'Tem funcionário próprio?', tipo: 'opcao', opcoes: ['Sim', 'Não', 'Não sei'] },
    { titulo: 'Elevadores' }, qtd('elevSocial', 'Sociais'), qtd('elevServico', 'De serviço'),
    { titulo: 'Caixas d’água' }, qtd('aguaQtd', 'Quantidade'), qtd('aguaLitros', 'Capacidade de cada uma (litros)'),
    { titulo: 'Caixas de esgoto' }, qtd('esgotoQtd', 'Quantidade'), qtd('esgotoLitros', 'Capacidade de cada uma (litros)'),
    { titulo: 'Caixas de gordura' }, qtd('gorduraQtd', 'Quantidade'), qtd('gorduraLitros', 'Capacidade de cada uma (litros)')] },
  { k: 'areas', t: 'Áreas comuns', curto: 'Áreas comuns', icone: 'plantinha', essencial: ['areas'], campos: [
    { k: 'areas', rotulo: 'Toque no que o prédio tem', tipo: 'multi', opcoes: AREAS, inteiro: true }, { k: 'outrasAreas', rotulo: 'Outras (separe por vírgula)', inteiro: true, dica: 'Ex.: Sala de massagem, Redário' }] },
  { k: 'incendio', t: 'Sistema de incêndio', curto: 'Incêndio', icone: 'guarda-chuva', essencial: ['extPo', 'extAgua', 'extCo2'], campos: [
    qtd('extPo', 'Extintores de pó químico'), qtd('extAgua', 'Extintores de água'), qtd('extCo2', 'Extintores de CO₂'), qtd('mangueiras', 'Mangueiras de incêndio'), qtd('portasFogo', 'Portas corta-fogo')] },
  { k: 'garagem', t: 'Garagem', curto: 'Garagem', icone: 'caixa', essencial: ['garagem'], campos: [
    { k: 'garagem', rotulo: 'Tem garagem?', tipo: 'opcao', opcoes: ['Sim', 'Não'] }, ...[{ k: 'garagemTipo', rotulo: 'Como ela é', tipo: 'opcao', opcoes: ['Coberta', 'Descoberta', 'As duas'] },
    { ...qtd('vagas', 'Total de vagas'), conta: 'contaVagas' }, qtd('vagasTravadas', 'Vagas travadas'), qtd('vagasLivres', 'Vagas destravadas'), qtd('vagasMoto', 'Vagas de moto'),
    { k: 'rotativas', rotulo: 'São rotativas, com sorteio?', tipo: 'opcao', opcoes: ['Sim', 'Não'] },
    { k: 'tituloReservadas', titulo: 'Vagas PCD e de idoso', solto: true },
    qtd('vagasPcd', 'Vagas PCD'), { ...qtd('pcdUso', 'PCD em uso por quem tem direito'), conta: 'contaPcd', ...SO_EQUIPE }, qtd('vagasIdoso', 'Vagas de idoso'), { ...qtd('idosoUso', 'Idoso em uso por quem tem direito'), conta: 'contaIdoso', ...SO_EQUIPE },
    { k: 'vagasReservadas', rotulo: 'Onde ficam', inteiro: true, lista: 'vagasReservadas' }].map(f => ({ ...f, se: c => c.garagem !== 'Não' }))] },
  { k: 'prestadores', t: 'Prestadores do prédio', curto: 'Prestadores', icone: 'ferramentas', essencial: ['prestadores'], lista: 'prestadores' },
  { k: 'moradores', t: 'Cadastro de moradores', curto: 'Moradores', icone: 'interfone', campos: [
    { k: 'slug', rotulo: 'Final do link de cadastro', dica: 'residencial-das-palmeiras', nota: 'Só letras minúsculas, números e hífens.' },
    { k: 'fluxoMorador', rotulo: 'Quando um morador se cadastra', tipo: 'opcao', opcoes: [{ v: 'Aprovação', t: 'A equipe aprova' }, { v: 'Automático', t: 'Entra direto' }] }] },
];
// os contatos de dentro da empresa: cada linha tem cargo, responsável, telefone e e-mail. Linha vazia não é guardada
const linhaContato = x => `<div class="ct"><label class="f"><span>Cargo</span><input name="ct_cargo" value="${esc(x.cargo || '')}" placeholder="Ex.: Plantão"></label><label class="f"><span>Responsável</span><input name="ct_nome" value="${esc(x.nome || '')}"></label>
  <div class="f"><span>Telefone</span>${variasEntradas('ct_telefone', 'tel', x.telefone, `Telefone, ${x.cargo || 'outro contato'}`)}</div><div class="f"><span>E-mail</span>${variasEntradas('ct_email', 'email', x.email, `E-mail, ${x.cargo || 'outro contato'}`)}</div></div>`;
function linhasContato(servico, contatos) {
  const sobra = [...contatos], doServico = cargosDe(servico).map(cargo => { const i = sobra.findIndex(x => x.cargo === cargo); return i < 0 ? { cargo } : sobra.splice(i, 1)[0]; });
  return [...doServico, ...sobra].map(linhaContato).join('');
}
function contatosDoPrestador(contatos, p) {
  return `<fieldset class="f opcoes"><legend>Contatos na empresa</legend><small class="muted">Preencha só os que tiver.</small><div id="contatosPrest">${linhasContato(p.servico, contatos || [])}</div><button type="button" class="btn sm" data-act="maisContato">+ Outro contato</button></fieldset>`;
}
const lerContatos = raiz => $$('.ct', raiz).map(l => ({ cargo: $('[name="ct_cargo"]', l).value.trim() || 'Contato', nome: $('[name="ct_nome"]', l).value.trim(), telefone: lerVarias('ct_telefone', l), email: lerVarias('ct_email', l) })).filter(x => x.nome || x.telefone || x.email);
acoes.maisContato = () => { $('#contatosPrest').insertAdjacentHTML('beforeend', linhaContato({})); $('#contatosPrest .ct:last-child input').focus(); };
// trocou o serviço: mudam os cargos sugeridos, e o que já foi escrito continua
document.addEventListener('change', e => { const L = $('#contatosPrest'); if (L && e.target.name === 'servico') L.innerHTML = linhasContato(e.target.value, lerContatos(L)); });
// vagas reservadas: os campos de quantas existem e quantas estão em uso, e como se fala
const RESERVADAS = { PCD: ['vagasPcd', 'pcdUso', 'PCD'], Idoso: ['vagasIdoso', 'idosoUso', 'de idoso'] };
const linhaVaga = v => `${v.numero}${v.local ? ` (${v.local})` : ''}`;
const sobraDe = (total, uso) => total - uso === 0 ? 'nenhuma sobrando' : total - uso === 1 ? 'sobra 1' : `sobram ${total - uso}`;
// "4 vagas PCD. Em uso: 3, sobra 1. Onde ficam: 12 (Subsolo 1) e 13 (Subsolo 1)."
function textoReservadas(c, tipo) {
  const [total, uso, nome] = RESERVADAS[tipo], L = (c.vagasReservadas || []).filter(v => v.tipo === tipo);
  return [temValor(c[total]) && conta(c[total], 'vaga ' + nome, 'vagas ' + nome), temValor(c[uso]) && `Em uso: ${c[uso]}${temValor(c[total]) && c[total] >= c[uso] ? ', ' + sobraDe(c[total], c[uso]) : ''}`, L.length && `Onde ficam: ${juntar(L.map(linhaVaga))}`].filter(Boolean).map(x => x + '.').join(' ');
}
const LISTAS_FICHA = {
  setores: { titulo: 'Contatos dos setores da administradora', novo: 'Novo contato da administradora', edita: 'Editar contato', chave: 'cargo', atalhos: SETORES_ADM,
    // setor fora da lista: fica guardado pelo nome que a pessoa escreveu
    ler: (x, c) => ({ ...x, acesso: x.id && contatoPublico(c, x) ? 'Público' : 'Interno', ...(x.cargo && !SETORES_ADM.includes(x.cargo) ? { cargo: 'Outro', qualSetor: x.cargo } : {}) }),
    guardar: ({ qualSetor, ...d }) => d.cargo === 'Outro' && qualSetor ? { ...d, cargo: qualSetor } : d,
    vazio: 'Nenhum setor ainda. Toque no setor para cadastrar.', campos: [
    { k: 'cargo', rotulo: 'Setor', tipo: 'opcao', opcoes: SETORES_ADM, obrig: true }, { k: 'qualSetor', rotulo: 'Qual setor?', dica: 'Ex.: Jurídico, Departamento pessoal' }, { k: 'nome', rotulo: 'Responsável' }, EMAILS, TELEFONES,
    { k: 'acesso', rotulo: 'Quem pode saber', tipo: 'opcao', opcoes: ['Interno', 'Público'], nota: 'Interno: só a equipe do síndico. Público: eu também posso contar aos moradores.' }] },
  corpo: { novo: 'Novo membro do corpo diretivo', edita: 'Editar membro', chave: 'funcao', atalhos: FUNCOES_CORPO, vazio: 'Ninguém por aqui ainda. Toque na função para cadastrar.', campos: [
    { k: 'funcao', rotulo: 'Função', tipo: 'opcao', opcoes: FUNCOES_CORPO, obrig: true }, { k: 'nome', rotulo: 'Nome', obrig: true }, { ...EMAILS, rotulo: 'E-mail oficial' }, TELEFONES] },
  prestadores: { novo: 'Novo prestador', edita: 'Editar prestador', largo: true, guardar: d => d.servico === 'Gás de cozinha' ? d : { ...d, tipoGas: '' }, chave: 'servico', atalhos: SERVICOS_PREST, vazio: 'Nenhum contato ainda. Toque no serviço para cadastrar.', campos: [
    { k: 'servico', rotulo: 'Serviço', tipo: 'opcao', opcoes: SERVICOS_PREST, obrig: true, inteiro: true }, { k: 'tipoGas', rotulo: 'Tipo de gás', tipo: 'opcao', opcoes: ['Individual', 'Coletivo'], inteiro: true }, { k: 'nome', rotulo: 'Nome da pessoa ou empresa', obrig: true, inteiro: true, sugestoes: () => db.fornecedores.map(f => f.nome), nota: 'Se já estiver em Fornecedores, eu completo o contato.' }, TELEFONES, EMAILS, { k: 'obs', rotulo: 'Observação', dica: 'Ex.: plantão 24 horas', inteiro: true }, { k: 'contatos', inteiro: true, desenhar: contatosDoPrestador, ler: lerContatos }] },
  vagasReservadas: { titulo: 'Onde ficam', novo: 'Nova vaga', edita: 'Editar vaga', tirado: 'Vaga tirada da ficha.', chave: 'tipo', atalhos: Object.keys(RESERVADAS), vazio: 'Nenhuma vaga ainda. Toque no tipo para dizer o número e onde fica.',
    nome: v => `Vaga ${v.numero}`, detalhes: v => [v.local, v.situacao].filter(Boolean).join(' · ') || 'Sem localização ainda', campos: [
    { k: 'tipo', rotulo: 'Tipo', tipo: 'opcao', opcoes: Object.keys(RESERVADAS), obrig: true }, { k: 'numero', rotulo: 'Número da vaga', obrig: true, dica: 'Ex.: 12' }, { k: 'local', rotulo: 'Onde fica', dica: 'Ex.: Subsolo 1, ao lado do elevador' },
    { k: 'situacao', rotulo: 'Como está', tipo: 'opcao', opcoes: ['Em uso', 'Livre'], nota: 'Em uso por quem tem direito. Fica só com a equipe.' }] },
};
// nome e detalhe de cada linha das listas da ficha
const nomeItem = (L, x) => L.nome ? L.nome(x) : x.nome || x[L.chave];
// cada tópico da ficha é Interno (só a equipe) ou Público (a Sindi pode contar aos moradores). Sem escolha, vale o padrão
const PUBLICO_PADRAO = ['dados', 'estrutura', 'areas', 'garagem'];
const TOPICOS = SECOES_CONDO.filter(s => s.k !== 'moradores');
const ehPublico = (c, k) => (c['acesso_' + k] || (PUBLICO_PADRAO.includes(k) ? 'Público' : 'Interno')) === 'Público';
// nos setores da administradora, a escolha é de cada contato. Quem ainda não tem segue a da lista toda, como era até 15/12/2026
const contatoPublico = (c, x) => (x.acesso || c.acesso_setores) === 'Público';
// a ficha como o morador pode conhecer: só entra o que é de tópico ou contato público. É dela que saem todas as respostas a moradores
function fichaPublica(c) {
  const p = { id: c.id, nome: c.nome };
  for (const s of TOPICOS) if (ehPublico(c, s.k)) for (const k of s.campos ? s.campos.filter(f => f.k && !f.interno).map(f => f.k) : [s.lista]) if (c[k] !== undefined) p[k] = c[k];
  if (p.vagasReservadas) p.vagasReservadas = p.vagasReservadas.map(({ situacao, ...v }) => v); // onde ficam, sim; quem está usando, não
  p.setores = (c.setores || []).filter(x => contatoPublico(c, x));
  return p;
}
const seletorAcesso = (nome, publico, t) => `<fieldset class="acesso"><legend class="vis-oculto">Quem pode saber: ${esc(t)}</legend>${['Interno', 'Público'].map(v => `<label class="opc"><input type="radio" name="${nome}" value="${v}" ${publico === (v === 'Público') ? 'checked' : ''}><span>${v}</span></label>`).join('')}</fieldset>`;
const temValor = v => Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== '';
const areasDe = c => [...(c.areas || []), ...String(c.outrasAreas || '').split(',').map(a => a.trim()).filter(Boolean)];
// o nome de cada torre, na ordem (guardado separado por vírgula). Lê também o texto corrido de antes: "1 Solar e 2 Pontal"
const torresDe = c => String(c.nomesTorres || '').split(/,|\s+e\s+(?=\d)/).map((a, i) => a.trim().replace(/^(\d+)\s+(?=\D)/, (m, n) => Number(n) === i + 1 ? '' : m));
const MAX_TORRES = 60, quantasTorres = c => Math.min(MAX_TORRES, temValor(c.torres) ? c.torres : c.nomesTorres ? torresDe(c).length : 0);
// como se fala: "A" e "Torre Ipê" vão sozinhos; "Solar" leva o número, "1 Solar"
const nomesTorresDe = c => torresDe(c).slice(0, quantasTorres(c)).map((n, i) => !n || n.length < 3 || /^(torre|bloco|\d)/i.test(n) ? n : `${i + 1} ${n}`).filter(Boolean);
const secaoPronta = (c, s) => s.essencial.every(k => temValor(c[k])) && !(s.k === 'garagem' && c.garagem === 'Sim' && !temValor(c.vagas));
const partesFicha = c => SECOES_CONDO.filter(s => s.essencial).map(s => secaoPronta(c, s));
const enderecoDe = c => [[c.endereco, c.numero].filter(Boolean).join(', '), c.complemento, c.bairro, [c.cidade, c.uf].filter(Boolean).join(' - '), c.cep && 'CEP ' + c.cep].filter(Boolean).join(' · ');
const emLink = t => semAcento(t).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
function linkLivre(texto, id) { const base = emLink(texto) || 'condominio'; let s = base, n = 2; while (db.condominios.some(c => c.id !== id && c.slug === s)) s = `${base}-${n++}`; return s; }
const nomeRepetido = (nome, id) => { const tem = db.condominios.some(c => c.id !== id && semAcento(c.nome) === semAcento(nome)); if (tem) toast('Já existe um condomínio com esse nome.'); return tem; };

// ---------- lista ----------
// a lista dos prédios, com a ficha de cada um: fica em Meus prédios, na aba Lista e fichas
rotas.condominios = () => { abaPredios = 'lista'; return rotas.predios(); };
const listaCondominios = () => `<p class="small muted">Toque em um prédio para abrir a ficha.</p>
  ${tabela([{ t: 'Nome', f: c => `<span class="row" style="flex-wrap:nowrap">${c.logo ? `<img src="${esc(c.logo)}" alt="" class="logo-mini">` : ''}<span><b>${esc(c.nome)}</b>${c.cnpj ? `<div class="small muted">CNPJ ${esc(c.cnpj)}</div>` : ''}</span></span>` }, { t: 'Apartamentos', f: c => c.unidades || '—' }, { t: 'Mandato até', f: c => fmt(c.mandato) },
    { t: 'Ficha', f: c => { const p = partesFicha(c), n = p.filter(Boolean).length; return tag(n === p.length ? 'Completa' : `${n} de ${p.length}`, n === p.length ? 'verde' : 'azul'); } },
    { t: '', f: c => `<button class="btn sm" data-act="abrirCondo" data-arg="${c.id}">Ver no Painel</button> <button class="btn sm" data-act="copiarCondo" data-arg="${c.id}">Copiar dados</button> <button class="btn sm danger" data-act="excluirCondo" data-arg="${c.id}" aria-label="Excluir ${esc(c.nome)}">Excluir</button>` }], db.condominios, { busca: 'condomínio', attrs: c => `data-go="#/condominio/${c.id}"` })}`;
// mostra o sistema só com este condomínio
acoes.abrirCondo = id => { db.ui.condo = id; salvar(); location.hash = '#/home'; };
acoes.copiarCondo = id => { const c = condo(id); copiar([c.nome, `CNPJ: ${c.cnpj || '—'}`, `Endereço: ${enderecoDe(c) || '—'}`, `Apartamentos: ${c.unidades || '—'}`, `Síndico: ${c.sindico || '—'}`, `Mandato até: ${fmt(c.mandato)}`].join('\n'), 'Dados do condomínio copiados.'); };
acoes.copiarBanco = id => { const c = condo(id); copiar([c.titular || c.nome, `CNPJ: ${c.cnpj || '—'}`, `Banco: ${[c.bancoNum, c.banco].filter(Boolean).join(' · ') || '—'}`, `Agência: ${c.agencia || '—'}`, `Conta${c.tipoConta ? ' ' + c.tipoConta.toLowerCase() : ''}: ${c.conta || '—'}`, `Pix: ${c.pix || '—'}`].join('\n'), 'Dados da conta copiados.'); };
// cadastrar pede só o nome e já abre a ficha
acoes.novoCondo = () => formulario({ titulo: 'Novo condomínio', campos: [{ k: 'nome', rotulo: 'Nome', obrig: true, dica: 'Ex.: Residencial das Palmeiras', nota: 'Só isso para começar. O resto você preenche na ficha, com calma.' }], textoSalvar: 'Cadastrar', aoSalvar: d => {
  if (nomeRepetido(d.nome)) return false;
  const id = uid('c');
  db.condominios.push({ id, nome: d.nome, slug: linkLivre(d.nome, id), fluxoMorador: 'Aprovação', criadoEm: hojeIso() });
  db.config.iaPorCondo[id] = true;
  db.config.appModulos[id] = { chamados: true, compartilhadas: true, documentos: true, notificacoes: true, sindi: true };
  db.ui.condo = id;
  location.hash = '#/condominio/' + id;
  toast('Pronto. O ' + d.nome + ' já está comigo.');
} });

// excluir leva junto tudo o que é só deste prédio; fornecedores, equipe e o que vale para todos continuam
const doPredio = (x, id) => (x.condoId || x.item?.condoId) === id;
acoes.excluirCondo = id => {
  const c = condo(id); if (!c) return;
  const tem = [['atividades', 'atividade', 'atividades'], ['checklists', 'checklist', 'checklists'], ['orcamentos', 'orçamento', 'orçamentos'], ['pagamentos', 'pagamento', 'pagamentos'], ['documentos', 'documento', 'documentos'], ['notificacoes', 'notificação', 'notificações'], ['eventos', 'compromisso na agenda', 'compromissos na agenda'], ['conversas', 'conversa', 'conversas'], ['visitas', 'visita', 'visitas'], ['conselheiros', 'conselheiro', 'conselheiros'], ['consultas', 'envio ao conselho', 'envios ao conselho']]
    .map(([k, um, varios]) => [db[k].filter(x => doPredio(x, id)).length, um, varios]).filter(p => p[0]);
  const itens = (db.inventario[id]?.itens || []).length; if (itens) tem.push([itens, 'item do inventário', 'itens do inventário']);
  confirmar(`Excluir o ${c.nome}? ${tem.length ? `Saem junto a ficha e o que é só dele: ${contados(tem)}.` : 'A ficha dele sai junto.'}`, () => {
    const antes = JSON.stringify(db);
    db.condominios = db.condominios.filter(x => x.id !== id);
    for (const k of Object.keys(db)) if (Array.isArray(db[k])) db[k] = db[k].filter(x => !doPredio(x, id));
    for (const [k, s] of Object.entries(db.series)) if (s.condoId === id) delete db.series[k];
    for (const o of [db.inventario, db.config.iaPorCondo, db.config.appModulos]) delete o[id];
    if (db.ui.condo === id) db.ui.condo = '';
    location.hash = '#/predios';
    toast(`${c.nome} foi excluído.`, { desfazer: () => { db = JSON.parse(antes); } });
  }, 'Excluir');
};

// ---------- ficha ----------
let fichaVista = '';
rotas.condominio = (id, sec) => {
  const c = condo(id); if (!c) return '<h1>Condomínio não encontrado</h1><p><a href="#/predios">Ver todos os prédios</a></p>';
  depois(() => {
    atualizarFicha(c);
    if (sec && fichaVista !== location.hash) setTimeout(() => acoes.irSecao(sec), 30);
    fichaVista = location.hash;
  });
  return `<div class="row mb no-print"><button class="btn sm" data-act="abaPredios" data-arg="lista">← Meus prédios</button></div>
  <div class="row"><h1 class="sem-margem cresce" id="fichaNome">${esc(c.nome)}</h1><button class="btn" data-go="#/manual/${id}">Manual do morador</button><button class="btn" data-act="abrirCondo" data-arg="${id}">Ver no Painel</button></div>
  <p class="sub">Preencha o que souber. Eu guardo na hora e respondo quando você precisar.</p>
  <div class="row mb"><p class="small muted" style="flex:1;margin:0;min-width:220px"><b>Interno:</b> só a equipe do síndico. <b>Público:</b> eu também posso contar aos moradores.</p><button type="button" class="btn sm" data-act="verComoMorador" data-arg="${id}">O que o morador pode saber</button></div>
  <div class="ficha">
    <nav class="ficha-indice" aria-label="Partes da ficha"><div class="small muted" id="fichaResumo" role="status"></div><div class="bar"><i id="fichaBarra" style="width:0"></i></div>
      <div class="partes">${SECOES_CONDO.map(s => `<button data-act="irSecao" data-arg="${s.k}" data-parte="${s.k}"><span class="marca"></span>${s.curto}</button>`).join('')}</div></nav>
    <form class="ficha-partes" data-ficha="${id}" onsubmit="return false">${SECOES_CONDO.map(s => `<section class="card" id="sec-${s.k}"><div class="row topico"><h2 class="row">${ic(s.icone, 30)} ${s.t}</h2>${s.k === 'moradores' ? '' : seletorAcesso('acesso_' + s.k, ehPublico(c, s.k), s.t)}</div>${s.nota ? `<p class="small muted">${s.nota}</p>` : ''}${s.k === 'dados' ? logoFicha(c) : ''}
      ${s.campos ? `<div class="grid g2">${s.campos.map(f => f.titulo ? `<h3 class="inteiro" ${f.se ? `data-se="${f.k}"` : ''}>${f.titulo}</h3>` : `<div class="${f.inteiro ? 'inteiro' : ''}" ${f.se ? `data-se="${f.k}"` : ''}>${f.linhas ? `<div id="${f.linhas}"></div>` : f.lista ? listaFicha(c, f.lista) : campo(f, c[f.k])}${f.conta ? `<p class="small muted conta" id="${f.conta}"></p>` : ''}</div>`).join('')}</div>` : ''}${s.k === 'administracao' ? ataFicha(c) : ''}${s.lista ? listaFicha(c, s.lista) : ''}
      ${s.k === 'banco' ? `<button type="button" class="btn sm" data-act="copiarBanco" data-arg="${id}">Copiar dados da conta</button>` : ''}
      ${s.k === 'incendio' ? `<p class="small muted">Extintores, mangueiras, elevadores e caixas d’água viram sugestões no <a href="#/inventario/${id}">inventário</a>, com as manutenções obrigatórias.</p>` : ''}
      ${s.k === 'moradores' && !COMPARTILHADO ? `<div class="row"><button type="button" class="btn sm" data-act="linkCadastro" data-arg="${id}|morador">Copiar link para moradores</button><button type="button" class="btn sm" data-act="linkCadastro" data-arg="${id}|fornecedor">Copiar link para fornecedores</button></div>` : ''}</section>`).join('')}
      <div class="row"><button type="button" class="btn danger" data-act="excluirCondo" data-arg="${id}">Excluir condomínio</button><span class="small muted cresce">O que faltar, você completa depois.</span><button type="button" class="btn pri" data-act="concluirFicha" data-arg="${id}">Concluir</button></div></form>
  </div>`;
};
const logoFicha = c => `<div class="row mb"><span class="logo-ficha">${c.logo ? `<img src="${esc(c.logo)}" alt="Logo do condomínio">` : ic('predinho', 40)}</span><div><label class="btn sm">${c.logo ? 'Trocar logo' : 'Colocar logo'}<input type="file" accept="image/*" id="fichaLogo" class="vis-oculto"></label>${c.logo ? ` <button type="button" class="btn sm" data-act="tirarLogo" data-arg="${c.id}">Tirar</button>` : ''}<div class="small muted">Aparece na lista e na página de cadastro dos moradores.</div></div></div>`;
// o contato geral e, no prestador, o tipo de gás e cada contato da empresa
const detalhesDoItem = x => { const L = [[x.tipoGas && `Gás ${x.tipoGas.toLowerCase()}`, x.telefone, x.email, x.obs].filter(Boolean).join(' · '), ...(x.contatos || []).map(linhaSetor)].filter(Boolean); return L.length ? L : ['Sem contato ainda']; };
function listaFicha(c, lista) {
  const L = LISTAS_FICHA[lista], itens = c[lista] || [];
  return `${L.titulo ? `<h3>${L.titulo}</h3>` : ''}${itens.length ? `<div class="contatos">${itens.map(x => `<div class="row"><div><b>${esc(nomeItem(L, x))}</b> ${nomeItem(L, x) !== x[L.chave] ? tag(x[L.chave], 'azul') : ''}${(L.detalhes ? [L.detalhes(x)] : detalhesDoItem(x)).map(d => `<div class="small muted">${esc(d)}</div>`).join('')}</div>${lista === 'setores' ? seletorAcesso('contato_' + x.id, contatoPublico(c, x), x.nome || x[L.chave]) : ''}<button type="button" class="btn sm" data-act="fichaItem" data-arg="${c.id}|${lista}|${x.id}" aria-label="Editar ${esc(nomeItem(L, x))}">Editar</button><button type="button" class="btn sm" data-act="tirarItemFicha" data-arg="${c.id}|${lista}|${x.id}" aria-label="Tirar ${esc(nomeItem(L, x))}">Tirar</button></div>`).join('')}</div>` : `<p class="small muted">${L.vazio}</p>`}
    <div class="row">${atalhosDaFicha(lista).map(a => `<button type="button" class="btn sm" data-act="fichaItem" data-arg="${c.id}|${lista}||${a}">+ ${a}</button>`).join('')}${L.atalhos.length > 8 ? `<button type="button" class="btn sm" data-act="fichaItem" data-arg="${c.id}|${lista}||">Outro serviço…</button>` : ''}</div>`;
}
// 59: lista comprida de atalhos mostra só os 6 mais usados nos prédios; o resto fica em "Outro serviço…"
const atalhosDaFicha = lista => { const L = LISTAS_FICHA[lista]; if (L.atalhos.length <= 8) return L.atalhos;
  const usos = {}; db.condominios.forEach(x => (x[lista] || []).forEach(i => { usos[i[L.chave]] = (usos[i[L.chave]] || 0) + 1; }));
  return L.atalhos.filter(a => a !== 'Outro').map((a, i) => [a, usos[a] || 0, i]).sort((p, q) => q[1] - p[1] || p[2] - q[2]).slice(0, 6).map(p => p[0]); };
// uma linha por torre, conforme a quantidade. Só redesenha quando muda a quantidade ou o jeito de falar, para não tirar o cursor do lugar
function linhasTorres(c, n) {
  const el = $('#linhasTorres'), tipo = c.tipoTorre || 'Torre', marca = tipo + n; if (el.dataset.marca === marca) return;
  const nomes = torresDe(c); el.dataset.marca = marca;
  el.innerHTML = n ? `<h3>${tipo}s</h3><div class="grid g2">${Array.from({ length: n }, (_, i) => `<label class="f"><span>${tipo} ${i + 1}</span><input name="torre_${i}" value="${esc(nomes[i] || '')}" placeholder="${i ? 'Nome ou letra' : 'Ex.: Solar'}" autocomplete="off"></label>`).join('')}</div>` : '<p class="small muted">Diga a quantidade e eu abro uma linha para o nome de cada uma.</p>';
}
// as linhas aparecem enquanto a pessoa digita a quantidade
document.addEventListener('input', e => {
  const form = e.target.name === 'torres' && e.target.closest('[data-ficha]'), c = form && condo(form.dataset.ficha);
  if (c) linhasTorres(c, e.target.value === '' ? quantasTorres({ ...c, torres: '' }) : Math.min(MAX_TORRES, Math.max(0, Math.floor(Number(e.target.value)))));
});
// quantas sobram, e o aviso quando os números não batem
function contaReservadas(c, tipo) {
  const [total, uso] = RESERVADAS[tipo], naLista = (c.vagasReservadas || []).filter(v => v.tipo === tipo && v.situacao === 'Em uso').length;
  if (naLista > Number(c[uso] || 0)) return `Na lista abaixo, ${naLista === 1 ? '1 está' : naLista + ' estão'} em uso.`;
  if (!temValor(c[total]) || !temValor(c[uso])) return '';
  return c[uso] > c[total] ? `É mais do que o total, que está ${c[total]}.` : sobraDe(c[total], c[uso]).replace(/^./, x => x.toUpperCase()) + '.';
}
// marca as partes prontas, esconde o que não se aplica e mostra as contas, sem redesenhar a tela
function atualizarFicha(c) {
  const partes = partesFicha(c), n = partes.filter(Boolean).length;
  $('#fichaResumo').textContent = n === partes.length ? 'Ficha completa' : `${n} de ${partes.length} partes preenchidas`;
  $('#fichaBarra').style.width = n / partes.length * 100 + '%';
  for (const s of SECOES_CONDO) { const b = $(`[data-parte="${s.k}"]`), ok = !s.essencial || secaoPronta(c, s); b.classList.toggle('feita', ok); $('.marca', b).innerHTML = ok ? ic('check', 12) : ''; }
  for (const s of SECOES_CONDO) for (const f of s.campos || []) if (f.se) $(`[data-se="${f.k}"]`).hidden = !f.se(c);
  const porConta = c.torres * c.andares * c.aptosAndar;
  $('#contaAptos').textContent = porConta && porConta !== c.unidades ? `Pela conta seriam ${porConta}: ${c.torres} × ${c.andares} andares × ${c.aptosAndar} por andar.` : '';
  linhasTorres(c, quantasTorres(c));
  const soma = Number(c.vagasTravadas || 0) + Number(c.vagasLivres || 0);
  $('#contaVagas').textContent = soma && temValor(c.vagas) && soma !== c.vagas ? `Travadas e destravadas somam ${soma}.` : '';
  for (const [tipo, id] of [['PCD', '#contaPcd'], ['Idoso', '#contaIdoso']]) { const sobra = contaReservadas(c, tipo); $(id).innerHTML = `${sobra ? `<b>${sobra}</b> ` : ''}Fica só com a equipe.`; }
}
document.addEventListener('change', e => {
  const form = e.target.closest('[data-ficha]'); if (!form) return;
  const c = condo(form.dataset.ficha); if (!c) return;
  if (e.target.id === 'fichaLogo') return lerLogo(c, e.target.files[0]);
  if (e.target.name.startsWith('acesso_')) return mudarAcesso(c, e.target);
  if (e.target.name.startsWith('contato_')) return mudarAcessoContato(c, e.target);
  if (e.target.name.startsWith('torre_')) { // a vírgula separa os nomes, então não entra em um nome
    const nomes = torresDe(c); e.target.value = e.target.value.replace(/[,\s]+/g, ' ').trim(); nomes[Number(e.target.name.slice(6))] = e.target.value;
    c.nomesTorres = Array.from(nomes, n => n || '').join(', ').replace(/[,\s]+$/, ''); salvar(); return;
  }
  const f = SECOES_CONDO.flatMap(s => s.campos || []).find(x => x.k === e.target.name); if (!f) return;
  let v = lerCampos([f], form)[f.k];
  if (f.tipo === 'number') { v = e.target.value === '' ? '' : Math.max(0, Number(e.target.value)); e.target.value = v; }
  if (f.k === 'nome' && (!v || nomeRepetido(v, c.id))) { e.target.value = c.nome; if (!v) toast('O nome não pode ficar vazio.'); return; }
  if (f.k === 'slug') { v = linkLivre(v || c.nome, c.id); e.target.value = v; }
  c[f.k] = v;
  // falou das vagas sem responder se tem garagem: é porque tem
  if (!c.garagem && temValor(v) && SECOES_CONDO.find(s => s.k === 'garagem').campos.includes(f)) { c.garagem = 'Sim'; $('[name="garagem"][value="Sim"]', form).checked = true; }
  if (f.k === 'nome') { $('#fichaNome').textContent = v; $$(`#selCondo option[value="${c.id}"], #selCondoM option[value="${c.id}"]`).forEach(o => { o.textContent = v; }); }
  // com torres, andares e apartamentos por andar, o total sai sozinho
  if (['torres', 'andares', 'aptosAndar'].includes(f.k) && !temValor(c.unidades) && c.torres * c.andares * c.aptosAndar) { c.unidades = c.torres * c.andares * c.aptosAndar; $('[name="unidades"]', form).value = c.unidades; }
  salvar(); atualizarFicha(c);
});
function mudarAcesso(c, el) {
  const k = el.name.slice(7), t = TOPICOS.find(x => x.k === k).t, publico = el.value === 'Público';
  // dado sensível: só vira público com um sim
  const sensivel = { banco: 'Deixar a conta do condomínio pública? Eu vou poder passar banco, conta e Pix a qualquer morador que perguntar.',
    corpo: 'Deixar o corpo diretivo público? Eu vou poder passar nome e contato do síndico e dos conselheiros a qualquer morador que perguntar.',
    prestadores: 'Deixar os prestadores públicos? Eu vou poder passar nome e contato das empresas e pessoas que trabalham no prédio a qualquer morador que perguntar.' }[k];
  if (sensivel && publico) {
    $(`[name="${el.name}"][value="Interno"]`, el.form).checked = true;
    return confirmar(sensivel, () => { condo(c.id)[el.name] = 'Público'; }, 'Deixar público');
  }
  c[el.name] = el.value; salvar();
  toast(publico ? `${t}: agora posso contar aos moradores.` : `${t}: fica só com a equipe.`);
}
function mudarAcessoContato(c, el) {
  const x = (c.setores || []).find(i => 'contato_' + i.id === el.name); if (!x) return render();
  x.acesso = el.value; salvar();
  toast(`${x.cargo}${x.nome ? `, ${x.nome}` : ''}: ${el.value === 'Público' ? 'agora posso contar aos moradores.' : 'fica só com a equipe.'}`);
}
// os campos preenchidos de um tópico, um por linha, para ler de uma vez
function linhasDosCampos(c, s) {
  const valor = (f, v) => f.k === 'equipe' ? juntar(v.map(nomeUser)) : f.k === 'nomesTorres' ? juntar(nomesTorresDe(c)) : f.k === 'vagasReservadas' ? juntar(v.map(x => `${x.tipo} ${linhaVaga(x)}${x.situacao ? ', ' + x.situacao.toLowerCase() : ''}`)) : Array.isArray(v) ? juntar(v) : f.tipo === 'date' ? fmt(v) : f.tipo === 'number' ? Number(v).toLocaleString('pt-BR') : v;
  let grupo = ''; const L = [];
  for (const f of s.campos || []) { if (f.titulo) { grupo = f.solto ? '' : f.titulo + ': '; continue; } if (temValor(c[f.k]) && (!f.se || f.se(c))) L.push(`${grupo ? grupo + f.rotulo.toLowerCase() : f.k === 'areas' ? 'O prédio tem' : f.k === 'vagasReservadas' ? 'Vagas reservadas' : f.rotulo}: ${valor(f, c[f.k])}`); }
  return L;
}
// mostra, tópico por tópico, o que a Sindi pode contar aos moradores deste prédio
acoes.verComoMorador = id => {
  const c = condo(id), p = fichaPublica(c);
  const bloco = s => {
    const L = linhasDosCampos(p, s);
    if (s.k === 'prestadores') L.push(...(p.prestadores || []).flatMap(x => linhasPrest(x)));
    else if (!s.campos) for (const x of p[s.lista] || []) L.push(`${x[LISTAS_FICHA[s.lista].chave]}: ${[x.nome, contatoDe(x)].filter(Boolean).join(' · ')}`);
    return `<h3>${s.t}</h3>${L.length ? `<ul>${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="small muted">Público, mas ainda sem nada preenchido.</p>'}`;
  };
  const doContato = { k: 'setores', t: LISTAS_FICHA.setores.titulo, lista: 'setores' }, guardados = (c.setores || []).filter(x => !contatoPublico(c, x));
  const pub = [...TOPICOS.filter(s => ehPublico(c, s.k)), ...(p.setores.length ? [doContato] : [])], int = [...TOPICOS.filter(s => !ehPublico(c, s.k)).map(s => s.t), ...guardados.map(x => `${x.cargo} da administradora`)];
  abrirModal({ titulo: 'O que o morador pode saber', largo: true, corpo: `<p>É isto que eu posso contar a um morador do ${esc(c.nome)}, quando ele perguntar.</p>${pub.map(bloco).join('') || '<p class="muted">Nenhum tópico público. Tudo fica com a equipe.</p>'}${int.length ? `<h3>Fica só com a equipe</h3><p>${int.map(esc).join(' · ')}</p>` : ''}` });
};
// a logo é reduzida antes de guardar, para não encher o navegador
function lerLogo(c, arq) {
  if (!arq) return;
  const img = new Image(), url = URL.createObjectURL(arq);
  img.onload = () => { const k = Math.min(1, 240 / Math.max(img.width, img.height)), t = document.createElement('canvas'); t.width = Math.max(1, Math.round(img.width * k)); t.height = Math.max(1, Math.round(img.height * k)); t.getContext('2d').drawImage(img, 0, 0, t.width, t.height); c.logo = t.toDataURL('image/png'); URL.revokeObjectURL(url); salvar(); render(); };
  img.onerror = () => { URL.revokeObjectURL(url); toast('Não consegui abrir essa imagem. Quer tentar outra?'); };
  img.src = url;
}
acoes.tirarLogo = id => { condo(id).logo = ''; salvar(); render(); };
acoes.irSecao = k => { const s = $('#sec-' + k); if (s) s.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
acoes.concluirFicha = id => { condo(id).fichaVista = true; acoes.abrirCondo(id); toast('Guardado. Pode me perguntar sobre este prédio quando quiser.'); };
acoes.fichaItem = arg => {
  const [id, lista, itemId, preset] = arg.split('|'); const c = condo(id), L = LISTAS_FICHA[lista], x = (c[lista] || []).find(i => i.id === itemId);
  formulario({ titulo: x ? L.edita : L.novo, campos: L.campos, largo: L.largo, valores: L.ler ? L.ler(x || { [L.chave]: preset }, c) : x || { [L.chave]: preset }, aoSalvar: d => {
    if (L.guardar) d = L.guardar(d);
    const f = lista === 'prestadores' && db.fornecedores.find(y => semAcento(y.nome) === semAcento(d.nome));
    if (f) { d.telefone = d.telefone || f.celular || ''; d.email = d.email || f.email || ''; }
    const atual = x && (c[lista] || []).find(i => i.id === itemId); // procura de novo: outra pessoa pode ter mudado a lista
    if (atual) Object.assign(atual, d); else c[lista] = [...(c[lista] || []), { id: uid('x'), ...d }];
  } });
};
acoes.tirarItemFicha = arg => { const [id, lista, itemId] = arg.split('|'); const c = condo(id), antes = c[lista]; c[lista] = antes.filter(x => x.id !== itemId); salvar(); render(); toast(LISTAS_FICHA[lista].tirado || 'Contato tirado da ficha.', { desfazer: () => { c[lista] = antes; } }); };

// ---------- primeiros passos: o que falta montar num condomínio cadastrado do zero ----------
function primeirosPassos(id) {
  const c = condo(id); if (!c || !c.criadoEm) return '';
  const tem = lista => lista.some(x => x.condoId === id);
  const passos = [
    [c.fichaVista || partesFicha(c).every(Boolean), 'Preencher a ficha do prédio', 'Estrutura, áreas comuns, garagem, contatos. Depois é só me perguntar.', `data-go="#/condominio/${id}"`],
    [tem(db.documentos), 'Guardar o primeiro documento', 'Regimento, contrato ou seguro. Eu aviso antes de vencer.', 'data-act="novoDoc"'],
    [(db.inventario[id]?.itens || []).length > 0, 'Montar o inventário', 'Locais e equipamentos do prédio: elevador, bomba, extintor.', `data-go="#/inventario/${id}"`],
    [tem(db.atividades), 'Cadastrar a primeira atividade', 'Escreva do seu jeito. Eu organizo e você confere.', 'data-go="#/nova"'],
    [tem(db.conversas), 'Simular a mensagem de um morador', 'Veja como eu atendo e o que eu passo para você.', 'data-act="primeiraConversa"'],
  ];
  const feitos = passos.filter(p => p[0]).length;
  if (feitos === passos.length) return '';
  return `<section class="secao"><div class="etiqueta">Primeiros passos</div><div class="card"><h3>${esc(c.nome)}<span class="spacer"></span>${tag(`${feitos} de ${passos.length}`, 'azul')}</h3>
    <div class="steps">${passos.map(([ok, t, d, abrir], n) => `<div class="step ${ok ? 'feito' : ''}"><div class="bola">${ok ? ic('check', 16) : n + 1}</div><div class="cresce"><b>${t}</b><div class="small muted">${d}</div></div>${ok ? '' : `<button class="btn sm" ${abrir} aria-label="${t}">Começar</button>`}</div>`).join('')}</div></div></section>`;
}
acoes.primeiraConversa = () => { location.hash = '#/whatsapp'; setTimeout(() => acoes.simular(), 60); };

// ---------- o que a ficha sugere para o inventário: [nome, categoria, quantidade] ----------
const sugestoesFicha = c => [['Caixa d’água', 'Caixa d’água', c.aguaQtd], ['Elevador social', 'Elevador', c.elevSocial], ['Elevador de serviço', 'Elevador', c.elevServico], ['Extintor de pó químico', 'Extintor', c.extPo], ['Extintor de água', 'Extintor', c.extAgua], ['Extintor de CO₂', 'Extintor', c.extCo2], ['Mangueira de incêndio', 'Hidrante', c.mangueiras],
  ['Piscina', 'Piscina', areasDe(c).includes('Piscina') ? 1 : 0], ['Playground', 'Playground', areasDe(c).includes('Playground') ? 1 : 0]].filter(s => s[2] > 0);

// ---------- respostas da Sindi com a ficha ----------
const conta = (n, um, varios) => `${Number(n).toLocaleString('pt-BR')} ${Number(n) === 1 ? um : varios}`;
const juntar = L => L.length > 1 ? L.slice(0, -1).join(', ') + ' e ' + L.at(-1) : L[0] || '';
const contados = pares => juntar(pares.filter(p => temValor(p[0])).map(p => conta(...p)));
const reservatorio = (c, k, um, varios) => temValor(c[k + 'Qtd']) ? conta(c[k + 'Qtd'], um, varios) + (c[k + 'Litros'] > 0 ? `, com ${Number(c[k + 'Litros']).toLocaleString('pt-BR')} litros ${c[k + 'Qtd'] > 1 ? `cada (${(c[k + 'Qtd'] * c[k + 'Litros']).toLocaleString('pt-BR')} no total)` : ''}`.trimEnd() : '') + '.' : '';
const contatoDe = x => [x.telefone, x.email, x.obs].filter(Boolean).join(' · ') || 'sem contato na ficha';
const linhaSetor = x => `${x.cargo}: ${[x.nome, contatoDe(x)].filter(Boolean).join(' · ')}`;
// se a pergunta cita este contato, pelo cargo, pelo serviço ou pelo nome de quem responde
const GERAIS = ['administradora', 'condominio', 'predio', 'contato', 'telefone', 'email', 'responsavel', 'setor', 'conta'];
function citado(texto, t) {
  const W = t.split(/[^a-z0-9]+/).filter(w => !GERAIS.includes(w)).map(w => w.length > 3 ? w.replace(/(es|s)$/, '') : w);
  return semAcento(texto).split(/[^a-z0-9]+/).some(x => !GERAIS.includes(x) && W.some(w => w.length > 3 ? x.startsWith(w) : ['rh', 'dp', 'ti', 'sac', 'gas'].includes(w) && x === w));
}
const setoresNoTexto = (c, t) => (c.setores || []).filter(s => citado(`${s.cargo} ${s.nome || ''}`, t));
const prestNoTexto = (c, t) => (c.prestadores || []).filter(p => citado(`${p.servico} ${p.nome}`, t));
const cargosNoTexto = (p, t) => (p.contatos || []).filter(x => citado(x.cargo, t));
// o prestador e os contatos da empresa. Se a pergunta cita um cargo, vem só ele
function linhasPrest(p, t = '') {
  const quer = cargosNoTexto(p, t), servico = p.servico + (p.tipoGas ? ` (${p.tipoGas.toLowerCase()})` : '');
  if (quer.length) return quer.map(x => `${servico}, ${p.nome} · ${linhaSetor(x)}`);
  const geral = p.telefone || p.email || p.obs || !p.contatos?.length ? ' · ' + contatoDe(p) : '';
  return [`${servico}: ${p.nome}${geral}`, ...(p.contatos || []).map(x => `${servico} · ${linhaSetor(x)}`)];
}
const frase = t => t ? t + '.' : '';
// se: quando a pergunta é deste assunto · coisa: basta perguntar "quantos" ou "tem"
// quem pode ouvir a resposta não se decide aqui: o morador só é respondido com a fichaPublica
const ASSUNTOS_FICHA = [
  { k: 'banco', nome: 'a conta', se: /dados? bancari|conta bancaria|conta d[oe] (condominio|predio)|qual .{0,6}banco|\bagencia\b|\bpix\b/, txt: c => [(c.banco || c.bancoNum) && `Banco: ${[c.bancoNum, c.banco].filter(Boolean).join(' · ')}`, c.agencia && `Agência: ${c.agencia}`, c.conta && `Conta${c.tipoConta ? ' ' + c.tipoConta.toLowerCase() : ''}: ${c.conta}`, c.titular && `Titular: ${c.titular}`, c.pix && `Pix: ${c.pix}`].filter(Boolean).join('\n') },
  { k: 'corpo', nome: 'o corpo diretivo', se: /subsindic|conselh|suplente|corpo diretivo/, txt: (c, t) => { const F = { subsindic: 'Subsíndico', president: 'Presidente do conselho', suplente: 'Suplente', conselheir: 'Conselheiro' }, quer = Object.keys(F).filter(p => t.includes(p)).map(p => F[p]); return (c.corpo || []).filter(x => !quer.length || quer.includes(x.funcao)).map(x => `${x.funcao}: ${x.nome} · ${contatoDe(x)}`).join('\n'); } },
  { k: 'administracao', nome: 'o síndico e o mandato', se: /\bmandato|quem e [oa] sindic|sindic[oa] responsavel|nome d[oa] sindic/, txt: c => [c.sindico && `Síndico responsável: ${c.sindico}`, (c.mandatoInicio || c.mandato) && `Mandato: ${c.mandatoInicio ? 'desde ' + fmt(c.mandatoInicio) : ''}${c.mandato ? ' até ' + fmt(c.mandato) : ''}`.replace(/: +/, ': ')].filter(Boolean).join('\n') },
  { k: 'administracao', nome: 'a administradora', se: /administradora/, txt: (c, t) => {
    const quer = setoresNoTexto(c, t); if (quer.length) return quer.map(linhaSetor).join('\n');
    return [c.administradora && `Administradora: ${c.administradora}`, ...(/contato|telefone|setor|falar/.test(t) ? (c.setores || []).map(linhaSetor) : [])].filter(Boolean).join('\n'); } },
  { k: 'administracao', nome: 'quem da equipe cuida do prédio', se: /quem (da equipe )?cuida/, txt: c => juntar((c.equipe || []).map(nomeUser)) },
  { k: 'dados', nome: 'o CNPJ', se: /\bcnpj\b/, txt: c => c.cnpj && `CNPJ: ${c.cnpj}` },
  { k: 'dados', nome: 'o endereço', se: /\bendereco|\bcep\b/, txt: c => c.endereco && enderecoDe(c) },
  { k: 'contato', nome: 'o contato do condomínio', se: /(telefone|e-?mail|contato) d[oe] (condominio|predio|residencial|edificio)/, txt: c => [c.telefone, c.email].filter(Boolean).join(' · ') },
  { k: 'estrutura', nome: 'a construtora e a entrega', se: /construtora|habite-?se|entrega do predio|idade do predio|predio foi entregue/, txt: c => [c.construtora && `Construtora: ${c.construtora}`, c.entrega && `Entrega: ${fmt(c.entrega)}`].filter(Boolean).join('\n') },
  { k: 'estrutura', nome: 'se há funcionário próprio', se: /funcionarios? propri/, txt: c => c.funcProprio && c.funcProprio !== 'Não sei' ? (c.funcProprio === 'Sim' ? 'Sim, tem funcionário próprio.' : 'Não, só equipe terceirizada.') : '' },
  { k: 'estrutura', nome: 'as caixas d’água', coisa: 'caixas? d.?agua|caixas? de agua', mais: 'capacidade|litros', txt: c => reservatorio(c, 'agua', 'caixa d’água', 'caixas d’água') },
  { k: 'estrutura', nome: 'as caixas de esgoto', coisa: 'caixas? de esgoto', mais: 'capacidade|litros', txt: c => reservatorio(c, 'esgoto', 'caixa de esgoto', 'caixas de esgoto') },
  { k: 'estrutura', nome: 'as caixas de gordura', coisa: 'caixas? de gordura', mais: 'capacidade|litros', txt: c => reservatorio(c, 'gordura', 'caixa de gordura', 'caixas de gordura') },
  { k: 'incendio', nome: 'o sistema de incêndio', coisa: 'extintor(es)?|mangueiras?|portas? corta.?fogo|sistema de incendio', txt: (c, t) => {
    const P = [['po|quimico', c.extPo, 'extintor de pó químico', 'extintores de pó químico'], ['agua', c.extAgua, 'extintor de água', 'extintores de água'], ['co2', c.extCo2, 'extintor de CO₂', 'extintores de CO₂'], ['mangueiras?', c.mangueiras, 'mangueira de incêndio', 'mangueiras de incêndio'], ['portas?', c.portasFogo, 'porta corta-fogo', 'portas corta-fogo']];
    const quer = P.filter(p => new RegExp(`\\b(${p[0]})\\b`).test(t)), L = quer.length ? quer : /extintor/.test(t) ? P.slice(0, 3) : P, total = !quer.length && /extintor/.test(t) ? L.reduce((s, p) => s + Number(p[1] || 0), 0) : 0;
    const r = total ? contados(L.filter(p => p[1] > 0).map(p => [p[1], p[2].replace('extintor ', ''), p[3].replace('extintores ', '')])) : contados(L.map(p => p.slice(1))); return frase(total ? `${conta(total, 'extintor', 'extintores')}: ${r}` : r); } },
  { k: 'garagem', nome: 'a garagem', coisa: 'garagem|garagens|vagas?( de| para| pcd| idosos?)?', mais: 'cobert|sortei|rotativ|travad|onde fica|sobra', txt: (c, t, morador) => morador && /visitante|alug|minha/.test(t) ? '' : c.garagem === 'Sim' && /pcd|\bidos/.test(t) ? textoReservadas(c, /pcd/.test(t) ? 'PCD' : 'Idoso') : c.garagem === 'Sim' && /motos?\b/.test(t) && temValor(c.vagasMoto) ? conta(c.vagasMoto, 'vaga de moto', 'vagas de moto') + '.' : c.garagem === 'Não' ? 'Este condomínio não tem garagem.' : c.garagem !== 'Sim' ? '' : [`Tem garagem${{ Coberta: ' coberta', Descoberta: ' descoberta', 'As duas': ' coberta e descoberta' }[c.garagemTipo] || ''}`, contados([[c.vagas, 'vaga', 'vagas'], [c.vagasTravadas, 'travada', 'travadas'], [c.vagasLivres, 'destravada', 'destravadas'], [c.vagasMoto, 'de moto', 'de moto'], [c.vagasPcd, 'PCD', 'PCD'], [c.vagasIdoso, 'de idoso', 'de idoso']]), c.rotativas === 'Sim' ? 'As vagas são rotativas, com sorteio' : c.rotativas === 'Não' ? 'As vagas não são rotativas' : ''].filter(Boolean).join('. ') + '.' },
  { k: 'estrutura', nome: 'os elevadores', coisa: 'elevador(es)?', mais: 'tipos? de', txt: c => temValor(c.elevSocial) || temValor(c.elevServico) ? frase(`${conta(Number(c.elevSocial || 0) + Number(c.elevServico || 0), 'elevador', 'elevadores')}: ${contados([[c.elevSocial, 'social', 'sociais'], [c.elevServico, 'de serviço', 'de serviço']])}`) : '' },
  { k: 'estrutura', nome: 'torres, andares e apartamentos', coisa: 'torres?|blocos?|andar(es)?|unidades?|apartamentos?|aptos?', txt: c => frase([contados([[c.torres, ...(c.tipoTorre === 'Bloco' ? ['bloco', 'blocos'] : ['torre', 'torres'])], [c.andares, 'andar', 'andares'], [c.aptosAndar, 'apartamento por andar', 'apartamentos por andar']]), nomesTorresDe(c).length && `${c.tipoTorre === 'Bloco' ? 'Blocos' : 'Torres'}: ${juntar(nomesTorresDe(c))}`, temValor(c.unidades) && `No total, ${conta(c.unidades, 'apartamento', 'apartamentos')}`].filter(Boolean).join('. ')) },
];
const PROBLEMA = /quebr|vazand|vazament|vencid|\bparad|barulho|estrag|suj[oa]|entupi|problema|preso|presa|nao (abre|fecha|funciona)/;
const OUTRO_ASSUNTO = /orcament|atividade|manutenc|documento|contrato|atrasad|chamado|conversa|pagament/;
// "quantos X", "tem X", "X: quantos" e, nos assuntos com mais palavras, "capacidade da X"
function perguntaSobre(a, t) {
  if (a.se) return a.se.test(t);
  if (PROBLEMA.test(t) || OUTRO_ASSUNTO.test(t) || !new RegExp(`\\b(${a.coisa})\\b`).test(t)) return false;
  const sobra = t.replace(new RegExp(`\\b(${a.coisa})\\b`, 'g'), ' ').split(/[^a-z0-9]+/).filter(w => w && !['o', 'a', 'os', 'as', 'de', 'do', 'da', 'dos', 'das', 'no', 'na', 'e', 'condominio', 'predio', 'social', 'sociais', 'servico', 'po', 'quimico', 'co2', 'agua', 'pcd', 'idoso', 'idosos', 'moto', 'motos', 'incendio'].includes(w));
  return new RegExp(`quant[oa]s?\\b.*\\b(${a.coisa})\\b|\\b(${a.coisa})\\b.*\\bquant|\\b(tem|ha|possui|existem?)\\s+(um |uma |algum |alguma )?(${a.coisa})\\b${a.mais ? '|' + a.mais : ''}`).test(t) || !sobra.length;
}
const condoNoTexto = t => db.condominios.filter(c => semAcento(c.nome).split(/\s+/).filter(w => w.length > 4 && !['condominio', 'residencial', 'edificio', 'torre'].includes(w)).some(w => new RegExp(`\\b${w.replace(/[^a-z0-9]/g, '.')}\\b`).test(t)));
const areaNoTexto = t => AREAS.find(a => t.includes(semAcento(a)) || (a === 'Quadra' && /\bquadra/.test(t)));
// o síndico pergunta: responde do prédio citado, do selecionado ou de todos
function responderFicha(q) {
  const t = semAcento(q), A = assuntoDe(t, db.condominios), pedeAta = /\bata\b/.test(t) && !/assembleia/.test(t); if (!A && !pedeAta) return null;
  const citados = condoNoTexto(t), L = citados.length ? citados : db.ui.condo ? [condo(db.ui.condo)].filter(Boolean) : db.condominios;
  if (pedeAta) return { html: `<p style="margin:0 0 8px">Ata de eleição do síndico:</p>${L.map(c => { const d = ataDe(c.id); return `<p style="margin:0 0 8px"><b>${esc(c.nome)}</b><br>${d ? `<button class="btn sm" data-act="abrirDoc" data-arg="${d.id}">Abrir ata de eleição</button>` : `Ainda não tenho. <button class="link" data-act="incluirAta" data-arg="${c.id}">Incluir em Documentos</button>`}</p>`; }).join('')}`, fonte: 'Documentos' };
  const R = L.map(c => [c, A.txt(c, t) || '']), sim = R.filter(r => r[1]), nao = R.filter(r => !r[1]);
  if (A.opcional && !sim.length) return null;
  const falta = nao.length && !A.opcional ? `<p class="small">Ainda não tenho ${esc(A.nome)} de: ${nao.map(([c]) => `<a href="#/condominio/${c.id}/${A.k}">${esc(c.nome)}</a>`).join(', ')}. Quer preencher?</p>` : '';
  return { html: sim.map(([c, x]) => `<p style="margin:0 0 8px"><b>${esc(c.nome)}</b><br>${esc(x).replace(/\n/g, '<br>')}</p>`).join('') + falta, fonte: sim.length ? 'Ficha do condomínio' : '' };
}
// de que parte da ficha é a pergunta, olhando os condomínios dados
function assuntoDe(t, condos) {
  let A = null;
  // o setor da administradora vale mesmo sem dizer "administradora": "telefone do financeiro", "quem cuida da cobrança"
  const pedeContato = /telefone|contato|whats|e-?mail|numero d|quem e|chamar|falar com/.test(t);
  if ((pedeContato || /cuida|responsavel/.test(t)) && !/administradora/.test(t) && condos.some(c => setoresNoTexto(c, t).length)) {
    // "financeiro da portaria" é da portaria, não da administradora
    A = { k: 'administracao', nome: 'esse contato', txt: c => { const P = prestNoTexto(c, t), doCargo = P.filter(p => cargosNoTexto(p, t).length); return [...(doCargo.length ? [] : setoresNoTexto(c, t).map(x => `Administradora · ${linhaSetor(x)}`)), ...(doCargo.length ? doCargo : P).flatMap(p => linhasPrest(p, t))].join('\n'); } };
  }
  if (!A && pedeContato && !ASSUNTOS_FICHA.some(a => a.se && a.se.test(t))) {
    A = { k: 'prestadores', nome: 'esse contato', txt: c => prestNoTexto(c, t).flatMap(p => linhasPrest(p, t)).join('\n'), opcional: true };
  }
  if (!A && /prestador/.test(t)) A = { k: 'prestadores', nome: 'os prestadores', txt: c => (c.prestadores || []).flatMap(p => linhasPrest(p)).join('\n') };
  if (!A && !PROBLEMA.test(t) && !OUTRO_ASSUNTO.test(t)) {
    const area = areaNoTexto(t);
    if (/(quais|que|lista).{0,12}areas?\b|^areas? comu/.test(t)) A = { k: 'areas', nome: 'as áreas comuns', txt: c => juntar(areasDe(c)) };
    else if (area && /\b(tem|ha|possui|existe)\b/.test(t)) A = { k: 'areas', nome: 'as áreas comuns', txt: c => areasDe(c).length ? (areasDe(c).includes(area) ? `Sim, tem ${area.toLowerCase()}.` : `Não tem ${area.toLowerCase()} na ficha.`) : '' };
  }
  return A || ASSUNTOS_FICHA.find(a => perguntaSobre(a, t));
}
// o morador pergunta: só o que é público, e só do prédio dele
function fichaParaMorador(q, condoId) {
  const t = semAcento(q), inteira = condo(condoId); if (!inteira || PROBLEMA.test(t)) return null;
  const c = fichaPublica(inteira);
  const fonte = 'Ficha do condomínio', area = areaNoTexto(t), tem = areasDe(c);
  if (/(quais|que).{0,12}areas?\b/.test(t) && tem.length) return { resposta: `O condomínio tem: ${juntar(tem)}.`, fonte };
  if (area && tem.length && !tem.includes(area) && /\?|horario|\btem\b|posso|reserv/.test(t)) return { resposta: `Pelo que tenho aqui, o condomínio não tem ${area.toLowerCase()}.`, fonte };
  if (area && tem.includes(area) && /\btem\b/.test(t) && !/horario|regra|reserv/.test(t)) return { resposta: `Tem, sim: ${area.toLowerCase()}.`, fonte };
  const A = area ? null : assuntoDe(t, [c]); // de área comum, regra e horário vêm do regimento
  const r = (A && A.txt(c, t, true)) || ASSUNTOS_FICHA.filter(a => perguntaSobre(a, t)).map(a => a.txt(c, t, true)).find(Boolean);
  return r ? { resposta: r, fonte } : null;
}
