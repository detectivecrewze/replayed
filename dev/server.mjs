import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.m4a':'audio/mp4','.mp4':'video/mp4','.woff2':'font/woff2','.ttf':'font/ttf'};
const port=Number(process.env.PORT)||3136;
http.createServer(async(req,res)=>{try{let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname); if(name==='/' || name==='/demo')name='/index.html'; if(name==='/studio')name='/studio.html'; if(name==='/admin')name='/admin.html'; const file=path.resolve(root,'.'+name); if(!file.startsWith(root+path.sep)||name.split('/').some(p=>p.startsWith('.'))||!mime[path.extname(file)])throw Error(); const data=await readFile(file);res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Cache-Control':'no-cache'});res.end(data);}catch{res.writeHead(404);res.end('Not found');}}).listen(port,'0.0.0.0',()=>console.log(`Us, Replayed: http://localhost:${port}`));
