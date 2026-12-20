// Arquivos de verdade: PDF ou foto dos documentos, como a ata de eleição, e as fotos de atividades, checklists, visitas e notificações.
// No espaço por link ficam no Supabase (banco/006 e 007). Na demonstração, no próprio navegador (IndexedDB).
// Quem usa o arquivo guarda só a referência: arquivoId e arquivo (o nome). O conteúdo é lido quando alguém abre.
const TIPOS_ARQUIVO = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const LIMITE_ARQUIVO = 10 * 1024 * 1024;

function gavetaLocal(modo, usar) {
  return new Promise((ok, falha) => {
    const abrir = indexedDB.open('sindi-arquivos', 1);
    abrir.onupgradeneeded = () => abrir.result.createObjectStore('arquivos');
    abrir.onerror = () => falha(abrir.error);
    abrir.onsuccess = () => {
      const tr = abrir.result.transaction('arquivos', modo), pedido = usar(tr.objectStore('arquivos'));
      tr.oncomplete = () => { abrir.result.close(); ok(pedido.result); };
      tr.onerror = tr.onabort = () => { abrir.result.close(); falha(tr.error); };
    };
  });
}
const emTexto = blob => new Promise((ok, falha) => { const l = new FileReader(); l.onload = () => ok(l.result.split(',')[1]); l.onerror = () => falha(l.error); l.readAsDataURL(blob); });
const arquivoLocal = {
  guardar: (id, blob) => gavetaLocal('readwrite', g => g.put(blob, id)),
  ler: id => gavetaLocal('readonly', g => g.get(id)),
  apagar: id => gavetaLocal('readwrite', g => g.delete(id)),
};
const arquivoNoBanco = {
  guardar: async (id, blob) => pedir('espaco_arquivo_gravar', { id, tipo: blob.type, conteudo: await emTexto(blob) }),
  ler: async id => {
    const r = await pedir('espaco_arquivo_ler', { id }); if (!r || !TIPOS_ARQUIVO.includes(r.tipo)) return null;
    return new Blob([Uint8Array.from(atob(r.conteudo), x => x.charCodeAt(0))], { type: r.tipo });
  },
  apagar: id => pedir('espaco_arquivo_apagar', { id }),
};
const arquivos = () => ESPACO ? arquivoNoBanco : arquivoLocal;

// foto grande de celular sai menor, ainda legível. A de checklist é de todo dia, então sai menor ainda
async function encolherFoto(arq, soFoto) {
  if (arq.type === 'application/pdf' || arq.size < (soFoto ? 300000 : 1500000)) return arq;
  const img = await createImageBitmap(arq), k = Math.min(1, (soFoto ? 1600 : 2400) / Math.max(img.width, img.height)), t = document.createElement('canvas');
  t.width = Math.round(img.width * k); t.height = Math.round(img.height * k);
  const x = t.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, t.width, t.height); x.drawImage(img, 0, 0, t.width, t.height);
  return new Promise(ok => t.toBlob(b => ok(b && b.size < arq.size ? b : arq), 'image/jpeg', soFoto ? .75 : .85));
}
const aceitos = soFoto => soFoto ? TIPOS_ARQUIVO.slice(1) : TIPOS_ARQUIVO;
// diz o que impede de guardar um arquivo; vazio quando está tudo certo
const problemaNoArquivo = (arq, soFoto) => COM_LOGIN ? 'Com login, ainda não guardo arquivos.' : !aceitos(soFoto).includes(arq.type) ? (soFoto ? 'Aqui aceito só foto (JPG, PNG).' : 'Aceito PDF ou foto (JPG, PNG). Consegue salvar assim?')
  : arq.type === 'application/pdf' && arq.size > LIMITE_ARQUIVO ? 'Esse arquivo passa de 10 MB. Quer tentar um menor?' : '';
