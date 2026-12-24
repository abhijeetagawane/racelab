import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('./public/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
export function serve(port=4173){return new Promise((ok,reject)=>{const s=createServer(async(req,res)=>{try{if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return;} const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const f=resolve(root,'.'+(p==='/'?'/index.html':p));if(!f.startsWith(root)||!types[extname(f)]){res.writeHead(404).end();return;}const data=await readFile(f);res.writeHead(200,{'Content-Type':types[extname(f)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(req.method==='HEAD'?undefined:data);}catch{res.writeHead(404).end();}});s.on('error',reject);s.listen(port,'127.0.0.1',()=>ok({server:s,url:'http://127.0.0.1:'+s.address().port+'/'}));});}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const {url}=await serve(Number(process.env.PORT||4173));console.log('RaceLab: '+url);}
