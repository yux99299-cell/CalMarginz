import {test as base,expect} from '@playwright/test';
import fs from 'node:fs/promises';
const test=base.extend({page:async({page},use)=>{const errors=[];page.on('pageerror',error=>errors.push(error.message));await use(page);expect(errors).toEqual([])}});
test.beforeEach(async({request})=>{expect((await request.post('/__test/reset')).ok()).toBeTruthy()});
const state=async page=>(await page.request.get('/api/state')).json();
async function control(request,path,data){expect((await request.post('/__test/'+path,{data})).ok()).toBeTruthy()}
async function openLogin(page){await page.goto('/#mine');await expect(page.locator('#modal .phone-login-form')).toBeVisible()}
async function issue(page,phone='13800138000'){
  await page.locator('#login-phone').fill(phone);const response=page.waitForResponse(r=>r.url().endsWith('/api/auth/send-code'));
  await page.locator('#send-login-code').click();const result=await response;expect(result.status()).toBe(200);const challenge=await result.json();expect(challenge).not.toHaveProperty('code');
  await expect(page.locator('#login-feedback')).toContainText('已发送');
  return {phone,challengeId:challenge.challengeId,code:(await (await page.request.get('/__test/sms?phone='+phone)).json()).code};
}
async function verify(page,code,status=200){await page.locator('#login-code').fill(code);const response=page.waitForResponse(r=>r.url().endsWith('/api/auth/verify-code'));await page.locator('#verify-login-code').click();expect((await response).status()).toBe(status)}
async function login(page,phone){const proof=await issue(page,phone);await verify(page,proof.code);await expect(page.locator('#modal')).toBeHidden();await expect(page.locator('#save-status')).toContainText('已同步');return proof}
async function profile(page,name){await page.goto('/#mine');const form=page.locator('#profile-form');await form.locator('[name=name]').fill(name);await form.locator('[name=age]').fill('28');await form.locator('[name=height]').fill('170');await form.locator('[name=weight]').fill('65');await form.locator('button[type=submit]').click();await expect(page.locator('#save-status')).toContainText('已保存')}
async function owner(page,context){await context.setExtraHTTPHeaders({'x-e2e-platform-user':'release-test-owner'});await page.goto('/');await expect(page.locator('#save-status')).toContainText('已同步')}
async function addMeal(page){
  await page.locator('[data-action=add]').first().click();const form=page.locator('#meal-form');await expect(form.locator('[name=food]')).toHaveValue('');await expect(form.locator('[name=amount]')).toHaveValue('');
  await form.locator('[name=food]').fill('鸡胸');await form.locator('.food-suggestions button').first().click();await form.locator('[name=amount]').fill('200');await form.locator('#save-meal').click();
}
async function resend(page,request){await control(request,'expire',{kind:'cooldown'});await page.clock.fastForward(61000);await expect(page.locator('#send-login-code')).toBeEnabled()}

