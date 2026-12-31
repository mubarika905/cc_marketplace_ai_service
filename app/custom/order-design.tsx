"use client";

import {useEffect,useState} from "react";
import {OrderViews} from "./builder";
import {pieces,type Piece,colorName,designSchema,teamSchema,type Design,type TeamMember} from "@/lib/hoodie";
import "./order-design.css";

function Color({hex}:{hex:string}) {
  return <span className="orderInk"><i style={{backgroundColor:hex}}/>{colorName(hex)} · {hex.toUpperCase()}</span>;
}

export default function OrderDesign({id,api}:{id:string;api:(body:Record<string,unknown>)=>Promise<unknown>}) {
  const [design,setDesign]=useState<Design>();
  const [team,setTeam]=useState<TeamMember[]>([]);
  const [teamPlacement,setTeamPlacement]=useState("Back");
  const [error,setError]=useState(false);
  const [attempt,retry]=useState(0);
  const [request]=useState(()=>api);
  useEffect(()=>{
    let current=true;
    request({action:"orderDesign",id}).then(result=>{
      const parsed=designSchema.parse((result as {design:unknown}).design);
      if(current){setDesign(parsed);setTeam(teamSchema.parse((result as {team?:unknown}).team ?? []));setTeamPlacement((result as {teamPlacement?:string}).teamPlacement || "Back");}
    }).catch(()=>{if(current)setError(true)});
    return ()=>{current=false};
  },[id,attempt,request]);
  if(error)return <div role="alert">Could not load the saved design. <button type="button" onClick={()=>{setError(false);retry(n=>n+1)}}>Retry</button></div>;
  if(!design)return <p>Loading saved design…</p>;
  return <section className="orderDesign" aria-label="Saved fleece design">
    {design.garment==="Tracksuit" && <strong>Custom fleece tracksuit</strong>}
    {pieces(design).map(piece=><SavedPiece key={piece.garment} design={piece}/>)}
    {!!team.length && <div className="orderTeam"><strong>Team roster ({team.length}) · {teamPlacement} placement</strong>
      {team.map((member,index)=><div key={index}>{index+1}. {member.name || "—"} · #{member.number || "—"} · Size {member.size}</div>)}
    </div>}
  </section>;
}

function SavedPiece({design}:{design:Piece}){
  const {garment,finish,pocket,colors,art}=design;
  const pants=!("Body" in colors);
  return <section>
    <strong>Custom {garment==="Zip jacket"?"jacket":garment==="Fleece shirt"?"fleece shirt":garment.endsWith(" shorts")?"fleece shorts":pants?"fleece pants":"hoodie"}</strong>
    <div>{garment} · {finish}{!pants && garment!=="Zip jacket" && garment!=="Fleece shirt" && (pocket?" · Kangaroo pocket":" · No pocket")}</div>
    <OrderViews design={design}/>
    <strong>Fabric and trim</strong>
    {Object.entries(colors).map(([part,hex])=>{
      if((garment==="Half zipper"||garment==="Zip jacket"||garment==="Fleece shirt"))part=part.replace("Hood","Collar");
      if((part==="Drawstring"&&(garment==="Half zipper"||garment==="Zip jacket"||garment==="Fleece shirt"))||(part==="Zipper"&&(garment==="Pullover"||garment==="Fleece shirt"))||(part==="Kangaroo pocket"&&!pocket))return null;
      return <div className="orderFabric" key={part}>{part}<Color hex={hex}/></div>
    })}
    <strong>Artwork ({art.length})</strong>
    {art.map((a,index)=><div className="orderArt" key={a.id}>
      <b>{index+1}. {a.view}{a.view==="Left"||a.view==="Right"?pants?" side":" sleeve":""} · {a.kind==="text"?"Text":"Logo"} · {a.decoration}</b>
      {a.kind==="text"?<><div>{a.value}</div><Color hex={a.color}/></>:<img src={a.value} alt={a.view+" logo "+(index+1)}/>}
      <div>Size {Math.round(a.size*100)}% · Rotation {a.rotation}° · X {a.x.toFixed(2)} · Y {a.y.toFixed(2)}</div>
    </div>)}
  </section>;
}
