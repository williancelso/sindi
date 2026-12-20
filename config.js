// Endereço do banco da Sindi (Supabase). A chave é a pública: pode ficar aqui.
//
// login: false = sem login. Quem abre o link do espaço (#espaco=chave) entra direto, e os dados ficam
// no banco, iguais para todos com o mesmo link. Quem abre o endereço sem esse link vê primeiro
// a tela de cadastro grátis (app/cadastro.js), que cria um espaço só dela.
// login: true = cada pessoa da equipe entra com o próprio acesso (documentos/publicacao.md).
const SUPABASE = { url: 'https://hdjgaisusphmjsajgjyx.supabase.co', chave: 'sb_publishable_c9qi-vBZxbwt_77SI__YUg_RgWy0qEg', login: false };