test('anonymous data isolation, spoofed identity rejection and unavailable SMS',async({page,request})=>{
  await openLogin(page);await expect(page.locator('#mine')).toBeHidden();expect((await request.get('/api/state')).status()).toBe(401);expect((await request.get('/api/avatar')).status()).toBe(401);
  expect((await request.get('/api/state',{headers:{'oai-authenticated-user-id':'spoof'}})).status()).toBe(401);
  await control(request,'config',{configured:false});await page.reload();await expect(page.locator('.sms-unavailable')).toBeVisible();await expect(page.locator('#send-login-code')).toBeDisabled();expect((await request.post('/api/auth/send-code',{data:{phone:'13800138000'}})).status()).toBe(503);
});
test('invalid input does not send a code',async({page,request})=>{
  await openLogin(page);await page.locator('#login-phone').fill('123');await page.locator('#send-login-code').click();expect(await page.locator('#login-phone').evaluate(input=>input.checkValidity())).toBe(false);await expect(page.locator('#verify-login-code')).toBeDisabled();expect((await request.post('/api/auth/send-code',{data:{phone:'123'}})).status()).toBe(400);
});
test('first phone login creates one account; profile and secure session survive reload and later login',async({page,context,request})=>{
  await page.clock.install();await openLogin(page);const proof=await login(page);const initial=await state(page);expect(initial.state.profile).toBeNull();expect(initial.account.type).toBe('phone');
  expect((await context.cookies()).find(c=>c.name==='__Host-calmargin_session')).toMatchObject({secure:true,httpOnly:true,sameSite:'Lax',path:'/'});expect(await page.evaluate(()=>document.cookie.includes('__Host-calmargin_session'))).toBe(false);
  await profile(page,'测试资料');await page.reload();await expect(page.locator('[name=name]')).toHaveValue('测试资料');expect((await page.request.post('/api/auth/verify-code',{data:proof})).status()).toBe(401);
  await page.locator('[data-account-action=logout]').click();await expect(page.locator('#modal .phone-login-form')).toBeVisible();expect((await page.request.get('/api/state')).status()).toBe(401);
  await resend(page,request);await login(page);expect((await state(page)).account.id).toBe(initial.account.id);await expect(page.locator('[name=name]')).toHaveValue('测试资料');
});
test('verified phone links original data and cannot reassign an existing independent account',async({page,context,request})=>{
  await page.clock.install();await owner(page,context);await profile(page,'原资料');const original=await state(page);await page.locator('[data-account-action=login]').click();await expect(page.locator('[name=linkCurrent]')).toBeChecked();await login(page,'13600136000');expect((await state(page)).account.id).toBe(original.account.id);
  await page.locator('[data-account-action=logout]').click();await expect(page.locator('#save-status')).toContainText('已同步');expect((await state(page)).account.type).toBe('platform');
  await context.setExtraHTTPHeaders({'x-e2e-platform-user':'different-owner'});await page.reload();await page.locator('[data-account-action=login]').click();await resend(page,request);const proof=await issue(page,'13600136000');await verify(page,proof.code,409);await expect(page.locator('#login-feedback')).toContainText('无法关联');
  await page.locator('[name=linkCurrent]').uncheck();await resend(page,request);await login(page,'13600136000');expect((await state(page)).account.id).toBe(original.account.id);expect((await state(page)).state.profile.name).toBe('原资料');
});
test('wrong OTPs lock after five failures and never create an account',async({page})=>{
  await openLogin(page);const proof=await issue(page),wrong=proof.code==='000000'?'111111':'000000';for(let i=0;i<5;i++)await verify(page,wrong,401);await verify(page,proof.code,429);await expect(page.locator('#login-feedback')).toContainText('验证次数过多');expect((await page.request.get('/api/state')).status()).toBe(401);
});
test('OTP countdown expires locally, phone changes invalidate proof, and server expiry is enforced',async({page,request})=>{
  await page.clock.install();await openLogin(page);const proof=await issue(page);await expect(page.locator('#otp-validity')).toContainText('有效期还剩');await page.locator('#login-code').fill(proof.code);await page.clock.fastForward(300001);await expect(page.locator('#verify-login-code')).toBeDisabled();await expect(page.locator('#login-feedback')).toContainText('已过期');
  await resend(page,request);const next=await issue(page);await control(request,'expire',{kind:'challenge'});await verify(page,next.code,401);await expect(page.locator('#login-feedback')).toContainText('已过期');await page.locator('#login-phone').fill('13900139000');await expect(page.locator('#verify-login-code')).toBeDisabled();await expect(page.locator('#login-code')).toHaveValue('');
});
test('provider errors preserve input, resend recovers, cooldown is server enforced',async({page,request})=>{
  await page.clock.install();await control(request,'config',{providerFailure:true});await openLogin(page);await page.locator('#login-phone').fill('13800138000');const error=page.waitForResponse(r=>r.url().endsWith('/api/auth/send-code'));await page.locator('#send-login-code').click();expect((await error).status()).toBe(503);await expect(page.locator('#login-feedback')).toContainText('发送失败');await expect(page.locator('#login-phone')).toHaveValue('13800138000');
  await control(request,'config',{providerFailure:false});await resend(page,request);await issue(page);await expect(page.locator('#send-login-code')).toBeDisabled();expect((await request.post('/api/auth/send-code',{data:{phone:'13800138000'}})).status()).toBe(429);
});
test('expired sessions and cross-site authentication requests are rejected',async({page,request})=>{
  await openLogin(page);await login(page);await control(request,'expire',{kind:'session'});expect((await page.request.get('/api/state')).status()).toBe(401);await page.reload();await expect(page.locator('#modal .phone-login-form')).toBeVisible();expect((await request.post('/api/auth/send-code',{headers:{Origin:'https://untrusted.test'},data:{phone:'13800138000'}})).status()).toBe(403);
});
test('separate phone accounts stay isolated and stale identity writes fail',async({page,browser,baseURL})=>{
  await openLogin(page);await login(page);await profile(page,'账户甲');const first=await state(page),other=await browser.newContext({baseURL,ignoreHTTPSErrors:true});
  try{const second=await other.newPage();await openLogin(second);await login(second,'13900139000');const next=await state(second);expect(next.account.id).not.toBe(first.account.id);expect(next.state.profile).toBeNull();expect((await second.request.put('/api/state',{headers:{'X-CalMargin-Account':first.account.id},data:{state:first.state,etag:next.etag}})).status()).toBe(409)}finally{await other.close()}
});

