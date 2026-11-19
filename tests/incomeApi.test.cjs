const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const ts=require('typescript');const vm=require('node:vm');
function load(file,requires){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports,require:requires,Date});return exports;}
const date=load('utils/date.ts',()=>({}));const api=load('utils/incomeApi.ts',()=>date);
const draft={amount:'12.35',date:'2026-12-31',source:'Salary',paymentMethod:'Cash',notes:''};
test('Income wire mapping retains decimals, selected day and intentional empty notes',()=>{
 const payload=api.incomePayload(draft,[]);assert.equal(payload.amount,12.35);assert.equal(payload.description,'');assert.equal(payload.incomeDate,'2026-12-31T00:00:00.000Z');assert.equal(payload.category,'Salary');
 const entry=api.incomeRecord({incomeId:'INC1',amount:12.35,incomeDate:payload.incomeDate,category:'Salary',description:''},[]);assert.equal(entry.id,'INC1');assert.equal(entry.date,draft.date);assert.equal(entry.notes,'');
});
test('malformed Income record cannot masquerade as a saved entry',()=>{assert.throws(()=>api.incomeRecord({},[]));assert.throws(()=>api.incomePayload({...draft,date:'bad'},[]));});
