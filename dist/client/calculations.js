/* Prototype reference values: kcal and macronutrients per 100 g, or per 100 ml for drinks.
   Food values are rounded common reference estimates, not branded product lab results.
   MET values: 2024 Adult Compendium of Physical Activities, https://pacompendium.com/. */
(function(root){
const rows=[
['rice','米饭（熟重）',130,28.2,2.7,.3,'g','熟米饭,米饭','ready'],
['brownrice','糙米饭（熟重）',123,25.6,2.7,1,'g','糙米饭','ready'],
['noodle','面条（煮熟）',138,25,4.5,2.1,'g','面条,熟面条','ready'],
['oats','燕麦片（干重）',389,66.3,16.9,6.9,'g','燕麦,燕麦片','raw'],
['bread','全麦面包',247,41.3,13,4.2,'g','面包,全麦吐司,吐司','ready'],
['potato','土豆（生重）',77,17.5,2,.1,'g','土豆','raw'],
['sweetpotato','红薯（生重）',86,20.1,1.6,.1,'g','红薯,地瓜','raw'],
['chicken','鸡胸肉（生重）',120,0,22.5,2.6,'g','鸡胸肉,鸡肉','raw'],
['chickencooked','鸡胸肉（熟重，无油）',165,0,31,3.6,'g','熟鸡胸肉','ready'],
['thigh','去皮鸡腿肉（生重）',119,0,19.7,3.9,'g','鸡腿肉,鸡腿','raw'],
['beef','瘦牛肉（生重）',137,0,21,5.5,'g','牛肉,瘦牛肉','raw'],
['pork','猪里脊（生重）',143,0,21.4,5.9,'g','猪肉,猪里脊','raw'],
['salmon','三文鱼（生重）',208,0,20.4,13.4,'g','三文鱼','raw'],
['shrimp','虾仁（生重）',85,0,20.1,.5,'g','虾,虾仁','raw'],
['egg','鸡蛋（去壳重量）',143,.7,12.6,9.5,'g','鸡蛋,蛋','raw'],
['tofu','豆腐',76,1.9,8.1,4.8,'g','豆腐','raw'],
['broccoli','西兰花（生重）',34,6.6,2.8,.4,'g','西兰花','raw'],
['spinach','菠菜（生重）',23,3.6,2.9,.4,'g','菠菜','raw'],
['tomato','番茄',18,3.9,.9,.2,'g','番茄,西红柿','raw'],
['cucumber','黄瓜',15,3.6,.7,.1,'g','黄瓜','raw'],
['lettuce','生菜',15,2.9,1.4,.2,'g','生菜','raw'],
['carrot','胡萝卜',41,9.6,.9,.2,'g','胡萝卜','raw'],
['mushroom','蘑菇',22,3.3,3.1,.3,'g','蘑菇','raw'],
['apple','苹果（可食部分）',52,13.8,.3,.2,'g','苹果','fruit'],
['banana','香蕉（去皮）',89,22.8,1.1,.3,'g','香蕉','fruit'],
['orange','橙子（去皮）',47,11.8,.9,.1,'g','橙子,橙','fruit'],
['avocado','牛油果（去皮去核）',160,8.5,2,14.7,'g','牛油果','fruit'],
['almond','杏仁',579,21.6,21.2,49.9,'g','杏仁','ready'],
['milk','纯牛奶',61,4.8,3.2,3.3,'ml','牛奶,纯牛奶','drink'],
['skimmilk','脱脂牛奶',34,5,3.4,.1,'ml','脱脂奶,脱脂牛奶','drink'],
['soymilk','无糖豆浆',33,1.7,3,1.8,'ml','豆浆,无糖豆浆','drink'],
['yogurt','原味酸奶',72,9.3,3.5,2.1,'ml','酸奶,原味酸奶','drink'],
['coffee','黑咖啡（无糖）',1,0,.1,0,'ml','咖啡,黑咖啡','drink'],
['latte','拿铁（无糖）',45,3.5,2.5,2.3,'ml','拿铁,无糖拿铁','drink'],
['juice','橙汁',45,10.4,.7,.2,'ml','果汁,橙汁','drink'],
['cola','可乐（含糖）',42,10.6,0,0,'ml','可乐','drink'],
['tea','茶（无糖）',0,0,0,0,'ml','茶,无糖茶','drink'],
['sugar','白砂糖',400,100,0,0,'g','糖,白糖,白砂糖','ready'],
['oil','食用油',900,0,0,100,'g','油,食用油','ready']];
const catalog=root.CalMarginCatalog||{foods:[],portions:{},baseCategories:{},categories:[]};
const foods=[...rows.map(([id,name,kcal,c,p,f,unit,aliases,kind])=>({id,name,kcal,c,p,f,unit,aliases:aliases.split(','),kind,category:catalog.baseCategories[id],source:{type:'reference'},note:'常见食物参考估算，具体以包装、品种及做法为准。'})),...catalog.foods];
const categories=catalog.categories;
function foodSource(food){return food.source?.type==='usda'?'USDA SR28 · '+food.source.ndb:food.source?.type==='recipe'?'参考配方估算':'常见参考估算'}
const methods=[{id:'plain',name:'无额外用油',oil:0},{id:'steam',name:'蒸 / 煮（无油）',oil:0},{id:'roast',name:'烤（少油）',oil:2},{id:'stirfry',name:'炒',oil:5},{id:'panfry',name:'煎',oil:8},{id:'deepfry',name:'炸',oil:15}];
const activities=[{id:'walk',name:'散步',detail:'约 4 km/h',met:3},{id:'brisk',name:'快走',detail:'约 5.6–6.3 km/h',met:4.8},{id:'run',name:'跑步',detail:'约 8 km/h',met:8.5},{id:'bike',name:'骑行',detail:'休闲骑行，低于 16 km/h',met:4},{id:'swim',name:'游泳',detail:'自由泳，慢速',met:5.8},{id:'strength',name:'力量训练',detail:'多动作，中等强度',met:3.5},{id:'yoga',name:'瑜伽',detail:'哈他瑜伽',met:2.3},{id:'rope',name:'跳绳',detail:'慢速，低于 100 次/分钟',met:8.3},{id:'badminton',name:'羽毛球',detail:'休闲双打 / 单打',met:5.5},{id:'basketball',name:'篮球',detail:'非比赛练习',met:6}];
// Household portions are prototype estimates, shown explicitly beside their base amount.
const portionRefs={rice:[['bowl','碗',150]],brownrice:[['bowl','碗',150]],noodle:[['bowl','碗',180]],bread:[['slice','片',30]],egg:[['piece','个',50]],apple:[['piece','个',180]],banana:[['piece','根',100]],orange:[['piece','个',130]],avocado:[['half','半个',70]],milk:[['cup','杯',250]],skimmilk:[['cup','杯',250]],soymilk:[['cup','杯',250]],yogurt:[['cup','杯',200]],coffee:[['cup','杯',240]],latte:[['cup','杯',240]],juice:[['cup','杯',250]],cola:[['cup','杯',250]],tea:[['cup','杯',240]],oil:[['spoon','勺',10]],sugar:[['teaspoon','茶匙',4]]};
Object.assign(portionRefs,catalog.portions);
function foodMeasures(foodId){const f=findFood(foodId);if(!f)throw Error('请选择食物');return[{id:'base',name:f.unit==='g'?'克':'毫升',factor:1,approx:false},...(portionRefs[f.id]||[]).map(([id,name,factor])=>({id,name,factor,approx:true}))]}
function measureAmount(foodId,quantity,measureId='base'){requireNumber(quantity,'份量',.001,10000);const m=foodMeasures(foodId).find(m=>m.id===measureId);if(!m)throw Error('所选单位不适用于该食物');const amount=quantity*m.factor;requireNumber(amount,'换算份量',.1,10000);return amount}
function searchFoods(query){const q=String(query).trim().toLowerCase();return foods.filter(f=>!q||[f.name,f.id,...f.aliases].some(s=>s.toLowerCase().includes(q))).sort((a,b)=>Number(b.aliases.includes(q)||b.name===q)-Number(a.aliases.includes(q)||a.name===q))}
const variants={
walk:[['easy','散步 · 约 4 km/h',3],['moderate','步行 · 约 4.5–5.5 km/h',3.8]],
brisk:[['standard','快走 · 约 5.6–6.3 km/h',4.8],['fast','很快 · 约 6.4–7.1 km/h',5.5]],
run:[['standard','约 8 km/h',8.5],['slow','约 6.4 km/h',6.5],['fast','约 11.3 km/h',11]],
bike:[['easy','休闲 · 低于 16 km/h',4],['moderate','约 16–19 km/h',6.8],['fast','约 19–22 km/h',8]],
swim:[['easy','自由泳 · 慢速',5.8],['fast','自由泳 · 快速',9.8]],
strength:[['moderate','多动作 · 中等强度',3.5],['vigorous','举重 · 高强度',6]],
yoga:[['hatha','哈他瑜伽',2.3],['power','力量瑜伽',4]],
rope:[['slow','慢速 · 低于 100 次/分钟',8.3],['moderate','中速 · 100–120 次/分钟',11.8],['fast','快速 · 120–160 次/分钟',12.3]],
badminton:[['social','休闲单双打',5.5],['competitive','竞技训练',7]],
basketball:[['practice','非比赛活动',6],['game','比赛',8]]};
activities.forEach(a=>a.variants=variants[a.id].map(([id,name,met])=>({id,name,met})));
function activityVariants(activityId){const a=activities.find(a=>a.id===activityId);if(!a)throw Error('请选择运动');return a.variants}
function findFood(value){const q=String(value).trim().toLowerCase();return foods.find(f=>f.id===q||f.name.toLowerCase()===q||f.aliases.some(a=>a.toLowerCase()===q))}
function allowedMethods(food){if(food.lockedMethod||food.kind==='recipe'||food.kind==='seasoning')return methods.slice(0,1);if(food.kind==='drink'||food.kind==='fruit'||food.id==='oil'||food.id==='sugar')return methods.slice(0,1);return methods}
function requireNumber(value,label,min,max){if(!Number.isFinite(value)||value<min||value>max)throw Error(label+'不在有效范围内')}
function ingredient({foodId,amount,method='plain',oilGrams=0,measureId='base',quantity,oilMode='manual'}){const food=findFood(foodId);if(!food)throw Error('请选择食物库中的食物');if(quantity===undefined){quantity=amount;measureId='base'}amount=measureAmount(foodId,quantity,measureId);if(!['auto','manual'].includes(oilMode))throw Error('无效的用油记录');if(oilMode==='auto')oilGrams=Number((methods.find(m=>m.id===method)?.oil*amount/100).toFixed(1));requireNumber(oilGrams,'用油量',0,500);if(!allowedMethods(food).some(m=>m.id===method))throw Error('烹饪方式不适用于该食物');if(method==='plain'||method==='steam')oilGrams=0;const scale=amount/100,base=food.kcal*scale,oil=oilGrams*9;return {foodId:food.id,amount,quantity,measureId,unit:food.unit,method,oilGrams,oilMode,base,oil,cal:base+oil,c:food.c*scale,p:food.p*scale,f:food.f*scale+oilGrams}}
function meal(ingredients){if(!ingredients.length)throw Error('请添加至少一种食物');const items=ingredients.map(ingredient);return{ingredients:items,cal:Math.round(items.reduce((n,i)=>n+i.cal,0)),c:items.reduce((n,i)=>n+i.c,0),p:items.reduce((n,i)=>n+i.p,0),f:items.reduce((n,i)=>n+i.f,0),base:items.reduce((n,i)=>n+i.base,0),oil:items.reduce((n,i)=>n+i.oil,0)}}
function exercise({activityId,minutes,weight,variantId}){const activity=activities.find(a=>a.id===activityId);if(!activity)throw Error('请选择运动类型');const variant=activity.variants.find(v=>v.id===(variantId||activity.variants[0].id));if(!variant)throw Error('请选择有效的运动强度');requireNumber(minutes,'运动时长',1,1440);requireNumber(weight,'体重',20,350);const gross=variant.met*3.5*weight/200*minutes,rest=3.5*weight/200*minutes;return{activityId,variantId:variant.id,detail:variant.name,minutes,weight,met:variant.met,gross,rest,cal:Math.round(gross-rest)}}
function exerciseCustom({name,minutes,weight,mode,value}){name=String(name||'').trim();if(!name||name.length>60)throw Error('请填写运动名称，最多 60 个字');requireNumber(minutes,'运动时长',.1,1440);if(!['met','total','extra'].includes(mode))throw Error('请选择计算方式');if(mode!=='extra'||weight!==null){requireNumber(weight,'体重',20,350)}requireNumber(value,mode==='met'?'MET':'消耗数值',mode==='met'?1:0,mode==='met'?25:20000);let gross=null,rest=null,cal,met=null;if(mode==='met'){met=value;gross=met*3.5*weight/200*minutes;rest=3.5*weight/200*minutes;cal=Math.round(gross-rest)}else if(mode==='total'){gross=value;rest=3.5*weight/200*minutes;if(gross<rest)throw Error('总消耗不能小于估算静息消耗；请核对设备显示的单位');cal=Math.round(gross-rest)}else cal=Math.round(value);return{activityId:'custom',name,minutes,weight,mode,value,met,gross,rest,cal,detail:mode==='met'?'自定义强度 · '+value+' MET':mode==='total'?'设备总消耗（已扣除静息）':'自定义额外消耗'}}
const api={foods,categories,foodSource,methods,activities,findFood,searchFoods,foodMeasures,measureAmount,activityVariants,allowedMethods,ingredient,meal,exercise,exerciseCustom};root.CalorieEngine=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
