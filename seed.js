// Dados de exemplo (fictícios). As datas são relativas a hoje para o app sempre parecer vivo.
function criarDadosIniciais() {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const d = n => { const x = new Date(hoje); x.setDate(x.getDate() + n); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };

  // ficha de exemplo: o que cada prédio tem. O que é igual em todos fica em comum
  const pessoa = (id, funcao, nome, n) => ({ id, funcao, nome, email: `${nome.split(' ')[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}@exemplo.com`, telefone: `(11) 90000-${n}` });
  const presta = (id, servico, nome, telefone, email = '', obs = '') => ({ id, servico, nome, telefone, email, obs });
  const setor = (id, cargo, nome, n) => { const { funcao, ...p } = pessoa(id, '', nome, n); return { ...p, cargo }; };
  const setoresAdm = acesso => [{ id: 'sac', cargo: 'SAC', nome: '', telefone: '(11) 90000-5000, 0800 000 5000', email: 'contato@administradora.exemplo.com', acesso }, setor('x21', 'Gerente', 'Renata Melo', '5001'), setor('x24', 'Assistente', 'Davi Nunes', '5004'), setor('x22', 'Financeiro', 'Otávio Reis', '5002'), setor('x23', 'Notificações', 'Joana Pires', '5003')];
  const comum = { cidade: 'São Paulo', uf: 'SP', complemento: '', administradora: 'Administradora Exemplo', mandatoInicio: d(-330), banco: 'Banco Exemplo', bancoNum: '000', tipoConta: 'Corrente', agencia: '0001', funcProprio: 'Sim', garagem: 'Sim', fluxoMorador: 'Aprovação', outrasAreas: '' };
  const condominios = [
    { ...comum, setores: setoresAdm('Público'), acesso_administracao: 'Público', id: 'c1', nome: 'Residencial Jardim das Acácias', slug: 'jardim-das-acacias', cnpj: '12.345.678/0001-01', unidades: 120, mandato: d(400), cep: '01000-001', endereco: 'Rua das Acácias', numero: '100', bairro: 'Jardim Exemplo', email: 'acacias@exemplo.com', telefone: '(11) 90000-2001', sindico: 'Ana Ribeiro', equipe: ['u1', 'u3'], conta: '10001-1', titular: 'Residencial Jardim das Acácias', pix: 'acacias@exemplo.com',
      tipoTorre: 'Bloco', torres: 2, nomesTorres: 'A, B', andares: 10, aptosAndar: 6, entrega: '2012-05-10', construtora: 'Construtora Exemplo', elevSocial: 2, elevServico: 2, aguaQtd: 4, aguaLitros: 10000, esgotoQtd: 4, esgotoLitros: 1000, gorduraQtd: 2, gorduraLitros: 500,
      areas: ['Academia', 'Piscina', 'Quadra', 'Playground', 'Salão de festas', 'Churrasqueira', 'Jardim'], extPo: 8, extAgua: 6, extCo2: 0, mangueiras: 20, portasFogo: 22, garagemTipo: 'Coberta', vagas: 130, vagasTravadas: 40, vagasLivres: 90, vagasMoto: 12, vagasPcd: 4, pcdUso: 3, vagasIdoso: 6, idosoUso: 6, rotativas: 'Não',
      vagasReservadas: [{ id: 'g1', tipo: 'PCD', numero: '12', local: 'Subsolo 1, ao lado do elevador', situacao: 'Livre' }, { id: 'g2', tipo: 'Idoso', numero: '20', local: 'Térreo, perto da portaria', situacao: 'Em uso' }],
      corpo: [pessoa('x1', 'Subsíndico', 'Helena Prado', '3001'), pessoa('x2', 'Presidente do conselho', 'Roberto Dias', '3002'), pessoa('x3', 'Conselheiro', 'Lúcia Campos', '3003'), pessoa('x4', 'Suplente', 'Igor Melo', '3004')],
      prestadores: [presta('x5', 'Elevadores', 'Elevadores Ascenda', '(11) 90000-1001', 'contato@ascenda.com', 'plantão 24 horas'), { ...presta('x6', 'Portaria', 'Portaria Exemplo', '(11) 90000-4001'), contatos: [{ cargo: 'Supervisor', nome: 'Marta Lima', telefone: '(11) 90000-4005', email: 'marta@exemplo.com' }, { cargo: 'Financeiro', nome: 'Caio Duarte', telefone: '(11) 90000-4006', email: 'caio@exemplo.com' }] }, presta('x7', 'Zelador', 'Antônio', '(11) 90000-4002'), presta('x8', 'Bombas', 'HidroFix Encanamentos', '(11) 90000-1002', 'paula@hidrofix.com')] },
    { ...comum, setores: setoresAdm('Interno'), id: 'c2', nome: 'Edifício Vila Serena', slug: 'vila-serena', cnpj: '23.456.789/0001-02', unidades: 48, mandato: d(220), cep: '01000-002', endereco: 'Rua Serena', numero: '48', bairro: 'Vila Exemplo', email: 'serena@exemplo.com', telefone: '(11) 90000-2002', sindico: 'Ana Ribeiro', equipe: ['u1', 'u3'], conta: '10002-2', titular: 'Edifício Vila Serena', pix: 'serena@exemplo.com',
      tipoTorre: 'Torre', torres: 1, andares: 12, aptosAndar: 4, entrega: '1998-09-20', construtora: 'Construtora Exemplo', elevSocial: 1, elevServico: 1, aguaQtd: 2, aguaLitros: 12000, esgotoQtd: 2, esgotoLitros: 1000, gorduraQtd: 1, gorduraLitros: 500,
      areas: ['Salão de festas', 'Bicicletário'], extPo: 12, extAgua: 12, extCo2: 2, mangueiras: 12, portasFogo: 12, garagemTipo: 'Coberta', vagas: 48, vagasTravadas: 20, vagasLivres: 28, vagasMoto: 4, vagasPcd: 1, rotativas: 'Sim',
      corpo: [pessoa('x1', 'Subsíndico', 'Marcelo Reis', '3011'), pessoa('x2', 'Conselheiro', 'Vera Nunes', '3012')], prestadores: [presta('x5', 'Elevadores', 'Elevadores Ascenda', '(11) 90000-1001', 'contato@ascenda.com'), presta('x6', 'Zelador', 'Cícero', '(11) 90000-4012')] },
    { ...comum, setores: setoresAdm('Interno'), id: 'c3', nome: 'Condomínio Parque das Águas', slug: 'parque-das-aguas', cnpj: '34.567.890/0001-03', unidades: 240, mandato: d(90), cep: '01000-003', endereco: 'Avenida das Águas', numero: '2400', bairro: 'Parque Exemplo', email: 'aguas@exemplo.com', telefone: '(11) 90000-2003', sindico: 'Ana Ribeiro', equipe: ['u1', 'u2'], conta: '10003-3', titular: 'Condomínio Parque das Águas', pix: 'aguas@exemplo.com',
      tipoTorre: 'Torre', torres: 4, andares: 15, aptosAndar: 4, entrega: '2019-03-15', construtora: 'Construtora Exemplo', elevSocial: 4, elevServico: 4, aguaQtd: 8, aguaLitros: 15000, esgotoQtd: 8, esgotoLitros: 1000, gorduraQtd: 4, gorduraLitros: 1000,
      areas: ['Academia', 'Piscina', 'Quadra', 'Brinquedoteca', 'Playground', 'Salão de festas', 'Salão de jogos', 'Churrasqueira', 'Espaço pet', 'Bicicletário'], extPo: 60, extAgua: 60, extCo2: 8, mangueiras: 60, portasFogo: 64, garagemTipo: 'As duas', vagas: 280, vagasTravadas: 60, vagasLivres: 220, vagasMoto: 30, vagasPcd: 8, rotativas: 'Não',
      corpo: [pessoa('x1', 'Subsíndico', 'Patrícia Gomes', '3021'), pessoa('x2', 'Presidente do conselho', 'Nelson Alves', '3022')], prestadores: [presta('x5', 'Portaria', 'Portaria Exemplo', '(11) 90000-4001'), presta('x6', 'Limpeza', 'Limpa Mais Serviços', '(11) 90000-1005', 'sergio@limpamais.com')] },
    // este fica pela metade, para mostrar como a Sindi avisa o que falta
    { id: 'c4', nome: 'Torre Monte Azul', slug: 'torre-monte-azul', cnpj: '45.678.901/0001-04', unidades: 64, mandato: d(600), fluxoMorador: 'Aprovação', cep: '01000-004', endereco: 'Rua do Monte', numero: '64', bairro: 'Monte Exemplo', cidade: 'São Paulo', uf: 'SP', tipoTorre: 'Torre', torres: 1, andares: 16, aptosAndar: 4, areas: ['Brinquedoteca', 'Coworking'] },
  ];
  const usuarios = [
    { id: 'u1', nome: 'Ana Ribeiro', email: 'ana@sindi.app', papel: 'Síndica profissional', status: 'Ativo' },
    { id: 'u2', nome: 'Bruno Lima', email: 'bruno@sindi.app', papel: 'Gerente predial', status: 'Ativo' },
    { id: 'u3', nome: 'Carla Souza', email: 'carla@sindi.app', papel: 'Assistente', status: 'Ativo' },
  ];
  const fornecedores = [
    { id: 'f1', nome: 'Elevadores Ascenda', doc: '11.111.111/0001-11', contato: 'Marcos', email: 'contato@ascenda.com', celular: '(11) 90000-1001', servicos: 'Elevadores', avaliacao: 5 },
    { id: 'f2', nome: 'HidroFix Encanamentos', doc: '22.222.222/0001-22', contato: 'Paula', email: 'paula@hidrofix.com', celular: '(11) 90000-1002', servicos: 'Hidráulica', avaliacao: 4 },
    { id: 'f3', nome: 'Brasa Extintores', doc: '33.333.333/0001-33', contato: 'Rui', email: 'rui@brasa.com', celular: '(11) 90000-1003', servicos: 'Incêndio', avaliacao: 4 },
    { id: 'f4', nome: 'Pinta Bem Pinturas', doc: '44.444.444/0001-44', contato: 'Joana', email: 'joana@pintabem.com', celular: '(11) 90000-1004', servicos: 'Pintura', avaliacao: 3 },
    { id: 'f5', nome: 'Limpa Mais Serviços', doc: '55.555.555/0001-55', contato: 'Sérgio', email: 'sergio@limpamais.com', celular: '(11) 90000-1005', servicos: 'Limpeza', avaliacao: 5 },
    { id: 'f6', nome: 'Volt Elétrica', doc: '66.666.666/0001-66', contato: 'Diego', email: 'diego@volt.com', celular: '(11) 90000-1006', servicos: 'Elétrica', avaliacao: 4 },
  ];

  let n = 1000;
  const at = (o) => ({
    id: 'a' + (++n), num: n, origem: 'Portal Web', responsavel: 'u1', fornecedorId: '', descricao: '',
    recorrencia: 'Não se repete', compartilhada: false, abertura: d(-10), acompanhamentos: [], solucao: '', ...o,
  });
  const atividades = [
    at({ condoId: 'c1', tipo: 'Manutenção corretiva', categoria: 'Hidráulica', assunto: 'Vazamento na garagem do bloco B', prioridade: 'Urgente', status: 'Pendente', prazo: d(-2), fornecedorId: 'f2', origem: 'WhatsApp', descricao: 'Morador avisou que tem água descendo pela parede da vaga 32.' }),
    at({ condoId: 'c1', tipo: 'Manutenção obrigatória', categoria: 'Incêndio', assunto: 'Inspeção e manutenção dos extintores', prioridade: 'Alta', status: 'Em andamento', prazo: d(5), fornecedorId: 'f3', recorrencia: 'Anual', descricao: 'Os 14 extintores do prédio (água e pó químico).', origem: 'Inventário', itens: ['i1'], obrig: 'manut' }),
    at({ condoId: 'c2', tipo: 'Manutenção obrigatória', categoria: 'Elevadores', assunto: 'Manutenção mensal dos elevadores', prioridade: 'Normal', status: 'Pendente', prazo: d(3), fornecedorId: 'f1', recorrencia: 'Mensal' }),
    at({ condoId: 'c2', tipo: 'Chamado', categoria: 'Convivência', assunto: 'Barulho após as 22h no apto 702', prioridade: 'Normal', status: 'Pendente', prazo: d(-5), origem: 'Morador', responsavel: 'u3' }),
    at({ condoId: 'c3', tipo: 'Obra', categoria: 'Pintura', assunto: 'Pintura da fachada', prioridade: 'Normal', status: 'Aguardando assembleia', prazo: d(45), fornecedorId: 'f4', responsavel: 'u2', descricao: 'Pintura completa da fachada das torres 1 e 2.' }),
    at({ condoId: 'c3', tipo: 'Vistoria', categoria: 'Áreas comuns', assunto: 'Vistoria do salão de festas', prioridade: 'Baixa', status: 'Pendente', prazo: d(2), responsavel: 'u2', recorrencia: 'Semanal' }),
    at({ condoId: 'c3', tipo: 'Manutenção de conservação', categoria: 'Limpeza', assunto: 'Limpeza da caixa d’água', prioridade: 'Alta', status: 'Pendente', prazo: d(12), fornecedorId: 'f5', recorrencia: 'Semestral' }),
    at({ condoId: 'c4', tipo: 'Manutenção corretiva', categoria: 'Elétrica', assunto: 'Lâmpadas queimadas no hall', prioridade: 'Baixa', status: 'Resolvido', prazo: d(-8), fornecedorId: 'f6', solucao: 'Trocadas 6 lâmpadas por LED.', fechamento: d(-9) }),
    at({ condoId: 'c4', tipo: 'Chamado', categoria: 'Segurança', assunto: 'Portão da garagem travando', prioridade: 'Alta', status: 'Em andamento', prazo: d(0), responsavel: 'u2', origem: 'WhatsApp' }),
    at({ condoId: 'c1', tipo: 'Reportes de condômino', categoria: 'Áreas comuns', assunto: 'Brinquedo quebrado no playground', prioridade: 'Normal', status: 'Pendente', prazo: d(6), origem: 'App do morador', compartilhada: true }),
    at({ condoId: 'c2', tipo: 'Manutenção corretiva', categoria: 'Hidráulica', assunto: 'Bomba de recalque fazendo ruído', prioridade: 'Alta', status: 'Resolvido', prazo: d(-15), fornecedorId: 'f2', solucao: 'Rolamento trocado.', fechamento: d(-13) }),
    at({ condoId: 'c3', tipo: 'Chamado', categoria: 'Limpeza', assunto: 'Lixo acumulado na lixeira da torre 2', prioridade: 'Normal', status: 'Resolvido', prazo: d(-3), fornecedorId: 'f5', solucao: 'Coleta extra feita.', fechamento: d(-4) }),
    at({ condoId: 'c1', tipo: 'Vistoria', categoria: 'Incêndio', assunto: 'Vistoria para renovação do AVCB', prioridade: 'Urgente', status: 'Pendente', prazo: d(20), responsavel: 'u1' }),
    at({ condoId: 'c4', tipo: 'Obra', categoria: 'Áreas comuns', assunto: 'Reforma da brinquedoteca e coworking', prioridade: 'Normal', status: 'Pendente', prazo: d(-12), responsavel: 'u2' }),
  ];
  // checklists: um que se repete no fim de semana, com a próxima conferência já na agenda, e um para usar quando precisar
  const salao = { id: 'k1', nome: 'Salão de festas e churrasqueira', condoId: 'c1', local: 'Salão de festas', categoria: 'Áreas comuns', comando: '', responsavel: 'u2', recorrencia: 'Personalizada', dias: ['5', '6', '0'], inicio: d(0), fim: '',
    itens: ['Mesas', 'Cadeiras', 'Churrasqueira, grelha e utensílios', 'Geladeira', 'Iluminação', 'Banheiros', 'Limpeza geral'].map((texto, i) => ({ id: 't' + i, texto })) };
  const checklists = [salao, { id: 'v1', nome: 'Ronda da portaria', condoId: '', local: 'Portaria', categoria: 'Segurança', comando: '/ronda', responsavel: '', recorrencia: 'Não se repete', dias: [], inicio: '', fim: '',
    itens: ['Interfone funcionando', 'Câmeras gravando', 'Livro de ocorrências em dia', 'Iluminação externa'].map((texto, i) => ({ id: 't' + i, texto })) },
    { id: 'v2', nome: 'Ronda das áreas comuns', condoId: '', local: '', categoria: 'Geral', comando: '', responsavel: '', recorrencia: 'Não se repete', dias: [], inicio: '', fim: '',
      itens: [['Portaria', 'Limpeza'], ['Portaria', 'Iluminação'], ['Portaria', 'Interfone e controle de acesso'], ['Portaria', 'Câmeras'], ['Garagem', 'Limpeza'], ['Garagem', 'Iluminação'], ['Garagem', 'Portões'],
        ['Salão de festas', 'Limpeza'], ['Salão de festas', 'Iluminação'], ['Salão de festas', 'Mobiliário'], ['Playground', 'Brinquedos'], ['Playground', 'Piso e cercas'], ['Depósito de lixo', 'Lixeiras e coleta']].map(([grupo, texto], i) => ({ id: 's' + i, texto, grupo })) }];
  const fimDeSemana = dataDoChecklist(salao, d(0));
  atividades.push(at({ id: 'k1-' + fimDeSemana, checklistId: 'k1', condoId: 'c1', tipo: 'Vistoria', categoria: salao.categoria, assunto: salao.nome, prioridade: 'Normal', status: 'Pendente', origem: 'Interno', responsavel: 'u2', abertura: fimDeSemana, prazo: fimDeSemana, checklist: salao.itens.map(i => ({ ...i })) }));
  atividades[0].acompanhamentos.push({ data: d(-1), autor: 'u3', texto: 'Fornecedor acionado, visita marcada.', publico: true });
  atividades[1].acompanhamentos.push({ data: d(-3), autor: 'u1', texto: 'Extintores retirados para a manutenção.', publico: false });

  const orcamentos = [
    { id: 'o1', num: 301, condoId: 'c3', atividadeId: atividades[4].id, titulo: 'Pintura da fachada', status: 'Em progresso', prazo: d(10), responsavel: 'u2',
      propostas: [{ fornecedorId: 'f4', valor: 48000, status: 'Recebida' }, { fornecedorId: 'f5', valor: 0, status: 'Solicitada' }] },
    { id: 'o2', num: 302, condoId: 'c1', atividadeId: atividades[0].id, titulo: 'Conserto do vazamento na garagem', status: 'Pendente', prazo: d(2), responsavel: 'u1',
      propostas: [{ fornecedorId: 'f2', valor: 0, status: 'Pendente' }] },
  ];
  const pagamentos = [
    { id: 'p1', condoId: 'c1', titulo: 'Manutenção dos extintores', categoria: 'Manutenção', tipo: 'Boleto', valor: 1850, vencimento: d(8), fornecedorId: 'f3', status: 'Pendente', nf: 'NF 4521' },
    { id: 'p2', condoId: 'c2', titulo: 'Contrato de elevadores - mês', categoria: 'Contrato', tipo: 'Boleto', valor: 2300, vencimento: d(-1), fornecedorId: 'f1', status: 'Pendente', nf: '' },
    { id: 'p3', condoId: 'c4', titulo: 'Troca de lâmpadas LED', categoria: 'Manutenção', tipo: 'PIX', valor: 420, vencimento: d(-6), fornecedorId: 'f6', status: 'Pago', pagoEm: d(-6), nf: 'NF 88' },
    { id: 'p4', condoId: 'c3', titulo: 'Impermeabilização da laje da torre 3', categoria: 'Manutenção', tipo: 'Boleto', valor: 12400, vencimento: d(9), fornecedorId: 'f4', status: 'Pendente', nf: '', registradoPor: 'u2' },
  ];
  const documentos = [
    { id: 'd1', condoId: 'c2', tipo: 'Contrato', titulo: 'Contrato de manutenção de elevadores', fornecedorId: 'f1', vigencia: d(40), valor: 2300, renovacao: 'Automática', moradores: false, assistente: true },
    { id: 'd2', condoId: 'c1', tipo: 'Apólice de seguro', titulo: 'Seguro predial 2026', fornecedorId: '', vigencia: d(25), valor: 9800, renovacao: 'Manual', moradores: true, assistente: true },
    { id: 'd3', condoId: 'c1', tipo: 'Regimento interno', titulo: 'Regimento interno', fornecedorId: '', vigencia: '', valor: 0, renovacao: '', moradores: true, assistente: true, texto: 'Piscina: das 8h às 22h. Silêncio: das 22h às 8h. Mudanças: dias úteis das 8h às 18h, com agendamento.\nArt. 10. É proibido fazer barulho que perturbe os vizinhos entre 22h e 8h.\nArt. 11. É proibido deixar animais soltos nas áreas comuns; nelas, o animal anda sempre com guia.\nArt. 12. Não é permitido estacionar fora da vaga demarcada da unidade.\nArt. 13. É vedado deixar lixo fora do horário e do local de coleta.\nArt. 20. A infração gera advertência por escrito. Na reincidência dentro de 12 meses, multa de uma taxa condominial.\nArt. 21. O morador pode apresentar defesa em até 10 dias úteis, julgada pelo conselho.\nArt. 22. O morador deve regularizar a situação em até 5 dias úteis.' },
    { id: 'd5', condoId: 'c1', tipo: 'Obrigação legal', obrig: 'extintores', titulo: 'Recarga dos extintores', fornecedorId: 'f3', vigencia: d(190), valor: 0, renovacao: '', moradores: false, assistente: true },
    { id: 'd6', condoId: 'c1', tipo: 'Obrigação legal', obrig: 'dedetizacao', titulo: 'Dedetização e desratização', fornecedorId: '', vigencia: d(18), valor: 0, renovacao: '', moradores: false, assistente: true },
    { id: 'd4', condoId: 'c3', tipo: 'AVCB', titulo: 'AVCB - Auto de Vistoria do Corpo de Bombeiros', fornecedorId: '', vigencia: d(300), valor: 0, renovacao: 'Manual', moradores: false, assistente: false },
  ];
  const inventario = {
    c1: { locais: ['Bloco A', 'Bloco B', 'Garagem', 'Casa de máquinas'], itens: [
      { id: 'i1', nome: 'Extintor PQS 4kg', local: 'Garagem', categoria: 'Extintor', qtd: 8, garantia: '', ultimaManut: d(-360), atividadeId: atividades[1].id },
      { id: 'i2', nome: 'Bomba de recalque', local: 'Casa de máquinas', categoria: 'Bomba', qtd: 2, garantia: d(200), ultimaManut: d(-100) },
    ], revisados: true },
  };
  const notificacoes = [
    { id: 'n1', num: 1, condoId: 'c2', unidade: '702', infracao: 'Barulho após as 22h', dataFato: d(-20), etapa: 'Orientação', situacao: 'Concluída', prazoDefesa: '', provas: 'Registro da portaria', decisao: 'Mantida' },
    { id: 'n2', num: 2, condoId: 'c2', unidade: '702', infracao: 'Barulho após as 22h', dataFato: d(-4), etapa: 'Advertência', situacao: 'Enviada ao morador', prazoDefesa: d(17), prazoCorrigir: d(6), enviadaEm: d(-3), regra: 'Art. 12 do Regimento Interno: o silêncio vale das 22h às 8h, todos os dias.', provas: 'Registro da portaria às 23h40.', decisao: '' },
    { id: 'n3', num: 3, condoId: 'c1', unidade: 'B-34', infracao: 'Vaga de garagem ocupada indevidamente', dataFato: d(-1), etapa: 'Orientação', situacao: 'Rascunho', prazoDefesa: '', provas: '', decisao: '' },
  ];
  const agora = h => new Date(Date.now() - h * 3600000).toISOString(); // h horas atrás
  const conversas = [
    { id: 'w1', condoId: 'c1', contato: 'Lúcia (B-12)', unidade: 'B-12', tipo: 'Morador', ultimaEm: agora(1), fila: 'Pendentes', gravidade: 'Emergência', status: 'Aberta', lida: false,
      msgs: [{ de: 'morador', texto: 'Tem água vazando forte na garagem, perto da minha vaga!', hora: '08:02' }] },
    { id: 'w2', condoId: 'c3', contato: 'Rafael (T1-801)', unidade: 'T1-801', tipo: 'Morador', ultimaEm: agora(150), fila: 'IA', gravidade: 'Dúvida', status: 'Aberta', lida: true,
      msgs: [{ de: 'morador', texto: 'Qual o horário da piscina?', hora: '09:10' }, { de: 'ia', texto: 'Oi, Rafael! A piscina funciona das 8h às 22h, conforme o regimento interno.', hora: '09:10' }] },
    { id: 'w3', condoId: 'c2', contato: 'Helena (304)', unidade: '304', tipo: 'Morador', ultimaEm: agora(20), fila: 'Em andamento', gravidade: 'Demanda', status: 'Aberta', lida: true, responsavel: 'u3',
      msgs: [{ de: 'morador', texto: 'Quero agendar uma mudança para sábado.', hora: 'ontem' }, { de: 'equipe', texto: 'Oi, Helena! Mudanças só em dias úteis. Posso agendar para sexta?', hora: 'ontem' }] },
    { id: 'w4', condoId: 'c4', contato: 'Elevadores Ascenda', unidade: '', tipo: 'Fornecedor', ultimaEm: agora(3), fila: 'Fornecedores', gravidade: 'Demanda', status: 'Aberta', lida: false,
      msgs: [{ de: 'morador', texto: 'Bom dia! Técnico chega às 14h para a preventiva.', hora: '07:45' }] },
    { id: 'w5', condoId: 'c3', contato: 'Grupo Moradores Torre 2', unidade: '', tipo: 'Grupo', classificacao: 'Moradores', ultimaEm: agora(2), fila: 'Grupos', gravidade: 'Dúvida', status: 'Aberta', lida: true,
      msgs: [{ de: 'morador', texto: 'Alguém sabe quando passa a coleta seletiva?', hora: '10:20' }] },
    { id: 'w6', condoId: 'c1', contato: 'Grupo Zeladoria Acácias', unidade: '', tipo: 'Grupo', classificacao: '', ultimaEm: agora(5), fila: 'Grupos', gravidade: 'Dúvida', status: 'Aberta', lida: false,
      msgs: [{ de: 'morador', texto: 'Bom dia, pessoal. Lâmpada do hall do bloco A queimou.', hora: '06:40' }] },
    { id: 'w7', condoId: 'c3', contato: 'José (zelador) · Ronda da portaria', unidade: '', tipo: 'Vistoria', ultimaEm: agora(4), fila: 'Vistoria', gravidade: 'Demanda', status: 'Aberta', lida: true,
      msgs: [{ de: 'morador', texto: '/ronda', hora: '07:00' }, { de: 'ia', texto: 'Ronda da portaria: 1) Interfone funcionando? Responda sim ou não.', hora: '07:00' }, { de: 'morador', texto: 'sim', hora: '07:02' }] },
    { id: 'w8', condoId: 'c2', contato: 'Fernanda', unidade: '', tipo: 'Morador', cadastroPendente: '502', ultimaEm: agora(6), fila: 'Pendentes', gravidade: 'Dúvida', status: 'Aberta', lida: false,
      msgs: [{ de: 'morador', texto: 'Oi, sou nova no prédio, moro no 502. Como faço meu cadastro?', hora: '11:15' }] },
    { id: 'w9', condoId: 'c4', contato: 'Otávio (12)', unidade: '12', tipo: 'Morador', ultimaEm: agora(240), fila: 'Encerradas', gravidade: 'Dúvida', status: 'Encerrada', encerradaPor: 'Inatividade', lida: true,
      msgs: [{ de: 'morador', texto: 'Qual o valor da taxa de mudança?', hora: 'segunda' }, { de: 'equipe', autor: 'u2', texto: 'Oi, Otávio! É R$ 150. Quer agendar?', hora: 'segunda' }] },
  ];
  const baseIA = [
    { id: 'k1', pergunta: 'Horário da piscina', palavras: 'piscina horário', resposta: 'A piscina funciona das 8h às 22h, conforme o regimento interno.', atualizado: d(-30) },
    { id: 'k2', pergunta: 'Regras de mudança', palavras: 'mudança mudar agendar', resposta: 'Mudanças acontecem em dias úteis, das 8h às 18h, com agendamento prévio pela administração.', atualizado: d(-200) },
    { id: 'k3', pergunta: 'Horário de silêncio', palavras: 'barulho silêncio som festa', resposta: 'O horário de silêncio é das 22h às 8h. Se quiser, registro uma reclamação para a administração.', atualizado: d(-40) },
    { id: 'k4', pergunta: 'Coleta seletiva', palavras: 'coleta seletiva lixo reciclável', resposta: 'A coleta seletiva passa às terças e sextas pela manhã.', atualizado: d(-10) },
    { id: 'k5', pergunta: 'Segunda via do boleto', palavras: 'boleto segunda via taxa condomínio', resposta: 'A segunda via do boleto sai pelo app do morador, em Financeiro. Se preferir, a equipe envia por aqui.', atualizado: d(-300) },
  ];
  const triagem = [
    { assunto: 'Vazamento', palavras: 'vazamento vazando água alagado infiltração', nivel: 'Emergência', prazoHoras: 2 },
    { assunto: 'Incêndio / fumaça', palavras: 'fogo fumaça incêndio cheiro de gás gás', nivel: 'Emergência', prazoHoras: 1 },
    { assunto: 'Pessoa presa no elevador', palavras: 'preso presa elevador parado', nivel: 'Emergência', prazoHoras: 1 },
    { assunto: 'Barulho', palavras: 'barulho som alto festa', nivel: 'Demanda', prazoHoras: 24 },
    { assunto: 'Mudança', palavras: 'mudança agendar', nivel: 'Demanda', prazoHoras: 48 },
  ];
  const gatilhoModelos = [
    ['ativ_atribuida', 'Atividades', 'Avisar o responsável quando receber uma atividade', 'Atividade atribuída', 'Responsável'],
    ['ativ_criada', 'Atividades', 'Avisar o responsável quando uma atividade for criada', 'Atividade criada', 'Responsável'],
    ['ativ_grupo', 'Atividades', 'Avisar o grupo de trabalho sobre nova atividade', 'Atividade criada', 'Grupo da empresa'],
    ['ativ_fornecedor', 'Atividades', 'Chamar o fornecedor quando houver uma nova demanda', 'Atividade criada com fornecedor', 'Fornecedor'],
    ['ativ_morador', 'Atividades', 'Avisar o morador quando a solicitação dele for concluída', 'Atividade finalizada', 'Morador solicitante'],
    ['ativ_compartilhada', 'Atividades', 'Avisar os condôminos quando uma atividade compartilhada for concluída', 'Atividade compartilhada finalizada', 'Condôminos'],
    ['ativ_preventiva', 'Atividades', 'Avisar os condôminos quando uma manutenção preventiva for concluída', 'Manutenção finalizada', 'Condôminos'],
    ['ativ_obra', 'Atividades', 'Avisar os condôminos quando uma obra for finalizada', 'Obra finalizada', 'Condôminos'],
    ['ativ_equipe', 'Atividades', 'Avisar quem da equipe abriu a atividade quando ela for finalizada', 'Atividade finalizada', 'Quem abriu'],
    ['ativ_reaberta', 'Atividades', 'Avisar o síndico quando uma atividade for reaberta', 'Atividade reaberta', 'Síndico'],
    ['orc_pedido', 'Orçamentos', 'Pedir orçamento aos fornecedores', 'Orçamento solicitado', 'Fornecedor'],
    ['orc_aprovado', 'Orçamentos', 'Avisar o fornecedor quando o orçamento for aprovado', 'Orçamento aprovado', 'Fornecedor'],
  ].map(([id, grupo, nome, evento, para]) => ({ id, grupo, nome, evento, para, ativo: ['ativ_atribuida', 'orc_pedido', 'ativ_morador'].includes(id) }));

  return {
    versao: 1,
    empresa: { nome: 'Sindi', cnpj: '', email: 'contato@sindi.app', telefone: '', grupoWhats: 'Equipe Sindi' },
    categorias: {
      atividades: [['Manutenção predial', 'Hidráulica'], ['Manutenção predial', 'Elétrica'], ['Equipamentos', 'Elevadores'], ['Segurança e incêndio', 'Incêndio'], ['Segurança e incêndio', 'Segurança'],
        ['Conservação', 'Pintura'], ['Conservação', 'Limpeza'], ['Áreas comuns', 'Áreas comuns'], ['Convivência', 'Convivência'], ['Geral', 'Geral']].map(([grupo, nome]) => ({ grupo, nome })),
      pagamentos: [['Despesas fixas', 'Contrato'], ['Despesas fixas', 'Consumo (água, luz, gás)'], ['Despesas fixas', 'Folha de pagamento'], ['Despesas variáveis', 'Manutenção'], ['Despesas variáveis', 'Orçamento aprovado'], ['Despesas variáveis', 'Outros']].map(([grupo, nome]) => ({ grupo, nome })),
      fornecedores: [['Manutenção', 'Hidráulica'], ['Manutenção', 'Elétrica'], ['Manutenção', 'Elevadores'], ['Segurança', 'Incêndio'], ['Segurança', 'Segurança'], ['Conservação', 'Pintura'], ['Conservação', 'Limpeza'], ['Outros', 'Geral']].map(([grupo, nome]) => ({ grupo, nome })),
    },
    series: {}, historicoSindi: [],
    condominios, usuarios, fornecedores, atividades, checklists, orcamentos, pagamentos, documentos, inventario,
    notificacoes, conversas, baseIA, paraRevisar: [], triagem, gatilhos: gatilhoModelos, envios: [], lixeira: [], resumos: [], visitas: [], eventos: [
      { id: 'g1', tipo: 'Reunião de conselho', condoId: 'c1', titulo: 'Reunião de conselho', data: d(0), hora: '19:00', fim: '20:30', local: 'Salão de festas', obs: '' },
      { id: 'g2', tipo: 'Vistoria', condoId: 'c2', titulo: 'Vistoria', data: d(1), hora: '09:00', fim: '', local: '', obs: '' },
    ], conselheiros: [], consultas: [], terceiros: [], lembretes: [],
    config: {
      iaLigada: true, iaSoCadastrados: false, avisoEmergencia: true, horarioAtivo: true, horario: '08:00–18:00, seg a sex',
      foraHorario: 'Oi! Nossa equipe atende de segunda a sexta, das 8h às 18h. Sua mensagem foi registrada e respondemos assim que possível.',
      boasVindas: 'Oi! Eu sou a Sindi. Como está o prédio hoje?',
      iaPorCondo: { c1: true, c2: true, c3: true, c4: false },
      regras: { prazoDefesa: 15, prazoRegularizar: 7, janela: 365, julga: 'Conselho', escada: ['Orientação', 'Advertência', 'Advertência', 'Multa'] },
      acompPublicos: false, respostaHoras: 24, segundaAprovacao: 5000, correcaoTexto: true, sindicoPrincipal: 'u1',
      catalogo: ['Barulho após as 22h', 'Vaga de garagem ocupada indevidamente', 'Animal em área comum sem guia', 'Lixo fora do horário ou do local', 'Obra fora do horário permitido', 'Dano a área comum', 'Uso indevido do salão de festas'],
      assinatura: true, fuso: 'America/Sao_Paulo', agenda: { 1: ['08:00', '18:00'], 2: ['08:00', '18:00'], 3: ['08:00', '18:00'], 4: ['08:00', '18:00'], 5: ['08:00', '18:00'], 6: ['', ''], 0: ['', ''] },
      arquivarDias: 7, travadaMin: 30, assistGenero: 'Feminino', assistVoce: true, assistDizer: true,
      appModulos: Object.fromEntries(condominios.map(c => [c.id, { chamados: true, compartilhadas: true, documentos: true, notificacoes: true, sindi: c.id !== 'c4' }])),
      filtrosSalvos: [], relatoriosSalvos: [],
    },
    conversaSindi: [],
    ui: { condo: '', viewAtiv: 'lista', userId: 'u1' },
  };
}
