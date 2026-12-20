// Arquivos na conversa com a Sindi: foto (de boleto, contrato, problema no prédio) ou PDF.
// O arquivo vai junto com a pergunta para a IA ler. Não fica guardado no sistema: some ao recarregar a página.
// Para a pessoa poder perguntar mais sobre ele, o arquivo vai na pergunta em que veio e nas duas seguintes.
// Depois disso, vai só o nome: reenviar um PDF em toda pergunta custa caro.

const ANEXO_TIPOS = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_FOTOS_IA = 4, MAX_PDF_IA = 4 * 1024 * 1024;
let anexosSindi = []; // os que estão esperando a pergunta
const anexosDaFala = new Map(); // pergunta (pelo horário) → arquivos, só enquanto a página está aberta

const base64De = blob => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = erro; r.readAsDataURL(blob); });
const ehPdf = a => a.tipo === 'application/pdf';

acoes.anexarSindi = () => {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.multiple = true; inp.accept = ANEXO_TIPOS.join(',');
  inp.onchange = () => receberAnexos([...inp.files]);
  inp.click();
};
async function receberAnexos(L) {
  for (const arq of L) {
    if (!ANEXO_TIPOS.includes(arq.type)) { toast('Eu leio foto (JPG, PNG) ou PDF.'); continue; }
    if (arq.type === 'application/pdf') {
      if (anexosSindi.some(ehPdf)) { toast('Um PDF por vez.'); continue; }
      if (arq.size > MAX_PDF_IA) { toast('Esse PDF passa de 4 MB. Manda só as páginas que importam?'); continue; }
    } else if (anexosSindi.filter(a => !ehPdf(a)).length >= MAX_FOTOS_IA) { toast(`Até ${MAX_FOTOS_IA} fotos por vez.`); continue; }
    const pronto = arq.type === 'application/pdf' ? arq : await encolherFoto(arq, true);
    anexosSindi.push({ nome: arq.name.slice(0, 80), tipo: pronto.type || arq.type, dados: await base64De(pronto) });
  }
  desenharAnexos();
}
acoes.tirarAnexo = i => { anexosSindi.splice(Number(i), 1); desenharAnexos(); };
const chipAnexo = (a, i) => `<span class="anexo-chip">${ic(ehPdf(a) ? 'pasta' : 'camera', 15)}<span>${esc(a.nome)}</span>${i === undefined ? '' : `<button class="btn icone" data-act="tirarAnexo" data-arg="${i}" aria-label="Tirar ${esc(a.nome)}">${ic('fechar', 13)}</button>`}</span>`;
function desenharAnexos() {
  for (const el of $$('.anexos-fila')) { el.innerHTML = anexosSindi.map((a, i) => chipAnexo(a, i)).join(''); el.hidden = !anexosSindi.length; }
}
// na hora de enviar: os arquivos saem da fila e ficam com a pergunta
function pegarAnexos(m) {
  if (!anexosSindi.length) return;
  m.arquivos = anexosSindi.map(a => ({ nome: a.nome, tipo: a.tipo })); // na conversa guardada, só o nome
  anexosDaFala.set(m.em, anexosSindi); anexosSindi = []; desenharAnexos();
}
// o que vai para a IA: os arquivos das três últimas perguntas da pessoa, do mais novo para o mais antigo, até o limite
// (a função sindi-ia corta do mesmo jeito)
const PERGUNTAS_COM_ARQUIVO = 3;
function anexosParaIA(conversa) {
  let fotos = 0, pdf = 0, bytes = 0;
  const vai = new Map();
  for (const m of conversa.filter(m => m.de === 'eu').slice(-PERGUNTAS_COM_ARQUIVO).reverse()) {
    const L = m.de === 'eu' && anexosDaFala.get(m.em); if (!L) continue;
    const ok = L.filter(a => { const tam = a.dados.length; if (ehPdf(a) ? pdf >= 1 : fotos >= MAX_FOTOS_IA) return false; if (bytes + tam > 7_000_000) return false; ehPdf(a) ? pdf++ : fotos++; bytes += tam; return true; });
    if (ok.length) vai.set(m.em, ok.map(({ tipo, dados, nome }) => ({ tipo, dados, nome })));
  }
  return vai;
}
// arrastar ou colar um arquivo na caixa de mensagem também anexa
document.addEventListener('paste', e => { if (!e.target.matches?.('#painelTexto, #sindiTexto')) return; const L = [...(e.clipboardData?.files || [])]; if (L.length) { e.preventDefault(); receberAnexos(L); } });
document.addEventListener('dragover', e => { if (e.target.closest?.('.compor')) e.preventDefault(); });
document.addEventListener('drop', e => { if (!e.target.closest?.('.compor')) return; e.preventDefault(); receberAnexos([...(e.dataTransfer?.files || [])]); });
