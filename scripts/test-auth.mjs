import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createPhoneAuth,signAliyun,smsConfigured,normalizePhone} from '../src/phone-auth.js';
const require=createRequire(import.meta.url),{Miniflare}=require('miniflare');
const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("ok")}}',compatibilityDate:'2026-08-01',r2Buckets:['BUCKET']});
try {
 const bucket=await mf.getR2Bucket('BUCKET');
 let now=Date.parse('2026-10-07T10:00:00Z'),delivered=new Map(),deliveries=0;
 const env={BUCKET:bucket,SMS_PROVIDER:'aliyun',AUTH_HMAC_KEY:'unit-test-only-secret-at-least-32-characters',ALIYUN_ACCESS_KEY_ID:'test-key',ALIYUN_ACCESS_KEY_SECRET:'test-secret',ALIYUN_SMS_SIGN_NAME:'测试',ALIYUN_SMS_TEMPLATE_CODE:'SMS_TEST'};
 const auth=createPhoneAuth({clock:()=>now,smsSender:async(_env,phone,code)=>{deliveries++;delivered.set(phone,code)}});
 const request=(path,body,headers={})=>new Request('https://example.test/api/auth/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',Origin:'https://example.test','cf-connecting-ip':'192.0.2.1',...headers},body:body===undefined?undefined:JSON.stringify(body)});
 const call=(path,body,headers={},config=env)=>auth.handle(request(path,body,headers),config);
 const send=async(phone,headers={})=>{const r=await call('send-code',{phone},headers);assert.equal(r.status,200);const d=await r.json();assert(!('code' in d));assert(!JSON.stringify(d).includes(phone));assert.equal(d.retryAfter,60);return d};
 const verify=(phone,challenge,headers={},extra={})=>call('verify-code',{phone,code:delivered.get('+86'+phone),challengeId:challenge.challengeId,...extra},headers);
 assert.equal(smsConfigured({BUCKET:bucket}),false);
 assert.equal((await call('send-code',{phone:'13800138000'},{},{BUCKET:bucket})).status,503);assert.equal(deliveries,0);
 assert.equal((await (await call('session',undefined,{}, {BUCKET:bucket})).json()).authenticated,false);
 assert.equal(await auth.actor(request('session'),env),null);
 assert.equal(normalizePhone('+86 138-0013-8000'),'+8613800138000');
 assert.equal((await call('send-code',{phone:'123'})).status,400);
 assert.equal((await call('send-code',{phone:'13800138000'},{Origin:'https://evil.test'})).status,403);
 assert.equal((await call('send-code',null)).status,400);
 let challenge=await send('13800138000');
 assert.equal((await call('send-code',{phone:'13800138000'})).status,429);
 const winner=await Promise.all([verify('13800138000',challenge),verify('13800138000',challenge)]);
 assert.deepEqual(winner.map(r=>r.status).sort(),[200,401]);
 const logged=winner.find(r=>r.status===200),setCookie=logged.headers.get('Set-Cookie'),cookie=setCookie.split(';')[0];
 assert.match(setCookie,/HttpOnly; Secure; SameSite=Lax; Max-Age=604800/);
 let actor=await auth.actor(request('session',undefined,{Cookie:cookie}),env);assert.equal(actor.type,'phone');assert.match(actor.prefix,/^phone\/accounts\/[a-f0-9]{64}\/$/);
 assert.equal((await verify('13800138000',challenge)).status,401);
 challenge=await send('13900139000');const wrong=delivered.get('+8613900139000')==='000000'?'111111':'000000';
 for(let i=0;i<5;i++)assert.equal((await verify('13900139000',challenge,{}, {code:wrong})).status,401);
 assert.equal((await verify('13900139000',challenge)).status,429);
 challenge=await send('13700137000');now+=300001;assert.equal((await verify('13700137000',challenge)).status,401);
 const owner={'oai-authenticated-user-id':'test-owner'};
 const before=await auth.actor(request('session',undefined,owner),env);assert.equal(before.prefix,'users/test-owner/');
 challenge=await send('13600136000');const linked=await verify('13600136000',challenge,owner,{linkCurrent:true});assert.equal(linked.status,200);
 const linkedCookie=linked.headers.get('Set-Cookie').split(';')[0];
 const after=await auth.actor(request('session',undefined,{Cookie:linkedCookie}),env);assert.equal(after.prefix,before.prefix);assert.equal(after.id,before.id);
 assert.notEqual(actor.id,after.id);
 now+=61000;challenge=await send('13800138000');assert.equal((await verify('13800138000',challenge,owner,{linkCurrent:true})).status,409);
 const all=await bucket.list({prefix:'auth/'});for(const item of all.objects){const value=await (await bucket.get(item.key)).text();assert(!value.includes('+86138'));assert(!value.includes('13800138000'));if(item.key.includes('challenge-'))assert(!Object.hasOwn(JSON.parse(value),'code'))}
 let logout=await call('logout',{}, {Cookie:cookie});assert.equal(logout.status,200);assert.match(logout.headers.get('Set-Cookie'),/Max-Age=0/);assert.equal(await auth.actor(request('session',undefined,{Cookie:cookie}),env),null);
 now+=604800001;assert.equal(await auth.actor(request('session',undefined,{Cookie:linkedCookie}),env),null);
 // Concurrent sends to one phone cannot bypass the resend cooldown.
 const phone='13500135000',beforeSend=deliveries;
 const sends=await Promise.all([call('send-code',{phone}),call('send-code',{phone})]);
 assert.deepEqual(sends.map(r=>r.status).sort(),[200,429]);assert.equal(deliveries,beforeSend+1);
 // A configured global daily budget prevents another paid send.
 now+=86400000;const limited={...env,SMS_DAILY_LIMIT:'1'};
 assert.equal((await call('send-code',{phone:'13400134000'},{},limited)).status,200);
 const budgetUsed=deliveries;assert.equal((await call('send-code',{phone:'13300133000'},{},limited)).status,429);assert.equal(deliveries,budgetUsed);
 console.log('PASS: atomic verification/cooldown, replay rejection, lockout/expiry, sessions/logout, identity isolation, legacy linkage, unconfigured/invalid/CSRF handling, daily SMS budget');
} finally {await mf.dispose()}
