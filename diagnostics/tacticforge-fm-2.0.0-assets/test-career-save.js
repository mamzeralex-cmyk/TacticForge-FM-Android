#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const appPath=process.argv[2];
if(!appPath)throw new Error("Expected the production career app.js path.");
const app=fs.readFileSync(appPath,"utf8");

function extractFunction(source,name){
 const marker="function "+name+"(",start=source.indexOf(marker);
 assert.notEqual(start,-1,"Missing production function "+name);
 assert.equal(source.indexOf(marker,start+marker.length),-1,"Duplicate production function "+name);
 const open=source.indexOf("{",start+marker.length);
 let depth=0,quote="",escaped=false,line=false,block=false;
 for(let i=open;i<source.length;i++){
  const ch=source[i],next=source[i+1];
  if(line){if(ch==="\n")line=false;continue;}
  if(block){if(ch==="*"&&next==="/"){block=false;i++;}continue;}
  if(quote){if(escaped)escaped=false;else if(ch==="\\")escaped=true;else if(ch===quote)quote="";continue;}
  if(ch==="/"&&next==="/"){line=true;i++;continue;}
  if(ch==="/"&&next==="*"){block=true;i++;continue;}
  if(ch==="'"||ch==='"'||ch==="\`"){quote=ch;continue;}
  if(ch==="{")depth++;
  else if(ch==="}"&&--depth===0)return source.slice(start,i+1);
 }
 throw new Error("Unclosed production function "+name);
}

const prefixDeclarationIndex=app.indexOf('const TF_CAREER_SAVE_PREFIX="TFCAREER-LZ1:";');
const safeLoadDeclarationIndex=app.indexOf("let state;function safeLoad(){");
const startupRestoreCallIndex=app.indexOf("state=safeLoad();");
assert(prefixDeclarationIndex>=0&&safeLoadDeclarationIndex>prefixDeclarationIndex&&startupRestoreCallIndex>safeLoadDeclarationIndex,
  "The career codec prefix must be initialized before safeLoad is invoked at startup.");
const codecNames=["tfCareerCompressText","tfCareerDecompressText","tfCareerPackSave","tfCareerUnpackSave","tfCareerNativeEncode","tfCareerNativeDecode"];
const codecSource='const TF_CAREER_SAVE_PREFIX="TFCAREER-LZ1:";\n'+
 codecNames.map(name=>extractFunction(app,name)).join("\n")+
 '\nglobalThis.codec={tfCareerPackSave,tfCareerUnpackSave,tfCareerCompressText,tfCareerDecompressText,tfCareerNativeEncode,tfCareerNativeDecode};';
const codecContext=vm.createContext({Map,String,Math,Error,btoa,atob});
vm.runInContext(codecSource,codecContext);
const codec=codecContext.codec;

const stressGroups=24000;
const stressPattern=String.fromCharCode(0x00FE,65)+String.fromCharCode(31).repeat(7);
const stressDecoded=codec.tfCareerDecompressText(stressPattern.repeat(stressGroups));
assert.equal(stressDecoded.length,stressGroups*127,
  "The streaming LZ decoder must expand large careers without changing the decoded length.");
assert.equal(stressDecoded.charCodeAt(0),65);
assert.equal(stressDecoded.charCodeAt(stressDecoded.length-1),65);

const players=Array.from({length:900},(_,index)=>({
 id:"player-"+index,clubId:index%20,age:18+(index%17),ca:42+(index%53),pa:60+(index%80),
 condition:76.25,sharpness:68.5,morale:71,fatigue:12,
 attributes:{pace:13,shooting:11,passing:12,dribbling:14,technique:13,decisions:12,vision:11,stamina:15},
 history:[{date:"2026-08-21",club:"Sunderland",event:"match",rating:7.4}],
 note:"Проверка сохранения карьеры после матча с Сандерлендом"
}));
const state={schema:2,date:"2026-08-22",managedClubId:"club-1",players,
 schedule:{"league-a":[{id:"sunderland-52",date:"2026-08-21",played:true,homeGoals:2,awayGoals:1}]},
 standings:{"league-a":{"club-1":{played:1,w:1,d:0,l:0,pts:3}}}};
