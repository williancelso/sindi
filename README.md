# Sindi · Sistema de Gestão de Condomínio (protótipo)

A Sindi é um sistema de gestão de condomínio para síndicos e equipes de administração, com uma assistente que responde e organiza o dia. Este é um protótipo: os dados de exemplo são fictícios.

**Online:** https://williancelso.github.io/sindi

## Como abrir

- **Mais simples:** dê dois cliques em `index.html` (abre no navegador).
- **Pelo servidor local:** `node servidor.mjs` e acesse http://localhost:3014.

## O que tem

O menu segue a ordem do dia: Painel e Meus prédios, Organização (Condomínios, Documentos, Contratos, Obrigações legais, Vencimentos, Inventário), Operacional (Visitas, Checklists, Atividades, Notificações) e Comunicação (Agenda, Resumo do mês, Conselho, Terceiros), depois WhatsApp, Financeiro e Conta.

Painel (a tela de abertura: o que está atrasado, vence hoje e pede atenção), Meus prédios (um cartão por condomínio, com CNPJ e endereço para copiar, os dados do prédio e, logo abaixo, os pedidos dos moradores, as urgentes e as de hoje, de quem mais precisa de atenção ao mais tranquilo), Agenda do síndico (reunião de conselho, assembleia, café e vistoria de todos os prédios num calendário do mês, com uma cor por tipo), Atividades (lista, por prioridade, calendário com recorrências previstas, kanban com arrastar, cadastro por texto, voz ou foto, que a Sindi prepara e a pessoa confere, ficha com acompanhamentos, finalização que gera a próxima ocorrência, pedido de morador com prazo da primeira resposta, próximo passo e mensagem pronta, lixeira, relatórios CSV/JSON/PDF e estatísticas), Checklists (o que conferir em cada lugar, com itens do inventário, repetição, inclusive em dias escolhidos da semana, início e término; itens em grupos, como Móveis e Eletros, cada um com a foto de como ele é; cada item é conforme ou não conforme, com motivo e fotos, e no salão de festas é marcado no check-in e de novo no checkout; o termo de entrega e devolução da chave é assinado na hora, no tablet; ao finalizar, o que não está conforme vira atividade ligada àquele checklist), Visitas (a visita é do síndico; checklist é do zelador. “Começar a visita” mostra em blocos as áreas da ficha do prédio, mais Portaria, Garagem e Fachada, e “+ Outra área” guarda uma nova na ficha; cada área abre com a observação ou “Criar tarefa”, que já vira atividade; o roteiro do que olhar hoje, fotos e anotações avulsas com a hora, e o relatório pronto ao sair, com cada parte podendo ficar de fora), Notificações a moradores (rascunho → jurídico → envio → defesa → decisão, com a regra do regimento, as fotos, o prazo para corrigir e a comparação com as outras unidades; as regras de cada prédio são lidas do regimento ou da convenção, e a notificação vai por e-mail para a administradora, o jurídico e a equipe), WhatsApp (caixa de conversas com filas e triagem, o que a Sindi sabe, mensagens automáticas, configurações), Orçamentos (trabalhados dentro da atividade, com cotações, partes como brinquedo, piso e serralheria, uma aprovada em cada, opinião do conselho e aprovação que gera o pagamento), Pagamentos (conta de valor alto pede o ok de outra pessoa), Fornecedores, Documentos (atas, regimento, convenção e diversos), Contratos, Obrigações legais (a lista do que o prédio precisa ter em dia: AVCB, ART, extintores, caixa d’água, seguro, elevadores e, quando há funcionário próprio, EPI, CIPA, PGR e PCMSO; cada uma com a validade e o documento, ou “Não se aplica”), Vencimentos (contratos, com aviso 90 dias antes, documentos, mandato, obrigações legais e garantias na mesma lista, com o comprovante), Resumo do mês (o que foi feito, está aberto, foi pago e vence, para imprimir, copiar ou mandar ao conselho), Conselho (um link por conselheiro, sem senha), Terceiros (o link da portaria para o check-in, o checkout e o termo da chave), Histórico (quem mudou o quê e como era antes), Inventário (6 passos até as manutenções obrigatórias e etiquetas; cada prazo diz se é norma, lei local, boa prática ou a confirmar, e pode mudar por prédio), Condomínios (cadastro do zero com primeiros passos no Painel e ficha completa: dados, administração com a ata de eleição e os contatos dos setores da administradora, corpo diretivo, conta, estrutura, áreas comuns, incêndio, garagem com as vagas PCD e de idoso, prestadores e cadastro de moradores; cada tópico é Interno, só da equipe, ou Público, que a Sindi também pode contar aos moradores, e nos setores da administradora a escolha é de cada contato; cada contato aceita vários telefones e e-mails, e cada prestador tem os contatos de dentro da empresa, com os cargos sugeridos pelo serviço; a ata vem de Documentos; a Sindi responde com a ficha e ela sugere itens para o inventário; excluir leva junto o que é só do prédio e dá para desfazer), Minha conta (empresa, usuários, backup) e a Sindi, a assistente com quem o síndico conversa.

