// ---------- A Sindi viva: o prédio desenhado que respira, pisca e reage à conversa ----------
// Desenhada aqui (e não como imagem) para poder se mexer. Segue o brand book: corpo azul céu, telhado azul telhado,
// quatro janelas, porta e bochechas pêssego, olhos e boca azul noite. Sempre inteira e de frente.
// Expressões: padrão, acenando, pensando, resolvido, falando e tristinha (aprovada por Willian em 19/12/2026:
// olhos baixos e boca para baixo, sem choro). Ela fica tristinha quando alguém é grosso e volta a sorrir com gentileza.
const HUMORES = ['padrao', 'acenando', 'pensando', 'resolvido', 'falando', 'tristinha'];
const sv = { humor: 'padrao', volta: 0, acenou: false };

// rosto = só a cabeça (telhado, rosto e bochechas), para lugares pequenos como o topo da conversa
function sindiViva(altura, rosto) {
  const vb = rosto ? '16 18 88 74' : '0 14 120 136';
  return `<svg class="sv ${sv.humor}${rosto ? ' sv-rosto' : ''}" viewBox="${vb}" height="${altura}" role="img" aria-label="Sindi">
  <ellipse class="sv-sombra" cx="60" cy="142" rx="36" ry="4.5"/>
  <g class="sv-corpo">
    <ellipse class="sv-pe" cx="47" cy="137" rx="9" ry="4.5"/><ellipse class="sv-pe" cx="73" cy="137" rx="9" ry="4.5"/>
    <path class="sv-predio" d="M32 58 Q32 50 40 50 H80 Q88 50 88 58 V135 H32 Z"/>
    <g class="sv-braco sv-be"><ellipse cx="27" cy="102" rx="6" ry="11"/></g>
    <g class="sv-braco sv-bd"><ellipse cx="93" cy="102" rx="6" ry="11"/></g>
    <path class="sv-telhado" d="M26 54 L60 27 L94 54"/>
    <rect class="sv-jan" x="39" y="95" width="10" height="10" rx="1.5"/><rect class="sv-jan" x="71" y="95" width="10" height="10" rx="1.5"/>
    <rect class="sv-jan" x="39" y="112" width="10" height="10" rx="1.5"/><rect class="sv-jan" x="71" y="112" width="10" height="10" rx="1.5"/>
    <path class="sv-porta" d="M53 135 V117 Q53 113 57 113 H63 Q67 113 67 117 V135 Z"/>
    <g class="sv-rosto-g">
      <circle class="sv-boch" cx="42" cy="80" r="5"/><circle class="sv-boch" cx="78" cy="80" r="5"/>
      <g class="sv-olhos"><ellipse class="sv-olho" cx="50" cy="71" rx="3.2" ry="4.2"/><ellipse class="sv-olho" cx="70" cy="71" rx="3.2" ry="4.2"/></g>
      <path class="sv-feliz" d="M45 72 Q50 66 55 72 M65 72 Q70 66 75 72"/>
      <path class="sv-sobr" d="M45.5 65.5 Q49 64.5 53.5 62.5 M74.5 65.5 Q71 64.5 66.5 62.5"/>
      <path class="sv-boca" d="M54 80 Q60 85 66 80"/>
      <path class="sv-boca-triste" d="M55 84 Q60 80 65 84"/>
      <ellipse class="sv-boca-fala" cx="60" cy="82" rx="3.8" ry="3.2"/>
    </g>
  </g>
  <g class="sv-pontos"><circle cx="96" cy="40" r="2.6"/><circle cx="103" cy="32" r="3.4"/><circle cx="111" cy="22" r="4.4"/></g>
  <path class="sv-coracao" d="M100 34 C100 29 107 28 107 34 C107 28 114 29 114 34 C114 39 107 43 107 45 C107 43 100 39 100 34 Z"/>
</svg>`;
}

// muda a expressão de todas as Sindis na tela; com "por", volta a sorrir depois desse tempo
function sindiHumor(humor, por) {
  if (!HUMORES.includes(humor)) humor = 'padrao';
  clearTimeout(sv.volta); sv.humor = humor;
  for (const s of $$('svg.sv')) { HUMORES.forEach(h => s.classList.remove(h)); s.classList.add(humor); }
  if (por) sv.volta = setTimeout(() => sindiHumor('padrao'), por);
}

// o que a pessoa escreveu mexe com ela: grosseria deixa tristinha, gentileza faz voltar a sorrir
const INSULTO = '(burra|idiota|imbecil|estupida|incompetente|anta|retardada|ridicula|patetica|inutil|lixo|porcaria|merda|bosta|uma droga|horrivel|pessima)';
const GROSSERIA = new RegExp([
  '\\b(cala a boca|cala boca|te odeio|odeio voce|vai se f\\w*|vai a merda)\\b',
  `\\b(voce|vc|sindi|sistema|essa ia|esse app|essa coisa)\\b[^.!?]{0,25}\\b${INSULTO}\\b`, // "você é inútil", "esse sistema é uma porcaria"
  `\\b(sua|seu) ${INSULTO}\\b`,
  '\\b(droga|porcaria|merda|bosta) de (sistema|ia|app)\\b'].join('|'));
const GENTILEZA = /\b(desculp\w*|perdao|foi mal|obrigad\w*|valeu|por favor|voce e otima|bom trabalho|muito bem|parabens|te adoro|amo voce)\b/;
const OLA = /^(oi|ola|bom dia|boa tarde|boa noite|e ai|tudo bem)\b/;
function sindiSente(q) {
  const t = semAcento(q || '');
  if (GROSSERIA.test(t)) return 'tristinha';
  if (/\b(obrigad\w*|valeu|parabens|bom trabalho|muito bem|te adoro|amo voce|voce e otima)\b/.test(t)) return 'resolvido';
  if (GENTILEZA.test(t)) return 'padrao';
  if (OLA.test(t)) return 'acenando';
  return null;
}
// depois da resposta: fica tristinha até a próxima fala gentil; agradecimento ganha coração; resolveu algo, também
function sindiReage(q, m) {
  const s = sindiSente(q);
  if (s === 'tristinha') return sindiHumor('tristinha');
  if (s === 'resolvido') return sindiHumor('resolvido', 2600);
  if (s === 'acenando') return sindiHumor('acenando', 2400);
  if (m?.rascunhos?.length || m?.lembrar?.length) return sindiHumor('resolvido', 2200); // a resposta guarda os rascunhos em "rascunhos" (ia.js)
  sindiHumor('padrao');
}
