import fs from 'node:fs';
import path from 'node:path';
const files=['questions.json','quizmind-plus.json','filmpaspoorten.json','fotozoom.json','muziekpaspoorten.json','audiofragmenten.json','kunst-geschiedenis.json','aardrijkskunde-beelden.json','songteksten.json','dubbelportretten.json','lijstjes-extra.json','seriepaspoorten.json'];
const bank=files.flatMap(file=>{const data=JSON.parse(fs.readFileSync(file,'utf8'));if(data.schemaVersion!==1||!Array.isArray(data.questions))throw Error(file+': invalid schema');return data.questions});
const errors=[], ids=new Set(), links=new Set();
for(const q of bank){
 if(!q.id||!q.question?.trim()||!q.answer?.trim())errors.push('Missing question/answer/id: '+q.id);
 if(ids.has(q.id))errors.push('Duplicate ID: '+q.id);ids.add(q.id);
 for(const key of ['imageUrl','hintImageUrl','answerImageUrl','audioUrl'])if(q[key])links.add(q[key]);
 if(q.youtubeId&&!/^[\w-]{11}$/.test(q.youtubeId))errors.push('Invalid YouTube ID: '+q.id);
 if((q.youtubeId||q.audioUrl||q.audioSynth)&&(!(q.audioLength>0)||q.audioStart<0))errors.push('Invalid audio timing: '+q.id);
 if(q.rankedAnswers?.length&&new Set(q.rankedAnswers.map(x=>x.rank)).size!==q.rankedAnswers.length)errors.push('Duplicate list ranks: '+q.id);
}
let local=0,embedded=0,external=0;
for(const link of links){
 if(link.startsWith('data:')){embedded++;continue}
 if(/^https?:\/\//i.test(link)){external++;try{new URL(link)}catch{errors.push('Malformed URL: '+link)}continue}
 local++;const target=path.resolve(decodeURIComponent(link.split(/[?#]/)[0]));
 if(!fs.existsSync(target)||!fs.statSync(target).isFile()||fs.statSync(target).size===0)errors.push('Missing media: '+link);
}
const html=fs.readFileSync('index.html','utf8');
for(const file of ['index.html','presentatie.html'])for(const m of fs.readFileSync(file,'utf8').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new Function(m[1]);
const lists=bank.filter(q=>q.type==='Lijstjes'&&q.rankedAnswers?.length>=50);
const matcher=html.slice(html.indexOf('const listAliases='),html.indexOf('let listSelectedTeam='));
const results=new Function('bank',matcher+'return bank.flatMap(q=>listEntries(q).filter(e=>listMatch(e.answer,listEntries(q)).kind!=="match").map(e=>q.id+": "+e.answer));')(lists);
errors.push(...results);
console.log(JSON.stringify({questions:bank.length,uniqueIds:ids.size,localMedia:local,embeddedMedia:embedded,externalMedia:external,youtubeIds:bank.filter(q=>q.youtubeId).length,largeLists:lists.length,listAnswers:lists.reduce((n,q)=>n+q.rankedAnswers.length,0),errors},null,2));
if(errors.length)process.exitCode=1;