const serialized=JSON.stringify(state);
const packed=codec.tfCareerPackSave(serialized);
assert(packed.startsWith("TFCAREER-LZ1:"),"Large career saves must use the compact storage format.");
assert(packed.length<serialized.length*0.6,"Career compression must substantially reduce storage usage.");
const surrogateTokens=Array.from({length:packed.length},(_,index)=>packed.charCodeAt(index))
 .filter(code=>code>=0xD800&&code<=0xDFFF).length;
assert(surrogateTokens>0,"The compressed regression fixture must exercise UTF-16 surrogate tokens.");
assert.equal(codec.tfCareerUnpackSave(packed),serialized,"Compressed save data must round-trip exactly.");
assert.equal(codec.tfCareerUnpackSave(serialized),serialized,"Legacy uncompressed saves must remain readable.");
const everyUtf16CodeUnit=Array.from({length:65536},(_,code)=>String.fromCharCode(code)).join("");
const nativeEncodedProbe=codec.tfCareerNativeEncode(everyUtf16CodeUnit);
assert.equal(codec.tfCareerNativeDecode(nativeEncodedProbe),everyUtf16CodeUnit,
  "The Android transport encoding must preserve every UTF-16 code unit, including unpaired surrogates.");
const restored=JSON.parse(codec.tfCareerUnpackSave(packed));
assert.equal(restored.date,"2026-08-22","Restoring a career must keep the post-match day.");
assert.equal(restored.schedule["league-a"][0].played,true,"Restoring a career must retain the played Sunderland fixture.");
assert.equal(restored.schedule["league-a"][0].homeGoals,2);
assert.equal(restored.schedule["league-a"][0].awayGoals,1);

const storageNames=["tfCareerNativeEncode","tfCareerNativeDecode","tfCareerStorageRead","tfCareerStorageReadCandidates","tfCareerStorageWrite","tfCareerStorageRemove"];
const storageSource=storageNames.map(name=>extractFunction(app,name)).join("\n");
const saveFn=extractFunction(app,"save");
const storageWriteFn=extractFunction(app,"tfCareerStorageWrite");
const safeLoadFn=extractFunction(app,"safeLoad");
assert(safeLoadFn.includes("tfCareerStorageReadCandidates(true)"),
  "Cold restore must defer legacy and browser backup reads until the primary save fails.");
assert(!saveFn.includes("tfCareerUnpackSave(tfCareerStorageRead())") &&
  saveFn.includes("tfCareerStorageWrite(packed)"),
  "A verified write must not trigger a second full career read and decompression.");
const nativeStore={value:null,reads:0};
function createNativeBridge(){
 return {
  loadCareer(){nativeStore.reads++;return nativeStore.value;},
  saveCareer(value){nativeStore.value=String(value);return "OK";},
  clearCareer(){nativeStore.value=null;return true;}
 };
}
function createLocalStorage(store){
 return {
  getItem(key){return store.has(key)?store.get(key):null;},
  setItem(key,value){store.set(key,String(value));},
  removeItem(key){store.delete(key);}
 };
}
const store=new Map();
const nativeContext=vm.createContext({
 KEY:"tacticforge_career_v2",state,window:{TFNativeStorage:createNativeBridge()},
 localStorage:{getItem(){throw new Error("localStorage unavailable");},setItem(){throw new Error("localStorage quota exceeded");},removeItem(){}},btoa,atob,
 tfCareerPackSave:codec.tfCareerPackSave,
 tfCareerUnpackSave:codec.tfCareerUnpackSave,
 $:()=>({textContent:""}),Date,console,JSON
});
vm.runInContext(storageSource+"\n"+saveFn+"\nglobalThis.saveCareer=save;",nativeContext);
assert.equal(nativeContext.saveCareer(),true,"Android native storage must save even when WebView localStorage is unavailable.");
assert.equal(nativeStore.reads,0,
 "A verified Android write must not trigger a second full WebView read-back.");
assert(storageWriteFn.includes("Android returns OK only after AtomicFile") &&
 !storageWriteFn.includes("bridge.loadCareer"),
 "Native JavaScript storage must trust the Android byte-verification acknowledgement instead of transferring the whole save twice.");
