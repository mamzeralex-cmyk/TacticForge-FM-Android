"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const path=process.argv[2]||"diagnostics/recovered-2.5.1/assets/tf-rankings.js",src=fs.readFileSync(path,"utf8");
const clubs=[{id:"a",name:"North",leagueId:"L"},{id:"b",name:"South",leagueId:"L"},{id:"c",name:"East",leagueId:"L"}];
const state={clubs,leagues:[{id:"L",name:"Premier"}],managedClubId:"c",managers:{
a:{name:"Top",ability:91,experience:25,styleName:"Press"},b:{name:"Mid",ability:72,experience:12},c:{name:"AI",ability:60,experience:4}},
standings:{L:{a:{played:10,pts:27,gf:24,ga:5},b:{played:10,pts:15,gf:15,ga:14},c:{played:10,pts:3,gf:5,ga:25}}},
players:[{id:"young",name:"Young Prospect",clubId:"a",ca:100,pa:195,primaryPosition:"ST",group:"FW",age:17},{id:"best",name:"Best Player",clubId:"b",ca:170,pa:176,primaryPosition:"CM",group:"MF",age:28},{id:"retired",name:"Retired",clubId:"c",ca:190,pa:190,retired:true}],
managerProfile:{id:"user",firstName:"Alex",lastName:"Manager",qualification:"Pro License",experience:"Более 15 лет",philosophy:"Attack"}};
const ctx={window:{TFGame:{state}},document:{querySelector:()=>null,getElementById:()=>null},Map,Math,Number,String,Array,Object,isFinite};
vm.createContext(ctx);vm.runInContext(src,ctx);const api=ctx.window.TFRankings;assert(api);
const mr=api.buildManagerRanking(state);assert.equal(mr.length,3);assert.equal(mr[0].clubId,"a");assert(mr[0].rating>mr[1].rating);assert.equal(mr.find(x=>x.isUser).name,"Alex Manager");
const pr=api.buildPlayerRanking(state);assert.equal(pr.length,2);assert.equal(pr[0].id,"best");assert.equal(pr[0].rating,85);assert.equal(pr[1].rating,50);assert.equal(api.playerCurrentAbility({ca:100,pa:200}),100);
console.log("WORLD RANKINGS TEST PASSED");
