// Real page helpers/hooks and TanStack observer ownership; no native gesture claim.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const { QueryClient, QueryObserver } = require('@tanstack/query-core');
function load(file, imports = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, { exports, require: name => imports[name] ?? {} });
  return exports;
}
const paging = load('utils/pagination.ts');
test('matching counts, bounds, zero/one/exact-limit and compact windows never duplicate page keys', () => {
  for (const [count, pages] of [[0,1],[1,1],[10,1],[11,2],[101,11]]) assert.equal(paging.pageCount(count,10),pages);
  assert.equal(paging.clampPage(5,4),4); // last-row deletion target
  assert.equal(paging.clampPage(-1,4),1);
  assert.equal(paging.clampPage(NaN,4),1);
  assert.equal(paging.pageCount(NaN,10),1);
  for (const total of [1,2,3,4,9,100]) for (let page=1;page<=total;page++) for(const compact of [false,true]) {
    const window = [...paging.pageWindow(page,total,compact)];
    assert.equal(new Set(window).size,window.length);
    const numbers=window.filter(v=>typeof v==='number');
    assert.ok(numbers.includes(page)); assert.equal(numbers[0],1); assert.equal(numbers.at(-1),total);
    assert.ok(numbers.every(v=>v>=1&&v<=total));
    assert.ok(window.length <= (compact?5:7));
  }
});
function runtime() {
  const slots=[];let cursor=0;
  const react={
    useRef: value=> {const i=cursor++;return slots[i]??(slots[i]={current:value});},
    useCallback: fn=>fn,
    useState: initial=>{const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}];},
  };
  return {react,render:fn=>{cursor=0;return fn();}};
}
test('page/filter snapshot changes atomically, page navigation preserves filters and account changes reset to1', () => {
  const run=runtime();let account='A';
  const hooks=load('hooks/useLogParams.ts',{react:run.react,'@/providers/AuthContexProvider':{useAuth:()=>({user:{userId:account}})}});
  const render=()=>run.render(()=>hooks.default({page:1}));
  let [params,set]=render();set({page:1,searchText:'Salary',categories:'Work'});
  [params,set]=render();set(before=>({...before,page:5}));
  [params,set]=render();assert.equal(params.page,5);assert.equal(params.searchText,'Salary');
  set({page:1,searchText:'New',categories:'Other'});
  [params,set]=render();assert.equal(params.page,1);assert.equal(params.searchText,'New');
  set(before=>({...before,page:4}));account='B';[params,set]=render();
  assert.equal(params.page,1);assert.equal(params.searchText,undefined);
  account='A';[params,set]=render();assert.equal(params.page,1); // no old page revival after an account round trip
  account='B';[params,set]=render();
  set(before=>({...before,page:2}));[params]=render();assert.equal(params.page,2);
});
test('count metadata stays during page fetch but never crosses filters or account boundaries', () => {
  const run=runtime();const hooks=load('hooks/useLogParams.ts',{react:run.react});
  const read=(a,p,t)=>run.render(()=>hooks.useLogTotal(a,p,t));
  assert.equal(read('A',{page:1,searchText:'x'},35),35);
  assert.equal(read('A',{page:2,searchText:'x'}),35);
  assert.equal(read('A',{page:1,searchText:'y'}),undefined);
  assert.equal(read('A',{page:1,searchText:'y'},0),0);
  assert.equal(read('B',{page:1,searchText:'y'}),undefined);
});
test('Android Back closes overlays/keyboard first, decrements directly, allows route at1 and cleans up on blur', () => {
  const run=runtime();let focus,handler,removed=0,keyboard=false,overlay=true;
  const changed=[];
  const hook=load('hooks/usePaginationBack.ts',{
    react:run.react,'expo-router':{useFocusEffect:fn=>{focus=fn;}},'@/utils/pagination':paging,
    'react-native':{Platform:{OS:'android'},Keyboard:{isVisible:()=>keyboard,dismiss:()=>{keyboard=false;}},BackHandler:{addEventListener:(_event,fn)=>{handler=fn;return{remove:()=>{removed++;handler=null;}};}}},
  }).default;
  run.render(()=>hook(5,p=>changed.push(p),()=>{if(overlay){overlay=false;return true;}return false;}));
  const cleanup=focus();assert.equal(handler(),true);assert.equal(changed.length,0);
  keyboard=true;assert.equal(handler(),true);assert.equal(keyboard,false);assert.equal(changed.length,0);
  assert.equal(handler(),true);assert.equal(changed.at(-1),4); // jump1->5 thenBack4
  handler();handler();handler();assert.deepEqual(changed,[4,3,2,1]);
  assert.equal(handler(),false);
  run.render(()=>hook(7,p=>changed.push(p),undefined,true));assert.equal(handler(),false);
  cleanup();assert.equal(removed,1);assert.equal(handler,null);
});
test('iOS does not register a page Back listener', () => {
  const run=runtime();let focus,registered=0;
  const hook=load('hooks/usePaginationBack.ts',{react:run.react,'expo-router':{useFocusEffect:fn=>{focus=fn;}},'react-native':{Platform:{OS:'ios'},BackHandler:{addEventListener:()=>{registered++;}}},'@/utils/pagination':paging}).default;
  run.render(()=>hook(5,()=>{}));assert.equal(focus(),undefined);assert.equal(registered,0);
});
test('four Log query contracts use current account/page/limit10 and pass the existing service abort signal', async () => {
  for(const [entity,family,totalKey] of [['Income','incomes','totalIncome'],['Expense','expenses','totalExpenses'],['Product','products','totalProducts'],['Subscription','subscriptions','totalSubscriptions']]){
    let options,request;const signal=new AbortController().signal;
    const hook=load(`hooks/use${entity}Data.ts`,{
      '@/providers/AuthContexProvider':{useAuth:()=>({user:{userId:'A'},isLoading:false})},
      '@tanstack/react-query':{useQuery:opts=>{options=opts;return{data:undefined};}},
      '@/hooks/useLogParams':{useLogTotal:(_a,_p,t)=>t},
      [`@/api/apis/${entity.toLowerCase()}Service`]:{[`get${family[0].toUpperCase()+family.slice(1)}`]:async(a,p,s)=>{request={a,p,s};return{[totalKey]:35};}},
    });
    const query=hook[`use${entity}Log`]({page:3,searchText:'abc',categories:'Work'});
    assert.equal(query.request.page,3);assert.equal(query.request.limit,10);
    assert.equal(options.queryKey[0],family);assert.equal(options.queryKey[1],'A');assert.equal(options.queryKey[3].searchText,'abc');
    assert.equal(options.getNextPageParam,undefined);await options.queryFn({signal});
    assert.equal(request.a,'A');assert.equal(request.p.page,3);assert.equal(request.s,signal);
  }
});
test('real TanStack observer never presents a delayed page/account response as the new destination', async () => {
  const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
  const pending=new Map();let aborted=false;
  const options=(account,page)=>({queryKey:['incomes',account,'log',{page,limit:10,searchText:'x'}],queryFn:({signal})=>new Promise(resolve=>{signal.addEventListener('abort',()=>{aborted=true;});pending.set(`${account}:${page}`,resolve);})});
  const observer=new QueryObserver(client,options('A',2));const unsubscribe=observer.subscribe(()=>{});
  observer.setOptions(options('A',3));assert.equal(observer.getCurrentResult().data,undefined);
  pending.get('A:3')({incomes:['page3']});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(observer.getCurrentResult().data.incomes[0],'page3');
  pending.get('A:2')({incomes:['late page2']});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(observer.getCurrentResult().data.incomes[0],'page3');assert.equal(aborted,true);
  observer.setOptions(options('B',1));assert.equal(observer.getCurrentResult().data,undefined);
  pending.get('B:1')({incomes:['B page1']});await new Promise(resolve=>setImmediate(resolve));
  assert.equal(observer.getCurrentResult().data.incomes[0],'B page1');unsubscribe();client.clear();
});
