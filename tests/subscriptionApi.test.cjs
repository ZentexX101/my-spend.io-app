// Verify Product transport boundaries, paginated completeness and reminder reconciliation without live writes.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');const ts=require('typescript');
function load(file,requires,extra={}) {
  const exports={};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText,
    {exports,require:requires,Date,Intl,...extra});return exports;
}
const date=load('utils/date.ts',()=>({}));
const unpack=body=>{if(!body.success)throw Error(body.message||'Rejected');return body.data;};
const constants=load('utils/constants/subscription.ts',()=>date);
const validator=load('utils/validators/subscriptionValidator.ts',name=>name.endsWith('/date')?date:constants);
const helpers=load('utils/subscription.ts',name=>name.endsWith('/date')?date:name.endsWith('subscriptionValidator')?validator:name.endsWith('/subscription')?constants:{});
const record={subscriptionId:'SUB1',platformName:'Internet',subscriptionFee:123.45,paymentCycle:'monthly',category:'Digital Services',paymentMethod:'Cash',startDate:'2026-11-20T00:00:00.000Z',nextPaymentDate:'2099-01-31T00:00:00.000Z',endDate:'2099-01-30T00:00:00.000Z'};
const input={draft:{serviceName:'Internet',amount:'123.45',category:'Digital Services',billingFrequency:'monthly',startDate:'2026-11-20',nextBillingDate:'2099-01-31',endDate:'',paymentMethod:'Cash',cardLastDigits:'',isAutoRenewal:false},alert:{kind:null}};
function service(api={},extra={}) {return load('api/apis/subscriptionService.ts',name=>name.endsWith('/api')?{default:api}:name.endsWith('/date')?date:{unpack},extra);}