O visual segue o brand book da Sindi (cores "Céu e jardim", Nunito e Lora itálico, o predinho no fim do título). 

## Experiência

- **Calma de hotel:** muito respiro, títulos em peso normal com etiqueta pequena em caixa alta acima, cantos de 24 px, links sublinhados para a ação secundária.
- **Ícones da Sindi:** os 8 símbolos do brand book (sol, nuvem, plantinha, regador, chaves, interfone, guarda-chuva, caixa de correio) e outros no mesmo jeito: chapados, cantos macios, até três cores da paleta. A Sindi em si vem sempre das imagens exportadas do Canva.
- **Painel:** saudação do dia, resumo da Sindi com o próximo passo, a cena do jardim e os números que pedem atenção.
- **Busca rápida:** <kbd>⌘K</kbd> ou <kbd>/</kbd> acha atividades, conversas, fornecedores, documentos e telas; se não achar, pergunta à Sindi.
- **Atalhos:** N cadastra atividade, S abre a Sindi, G e depois P/A/C vai para o Painel, Atividades e Conversas, ? mostra a lista, Esc fecha.
- **Boas-vindas:** na primeira vez, cinco passos com a Sindi (dá para rever pelo menu do usuário ou pela Central de Ajuda).
- **Cuidados:** excluir tem "Desfazer", listas vazias trazem a Sindi, a Sindi "pensa" antes de responder, foco pelo teclado em tudo o que é clicável, celular com menu lateral.

## O que ainda é simulado

