import {useId} from "react";
import {ArtLayer,type Artwork,type View} from "../artwork";

export function shortsColors(style?:string){
  const gray=style==="Drawcord shorts";
  const base=gray?"#bcbdbc":"#234e41";
  return {"Left leg":base,"Right leg":base,Waistband:base,"Pocket trim":base,Drawstring:gray?"#f7f4ea":"#18392f"};
}

type Props={
  view:View; curved:boolean; colors:Record<string,string>; finish:string;
  previews:Artwork[]; active?:Artwork;
};

export function ShortsDrawing({view,curved,colors,finish,previews,active}:Props){
  const id=useId().replace(/[^a-zA-Z0-9_-]/g,"")+"-shorts-";
  const paint=(key:string|number)=>"url(#"+id+key+")";
  const side=view==="Left"||view==="Right";
  const width=side?46:85;
  const top=curved?68:48;
  const waist=top+26;
  const hem=curved?218:244;
  // Keep paths in canvas coordinates for pointer hit testing.
  const outline=side
    ? curved?"M-46 94Q-62 143-61 208Q-43 224 0 217Q37 226 61 208Q60 146 46 94Z"
      :"M-46 74Q-59 120-61 241Q0 250 61 241Q62 132 46 74Z"
    : curved?"M0 94H85Q105 137 112 205Q91 224 8 218L0 157Z"
      :"M0 74H85Q102 116 108 241Q62 251 9 244L0 162Z";
  const legs=side?[{direction:1,part:view+" leg"}]:[1,-1].map(direction=>({
    direction,part:(view==="Front")===(direction===1)?"Left leg":"Right leg"
  }));
  const pocket=side
    ? curved?"M-35 94Q-40 132 0 143":"M-33 74Q-27 103 0 134"
    : curved?"M43 94Q48 132 99 138":"M59 74Q71 111 99 134";
  return <>
    <defs>
      <linearGradient id={id+"light"}>
        {["#0003","#ffffff15","#0001","#fff0","#ffffff1c","#0003"].map((color,i)=>
          <stop key={i} offset={i/5} stopColor={color}/>)}
      </linearGradient>
      <pattern id={id+"rib"} width="4" height="8" patternUnits="userSpaceOnUse">
        <path stroke="#0003" d="M1 0V8"/><path stroke="#fff3" d="M2 0V8"/>
      </pattern>
      <pattern id={id+"nap"} width="6" height="6" patternUnits="userSpaceOnUse">
        <path stroke="#ffffff38" fill="none" strokeWidth=".8" d={finish==="Sherpa fleece"?"M0 3Q1 0 3 2T6 3":"M0 2l2-1m1 4 3-2"}/>
      </pattern>
      {legs.map(({direction})=><clipPath id={id+direction} key={direction}>
        <path transform={"scale("+direction+" 1)"} d={outline}/>
      </clipPath>)}
    </defs>
    <g stroke="#191c1b" strokeWidth="1.3" fill="none" strokeLinejoin="round">
      {legs.map(({direction,part})=><g key={part} transform={"scale("+direction+" 1)"}>
        <path data-panel={part} fill={colors[part]} d={outline}/>
        <path d={outline} fill={paint("light")} stroke="none"/>
        {(curved||finish!=="Smooth fleece")&&<path d={outline} fill={paint("nap")} opacity={finish==="Smooth fleece"?.32:1} stroke="none"/>}
        <g opacity=".42" strokeWidth=".85">
          <path d={side?"M0 "+waist+"V"+(hem-1):curved?"M82 94Q101 139 108 208":"M81 74Q98 117 104 242"}/>
          <path strokeDasharray="2 1" d={side
            ? curved?"M-61 201Q-43 217 0 210Q37 219 61 201":"M-61 234Q0 243 61 234"
            : curved?"M7 211Q91 217 111 198":"M9 237Q62 244 108 234"}/>
          <path transform={"translate(0 "+waist+")"} d={side?"M-24 0L-31 24M22 0L28 22":"M18 0L15 30M32 0L39 20M70 0L73 13"}/>
        </g>
        {view!=="Back" && <g transform={view==="Right"?"scale(-1 1)":undefined}>
          <path d={pocket} strokeWidth="7"/>
          <path d={pocket} stroke={colors["Pocket trim"]} strokeWidth="5"/>
          <path d={pocket} stroke="#ffffff65" strokeDasharray="2 1" strokeWidth=".8"/>
        </g>}
      </g>)}
      <rect x={-width} y={top} width={2*width} height="26" rx="4" fill={colors.Waistband}/>
      <rect x={-width} y={top} width={2*width} height="26" rx="4" fill={paint("rib")}/>
      {[5,21].map(y=><path key={y} d={"M"+(-width)+" "+(top+y)+"h"+2*width} strokeWidth=".75" opacity=".5"/>)}
      {view==="Front" && <g transform={"translate(0 "+(top+13)+")"}>
        {[-1,1].map(n=>{
          const cord=n===1?"M8 0Q0 22 13 51":"M8 0Q15 20 6 61";
          return <g key={n} transform={"scale("+n+" 1)"}>
            <circle cx="8" cy="0" r="4" fill="#adaea9"/>
            <path d={cord} strokeWidth="5" strokeLinecap="round"/>
            <path d={cord} stroke={colors.Drawstring} strokeWidth="3.5" strokeLinecap="round"/>
            <path d={cord} stroke="#bbbcb6" strokeDasharray="0 1" strokeWidth="3" opacity=".25"/>
            <path d={n===1?"M12 48l2 6":"M7 58l-2 6"} stroke="#a5a6a0" strokeWidth="4"/>
          </g>
        })}
      </g>}
    </g>
    {previews.map(item=><g key={item.id} clipPath={paint(side||item.x>=0?1:-1)}>
      <ArtLayer item={item} active={active}/>
    </g>)}
  </>;
}
