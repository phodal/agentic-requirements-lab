import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const production = process.argv.includes('dist');
const root = new URL(production ? '../dist/' : '../', import.meta.url);
const port = Number(process.env.PORT || 4173);
const modules = ['app','model','ui','canvas','studio','spec'];
const styles = ['base','canvas','studio','spec'];
const files = new Map([
  ['index.html','text/html; charset=utf-8'], ...(production ? [['relay-offline.html','text/html; charset=utf-8']] : []),
  ...modules.map(name=>[`src/${name}.js`,'text/javascript; charset=utf-8']), ...styles.map(name=>[`src/${name}.css`,'text/css; charset=utf-8']),
]);
const server = createServer(async (req,res) => {
  if (!['HEAD','GET'].includes(req.method)) { res.writeHead(405,{Allow:'GET, HEAD'}).end(); return; }
  const pathname = new URL(req.url, 'http://localhost').pathname.replace(/^\/agentic-requirements-lab(?=\/)/, '');
  const path = pathname === '/' ? 'index.html' : pathname.slice(1);
  if (!files.has(path)) { res.writeHead(404).end('Not found'); return; }
  try {
    const bytes = await readFile(new URL(path,root));
    res.writeHead(200,{'Content-Type':files.get(path),'Content-Length':bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(req.method === 'HEAD' ? undefined : bytes);
  } catch (error) { res.writeHead(error.code === 'ENOENT' ? 404 : 500).end('Unable to serve file'); }
});
server.listen(port,'127.0.0.1',()=>console.log(`Relay ${production ? 'preview' : 'dev'}: http://127.0.0.1:${server.address().port}`));
