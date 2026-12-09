const fs=require('fs');const src=fs.readFileSync(require('path').join(__dirname,'../apps-script/Code.gs'),'utf8');
const sheets={};
function mkSheet(name){const rows=[];return {rows,appendRow:r=>rows.push(r.slice()),getLastRow:()=>rows.length,
 getRange:(r,c,nr,nc)=>({getValues:()=>rows.slice(r-1,r-1+(nr||1)).map(x=>x.slice(c-1,c-1+(nc||1))),getValue:()=>rows[r-1][c-1],setValues:v=>{rows[r-1]=v[0].slice();}}),
 getDataRange:()=>({getValues:()=>rows.map(x=>x.slice())})};}
const ctx={SpreadsheetApp:{getActiveSpreadsheet:()=>({getSheetByName:n=>sheets[n],insertSheet:n=>(sheets[n]=mkSheet(n))})},
 ContentService:{createTextOutput:t=>({t,setMimeType(){return JSON.parse(t);}}),MimeType:{JSON:1}},
 LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
 PropertiesService:{getScriptProperties:()=>{const p=ctx._p;return{getProperty:k=>p[k],setProperty:(k,v)=>p[k]=v}}},_p:{},
 Utilities:{formatDate:()=> '2026-12-09'}, MailApp:{sent:[],sendEmail(to,su,b,o){this.sent.push({to,su})}}, UrlFetchApp:{calls:[],fetch(u,o){this.calls.push(JSON.parse(o.payload));}}};
const f=new Function(...Object.keys(ctx),src.replace("const N8N_WEBHOOK_URL = '';","const N8N_WEBHOOK_URL = 'https://x.app.n8n.cloud/webhook/doal-foods-order-change';")+';return {doPost,doGet,KITCHEN_KEY};');const G=f(...Object.values(ctx));
const D=require('../../js/rules.js');
const s=D.createStore();s.settings.clockOverride='2026-12-07T10:00:00';
const post=(o,key)=>G.doPost({postData:{contents:JSON.stringify({order:o,status:D.statusOf(o),key})}});
let ok=0,bad=0;const t=(l,c)=>{console.log((c?'✓ ':'✗ ')+l);c?ok++:bad++;};
const r=D.submitFamilyOrder(s,{agreeTerms:true,name:'Ada',phone:'972-555-0100',email:'a@x.co',date:'2026-12-10',lines:[{id:'jollof',size:'full',qty:1}]});
t('customer creates new order',post(r.order,'').ok);
t('kitchen can read all orders with key',G.doGet({parameter:{key:G.KITCHEN_KEY}}).orders.length===1);
t('no key -> refused',!G.doGet({parameter:{}}).ok);
t('customer lookup with matching phone',G.doGet({parameter:{id:r.order.id,phone:'(972) 555-0100'}}).ok);
t('lookup with wrong phone refused',!G.doGet({parameter:{id:r.order.id,phone:'9725559999'}}).ok);
const paid=JSON.parse(JSON.stringify(r.order));D.recordPayment(s,r.order.id,{amount:130,reference:'ZL-1'},'owner');
t('customer cannot push a paid copy',!post(s.orders[0],'').ok);
t('kitchen can push the paid copy',post(s.orders[0],G.KITCHEN_KEY).ok);
t('sheet row now CONFIRMED',sheets.Orders.rows[1][2]==='CONFIRMED');
const fake=JSON.parse(JSON.stringify(r.order));fake.id='DF-ZZZZZZ';fake.paidToDate=999;fake.payments=[{reference:'x'}];
t('customer cannot create a pre-paid order',!G.doPost({postData:{contents:JSON.stringify({order:fake,status:'CONFIRMED'})}}).ok);
t('bad id refused',!G.doPost({postData:{contents:JSON.stringify({order:{id:'x'},status:'CONFIRMED'})}}).ok);
const e=D.submitEventRequest(s,{agreeTerms:true,name:'Ch',phone:'214-555-0200',date:'2027-01-09',eventType:'Party',guests:40,dishes:['jollof']});post(e.order,'');
D.changeGuests(s,e.order.id,50,'customer','214-555-0200');t('customer guest change on own order accepted',post(e.order,'').ok);
const other=JSON.parse(JSON.stringify(e.order));other.phone='4695550000';t('change with different phone refused',!G.doPost({postData:{contents:JSON.stringify({order:other,status:'NEEDS_QUOTE'})}}).ok);
ctx._p['writes_2026-12-09']='200';t('daily customer write cap enforced',!post(e.order,'').ok);
t('kitchen not affected by cap',post(e.order,G.KITCHEN_KEY).ok);
const k=D.createStore();k.settings.clockOverride='2026-12-07T10:00:00';const m=D.mergeOrders(k,G.doGet({parameter:{key:G.KITCHEN_KEY}}).orders,'owner');
t('a second kitchen device merges both orders from the sheet',m.added===2&&D.statusOf(k.orders.find(o=>o.id===r.order.id))==='CONFIRMED');
const deliver=(msgs,key,dry)=>G.doPost({postData:{contents:JSON.stringify({action:'deliver',key,dryRun:dry,messages:msgs})}});
const msg=i=>({key:'k'+i,kind:'receipt',to:'a@example.com',subject:'S'+i,body:'B'});
t('deliver needs the kitchen key',!deliver([msg(1)],'nope',false).ok);
let d=deliver([msg(1),msg(2)],G.KITCHEN_KEY,true);t('dry run files to Outbox, sends nothing',d.filed===2&&ctx.MailApp.sent.length===0&&sheets.Outbox.rows.length===3);
d=deliver([msg(1),msg(2)],G.KITCHEN_KEY,true);t('dry run files each message only once',d.filed===0&&d.skipped===2&&sheets.Outbox.rows.length===3);
d=deliver([msg(1),msg(2),{key:'bad',to:'nope',subject:'x',body:'y'}],G.KITCHEN_KEY,false);t('live run sends 2, refuses a bad address',d.sent===2&&d.refused===1&&ctx.MailApp.sent.length===2);
d=deliver([msg(1),msg(2)],G.KITCHEN_KEY,false);t('same keys are never sent twice',d.sent===0&&d.skipped===2);
d=deliver(Array.from({length:30},(_,i)=>msg(100+i)),G.KITCHEN_KEY,false);t('server-side cap: 20 per run',d.sent===20&&d.skipped===10);
for(let r=0;r<3;r++) deliver(Array.from({length:20},(_,i)=>msg(1000+r*100+i)),G.KITCHEN_KEY,false);
t('server-side cap: 80 per day',ctx.MailApp.sent.length===80);
t('kitchen read can include sent keys for the robot',G.doGet({parameter:{key:G.KITCHEN_KEY,sent:'1'}}).sentKeys.length===80);
t('real-time: every accepted order change pings n8n (with token, no order data)',ctx.UrlFetchApp.calls.length>=4&&ctx.UrlFetchApp.calls.every(c=>c.token&&c.id&&!c.order));
const before=ctx.UrlFetchApp.calls.length;G.doPost({postData:{contents:JSON.stringify({order:{id:'x'},status:'CONFIRMED'})}});
t('refused writes do not ping n8n',ctx.UrlFetchApp.calls.length===before);
console.log(ok+' passed, '+bad+' failed');process.exit(bad?1:0);
