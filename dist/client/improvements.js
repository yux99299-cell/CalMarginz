// Account data remains in the authenticated store; transient UI stays in memory.
let pendingUndo=null,undoTimer=null;

function clearStaleUndo(){
  if(pendingUndo&&pendingUndo.accountId!==activeAccount?.id){pendingUndo=null;clearTimeout(undoTimer)}
  $('#undo-notice').hidden=!pendingUndo;
}
function removeRecord(dayIndex,kind,id){
  if(!accountReady)return;
  const day=days[dayIndex],index=day[kind].findIndex(item=>String(item.id)===String(id));
  if(index<0)return;
  const [record]=day[kind].splice(index,1);
  pendingUndo={accountId:activeAccount.id,date:localDate(day.date),kind,record,index,expires:Date.now()+10000};
  clearTimeout(undoTimer);undoTimer=setTimeout(()=>{pendingUndo=null;clearStaleUndo()},10000);
  if(modal.open)modal.close();render();
  $('#undo-message').textContent=`已删除${kind==='meals'?'餐食':'运动'}：${record.name}`;
  clearStaleUndo();$('#undo-record').focus();
}
function undoRemove(){
  const saved=pendingUndo;
  if(!saved||saved.expires<=Date.now()||!accountReady||saved.accountId!==activeAccount?.id){pendingUndo=null;clearStaleUndo();return}
  let day=days.find(day=>localDate(day.date)===saved.date);
  if(!day){day=journal.find(day=>day.date===saved.date);if(!day){day={date:saved.date,meals:[],exercises:[]};journal.push(day)}}
  if(!day[saved.kind].some(item=>String(item.id)===String(saved.record.id)))day[saved.kind].splice(saved.index,0,saved.record);
  pendingUndo=null;clearTimeout(undoTimer);clearStaleUndo();render();toast('已撤销删除，正在同步');
}
$('#undo-record').onclick=undoRemove;
$('#dismiss-undo').onclick=()=>{pendingUndo=null;clearTimeout(undoTimer);clearStaleUndo()};

