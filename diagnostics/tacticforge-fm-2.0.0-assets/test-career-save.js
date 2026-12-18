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

const codecNames=["tfCareerCompressText","tfCareerDecompressText","tfCareerPackSave","tfCareerUnpackSave"];
const codecSource='const TF_CAREER_SAVE_PREFIX="TFCAREER-LZ1:";\n'+
 codecNames.map(name=>extractFunction(app,name)).join("\n")+
 '\nglobalThis.codec={tfCareerPackSave,tfCareerUnpackSave,tfCareerCompressText,tfCareerDecompressText};';
const codecContext=vm.createContext({Map,String,Math,Error});
vm.runInContext(codecSource,codecContext);
const codec=codecContext.codec;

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
assert.equal(codec.tfCareerUnpackSave(packed),serialized,"Compressed save data must round-trip exactly.");
assert.equal(codec.tfCareerUnpackSave(serialized),serialized,"Legacy uncompressed saves must remain readable.");
const restored=JSON.parse(codec.tfCareerUnpackSave(packed));
assert.equal(restored.date,"2026-08-22","Restoring a career must keep the post-match day.");
assert.equal(restored.schedule["league-a"][0].played,true,"Restoring a career must retain the played Sunderland fixture.");
assert.equal(restored.schedule["league-a"][0].homeGoals,2);
assert.equal(restored.schedule["league-a"][0].awayGoals,1);

const saveFn=extractFunction(app,"save");
const store=new Map();
const localStorage={
 getItem(key){return store.has(key)?store.get(key):null;},
 setItem(key,value){store.set(key,String(value));}
};
const saveContext=vm.createContext({
 KEY:"tacticforge_career_v2",state,localStorage,
 tfCareerPackSave:codec.tfCareerPackSave,
 tfCareerUnpackSave:codec.tfCareerUnpackSave,
 $:()=>({textContent:""}),Date,console,JSON
});
vm.runInContext(saveFn+"\nglobalThis.saveCareer=save;",saveContext);
assert.equal(saveContext.saveCareer(),true,"Production save() must confirm a verified write.");
const stored=store.get("tacticforge_career_v2");
assert(stored.startsWith("TFCAREER-LZ1:"),"Production save() must write compressed content.");
assert.equal(codec.tfCareerUnpackSave(stored),serialized,"Stored bytes must equal the exact career snapshot.");
const restoredOnNextLaunch=JSON.parse(codec.tfCareerUnpackSave(store.get("tacticforge_career_v2")));
assert.equal(restoredOnNextLaunch.date,"2026-08-22");
assert.equal(restoredOnNextLaunch.schedule["league-a"][0].played,true);

const failingContext=vm.createContext({
 KEY:"tacticforge_career_v2",state,
 localStorage:{setItem(){throw new Error("quota exceeded");},getItem(){return null;}},
 tfCareerPackSave:codec.tfCareerPackSave,tfCareerUnpackSave:codec.tfCareerUnpackSave,
 $:()=>({textContent:""}),Date,console,JSON
});
vm.runInContext(saveFn+"\nglobalThis.saveCareer=save;",failingContext);
assert.equal(failingContext.saveCareer(),false,"Storage errors must be reported as a failed save, never a false success.");

console.log("CAREER SAVE TEST PASSED:",JSON.stringify({
 originalChars:serialized.length,packedChars:stored.length,
 reductionPercent:Math.round((1-stored.length/serialized.length)*100),
 legacyFormat:"readable",postMatchDate:restoredOnNextLaunch.date,
 playedFixturePreserved:true,readAfterWrite:true,quotaErrorReported:true
}));