test('eight selectable cycles; legacy server cycle and fallback dates survive unchanged Edit without accepting new invalid input',()=>{
 assert.deepEqual(Array.from(constants.BILLING_FREQUENCY_OPTIONS,c=>c.id),['monthly','weekly','biweekly','bimonthly','quarterly','semiannually','yearly','biennially']);
 for(const option of constants.BILLING_FREQUENCY_OPTIONS) assert.equal(Object.keys(validator.validateSubscriptionDraft({...input.draft,billingFrequency:option.id},'2026-11-20')).length,0);
 const legacy={...input.draft,billingFrequency:'15 days',nextBillingDate:'2026-11-20',endDate:'2026-11-19'};
 assert.ok(validator.validateSubscriptionDraft(legacy,'2026-11-20').billingFrequency);
 assert.equal(Object.keys(validator.validateSubscriptionDraft(legacy,'2026-11-20',{existingCycle:'15 days',existingEndDate:'2026-11-19'})).length,0);
 assert.ok(validator.validateSubscriptionDraft({...legacy,endDate:'2026-11-18'},'2026-11-20',{existingCycle:'15 days',existingEndDate:'2026-11-19'}).endDate);
 assert.equal(validator.validateSubscriptionDraft({...input.draft,endDate:'2099-01-30'},'2026-11-20').endDate,undefined);
});
test('wire payload preserves dates, decimals, explicit/blank End Date and false flags without a fabricated Expense write',async()=>{
 const calls=[];const response={data:{success:true,data:record}};
 const api={post:async(path,payload)=>{calls.push(['POST',path,payload]);return response;},put:async(path,payload)=>{calls.push(['PUT',path,payload]);return response;},get:async path=>{calls.push(['GET',path]);return response;},delete:async path=>{calls.push(['DELETE',path]);return response;}};
 const s=service(api);await s.saveSubscription(input);await s.saveSubscription(input,'SUB1');await s.getSubscription('SUB1');await s.removeSubscription('SUB1');
 assert.deepEqual(calls.map(c=>c.slice(0,2)),[['POST','/subscription'],['PUT','/subscription/update-subscription/SUB1'],['GET','/subscription/get-subscription/SUB1'],['DELETE','/subscription/delete-subscription/SUB1']]);
 const p=calls[0][2];assert.equal(p.endDate,'');assert.equal(p.subscriptionFee,123.45);assert.equal(p.nextPaymentDate,record.nextPaymentDate);assert.equal(p.isAutoRenewal,false);assert.equal(p.lastThreeDigitsOfCard,'');assert.equal(p.isAvailableAtExpense,undefined);
 assert.equal(s.subscriptionPayload({...input,draft:{...input.draft,endDate:'2099-01-30'}}).endDate,record.endDate);
});
test('complete collection follows explicit page1 and server count; stalled pages are an error',async()=>{
 const pages=[];const s=service({get:async(path,config)=>{pages.push(config.params.page);const rows=[{...record,subscriptionId:'SUB'+config.params.page}];return {data:{success:true,data:{subscription:rows,subscriptionWithoutLimit:rows,totalSubscriptions:2}}};}});
 assert.equal((await s.getSubscriptionCollection('USER1')).length,2);assert.deepEqual(pages,[1,2]);
 const stalled=service({get:async()=>({data:{success:true,data:{subscription:[record],subscriptionWithoutLimit:[record],totalSubscriptions:2}}})});await assert.rejects(stalled.getSubscriptionCollection('USER1'),/collection changed/);
});
test('server mapping keeps legacy cycle, backend dates, custom artwork and exact server identity',()=>{
 const entry=service().subscriptionRecord({...record,paymentCycle:'15 days'},[{name:record.category,id:'custom',color:'#123456'}]);
 assert.equal(entry.id,'SUB1');assert.equal(entry.billingFrequency,'15 days');assert.equal(entry.endDate,'2099-01-30');assert.equal(entry.category.color,'#123456');assert.equal(entry.alert.kind,null);
 assert.throws(()=>service().subscriptionRecord({...record,subscriptionFee:NaN},[]),/Invalid Subscription/);
});
test('Overview upcoming-renewal count and Home cards are independent of configured alarms and returned End Date',()=>{
 const s=service();const future=s.subscriptionRecord(record,[]);const past={...future,id:'past',nextBillingDate:'2026-11-19',alert:{kind:'email'}};
 const outside={...future,id:'outside',startDate:'2025-01-01'};
 const stats=helpers.buildSubscriptionOverview([future,past,outside],'2026-01-01','2026-12-31','2026-11-20');assert.equal(stats.total,2);assert.equal(stats.alertsEnabled,1);
 const upcoming=helpers.getUpcomingSubscriptions([past,future,outside],'2026-11-20');assert.deepEqual(Array.from(upcoming,e=>e.id),['outside','SUB1']);
 assert.equal(future.alert.kind,null); // A future nextPaymentDate is not a saved alarm.
});
function providerHarness({alarmError, collectionError, initialRows=[]}={}) {
 let account='USER1', creates=0, requests=0, reminders=0, cache=initialRows, finish;
 let wait=false;
 const slots=[];let cursor=0;
 const react={createContext:()=>({Provider:'Provider'}),useMemo:fn=>fn(),useRef:value=>{const i=cursor++;return slots[i] || (slots[i]={current:value});}};
 const calls=[];
 const client={invalidateQueries:async()=>{},removeQueries:()=>{},setQueryData:(key,value)=>{calls.push(key);if(key[2]==='collection')cache=typeof value==='function'?value(cache):value;}};
 const query={useQuery:options=>({data:options.queryKey[0]==='subscriptions'?cache:[],isPending:false,error:options.queryKey[0]==='subscriptions'?collectionError:alarmError,refetch:()=>{calls.push(['refetch',options.queryKey[0]]);}}),useQueryClient:()=>client,useMutation:()=>({mutateAsync:fn=>fn(),isPending:false})};
 const wire={subscriptionRecord:row=>({id:row.subscriptionId,alert:{kind:null}}),saveSubscription:async()=>{requests++;if(wait)await new Promise(resolve=>{finish=resolve;});creates++;return record;}};
 const alarm={alarmSetup:()=>({kind:null}),alarmInput:()=>({category:'expense'}),sendReminder:async attempt=>{reminders++;attempt.status='missing';attempt.error='Rejected reminder';}};
 const p=load('providers/SubscriptionPreviewProvider.tsx',name=>name==='react'?react:name==='react/jsx-runtime'?{jsx:(type,props)=>({type,props})}:name==='@tanstack/react-query'?query:name.endsWith('AuthContexProvider')?{useAuth:()=>({user:{userId:account,userTimeZone:'Asia/Dhaka'},isLoading:false})}:name.endsWith('CatalogProvider')?{useCatalogOptions:()=>[]}:name.endsWith('subscriptionService')?wire:name.endsWith('alarmService')?alarm:name.endsWith('/reminder')?{applyReminderChange:(_,change)=>change.setup}:name.endsWith('/subscription')?{assertValidSubscription:()=>{}}:{});
 return {render:()=>{cursor=0;return p.SubscriptionPreviewProvider({children:null}).props.value;},counts:()=>({creates,requests,reminders}),calls,wait:()=>{wait=true;},finish:()=>finish(),switch:()=>{account='USER2';},cache:()=>cache};
}
test('Subscription save returns partial reminder outcomes without a frontend Expense create or second Subscription',async()=>{
 const h=providerHarness();const store=h.render();
 const result=await store.addSubscription({...input,alert:{kind:'custom',custom:{rows:[{id:'r1'}]}}});
 assert.equal(result.id,'SUB1');assert.equal(result.reminders[0].input.category,'subscription');assert.equal(result.reminders[0].status,'missing');
 assert.deepEqual(h.counts(),{creates:1,requests:1,reminders:1});assert.equal(h.cache()[0].subscriptionId,'SUB1');
});
test('same-frame duplicate Subscription submission is blocked and old-account response cannot seed another account cache',async()=>{
 const h=providerHarness();const store=h.render();h.wait();
 const first=store.addSubscription(input);await assert.rejects(store.addSubscription(input),/Please wait/);
 h.switch();h.render();h.finish();await assert.rejects(first,/account has changed/);
 assert.equal(h.counts().requests,1);assert.equal(h.calls.length,0);
});

