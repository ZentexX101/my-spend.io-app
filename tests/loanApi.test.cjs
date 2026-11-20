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
const record={loanId:'LOAN1',loanName:'Laptop loan',loanType:'instalment',totalLoanAmount:1250.5,paidAmount:100,instalmentAmount:500,interestPercentage:5,paymentCycle:3,nextPaymentDate:'2099-01-31T00:00:00.000Z',endDate:null,description:'Keep this',paymentSchedule:[{installmentId:'INST1',dueDate:'2099-01-31T00:00:00.000Z',amount:500,isPaid:false,isAvailableAtExpense:false},{installmentId:'INST2',dueDate:'2099-04-30T00:00:00.000Z',amount:500,isPaid:false,isAvailableAtExpense:false},{installmentId:'INST3',dueDate:'2099-07-31T00:00:00.000Z',amount:150.5,isPaid:false,isAvailableAtExpense:false}]};
const input={draft:{loanName:'Laptop loan',loanType:'instalment',totalLoanAmount:'1250.5',paidAmount:'100',instalmentAmount:'500',interestPercentage:'999',nextPaymentDate:'2099-01-31',installmentCycle:'quarterly',endDate:''},alert:{kind:null}};
const clone=value=>JSON.parse(JSON.stringify(value));
const response=data=>({data:{success:true,data:clone(data)}});
function service(api={}){return load('api/apis/loanService.ts',name=>name.endsWith('/api')?{default:api}:name.endsWith('/date')?date:name.endsWith('errrorHandler')?{getErrorMessage:(error,fallback)=>error.message||fallback}:{unpack});}

