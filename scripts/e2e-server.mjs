// Local HTTPS and an ephemeral bucket; never used in production.
import {Miniflare} from 'miniflare';
import https from 'node:https';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const temp='.e2e';await fs.mkdir(temp,{recursive:true});
const result=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',temp+'/key.pem','-out',temp+'/cert.pem','-days','2','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1,DNS:localhost'],{stdio:'ignore'});
if(result.status!==0)throw Error('E2E local TLS setup failed');
const assets=path.resolve('dist/client'),mf=new Miniflare({modules:true,scriptPath:'tests/e2e/worker.mjs',modulesRules:[{type:'ESModule',include:['**/*.js','**/*.mjs']}],compatibilityDate:'2026-08-01',r2Buckets:['BUCKET'],bindings:{SMS_PROVIDER:'aliyun',AUTH_HMAC_KEY:'test-only-identity-key-at-least-32-characters',ALIYUN_ACCESS_KEY_ID:'e2e-key',ALIYUN_ACCESS_KEY_SECRET:'e2e-secret',ALIYUN_SMS_SIGN_NAME:'测试',ALIYUN_SMS_TEMPLATE_CODE:'SMS_E2E_ONLY'},serviceBindings:{ASSETS:async request=>{
  const name=new URL(request.url).pathname,file=path.resolve(assets,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(assets+path.sep))return new Response('Not found',{status:404});
  try{return new Response(await fs.readFile(file),{headers:{'Content-Type':{'.html':'text/html;charset=utf-8','.js':'text/javascript;charset=utf-8','.css':'text/css;charset=utf-8'}[path.extname(file)]||'application/octet-stream'}})}catch{return new Response('Not found',{status:404})}
}}});
const server=https.createServer({key:await fs.readFile(temp+'/key.pem'),cert:await fs.readFile(temp+'/cert.pem')},async(req,res)=>{
  try{const chunks=[];for await(const chunk of req)chunks.push(chunk);const headers=new Headers(req.headers);headers.delete('oai-authenticated-user-id');headers.delete('cf-connecting-ip');const platform=headers.get('x-e2e-platform-user');headers.delete('x-e2e-platform-user');if(platform)headers.set('oai-authenticated-user-id',platform);headers.set('cf-connecting-ip','192.0.2.1');const response=await mf.dispatchFetch('https://127.0.0.1:4175'+req.url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()))}catch(error){console.error('E2E server failure',error.name);res.writeHead(500);res.end('Test environment failure')}
});
server.listen(4175,'127.0.0.1',()=>console.log('Isolated E2E environment ready at https://127.0.0.1:4175'));
let stopping=false;async function stop(){if(stopping)return;stopping=true;server.close();await mf.dispose();await fs.rm(temp,{recursive:true,force:true});process.exit(0)}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
