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
const message={notificationId:'NTF1',userId:'A',title:'Reminder',message:'Payment due',channels:['notification'],isRead:false,createdAt:'2026-11-20T10:00:00Z'};
const wrap=data=>({data:{success:true,data}});
function service(api){return load('api/apis/notificationService.ts',name=>name.endsWith('/api')?{default:api}:{unpack});}
test('latest8/count/read-one/read-all use exact methods and legitimate null read-all success',async()=>{
 const calls=[];const s=service({get:async(path,config)=>{calls.push(['GET',path,config]);return wrap(path.endsWith('unread-count')?{unreadCount:12}:{notifications:[message],totalNotifications:20,unreadCount:12});},patch:async path=>{calls.push(['PATCH',path]);return wrap(path.endsWith('mark-all-read')?null:{...message,isRead:true});}});
 assert.equal((await s.getInbox('A')).unreadCount,12);assert.equal((await s.getInboxCount()).unreadCount,12);await s.readInboxMessage('A','NTF1');await s.readAllInbox();assert.deepEqual(JSON.parse(JSON.stringify(calls[0][2].params)),{page:1,limit:8});assert.deepEqual(calls.slice(2).map(c=>c.slice(0,2)),[['PATCH','/notification/mark-read/NTF1'],['PATCH','/notification/mark-all-read']]);
});
test('malformed counts, cross-account records and unconfirmed read responses fail instead of fabricating success',async()=>{
 await assert.rejects(service({get:async()=>wrap({unreadCount:-1})}).getInboxCount(),/Invalid notification count/);
 await assert.rejects(service({get:async()=>wrap({notifications:[message],totalNotifications:1,unreadCount:1})}).getInbox('B'),/Invalid inbox/);
 await assert.rejects(service({patch:async()=>wrap(message)}).readInboxMessage('A','NTF1'),/not confirmed/);
 const s=service({});assert.equal(s.inboxTime({...message,createdAt:'invalid'}),'Time unavailable');assert.equal(s.inboxTime(message,Date.parse(message.createdAt)+120000),'2 min ago');
});
const jwt=(owner='A',exp=4102444800)=>'header.'+Buffer.from(JSON.stringify({userId:owner,exp})).toString('base64url')+'.signature';
const sync=load('utils/inboxSync.ts',()=>({}),{atob,URL,setInterval,clearInterval});
const flush=()=>new Promise(r=>setImmediate(r));
function socket(){const handlers=new Map();let disconnected=0;return {handlers,on:(event,fn)=>handlers.set(event,fn),off:(event)=>handlers.delete(event),disconnect:()=>{disconnected++;},connect:()=>{},active:true,connected:true,disconnected:()=>disconnected};}
test('foreground sync uses one connection, reconciles partial events without fake records, and removes every listener/clock on stop',async()=>{
 const s=socket();let ticks,clocks=0,connections=0,refresh=0,invalidations=0;const stop=sync.startInboxSync({account:'A',readToken:async()=>jwt(),refresh:async()=>{refresh++;},invalidate:()=>{invalidations++;},connect:()=>{connections++;return s;},interval:fn=>{ticks=fn;return()=>{clocks++;};}});
 await flush();s.handlers.get('new-notification')({notificationId:'NTF9'});ticks();await flush();assert.equal(connections,1);assert.equal(refresh,2);assert.equal(invalidations,1);stop();assert.equal(s.handlers.size,0);assert.equal(clocks,1);assert.equal(s.disconnected(),1);ticks();await flush();assert.equal(refresh,2);
});
test('expired/wrong-owner JWT never connects; socket auth rejection does not create an infinite refresh loop',async()=>{
 assert.equal(sync.usableSocketToken(jwt('A',1),'A'),false);assert.equal(sync.usableSocketToken(jwt('B'),'A'),false);assert.equal(sync.socketOrigin('https://example.test/api/v1'),'https://example.test');
 const s=socket();let refresh=0,connections=0;const stop=sync.startInboxSync({account:'A',readToken:async()=>jwt(),refresh:async()=>{refresh++;},invalidate:()=>{},connect:()=>{connections++;return s;},interval:()=>()=>{}});await flush();s.handlers.get('connect_error')(Error('Invalid or expired token'));await flush();assert.equal(connections,1);assert.equal(refresh,2);stop();
});
test('disposing during token read prevents a late authenticated connection',async()=>{
 let resolve,connections=0;const stop=sync.startInboxSync({account:'A',readToken:()=>new Promise(r=>resolve=r),refresh:async()=>{},invalidate:()=>{},connect:()=>{connections++;return socket();},interval:()=>()=>{}});await flush();stop();resolve(jwt());await flush();assert.equal(connections,0);
});

function hookHarness(){let cursor=0,account='A',writes=0,finish;const slots=[],invalidations=[];const react={useRef:value=>{const i=cursor++;return slots[i]||(slots[i]={current:value});},useState:value=>{const i=cursor++;if(!slots[i])slots[i]={value};return [slots[i].value,next=>{slots[i].value=next;}];}};
 const query={useQuery:options=>({data:options.queryKey[2]==='recent'?{notifications:[message],unreadCount:12}:{unreadCount:12},isPending:false}),useQueryClient:()=>({invalidateQueries:options=>{invalidations.push(options.queryKey);return Promise.resolve();}}),useMutation:()=>({mutateAsync:async()=>{writes++;await new Promise(r=>finish=r);}})};
 const h=load('hooks/useInbox.ts',name=>name==='react'?react:name==='@tanstack/react-query'?query:name==='@react-navigation/native'?{useIsFocused:()=>true}:name.endsWith('AuthContexProvider')?{useAuth:()=>({user:{userId:account},isLoading:false})}:name.endsWith('useAppActive')?{useAppActive:()=>true}:name.endsWith('useAlertDialog')?{useAlertDialog:()=>({showError:()=>{}})}:{});
 return {render:()=>{cursor=0;return h.useInbox();},finish:()=>finish(),writes:()=>writes,invalidations,switch:()=>{account='B';}};
}
test('read-already-read skips writes; overlapping read/all actions are locked and count is reconciled, not decremented',async()=>{
 const h=hookHarness();const inbox=h.render();await inbox.mark({...message,isRead:true});assert.equal(h.writes(),0);const first=inbox.mark(message);await inbox.mark();assert.equal(h.writes(),1);h.finish();await first;assert.equal(h.invalidations.length,1);assert.equal(h.render().unread,12);
});
test('late read response cannot invalidate a new account or leave its controls permanently pending',async()=>{
 const h=hookHarness();const first=h.render().mark(message);h.switch();h.render();h.finish();await first;assert.equal(h.invalidations.length,0);assert.equal(h.render().busy,false);
});
