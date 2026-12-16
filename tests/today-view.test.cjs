const test = require("node:test"), assert = require("node:assert/strict");
const {nextEvent,selectAttention,podcastLinks,validDate} = require("../today-view");
const today="2026-12-16", now=Date.parse(today+"T12:00:00Z");
test("only confirmed, valid forthcoming local or fresh Google events",()=>{
 const local={id:"local",name:"Release",date:"2026-12-17",status:"Confirmed"};
 const google={id:"google",name:"Shoot",source:"google",date:today,status:"confirmed",start:today+"T14:00:00Z",end:today+"T15:00:00Z",syncStatus:"connected",lastSuccessAt:today+"T11:56:00Z"};
 assert.equal(nextEvent([{...local,id:"planned",status:"Planned",date:today},local,{...google,lastSuccessAt:today+"T10:00:00Z"}],today,now).id,"local");
 assert.equal(nextEvent([local,google],today,now).id,"google");
 assert.equal(nextEvent([{...local,date:"2026-12-14"},{...google,end:today+"T11:59:00Z"},{...google,status:"tentative"},{...local,date:"2026-02-30"}],today,now),undefined);
});
test("attention filters share the same row set as counts",()=>{
 const due={id:"due",dueDate:"2026-12-19"}, overdue={id:"old",dueDate:"2026-12-15"}, late={id:"late",dueDate:"2026-12-23",status:"Blocked"}, needs={id:"dec",status:"Needs Approval"};
 const input={actions:[due,overdue,late,needs],decisions:[needs],opportunities:[{id:"p",blocker:"Awaiting date"}],today,end:"2026-12-22"};
 assert.deepEqual(selectAttention({...input,filter:"due"}).map(x=>x.item.id),["due"]);
 assert.deepEqual(selectAttention({...input,filter:"decision"}).map(x=>x.item.id),["dec"]);
 assert.deepEqual(selectAttention({...input,filter:"blocked"}).map(x=>x.kind+":"+x.item.id),["action:late","opportunity:p"]);
 assert.equal(validDate("2026-02-30"),"");
});
test("only allowlisted platform links from the authorized Bobby notes",()=>{
const notes="Bobby Outside Podcast • Listening links\nPocket Casts: https://pca.st/a\nAmazon Music: https://music.amazon.com/podcasts/a\nCastbox: https://castbox.fm.evil.test/a\niHeartRadio: https://user@www.iheart.com/a";
assert.deepEqual(podcastLinks({name:"Bobby Outside",notes}).map(x=>x.label),["Pocket Casts","Amazon Music"]);
assert.deepEqual(podcastLinks({name:"Other",notes}),[]);
});
