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
class NativeForm { constructor(){this.rows=[];} append(key,value){this.rows.push([key,value]);} get(key){return this.rows.find(row=>row[0]===key)?.[1];} }
const record={productId:'PROD1',name:'Laptop',price:123.45,category:'Electronics',purchaseDate:'2026-01-31T00:00:00.000Z',warrantyEndDate:'2027-02-28T00:00:00.000Z',description:''};
const input={draft:{name:'Laptop',price:'123.45',category:'Electronics',shopDetails:'',paymentMethod:'Cash',warrantyStartDate:'2026-01-31',warrantyEndDate:'2027-02-28',addToExpense:true,cardLastDigits:''},documents:{invoice:null,product:null},alert:{kind:null}};
function service(api={}) {return load('api/apis/productService.ts',name=>name.endsWith('/api')?{default:api}:name.endsWith('/date')?date:{unpack},{FormData:NativeForm});}
test('create preserves exact dates/empty description and backend expense flag; Edit never resends flag or remote originals',()=>{
 const s=service();const create=s.productForm(input,[]);
 assert.equal(create.get('description'),'');assert.equal(create.get('price'),'123.45');assert.equal(create.get('purchaseDate'),record.purchaseDate);
 assert.equal(create.get('warrantyEndDate'),record.warrantyEndDate);assert.equal(create.get('isAvailableAtExpense'),'true');
 const edit=s.productForm({...input,documents:{invoice:{uri:'https://cdn/invoice.pdf',remote:true},product:null}},[],true);
 assert.equal(edit.get('isAvailableAtExpense'),undefined);assert.equal(edit.get('invoiceImage'),undefined);
});
test('native PDF replacement stays a file; hiding original sends no deletion instruction',()=>{
 const s=service();const picked={uri:'file:///invoice.pdf',name:'invoice.pdf',mimeType:'application/pdf'};
 const form=s.productForm({...input,documents:{invoice:picked,product:null}},[],true);
 assert.equal(form.get('invoiceImage').type,'application/pdf');assert.equal(form.get('invoiceImage').uri,picked.uri);
 const hidden=s.productForm(input,[],true);assert.equal(hidden.get('invoiceImage'),undefined);assert.equal(hidden.get('deleteInvoice'),undefined);
});
test('full Product collection follows server pages and rejects an incomplete stalled page',async()=>{
 const calls=[];const first=Array.from({length:100},(_,i)=>({...record,productId:'PROD'+i}));
 const s=service({get:async(path,config)=>{calls.push(config.params.page);const rows=config.params.page===1?first:[{...record,productId:'PROD100'}];return {data:{success:true,data:{products:rows,productsWithoutLimit:rows,totalProducts:101}}};}});
 assert.equal((await s.getProductCollection('USER1')).length,101);assert.deepEqual(calls,[1,2]);
 const stalled=service({get:async()=>({data:{success:true,data:{products:[record],productsWithoutLimit:[record],totalProducts:2}}})});
 await assert.rejects(stalled.getProductCollection('USER1'),/collection changed/);
});
test('wire record retains server identity, PDF originals and custom category color without inventing linked Expense ID',()=>{
 const entry=service().productRecord({...record,category:'Custom',color:'#112233',invoiceImage:'https://cdn/invoice.pdf',isAvailableAtExpense:true},[]);
 assert.equal(entry.id,'PROD1');assert.equal(entry.warrantyStartDate,'2026-01-31');assert.equal(entry.documents.invoice.mimeType,'application/pdf');
 assert.equal(entry.documents.invoice.remote,true);assert.equal(entry.category.color,'#112233');assert.equal(entry.linkedExpenseId,undefined);
 assert.throws(()=>service().productRecord({...record,price:NaN},[]),/Invalid Product/);
});
test('CRUD uses Product-only methods, and missing upload cannot be reported as complete success',async()=>{
 const calls=[];const response={data:{success:true,data:record}};
 const api={post:async(path,form)=>{calls.push(['POST',path,form]);return response;},patch:async(path,form)=>{calls.push(['PATCH',path,form]);return response;},delete:async path=>{calls.push(['DELETE',path]);return response;},get:async path=>{calls.push(['GET',path]);return response;}};
 const s=service(api);await s.saveProduct(input,[]);await s.saveProduct(input,[],'PROD1');await s.getProduct('PROD1');await s.removeProduct('PROD1');
 assert.deepEqual(calls.map(row=>row.slice(0,2)),[['POST','/products'],['PATCH','/products/update-product/PROD1'],['GET','/products/get-product/PROD1'],['DELETE','/products/delete-product/PROD1']]);
 await assert.rejects(s.saveProduct({...input,documents:{invoice:{uri:'file:///invoice.pdf',name:'invoice.pdf',mimeType:'application/pdf'},product:null}},[]),/Product saved, but invoice upload/);
});
test('Product retry uses complete Product alarm history, matches delivered outcomes and never blindly repeats unknown writes',async()=>{
 const input={title:'Warranty',description:'Expires',category:'product',notificationOf:'PROD1',time:'2099-02-01T12:00:00',userTimeZone:'Asia/Dhaka',alertType:['email'],lastThreeDigitsOfCard:''};
 const paths=[];let writes=0;
 const api={get:async path=>{paths.push(path);return {data:{success:true,data:[{...input,alarmId:'ALM1',alarmTime:'2099-02-01T06:00:00Z',delivered:true}]}};},post:async()=>{writes++;return {data:{success:true,data:{alarmId:'ALM2'}}};}};
 const s=load('api/apis/alarmService.ts',name=>name.endsWith('/api')?{default:api}:name.endsWith('errrorHandler')?{getErrorMessage:error=>error.message}:{unpack});
 const attempts=[{input,status:'unknown'},{input:{...input,description:'Uncertain other row'},status:'unknown'}];
 await s.retryReminders(attempts,()=>true,'product');assert.equal(paths[0],'/alarm/get-alarm-by-category/product');assert.equal(attempts[0].alarmId,'ALM1');assert.equal(attempts[1].status,'unknown');assert.equal(writes,0);
});

