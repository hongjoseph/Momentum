import type {Cat,Log} from "./offline";
import {getTier,isManual,tiers,type Session} from "./timing";

export const categories=["study","project","physical"] as const;
export const months=["January","February","March","April","May","June","July","August","September","October","November","December"];
export const keyOf=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
export const dayTotal=(l?:Log)=>categories.reduce((n,k)=>n+(l?.[k]||0),0);
export const monthKey=(year:number,index:number)=>year+"-"+String(index+1).padStart(2,"0");
export const wrappedUnlockDate=(year:number,index:number)=>new Date(year,index+1,0,12);
export function daysOfMonth(year:number,index:number){return Array.from({length:new Date(year,index+1,0).getDate()},(_,i)=>keyOf(new Date(year,index,i+1,12)))}
export const formatMinutes=(n:number)=>{const m=Math.round(n);return n>0&&n<1?Math.round(n*60)+"s":m<60?m+"m":Math.floor(m/60)+"h"+(m%60?" "+m%60+"m":"")};
export function yearlyTimedSessions(sessions:Session[],year:number,today:string){return sessions.filter(s=>!isManual(s)&&s.date.startsWith(year+"-")&&s.date<=today)}
export function rarityCounts(sessions:Session[]){return tiers.map(t=>sessions.filter(s=>!isManual(s)&&getTier(s.category,s.durationSeconds,s.completedAt).name===t.name).length)}
export function monthlyStats(year:number,index:number,logs:Record<string,Log>,sessions:Session[],today:string,first:string|null){
 const days=daysOfMonth(year,index), eligible=days.filter(d=>d<=today&&first&&d>=first);
 const values=Object.fromEntries(categories.map(k=>[k,eligible.reduce((n,d)=>n+(logs[d]?.[k]||0),0)])) as Record<Cat,number>;
 const total=categories.reduce((n,k)=>n+values[k],0);
 const active=eligible.filter(d=>dayTotal(logs[d])>0).length;
 const goalDays=eligible.filter(d=>dayTotal(logs[d])>=180).length;
 const best=eligible.reduce((best,d)=>dayTotal(logs[d])>dayTotal(logs[best])?d:best,eligible[0]||days[0]);
 const timed=sessions.filter(s=>s.date.startsWith(monthKey(year,index))&&s.date<=today&&!isManual(s));
 return {values,total,active,goalDays,average:eligible.length?total/eligible.length:0,best,bestMinutes:dayTotal(logs[best]),timed:timed.length,rarities:rarityCounts(timed),days:eligible.length};
}
export type MonthStats=ReturnType<typeof monthlyStats>;
type Archetype=Cat|"rest"|"mixed";
type Character={name:string;world:string;trait:string};
const roster:Record<Archetype,Character[]>={
 study:[
 {name:"Hermione Granger",world:"Harry Potter",trait:"relentless curiosity and time spent mastering difficult material"},
 {name:"Spencer Reid",world:"Criminal Minds",trait:"an analytical mind that keeps deepening its knowledge"},
 {name:"L",world:"Death Note",trait:"intense concentration and methodical problem-solving"},
 {name:"Shuri",world:"Black Panther",trait:"a brilliant curiosity for science and discovery"},
 {name:"Lisa Simpson",world:"The Simpsons",trait:"a love of learning and intellectual persistence"},
 {name:"Velma Dinkley",world:"Scooby-Doo",trait:"careful reasoning and a hunger for answers"},
 {name:"Rory Gilmore",world:"Gilmore Girls",trait:"dedication to reading and academic ambitions"},
 {name:"Senku Ishigami",world:"Dr. Stone",trait:"a determined pursuit of scientific understanding"},
 {name:"Sheldon Cooper",world:"The Big Bang Theory",trait:"meticulous intellectual focus"},
 {name:"Matilda Wormwood",world:"Matilda",trait:"a steady appetite for knowledge"},
 {name:"Chidi Anagonye",world:"The Good Place",trait:"patient thought and careful study"},
 {name:"Bruce Banner",world:"Marvel",trait:"an inquisitive scientific mind"}
 ],
 project:[
 {name:"Tony Stark",world:"Iron Man",trait:"ambitious building, experimentation and iteration"},
 {name:"Hiccup",world:"How to Train Your Dragon",trait:"resourceful inventions and clever engineering"},
 {name:"Miles Morales",world:"Spider-Man",trait:"creative experimentation and finding your own way"},
 {name:"Donatello",world:"Teenage Mutant Ninja Turtles",trait:"hands-on tinkering and technical problem-solving"},
 {name:"Phineas Flynn",world:"Phineas and Ferb",trait:"turning ideas into ambitious builds"},
 {name:"Hiro Hamada",world:"Big Hero 6",trait:"innovation, robotics and iterative design"},
 {name:"Wallace",world:"Wallace & Gromit",trait:"enthusiasm for making and inventing"},
 {name:"Elizabeth Harmon",world:"The Queen’s Gambit",trait:"strategic thinking and sustained practice"},
 {name:"Doc Brown",world:"Back to the Future",trait:"bold experiments and unconventional ideas"},
 {name:"Dexter",world:"Dexter’s Laboratory",trait:"a passion for hands-on experiments"},
 {name:"Q",world:"James Bond",trait:"practical ingenuity and technical craft"},
 {name:"Remy",world:"Ratatouille",trait:"patiently refining a creative craft"}
 ],
 physical:[
 {name:"Rock Lee",world:"Naruto",trait:"discipline and consistent physical training"},
 {name:"Goku",world:"Dragon Ball",trait:"a relentless drive to improve through training"},
 {name:"Rocky Balboa",world:"Rocky",trait:"grit, endurance and showing up for training"},
 {name:"Wonder Woman",world:"DC",trait:"strength, discipline and athletic determination"},
 {name:"Saitama",world:"One-Punch Man",trait:"a commitment to routine and physical practice"},
 {name:"Mulan",world:"Mulan",trait:"perseverance and developing physical skill"},
 {name:"T’Challa",world:"Black Panther",trait:"strength paired with discipline"},
 {name:"Deku",world:"My Hero Academia",trait:"steady training to build your capabilities"},
 {name:"Aang",world:"Avatar: The Last Airbender",trait:"movement, agility and dedicated practice"},
 {name:"Zoro",world:"One Piece",trait:"focused training and determination"},
 {name:"Po",world:"Kung Fu Panda",trait:"persistence and learning through movement"},
 {name:"Captain America",world:"Marvel",trait:"consistent effort and physical readiness"}
 ],
 rest:[
 {name:"Snorlax",world:"Pokémon",trait:"a quieter, recharge-focused stretch"},
 {name:"Garfield",world:"Garfield",trait:"a laid-back pace and plenty of downtime"},
 {name:"Winnie the Pooh",world:"Winnie the Pooh",trait:"a gentle pace and room for rest"},
 {name:"Shikamaru Nara",world:"Naruto",trait:"an energy-conserving approach"},
 {name:"Baloo",world:"The Jungle Book",trait:"taking things one step at a time"},
 {name:"Patrick Star",world:"SpongeBob SquarePants",trait:"an unhurried and relaxed rhythm"},
 {name:"Gudetama",world:"Sanrio",trait:"a low-energy stretch"},
 {name:"Totoro",world:"My Neighbor Totoro",trait:"quiet days and a restful pace"},
 {name:"Pumbaa",world:"The Lion King",trait:"a carefree rhythm"},
 {name:"Kronk",world:"The Emperor’s New Groove",trait:"a relaxed, easygoing approach"},
 {name:"The Dude",world:"The Big Lebowski",trait:"a slow and steady pace"},
 {name:"Homer Simpson",world:"The Simpsons",trait:"a month with a lot of downtime"}
 ],
 mixed:[
 {name:"Peter Parker",world:"Spider-Man",trait:"balancing learning, personal projects and physical effort"},
 {name:"Maki Zenin",world:"Jujutsu Kaisen",trait:"steady practice and determined self-improvement"},
 {name:"Tiana",world:"The Princess and the Frog",trait:"a broad work ethic and commitment to personal goals"},
 {name:"Korra",world:"The Legend of Korra",trait:"determination across different kinds of training"},
 {name:"Erin Brockovich",world:"Erin Brockovich",trait:"focused effort across varied responsibilities"},
 {name:"Lara Croft",world:"Tomb Raider",trait:"a versatile mix of curiosity, skill and action"},
 {name:"Samwise Gamgee",world:"The Lord of the Rings",trait:"steadfast progress across different challenges"},
 {name:"Katniss Everdeen",world:"The Hunger Games",trait:"practical skill, resourcefulness and stamina"},
 {name:"Beatrix Kiddo",world:"Kill Bill",trait:"discipline and persistence across challenges"},
 {name:"Rapunzel",world:"Tangled",trait:"curiosity and diverse creative pursuits"},
 {name:"Finn",world:"Adventure Time",trait:"energy and willingness to learn new skills"},
 {name:"Moana",world:"Moana",trait:"curiosity, determination and versatile effort"}
 ]
};
export type Wrapped={index:number;status:"inactive"|"locked"|"unlocked";stats:MonthStats;character?:Character;archetype?:Archetype;reason?:string};
export function makeWrapped(year:number,today:string,logs:Record<string,Log>,sessions:Session[],first:string|null):Wrapped[]{
 const used=new Set<string>();
 return months.map((_,index)=>{
  const stats=monthlyStats(year,index,logs,sessions,today,first), key=monthKey(year,index);
  const status=today<keyOf(wrappedUnlockDate(year,index))?"locked":!first||key<first.slice(0,7)?"inactive":"unlocked";
  if(status!=="unlocked")return {index,status,stats};
  const sorted=[...categories].sort((a,b)=>stats.values[b]-stats.values[a]);
  const dominant=sorted[0], share=stats.total?stats.values[dominant]/stats.total:0;
  const archetype:Archetype=stats.average<25?"rest":share>=.48?dominant:"mixed";
  const pool=roster[archetype];const character=pool.find(c=>!used.has(c.name))!;
  used.add(character.name);
  const reason=archetype==="rest"?"Recorded productivity averaged "+formatMinutes(stats.average)+" per tracked calendar day.":archetype==="mixed"?"Your time was spread across different activities.":Math.round(share*100)+"% of your productive time was spent on "+({study:"study",project:"personal projects",physical:"physical exercise"}[dominant])+".";
  return {index,status,stats,character,archetype,reason}
 });
}