test('Subscription reminder retry reconciles delivered history and does not blindly resend unknown writes',async()=>{
 const input={title:'Renewal',description:'Internet',category:'subscription',notificationOf:'SUB1',time:'2099-02-01T12:00:00',userTimeZone:'Asia/Dhaka',alertType:['email'],lastThreeDigitsOfCard:''};
 const paths=[];let writes=0;
 const api={get:async path=>{paths.push(path);return {data:{success:true,data:[{...input,alarmId:'ALM1',alarmTime:'2099-02-01T06:00:00Z',delivered:true}]}};},post:async()=>{writes++;return {data:{success:true,data:{alarmId:'ALM2'}}};}};
 const s=load('api/apis/alarmService.ts',name=>name.endsWith('/api')?{default:api}:name.endsWith('errrorHandler')?{getErrorMessage:(_,message)=>message}:{unpack});
 const attempts=[{input,status:'unknown'},{input:{...input,description:'Unknown other'},status:'unknown'}];await s.retryReminders(attempts,()=>true,'subscription');
 assert.deepEqual(paths,['/alarm/get-alarm-by-category/subscription']);assert.equal(attempts[0].status,'confirmed');assert.equal(attempts[1].status,'unknown');assert.equal(writes,0);
});

// Backend schema permits missing category/renewal dates; readers must not reject valid old rows.
test('optional legacy Subscription fields do not discard the collection or invent renewal dates',async()=>{
 const legacy={...record,category:null,nextPaymentDate:null,endDate:null};
 const api=service({get:async()=>({data:{success:true,data:{subscription:[legacy],subscriptionWithoutLimit:[legacy],totalSubscriptions:1}}})});
 const rows=await api.getSubscriptionCollection('USER1');assert.equal(rows.length,1);
 const entry=api.subscriptionRecord(rows[0],[]);assert.equal(entry.id,'SUB1');assert.equal(entry.amount,123.45);assert.equal(entry.nextBillingDate,'');assert.equal(entry.category.name,'');
 assert.equal(helpers.getUpcomingSubscriptions([entry],'2026-11-20').length,0);
 assert.throws(()=>api.subscriptionRecord({...record,nextPaymentDate:'bad-date'},[]),/Invalid Subscription/);
 assert.throws(()=>api.subscriptionRecord({...record,subscriptionFee:'123.45'},[]),/Invalid Subscription/);
 assert.throws(()=>api.subscriptionPayload({...input,draft:{...input.draft,nextBillingDate:''}}),/Invalid Subscription/);
});

test('reminder failure is independent from loaded Subscription collection and each retry targets its own query',()=>{
 const alarmError=Error('alarm unavailable'),h=providerHarness({alarmError,initialRows:[record]}),store=h.render();
 assert.equal(store.entries.length,1);assert.equal(store.dataError,undefined);assert.equal(store.dataLoading,false);assert.equal(store.remindersError,alarmError);
 store.refetchData();assert.deepEqual(h.calls.at(-1),['refetch','subscriptions']);
 store.refetchReminders();assert.deepEqual(h.calls.at(-1),['refetch','subscriptionAlarms']);
 const collectionError=Error('collection unavailable'),broken=providerHarness({collectionError}).render();
 assert.equal(broken.dataError,collectionError);assert.equal(broken.remindersError,undefined);
});

test('development diagnostics identify the failing boundary without exposing account, response body or credentials',async()=>{
 const logs=[];const output={warn:(...args)=>logs.push(args),info:(...args)=>logs.push(args)};
 const error=Object.assign(Error('PRIVATE_SERVER_MESSAGE'),{code:'ERR_BAD_RESPONSE',response:{status:500,data:{token:'PRIVATE_TOKEN'}},config:{headers:{Authorization:'PRIVATE_TOKEN'}}});
 const s=service({get:async()=>{throw error;}},{__DEV__:true,console:output});
 await assert.rejects(s.getSubscriptions('PRIVATE_ACCOUNT'));
 const text=JSON.stringify(logs);assert.ok(text.includes('request'));assert.ok(text.includes('500'));
 for(const secret of ['PRIVATE_ACCOUNT','PRIVATE_TOKEN','PRIVATE_SERVER_MESSAGE'])assert.equal(text.includes(secret),false);
 logs.length=0;
 const invalid=service({get:async()=>({status:200,data:{success:true,data:{subscription:[{...record,startDate:'bad'}],subscriptionWithoutLimit:[],totalSubscriptions:1}}})},{__DEV__:true,console:output});
 await assert.rejects(invalid.getSubscriptions('PRIVATE_ACCOUNT'),/startDate/);
 assert.ok(JSON.stringify(logs).includes('record validation'));assert.ok(JSON.stringify(logs).includes('startDate'));
});
