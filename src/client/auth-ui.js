let authInfo=null,authCooldownUntil=0,loginOpening=null;
function accountPanelHTML(){return`<section class="panel account-login-panel"><div><span class="account-login-icon" data-icon="check"></span><div><h2>${activeAccount?.type==='phone'?'手机号账户':'当前账户'}</h2><p>${activeAccount?.type==='phone'?escape(activeAccount.maskedPhone)+' · 已验证手机号':'已通过 ChatGPT 登录 · 个人记录已保存'}</p></div></div><button type="button" class="secondary compact" data-account-action="${activeAccount?.type==='phone'?'logout':'login'}">${activeAccount?.type==='phone'?'退出手机号账户':'关联手机号'}</button></section>`}
function bindAccountControls(root=document){root.querySelectorAll('[data-account-action]').forEach(b=>b.onclick=()=>b.dataset.accountAction==='logout'?logoutPhone():openPhoneLogin())}
function renderAuthIdentity(){if(window.clearStaleUndo)clearStaleUndo();const button=$('#phone-login-button');button.textContent=activeAccount?.type==='phone'?activeAccount.maskedPhone:'手机号登录';button.onclick=()=>activeAccount?.type==='phone'?openAccountDialog():openPhoneLogin();$('.mobile-nav').hidden=false;document.body.classList.toggle('guest-mode',!accountReady);$('#guest-banner').hidden=accountReady}
function openAccountDialog(){openModal('登录账户',`<p>已登录手机号账户：${escape(activeAccount.maskedPhone)}</p><p class="form-note">个人资料、餐食和运动记录保存到此账户。</p><button type="button" class="secondary" data-account-action="logout">退出手机号账户</button>`);bindAccountControls(modal)}
async function refreshAuth(){authInfo=await api('/api/auth/session');return authInfo}
function loginMarkup({dialog=false}={}){const available=!!authInfo?.smsAvailable,canLink=authInfo?.account?.type==='platform',retry=Math.max(0,Math.ceil((authCooldownUntil-Date.now())/1000));return`<form class="phone-login-form" id="phone-login-form"><div class="login-intro"><span class="login-kicker">CALMARGIN ACCOUNT</span><h${dialog?'3':'1'}>手机号登录</h${dialog?'3':'1'}><p>让每一餐、每一次运动，都留在你的账户里。</p></div>${!available?'<div class="sms-unavailable" role="status"><strong>短信登录尚未开通</strong><p>验证码服务正在准备中，暂不能发送短信。已有记录可通过原账户访问。</p></div>':''}<label for="login-phone">手机号<span class="phone-field"><span class="country-code">+86</span><input id="login-phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" maxlength="18" placeholder="中国大陆 11 位手机号" required pattern="1[3-9][0-9]{9}"></span></label><label for="login-code">短信验证码<span class="code-field"><input id="login-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 位验证码" pattern="[0-9]{6}" required><button class="secondary" type="button" id="send-login-code" ${!available||retry?'disabled':''}>${retry?retry+' 秒后重发':'获取验证码'}</button></span></label>${canLink?'<label class="link-current-account"><input type="checkbox" name="linkCurrent" checked><span>关联当前账户，保留已有资料与记录</span></label><p class="form-note">仅在验证成功后关联。若手机号已有其他账户，请取消勾选后登录。</p>':'<p class="form-note">首次验证成功后自动创建账户；每个账户保存自己的资料与记录。</p>'}<p class="otp-validity" id="otp-validity" role="timer" aria-label="验证码剩余有效时间"></p><p class="login-feedback" id="login-feedback" role="status" aria-live="polite"></p><button class="primary" type="submit" id="verify-login-code" disabled>验证并登录</button><p class="form-note">验证码 5 分钟内有效。登录状态在此设备保留 7 天。</p><div class="legacy-login">${authInfo?.authenticated?'<button type="button" class="text-button" id="return-current-account">继续使用当前账户</button>':'<a href="/signin-with-chatgpt?return_to=%2F%23mine" target="_top">使用原 ChatGPT 账户登录</a>'}</div></form>`}
function requireLogin(){
  if(!authResolved){toast('正在检查登录状态，请稍候');return false}
  openPhoneLogin();return false;
}
async function openPhoneLogin(){
  if(modal.open&&modal.querySelector('#phone-login-form'))return;
  if(loginOpening)return loginOpening;
  loginOpening=(async()=>{
    try{
      await refreshAuth();
      openModal('账户登录',loginMarkup({dialog:true})+(!accountReady?'<div class="guest-login-footer"><button type="button" class="secondary" id="browse-without-login">暂时浏览界面</button><p>浏览界面无需登录，使用记录、计算和报表功能需登录。</p></div>':''));
      bindLoginForm(modal);
      const browse=modal.querySelector('#browse-without-login');if(browse)browse.onclick=()=>modal.close();
    }catch(e){
      openModal('登录服务暂不可用','<p class="form-note">暂时无法载入登录信息，请稍后重试。你仍可关闭弹窗查看界面。</p><button type="button" class="secondary" id="retry-login-load">重试加载</button>');
      $('#retry-login-load').onclick=()=>{modal.close();openPhoneLogin()};
    }
  })();
  try{await loginOpening}finally{loginOpening=null}
}
async function showGuestOverview(){
  accountReady=false;activeAccount=null;accountProfile=null;avatarPresent=false;avatarVersion++;bodyWeight=null;target=2100;
  journal=[];accountEtag=null;lastSaved='';saveBlocked=false;lastSaveError=null;
  days=Array.from({length:7},(_,i)=>{const date=new Date();date.setHours(12,0,0,0);date.setDate(date.getDate()-6+i);return {date,meals:[],exercises:[]}});
  selected=6;period='week';metric='net';
  $$('[data-period]').forEach(button=>button.classList.toggle('selected',button.dataset.period===period));
  $$('[data-metric]').forEach(button=>button.classList.toggle('selected',button.dataset.metric===metric));
  document.body.classList.add('guest-mode');$('#guest-banner').hidden=false;$('#overview').hidden=false;$('#mine').hidden=true;
  render();renderIdentity();renderGuestOverview();renderAuthIdentity();renderSyncNotice();route();
  authResolved=true;await openPhoneLogin();
}
function renderGuestOverview(){
  $('#save-status').textContent='未登录';
  ['#today-total','#exercise-total','#net-total','#week-average','#balance-value','#progress-percent','#budget-intake','#budget-target','#selected-cal','#recent-cal'].forEach(selector=>$(selector).textContent='—');
  $('#target-value').textContent='登录后设置';$('#weight-value').textContent='登录后填写';
  $('#daily-change').textContent='登录后查看';$('#average-diff').textContent='登录后查看';$('#average-diff').nextElementSibling.textContent='个人热量趋势';
  $('#exercise-minutes').textContent='登录后记录运动';$('#balance-label').textContent='登录后查看';$('#days-count').textContent='记录与报表需登录';
  $('#selected-balance').textContent='登录后查看记录';$('#meal-count').textContent='登录后查看';
  $('#recent-name').textContent='登录后记录第一餐';$('#recent-time').textContent='食物与份量自动计算热量';
  $('#heatmap').innerHTML='<div class="empty-state">登录后查看餐食热力图</div>';
  $('#macros').innerHTML=['碳水化合物','蛋白质','脂肪'].map(name=>`<div class="macro-item"><span>${name}</span><b>— g</b></div>`).join('');
  $('#macro-bar').innerHTML='';$('#energy-equation').innerHTML='<p class="form-note">登录后查看食物摄入、运动额外消耗和净摄入。</p>';
  $('#exercise-list').innerHTML='<div class="activity-empty">登录后记录运动<small>填写运动类型、时长与自定义强度</small></div>';
}
// Capture mouse and keyboard-generated clicks before any account feature handler runs.
document.addEventListener('click',event=>{
  if(accountReady)return;
  const trigger=event.target.closest('[data-action],[data-open-history],[data-period],[data-metric],[data-candle],a[href="#mine"],.sidebar nav a,.mobile-nav a,[data-guest-login]');
  if(!trigger||trigger.dataset.action==='appearance'||trigger.getAttribute('href')==='#overview')return;
  event.preventDefault();event.stopImmediatePropagation();requireLogin();
},true);

