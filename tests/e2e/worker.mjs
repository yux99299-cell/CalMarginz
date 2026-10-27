// TEST ENTRY ONLY. These controls and the mock SMS transport are excluded from dist.
import app from '../../dist/server/index.js';
import {createPhoneAuth,AuthError} from '../../dist/server/phone-auth.js';
let configured=true,providerFailure=false;
const auth=createPhoneAuth({smsSender:async(env,phone,code)=>{if(providerFailure)throw new AuthError('验证码发送失败，请稍后重试',503);await env.BUCKET.put('test/outbox/'+phone,JSON.stringify({code}))}});
const json=data=>Response.json(data,{headers:{'Cache-Control':'no-store'}});
export default {async fetch(request,env,ctx){const url=new URL(request.url);
  if(url.pathname==='/__test/health')return json({ready:true});
  if(url.pathname==='/__test/reset'&&request.method==='POST'){for(;;){const list=await env.BUCKET.list({limit:1000});if(!list.objects.length)break;await env.BUCKET.delete(list.objects.map(o=>o.key))}configured=true;providerFailure=false;return json({success:true})}
  if(url.pathname==='/__test/config'&&request.method==='POST'){const data=await request.json();if(typeof data.configured==='boolean')configured=data.configured;if(typeof data.providerFailure==='boolean')providerFailure=data.providerFailure;return json({success:true})}
  if(url.pathname==='/__test/sms'){const result=await env.BUCKET.get('test/outbox/+86'+url.searchParams.get('phone'));return result?json(await result.json()):new Response(null,{status:404})}
  if(url.pathname==='/__test/expire'&&request.method==='POST'){const {kind}=await request.json(),list=await env.BUCKET.list({prefix:kind==='cooldown'?'auth/cooldowns/':'auth/transient/'});for(const item of list.objects){if(kind!=='cooldown'&&!item.key.includes('/'+kind+'-'))continue;const record=await (await env.BUCKET.get(item.key)).json();record.expires=Date.now()-1;await env.BUCKET.put(item.key,JSON.stringify(record))}return json({success:true})}
  const runtime=configured?env:{...env,SMS_PROVIDER:''};
  return url.pathname.startsWith('/api/auth/')?auth.handle(request,runtime,ctx):app.fetch(request,runtime,ctx);
}};
