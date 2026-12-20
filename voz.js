// Conversa por voz com a Sindi: ela ouve, responde falando e volta a ouvir, como numa ligação.
// A escuta e a voz são do próprio aparelho (navegador): sem custo e sem chave nova.
// A resposta é a mesma da conversa escrita (enviarSindi, em ia.js); com a IA ligada, ela pede uma resposta curta, de falar.
// Com a IA, ela começa a falar a primeira frase enquanto o resto ainda chega (vozAoVivo).

const voz = { ativa: false, estado: '', rec: null, vez: 0, silencios: 0, aoVivo: null };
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

// um pedaço do que a Sindi escreveu, do jeito de ser lido em voz alta
const MESES_VOZ = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const falavel = t => t.replace(/https?:\/\/\S+/g, '').replace(/#(\d+)/g, 'número $1').replace(/\s+·\s+/g, ', ')
  .replace(/\b(\d{2})\/(\d{2})(\/\d{4})?\b/g, (_, d, m) => `dia ${Number(d)} de ${MESES_VOZ[Number(m) - 1] || m}`).replace(/^\s*[-•]\s*/gm, '').replace(/\s*\n+\s*/g, '. ').replace(/([.!?:])\s*\./g, '$1').trim();
const LIMITE_FALA = 650, RESTO_NA_TELA = 'O resto deixei escrito na tela.';
// a resposta inteira, para falar de uma vez (quando ela não veio aos pedaços)
function paraFalar(m) {
  let t = falavel(m.texto !== undefined ? m.texto : soTexto(m.html || ''));
  if (t.length > 700) { const corte = t.lastIndexOf('. ', LIMITE_FALA); t = t.slice(0, corte > 200 ? corte + 1 : LIMITE_FALA) + ' ' + RESTO_NA_TELA; }
  return t;
}

// uma fala: as frases entram numa fila e saem uma depois da outra (texto longo de uma vez o Chrome corta no meio).
// A fila pode ir crescendo enquanto ela fala; quando acaba e não vem mais nada (fim), chama "depois"
function novaFala() {
  speechSynthesis.cancel();
  const f = { vez: ++voz.vez, v: vozDoAparelho(), fila: [], fim: false, depois: null, ocupada: false, lido: 0, falado: 0, cheio: false };
  f.tocar = () => {
    if (f.vez !== voz.vez || !voz.ativa || f.ocupada) return;
    const p = f.fila.shift();
    if (!p) { if (f.fim && f.depois) { const d = f.depois; f.depois = null; d(); } return; }
    f.ocupada = true;
    const u = new SpeechSynthesisUtterance(p);
    if (f.v) u.voice = f.v; u.lang = 'pt-BR'; u.rate = 1.05;
    u.onend = u.onerror = () => { f.ocupada = false; f.tocar(); };
    speechSynthesis.speak(u);
  };
  f.por = t => { for (const p of (t.match(/[^.!?]+[.!?]*/g) || []).map(p => p.trim()).filter(Boolean)) f.fila.push(p); f.tocar(); };
  return f;
}
function falar(texto, depois) {
  const f = novaFala(); vozMostrar('falando');
  f.fim = true; f.depois = depois; f.por(texto);
}

// a resposta ainda chegando (ia.js chama a cada pedaço, com o texto até ali): cada frase inteira já entra na fila.
// Com "final", entra o que sobrou. Passando do limite, ela avisa que o resto ficou escrito
function vozAoVivo(t, final) {
  if (!voz.ativa) return;
  const f = voz.aoVivo;
  if (f && f.vez !== voz.vez) return; // a pessoa interrompeu
  const resto = t.slice(f ? f.lido : 0), pronto = final ? resto : (resto.match(/^[\s\S]*(?:[.!?](?=\s)|\n)/) || [''])[0];
  if (!pronto.trim()) { if (f) f.lido += pronto.length; return; }
  const g = f || (voz.aoVivo = novaFala());
  g.lido += pronto.length;
  if (g.cheio) return;
  const dito = falavel(pronto);
  if (g.falado && g.falado + dito.length > LIMITE_FALA) { g.cheio = true; g.por(RESTO_NA_TELA); return; }
  g.falado += dito.length;
  if (voz.estado !== 'falando') vozMostrar('falando');
  g.por(dito);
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
  // se a resposta anterior ainda está parando (a pessoa interrompeu), espera um pouco para a pergunta nova não se perder
  for (let n = 0; sindiPensando && n < 30; n++) await new Promise(ok => setTimeout(ok, 100));
  vozMostrar('pensando'); voz.aoVivo = null;
  const vez = voz.vez, m = await enviarSindi(q, true), f = voz.aoVivo;
  voz.aoVivo = null;
  if (!voz.ativa) return;
  if (f ? f.vez !== voz.vez : voz.vez !== vez) return; // ela foi interrompida e já está ouvindo de novo
  if (!m) return ouvir();
  if (!f) return falar(paraFalar(m), ouvir);
  // ela já começou a falar enquanto a resposta chegava: entra o que faltava e a nota, e depois ela volta a ouvir
  voz.aoVivo = f; vozAoVivo(textoVivo, true); voz.aoVivo = null;
  if (m.nota && !f.cheio) f.por(falavel(m.nota));
  f.fim = true; f.depois = ouvir; f.tocar();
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
// tocar na faixa enquanto ela fala: ela para e já escuta. Se a resposta ainda estiver chegando, para de pedir também
acoes.vozInterromper = () => { if (voz.ativa && voz.estado === 'falando') { voz.vez++; speechSynthesis.cancel(); if (sindiPensando) acoes.sindiParar(); ouvir(); } };
