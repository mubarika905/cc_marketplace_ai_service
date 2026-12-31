"use client";
import {useEffect,useState} from "react";
import {pieces,type Piece,editors,editorFor,colorName,teamCart,type Draft} from "@/lib/hoodie";
import {OrderViews} from "./builder";
import {textContrast} from "@/lib/design-contrast";

export const money=(cents:number)=>"$"+(cents/100).toFixed(2);
type Quote={due:number;shipping:number;discount:number};
function Swatch({hex}:{hex:string}){
  return <span className="designSwatch"><i style={{backgroundColor:hex}}/>{colorName(hex)} <small>{hex.toUpperCase()}</small></span>;
}
async function requestOrder(draft:Draft,total?:number,email?:string){
  const cart=draft.team?.length ? teamCart(draft.team,draft.slug) : [{slug:draft.slug,size:draft.size,qty:1}];
  const response=await fetch("/api/checkout/",{
    method:"POST",headers:{"Content-Type":"application/json","x-custom-design":"1"},
    body:JSON.stringify({cart,design:draft.design,team:draft.team,teamPlacement:draft.teamPlacement,
      quote:total===undefined,expectedTotal:total,email})
  });
  const data=await response.json().catch(()=>null);
  if(!response.ok || !data)throw Error(data?.error || (response.status===409?"The total changed. Refresh to review it.":"Checkout is unavailable. Please try again."));
  return data;
}
export default function Review({draft,name,live}:{draft:Draft;name:string;live:boolean}){

  const editor=editors[editorFor(draft.slug,draft.category)];

  const [quote,setQuote]=useState<Quote>();
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const [approved,setApproved]=useState(false);
  const [shareUrl,setShareUrl]=useState("");
  const [shareError,setShareError]=useState("");
  const [code,setCode]=useState("");
  useEffect(()=>{
    let current=true;
    requestOrder(draft).then(data=>{if(current)setQuote(data)}).catch(e=>{if(current)setError(e.message)});
    return ()=>{current=false};
  },[draft]);
  if(code)return <div className="hoodieOptions"><b>Demo order received</b>{code}<a href={editor.path}>Start another design</a></div>;
  return <form className="hoodieOptions designReview" onSubmit={async e=>{
    e.preventDefault();
    if(!quote || busy || !approved)return;
    const email=String(new FormData(e.currentTarget).get("email")||"");
    setBusy(true);setError("");
    try{
      const data=await requestOrder(draft,quote.due,email);
      if(data.url){window.location.assign(data.url);return}
      if(!data.code)throw Error("Could not confirm your order.");
      setCode(data.code);sessionStorage.removeItem(editor.key);
    }catch(e){setError(e instanceof Error?e.message:"Checkout failed.");setBusy(false)}
  }}>
    <b>Checkout</b>
    <div>{name} · {draft.team?.length ? `${draft.team.length} team items` : `Size ${draft.size} · Qty 1`}</div>
    {pieces(draft.design).map(piece=><PieceReview key={piece.garment} piece={piece}/>)}
    <strong>Final design preview</strong>
    {pieces(draft.design).map((piece,index)=>{
      const member=index===0?draft.team?.[0]:undefined;
      const y="Body" in piece.colors ? 137 : piece.garment.includes("shorts") ? 150 : 105;
      const sample=member ? { ...piece, art:[...piece.art,
        ...(member.name?[{id:-1,kind:"text" as const,value:member.name,color:"#111111",view:draft.teamPlacement,x:0,y,size:.28,rotation:0,decoration:"Print" as const}]:[]),
        ...(member.number?[{id:-2,kind:"text" as const,value:member.number,color:"#111111",view:draft.teamPlacement,x:0,y:y+30,size:.32,rotation:0,decoration:"Print" as const}]:[]),
      ] } as Piece : piece;
      return <OrderViews key={piece.garment} design={sample}/>;
    })}
    {!!draft.team?.length && <small>Preview shows the first team member at the selected {draft.teamPlacement.toLowerCase()} placement. Review every name, number and size below.</small>}
    {!!draft.team?.length && <div className="teamReview"><strong>Team names, numbers and sizes · {draft.teamPlacement}</strong>
      {draft.team.map((member,index)=><div key={index}>{index+1}. {member.name || "—"} · #{member.number || "—"} · {member.size}</div>)}
    </div>}
    <a href={(editor.path)+"?edit=1"}>Edit design or size</a>
    <div className="shareDesign">
      <button type="button" onClick={async()=>{
        setShareError("");
        try {
          const response=await fetch("/api/designs/",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...draft,team:undefined})});
          const data=await response.json();
          if(!response.ok)throw Error(data.error || "Could not save the share link.");
          const link=new URL(`/custom/${encodeURIComponent(draft.slug)}/?share=${data.id}`,location.origin).href;
          setShareUrl(link);
          await navigator.clipboard?.writeText(link).catch(()=>{});
        } catch(e) { setShareError(e instanceof Error?e.message:"Could not save the share link."); }
      }}>Save and share design</button>
      {shareUrl && <label>Share link<input readOnly value={shareUrl} onFocus={e=>e.target.select()}/></label>}
      <small>Link expires in 30 days. Team names and numbers are excluded.</small>
      {shareError && <span role="alert">{shareError}</span>}
    </div>
    <label className="approvalCheck"><input type="checkbox" required checked={approved} onChange={e=>setApproved(e.target.checked)}/> I approve the design, placements and team details shown above.</label>
    {quote ? <>
      <strong>Order summary</strong>
      <div>Custom {editor.label} <span>{money(quote.due+quote.discount-quote.shipping)}</span></div>
      {!!quote.discount && <div>Discount <span>−{money(quote.discount)}</span></div>}
      <div>Shipping <span>{money(quote.shipping)}</span></div>
      <div>Total <b>{money(quote.due)}</b></div>
      {!live && <label className="hoodieControl">Email (optional)<input type="email" name="email"/></label>}
      <small>{live?"Enter shipping and payment details on the next screen.":"Demo checkout. No payment or shipment."}</small>
      <button className="hoodieAction" disabled={busy || !approved}>{busy?"Processing…":live?"Continue to payment":"Place demo order"}</button>
    </> : !error && "Calculating total…"}
    {error && <span role="alert">{error}</span>}
  </form>
}

