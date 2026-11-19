// Exercise request boundaries and partial reminder reconciliation without live writes.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, requires, extra = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX},
  }).outputText, {exports, require: requires, Date, Intl, ...extra});
  return exports;
}
const unpack = body => { if (!body.success) throw Error(body.message); return body.data; };
function alarms() {
  let records = [], calls = [], failure;
  const api = {get: async () => ({data: {success: true, data: records}}), post: async (path, input) => {
    calls.push({path, input}); if (failure) throw failure;
    return {data: {success: true, data: {alarmId: 'ALM' + calls.length}}};
  }};
  const service = load('api/apis/alarmService.ts', name => name.endsWith('/api') ? {default: api} : name.endsWith('errrorHandler') ? {getErrorMessage: error => error.message} : {unpack});
  return {service, calls, setRecords: value => records = value, fail: value => failure = value};
}
const input = {title:'Bill', category:'expense', notificationOf:'EXP1', time:'2099-12-20T12:00:00', userTimeZone:'Asia/Dhaka', alertType:['email'], description:'Pay bill', lastThreeDigitsOfCard:'123'};
const record = { ...input, alarmId:'EXISTING', alarmTime:'2099-12-20T06:00:00Z', delivered:true };
test('retry reconciles delivered history, retains confirmed rows and sends only missing reminders', async () => {
  const {service, calls, setRecords} = alarms(); setRecords([record]);
  const attempts = [{input, status:'unknown'}, {input:{...input, description:'Second'},status:'missing'}, {input, status:'confirmed',alarmId:'ALM0'}];
  await service.retryReminders(attempts);
  assert.equal(calls.length,1); assert.equal(calls[0].input.description,'Second');
  assert.equal(attempts[0].alarmId,'EXISTING'); assert.ok(attempts.every(row=>row.status==='confirmed'));
});
test('lost response is uncertain and is never blindly replayed; expired reminders are not posted', async () => {
  const {service, calls, fail} = alarms(); fail(Error('Network lost'));
  const attempt = {input,status:'missing'}; await service.sendReminder(attempt);
  assert.equal(attempt.status,'unknown'); await service.retryReminders([attempt]); assert.equal(calls.length,1);
  const old = {input:{...input,time:'2000-01-01T12:00:00'},status:'missing'};
  await service.retryReminders([old]); assert.match(old.error,/Manage Reminder/); assert.equal(calls.length,1);
});
test('matching uses owner record, channels, timezone, message and card reference', () => {
  const {service} = alarms(); assert.ok(service.alarmMatches(record,input));
  for (const change of [{notificationOf:'EXP2'},{alertType:['SMS']},{description:''},{lastThreeDigitsOfCard:'999'},{userTimeZone:'UTC'}])
    assert.equal(service.alarmMatches(record,{...input,...change}),false);
});
test('Expense multipart omits absent image, retains explicit empty notes/decimals and Edit uses JSON', async () => {
  let sent;
  class Form {fields=[]; append(key,value){this.fields.push([key,value]);}}
  const api={post:async(path,body)=>{sent={path,body};return {data:{success:true,data:{expenseId:'EXP1'}}};},put:async(path,body)=>{sent={path,body};return {data:{success:true,data:{expenseId:'EXP1'}}};}};
  const date=load('utils/date.ts',()=>({}));
  const service=load('api/apis/expenseService.ts',name=>name.endsWith('/api')?{default:api}:name.endsWith('/date')?date:{unpack},{FormData:Form});
  const draft={name:'Lunch',amount:'12.35',date:'2026-12-31',category:'Food',event:'Regular',paymentMethod:'Bkash',notes:'',transactionId:''};
  await service.createExpense(draft,[]); assert.equal(sent.path,'/expense/create-expense');
  const fields=Object.fromEntries(sent.body.fields); assert.equal(fields.description,''); assert.equal(fields.amount,'12.35'); assert.equal(fields.transactionMethod,'Bkash'); assert.equal(fields.expenseDate,'2026-12-31T00:00:00.000Z'); assert.equal(fields.expenseImage,undefined);
  const image={uri:'file:///receipt.jpg',name:'receipt.jpg',mimeType:'image/jpeg'};
  await service.createExpense({...draft,image},[]);assert.equal(Object.fromEntries(sent.body.fields).expenseImage.uri,image.uri);
  await service.editExpense('EXP/1',draft,[]);assert.equal(sent.path,'/expense/update-expense/EXP%2F1');assert.equal(sent.body.description,'');assert.equal(sent.body.amount,12.35);
  assert.throws(()=>service.expensePayload({...draft,date:'bad'},[]));
});
test('Expense save returns partial reminder outcomes without repeating the financial write', async () => {
  let creates=0, alarms=0, cache={expensesWithoutLimit:[]};
  const slots=[];let cursor=0;
  const state=value=>{const i=cursor++;if(!(i in slots))slots[i]=value;return [slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}];};
  const react={useEffect:()=>{},createContext:()=>({Provider:'Provider'}),useMemo:fn=>fn(),useRef:value=>state({current:value})[0],useState:state};
  const service={getExpenses:async()=>cache,expenseRecord:row=>({id:row.expenseId}),createExpense:async()=>{creates++;return {expenseId:'EXP1'};}};
  const alarm={alarmSetup:()=>({kind:null}),alarmInput:()=>input,sendReminder:async attempt=>{alarms++;attempt.status='missing';attempt.error='Request rejected';}};
  const client={invalidateQueries:async()=>{},setQueryData:(key,value)=>{if(key[2]==='collection')cache=typeof value==='function'?value(cache):value;}};
  const query={useQuery:options=>({data:options.queryKey[0]==='expenses'?cache:[],isPending:false}),useQueryClient:()=>client,useMutation:()=>({mutateAsync:fn=>fn(),isPending:false})};
  const provider=load('providers/ExpensePreviewProvider.tsx',name=>name==='react'?react:name==='react/jsx-runtime'?{jsx:(type,props)=>({type,props})}:name==='@tanstack/react-query'?query:name.endsWith('AuthContexProvider')?{useAuth:()=>({user:{userId:'U1',userTimeZone:'Asia/Dhaka'},isLoading:false})}:name.endsWith('CatalogProvider')?{useCatalogOptions:()=>[]}:name.endsWith('expenseService')?service:name.endsWith('alarmService')?alarm:name.endsWith('/reminder')?{applyReminderChange:(_,change)=>change.setup}:name.endsWith('expenseValidator')?{validateExpenseDraft:()=>({})}:name.endsWith('/alert')?{canManageTransactionAlerts:()=>true}:{});
  cursor=0;const store=provider.ExpensePreviewProvider({children:null}).props.value;
  const result=await store.addExpense({name:'Lunch'}, {kind:'custom',custom:{rows:[{id:'r1'}]}});
  assert.equal(result.id,'EXP1');assert.equal(result.reminders[0].status,'missing');assert.equal(creates,1);assert.equal(alarms,1);assert.equal(cache.expensesWithoutLimit[0].expenseId,'EXP1');
});
