// Ícones da Sindi.
// Os desenhos seguem "Os símbolos dela" do brand book: formas chapadas, cantos macios,
// até três cores da paleta por ícone e nenhum contorno preto.
// Os oito símbolos (sol, nuvem, plantinha, regador, chaves, interfone, guarda-chuva e
// caixa de correio) copiam o desenho do brand book. Os outros foram feitos no mesmo jeito.
const COR = { ceu: '#8FB3D1', salvia: '#7A9A7E', pessego: '#E9B99C', telhado: '#5B7DA3', noite: '#2E3A4F', nuvem: '#F5F8FB' };

const DESENHOS = {
  // ---- os oito símbolos do brand book ----
  sol: `<circle cx="24" cy="24" r="9" fill="${COR.pessego}"/>
    <g stroke="${COR.pessego}" stroke-width="3.2" stroke-linecap="round"><path d="M24 5v4M24 39v4M5 24h4M39 24h4M10.6 10.6l2.8 2.8M34.6 34.6l2.8 2.8M37.4 10.6l-2.8 2.8M13.4 34.6l-2.8 2.8"/></g>`,
  nuvem: `<path d="M12 36a7 7 0 0 1-1-13.9A11 11 0 0 1 32.4 18 8 8 0 0 1 37 36z" fill="${COR.ceu}"/>`,
  plantinha: `<path d="M24 26c-3.4-4-3.6-10.4 0-16 3.6 5.6 3.4 12 0 16z" fill="${COR.salvia}"/>
    <path d="M23 27c-4.6.4-9.6-1.6-12-5 4.4-1.6 9.4-.4 12 5zM25 27c4.6.4 9.6-1.6 12-5-4.4-1.6-9.4-.4-12 5z" fill="${COR.salvia}"/>
    <path d="M16 27h16l-2.2 13.2a2 2 0 0 1-2 1.8h-7.6a2 2 0 0 1-2-1.8z" fill="${COR.pessego}"/>`,
  regador: `<path d="M17.5 17a6.5 6.5 0 0 1 13 0" fill="none" stroke="${COR.telhado}" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M9 18h26l-2.4 20.2a2 2 0 0 1-2 1.8H13.4a2 2 0 0 1-2-1.8z" fill="${COR.telhado}"/>
    <path d="M33 26l8.6-8.6" stroke="${COR.telhado}" stroke-width="3.6" stroke-linecap="round"/><circle cx="42" cy="17" r="2.6" fill="${COR.telhado}"/>`,
  chaves: `<circle cx="14" cy="24" r="7.5" fill="none" stroke="${COR.telhado}" stroke-width="5"/>
    <path d="M21 21.5h21v5h-4v5h-5v-5H21z" fill="${COR.telhado}"/>`,
  interfone: `<rect x="13" y="5" width="22" height="38" rx="6" fill="${COR.telhado}"/>
    <g fill="${COR.nuvem}"><circle cx="19" cy="13" r="1.8"/><circle cx="24" cy="13" r="1.8"/><circle cx="29" cy="13" r="1.8"/><circle cx="19" cy="18.5" r="1.8"/><circle cx="24" cy="18.5" r="1.8"/><circle cx="29" cy="18.5" r="1.8"/></g>
    <circle cx="24" cy="33" r="4.6" fill="${COR.pessego}"/>`,
  'guarda-chuva': `<path d="M4 25C4 14 13 6 24 6s20 8 20 19c-2.4-1.8-4.6-2.4-6.6-1.6-2.2.8-4-.2-6.4-.2-2.6 0-4.2 1.4-7 1.4s-4.4-1.4-7-1.4c-2.4 0-4.2 1-6.4.2C8.6 22.6 6.4 23.2 4 25z" fill="${COR.salvia}"/>
    <path d="M24 23v14.5a4 4 0 0 1-8 0" fill="none" stroke="${COR.telhado}" stroke-width="3.2" stroke-linecap="round"/>`,
  correio: `<path d="M10 20a8 8 0 0 1 8-8h14a6 6 0 0 1 6 6v10H10z" fill="${COR.pessego}"/>
    <rect x="21.5" y="28" width="5" height="16" rx="1.5" fill="${COR.telhado}"/>
    <path d="M34.5 4v12" stroke="${COR.telhado}" stroke-width="3" stroke-linecap="round"/><path d="M35 4.2l7.5 2.6L35 9.4z" fill="${COR.telhado}"/>`,

  // ---- no mesmo jeito, para as outras telas (iguais às páginas 13 e 14 do brand book no Canva, desenhadas em 120 e reduzidas) ----
  painel: `<g transform="scale(.4)"><path d="M27.5 55L32.5 55A7.5 7.5 0 0 1 40 62.5L40 92.5A7.5 7.5 0 0 1 32.5 100L27.5 100A7.5 7.5 0 0 1 20 92.5L20 62.5A7.5 7.5 0 0 1 27.5 55Z" fill="${COR.ceu}"/><path d="M57.5 25L62.5 25A7.5 7.5 0 0 1 70 32.5L70 92.5A7.5 7.5 0 0 1 62.5 100L57.5 100A7.5 7.5 0 0 1 50 92.5L50 32.5A7.5 7.5 0 0 1 57.5 25Z" fill="${COR.telhado}"/><path d="M87.5 40L92.5 40A7.5 7.5 0 0 1 100 47.5L100 92.5A7.5 7.5 0 0 1 92.5 100L87.5 100A7.5 7.5 0 0 1 80 92.5L80 47.5A7.5 7.5 0 0 1 87.5 40Z" fill="${COR.salvia}"/></g>`,
  prancheta: `<g transform="scale(.4)"><path d="M37.5 20L82.5 20A15 15 0 0 1 97.5 35L97.5 92.5A15 15 0 0 1 82.5 107.5L37.5 107.5A15 15 0 0 1 22.5 92.5L22.5 35A15 15 0 0 1 37.5 20Z" fill="${COR.telhado}"/><path d="M50 10L70 10A7.5 7.5 0 0 1 77.5 17.5L77.5 22.5A7.5 7.5 0 0 1 70 30L50 30A7.5 7.5 0 0 1 42.5 22.5L42.5 17.5A7.5 7.5 0 0 1 50 10Z" fill="${COR.pessego}"/><path d="M40.15 49.85L46.4 56.1A3.75 3.75 0 0 1 41.1 61.4L34.85 55.15A3.75 3.75 0 0 1 40.15 49.85ZM41.1 56.1L52.35 44.85A3.75 3.75 0 0 1 57.65 50.15L46.4 61.4A3.75 3.75 0 0 1 41.1 56.1ZM40.15 77.35L46.4 83.6A3.75 3.75 0 0 1 41.1 88.9L34.85 82.65A3.75 3.75 0 0 1 40.15 77.35ZM41.1 83.6L52.35 72.35A3.75 3.75 0 0 1 57.65 77.65L46.4 88.9A3.75 3.75 0 0 1 41.1 83.6ZM65 50L82.5 50A3.75 3.75 0 0 1 82.5 57.5L65 57.5A3.75 3.75 0 0 1 65 50ZM65 77.5L82.5 77.5A3.75 3.75 0 0 1 82.5 85L65 85A3.75 3.75 0 0 1 65 77.5Z" fill="${COR.nuvem}"/></g>`,
  lupa: `<g transform="scale(.4)"><path d="M20 50A30 30 0 1 1 80 50A30 30 0 1 1 20 50Z" fill="${COR.ceu}"/><path d="M32.5 40A7.5 7.5 0 1 1 47.5 40A7.5 7.5 0 1 1 32.5 40Z" fill="${COR.nuvem}"/><path d="M14.4 50A35.6 35.6 0 1 1 85.6 50A35.6 35.6 0 1 1 14.4 50ZM25.6 50A24.4 24.4 0 1 0 74.4 50A24.4 24.4 0 1 0 25.6 50ZM79.3 68.7L105.3 94.7A7.5 7.5 0 0 1 94.7 105.3L68.7 79.3A7.5 7.5 0 0 1 79.3 68.7Z" fill="${COR.telhado}"/></g>`,
  ajustes: `<g transform="scale(.4)"><path d="M20 28.25L100 28.25A4.25 4.25 0 0 1 100 36.75L20 36.75A4.25 4.25 0 0 1 20 28.25ZM20 55.75L100 55.75A4.25 4.25 0 0 1 100 64.25L20 64.25A4.25 4.25 0 0 1 20 55.75ZM20 83.25L100 83.25A4.25 4.25 0 0 1 100 91.75L20 91.75A4.25 4.25 0 0 1 20 83.25Z" fill="${COR.telhado}"/><path d="M30 32.5A12.5 12.5 0 1 1 55 32.5A12.5 12.5 0 1 1 30 32.5Z" fill="${COR.pessego}"/><path d="M65 60A12.5 12.5 0 1 1 90 60A12.5 12.5 0 1 1 65 60Z" fill="${COR.ceu}"/><path d="M37.5 87.5A12.5 12.5 0 1 1 62.5 87.5A12.5 12.5 0 1 1 37.5 87.5Z" fill="${COR.salvia}"/></g>`,
  orcamento: `<g transform="scale(.4)"><path d="M30 10L72.5 10L95 32.5L95 100A10 10 0 0 1 85 110L30 110A10 10 0 0 1 20 100L20 20A10 10 0 0 1 30 10Z" fill="${COR.ceu}"/><path d="M72.5 10L95 32.5L77.5 32.5A5 5 0 0 1 72.5 27.5ZM35 41.25L60 41.25A3.75 3.75 0 0 1 60 48.75L35 48.75A3.75 3.75 0 0 1 35 41.25ZM35 58.75L70 58.75A3.75 3.75 0 0 1 70 66.25L35 66.25A3.75 3.75 0 0 1 35 58.75Z" fill="${COR.telhado}"/><path d="M56.25 85A16.25 16.25 0 1 1 88.75 85A16.25 16.25 0 1 1 56.25 85Z" fill="${COR.pessego}"/></g>`,
  carteira: `<g transform="scale(.4)"><path d="M25 30L70 15A7.5 7.5 0 0 1 80 22L80 30Z" fill="${COR.ceu}"/><path d="M30 30L90 30A17.5 17.5 0 0 1 107.5 47.5L107.5 82.5A17.5 17.5 0 0 1 90 100L30 100A17.5 17.5 0 0 1 12.5 82.5L12.5 47.5A17.5 17.5 0 0 1 30 30Z" fill="${COR.telhado}"/><path d="M85 52.5L95 52.5A12.5 12.5 0 0 1 107.5 65L107.5 65A12.5 12.5 0 0 1 95 77.5L85 77.5A12.5 12.5 0 0 1 72.5 65L72.5 65A12.5 12.5 0 0 1 85 52.5Z" fill="${COR.pessego}"/><path d="M81.25 65A5 5 0 1 1 91.25 65A5 5 0 1 1 81.25 65Z" fill="${COR.nuvem}"/></g>`,
  ferramentas: `<g transform="scale(.4)"><path d="M42.5 32.5L42.5 27.5A7.5 7.5 0 0 1 50 20L70 20A7.5 7.5 0 0 1 77.5 27.5L77.5 32.5L69 32.5L69 28.5L51 28.5L51 32.5ZM27.5 32.5L92.5 32.5A15 15 0 0 1 107.5 47.5L107.5 85A15 15 0 0 1 92.5 100L27.5 100A15 15 0 0 1 12.5 85L12.5 47.5A15 15 0 0 1 27.5 32.5Z" fill="${COR.telhado}"/><path d="M12.5 55L107.5 55L107.5 67.5L12.5 67.5Z" fill="${COR.ceu}"/><path d="M56.25 47.5L63.75 47.5A6.25 6.25 0 0 1 70 53.75L70 68.75A6.25 6.25 0 0 1 63.75 75L56.25 75A6.25 6.25 0 0 1 50 68.75L50 53.75A6.25 6.25 0 0 1 56.25 47.5Z" fill="${COR.pessego}"/></g>`,
  pasta: `<g transform="scale(.4)"><path d="M12.5 32.5A10 10 0 0 1 22.5 22.5L47.5 22.5L57.5 35L97.5 35A10 10 0 0 1 107.5 45L107.5 92.5A10 10 0 0 1 97.5 102.5L22.5 102.5A10 10 0 0 1 12.5 92.5Z" fill="${COR.telhado}"/><path d="M22.5 45L97.5 45A10 10 0 0 1 107.5 55L107.5 92.5A10 10 0 0 1 97.5 102.5L22.5 102.5A10 10 0 0 1 12.5 92.5L12.5 55A10 10 0 0 1 22.5 45Z" fill="${COR.ceu}"/></g>`,
  caixa: `<g transform="scale(.4)"><path d="M15 40L60 20L105 40L105 90L60 110L15 90Z" fill="${COR.ceu}"/><path d="M16.52 36.57L61.52 56.57A3.75 3.75 0 0 1 58.48 63.43L13.48 43.43A3.75 3.75 0 0 1 16.52 36.57ZM58.48 56.57L103.48 36.57A3.75 3.75 0 0 1 106.52 43.43L61.52 63.43A3.75 3.75 0 0 1 58.48 56.57ZM63.75 60L63.75 108A3.75 3.75 0 0 1 56.25 108L56.25 60A3.75 3.75 0 0 1 63.75 60Z" fill="${COR.telhado}"/><path d="M37.07 24.45L82.07 44.95A5 5 0 0 1 77.93 54.05L32.93 33.55A5 5 0 0 1 37.07 24.45ZM85 49.5L85 66A5 5 0 0 1 75 66L75 49.5A5 5 0 0 1 85 49.5Z" fill="${COR.pessego}"/></g>`,
  ferias: `<g transform="scale(.4)"><path d="M55 42.5A20 20 0 1 1 95 42.5A20 20 0 1 1 55 42.5ZM78.5 8.75L78.5 16.25A3.5 3.5 0 0 1 71.5 16.25L71.5 8.75A3.5 3.5 0 0 1 78.5 8.75ZM103.72 19.97L98.72 24.97A3.5 3.5 0 0 1 93.78 20.03L98.78 15.03A3.5 3.5 0 0 1 103.72 19.97ZM110 46L102.5 46A3.5 3.5 0 0 1 102.5 39L110 39A3.5 3.5 0 0 1 110 46Z" fill="${COR.pessego}"/><path d="M16 82A16 16 0 1 1 48 82A16 16 0 1 1 16 82ZM30 68A24 24 0 1 1 78 68A24 24 0 1 1 30 68ZM56 80A18 18 0 1 1 92 80A18 18 0 1 1 56 80ZM25.75 80L82.25 80A9.75 9.75 0 0 1 92 89.75L92 89.75A9.75 9.75 0 0 1 82.25 99.5L25.75 99.5A9.75 9.75 0 0 1 16 89.75L16 89.75A9.75 9.75 0 0 1 25.75 80Z" fill="${COR.ceu}"/></g>`,
  balao: `<g transform="scale(.4)"><path d="M32.5 12.5L87.5 12.5A12.5 12.5 0 0 1 100 25L100 70A12.5 12.5 0 0 1 87.5 82.5L50 82.5L30 100L30 82.5A12.5 12.5 0 0 1 20 70L20 25A12.5 12.5 0 0 1 32.5 12.5Z" fill="${COR.salvia}"/><path d="M36.5 47.5A6 6 0 1 1 48.5 47.5A6 6 0 1 1 36.5 47.5ZM54 47.5A6 6 0 1 1 66 47.5A6 6 0 1 1 54 47.5ZM71.5 47.5A6 6 0 1 1 83.5 47.5A6 6 0 1 1 71.5 47.5Z" fill="${COR.nuvem}"/></g>`,
  calendario: `<g transform="scale(.4)"><path d="M32.5 22.5L87.5 22.5A17.5 17.5 0 0 1 105 40L105 87.5A17.5 17.5 0 0 1 87.5 105L32.5 105A17.5 17.5 0 0 1 15 87.5L15 40A17.5 17.5 0 0 1 32.5 22.5Z" fill="${COR.ceu}"/><path d="M32.5 22.5L87.5 22.5A17.5 17.5 0 0 1 105 40L105 47.5L15 47.5L15 40A17.5 17.5 0 0 1 32.5 22.5ZM44.25 12.5L44.25 32.5A4.25 4.25 0 0 1 35.75 32.5L35.75 12.5A4.25 4.25 0 0 1 44.25 12.5ZM84.25 12.5L84.25 32.5A4.25 4.25 0 0 1 75.75 32.5L75.75 12.5A4.25 4.25 0 0 1 84.25 12.5Z" fill="${COR.telhado}"/><path d="M73.75 67.5L81.25 67.5A6.25 6.25 0 0 1 87.5 73.75L87.5 81.25A6.25 6.25 0 0 1 81.25 87.5L73.75 87.5A6.25 6.25 0 0 1 67.5 81.25L67.5 73.75A6.25 6.25 0 0 1 73.75 67.5Z" fill="${COR.pessego}"/></g>`,
  visita: `<path d="M24 4a16 16 0 0 1 16 16c0 10.4-9.6 18.4-14 23.2a2.7 2.7 0 0 1-4 0C17.6 38.4 8 30.4 8 20A16 16 0 0 1 24 4z" fill="${COR.telhado}"/><circle cx="24" cy="20" r="8" fill="${COR.nuvem}"/><circle cx="24" cy="20" r="4" fill="${COR.pessego}"/>`,
  conselho: `<circle cx="14" cy="19" r="6" fill="${COR.ceu}"/><path d="M3 40a11 11 0 0 1 22 0z" fill="${COR.ceu}"/><circle cx="34" cy="19" r="6" fill="${COR.salvia}"/><path d="M23 40a11 11 0 0 1 22 0z" fill="${COR.salvia}"/><circle cx="24" cy="15" r="7" fill="${COR.telhado}"/><path d="M11 42a13 13 0 0 1 26 0z" fill="${COR.telhado}"/>`,
  historico: `<circle cx="24" cy="24" r="18" fill="${COR.ceu}"/><circle cx="24" cy="24" r="12.5" fill="${COR.nuvem}"/><path d="M24 16.5V24l5 4" fill="none" stroke="${COR.telhado}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  predinho: `<path d="M9 19L24 7l15 12" fill="none" stroke="${COR.telhado}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="13" y="20" width="22" height="22" rx="2" fill="${COR.telhado}"/><g fill="${COR.nuvem}"><rect x="17" y="24" width="5" height="5" rx="1"/><rect x="26" y="24" width="5" height="5" rx="1"/><rect x="17" y="33" width="5" height="5" rx="1"/><rect x="26" y="33" width="5" height="5" rx="1"/></g>`,
};

