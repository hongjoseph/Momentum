"use client";
import {useEffect,useLayoutEffect,useState} from "react";
import {Check,Sun,Moon,Settings2,Activity,Cloud} from "lucide-react";
export const themes=[
 {id:"default",name:"Momentum",description:"The original emerald dashboard"},
 {id:"field",name:"Field Notes",description:"Ruled paper and handwritten journal"},
 {id:"pit",name:"Pit Lane",description:"Sharp racing telemetry"},
 {id:"orbit",name:"Observatory",description:"Celestial charts and orbital instruments"},
 {id:"ledger",name:"Daily Ledger",description:"Classic newspaper typography"},
 {id:"moss",name:"Moss & Stone",description:"Soft organic shapes and forest tones"},
 {id:"play",name:"Playground",description:"Playful retro colour and bold outlines"},
] as const;
type Theme=typeof themes[number]["id"];
type Mode="light"|"dark";
export type Appearance={theme:Theme;mode:Mode};
const key="momentum-appearance";
const defaultAppearance:Appearance={theme:"default",mode:"light"};
function readAppearance():Appearance {
 try{const a=JSON.parse(localStorage.getItem(key)||"null");if(themes.some(t=>t.id===a?.theme)&&(a.mode==="light"||a.mode==="dark"))return a}catch{}
 return defaultAppearance;
}
function applyAppearance(a:Appearance){
 document.documentElement.dataset.theme=a.theme;document.documentElement.dataset.mode=a.mode;
 const bg=getComputedStyle(document.documentElement).getPropertyValue("--side").trim();
 document.querySelector('meta[name="theme-color"]')?.setAttribute("content",bg||"#152d2e");
}
export function useAppearance(){
 const [appearance,setAppearance]=useState<Appearance>(defaultAppearance);
 // Restore the palette before the first hydrated page is painted, not in a later passive effect.
 useLayoutEffect(()=>{const a=readAppearance();applyAppearance(a);setAppearance(a)},[]);
 useEffect(()=>{const sync=(e:StorageEvent)=>{if(e.key===key){const a=readAppearance();applyAppearance(a);setAppearance(a)}};window.addEventListener("storage",sync);return()=>window.removeEventListener("storage",sync)},[]);
 const change=(a:Appearance)=>{applyAppearance(a);setAppearance(a);try{localStorage.setItem(key,JSON.stringify(a))}catch{}};
 return [appearance,change] as const;
}

export function ThemeSettings({appearance,onChange,email,syncLabel,offline}:{appearance:Appearance;onChange:(a:Appearance)=>void;email:string|null;syncLabel:string;offline:boolean}){
 return <section className="appearance-settings">
 <div className="card account-settings"><div className="account-settings-icon"><Cloud size={23}/></div><div><h2>ChatGPT account</h2><strong className="account-email">{email||"Not signed in"}</strong><small>{offline&&email?"Last synced account · Offline":syncLabel}</small></div></div>
 <div className="card settings-mode"><div><h2><Settings2 size={21}/> Appearance</h2></div><div className="mode-switch" aria-label="Colorway">{(["light","dark"] as const).map(mode=><button type="button" key={mode} aria-pressed={appearance.mode===mode} onClick={()=>onChange({...appearance,mode})}>{mode==="light"?<Sun size={17}/>:<Moon size={17}/>} {mode==="light"?"Light":"Dark"}</button>)}</div></div>
 <div className="settings-heading"><h2>App theme</h2></div>
 <div className="theme-grid">{themes.map(t=><button type="button" key={t.id} className="theme-choice" aria-pressed={appearance.theme===t.id} onClick={()=>onChange({...appearance,theme:t.id})}>
 <div className="theme-sample" data-theme={t.id} data-mode={appearance.mode}><div className="sample-side"><Activity size={16}/><i/><i/><i/></div><div className="sample-main"><b>{t.name}</b><div className="sample-hero"><span>3h 25m</span><i>114%</i></div><div className="sample-chart">{[35,70,50,90,62,85,45].map((v,i)=><i key={i} style={{height:v+"%"}}/>)}</div></div></div>
 <div className="theme-details"><div><strong>{t.name}</strong><small>{t.description}</small></div>{appearance.theme===t.id&&<span className="theme-selected"><Check size={18}/></span>}</div></button>)}</div>
 <p className="settings-foot">Appearance is remembered on this device.</p></section>
}