const storedBase64=nativeStore.value;
assert.equal(typeof storedBase64,"string","Native storage must receive Base64 text only.");
const stored=codec.tfCareerNativeDecode(storedBase64);
assert(stored.startsWith("TFCAREER-LZ1:"),"Native save must write compressed content.");
assert.equal(store.size,0,"Android save must not depend on browser localStorage.");
assert.equal(codec.tfCareerUnpackSave(stored),serialized,"Stored native data must equal the exact career snapshot.");
assert.equal(nativeContext.window.TFLastSaveError,"","A successful save must clear the last error.");

// Simulate a full app process restart: new JS context, empty localStorage,
// same app-private AtomicFile value held by the native bridge.
const restartedLocalStorage=new Map();
const restartContext=vm.createContext({
 KEY:"tacticforge_career_v2",window:{TFNativeStorage:createNativeBridge()},
 localStorage:createLocalStorage(restartedLocalStorage),btoa,atob,
 tfCareerUnpackSave:codec.tfCareerUnpackSave,
 clubById:new Map([["club-1",{}]]),
 ensureClubManagerData(){},ensureWorldClubData(){},ensureLeagueScheduleState(){},
 ensureNationalCupState(){},ensureContinentalCupState(){},
 makeInitial(){return{freshCareer:true};},JSON,console
});
vm.runInContext(storageSource+"\n"+safeLoadFn+"\nglobalThis.restoreCareer=safeLoad;",restartContext);
const restarted=restartContext.restoreCareer();
assert.equal(restarted.date,"2026-08-22","A new app process must restore the saved post-match date.");
assert.equal(nativeStore.reads,1,"A cold restart must load the native career exactly once.");
assert.equal(restarted.schedule["league-a"][0].played,true,"A new app process must retain the played fixture.");
assert.equal(restarted.schedule["league-a"][0].homeGoals,2);
assert.equal(restarted.schedule["league-a"][0].awayGoals,1);
assert.equal(restartedLocalStorage.size,0,"The restart must restore from native storage, not a reused localStorage Map.");

// Browser fallback remains available when the Android bridge is not present.
const browserStore=new Map([["tacticforge_career_v2",stored]]);
const browserContext=vm.createContext({
 KEY:"tacticforge_career_v2",state,window:{},localStorage:createLocalStorage(browserStore),
 tfCareerPackSave:codec.tfCareerPackSave,tfCareerUnpackSave:codec.tfCareerUnpackSave,
 clubById:new Map([["club-1",{}]]),
 ensureClubManagerData(){},ensureWorldClubData(){},ensureLeagueScheduleState(){},
 ensureNationalCupState(){},ensureContinentalCupState(){},
 makeInitial(){return{freshCareer:true};},$ :()=>({textContent:""}),Date,console,JSON
});
vm.runInContext(storageSource+"\n"+saveFn+"\n"+safeLoadFn+"\nglobalThis.saveCareer=save;globalThis.restoreCareer=safeLoad;",browserContext);
assert.equal(browserContext.restoreCareer().date,"2026-08-22","Browser localStorage fallback must remain readable.");
assert.equal(browserContext.saveCareer(),true,"Browser-only fallback should continue to save.");
assert.equal(browserStore.get("tacticforge_career_v2"),stored,"Browser-only storage must retain exact compressed content.");

// A damaged Android primary record must not hide a valid browser backup.
const corruptedPrimaryWindow={TFNativeStorage:{
 loadCareer(){return codec.tfCareerNativeEncode("{broken-primary-save");},
 loadLegacyCareer(){return null;}
}};
const browserBackupStore=new Map([["tacticforge_career_v2",stored]]);
const browserFallbackContext=vm.createContext({
 KEY:"tacticforge_career_v2",state,window:corruptedPrimaryWindow,
 localStorage:createLocalStorage(browserBackupStore),btoa,atob,
 tfCareerNativeDecode:codec.tfCareerNativeDecode,tfCareerUnpackSave:codec.tfCareerUnpackSave,
 tfCareerStorageReadCandidates:undefined,
 clubById:new Map([["club-1",{}]]),
 ensureClubManagerData(){},ensureWorldClubData(){},ensureLeagueScheduleState(){},
 ensureNationalCupState(){},ensureContinentalCupState(){},
 makeInitial(){return{freshCareer:true};},JSON,console
});
vm.runInContext(storageSource+"\n"+safeLoadFn+"\nglobalThis.restoreCareer=safeLoad;",browserFallbackContext);
const browserFallbackCareer=browserFallbackContext.restoreCareer();
assert.equal(browserFallbackCareer.date,"2026-08-22","A broken native primary must fall back to a valid browser career.");
assert.equal(corruptedPrimaryWindow.TFCareerRestoreSource,"browser","The selected fallback source must be diagnosed.");
assert.equal(corruptedPrimaryWindow.TFCareerRestoreFailed,false,"A valid fallback must clear the restore-failed lock.");
assert.equal(corruptedPrimaryWindow.TFCareerNeedsMigrationSave,true,"A fallback career must be rewritten to the primary native store.");

