import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, sep, extname } from "node:path";

const root = fileURLToPath(new URL("../",import.meta.url));
const dist = resolve(root,"dist");
const port = Number(process.env.PORT ?? "3001");
if (!Number.isSafeInteger(port) || port<1024 || port>65535) throw new RangeError("Invalid PORT");
const mime = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8"};
createServer(async (req,res)=>{
  if(req.method!=="GET" && req.method!=="HEAD"){res.writeHead(405).end();return;}
  try {
    const pathname=decodeURIComponent(new URL(req.url??"/","http://localhost").pathname);
    const file=resolve(root,"."+ (pathname==="/"?"/index.html":pathname));
    if(file!==resolve(root,"index.html") && !file.startsWith(dist+sep)){
      res.writeHead(404).end("Not found");return;
    }
    const contentType=mime[extname(file)];
    if(!contentType){res.writeHead(404).end("Not found");return;}
    const body=await readFile(file);
    res.writeHead(200,{"Content-Type":contentType,"X-Content-Type-Options":"nosniff","Cache-Control":"no-store"});
    res.end(req.method==="HEAD"?undefined:body);
  } catch{res.writeHead(404).end("Not found");}
}).listen(port,"127.0.0.1",()=>console.log("Demo: http://localhost:"+port));