// guarda o arquivo e devolve a referência. Quando não dá, avisa a pessoa e não devolve nada
async function guardarUm(arq, soFoto) {
  const problema = problemaNoArquivo(arq, soFoto); if (problema) { toast(problema); return; }
  toast('Guardando o arquivo…');
  try {
    const blob = await encolherFoto(arq, soFoto);
    if (blob.size > LIMITE_ARQUIVO) { toast('Esse arquivo passa de 10 MB. Quer tentar um menor?'); return; }
    const id = uid('arq'); await arquivos().guardar(id, blob);
    return { arquivoId: id, arquivo: arq.name, arquivoEm: hojeIso() };
  } catch (e) { toast(/cheio/.test(e?.message || '') ? 'O espaço para arquivos encheu. Tire algum que não usa mais.' : 'Não consegui guardar o arquivo. Quer tentar de novo?'); }
}
async function guardarArquivo(arq, aoGuardar, soFoto) { const ref = await guardarUm(arq, soFoto); if (ref) { aoGuardar(ref); salvar(); render(); } }
// abre a escolha do arquivo
// camera: no celular abre direto a câmera, sem a galeria (a foto é de agora)
function escolherArquivo(aoEscolher, soFoto, varios, camera) {
  $('#escolheArquivo')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<input type="file" id="escolheArquivo" accept="${aceitos(soFoto).join(',')}" ${varios ? 'multiple' : ''} ${camera ? 'capture="environment"' : ''} hidden>`);
  const campo = $('#escolheArquivo');
  campo.onchange = () => { const L = [...campo.files]; campo.remove(); if (L.length) aoEscolher(L); };
  campo.click();
}
const anexar = (aoGuardar, soFoto, camera) => escolherArquivo(([arq]) => guardarArquivo(arq, aoGuardar, soFoto), soFoto, false, camera);
const apagarArquivo = id => { if (id) arquivos().apagar(id).catch(() => { /* sobra no banco sai sozinha depois (006) */ }); };

// põe o arquivo no documento; o que estava antes sai
const noDocumento = id => ref => {
  const d = db.documentos.find(x => x.id === id); if (!d) return apagarArquivo(ref.arquivoId);
  const velho = d.arquivoId; Object.assign(d, ref); apagarArquivo(velho); toast('Arquivo guardado.');
};
acoes.anexarDoc = id => anexar(noDocumento(id));
// a aba abre já no toque, senão o navegador bloqueia; o arquivo entra nela quando chega
acoes.abrirDoc = id => { const d = db.documentos.find(x => x.id === id); return d ? abrirArquivo(d) : toast('Esse documento não está mais aqui.'); };
async function abrirArquivo(d) {
  const aba = window.open('', '_blank');
  try {
    const blob = await arquivos().ler(d.arquivoId);
    if (!blob) { aba?.close(); return toast('Não achei o arquivo. Pode anexar de novo?'); }
    const url = URL.createObjectURL(blob);
    if (aba) aba.location.replace(url);
    else { const a = document.createElement('a'); a.href = url; a.download = d.arquivo; a.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 600000);
  } catch (e) { aba?.close(); toast('Não consegui abrir o arquivo agora. Quer tentar de novo?'); }
}

// ---------- fotos dentro de um registro (atividade, checklist, visita e notificação): campos foto_<arquivo>, cada um com o item a que pertence ----------
const comFotos = id => ativ(id) || visita(id) || db.notificacoes.find(n => n.id === id);
const doArg = arg => { const i = arg.indexOf('|'); return [comFotos(arg.slice(0, i)), arg.slice(i + 1)]; };
const fotosDe = (a, item) => Object.keys(a).filter(k => k.startsWith('foto_') && a[k].item === item).map(k => ({ k, ...a[k] }));
// foto que já faz parte de algo encerrado ou enviado não sai mais
const fotoLivre = a => 'chegouEm' in a ? !a.saiuEm : 'infracao' in a ? a.situacao === 'Rascunho' : aberta(a);
// a foto do checklist da visita (item ou foto do local) é tirada na hora e não sai mais
const fotoFixa = item => /^v[lf]_/.test(item || '');
function fotografar(id, item, aoFim) {
  anexar(ref => { const a = comFotos(id); if (!a) return; a['foto_' + ref.arquivoId] = { ...ref, item, em: new Date().toISOString() }; toast('Foto guardada.'); setTimeout(() => aoFim && aoFim()); }, true, fotoFixa(item));
}
acoes.ckFoto = arg => { const [a, k] = doArg(arg); fotografar(a.id, k); };
const fotosHtml = (a, item) => { const F = fotosDe(a, item); return F.length ? `<div class="ck-fotos">${F.map(f => `<button type="button" data-act="verFoto" data-arg="${a.id}|${f.k}" aria-label="Ver a foto${f.em ? ' das ' + horaDe(f.em) : ''}"><img data-foto="${esc(f.arquivoId)}" alt="">${f.em ? `<span class="foto-hora">${horaDe(f.em)}</span>` : ''}</button>`).join('')}</div>` : ''; };
const fotosLidas = {}; // arquivoId -> endereço da imagem, para não buscar de novo a cada desenho da tela
const lerFoto = id => { if (!fotosLidas[id]) { fotosLidas[id] = arquivos().ler(id).then(b => b ? URL.createObjectURL(b) : '').catch(() => { delete fotosLidas[id]; return ''; }); soltarFotosVelhas(); } return fotosLidas[id]; };
// guarda no máximo 150 fotos abertas: as mais antigas que não estão na tela saem da memória
function soltarFotosVelhas() {
  const ids = Object.keys(fotosLidas); if (ids.length <= 150) return;
  const naTela = new Set($$('img[data-foto]').map(i => i.dataset.foto));
  for (const id of ids.slice(0, ids.length - 150)) if (!naTela.has(id)) { const p = fotosLidas[id]; delete fotosLidas[id]; p.then(u => u && URL.revokeObjectURL(u)); }
}
const carregarFotos = (raiz = document) => $$('img[data-foto]', raiz).forEach(async img => { const url = await lerFoto(img.dataset.foto); if (url) img.src = url; else img.parentElement.classList.add('sem-foto'); });
acoes.verFoto = arg => {
  const [a, k] = doArg(arg), f = a?.[k]; if (!f) return;
  if ($('#modal').classList.contains('show')) return; // dentro de um formulário, a miniatura não troca a janela
  const x = 'chegouEm' in a ? { texto: rotuloNaVisita(a, f.item) } : /^local_/.test(f.item || '') ? { texto: 'Foto do local' } : todasRespostas(a).find(r => r.k === f.item);
  abrirModal({ titulo: `${x?.texto || 'Foto'} · ${f.em ? `${fmt(iso(f.em))} às ${horaDe(f.em)}` : fmt(f.arquivoEm)}`, largo: true, corpo: `<div class="ck-foto-grande"><img data-foto="${esc(f.arquivoId)}" alt="Foto de ${esc(x?.texto || 'conferência')}"></div>`,
    rodape: `${fotoLivre(a) && !fotoFixa(f.item) ? '<button class="btn" id="ckTirar">Tirar foto da lista</button>' : ''}<button class="btn pri" data-fechar>Fechar</button>`,
    aoAbrir: bg => { carregarFotos(bg); if ($('#ckTirar')) $('#ckTirar').onclick = () => confirmar('Tirar esta foto? Ela é apagada e não dá para desfazer.', () => { delete a[k]; apagarArquivo(f.arquivoId); }, 'Tirar'); } });
};

// ---------- ata de eleição: fica em Documentos, e a ficha do prédio puxa de lá ----------
const TIPO_ATA = 'Ata de eleição';
// vale o tipo ou um título com "ata" e "eleição". Quem já tem arquivo vem antes, depois o mais novo, depois o do tipo certo
function ataDe(condoId) {
  const ordem = d => (d.arquivoId ? '1' : '0') + (d.arquivoEm || '') + (d.tipo === TIPO_ATA ? '1' : '0');
  return db.documentos.filter(d => d.condoId === condoId && (d.tipo === TIPO_ATA || /\bata\b.*\beleica/.test(semAcento(d.titulo)))).sort((a, b) => ordem(a) < ordem(b) ? -1 : 1).at(-1);
}
acoes.incluirAta = condoId => { const d = ataDe(condoId); if (d) return acoes.editDoc(d.id); acoes.novoDoc({ condoId, tipo: TIPO_ATA, titulo: 'Ata de eleição do síndico' }); };
function ataFicha(c) {
  const d = ataDe(c.id), botao = (cor, acao, arg, t) => `<button type="button" class="btn ${cor}" data-act="${acao}" data-arg="${arg}">${t}</button>`;
  return `<div class="ata"><h3>Ata de eleição do síndico</h3>${d?.arquivoId ? `<div class="row">${botao('pri', 'abrirDoc', d.id, 'Abrir ata de eleição')}${botao('sm', 'editDoc', d.id, 'Ver o documento')}</div><p class="small muted">Vem de Documentos: ${esc(d.titulo)} · ${esc(d.arquivo)} · ${fmt(d.arquivoEm)}</p>`
    : d ? `${botao('', 'anexarDoc', d.id, 'Anexar o arquivo')}<p class="small muted">Achei "${esc(d.titulo)}" em Documentos, mas ainda sem o arquivo.</p>`
    : `${botao('', 'incluirAta', c.id, 'Incluir em Documentos')}<p class="small muted">Eu puxo a ata da aba Documentos. Quando ela estiver lá, com o tipo "Ata de eleição", o botão de abrir aparece aqui.</p>`}</div>`;
}
