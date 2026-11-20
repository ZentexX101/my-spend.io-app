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
const wrap=data=>({data:{success:true,data}});
const user={userId:'A',email:'a@example.test',firstName:'Before',lastName:'Test',phone:'',country:'Bangladesh',currency:'BDT',userTimeZone:'Asia/Dhaka',picture:'https://example.test/avatar.png',role:'user'};
function service(file,api){return load(file,name=>name.endsWith('/api')?{default:api}:{unpack});}
test('Profile PATCH strips privileged/unsupported fields and keeps explicit empty values and correct timezone key',async()=>{
 const calls=[];const api={patch:async(path,body)=>{calls.push([path,body]);return wrap({...user,...body});},get:async()=>wrap(user)};
 const s=service('api/apis/userService.ts',api);await s.updateUserProfile({firstName:'After',phone:'',userTimeZone:'Asia/Tokyo',email:'hacker@example.test',role:'admin',picture:'fake',timeZone:'wrong',additionalInformation:{}});
 assert.deepEqual(JSON.parse(JSON.stringify(calls[0])),['/user/update-profile',{firstName:'After',phone:'',userTimeZone:'Asia/Tokyo'}]);assert.equal((await s.getUserProfile()).userId,'A');
 await assert.rejects(service('api/apis/userService.ts',{patch:async()=>wrap(user)}).updateUserProfile({firstName:'NotConfirmed'}),/did not confirm/);
});
test('password and deletion OTP use distinct methods/contracts; reset needs token; DELETE body is owned OTP with reduced result',async()=>{
 const calls=[];const api={post:async(path,body)=>{calls.push(['POST',path,body]);return wrap(path==='/auth/verify-otp'?{resetToken:'temporary-test-token',email:user.email}:{});},put:async(path,body)=>{calls.push(['PUT',path,body]);return wrap({});},delete:async(path,config)=>{calls.push(['DELETE',path,config]);return wrap({userId:'A',isDeleted:true,password:'fake-hash-must-not-return'});}};
 const s=service('api/apis/securityService.ts',api);await s.requestPasswordOtp(user.email);const token=await s.verifyPasswordOtp(user.email,'123456');await s.changePassword(token.resetToken,'Test-only-Password77!');await s.sendDeletionOtp(user.email);await s.verifyDeletionOtp(user.email,'654321');assert.equal(await s.scheduleAccountDeletion('654321','A'),true);
 assert.deepEqual(calls.map(c=>c.slice(0,2)),[['POST','/auth/forgot-password'],['POST','/auth/verify-otp'],['PUT','/auth/reset-password'],['POST','/auth/send-otp-user-deletion'],['POST','/auth/verify-otp-user-deletion'],['DELETE','/user/delete-profile']]);
 assert.equal(calls[2][2].email,undefined);assert.equal(calls[2][2].resetToken,'temporary-test-token');assert.equal(calls[5][2].data.otp,'654321');await assert.rejects(s.changePassword('','abc'),/verify/);await assert.rejects(s.scheduleAccountDeletion('654321','B'),/could not be confirmed/);
 await assert.rejects(service('api/apis/securityService.ts',{post:async()=>wrap({email:user.email})}).verifyPasswordOtp(user.email,'123456'),/authorization/);
});
test('reset token flow rejects stale email/generation, clears on resend/cancel and exposes no mutable secret object',()=>{
 const flow=load('utils/passwordResetSession.ts',()=>({}));const old=flow.beginPasswordReset(user.email,'A');flow.acceptResetToken(user.email,'one-use',old);const copy=flow.getPasswordReset();copy.token='tampered';assert.equal(flow.getPasswordReset().token,'one-use');flow.invalidateResetToken();assert.equal(flow.getPasswordReset().token,'');assert.throws(()=>flow.acceptResetToken(user.email,'late',old),/session changed/);const fresh=flow.beginPasswordReset('b@example.test','B');assert.throws(()=>flow.acceptResetToken(user.email,'wrong-owner',fresh),/session changed/);flow.clearPasswordReset();assert.equal(flow.getPasswordReset(),null);
});
test('full phone normalization never appends a second country code; timezone list preserves a valid saved zone',()=>{
 const p=load('utils/profile.ts',()=>({default:{BD:['Asia/Dhaka'],US:['America/New_York','America/Los_Angeles']}}));assert.equal(p.normalizeProfilePhone('+880 (1712) 345-678'),'+8801712345678');assert.equal(p.normalizeProfilePhone('008801712345678'),'+8801712345678');assert.equal(p.normalizeProfilePhone('  '),'');assert.throws(()=>p.normalizeProfilePhone('01712345678'),/country code/);assert.ok(p.timeZoneOptions('Pacific/Chatham').some(x=>x.value==='Pacific/Chatham'));assert.equal(p.isTimeZone('Fake/Zone'),false);
});
function authHarness(){
 let cursor=0;const slots=[];const calls=[];const cache=new Map();let failDelete=false;let hold=null;let resume;
 const storage={setItem:async(key,value)=>{if(hold && JSON.parse(value).firstName===hold)await new Promise(r=>{resume=r;});cache.set(key,value);},removeItem:async key=>{if(failDelete)throw Error('Disk cleanup failed');cache.delete(key);},getItem:async key=>cache.get(key)||null};
 const react={createContext:()=>({Provider:'P'}),useRef:value=>{const i=cursor++;return slots[i]||(slots[i]={current:value});},useState:value=>{const i=cursor++;if(!slots[i])slots[i]={value};return [slots[i].value,next=>{slots[i].value=typeof next==='function'?next(slots[i].value):next;}];},useCallback:fn=>fn,useMemo:fn=>fn(),useEffect:()=>{}};
 const p=load('providers/AuthContexProvider.tsx',name=>name==='react'?react:name==='react/jsx-runtime'?{jsx:(type,props)=>({type,props})}:name.endsWith('/authService')?{revokeSession:async()=>calls.push('revoke')}:name.endsWith('QueryProvider')?{clearAccountQueryCache:async()=>calls.push('clear-cache')}:name.endsWith('passwordResetSession')?{clearPasswordReset:()=>calls.push('clear-flow')}:name.includes('async-storage')?{default:storage}:name.includes('google-signin')?{GoogleSignin:{signOut:async()=>calls.push('native-signout')},statusCodes:{}}:name==='expo-secure-store'?{setItemAsync:async(key,value)=>cache.set(key,value),deleteItemAsync:async key=>cache.delete(key)}:{},{process:{env:{}}});
 return {render:()=>{cursor=0;return p.AuthContextProvider({children:null}).props.value;},calls,cache,fail:value=>{failDelete=value;},hold:value=>{hold=value;},ready:()=>!!resume,resume:()=>resume()};
}
test('confirmed-invalid session cleanup clears private state despite storage failure; retry never revokes/repeats server action and old-session cleanup is rejected',async()=>{
 const h=authHarness();let auth=h.render();await auth.setSession(user,'token-A','refresh-A');h.fail(true);await assert.rejects(auth.clearInvalidatedSession('A','token-A'),/cleanup/);assert.equal(h.render().isAuthenticated,false);assert.equal(h.calls.includes('revoke'),false);h.fail(false);await h.render().clearInvalidatedSession('A','token-A');assert.equal(h.cache.has('token'),false);
 auth=h.render();await auth.setSession(user,'new-session','refresh-new');await assert.rejects(auth.clearInvalidatedSession('A','token-A'),/session has changed/);assert.equal(h.cache.get('token'),'new-session');
});
test('same-account profile merges omitted picture/plan fields; pending old-account profile cannot overwrite a later login',async()=>{
 const h=authHarness();let auth=h.render();await auth.setSession(user,'token-A','refresh-A');await auth.updateUser({userId:'A',email:user.email,firstName:'Updated'});assert.equal(JSON.parse(h.cache.get('user')).picture,user.picture);
 h.hold('Delayed');const old=auth.updateUser({...user,firstName:'Delayed'});const rejected=assert.rejects(old,/account has changed/);while(!h.ready())await new Promise(r=>setImmediate(r));const next=auth.setSession({...user,userId:'B',email:'b@example.test'},'token-B','refresh-B');h.resume();await rejected;await next;assert.equal(JSON.parse(h.cache.get('user')).userId,'B');assert.equal(h.cache.get('token'),'token-B');
});
function profileHarness(){let account='A',writes=0,sync=0,fail=true,cursor=0;const refs=[];const calls=[];
 const react={useRef:value=>{const i=cursor++;return refs[i]||(refs[i]={current:value});}};
 const client={cancelQueries:async()=>{},setQueryData:(key,value)=>calls.push([key,value])};
 const h=load('hooks/useProfileData.ts',name=>name==='react'?react:name==='@tanstack/react-query'?{useQuery:()=>({data:user,isPending:false}),useQueryClient:()=>client,useMutation:()=>({mutateAsync:async payload=>{writes++;return {...user,...payload,userId:account};},isPending:false})}:name.endsWith('AuthContexProvider')?{useAuth:()=>({user:{...user,userId:account},isLoading:false,updateUser:async()=>{sync++;if(fail)throw Error('Storage failed');}})}:{});
 return {render:()=>{cursor=0;return h.useProfileData();},allow:()=>{fail=false;},counts:()=>({writes,sync}),calls};}