function downloadData(content,type,name){
  const url=URL.createObjectURL(new Blob([content],{type})),link=document.createElement('a');
  link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function downloadAccountBackup(){
  if(!accountReady)return;
  downloadData(JSON.stringify({exportedAt:new Date().toISOString(),state:accountState()},null,2),'application/json',`CalMargin-backup-${localDate(new Date())}.json`);
}
function renderSyncNotice(){
  const notice=$('#sync-notice');if(!notice)return;
  notice.hidden=!lastSaveError;if(!lastSaveError)return;
  const protectedFailure=[401,409].includes(lastSaveError.status);
  $('#sync-message').textContent=!accountReady?'账户资料暂未加载成功。':protectedFailure?'记录尚未同步：登录或账户数据已变化。请先备份本页修改，再重新加载核对。':'记录尚未同步，修改仍在当前页面。恢复网络后可重试，请暂时不要关闭页面。';
  $('#retry-sync').textContent=protectedFailure?'查看恢复方式':accountReady?'重试保存':'重试加载';
  $('#retry-sync').disabled=saving;$('#backup-records').hidden=!accountReady;
}
async function retrySync(){
  if([401,409].includes(lastSaveError?.status)){
    openModal('保留修改，再恢复同步',`<p class="form-note">${lastSaveError.status===401?'登录状态已失效。':'资料已在其他页面更新，或当前登录账户发生变化。'} 为避免覆盖记录，请先下载本页备份，再重新加载并核对账户资料。备份文件包含个人资料及餐食、运动明细。</p><div class="recovery-actions"><button type="button" class="primary" id="recovery-backup">下载本页记录备份</button><button type="button" class="secondary" id="recovery-reload" disabled>下载备份后重新加载</button></div>`);
    $('#recovery-backup').onclick=()=>{downloadAccountBackup();$('#recovery-reload').disabled=false};$('#recovery-reload').onclick=()=>location.reload();return;
  }
  if(!accountReady)return loadAccount();
  if(saving)return;
  saveBlocked=false;lastSaveError=null;await queueSave();renderSyncNotice();
}
$('#retry-sync').onclick=retrySync;$('#backup-records').onclick=downloadAccountBackup;
addEventListener('online',()=>{if(accountReady&&saveBlocked&&![400,401,403,409,413,415].includes(lastSaveError?.status))retrySync()});

function historyRows(){
  return accountState().journal.flatMap(day=>[
    ...day.meals.map(record=>({date:day.date,kind:'meal',record})),
    ...day.exercises.map(record=>({date:day.date,kind:'exercise',record})),
  ]).sort((a,b)=>b.date.localeCompare(a.date)||b.record.time.localeCompare(a.record.time));
}
function historyCSV(rows){
  const dates=[...new Set(rows.map(row=>row.date))].sort(),data=[['日期','食物摄入(kcal)','运动额外消耗(kcal)','净摄入(kcal)','碳水(g)','蛋白质(g)','脂肪(g)','说明']];
  for(const date of dates){const matches=rows.filter(row=>row.date===date),meals=matches.filter(row=>row.kind==='meal').map(row=>row.record),exercises=matches.filter(row=>row.kind==='exercise').map(row=>row.record),food=meals.reduce((n,m)=>n+m.cal,0),exercise=exercises.reduce((n,e)=>n+e.cal,0);
    data.push([date,meals.length?food:'',exercises.length?exercise:'',meals.length?food-exercise:'',...['c','p','f'].map(key=>meals.length?meals.reduce((n,m)=>n+(m[key]||0),0).toFixed(1):''),'仅汇总当前筛选匹配的记录；缺少记录留空']);
  }
  return '\ufeff'+data.map(row=>row.map(cell=>'"'+String(cell).replace(/"/g,'""')+'"').join(',')).join('\r\n');
}
function openHistory(){
  if(!accountReady){requireLogin();return}
  const rows=historyRows();let offset=0,filtered=[];const pageSize=30;
  openModal('完整记录',`<div class="history-intro"><p class="form-note">查看全部已记录日期，按食物、运动或日期查找。复用餐食会打开新记录，可继续修改份量。</p><button type="button" class="secondary compact" id="export-history">导出筛选报表</button></div><div class="history-filters"><label>查找记录<input type="search" id="history-query" placeholder="餐食或运动名称" maxlength="120"></label><label>开始日期<input type="date" id="history-from"></label><label>结束日期<input type="date" id="history-to"></label><label>记录类型<select id="history-kind"><option value="all">全部记录</option><option value="meal">餐食</option><option value="exercise">运动</option></select></label></div><p id="history-summary" class="form-note" role="status"></p><div id="history-results"></div><div class="history-pagination"><button type="button" class="secondary compact" id="history-prev">上一页</button><span id="history-page"></span><button type="button" class="secondary compact" id="history-next">下一页</button></div>`);
  modal.classList.add('history-dialog');
  function draw(){
    const query=$('#history-query').value.trim().toLocaleLowerCase(),from=$('#history-from').value,to=$('#history-to').value,kind=$('#history-kind').value;
    if(from&&to&&from>to){filtered=[];$('#history-summary').textContent='开始日期不能晚于结束日期';$('#history-results').innerHTML='';$('#export-history').disabled=true;$('#history-prev').disabled=true;$('#history-next').disabled=true;$('#history-page').textContent='';return}
    filtered=rows.filter(row=>(!from||row.date>=from)&&(!to||row.date<=to)&&(kind==='all'||row.kind===kind)&&(!query||(row.record.name+' '+(row.kind==='meal'?cats[row.record.cat]:'运动')).toLocaleLowerCase().includes(query)));
    offset=Math.min(offset,Math.max(0,Math.floor((filtered.length-1)/pageSize)*pageSize));
    const food=filtered.filter(row=>row.kind==='meal').reduce((n,row)=>n+row.record.cal,0),exercise=filtered.filter(row=>row.kind==='exercise').reduce((n,row)=>n+row.record.cal,0);
    $('#history-summary').textContent=`${new Set(filtered.map(row=>row.date)).size} 个记录日 · ${filtered.length} 条匹配 · 摄入 ${num(food)} / 运动 ${num(exercise)} kcal`;
    $('#export-history').disabled=!filtered.length;
    $('#history-results').innerHTML=filtered.length?filtered.slice(offset,offset+pageSize).map((row,i)=>`<article class="history-row"><span class="history-symbol ${row.kind}" data-icon="${row.kind==='meal'?'fork':'activity'}"></span><div><strong>${escape(row.record.name)}</strong><small>${row.date} · ${row.record.time} · ${row.kind==='meal'?cats[row.record.cat]:row.record.minutes+' 分钟'}</small>${row.kind==='meal'?`<p>${row.record.ingredients.length} 种食材 · 碳水 ${num(row.record.c)} / 蛋白质 ${num(row.record.p)} / 脂肪 ${num(row.record.f)} g</p>`:''}</div><div class="history-value"><b>${row.kind==='exercise'?'−':''}${num(row.record.cal)} <small>kcal</small></b>${row.kind==='meal'?`<button type="button" class="text-button" data-history-copy="${offset+i}">复用这餐</button>`:''}</div></article>`).join(''):'<div class="empty-state">没有匹配的记录。试试其他名称或日期范围。</div>';
    $('#history-prev').disabled=offset===0;$('#history-next').disabled=offset+pageSize>=filtered.length;$('#history-page').textContent=filtered.length?`${Math.floor(offset/pageSize)+1} / ${Math.ceil(filtered.length/pageSize)}`:'0 / 0';
    icons($('#history-results'));$$('[data-history-copy]').forEach(button=>button.onclick=()=>{const row=filtered[+button.dataset.historyCopy];modal.close();openMealForm(row.record,null,true)});
  }
  ['#history-query','#history-from','#history-to','#history-kind'].forEach(selector=>$(selector).addEventListener('input',()=>{offset=0;draw()}));
  $('#history-prev').onclick=()=>{offset=Math.max(0,offset-pageSize);draw()};$('#history-next').onclick=()=>{offset+=pageSize;draw()};
  $('#export-history').onclick=()=>downloadData(historyCSV(filtered),'text/csv;charset=utf-8',`CalMargin-history-${localDate(new Date())}.csv`);
  draw();
}
document.addEventListener('click',event=>{if(event.target.closest('[data-open-history]'))openHistory()});
modal.addEventListener('close',()=>modal.classList.remove('history-dialog'));