test('Loan JSON uses numeric month cycles, active fields, explicit zero and blank End Date without a client schedule',()=>{
 const s=service();for(const [cycle,value] of Object.entries({monthly:1,quarterly:3,'half-yearly':6,yearly:12})){const p=s.loanPayload({...input.draft,installmentCycle:cycle,paidAmount:'0'});assert.equal(p.paymentCycle,value);assert.equal(p.paidAmount,0);assert.equal(p.interestPercentage,undefined);assert.equal(p.nextPaymentDate,record.nextPaymentDate);assert.equal(p.endDate,null);assert.equal(p.paymentSchedule,undefined);}
 const interest=s.loanPayload({...input.draft,loanType:'interest',interestPercentage:'3.5'});assert.equal(interest.interestPercentage,3.5);assert.equal(interest.instalmentAmount,undefined);assert.equal(interest.paidAmount,undefined);
});
test('name-only Edit omits regeneration triggers, description and schedule; zero/null changes survive',()=>{
 const s=service();assert.deepEqual(JSON.parse(JSON.stringify(s.loanChanges({...input.draft,loanName:'Renamed'},input.draft))),{loanName:'Renamed'});
 const diff=s.loanChanges({...input.draft,paidAmount:'0'},input.draft);assert.equal(diff.paidAmount,0);assert.equal(diff.loanType,undefined);assert.equal(diff.description,undefined);assert.equal(diff.paymentSchedule,undefined);
 assert.equal(s.loanChanges(input.draft,{...input.draft,endDate:'2099-12-31'}).endDate,null);
});
test('real server schedule IDs/dates/remainder survive mapping; interest has no fabricated schedule; invalid identities fail',async()=>{
 const s=service();const row=s.loanRecord(record);assert.equal(row.paymentSchedule[2].amount,150.5);assert.equal(row.paymentSchedule[2].installmentId,'INST3');assert.equal(row.paymentSchedule[2].dueDate,'2099-07-31');
 assert.equal(s.loanRecord({...record,loanType:'interest',paymentSchedule:null}).paymentSchedule.length,0);
 assert.throws(()=>s.loanRecord({...record,paymentSchedule:[record.paymentSchedule[0],record.paymentSchedule[0]]}),/Invalid Loan installment/);
 const bad=service({get:async()=>response({...record,loanId:'OTHER'})});await assert.rejects(bad.getLoan('LOAN1'),/identity/);
});
test('CRUD uses shared-client Loan methods; list is a complete unpaginated array',async()=>{
 const calls=[];const api={get:async path=>{calls.push(['GET',path]);return response(path.includes('single-user')?{loans:[record]}:record);},post:async(path,body)=>{calls.push(['POST',path,body]);return response(record);},put:async(path,body)=>{calls.push(['PUT',path,body]);return response(record);},delete:async path=>{calls.push(['DELETE',path]);return response(record);}};
 const s=service(api);await s.getLoanCollection('USER1');await s.saveLoan(input);await s.saveLoan({...input,draft:{...input.draft,loanName:'Renamed'}},'LOAN1',input.draft);await s.removeLoan('LOAN1');
 assert.deepEqual(calls.map(c=>c.slice(0,2)),[['GET','/loan/single-user-loans/USER1'],['POST','/loan/create-loan'],['PUT','/loan/update-loan/LOAN1'],['DELETE','/loan/delete-loan/LOAN1']]);assert.deepEqual(JSON.parse(JSON.stringify(calls[2][2])),{loanName:'Renamed'});
});
function scheduleHarness(failAt=0,failRead=false){let server=clone(record);const calls=[];let writes=0;let failed=false;
 const api={get:async path=>{calls.push(['GET',path]);if(path.startsWith('/expense/'))return response([]);if(failed&&failRead)throw Error('Offline');return response(server);},put:async(path,body)=>{calls.push(['PUT',path,clone(body)]);writes++;const row=server.paymentSchedule.find(r=>r.installmentId===body.installmentId);if(body.isPaidChecked){row.isPaid=true;server.paidAmount+=row.amount;}if(body.isAvailableAtExpense)row.isAvailableAtExpense=true;if(writes===failAt){failed=true;throw Error('Linked Expense failed');}return response(server);}};
 return {s:service(api),calls,server:()=>clone(server),writes:()=>writes};
}
test('Paid-only, Expense-only and both send independent newly true flags with server amounts; no frontend Expense POST',async()=>{
 for(const flags of [{isPaid:true},{isAvailableAtExpense:true},{isPaid:true,isAvailableAtExpense:true}]){const h=scheduleHarness();const baseline=h.s.loanRecord(record).paymentSchedule;const draft=baseline.map((r,i)=>i===2?{...r,...flags}:r);const result=await h.s.commitLoanSchedule('LOAN1',baseline,draft,()=>{});const put=h.calls.find(c=>c[0]==='PUT')[2];assert.equal(put.isPaidChecked,flags.isPaid||undefined);assert.equal(put.isAvailableAtExpense,flags.isAvailableAtExpense||undefined);assert.equal(result.paidAmount,flags.isPaid?250.5:100);assert.equal(h.writes(),1);assert.ok(h.calls.every(c=>c[1]!='/expense/create-expense'));}
});
test('batch partial failure retains confirmed Paid, rereads Loan and linked Expenses, and stops without replay',async()=>{
 const h=scheduleHarness(2);const baseline=h.s.loanRecord(record).paymentSchedule;const draft=baseline.map((r,i)=>i===0?{...r,isPaid:true}:i===1?{...r,isAvailableAtExpense:true}:r);
 let error;try{await h.s.commitLoanSchedule('LOAN1',baseline,draft,()=>{});}catch(e){error=e;}
 assert.ok(error instanceof h.s.LoanScheduleError);assert.equal(h.writes(),2);assert.equal(error.current.paidAmount,600);assert.equal(error.current.paymentSchedule[1].isAvailableAtExpense,true);assert.match(error.message,/does not confirm an Expense/);assert.ok(h.calls.some(c=>c[1]==='/expense/get-expense-of/LOAN1'));
 const fresh=h.s.loanRecord(error.current).paymentSchedule;await h.s.commitLoanSchedule('LOAN1',fresh,draft,()=>{});assert.equal(h.writes(),2);
});
test('unknown outcome with failed reconciliation exposes no fabricated current state; stale schedule never writes',async()=>{
 const h=scheduleHarness(1,true);const baseline=h.s.loanRecord(record).paymentSchedule;
 await assert.rejects(h.s.commitLoanSchedule('LOAN1',baseline,baseline.map((r,i)=>i? r:{...r,isPaid:true}),()=>{}),error=>error.current===null&&/Refresh the schedule/.test(error.message));assert.equal(h.writes(),1);
 const stale=scheduleHarness();const bad=baseline.map((r,i)=>i? r:{...r,amount:999});await assert.rejects(stale.s.commitLoanSchedule('LOAN1',bad,bad.map((r,i)=>i?r:{...r,isPaid:true}),()=>{}),/Schedule changed/);assert.equal(stale.writes(),0);
});
test('fresh already-confirmed flags are not resent when a stale draft selects them',async()=>{
 const h=scheduleHarness();const baseline=h.s.loanRecord(record).paymentSchedule;
 const first=baseline.map((r,i)=>i?r:{...r,isPaid:true});await h.s.commitLoanSchedule('LOAN1',baseline,first,()=>{});await h.s.commitLoanSchedule('LOAN1',baseline,first,()=>{});assert.equal(h.writes(),1);assert.equal(h.server().paidAmount,600);
});
function providerHarness() {
 let account='USER1', creates=0, requests=0, reminders=0, cache=[], finish;
 let wait=false;
 const slots=[];let cursor=0;
 const react={createContext:()=>({Provider:'Provider'}),useMemo:fn=>fn(),useRef:value=>{const i=cursor++;return slots[i] || (slots[i]={current:value});}};
 const calls=[];
 const client={invalidateQueries:async()=>{},removeQueries:()=>{},setQueryData:(key,value)=>{calls.push(key);if(key[2]==='collection')cache=typeof value==='function'?value(cache):value;}};
 const query={useQuery:options=>({data:options.queryKey[0]==='loans'?cache:[],isPending:false}),useQueryClient:()=>client,useMutation:()=>({mutateAsync:fn=>fn(),isPending:false})};
 const wire={loanRecord:row=>({id:row.loanId,alert:{kind:null}}),saveLoan:async()=>{requests++;if(wait)await new Promise(resolve=>{finish=resolve;});creates++;return record;}};
 const alarm={alarmSetup:()=>({kind:null}),alarmInput:()=>({category:'expense'}),sendReminder:async attempt=>{reminders++;attempt.status='missing';attempt.error='Rejected reminder';}};
 const p=load('providers/LoanPreviewProvider.tsx',name=>name==='react'?react:name==='react/jsx-runtime'?{jsx:(type,props)=>({type,props})}:name==='@tanstack/react-query'?query:name.endsWith('AuthContexProvider')?{useAuth:()=>({user:{userId:account,userTimeZone:'Asia/Dhaka'},isLoading:false})}:name.endsWith('CatalogProvider')?{useCatalogOptions:()=>[]}:name.endsWith('loanService')?wire:name.endsWith('alarmService')?alarm:name.endsWith('/reminder')?{applyReminderChange:(_,change)=>change.setup}:name.endsWith('/loan')?{assertValidLoanSubmission:()=>{}}:{});
 return {render:()=>{cursor=0;return p.LoanPreviewProvider({children:null}).props.value;},counts:()=>({creates,requests,reminders}),calls,wait:()=>{wait=true;},finish:()=>finish(),switch:()=>{account='USER2';},cache:()=>cache};
}
test('Loan save returns partial reminder outcomes without a frontend Expense create or second Loan',async()=>{
 const h=providerHarness();const store=h.render();
 const result=await store.addLoan({...input,alert:{kind:'custom',custom:{rows:[{id:'r1'}]}}});
 assert.equal(result.id,'LOAN1');assert.equal(result.reminders[0].input.category,'Loan');assert.equal(result.reminders[0].status,'missing');
 assert.deepEqual(h.counts(),{creates:1,requests:1,reminders:1});assert.equal(h.cache()[0].loanId,'LOAN1');
});
test('same-frame duplicate Loan submission is blocked and old-account response cannot seed another account cache',async()=>{
 const h=providerHarness();const store=h.render();h.wait();
 const first=store.addLoan(input);await assert.rejects(store.addLoan(input),/Please wait/);
 h.switch();h.render();h.finish();await assert.rejects(first,/account has changed/);
 assert.equal(h.counts().requests,1);assert.equal(h.calls.length,0);
});


