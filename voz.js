// Conversa por voz com a Sindi: ela ouve, responde falando e volta a ouvir, como numa ligação.
// A escuta e a voz são do próprio aparelho (navegador): sem custo e sem chave nova.
// A resposta é a mesma da conversa escrita (enviarSindi, em ia.js); com a IA ligada, ela pede uma resposta curta, de falar.

const voz = { ativa: false, estado: '', rec: null, vez: 0, silencios: 0 };
const VOZ_ESTADOS = { ouvindo: 'Estou ouvindo. Pode falar.', pensando: 'Deixa eu ver aqui…', falando: 'Falando. Toque aqui para me interromper.' };
// a conversa por voz acaba só com uma despedida inteira ("obrigado, Sindi", "valeu, era isso"),
// não com "obrigado, e o elevador?". Palavras de apoio sozinhas ("ok", "Sindi") também não encerram
const DESPEDIDA = '(tchau|obrigad[oa]|muito obrigad[oa]|valeu|encerra|encerrar|pode parar|para de falar|e so isso|so isso|era isso|por hoje e so|ate mais|ate logo)';
const APOIO = '(sindi|ok|beleza|entao)';
const FIM_INTEIRO = new RegExp(`^(${APOIO} )*${DESPEDIDA}( (${DESPEDIDA}|${APOIO}))*$`);
const VOZ_FIM = { test: t => FIM_INTEIRO.test(t.replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()) };
const reconhecedor = () => window.SpeechRecognition || window.webkitSpeechRecognition;

// a voz em português do Brasil mais natural que o aparelho tiver
function vozDoAparelho() {
  const todas = speechSynthesis.getVoices(), br = todas.filter(v => /^pt[-_]BR/i.test(v.lang));
  return br.find(v => /natural|premium|enhanced|aprimorad/i.test(v.name)) || br.find(v => /luciana|francisca|google/i.test(v.name)) || br[0] || todas.find(v => /^pt/i.test(v.lang));
}
if ('speechSynthesis' in window) speechSynthesis.getVoices(); // o Chrome carrega a lista de vozes na primeira pergunta

function vozMostrar(estado) {
  voz.estado = estado; if (voz.ativa) sindiHumor(sv.humor === 'tristinha' && estado !== 'falando' ? 'tristinha' : { ouvindo: 'padrao', pensando: 'pensando', falando: 'falando' }[estado] || 'padrao');
  for (const f of $$('.voz-faixa')) { f.hidden = !voz.ativa; f.className = `voz-faixa ${estado}`; f.querySelector('.voz-txt').textContent = VOZ_ESTADOS[estado] || ''; }
}

// o que a Sindi escreveu, do jeito de ser lido em voz alta
function paraFalar(m) {
  let t = m.texto !== undefined ? m.texto : soTexto(m.html || '');
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  t = t.replace(/https?:\/\/\S+/g, '').replace(/#(\d+)/g, 'número $1').replace(/\s+·\s+/g, ', ')
    .replace(/\b(\d{2})\/(\d{2})(\/\d{4})?\b/g, (_, d, m) => `dia ${Number(d)} de ${MESES[Number(m) - 1] || m}`).replace(/^\s*[-•]\s*/gm, '').replace(/\s*\n+\s*/g, '. ').replace(/([.!?:])\s*\./g, '$1').trim();
  if (t.length > 700) { const corte = t.lastIndexOf('. ', 650); t = t.slice(0, corte > 200 ? corte + 1 : 650) + ' O resto deixei escrito na tela.'; }
  return t;
}

// fala em frases curtas, uma depois da outra: texto longo de uma vez o Chrome corta no meio
function falar(texto, depois) {
  speechSynthesis.cancel();
  const vez = ++voz.vez, v = vozDoAparelho();
  const partes = (texto.match(/[^.!?]+[.!?]*/g) || []).map(p => p.trim()).filter(Boolean);
  const proxima = () => {
    if (vez !== voz.vez || !voz.ativa) return;
    const p = partes.shift(); if (!p) return depois();
    const u = new SpeechSynthesisUtterance(p);
    if (v) u.voice = v; u.lang = 'pt-BR'; u.rate = 1.05;
    u.onend = u.onerror = proxima;
    speechSynthesis.speak(u);
  };
  vozMostrar('falando'); proxima();
}

function ouvir() {
  if (!voz.ativa) return;
  const r = voz.rec = new (reconhecedor())(); let ouviu = '';
  r.lang = 'pt-BR'; r.interimResults = false; r.continuous = false;
  r.onresult = e => { ouviu = [...e.results].map(x => x[0].transcript).join(' ').trim(); };
  r.onerror = e => { if (/not-allowed|service-not-allowed/.test(e.error)) { vozEncerrar(); toast('O navegador não me deixou usar o microfone. Libera nas permissões do site?'); } };
  r.onend = () => {
    if (voz.rec !== r || !voz.ativa) return;
    voz.rec = null;
    if (ouviu) { voz.silencios = 0; return vozPerguntar(ouviu); }
    if (++voz.silencios >= 3) { vozEncerrar(); return toast('Encerrei a conversa por voz. Quando quiser, é só chamar.'); }
    ouvir(); // uma pausa para pensar não encerra
  };
  vozMostrar('ouvindo');
  try { r.start(); } catch (e) { vozEncerrar(); toast('Não consegui ouvir. Tenta de novo ou escreve?'); }
}

async function vozPerguntar(q) {
  if (VOZ_FIM.test(semAcento(q))) return falar('Combinado. Qualquer coisa, é só me chamar.', vozEncerrar);
  vozMostrar('pensando');
  const m = await enviarSindi(q, true);
  if (!voz.ativa) return;
  if (!m) return ouvir();
  falar(paraFalar(m), ouvir);
}

function vozEncerrar() {
  voz.ativa = false; voz.vez++;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const r = voz.rec; voz.rec = null; try { r?.abort(); } catch (e) { /* já tinha parado */ }
  vozMostrar('');
}
acoes.vozConversa = () => {
  if (voz.ativa) return vozEncerrar();
  if ((typeof HOSPEDADO !== 'undefined' && HOSPEDADO) || !('speechSynthesis' in window) || !reconhecedor()) return toast('Este navegador não conversa por voz. No Chrome ou no Safari do celular funciona.');
  pararDitado();
  voz.ativa = true; voz.silencios = 0;
  falar('Oi. Pode falar.', ouvir); // no iPhone a voz só sai se começar num toque: o oi vem agora, junto com o toque
};
// tocar na faixa enquanto ela fala: ela para e já escuta
acoes.vozInterromper = () => { if (voz.ativa && voz.estado === 'falando') { voz.vez++; speechSynthesis.cancel(); ouvir(); } };
