const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
const exportsPolicy = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('utils/sessionRoute.ts','utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:exportsPolicy});
const {onboardingComplete, sessionRoute} = exportsPolicy;
const user = {userId:'A',phone:'+8801700000000',currency:'BDT',country:'BD'};
test('complete existing email/Google accounts go Home; existence/default country/currency cannot bypass missing phone',()=>{
 assert.equal(sessionRoute(user),'/(tabs)/home');
 for(const missing of ['phone','country','currency']) assert.equal(sessionRoute({...user,[missing]:'  ',alreadyExists:true}),'/onboarding');
 assert.equal(sessionRoute(null),'/sign-in');
});
test('onboarding Welcome handoff is transient and only follows a complete profile',()=>{
 assert.equal(sessionRoute(user,true),'/get-started');
 assert.equal(sessionRoute({...user,phone:null},true),'/onboarding');
 assert.equal(onboardingComplete({country:'BD',currency:'BDT',phone:'1'}),false);
});
function harness() {
 const states=[], refs=[];let si=0,ri=0, fail=false;const calls=[];
 const react={createContext:()=>({Provider:'Provider'}),useContext:()=>({}),useCallback:fn=>fn,useEffect:()=>{},useMemo:fn=>fn(),useRef:value=>refs[ri++] ||= {current:value},useState:initial=>{const i=si++;if(!(i in states))states[i]=initial;return[states[i],value=>states[i]=typeof value==='function'?value(states[i]):value]}};
 const storage={async setItem(k,v){calls.push('storage');if(fail)throw Error('disk');},async removeItem(){}};
 const mocks={'react':react,'react/jsx-runtime':{jsx:(_type,props)=>({props})},'@/utils/passwordResetSession':{clearPasswordReset(){}},'@/providers/QueryProvider':{clearAccountQueryCache:async()=>{}},'@/api/apis/authService':{},'@/api/apis/userService':{},'@/utils/api':{},'@/utils/errrorHandler':{},'@react-native-async-storage/async-storage':{default:storage},'@react-native-google-signin/google-signin':{GoogleSignin:{},statusCodes:{}},axios:{},'expo-secure-store':{setItemAsync:async()=>{},deleteItemAsync:async()=>{}},'@/utils/authEvent':{}};
 const out={};vm.runInNewContext(ts.transpileModule(fs.readFileSync('providers/AuthContexProvider.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports:out,require:name=>{if(!(name in mocks))throw Error(name);return mocks[name]},process:{env:{}}});
 return {render(){si=ri=0;return out.AuthContextProvider({children:null}).props.value;},fail(){fail=true;},calls};
}
test('stored onboarding profile exposes one handoff; Home completion clears it without changing tokens',async()=>{
 const h=harness();await h.render().setSession({...user,phone:null},'token',null);
 assert.equal(h.render().onboardingHandoff,false);
 await h.render().completeOnboardingProfile(user);
 assert.equal(h.render().onboardingHandoff,true);assert.equal(h.render().userToken,'token');
 h.render().finishOnboardingHandoff();assert.equal(h.render().onboardingHandoff,false);
});
test('storage failure cannot unlock Home or show Welcome',async()=>{
 const h=harness();await h.render().setSession({...user,phone:null},'token',null);h.fail();
 await assert.rejects(h.render().completeOnboardingProfile(user),/disk/);
 assert.equal(h.render().user.phone,null);assert.equal(h.render().onboardingHandoff,false);
});
test('fresh account/session resets handoff and old-account profile updates cannot unlock another account',async()=>{
 const h=harness();await h.render().setSession(user,'token',null);await h.render().completeOnboardingProfile(user);
 await h.render().setSession({...user,userId:'B',phone:null},'B-token',null);
 await assert.rejects(h.render().completeOnboardingProfile(user),/changed/);
 assert.equal(h.render().onboardingHandoff,false);assert.equal(h.render().user.userId,'B');
});