// A damaged v3 primary must also fall back to the untouched native v2 copy.
const validLegacyEncoded=codec.tfCareerNativeEncode(stored);
const nativeLegacyWindow={TFNativeStorage:{
 loadCareer(){return codec.tfCareerNativeEncode("{broken-v3-primary");},
 loadLegacyCareer(){return validLegacyEncoded;}
}};
const nativeLegacyContext=vm.createContext({
 KEY:"tacticforge_career_v2",state,window:nativeLegacyWindow,
 localStorage:{getItem(){throw new Error("browser storage unavailable");}},
 btoa,atob,tfCareerNativeDecode:codec.tfCareerNativeDecode,
 tfCareerUnpackSave:codec.tfCareerUnpackSave,
 clubById:new Map([["club-1",{}]]),
 ensureClubManagerData(){},ensureWorldClubData(){},ensureLeagueScheduleState(){},
 ensureNationalCupState(){},ensureContinentalCupState(){},
 makeInitial(){return{freshCareer:true};},JSON,console
});
vm.runInContext(storageSource+"\n"+safeLoadFn+"\nglobalThis.restoreCareer=safeLoad;",nativeLegacyContext);
const nativeLegacyCareer=nativeLegacyContext.restoreCareer();
assert.equal(nativeLegacyCareer.date,"2026-08-22","A damaged v3 record must not hide a valid legacy Android copy.");
assert.equal(nativeLegacyWindow.TFCareerRestoreSource,"native-legacy","The legacy native source must be reported.");
assert.equal(nativeLegacyWindow.TFCareerRestoreFailed,false,"A valid legacy copy must unlock saving.");

// An unreadable native encoding is still an existing payload and must not unlock a destructive fresh save.
const invalidEncodingWindow={TFNativeStorage:{
 loadCareer(){return "%%not-valid-base64%%";},
 loadLegacyCareer(){return null;}
}};
const invalidEncodingContext=vm.createContext({
 KEY:"tacticforge_career_v2",state,window:invalidEncodingWindow,
 localStorage:{getItem(){return null;}},
 btoa,atob,tfCareerNativeDecode:codec.tfCareerNativeDecode,
 tfCareerUnpackSave:codec.tfCareerUnpackSave,
 clubById:new Map([["club-1",{}]]),
 ensureClubManagerData(){},ensureWorldClubData(){},ensureLeagueScheduleState(){},
 ensureNationalCupState(){},ensureContinentalCupState(){},
 makeInitial(){return{freshCareer:true};},JSON,console
});
vm.runInContext(storageSource+"\n"+safeLoadFn+"\nglobalThis.restoreCareer=safeLoad;",invalidEncodingContext);
assert.equal(invalidEncodingContext.restoreCareer().freshCareer,true,"An unreadable native payload must not be loaded.");
assert.equal(invalidEncodingWindow.TFCareerRestoreFailed,true,"A malformed native encoding must preserve the overwrite lock.");
assert.equal(invalidEncodingWindow.TFCareerRestoreStage,"native-decode","Decode errors must be reported before JSON parsing.");