// ícones de linha, pequenos, para botões e controles (cor do texto em volta)
const LINHAS = {
  busca: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  voltar: '<path d="M15 5l-7 7 7 7"/>',
  avancar: '<path d="M9 5l7 7-7 7"/>',
  abaixo: '<path d="M6 9l6 6 6-6"/>',
  lista: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".6"/><circle cx="4.5" cy="12" r=".6"/><circle cx="4.5" cy="18" r=".6"/>',
  quadro: '<rect x="3.5" y="4" width="5" height="16" rx="1.5"/><rect x="9.5" y="4" width="5" height="11" rx="1.5"/><rect x="15.5" y="4" width="5" height="7" rx="1.5"/>',
  calendario: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  camera: '<path d="M4.5 8h3.2l1.6-2.5h5.4L16.3 8h3.2A1.5 1.5 0 0 1 21 9.5v8A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5v-8A1.5 1.5 0 0 1 4.5 8z"/><circle cx="12" cy="13.2" r="3.3"/>',
  microfone: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  enviar: '<path d="M4 12l16-8-6 16-2.5-6.5z"/><path d="M11.5 13.5L20 4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  baixar: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  subir: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
  imprimir: '<path d="M7 9V4h10v5"/><rect x="3.5" y="9" width="17" height="8" rx="2.5"/><path d="M7 14h10v6H7z"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  lixo: '<path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  relogio: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  desfazer: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
  repetir: '<path d="M17 3l3 3-3 3"/><path d="M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3"/><path d="M20 13v2a3 3 0 0 1-3 3H4"/>',
  filtro: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>',
  sair: '<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10"/>',
  teclado: '<rect x="2.5" y="6" width="19" height="12" rx="3"/><path d="M6.5 10h1M10.5 10h1M14.5 10h1M8 14h8"/>',
  estrela: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
};

function ic(nome, tam = 22, extra = '') {
  if (DESENHOS[nome]) return `<svg class="ic ${extra}" width="${tam}" height="${tam}" viewBox="0 0 48 48" aria-hidden="true">${DESENHOS[nome]}</svg>`;
  if (LINHAS[nome]) return `<svg class="ic linha ${extra}" width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINHAS[nome]}</svg>`;
  return '';
}
// avaliação em estrelas pêssego (cheias) e claras (vazias)
const estrelas = (n = 0) => `<span class="estrelas" aria-label="${n} de 5">${[1, 2, 3, 4, 5].map(i => `<svg width="15" height="15" viewBox="0 0 24 24" class="${i <= n ? 'cheia' : ''}"><path d="${LINHAS.estrela.match(/d="([^"]+)"/)[1]}"/></svg>`).join('')}</span>`;