test('real final installment amount drives the card, rather than the form fixed amount',()=>{
 const entry=service().loanRecord({...record,paidAmount:1100,nextPaymentDate:'2099-07-31T00:00:00.000Z',paymentSchedule:record.paymentSchedule.map((row,index)=>index<2?{...row,isPaid:true}:row)});
 const helpers=load('utils/loan.ts',name=>name.endsWith('/date')?date:{});assert.equal(helpers.getLoanNextPaymentAmount(entry),150.5);
});
test('Edit without a comparison baseline is rejected before a financial write',async()=>{
 const s=service({put:async()=>{throw Error('must not send');}});await assert.rejects(s.saveLoan(input,'LOAN1'),/Reload saved Loan/);
});
test('Loan manual reminder retry uses capital-Loan history and never recreates unknown alarms',async()=>{
 const input={title:'Loan payment',description:'Payment',category:'Loan',notificationOf:'LOAN1',time:'2099-02-01T12:00:00',userTimeZone:'Asia/Dhaka',alertType:['email'],lastThreeDigitsOfCard:''};let writes=0;const paths=[];
 const api={get:async path=>{paths.push(path);return response([{...input,alarmId:'ALM1',alarmTime:'2099-02-01T06:00:00Z',delivered:true}]);},post:async()=>{writes++;return response({alarmId:'ALM2'});}};
 const alarm=load('api/apis/alarmService.ts',name=>name.endsWith('/api')?{default:api}:name.endsWith('errrorHandler')?{getErrorMessage:(_,fallback)=>fallback}:{unpack});
 const attempts=[{input,status:'unknown'}];await alarm.retryReminders(attempts,()=>true,'Loan');assert.deepEqual(paths,['/alarm/get-alarm-by-category/Loan']);assert.equal(attempts[0].status,'confirmed');assert.equal(writes,0);
});