test('Profile server-success/storage-failure retries only local synchronization, preserving metadata',async()=>{
 const h=profileHarness();const p=h.render();await assert.rejects(p.save({firstName:'After'}),/Profile saved on the server/);assert.equal(h.counts().writes,1);h.allow();const saved=await p.save({firstName:'After'});assert.equal(saved.firstName,'After');assert.equal(saved.picture,user.picture);assert.equal(h.counts().writes,1);assert.equal(h.counts().sync,2);
});
function deletionHarness({failCleanup=false,unknown=false,rejectVerify=false}={}){
 let cursor=0,account='A',deletes=0,cleanup=0,reads=0;const slots=[];const alerts=[],routes=[],options=[];let close=0;
 const react={useRef:value=>{const i=cursor++;return slots[i]||(slots[i]={current:value});},useState:value=>{const i=cursor++;if(!slots[i])slots[i]={value};return [slots[i].value,next=>{slots[i].value=next;}];},useEffect:()=>{}};
 const service={sendDeletionOtp:async()=>true,verifyDeletionOtp:async()=>{if(rejectVerify)throw Object.assign(Error('Invalid OTP'),{response:{status:400}});return true;},scheduleAccountDeletion:async()=>{deletes++;if(unknown)throw Error('Lost response');return true;}};
 const hook=load('hooks/useAccountDeletion.ts',name=>name==='react'?react:name==='@tanstack/react-query'?{useMutation:opt=>{options.push(opt);return {mutateAsync:action=>opt.mutationFn(action)};}}:name==='expo-router'?{useRouter:()=>({dismissAll:()=>routes.push('dismiss-all'),replace:path=>routes.push(path)})}:name.endsWith('AuthContexProvider')?{useAuth:()=>({user:{...user,userId:account},userToken:'token-A',clearInvalidatedSession:async()=>{cleanup++;if(failCleanup){failCleanup=false;throw Error('Storage');}}})}:name.endsWith('/securityService')?service:name.endsWith('/userService')?{getUserProfile:async()=>{reads++;return user;}}:name.endsWith('errrorHandler')?{getErrorMessage:error=>error.message}:name.endsWith('useAlertDialog')?{useAlertDialog:()=>({showAlert:alert=>alerts.push(alert),showError:()=>{}})}:{});
 return {render:()=>{cursor=0;return hook.useAccountDeletion(()=>close++);},counts:()=>({deletes,cleanup,reads}),alerts,routes,options};
}
test('deletion requires server verification and separate final action; cleanup retry never sends a second DELETE',async()=>{
 const h=deletionHarness({failCleanup:true});let f=h.render();await f.send();f=h.render();f.setOtp('654321');f=h.render();await f.verify();assert.equal(h.counts().deletes,0);f=h.render();assert.equal(f.step,'confirm');await f.remove();assert.equal(h.counts().deletes,1);assert.equal(h.alerts[0].title,'Account scheduled for deletion');await h.alerts[0].onConfirm();await new Promise(r=>setImmediate(r));assert.equal(h.counts().cleanup,2);assert.equal(h.counts().deletes,1);assert.equal(h.options[0].retry,false);assert.equal(h.options[0].meta.persist,false);
});
test('invalid deletion OTP never opens confirmation or deletes; unknown DELETE is reconciled/read and never blindly replayed',async()=>{
 const invalid=deletionHarness({rejectVerify:true});let f=invalid.render();await f.send();f=invalid.render();f.setOtp('111111');f=invalid.render();await f.verify();assert.equal(invalid.render().step,'otp');assert.equal(invalid.counts().deletes,0);
 const h=deletionHarness({unknown:true});f=h.render();await f.send();f=h.render();f.setOtp('654321');f=h.render();await f.verify();f=h.render();await f.remove();await f.remove();assert.equal(h.counts().deletes,1);assert.equal(h.counts().reads,1);assert.equal(h.alerts[0].title,'Deletion status unconfirmed');assert.ok(h.routes.includes('/sign-in'));
});

