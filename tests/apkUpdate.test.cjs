const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(file, requireFn, extra={}) {
 const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,{exports,require:requireFn,URL,AbortController,...extra});return exports;
}
const valid={versionCode:2,versionName:'1.0.1',message:'Improvements',apkUrl:'https://github.com/Minhaj-47/myspend-app-releases/releases/download/v1.0.1/MySpend.apk'};
const helper=load('utils/apkUpdate.ts',()=>{});
test('only newer native build codes and bounded valid manifest fields offer an update',()=>{
 assert.equal(helper.newerApk(valid,1).versionCode,2);
 for(const code of [2,3,0,NaN,1.5])assert.equal(helper.newerApk(valid,code),null);
 for(const patch of [{versionCode:'2'},{versionCode:2.5},{versionCode:Infinity},{versionName:''},{message:'x'.repeat(1001)},{apkUrl:'http://github.com/x.apk'}])assert.equal(helper.newerApk({...valid,...patch},1),null);
});
test('download accepts only exact HTTPS repository release assets without URL credentials or redirect parameters',()=>{
 assert.equal(helper.trustedApkUrl(valid.apkUrl),true);
 for(const url of ['https://github.com.evil.test/Minhaj-47/myspend-app-releases/releases/download/v1/x.apk',valid.apkUrl+'?redirect=evil',valid.apkUrl+'#fragment',valid.apkUrl.replace('Minhaj-47','another'),valid.apkUrl.replace('/download/','/latest/'),valid.apkUrl.replace('MySpend.apk','..%2Fx.apk'),valid.apkUrl.replace('github.com','user:pass@github.com'),valid.apkUrl.replace('.apk','.exe'),'javascript:alert(1)'])assert.equal(helper.trustedApkUrl(url),false,url);
});
test('public metadata request omits credentials and never attaches Authorization; HTTP/JSON/oversize fail',async()=>{
 let seen;
 const h=load('utils/apkUpdate.ts',()=>{}, {fetch:async(url,options)=>{seen={url,options};return {ok:true,headers:{get:()=>null},text:async()=>JSON.stringify(valid)};}});
 assert.equal((await h.readApkUpdate(1,new AbortController().signal)).versionCode,2);
 assert.equal(seen.url,helper.APK_UPDATE_MANIFEST);assert.equal(seen.options.credentials,'omit');assert.equal(seen.options.headers.Authorization,undefined);
 for(const reply of [{ok:false},{ok:true,headers:{get:()=>null},text:async()=>'<html>'},{ok:true,headers:{get:()=>9000},text:async()=>JSON.stringify(valid)},{ok:true,headers:{get:()=>null},text:async()=>'x'.repeat(9000)}]){
 const broken=load('utils/apkUpdate.ts',()=>{}, {fetch:async()=>reply});await assert.rejects(broken.readApkUpdate(1,new AbortController().signal));}
});
function harness({platform='android',code='1',missing=false,read=async()=>valid,open=async()=>{}}={}){
 const states=[],refs=[],effects=[],pending=[],timers=new Map();let si=0,ri=0,ei=0,tid=0,checks=0,launches=0;
 const react={useState(initial){const i=si++;if(!(i in states))states[i]=initial;return [states[i],value=>{states[i]=value;}];},useRef(initial){return refs[ri++]||=( {current:initial});},useCallback(fn){return fn;},useEffect(fn,deps){const i=ei++,old=effects[i];if(!old||deps.some((d,n)=>d!==old.deps[n]))pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const h=load('hooks/useApkUpdate.ts',name=>{
 if(name==='react')return react;
 if(name==='react-native')return {Platform:{OS:platform},Linking:{openURL:async(url)=>{launches++;return open(url);}}};
 if(name==='expo-application'){if(missing)throw Error('native module missing');return {nativeBuildVersion:code};}
 if(name.endsWith('/apkUpdate'))return {...helper,readApkUpdate:async(c,signal)=>{checks++;assert.equal(c,Number(code));return read(c,signal);}};
 throw Error(name);
 },{setTimeout(fn,ms){timers.set(++tid,{fn,ms});return tid;},clearTimeout(id){timers.delete(id);}});
 return {render(enabled=true){si=ri=ei=0;const value=h.default(enabled);pending.splice(0).forEach(fn=>fn());return value;},async fire(ms=3000){for(const [id,t]of [...timers])if(t.ms===ms){timers.delete(id);t.fn();}await new Promise(resolve=>setImmediate(resolve));},dispose(){effects.forEach(e=>e.cleanup?.());},get checks(){return checks;},get launches(){return launches;}};
}
test('disabled, unsupported platform, missing native version and offline checks are silent',async()=>{
 for(const options of [{platform:'ios'},{platform:'web'},{missing:true},{code:null},{read:async()=>{throw Error('offline');}}]){const h=harness(options);h.render();await h.fire();assert.equal(h.render().available,false);assert.equal(h.render().error,null);}
 const h=harness();h.render(false);await h.fire();assert.equal(h.checks,0);
});
test('Later dismisses for mounted session, and checks do not repeat across foreground navigation',async()=>{
 const h=harness();h.render();await h.fire();assert.equal(h.render().available,true);h.render().dismiss();h.render(false);h.render(true);await h.fire();assert.equal(h.render().available,false);assert.equal(h.checks,1);
});
test('background/unmount/timeout abort and ignore stale results; foreground can retry a cancelled check',async()=>{
 let finish,signal;const h=harness({read:(_,s)=>{signal=s;return new Promise(resolve=>{finish=resolve;});}});
 h.render();await h.fire();h.render(false);assert.equal(signal.aborted,true);finish(valid);await new Promise(resolve=>setImmediate(resolve));assert.equal(h.render(false).available,false);
 h.render(true);await h.fire();assert.equal(h.checks,2);await h.fire(8000);assert.equal(signal.aborted,true);finish(valid);await new Promise(resolve=>setImmediate(resolve));assert.equal(h.render().available,false);h.dispose();
});
test('download locks duplicate taps, Later cannot race launch; browser failure stays retryable',async()=>{
 let finish;const h=harness({open:()=>new Promise(resolve=>{finish=resolve;})});h.render();await h.fire();const first=h.render().startUpdate();await h.render().startUpdate();h.render().dismiss();assert.equal(h.launches,1);assert.equal(h.render().busy,true);assert.equal(h.render().available,true);finish();await first;assert.equal(h.render().available,false);assert.equal(h.render().busy,false);
 const broken=harness({open:async()=>{throw Error('no browser');}});broken.render();await broken.fire();await broken.render().startUpdate();assert.equal(broken.render().available,true);assert.match(broken.render().error,/could not be opened/);broken.render().dismiss();assert.equal(broken.render().available,false);
});