// If every available copy is invalid, preserve the fail-safe write lock.
const allBrokenWindow={TFNativeStorage:{
 loadCareer(){return codec.tfCareerNativeEncode("{broken-v3");},
 loadLegacyCareer(){return codec.tfCareerNativeEncode("{broken-v2");;}
}};
const allBrokenContext=vm.createContext({
 KEY:"tacticforge_career_v2",state,window:allBrokenWindow,
 localStorage:{getItem(){return "{broken-browser";}},
 btoa,atob,tfCareerNativeDecode:codec.tfCareerNativeDecode,
 tfCareerUnpackSave:codec.tfCareerUnpackSave,
 clubById:new Map([["club-1",{}]]),
 ensureClubManagerData(){},ensureWorldClubData(){},ensureLeagueScheduleState(){},
 ensureNationalCupState(){},ensureContinentalCupState(){},
 makeInitial(){return{freshCareer:true};},JSON,console
});
vm.runInContext(storageSource+"\n"+safeLoadFn+"\nglobalThis.restoreCareer=safeLoad;",allBrokenContext);
assert.equal(allBrokenContext.restoreCareer().freshCareer,true,"All-invalid candidates must not be loaded as a career.");
assert.equal(allBrokenWindow.TFCareerRestoreFailed,true,"All-invalid candidates must continue to block destructive overwrite.");
assert.match(allBrokenWindow.TFCareerRestoreError,/native-legacy.*json-parse/,"The final restore diagnostics must identify the failing source and stage.");

// A broken Android bridge must report an explicit failure instead of claiming success.
const brokenBridge={loadCareer(){return null;},saveCareer(){return "ERR_WRITE";}};
const failingWindow={TFNativeStorage:brokenBridge};
const failingContext=vm.createContext({
 KEY:"tacticforge_career_v2",state,window:failingWindow,localStorage:createLocalStorage(new Map()),btoa,atob,
 tfCareerPackSave:codec.tfCareerPackSave,tfCareerUnpackSave:codec.tfCareerUnpackSave,
 $:()=>({textContent:""}),Date,console,JSON
});
vm.runInContext(storageSource+"\n"+saveFn+"\nglobalThis.saveCareer=save;",failingContext);
assert.equal(failingContext.saveCareer(),false,"A bridge that does not confirm the exact write must fail.");
assert.match(failingWindow.TFLastSaveError,/Android storage did not confirm/,"A broken bridge must expose a diagnostic reason.");


const backgroundSaveFunction=extractFunction(app,"tfSaveCareerOnBackground");
const backgroundHookIndex=app.indexOf("function tfSaveCareerOnBackground(reason){");
const gameApiIndex=app.indexOf("window.TFGame={");
const careerApiEndIndex=app.indexOf("careerLimit:'none'}}};",gameApiIndex);
assert(backgroundHookIndex>=0 && gameApiIndex>backgroundHookIndex && careerApiEndIndex>gameApiIndex,
  "The background-save hook must stay before the complete production TFGame API export.");
assert(app.trimEnd().endsWith("})();"),
  "The production TFGame API export must remain the final app.js block for Android integration.");

assert(app.includes('document.addEventListener("visibilitychange"'),
  "The WebView must save the career when the app becomes hidden.");
assert(app.includes('window.addEventListener("pagehide"'),
  "The WebView must save the career when its page is being hidden.");
let backgroundClock=10000,backgroundSaveCalls=0;
const backgroundContext=vm.createContext({
 window:{TFGame:{state:{managedClubId:"club-1"},save(){backgroundSaveCalls++;return true;}}},
 Date:{now(){return backgroundClock;}},
 console
});
vm.runInContext("let tfLastBackgroundSaveAt=0;\n"+backgroundSaveFunction+"\nglobalThis.runBackgroundSave=tfSaveCareerOnBackground;",backgroundContext);
assert.equal(backgroundContext.runBackgroundSave("visibilitychange"),true,
  "Backgrounding an active career must invoke the production save function.");
assert.equal(backgroundSaveCalls,1,"The first background event must save exactly once.");
assert.equal(backgroundContext.runBackgroundSave("pagehide"),true,
  "The paired pagehide event must reuse the successful save result.");
assert.equal(backgroundSaveCalls,1,"visibilitychange and pagehide must not duplicate the same save.");
backgroundClock+=1600;
assert.equal(backgroundContext.runBackgroundSave("pagehide"),true);
assert.equal(backgroundSaveCalls,2,"A later background event must save again.");

console.log("CAREER SAVE TEST PASSED:",JSON.stringify({
 originalChars:serialized.length,packedChars:stored.length,
 reductionPercent:Math.round((1-stored.length/serialized.length)*100),
 legacyFormat:"readable",postMatchDate:restarted.date,
 playedFixturePreserved:true,readAfterWrite:true,
 freshProcessRestore:true,nativeAtomicFile:true,
 localStorageNotRequired:true,browserFallback:true,brokenBridgeReported:true
}));

