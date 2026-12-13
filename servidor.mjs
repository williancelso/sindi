// Servidor local simples para abrir o app em http://localhost:3014 (o app também abre direto pelo index.html).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const pasta = fileURLToPath(new URL('.', import.meta.url));
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const porta = Number(process.env.PORT || 3014);

createServer(async (req, res) => {
  const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const arquivo = normalize(join(pasta, caminho === '/' ? 'index.html' : caminho));
  if (!arquivo.startsWith(pasta) || arquivo.endsWith('servidor.mjs')) { res.writeHead(404); return res.end(); }
  try {
    const conteudo = await readFile(arquivo);
    res.writeHead(200, { 'Content-Type': (tipos[extname(arquivo)] || 'application/octet-stream') + '; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(conteudo);
  } catch { res.writeHead(404); res.end('Não encontrado'); }
}).listen(porta, '127.0.0.1', () => console.log(`Sindi em http://localhost:${porta}`));
