import {useId} from "react";
import {ArtLayer,type Artwork,type View} from "../artwork";

export function pantsColors(style?:string):Record<string,string>{
  const cargo=style==="Cargo joggers";
  const base=cargo?"#28292b":"#553d35";
  const colors={"Left leg":base,"Right leg":base,Waistband:base,Drawstring:base};
  return cargo?{...colors,"Cargo pockets":base,Cuffs:base}:colors;
}

export function PantsDrawing({view,cargo,track=false,colors,finish,previews,active}:{
  view:View;cargo:boolean;track?:boolean;colors:Record<string,string>;finish:string;previews:Artwork[];active?:Artwork
}){
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,"")+"-";
  const side=view==="Left"||view==="Right";
  const w=side?33:59;
  const leg=side
    ? cargo?"M-33 24Q-46 55-39 96L-29 176Q-31 182-27 190L-21 248Q-25 255-18 263H19Q25 257 22 251L33 180Q38 174 34 166Q48 72 33 24Z"
      :"M-33 24Q-45 50-41 88L-37 281Q0 286 40 281L39 119Q44 59 33 24Z"
    : cargo?"M0 24H59Q73 57 71 101L69 162Q73 170 68 179L61 247Q65 254 58 263H19Q12 257 16 250L10 187Q5 181 8 173L0 91Z"
      :"M0 24H59Q73 65 71 106L78 281Q43 287 10 281L0 91Z";
  const legs=side?[{scale:1,part:view+" leg"}]:[1,-1].map(scale=>({
    scale,part:(view==="Front")===(scale===1)?"Left leg":"Right leg"
  }));
  const url=(name:string)=>"url(#"+id+name+")";
  return <>
    <defs>
      <linearGradient id={id+"fold"} x2="100%" y2="0%">
        {["#0004","#fff1","#0001","#fff0","#fff2","#0004"].map((c,i)=>
          <stop key={i} offset={i/5} stopColor={c}/>)}
      </linearGradient>
      <pattern id={id+"rib"} width="3" height="8" patternUnits="userSpaceOnUse">
        <path d="M1 0V8" stroke="#0003"/><path d="M2 0V8" stroke="#fff2"/>
      </pattern>
      <pattern id={id+"nap"} width="5" height="5" patternUnits="userSpaceOnUse">
        <path d={finish==="Sherpa fleece"?"M0 3Q1 0 3 2T5 3":"M0 3l2-2m1 4 2-2"} stroke="#ffffff30" fill="none" strokeWidth=".8"/>
      </pattern>
      {legs.map(({scale})=><clipPath key={scale} id={id+scale}>
        <path transform={"scale("+scale+" 1)"} d={leg}/>
      </clipPath>)}
    </defs>
    <g stroke="#181716" strokeWidth="1.25" strokeLinejoin="round" fill="none">
      {legs.map(({scale,part})=><g key={part} transform={"scale("+scale+" 1)"}>
        <path data-panel={part} fill={colors[part]} d={leg}/>
        <path fill={url("fold")} d={leg} stroke="none"/>
        {finish!=="Smooth fleece" && <path fill={url("nap")} d={leg} stroke="none"/>}
        <g stroke="#ffffff50" strokeWidth=".8">
          <path d={side?"M0 25Q4 100 0 180V260":cargo?"M57 25Q71 74 66 160L56 262":"M56 25Q69 68 68 110L74 281"}/>
          <path d={side?"M-22 26L-29 53M20 26L26 45":"M13 26L10 49M32 26L39 42M48 26L45 38"}/>
        </g>
        {view==="Front" && <path d="M37 26Q45 48 69 64M34 26Q43 51 69 68"/>}
        {view==="Back" && <path d="M14 51L57 48L59 81L39 88L16 84ZM15 56L57 53"/>}
        {side && <path d={view==="Left"?"M-23 25Q-23 48 0 65":"M23 25Q23 48 0 65"}/>}
        {cargo ? <>
          {!track && <g transform={side?"translate(-24 98)":"translate(48 98) scale(.52 1)"} fill={colors["Cargo pockets"]}>
            <path d="M0 2H48V50L43 55H5L0 50Z"/>
            <path d="M20 15V53M28 15V53M3 48H45" stroke="#0006"/>
            <path d="M-1 0H49V14L24 19L-1 14Z"/>
            <circle cx="24" cy="11" r="2" fill="#222"/>
          </g>}
          <g transform={side?"translate(-19 262)":"translate(19 262)"}>
            <path d="M0 0H39L37 21Q20 24 2 21Z" fill={colors.Cuffs}/>
            <path d="M0 0H39L37 21Q20 24 2 21Z" fill={url("rib")}/>
          </g>
        </> : <path strokeDasharray="2 1" d={side?"M-37 275Q0 280 40 275":"M10 275Q44 281 78 275"}/>}
      </g>)}
      <rect x={-w} y="4" width={2*w} height="21" rx="3" fill={colors.Waistband}/>
      <rect x={-w} y="4" width={2*w} height="21" rx="3" fill={url("rib")}/>
      {view==="Front" && [-1,1].map(n=><g key={n} transform={"scale("+n+" 1)"}>
        <circle cx="6" cy="15" r="3" fill="#aaa"/>
        <path d={n===1?"M6 15Q1 31 10 56":"M6 15Q10 28 5 64"} strokeWidth="4" strokeLinecap="round"/>
        <path d={n===1?"M6 15Q1 31 10 56":"M6 15Q10 28 5 64"} stroke={colors.Drawstring} strokeWidth="2.5"/>
      </g>)}
    </g>
    {previews.map(item=><g key={item.id} clipPath={url(String(side||item.x>=0?1:-1))}>
      <ArtLayer item={item} active={active}/>
    </g>)}
  </>;
}