function PieceReview({piece}:{piece:Piece}){
  const {garment,finish,pocket,colors,art}=piece;
  const pants=!("Body" in colors) || garment==="Zip jacket";
  return <>
    <div>{garment} · {finish}{!pants && garment!=="Fleece shirt" && (pocket?" · Kangaroo pocket":" · No pocket")}</div>
    <strong>Fabric and trim</strong>
    {Object.entries(colors).map(([part,hex])=>{
      if((part==="Drawstring"&&(garment==="Half zipper"||garment==="Zip jacket"||garment==="Fleece shirt"))||(part==="Zipper"&&(garment==="Pullover"||garment==="Fleece shirt"))||(part==="Kangaroo pocket"&&!pocket))return null;
      return <div key={part}>{(garment==="Half zipper"||garment==="Zip jacket"||garment==="Fleece shirt")?part.replace("Hood","Collar"):part} color <Swatch hex={hex}/></div>
    })}
    {!!art.length && <strong>Artwork</strong>}
    {art.map(a=><div key={a.id}><span>{a.view} · {a.kind==="text"?a.value:"Logo"} · {a.decoration}</span>
      {a.kind==="text"?<><Swatch hex={a.color}/>{!textContrast(piece,a)?.readable && <small className="contrastWarning">Low text contrast; check the preview before approval.</small>}</>:<img width="42" height="42" style={{objectFit:"contain"}} src={a.value} alt="Custom logo"/>}</div>)}
  </>;
}