- Quem abre o link do espaço entra sem login e vê os mesmos dados que os outros, salvos no banco. Sem esse link, os dados ficam no navegador de cada pessoa (faça backup em Minha conta › Backup).
- O WhatsApp não está conectado: as mensagens são simuladas e os envios automáticos ficam registrados.
- A IA de verdade (Claude) funciona só no espaço da equipe, quando a chave está no servidor. Sem ela e na demonstração, a Sindi trabalha por regras e palavras-chave.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Estrutura da tela |
| `styles.css` | Visual, nas cores da Sindi |
| `img/` | Sindi (expressões, ícone e logotipo) e a cena do jardim, exportadas do brand book |
| `icones.js` | Ícones da Sindi |
| `sindi-viva.js` | A Sindi desenhada em código, que respira, pisca e reage à conversa: acena, pensa, comemora com coração, fala e fica tristinha (sem choro) com grosseria |
| `voz.js` | Conversa por voz com a Sindi: ouve, responde em voz alta (voz do próprio aparelho) e volta a ouvir. Com a IA ligada, pede resposta curta, de falar |
| `experiencia.js` | Busca rápida, atalhos, boas-vindas e menu no celular |
| `config.js` | Endereço do banco da equipe (Supabase) |
| `nuvem.js` | Dados compartilhados no Supabase: espaço por link (sem login) ou equipe com login |
| `atualizacao.js` | Aviso de versão nova no ar, com botão para atualizar |
| `seed.js` | Dados de exemplo (fictícios) |
| `core.js` | Dados, formulários, rotas, ditado, o e-mail pronto (Gmail ou programa de e-mail) e as regras de quando a IA está desligada |
| `atividades.js` | Painel (a tela de abertura: a conversa com a Sindi no centro, como no Claude, com uma linha do dia e sugestões) e Atividades (com os números e as listas da equipe no topo) |
| `nova-atividade.js` | Nova atividade: texto, voz ou foto, rascunhos e conferência |
| `ia-anexos.js` | Foto ou PDF na conversa com a Sindi: o clipe, colar e arrastar; o arquivo vai para a IA junto com a pergunta e não fica guardado (na conversa salva fica só o nome) |
| `ia-acoes.js` | O que a Sindi faz pela pessoa, sempre com confirmação: ela propõe, o app confere e mostra um cartão com o antes e o depois; só muda com o Confirmar, e o aviso seguinte permite desfazer |
| `ia-consultas.js` | As consultas que a Sindi faz sozinha durante a conversa, como as ferramentas do Claude: procurar, listar, abrir um registro e ver o panorama. Rodam aqui, com os dados que a pessoa já vê, sem contato, conta de banco nem nome de morador |
| `ia.js` | Conversa com a função `sindi-ia`: a resposta chega aos pedaços e aparece enquanto ela escreve; quando ela quer consultar, o app consulta (`ia-consultas.js`) e devolve. A busca na internet roda na própria IA; o fornecedor que ela acha vira cartão com Ligar, WhatsApp, Site e Cadastrar, e o que ela consultou (com os sites) fica recolhido numa linha. Também os lembretes da equipe (`db.lembretes`): o que a Sindi propõe lembrar, ou a pessoa pede com “lembra que…”, guardado com um toque. Entram só na conversa com a equipe, nunca nas respostas aos moradores |
| `whatsapp.js` | WhatsApp, o que a Sindi sabe, gatilhos e a assistente |
| `condominio.js` | Condomínios: lista, ficha, primeiros passos e as respostas da Sindi com a ficha |
| `arquivos.js` | Arquivos dos documentos (PDF e foto), as fotos de atividades, checklists, visitas e notificações, e a ata de eleição na ficha |
| `checklists.js` | Checklists: modelos com grupos e a foto de como é cada item, repetição, conferência com fotos, check-in e checkout, o termo da chave assinado e as atividades que nascem dela |
| `prazos.js` | Prazos de manutenção, com a fonte de cada um, e Vencimentos |
| `pedidos.js` | Pedido do morador: prazo da resposta, próximo passo e mensagem |
| `predios.js` | Meus prédios e o Resumo do mês |
| `agenda.js` | Agenda do síndico: o calendário do mês e os compromissos, com uma cor por tipo, e o e-mail pronto para a gerência. Também o “Meu dia” (cada compromisso com a pauta, os documentos e o que está pendente no prédio, e a pauta sugerida) e as respostas da conversa sobre a agenda |
| `visitas.js` | Visita do síndico: áreas do prédio, anotações, fotos e relatório com as partes que entram. No PDF, o relatório abre com uma capa só com a marca do prédio (logo, nome, data, endereço e síndico) |
| `manual.js` | Manual do morador: as regras de convivência de cada prédio, tiradas da ficha, da convenção e do regimento (pela IA), revisadas pelo síndico e impressas num PDF com a cara da Sindi |
| `relatorio-atividade.js` | Relatório da atividade em papel: dados, fotos, checklist, orçamentos, acompanhamentos e solução, para imprimir ou salvar em PDF |
| `avisos.js` | Avisos da equipe no acompanhamento: quem avisar, por e-mail ou WhatsApp, agora ou num dia (pronto para o envio automático) |
| `notificacoes.js` | Notificações a moradores, as regras de cada prédio lidas do regimento e o envio por e-mail |
| `conselho.js` | Conselho: quem é, o que foi mandado e as respostas |
| `conselho.html`, `conselho-pagina.js` | A página que o conselheiro abre pelo link dele. O subsíndico acompanha também os checklists do prédio |
| `obrigacoes.js` | Obrigações legais: a lista de cada prédio, com validade e documento. Cada uma preenchida vira um documento e aparece em Vencimentos |
| `terceiros.js` | Terceiros: o link da portaria de cada prédio |
| `portaria.html`, `portaria-pagina.js` | A página que a portaria abre pelo link: check-in, checkout, fotos e o termo da chave das conferências de festa |
| `historico.js` | Histórico: a tela e, na demonstração, a anotação das mudanças |
| `modulos.js` | Demais módulos |
| `servidor.mjs` | Servidor local opcional |