function providerHarness() {
 let account='USER1', creates=0, requests=0, reminders=0, cache=[], finish;
 let wait=false;
 const slots=[];let cursor=0;
 const react={createContext:()=>({Provider:'Provider'}),useMemo:fn=>fn(),useRef:value=>{const i=cursor++;return slots[i] || (slots[i]={current:value});}};
 const calls=[];
 const client={invalidateQueries:async()=>{},removeQueries:()=>{},setQueryData:(key,value)=>{calls.push(key);if(key[2]==='collection')cache=typeof value==='function'?value(cache):value;}};
 const query={useQuery:options=>({data:options.queryKey[0]==='products'?cache:[],isPending:false}),useQueryClient:()=>client,useMutation:()=>({mutateAsync:fn=>fn(),isPending:false})};
 const wire={productRecord:row=>({id:row.productId,alert:{kind:null}}),saveProduct:async()=>{requests++;if(wait)await new Promise(resolve=>{finish=resolve;});creates++;return record;}};
 const alarm={alarmSetup:()=>({kind:null}),alarmInput:()=>({category:'expense'}),sendReminder:async attempt=>{reminders++;attempt.status='missing';attempt.error='Rejected reminder';}};
 const p=load('providers/ProductPreviewProvider.tsx',name=>name==='react'?react:name==='react/jsx-runtime'?{jsx:(type,props)=>({type,props})}:name==='@tanstack/react-query'?query:name.endsWith('AuthContexProvider')?{useAuth:()=>({user:{userId:account,userTimeZone:'Asia/Dhaka'},isLoading:false})}:name.endsWith('CatalogProvider')?{useCatalogOptions:()=>[]}:name.endsWith('productService')?wire:name.endsWith('alarmService')?alarm:name.endsWith('/reminder')?{applyReminderChange:(_,change)=>change.setup}:name.endsWith('productValidator')?{validateProductDraft:()=>({})}:{});
 return {render:()=>{cursor=0;return p.ProductPreviewProvider({children:null}).props.value;},counts:()=>({creates,requests,reminders}),calls,wait:()=>{wait=true;},finish:()=>finish(),switch:()=>{account='USER2';},cache:()=>cache};
}
test('Product save returns partial warranty outcomes without a frontend Expense create or second Product',async()=>{
 const h=providerHarness();const store=h.render();
 const result=await store.addProduct({...input,alert:{kind:'custom',custom:{rows:[{id:'r1'}]}}});
 assert.equal(result.id,'PROD1');assert.equal(result.reminders[0].input.category,'product');assert.equal(result.reminders[0].status,'missing');
 assert.deepEqual(h.counts(),{creates:1,requests:1,reminders:1});assert.equal(h.cache()[0].productId,'PROD1');
});
test('same-frame duplicate Product submission is blocked and old-account response cannot seed another account cache',async()=>{
 const h=providerHarness();const store=h.render();h.wait();
 const first=store.addProduct(input);await assert.rejects(store.addProduct(input),/Please wait/);
 h.switch();h.render();h.finish();await assert.rejects(first,/account has changed/);
 assert.equal(h.counts().requests,1);assert.equal(h.calls.length,0);
});