async function settleAccountWrites(){if(!accountReady)return;if(saving)await savePromise;if(JSON.stringify(accountState())!==lastSaved)await queueSave();if(saveBlocked||JSON.stringify(accountState())!==lastSaved)throw Error('有记录尚未保存，请先重试保存，再切换账户')}
function bindLoginForm(root){const form=root.querySelector('#phone-login-form'),phone=form.elements.phone,code=form.elements.code,send=form.querySelector('#send-login-code'),verify=form.querySelector('#verify-login-code'),feedback=form.querySelector('#login-feedback');let challenge=null,sending=false,verifying=false,timer;
const normalized=()=>phone.value.replace(/[\s-]/g,'').replace(/^\+86/,'');function tick(){if(!form.isConnected||root===modal&&!modal.open){clearInterval(timer);return}const validity=form.querySelector('#otp-validity');if(challenge&&challenge.expires<=Date.now()){challenge=null;code.value='';feedback.textContent='验证码已过期，请重新获取';feedback.classList.add('error')}if(validity){const left=challenge?Math.max(0,Math.ceil((challenge.expires-Date.now())/1000)):0;validity.textContent=left?'验证码有效期还剩 '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'';}const seconds=Math.max(0,Math.ceil((authCooldownUntil-Date.now())/1000));send.textContent=sending?'正在发送…':seconds?`${seconds} 秒后重发`:'获取验证码';send.disabled=!authInfo?.smsAvailable||sending||seconds>0;verify.disabled=!challenge||verifying||!/^\d{6}$/.test(code.value)||normalized()!==challenge.phone}tick();timer=setInterval(tick,1000);
phone.oninput=()=>{if(challenge&&normalized()!==challenge.phone){challenge=null;code.value='';feedback.textContent='手机号已修改，请重新获取验证码'}tick()};phone.onblur=()=>{phone.value=normalized()};code.oninput=()=>{code.value=code.value.replace(/[^0-9]/g,'').slice(0,6);tick()};send.onclick=async()=>{if(!authInfo?.smsAvailable)return;phone.value=normalized();if(!phone.reportValidity())return;const sentPhone=phone.value;sending=true;feedback.textContent='';tick();try{const result=await api('/api/auth/send-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone:sentPhone})});challenge=normalized()===sentPhone?{id:result.challengeId,phone:sentPhone,expires:Date.now()+result.expiresIn*1000}:null;authCooldownUntil=Date.now()+result.retryAfter*1000;feedback.textContent=challenge?'验证码已发送至 '+result.maskedPhone+'，请查看短信':'手机号已修改，发送的验证码属于原号码；请稍后重新获取';feedback.classList.remove('error');code.focus()}catch(e){feedback.textContent=e.message;feedback.classList.add('error');if(e.retryAfter)authCooldownUntil=Date.now()+e.retryAfter*1000}finally{sending=false;tick()}};
form.onsubmit=async e=>{e.preventDefault();if(!challenge||verifying)return;verifying=true;tick();try{await settleAccountWrites();await api('/api/auth/verify-code',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone:normalized(),code:code.value,challengeId:challenge.id,linkCurrent:!!form.elements.linkCurrent?.checked})});clearInterval(timer);if(modal.open)modal.close();accountReady=false;saveBlocked=false;lastSaved='';journal=[];days.forEach(d=>{d.meals=[];d.exercises=[]});await refreshAuth();await loadAccount();toast('手机号验证成功，已登录')}catch(e){feedback.textContent=e.message;feedback.classList.add('error')}finally{verifying=false;tick()}};
if(form.querySelector('#return-current-account'))form.querySelector('#return-current-account').onclick=()=>{clearInterval(timer);if(modal.open)modal.close();if(!accountReady)loadAccount()}}
async function logoutPhone(){if(saving){await savePromise;if(saveBlocked){toast('有记录尚未保存，请先重试保存');return}}if(accountReady&&JSON.stringify(accountState())!==lastSaved){await queueSave();if(saveBlocked){toast('有记录尚未保存，请先重试保存');return}}try{await api('/api/auth/logout',{method:'POST'});if(modal.open)modal.close();accountReady=false;activeAccount=null;accountProfile=null;avatarPresent=false;journal=[];days.forEach(d=>{d.meals=[];d.exercises=[]});const auth=await refreshAuth();if(auth.authenticated){await loadAccount();toast('已退出手机号账户，回到原账户')}else{await showGuestOverview();toast('已退出登录')}}catch(e){toast(e.message)}}
async function initAuth(){try{const auth=await refreshAuth();authResolved=true;if(auth.authenticated)await loadAccount();else await showGuestOverview();renderAuthIdentity()}catch(e){authResolved=true;await showGuestOverview()}}
$('#phone-login-button').onclick=openPhoneLogin;addEventListener('DOMContentLoaded',initAuth);
