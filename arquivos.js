// Arquivos de verdade: PDF ou foto dos documentos, como a ata de eleição, e as fotos dos checklists.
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
// abre a escolha do arquivo, guarda e devolve a referência para o documento
function anexar(aoGuardar, soFoto) {
  const aceitos = soFoto ? TIPOS_ARQUIVO.slice(1) : TIPOS_ARQUIVO;
  if (COM_LOGIN) return toast('Com login, ainda não guardo arquivos.');
  $('#escolheArquivo')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<input type="file" id="escolheArquivo" accept="${aceitos.join(',')}" hidden>`);
  const campo = $('#escolheArquivo');
  campo.onchange = async () => {
    const arq = campo.files[0]; campo.remove(); if (!arq) return;
    if (!aceitos.includes(arq.type)) return toast(soFoto ? 'Aqui aceito só foto (JPG, PNG).' : 'Aceito PDF ou foto (JPG, PNG). Consegue salvar assim?');
    toast('Guardando o arquivo…');
    try {
      const blob = await encolherFoto(arq, soFoto);
      if (blob.size > LIMITE_ARQUIVO) return toast('Esse arquivo passa de 10 MB. Tenta um menor?');
      const id = uid('arq'); await arquivos().guardar(id, blob);
      aoGuardar({ arquivoId: id, arquivo: arq.name, arquivoEm: hojeIso() });
      salvar(); render();
    } catch (e) { toast(/cheio/.test(e?.message || '') ? 'O espaço para arquivos encheu. Tire algum que não usa mais.' : 'Não consegui guardar o arquivo. Tenta de novo?'); }
  };
  campo.click();
}
const apagarArquivo = id => { if (id) arquivos().apagar(id).catch(() => { /* sobra no banco sai sozinha depois (006) */ }); };

acoes.anexarDoc = id => anexar(ref => {
  const d = db.documentos.find(x => x.id === id); if (!d) return;
  const velho = d.arquivoId; Object.assign(d, ref); apagarArquivo(velho); toast('Arquivo guardado.');
});
// a aba abre já no toque, senão o navegador bloqueia; o arquivo entra nela quando chega
acoes.abrirDoc = async id => {
  const d = db.documentos.find(x => x.id === id); if (!d) return toast('Esse documento não está mais aqui.');
  const aba = window.open('', '_blank');
  try {
    const blob = await arquivos().ler(d.arquivoId);
    if (!blob) { aba?.close(); return toast('Não achei o arquivo. Anexa de novo?'); }
    const url = URL.createObjectURL(blob);
    if (aba) aba.location.replace(url);
    else { const a = document.createElement('a'); a.href = url; a.download = d.arquivo; a.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 600000);
  } catch (e) { aba?.close(); toast('Não consegui abrir o arquivo agora. Tenta de novo?'); }
};

// ---------- ata de eleição: um documento como os outros, com lugar certo na ficha ----------
const TIPO_ATA = 'Ata de eleição';
const ataDe = condoId => db.documentos.filter(d => d.condoId === condoId && d.tipo === TIPO_ATA && d.arquivoId).at(-1);
acoes.anexarAta = condoId => anexar(ref => {
  if (!condo(condoId)) return;
  const d = ataDe(condoId) || db.documentos.find(x => x.condoId === condoId && x.tipo === TIPO_ATA), velho = d?.arquivoId;
  if (d) Object.assign(d, ref); else db.documentos.push({ id: uid('d'), condoId, tipo: TIPO_ATA, titulo: 'Ata de eleição do síndico', fornecedorId: '', vigencia: '', valor: 0, renovacao: '', moradores: false, assistente: false, texto: '', ...ref });
  apagarArquivo(velho); toast('Ata guardada. Ela também está em Documentos.');
});
acoes.tirarAta = condoId => { const d = ataDe(condoId); if (d) confirmar(`Tirar a ata "${d.arquivo}"? O arquivo é apagado e não dá para desfazer.`, () => { db.documentos = db.documentos.filter(x => x.id !== d.id); apagarArquivo(d.arquivoId); }, 'Tirar'); };
function ataFicha(c) {
  const d = ataDe(c.id);
  return `<div class="ata"><h3>Ata de eleição do síndico</h3>${d ? `<div class="row"><button type="button" class="btn pri" data-act="abrirDoc" data-arg="${d.id}">Abrir ata de eleição</button><button type="button" class="btn sm" data-act="anexarAta" data-arg="${c.id}">Trocar</button><button type="button" class="btn sm" data-act="tirarAta" data-arg="${c.id}">Tirar</button></div><p class="small muted">${esc(d.arquivo)} · guardada em ${fmt(d.arquivoEm)} · fica só com a equipe</p>`
    : `<button type="button" class="btn" data-act="anexarAta" data-arg="${c.id}">Anexar ata de eleição</button><p class="small muted">PDF ou foto, até 10 MB. Depois é só tocar para abrir. Fica só com a equipe.</p>`}</div>`;
}