function resetHarness(){let cursor=0,account='A',token='session-A',writes=0,cleanup=0,fail=true,deferred=false,resume;const refs=[],alerts=[],routes=[];let options,state={isPending:false,isSuccess:false,data:null},pending;
 const flow=load('utils/passwordResetSession.ts',()=>({}));const generation=flow.beginPasswordReset(user.email,'A');flow.acceptResetToken(user.email,'reset-test-token',generation);
 const react={useRef:value=>{const i=cursor++;return refs[i]||(refs[i]={current:value});},useCallback:fn=>fn,useEffect:fn=>fn()};
 const query={useMutation:opt=>{options=opt;return {...state,mutate:input=>{const snapshot=options;state={isPending:true,isSuccess:false,data:null};pending=snapshot.mutationFn(input).then(data=>{state={isPending:false,isSuccess:true,data};}).catch(error=>{state={isPending:false,isSuccess:false,data:null};snapshot.onError?.(error);}).finally(()=>snapshot.onSettled?.());}};}};
 const h=load('hooks/useResetPassword.ts',name=>name==='react'?react:name==='@tanstack/react-query'?query:name==='expo-router'?{useFocusEffect:()=>{},useRouter:()=>({dismissAll:()=>routes.push('dismiss-all'),replace:path=>routes.push(path)})}:name==='@react-navigation/native'?{usePreventRemove:()=>{}}:name.endsWith('AuthContexProvider')?{useAuth:()=>({user:{...user,userId:account},userToken:token,clearInvalidatedSession:async()=>{cleanup++;if(fail){fail=false;throw Error('Cleanup');}}})}:name.endsWith('passwordResetSession')?flow:name.endsWith('securityService')?{changePassword:async resetToken=>{writes++;assert.equal(resetToken,'reset-test-token');if(deferred)await new Promise(r=>resume=r);return true;}}:name.endsWith('errrorHandler')?{getErrorMessage:error=>error.message}:name.endsWith('useAlertDialog')?{useAlertDialog:()=>({showAlert:alert=>alerts.push(alert),showError:()=>{}})}:{});
 return {render:()=>{cursor=0;return h.useResetPassword();},wait:()=>pending,counts:()=>({writes,cleanup}),flow,alerts,routes,defer:()=>{deferred=true;},resume:()=>resume(),switch:()=>{account='B';token='session-B';flow.beginPasswordReset('b@example.test','B');}};
}
test('password reset uses token once, clears secrets and retries only failed cleanup',async()=>{
 const h=resetHarness();const r=h.render();r.mutate({newPassword:'Fake-test-Password77!'});r.mutate({newPassword:'Fake-test-Password77!'});await h.wait();h.render();assert.equal(h.counts().writes,1);assert.equal(h.flow.getPasswordReset(),null);assert.equal(h.alerts[0].title,'Password updated');assert.ok(h.routes.includes('/sign-in'));h.alerts[0].onConfirm();await new Promise(r=>setImmediate(r));assert.equal(h.counts().writes,1);assert.equal(h.counts().cleanup,2);
});
test('late reset response cannot clear a newer account session or replace its reset flow',async()=>{
 const h=resetHarness();h.defer();h.render().mutate({newPassword:'Fake-test-Password77!'});h.switch();h.render();h.resume();await h.wait();h.render();assert.equal(h.counts().cleanup,0);assert.equal(h.routes.length,0);assert.equal(h.flow.getPasswordReset().owner,'B');
});