test('history searches beyond seven days, exports matching rows and copies old meals without altering originals',async({page,context})=>{
  await owner(page,context);const initial=await state(page);
  const data=await page.evaluate(()=>{const d=new Date();d.setDate(d.getDate()-15);return {date:localDate(d),meal:{id:'old-meal',name:'历史鸡胸肉',cat:1,time:'12:00',...CalorieEngine.meal([{foodId:CalorieEngine.searchFoods('鸡胸')[0].id,quantity:200,measureId:'base',method:'plain',oilGrams:0}])}}});
  initial.state.journal=[{date:data.date,meals:[data.meal],exercises:[]}];expect((await page.request.put('/api/state',{headers:{'X-CalMargin-Account':initial.account.id},data:{state:initial.state,etag:initial.etag}})).status()).toBe(200);
  await page.reload();await expect(page.locator('#save-status')).toContainText('已同步');await page.locator('[data-open-history]').filter({visible:true}).first().click();await expect(page.locator('#history-results')).toContainText('历史鸡胸肉');
  await page.locator('#history-from').fill(data.date);await page.locator('#history-to').fill(data.date);await page.locator('#history-query').fill('历史鸡胸');await expect(page.locator('#history-summary')).toContainText('1 条匹配');
  const download=page.waitForEvent('download');await page.locator('#export-history').click();const csv=await fs.readFile(await (await download).path(),'utf8');expect(csv).toContain(data.date);expect(csv).toContain('240');
  await page.locator('[data-history-copy]').click();await expect(page.locator('#meal-form [name=amount]')).toHaveValue('200');await page.locator('#save-meal').click();await expect(page.locator('#save-status')).toContainText('已保存');
  const saved=await state(page);expect(saved.state.journal.length).toBe(2);expect(saved.state.journal.find(day=>day.date===data.date).meals[0].id).toBe('old-meal');
  await page.locator('[data-action=add]').first().click();await expect(page.locator('#meal-form [name=food]')).toHaveValue('');await expect(page.locator('#meal-form [name=amount]')).toHaveValue('');
});
test('history date errors, no matches, pagination and exercise-only export remain accurate',async({page,context})=>{
  await owner(page,context);const initial=await state(page),journal=await page.evaluate(()=>Array.from({length:32},(_,i)=>{const d=new Date();d.setDate(d.getDate()-i);return {date:localDate(d),meals:[],exercises:[{id:'run-'+i,time:'18:00',activityId:'custom',name:'测试散步',minutes:30,weight:null,mode:'extra',value:100}]}}));
  initial.state.journal=journal;expect((await page.request.put('/api/state',{headers:{'X-CalMargin-Account':initial.account.id},data:{state:initial.state,etag:initial.etag}})).status()).toBe(200);await page.reload();await expect(page.locator('#save-status')).toContainText('已同步');await page.locator('[data-open-history]').filter({visible:true}).first().click();
  await expect(page.locator('.history-row')).toHaveCount(30);await page.locator('#history-next').click();await expect(page.locator('.history-row')).toHaveCount(2);await expect(page.locator('#history-page')).toHaveText('2 / 2');
  const download=page.waitForEvent('download');await page.locator('#export-history').click();const csv=await fs.readFile(await (await download).path(),'utf8');expect(csv).toContain(',"","100","","","","",');
  await page.locator('#history-query').fill('不存在的餐食');await expect(page.locator('#history-results')).toContainText('没有匹配');await expect(page.locator('#export-history')).toBeDisabled();
  await page.locator('#history-from').fill('2026-12-01');await page.locator('#history-to').fill('2026-01-01');await expect(page.locator('#history-summary')).toContainText('开始日期不能晚于');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('meal and exercise deletion can be undone; expired undo keeps deletions saved',async({page,context})=>{
  await page.clock.install();await owner(page,context);await addMeal(page);await expect(page.locator('#save-status')).toContainText('已保存');await page.locator('[data-action=records]').first().click();await page.locator('[data-remove]').click();await expect(page.locator('#undo-notice')).toBeVisible();await page.locator('#undo-record').click();await expect(page.locator('#today-total')).toHaveText('240 kcal');await expect.poll(async()=>(await state(page)).state.journal[0]?.meals.length).toBe(1);
  await page.locator('[data-action=exercise]').first().click();await page.locator('[name=exerciseName]').fill('自定义散步');await page.locator('[name=minutes]').fill('25');await page.locator('[name=mode]').selectOption('extra');await page.locator('[name=value]').fill('100');await page.locator('#save-exercise').click();await expect(page.locator('#exercise-list')).toContainText('自定义散步');
  await page.locator('[data-delete-exercise]').click();await page.locator('#undo-record').click();await expect(page.locator('#exercise-list')).toContainText('自定义散步');
  await page.locator('[data-action=records]').first().click();await page.locator('[data-remove]').click();await page.clock.fastForward(10001);await expect(page.locator('#undo-notice')).toBeHidden();await expect.poll(async()=>(await state(page)).state.journal[0]?.meals.length).toBe(0);await page.reload();await expect(page.locator('#today-total')).toHaveText('0 kcal');
});
test('save failure is visible on mobile, backup contains unsaved input and retry persists it',async({page,context})=>{
  await owner(page,context);let fail=true;await page.route('**/api/state',route=>route.request().method()==='PUT'&&fail?route.fulfill({status:503,json:{error:'临时保存失败'}}):route.continue());
  await addMeal(page);await expect(page.locator('#sync-notice')).toBeVisible();await expect(page.locator('#today-total')).toHaveText('240 kcal');expect((await state(page)).state.journal).toEqual([]);
  const download=page.waitForEvent('download');await page.locator('#backup-records').click();const backup=JSON.parse(await fs.readFile(await (await download).path(),'utf8'));expect(backup.state.journal[0].meals[0].ingredients[0].amount).toBe(200);
  fail=false;await page.locator('#retry-sync').click();await expect(page.locator('#sync-notice')).toBeHidden();expect((await state(page)).state.journal[0].meals[0].cal).toBe(240);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('a real concurrent save conflict does not overwrite the server and offers backup recovery',async({page,context})=>{
  await owner(page,context);const original=await state(page);original.state.target=2300;expect((await page.request.put('/api/state',{headers:{'X-CalMargin-Account':original.account.id},data:{state:original.state,etag:original.etag}})).status()).toBe(200);
  await addMeal(page);await expect(page.locator('#sync-notice')).toBeVisible();await page.locator('#retry-sync').click();await expect(page.locator('#modal-title')).toHaveText('保留修改，再恢复同步');await expect(page.locator('#recovery-reload')).toBeDisabled();
  const download=page.waitForEvent('download');await page.locator('#recovery-backup').click();await download;await expect(page.locator('#recovery-reload')).toBeEnabled();const server=await state(page);expect(server.state.target).toBe(2300);expect(server.state.journal).toEqual([]);
});
test('online recovery retries pending saves and new panels work in both themes',async({page,context},testInfo)=>{
  await owner(page,context);let fail=true;await page.route('**/api/state',route=>route.request().method()==='PUT'&&fail?route.fulfill({status:503,json:{error:'暂时离线'}}):route.continue());await addMeal(page);await expect(page.locator('#sync-notice')).toBeVisible();fail=false;await page.evaluate(()=>dispatchEvent(new Event('online')));await expect(page.locator('#sync-notice')).toBeHidden();
  await page.locator('[data-action=appearance]').click();await page.locator('#modal [data-theme-choice=light]').click();await page.locator('#close-modal').click();await page.locator('[data-open-history]').filter({visible:true}).first().click();await expect(page.locator('.history-row')).toHaveCount(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:testInfo.outputPath('history.png'),fullPage:true});
});

test('initial login closes with X, Escape and browse; guest features reopen it without enabling controls',async({page},testInfo)=>{
  await page.clock.install();await page.goto('/');await expect(page.locator('#modal .phone-login-form')).toBeVisible();
  await page.locator('#close-modal').click();await expect(page.locator('#modal')).toBeHidden();await expect(page.locator('#overview')).toBeVisible();await expect(page.locator('#guest-banner')).toBeVisible();
  await expect(page.locator('#today-total')).toHaveText('—');await expect(page.locator('#profile-form')).toHaveCount(0);
  await page.clock.fastForward(31000);await expect(page.locator('#modal')).toBeHidden();
  for(const selector of ['[data-action=add]','[data-action=exercise]','[data-open-history]','[data-action=target]','[data-action=records]','[data-period=day]','[data-metric=intake]','a[href="#mine"]']){
    await page.locator(selector).filter({visible:true}).first().click();await expect(page.locator('#modal .phone-login-form')).toBeVisible();await page.keyboard.press('Escape');await expect(page.locator('#modal')).toBeHidden();
  }
  await page.locator('[data-candle]').first().focus();await page.keyboard.press('Enter');await expect(page.locator('#modal .phone-login-form')).toBeVisible();await page.locator('#browse-without-login').click();await expect(page.locator('#modal')).toBeHidden();
  expect(await page.evaluate(()=>({period,metric,ready:accountReady,journalLength:journal.length}))).toEqual({period:'week',metric:'net',ready:false,journalLength:0});
  expect((await page.request.put('/api/state',{data:{state:{version:1,profile:null,target:2100,journal:[]}}})).status()).toBe(401);
  expect((await page.request.put('/api/avatar',{headers:{'Content-Type':'image/png'},data:Buffer.from('unlogged upload')})).status()).toBe(401);
  expect(await page.locator('[data-guest-login]').evaluate(button=>getComputedStyle(button).backgroundColor)).toBe(await page.evaluate(()=>document.documentElement.dataset.theme==='dark'?'rgb(193, 248, 121)':'rgb(55, 123, 25)'));expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:testInfo.outputPath('guest-overview.png'),fullPage:true});
});

test('a closed guest popup can log in from a protected action and logout removes previous profile data',async({page})=>{
  await page.goto('/');await expect(page.locator('#modal .phone-login-form')).toBeVisible();await page.locator('#browse-without-login').click();await page.locator('[data-action=add]').first().click();await login(page);
  await expect(page.locator('#guest-banner')).toBeHidden();await addMeal(page);await expect(page.locator('#save-status')).toContainText('已保存');await profile(page,'仅登录用户可见的昵称');
  await page.locator('[data-account-action=logout]').click();await expect(page.locator('#modal .phone-login-form')).toBeVisible();await page.locator('#close-modal').click();await expect(page.locator('#overview')).toBeVisible();await expect(page.locator('#today-total')).toHaveText('—');
  await expect(page.locator('#profile-form')).toHaveCount(0);await expect(page.locator('body')).not.toContainText('仅登录用户可见的昵称');expect((await page.request.get('/api/state')).status()).toBe(401);
});

test('valid existing sessions open without a login prompt; guest deep links never reveal forms',async({page,context})=>{
  await page.goto('/#mine');await expect(page.locator('#modal .phone-login-form')).toBeVisible();await page.locator('#browse-without-login').click();await expect(page.locator('#mine')).toBeHidden();await expect(page.locator('#profile-form')).toHaveCount(0);
  await owner(page,context);await expect(page.locator('#modal')).toBeHidden();await expect(page.locator('#guest-banner')).toBeHidden();await page.goto('/#mine');await expect(page.locator('#profile-form')).toBeVisible();await expect(page.locator('#modal')).toBeHidden();
});

test('unavailable login services still allow dismissing the popup and protect all account data',async({page})=>{
  await page.route('**/api/auth/session',route=>route.fulfill({status:503,json:{error:'登录服务暂不可用'}}));await page.goto('/');await expect(page.locator('#modal-title')).toHaveText('登录服务暂不可用');await page.locator('#close-modal').click();await expect(page.locator('#overview')).toBeVisible();await expect(page.locator('#guest-banner')).toBeVisible();
  await page.locator('[data-action=exercise]').first().click();await expect(page.locator('#modal-title')).toHaveText('登录服务暂不可用');await page.keyboard.press('Escape');await expect(page.locator('#modal')).toBeHidden();expect((await page.request.get('/api/state')).status()).toBe(401);
});
