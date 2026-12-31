"use client";

import Review, {money} from "./review";
import {textContrast} from "@/lib/design-contrast";
import {draftSchema,designLimit,type Draft,type Piece,type TeamMember,suitProduct} from "@/lib/hoodie";
import { useId, useEffect, useRef, useState } from "react";

const partNames = [
  ["Body", "#ffffff"],
  ["Body lining", "#ffffff"],
  ["Sleeves", "#ffffff"],
  ["Hood", "#ffffff"],
  ["Hood lining", "#ffffff"],
  ["Cuffs", "#ffffff"],
  ["Rib hem", "#ffffff"],
  ["Kangaroo pocket", "#ffffff"],
  ["Drawstring", "#ffffff"],
  ["Zipper", "#becae0"],
] as const;
type Part = (typeof partNames)[number][0];
type Garment = "Pullover" | "Full zipper" | "Half zipper" | "Zip jacket" | "Fleece shirt";
import {ArtLayer,type Artwork,type View} from "./artwork";
import {PantsDrawing,pantsColors} from "./fleece-pants/pants-svg";
import {ShortsDrawing,shortsColors} from "./fleece-shorts/shorts-svg";
import {bottomStyle,editorFor,editors,type EditorKind,type Hoodie} from "@/lib/hoodie";
const views=["Front","Back","Left","Right"] as const;
const surprisePalettes=[
  {base:"#173c35",accent:"#e3b76b",light:"#f3e8cf"},
  {base:"#253858",accent:"#d39a8c",light:"#edf0f2"},
  {base:"#6a3845",accent:"#e9c99b",light:"#fff4e6"},
  {base:"#d8c7b1",accent:"#4b6254",light:"#f8f2e9"},
  {base:"#252b30",accent:"#91adbe",light:"#e9eef0"},
  {base:"#654832",accent:"#e7bb72",light:"#f5ead6"},
  {base:"#354b68",accent:"#e2a95d",light:"#f2eee5"},
  {base:"#805c67",accent:"#e1b8aa",light:"#f7ece8"},
  {base:"#60765d",accent:"#d4bd8a",light:"#f3efe2"},
  {base:"#9a5747",accent:"#e9c590",light:"#fff0db"},
  {base:"#453c61",accent:"#c6adcf",light:"#f2ebf5"},
  {base:"#24545b",accent:"#b6d6d2",light:"#e8f2ef"},
  {base:"#a27b50",accent:"#4b3630",light:"#f6ead4"},
  {base:"#4a5360",accent:"#e8b2a0",light:"#f8eee9"},
  {base:"#bdaca0",accent:"#604a54",light:"#f5f0eb"},
  {base:"#375d78",accent:"#d9c071",light:"#edf3f3"},
  {base:"#704d36",accent:"#bbd0b3",light:"#f4ede1"},
  {base:"#7a485d",accent:"#d7aeb4",light:"#f8edf0"},
  {base:"#506447",accent:"#e4d1a1",light:"#f5f1e6"},
  {base:"#5d666d",accent:"#c8a97d",light:"#edf0ed"},
];
const categoryPalettes:Record<EditorKind,typeof surprisePalettes>={
  shirt:[
    {base:"#111111",accent:"#ffffff",light:"#ffffff"},
    {base:"#f8f8f4",accent:"#222222",light:"#ffffff"},
    {base:"#182d4b",accent:"#f5f4ee",light:"#ffffff"},
    {base:"#aeb2b5",accent:"#182d4b",light:"#e8e9e8"},
    {base:"#e9dfca",accent:"#283c33",light:"#faf4e8"},
  ],
  hoodie:[
    {base:"#1e1e1e",accent:"#e9e7e0",light:"#f4f2ed"},
    {base:"#b8b7b1",accent:"#30343a",light:"#e7e6e2"},
    {base:"#d4c6ad",accent:"#584638",light:"#f5ecdd"},
    {base:"#455b48",accent:"#dbd2b7",light:"#edf0e7"},
    {base:"#422f2e",accent:"#d6b894",light:"#f1e4d0"},
  ],
  pants:[
    {base:"#232527",accent:"#b8bab8",light:"#e5e6e4"},
    {base:"#8c9091",accent:"#30363d",light:"#ededeb"},
    {base:"#303d4e",accent:"#c3ccd0",light:"#edf0f0"},
    {base:"#5f674c",accent:"#d1c5a4",light:"#eeeada"},
    {base:"#6b5245",accent:"#dac4a7",light:"#f4eadb"},
  ],
  shorts:[
    {base:"#1e2226",accent:"#f0eee6",light:"#ffffff"},
    {base:"#263c55",accent:"#e3e9ea",light:"#f6f8f7"},
    {base:"#5e6846",accent:"#e4d7ae",light:"#f4f0df"},
    {base:"#b69d75",accent:"#514331",light:"#f6efdf"},
    {base:"#965b46",accent:"#e8d1b0",light:"#f9ede0"},
  ],
  tracksuit:[
    {base:"#17191b",accent:"#e7e8e5",light:"#f4f4f1"},
    {base:"#263b57",accent:"#f1f1eb",light:"#ffffff"},
    {base:"#9da09c",accent:"#303b43",light:"#e9eae6"},
    {base:"#ac9980",accent:"#574737",light:"#f4ead9"},
    {base:"#829485",accent:"#e6dfce",light:"#f3f2e9"},
  ],
};
function surpriseColors<T extends string>(current:Record<T,string>,palette:typeof surprisePalettes[number]):Record<T,string>{
  return Object.fromEntries(Object.keys(current).map(part=>[part,
    /lining/i.test(part)?palette.light:/cuff|rib|waistband|drawstring|zipper|trim|pocket/i.test(part)?palette.accent:palette.base,
  ])) as Record<T,string>;
}

// Cross sections from the SVG: height, left-profile center, half width,
// front outer-arm center and half width, then the two local sleeve angles.
const sections = [
  [64, 5, 12, 106, 1, 0, -12],
  [90, 7, 27, 105, 16, -3, -5],
  [120, 9, 30, 103, 23, -6, -2],
  [165, 13, 23, 105, 23, 0, -6],
  [205, 7, 24, 108, 19, 15, 0],
  [235, -5, 22, 107, 19, 28, 7],
  [265, -22, 16, 103, 16, 28, 12],
];
function sleeveFrame(y: number, sleeve: View, camera: View) {
  const index = sections.findIndex(row => row[0] >= y);
  const end = Math.max(1, index < 0 ? sections.length - 1 : index);
  const a = sections[end - 1], b = sections[end];
  const t = Math.max(0, Math.min(1, (y-a[0])/(b[0]-a[0])));
  const [,cx,w,arm,r,bend,tilt] = a.map((v,i)=>v+(b[i]-v)*t);
  const sign = sleeve === "Left" ? 1 : -1;
  if (camera === sleeve) return {x:sign*cx, radius:w, angle:sign*bend, direction:1};
  const facing = camera === "Front" ? 1 : -1;
  return {x:sign*facing*arm, radius:r, angle:sign*facing*tilt, direction:facing};
}

function isSleeve(view: View) {
  return view === "Left" || view === "Right";
}

// Keep the source coordinates in the side view. Only project the preview.
function project(item: Artwork, camera: View) {
  if (!isSleeve(item.view) || item.view === camera) return item;
  const from = sleeveFrame(item.y,item.view,item.view);
  const to = sleeveFrame(item.y,item.view,camera);
  return {...item, x:to.x + to.direction*(item.x-from.x)*to.radius/from.radius,
    rotation:item.rotation + to.angle-from.angle};
}

function Zipper({half, jacket, tint, prefix}: {half: boolean;jacket:boolean; tint: string; prefix:string}) {
  const shadow = `color-mix(in srgb, ${tint}, black 38%)`;
  const shine = `color-mix(in srgb, ${tint}, white 65%)`;
  const length = jacket ? 257 : half ? 111 : 215;
  return (
    <g transform={`translate(0 ${half ? 25 : 67})`} pointerEvents="none">
      <defs>
        <pattern id={prefix+"zipTeeth"} patternUnits="userSpaceOnUse" x="-1" width="2" height="1.55">
          <path fill={tint} d="M0 0H1.15V.63H0ZM2 .78H.85V1.41H2Z"/>
        </pattern>
        <linearGradient id={prefix+"zipMetal"}>
          <stop stopColor={shadow}/>
          <stop offset=".38" stopColor={shine}/>
          <stop offset="1" stopColor={tint}/>
        </linearGradient>
      </defs>
      <rect x="-2.1" width="4.2" height={length} fill={shadow} stroke="#10182b" strokeWidth=".45"/>
      <rect x="-1.18" width="2.36" height={length} fill={`url(#${prefix}zipTeeth)`} stroke={shine} strokeWidth=".48"/>
      <g fill={`url(#${prefix}zipMetal)`} stroke="#354360" strokeWidth=".48" strokeLinejoin="round">
        <rect x="-1.7" y={length-2} width="3.4" height="2" rx=".4"/>
        <path d="M-2.3 9H2.3L1.8 15Q0 17-1.8 15Z"/>
        <rect x="-1" y="8" width="2" height="5" rx=".9"/>
        <path fillRule="evenodd" d="M-1 0H1L2 10Q0 11-2 10ZM-.65 7V9H.65V7Z"/>
      </g>
    </g>
  );
}

function panels(view: View, half: boolean): [Part, string][] {
  if (view === "Left" || view === "Right") return [
    ["Rib hem","M-52 251H54L52 279Q0 284-49 280Z"],
    ["Body","M-27 44Q-55 53-55 68C-65 118-52 184-54 250Q-54 256-49 256Q0 260 53 255C62 252 46 172 56 106Q64 59 29 44Z"],
    ["Hood", half ? "M-30 53L-35 18Q0 10 32 19L34 49Q8 59-30 53Z" : "M-38 65Q-28 50-24 27C-19 1 32-10 46 14C57 33 45 42 60 62Q75 91 54 116Q43 77 5 63Z"],
    ["Cuffs","M-37 256L-6 269L-13 286Q-15 291-31 284Q-47 277-44 272Z"],
    ["Sleeves","M6 58C-11 61-21 78-22 101C-24 126-9 157-10 174C-11 186-16 191-17 205C-19 219-35 234-38 257Q-24 266-6 271C6 260 19 234 27 219C31 211 29 203 34 190C38 178 34 173 36 154L39 114C37 84 27 64 6 58Z"],
  ];
  return [
    ["Cuffs","M-119 266L-88 258L-84 277Q-84 282-110 287Q-114 287-115 283Z M119 266L88 258L84 277Q84 282 110 287Q114 287 115 283Z"],
    ["Sleeves","M-106 64C-126 78-127 129-128 158C-131 183-126 187-127 205Q-127 239-120 269Q-101 267-86 260C-86 239-92 216-89 201Q-89 185-79 157L-72 69Z M106 64C126 78 127 129 128 158C131 183 126 187 127 205Q127 239 120 269Q101 267 86 260C86 239 92 216 89 201Q89 185 79 157L72 69Z"],
    ["Rib hem","M-71 252L-69 277Q-69 280-66 280Q0 285 66 280Q69 280 69 277L71 252Z"],
    ["Body",`M-${half?49:58} 43Q-100 54-106 64Q-80 84-80 129L-79 165L-75 247Q-75 255-69 255Q0 261 69 255Q75 255 75 247L79 165L80 129Q80 84 106 64Q100 54 ${half?49:58} 43Z`],
    ["Hood",half ? "M-49 43L-44 18Q0 8 44 18L49 43Q34 56 0 56Q-34 56-49 43Z" :
      view==="Back" ? "M-58 43C-49 18-49 0 0 0S49 18 58 43C69 77 29 108 0 115C-29 108-69 77-58 43Z" :
      "M-58 43C-49 20-50 0 0 0S49 20 58 43Q36 68 0 67Q-36 68-58 43Z"],
  ];
}

type Props={kind:EditorKind;choices:{slug:string;category:string;name:string;price:number;sizes:string[]}[];slug?:string;live:boolean;checkout:boolean};
export default function Builder(props:Props) {
  const [kind,setKind]=useState(props.kind);
  const [draft,setDraft]=useState<Draft|null>();
  const [shareError,setShareError]=useState("");
  useEffect(()=>{
    let active=true;
    try {
      const query=new URLSearchParams(location.search);
      const current=props.checkout ? query.has("tracksuit")?"tracksuit":query.has("shorts")?"shorts":query.has("pants")?"pants":query.has("shirt")?"shirt":"hoodie" : props.kind;
      setKind(current);
      if(!props.checkout && query.has("share")) {
        fetch("/api/designs/?id="+encodeURIComponent(query.get("share")||""))
          .then(async response=>{if(!response.ok)throw Error();return response.json()})
          .then(data=>{if(active)setDraft(draftSchema.parse(data.draft))})
          .catch(()=>{if(active){setShareError("This shared design is unavailable or expired.");setDraft(null)}});
        return ()=>{active=false};
      }
      const restore=props.checkout || query.has("edit");
      setDraft(restore ? draftSchema.parse(JSON.parse(sessionStorage.getItem(editors[current].key)||"null")) : null);
    }catch{setDraft(null)}
    return ()=>{active=false};
  },[props.checkout,props.kind]);
  if(draft===undefined)return <p>Loading your design…</p>;
  if(shareError)return <p role="alert">{shareError} <a href={editors[kind].path}>Start a design</a></p>;
  if(props.checkout && !draft)return <p>Your design is unavailable. <a href={editors[kind].path}>Start a design</a></p>;
  const choices=props.choices.filter(p=>editorFor(p.slug,p.category)===kind);
  if(kind==="tracksuit" && !choices.length)return <p>No tracksuits are currently available.</p>;
  if(!props.checkout && (props.slug || draft) && !choices.some(p=>p.slug===(draft?.slug ?? props.slug)))
    return <p>This item is unavailable. <a href={editors[kind].path}>Browse {kind}</a></p>;
  return <Studio {...props} kind={kind} choices={choices} draft={draft}/>;
}

function Studio({kind,choices,slug,checkout,live,draft}:Props & {draft:Draft|null}) {
  const suit=kind==="tracksuit";
  const [piece,setPiece]=useState<"top"|"pants">("top");
  const [overview,setOverview]=useState(suit);
  const bottoms=suit ? piece==="pants" : kind==="pants" || kind==="shorts";
  const shorts=kind==="shorts";
  const editor=editors[kind];
  const initialColors=shorts?shortsColors:pantsColors;
  const [base,setBase]=useState(draft?.slug ?? slug ?? "");
  const product=choices.find(p=>p.slug===base) ?? (draft && checkout ? undefined : choices[0]);
  const [size,setSize]=useState(draft?.size ?? "");
  const [team,setTeam]=useState<TeamMember[]>(draft?.team ?? []);
  const [teamPlacement,setTeamPlacement]=useState<"Front"|"Back">(draft?.teamPlacement ?? "Back");
  const [error,setError]=useState("");
  const stored=draft?.design;
  const pair=stored?.garment==="Tracksuit"?stored:undefined;
  const saved=stored?.garment==="Tracksuit"?stored.top:stored;
  const model=suitProduct(product?.slug??"");
  const jacket=suit && model?.category==="tracksuits";
  const topName=jacket?"Jacket":"Hoodie";
  function matchingPants(base:string){
    return {"Left leg":base,"Right leg":base,Waistband:base,Cuffs:base,Drawstring:base};
  }
  function topColors(base?:string){
    return Object.fromEntries(partNames.map(([name,hex])=>[name,name==="Zipper"?hex:base??hex])) as Record<Part,string>;
  }
  const style=suit && bottoms ? "Track pants" : bottoms && product ? bottomStyle(product.slug) : undefined;
  const [trim,setTrim]=useState<Record<string,string>>(pair?.pants.colors ?? (model?matchingPants(model.color):saved && !("Body" in saved.colors)?saved.colors:initialColors(style)));
  const [colors, setColors] = useState<Record<Part, string>>(
    saved && "Body" in saved.colors ? saved.colors : topColors(model?.color),
  );
  const [previousSurprise,setPreviousSurprise]=useState<{colors:Record<Part,string>;trim:Record<string,string>}|null>(null);
  const lastSurprise=useRef(-1);
  function surpriseMe(){
    const palettes=[...categoryPalettes[kind],...surprisePalettes];
    const choices=palettes.map((_,index)=>index).filter(index=>index!==lastSurprise.current);
    const index=choices[Math.floor(Math.random()*choices.length)];
    lastSurprise.current=index;
    setPreviousSurprise({colors:{...colors},trim:{...trim}});
    setColors(surpriseColors(colors,palettes[index]));
    setTrim(surpriseColors(trim,palettes[index]));
  }
  const stylePresets = kind==="hoodie" ? [
    {label:"Classic pullover",garment:"Pullover" as Garment,finish:"Smooth fleece"},
    {label:"Cozy pullover",garment:"Pullover" as Garment,finish:"Brushed fleece"},
    {label:"Full zip",garment:"Full zipper" as Garment,finish:"Smooth fleece"},
    {label:"Half zip",garment:"Half zipper" as Garment,finish:"Brushed fleece"},
  ] : kind==="shirt" ? [
    {label:"Smooth fleece shirt",finish:"Smooth fleece"},
    {label:"Cozy fleece shirt",finish:"Brushed fleece"},
    {label:"Sherpa fleece shirt",finish:"Sherpa fleece"},
  ] : choices.map(item=>({label:item.name,slug:item.slug}));
  function applyStylePreset(preset:(typeof stylePresets)[number]){
    if("slug" in preset && preset.slug && preset.slug!==product?.slug){
      const next=choices.find(item=>item.slug===preset.slug);
      if(!next)return;
      if((kind==="pants" || kind==="shorts") && art.length && !window.confirm("Changing style clears artwork and resets colors. Continue?"))return;
      setBase(next.slug);setSize("");setTeam([]);
      if(kind==="tracksuit"){
        const model=suitProduct(next.slug);
        if(model){setColors(topColors(model.color));setTrim(matchingPants(model.color));}
        setOverview(true);setPiece("top");setSelected(undefined);setExpandedId(undefined);
      }else if(kind==="pants" || kind==="shorts"){
        setArt([]);setTrim(initialColors(bottomStyle(next.slug)));
      }
    }
    if("garment" in preset && preset.garment)setGarment(preset.garment);
    if("finish" in preset && preset.finish)setFinish(preset.finish);
  }
  const [closure, setGarment] = useState<Garment>(saved && "Body" in saved.colors ? saved.garment as Garment : kind==="shirt" ? "Fleece shirt" : "Pullover");
  const garment=suit?(jacket?"Zip jacket":"Pullover"):kind==="shirt"?"Fleece shirt":closure;
  const [view,setView] = useState<View>("Front");
  const [hasPocket,setPocket] = useState(saved?.pocket ?? true);
  const pocket=!jacket && kind!=="shirt" && hasPocket;
  const half = garment === "Half zipper" || jacket || kind==="shirt";
  const side = view === "Left" || view === "Right";
  const mirror = view === "Right" ? "scale(-1 1)" : undefined;
  const [text, setText] = useState("");
  const [textColor, setTextColor] = useState("#29261f");
  const [decoration,setDecoration] = useState<"Print"|"Embroidery">("Print");
  const [upperArt,setUpperArt]=useState<Artwork[]>(saved?.art ?? []);
  const [legArt,setLegArt]=useState<Artwork[]>(pair?.pants.art??[]);
  const [art,setArt]=suit && bottoms ? [legArt,setLegArt] as const : [upperArt,setUpperArt] as const;
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef<{id:number;dx:number;dy:number} | null>(null);
  const [selected,setSelected] = useState<number>();
  const [expandedId,setExpandedId] = useState<number>();
  const tapped = useRef<{id:number;x:number;y:number}|null>(null);

  function editLayer(id:number) {
    setOverview(false);
    setSelected(id);
    setExpandedId(id);
    requestAnimationFrame(()=>{
      document.getElementById("layer-"+id)?.scrollIntoView({block:"center",behavior:"instant"});
    });
  }

  function updateLayer(id:number, patch:Partial<Pick<Artwork,"value"|"color"|"size"|"decoration">>) {
    setSelected(id);
    setArt(items=>items.map(item=>item.id===id ? {...item,...patch} : item));
  }
  const [finish,setFinish] = useState<string>(saved?.finish ?? "Smooth fleece");

  function color(part: Part) {
    return colors[part];
  }

  function initialPosition(items: Artwork[]) {
    if(shorts)return {x:side?0:-53,y:150+(items.filter(i=>i.view===view).length%3)*20};
    if(bottoms)return {x:side?0:-35,y:70+(items.filter(i=>i.view===view).length%4)*36};
    const y = 133 + (items.filter(i=>i.view===view).length % 4)*28;
    return {x:side ? sleeveFrame(y,view,view).x : 0, y};
  }

  function addText() {
    const value = text.trim();
    if (!value) return;
    const id = Date.now();
    setArt((items) => [
      ...items,
      { id, kind: "text", value, color: textColor, decoration, view, rotation:0, size: bottoms ? 0.35 : side ? 0.25 : 0.6, ...initialPosition(items) },
    ]);
    editLayer(id);
    setText("");
  }

  const designLayouts = bottoms ? [
    {label:shorts?"Small hip mark":"Small thigh mark",view:"Front" as View,x:-48,y:shorts?138:105,size:.26},
    {label:shorts?"Opposite leg mark":"Right thigh mark",view:"Front" as View,x:48,y:shorts?138:105,size:.26},
    {label:"Side leg statement",view:"Left" as View,x:0,y:shorts?150:145,size:.48},
  ] : [
    {label:"Small left chest",view:"Front" as View,x:-42,y:105,size:.28},
    {label:"Center front",view:"Front" as View,x:0,y:145,size:.56},
    {label:"Back statement",view:"Back" as View,x:0,y:150,size:.72},
    {label:"Upper sleeve",view:"Left" as View,x:5,y:120,size:.25},
  ];
  function applyDesignLayout(layout:(typeof designLayouts)[number]){
    const first=art[0];
    if(!first)return;
    setArt(items=>items.map(item=>item.id===first.id?{
      ...item,view:layout.view,x:layout.x,y:layout.y,size:layout.size,rotation:0,
    }:item));
    setView(layout.view);setOverview(false);setSelected(first.id);setExpandedId(first.id);
  }

  function addLogo(file?: File, replaceId?: number) {
    if (!file || !file.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (replaceId !== undefined && typeof reader.result === "string") {
        updateLayer(replaceId,{value:reader.result});
        return;
      }
      if (typeof reader.result !== "string") return;
      const id = Date.now();
      editLayer(id);
        setArt((items) => [
          ...items,
          { id, kind: "logo", value: reader.result as string, color: "", decoration, view, rotation:0, size: bottoms ? 0.35 : side ? 0.25 : 0.6, ...initialPosition(items) },
        ]);
    };
    reader.readAsDataURL(file);
  }

  const layers = art.filter(item => item.view === view || (!bottoms && !side && isSleeve(item.view)));
  const previews = bottoms ? layers : layers.map(item=>project(item,view));
  const active = layers.find(item => item.id === selected);

  function point(event: React.PointerEvent<SVGSVGElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    return matrix && new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
  }

  function place(id: number, x: number, y: number) {
    const local = new DOMPoint(!bottoms && mirror ? -x : x, y);
    const paths = svg.current?.querySelectorAll<SVGPathElement>("[data-panel]");
    if (!paths || !Array.from(paths).some(path => path.isPointInFill(local))) return;
    const source = layers.find(i=>i.id===id);
    if (!source) return;
    const panel = Array.from(paths).reverse().find(p=>p.isPointInFill(local));
    if(bottoms){
      setArt(items=>items.map(i=>i.id===id ? {...i,x,y} : i));
    } else if (panel?.dataset.panel === "Sleeves") {
      const sleeve = side ? view : (x>0)===(view==="Front") ? "Left" : "Right";
      const to = sleeveFrame(y,sleeve,sleeve);
      const from = sleeveFrame(y,sleeve,view);
      const offset = Math.max(-.98,Math.min(.98,(x-from.x)/from.radius));
      const sx = side ? x : to.x + from.direction*offset*to.radius;
      setArt(items=>items.map(i=>i.id===id ? {...i,view:sleeve,x:sx,y} : i));
    } else if (!side && !isSleeve(source.view)) {
      setArt(items=>items.map(i=>i.id===id ? {...i,x,y} : i));
    }
  }

  function start(event: React.PointerEvent<SVGSVGElement>) {
    if(checkout || overview)return;
    if (!event.isPrimary || event.button !== 0) return;
    const hit = (event.target as Element).closest("[data-art]");
    if (!hit) {
      setSelected(undefined);
      setExpandedId(undefined);
      dragging.current = tapped.current = null;
      return;
    }
    const p = point(event);
    const item = previews.find(i=>i.id===Number(hit.getAttribute("data-art")));
    if (!p || !item) return;
    event.preventDefault();
    setSelected(item.id);
    tapped.current = {id:item.id,x:event.clientX,y:event.clientY};
    dragging.current = {id:item.id, dx:p.x-item.x, dy:p.y-item.y};
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: React.PointerEvent<SVGSVGElement>) {
    const drag = dragging.current;
    if (!drag || !event.isPrimary) return;
    const tap = tapped.current;
    if (tap && Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<5) return;
    tapped.current = null;
    const p = point(event);
    if (p) place(drag.id,p.x-drag.dx,p.y-drag.dy);
  }

  return (
    <section className={suit?"hoodieDesigner tracksuitDesigner":"hoodieDesigner"} aria-label={"Custom "+editor.label+" designer"}>
      <div className="hoodieCanvas">
        {suit && <div className="hoodieViews" aria-label="Tracksuit pieces">
          {["Set",topName,"Pants"].map(label=><button key={label} type="button"
            aria-pressed={label==="Set"?overview:!overview && (label==="Pants")===bottoms}
            onClick={()=>{
              setOverview(label==="Set");
              if(label!=="Set")setPiece(label==="Pants"?"pants":"top");
              setSelected(undefined);setExpandedId(undefined);
            }}>{label}</button>)}
        </div>}
        <svg
          ref={svg}
          className="hoodieSvg" style={checkout?{pointerEvents:"none"}:undefined}
          onPointerDown={start} onPointerMove={move}
          onPointerUp={event => {
            if (!event.isPrimary) return;
            const tap = tapped.current;
            if (tap && Math.hypot(event.clientX-tap.x,event.clientY-tap.y)<5) {
              editLayer(tap.id);
            } else move(event);
            dragging.current = tapped.current = null;
          }}
          onLostPointerCapture={()=>{dragging.current=tapped.current=null}}
          onDragStart={e=>e.preventDefault()}
          viewBox="-140 -10 280 310" role="img" aria-label={view + " view of " + (overview?"Tracksuit":style ?? garment)}
        >
          {overview ? <>
            <g transform="translate(-51 16) scale(.64)">
              <GarmentDrawing view={view} garment={garment} finish={finish} pocket={pocket} colors={colors}
                previews={upperArt.filter(a=>a.view===view || (!side && isSleeve(a.view))).map(a=>project(a,view))}/>
            </g>
            <g transform="translate(86 67) scale(.72)">
              <PantsDrawing view={view} cargo track colors={trim} finish={finish} previews={legArt.filter(a=>a.view===view)}/>
            </g>
          </> : shorts ? <ShortsDrawing view={view} curved={style==="Drawcord shorts"} colors={trim} finish={finish} previews={previews} active={active}/> :
          bottoms ? <PantsDrawing view={view} track={suit} cargo={suit || style==="Cargo joggers"} colors={trim} finish={finish} previews={previews} active={active}/> :
          <GarmentDrawing view={view} garment={garment} finish={finish} pocket={pocket} colors={colors} previews={previews} active={active}/>}
        </svg>
        <div className="hoodieViews">
          {views.map(v => <button type="button" key={v} aria-pressed={v===view} onClick={()=>setView(v)}>{v}</button>)}
        </div>
      </div>

      {checkout && draft ? product && (draft.team?.length ? draft.team.every(member=>product.sizes.includes(member.size)) : product.sizes.includes(size)) ?
        <Review draft={draft} name={product.name} live={live}/> :
        <p>This item or size is unavailable. <a href={(editors[kind].path)+"?edit=1"}>Choose another</a></p> :
      <div className="hoodieOptions" aria-label={editor.label+" customization"}>
        <h1>Design your fleece{suit?" tracksuit":bottoms?" "+kind:""}</h1>
        <div style={{display:"flex",gap:16,flexWrap:"wrap"}}>
          {Object.entries(editors).filter(([key])=>key!==kind).map(([key,value])=>
            <a key={key} className="under" href={value.path}>Design {key==="hoodie"?"a hoodie":value.label}</a>)}
        </div>
        <div className="stylePresets" aria-label="Style presets">
          <strong>Try a style</strong>
          <div>{stylePresets.map(preset=><button key={preset.label} type="button" onClick={()=>applyStylePreset(preset)}>{preset.label}</button>)}</div>
          <small>Presets use available product styles. You can edit the details below.</small>
        </div>
        {suit ? <>
          <label className="hoodieControl">Tracksuit style
            <select value={product?.slug} onChange={e=>{
              const next=suitProduct(e.target.value);
              if(!next)return;
              setBase(e.target.value);setSize("");setTeam([]);
              setColors(topColors(next.color));setTrim(matchingPants(next.color));
              setOverview(true);setPiece("top");setSelected(undefined);setExpandedId(undefined);
            }}>
              {choices.map(p=><option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>
          </label>
          <small>One size for both pieces. Changing style resets colors and keeps your artwork.</small>
        </> : bottoms ? <label className="hoodieControl">
          <span>{shorts?"Shorts":"Pants"} style</span>
          <select value={product?.slug} onChange={e=>{
            if(art.length && !window.confirm("Changing style clears artwork and resets colors. Continue?"))return;
            setBase(e.target.value);setSize("");setTeam([]);setArt([]);setTrim(initialColors(bottomStyle(e.target.value)));
          }}>
            {choices.map(p=><option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </label> : kind==="shirt" ? <label className="hoodieControl">Base shirt
          <select value={product?.slug} onChange={e=>{setBase(e.target.value);setSize("");setTeam([])}}>
            {choices.map(p=><option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select>
        </label> : <label className="hoodieControl">
          <span>Closure</span>
          <select value={garment} onChange={(event) => setGarment(event.target.value as Garment)}>
            <option>Pullover</option>
            <option>Full zipper</option>
            <option>Half zipper</option>
          </select>
        </label>}

        <label className="hoodieControl">
          <span>Fleece style</span>
          <select value={finish} onChange={e=>setFinish(e.target.value)}>
            <option>Smooth fleece</option><option>Brushed fleece</option><option>Sherpa fleece</option>
          </select>
        </label>
        {!bottoms && !jacket && kind!=="shirt" && <label><input type="checkbox" checked={pocket} onChange={e=>setPocket(e.target.checked)}/> Kangaroo pocket</label>}
        <strong>{suit?(bottoms?"Pants":topName)+" · ":""}Fabric and trim colors</strong>
        <div className="surpriseActions">
          <button type="button" onClick={surpriseMe}>Surprise Me · Try a colorway</button>
          {previousSurprise && <button type="button" onClick={()=>{
            setColors(previousSurprise.colors);setTrim(previousSurprise.trim);setPreviousSurprise(null);
          }}>Undo surprise</button>}
          <small>Changes fabric and trim colors only. Your artwork, size and team details stay in place.</small>
        </div>
        {suit && <button type="button" className="under" onClick={()=>setTrim(matchingPants(colors.Body))}>Match pants to {topName.toLowerCase()} body</button>}
        <div className="hoodieColorList">
          {bottoms ? Object.entries(trim).map(([part,hex])=>
            <label className="hoodieColor" key={part}><span>{part}</span>
              <input aria-label={part+" color"} type="color" value={hex} onChange={e=>setTrim({...trim,[part]:e.target.value})}/>
            </label>) : partNames.filter(([part]) =>
            !(jacket && part==="Kangaroo pocket") && !(kind==="shirt" && ["Kangaroo pocket","Drawstring","Zipper"].includes(part)) && !(part === "Drawstring" && half) &&
            !(part === "Zipper" && garment === "Pullover")
          ).map(([part]) => (
            <label className="hoodieColor" key={part}>
              <span>{half ? part.replace("Hood","Collar") : part}</span>
              <input
                aria-label={`${half ? part.replace("Hood","Collar") : part} color`}
                type="color"
                value={color(part)}
                onChange={(event) => {
                  const value=event.target.value;
                  if(part.endsWith(" lining")) setView("Front");
                  setColors(current=>({...current,[part]:value}));
                }}
              />
            </label>
          ))}
        </div>

        <strong>{suit?(bottoms?"Pants":topName)+" · ":""}Artwork · {view}</strong>
        <div className="designLayouts" aria-label="Design layouts">
          <b>Try a design layout</b>
          <div>{designLayouts.map(layout=><button key={layout.label} type="button" disabled={!art.length} onClick={()=>applyDesignLayout(layout)}>{layout.label}</button>)}</div>
          <small>{art.length?"Moves your first artwork layer. Other layers stay in place; drag or edit any layer afterward.":"Add text or a logo below to enable layouts."}</small>
        </div>
        <label className="hoodieControl">Decoration method
          <select value={decoration} onChange={e=>setDecoration(e.target.value as "Print"|"Embroidery")}>
            <option>Print</option><option>Embroidery</option>
          </select>
        </label>
        <small>Choose a method for new artwork. The preview shows placement; the current price does not change by method.</small>
        <label className="hoodieControl">
          <span>Text</span>
          <input
            type="text"
            value={text}
            maxLength={40}
            placeholder={"Add text to "+(suit?bottoms?"pants":topName.toLowerCase():kind)}
            onChange={(event) => setText(event.target.value)}
          />
        </label>
        <label className="hoodieControl hoodieTextColor">
          <span>Text color</span>
          <input aria-label="Text color" type="color" value={textColor} onChange={(event) => setTextColor(event.target.value)} />
        </label>
        <button type="button" className="hoodieAction" onClick={addText}>Add text</button>

        <label className="hoodieControl hoodieLogo">
          <span>Logo</span>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={e=>{addLogo(e.target.files?.[0]);e.target.value=""}} />
        </label>

        {!!layers.length && (
          <div className="hoodieLayers" aria-label="Added artwork">
            {layers.map((item) => (
              <div className="hoodieLayer" key={item.id} id={"layer-"+item.id}>
                <div className="layerHeader">
                  <button type="button" aria-pressed={active===item} onClick={()=>editLayer(item.id)}>
                    {item.kind==="logo" && <img src={item.value} width="28" height="28" alt=""/>}
                    {!bottoms && isSleeve(item.view)?item.view+" sleeve · ":""}{item.kind==="text"?item.value || "Text":"Logo"}
                  </button>
                  <button type="button" aria-expanded={expandedId===item.id} aria-controls={"controls-"+item.id}
                    aria-label={`${expandedId===item.id?"Collapse":"Expand"} ${item.kind==="text"?item.value:"logo"}`}
                    onClick={()=>expandedId===item.id?setExpandedId(undefined):editLayer(item.id)}>
                    <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
                      <path d="M4 7L10 13L16 7" fill="none" stroke="currentColor" strokeWidth="2"/>
                    </svg>
                  </button>
                </div>
                <div className="layerControls" id={"controls-"+item.id} hidden={expandedId!==item.id}>
                {item.kind==="text" ? <div className="layerText">
                  <label>Edit text<input type="text" maxLength={40} value={item.value} onChange={e=>updateLayer(item.id,{value:e.target.value})}/></label>
                  <label>Color<input type="color" value={item.color} onChange={e=>updateLayer(item.id,{color:e.target.value})}/></label>
                  {(() => {
                    const check = textContrast({colors:bottoms?trim:colors} as Pick<Piece,"colors">,item);
                    if (!check) return null;
                    return <div className="textContrast" role="status">
                      <span>{check.readable ? "Good text contrast" : "Low text contrast"} · {check.ratio.toFixed(1)}:1 <small>Estimated against the main fabric color.</small></span>
                      {!check.readable && <button type="button" onClick={()=>updateLayer(item.id,{color:check.suggested})}>Use readable color</button>}
                    </div>;
                  })()}
                </div> : <label className="hoodieLogo">Replace logo
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={e=>{addLogo(e.target.files?.[0],item.id);e.target.value=""}}/>
                </label>}
                <label>Decoration method
                  <select value={item.decoration} onChange={e=>updateLayer(item.id,{decoration:e.target.value as "Print"|"Embroidery"})}>
                    <option>Print</option><option>Embroidery</option>
                  </select>
                </label>
                <div className="placementPresets" aria-label="Artwork placement presets">
                  {(bottoms ? side ? [["Side leg",0,shorts?150:115]] as const : [
                    ["Left leg",-48,shorts?150:115],["Right leg",48,shorts?150:115],
                  ] as const : isSleeve(view) ? [
                    ["Upper sleeve",sleeveFrame(120,view,view).x,120],
                  ] as const : [
                    [view==="Back"?"Upper back":"Left chest",-42,105],
                    [view==="Back"?"Center back":"Center front",0,145],
                    [view==="Back"?"Lower back":"Right chest",42,view==="Back"?205:105],
                  ] as const).map(([label,x,y])=><button key={label} type="button" onClick={()=>{
                    setSelected(item.id);
                    setArt(items=>items.map(layer=>layer.id===item.id?{...layer,view,x,y,rotation:0}:layer));
                  }}>{label}</button>)}
                </div>
                <label>Size · {Math.round(item.size*100)}%
                <input type="range" aria-label="Artwork size" min=".05" max="1.5" step=".05" value={item.size} onChange={e=>updateLayer(item.id,{size:Number(e.target.value)})}/>
                </label>
                <label>Rotation · {Math.round(item.rotation)}°
                  <input type="range" aria-label="Artwork rotation" min="-180" max="180" step="1" value={item.rotation}
                    onChange={e=>{setSelected(item.id);setArt(items=>items.map(i=>i.id===item.id?{...i,rotation:Number(e.target.value)}:i))}}/>
                </label>
                {!bottoms && isSleeve(item.view) && <button type="button" onClick={()=>{
                  setSelected(item.id);
                  setArt(items=>items.map(i=>i.id===item.id?{...i,rotation:Math.round(sleeveFrame(i.y,i.view,i.view).angle)+90}:i));
                }}>Align to sleeve</button>}
                <button type="button" aria-label={`Remove ${item.kind === "text" ? item.value : "logo"}`} onClick={() => setArt((items) => items.filter((entry) => entry.id !== item.id))}>Remove</button>
                </div>
              </div>
            ))}
            <small>Drag artwork to move it. Tap it to edit, or tap a blank area to deselect.</small>
          </div>
        )}
        <strong>Order your {kind}</strong>
        {product ? <form className="hoodiePurchase" onSubmit={e=>{
          e.preventDefault();
          if(team.some(member=>team.filter(row=>row.size===member.size).length>10)) {
            setError("Maximum 10 team items per size. Split larger orders into a quote request.");
            return;
          }
          const result=draftSchema.safeParse({slug:product.slug,category:product.category,size:team[0]?.size ?? size,team:team.length?team:undefined,teamPlacement,design:suit?{
            garment:"Tracksuit",
            top:{colors,garment,finish,pocket,art:upperArt},
            pants:{colors:trim,garment:"Track pants",finish,pocket:false,art:legArt}
          }:bottoms?{colors:trim,garment:style,finish,pocket:false,art}:{colors,garment,finish,pocket,art}});
          if(!result.success){setError("Check artwork and enter a name or number for each team member.");return}
          const json=JSON.stringify(result.data);
          if(new Blob([json]).size>designLimit){setError("Use smaller logos to keep your design under 3 MB.");return}
          try{sessionStorage.setItem(editor.key,json)}
          catch{setError("Could not save this design. Allow browser storage or use smaller logos.");return}
          window.location.assign(editor.checkout);
        }}>
          {kind==="hoodie" && <label className="hoodieControl">Base hoodie<select value={product.slug} onChange={e=>{setBase(e.target.value);setSize("");setTeam([])}}>
            {choices.map(p=><option key={p.slug} value={p.slug}>{p.name}</option>)}
          </select></label>}
          {!team.length && <label className="hoodieControl">{suit?"Set size":"Size"}<select required value={product.sizes.includes(size)?size:""} onChange={e=>setSize(e.target.value)}>
            <option value="">Select size</option>{product.sizes.map(s=><option key={s}>{s}</option>)}
          </select></label>}
          <details className="teamEditor">
            <summary>Team names, numbers and sizes</summary>
            <p>Add one row per item. Each person can have a different size. Maximum 10 per size, subject to stock.</p>
            <label className="hoodieControl">Name and number placement
              <select value={teamPlacement} onChange={e=>setTeamPlacement(e.target.value as "Front"|"Back")}>
                <option>Back</option><option>Front</option>
              </select>
            </label>
            {team.map((member,index)=><div className="teamRow" key={index}>
              <label>Name<input maxLength={40} value={member.name} onChange={e=>setTeam(rows=>rows.map((row,i)=>i===index?{...row,name:e.target.value}:row))}/></label>
              <label>Number<input maxLength={6} value={member.number} onChange={e=>setTeam(rows=>rows.map((row,i)=>i===index?{...row,number:e.target.value}:row))}/></label>
              <label>Size<select value={member.size} onChange={e=>setTeam(rows=>rows.map((row,i)=>i===index?{...row,size:e.target.value}:row))}>{product.sizes.map(s=><option key={s}>{s}</option>)}</select></label>
              <button type="button" onClick={()=>setTeam(rows=>rows.filter((_,i)=>i!==index))}>Remove</button>
            </div>)}
            <button type="button" disabled={team.length>=30} onClick={()=>setTeam(rows=>[...rows,{name:"",number:"",size:product.sizes.includes(size)?size:product.sizes[0]}])}>Add team member</button>
          </details>
          <button className="hoodieAction">Buy Now · {money(Math.round(product.price*100)*(team.length || 1))}</button>
          {error && <span role="alert">{error}</span>}
        </form> : <span>No {suit?"tracksuits":bottoms?kind:"hoodies"} are currently available.</span>}
      </div>}
    </section>
  );
}

export function OrderViews({design}:{design:Piece}) {
  return <div className="orderViews">{views.map(view=>{
    const previews = design.art.filter(item=>item.view===view || (!isSleeve(view) && isSleeve(item.view))).map(item=>project(item,view));
    return <figure key={view}>
      <svg viewBox="-140 -10 280 310" role="img" aria-label={view+" view"}>
        {"Body" in design.colors ? <GarmentDrawing {...design as Hoodie} view={view} previews={previews}/> :
        "Pocket trim" in design.colors ? <ShortsDrawing view={view} curved={design.garment==="Drawcord shorts"} colors={design.colors} finish={design.finish} previews={design.art.filter(a=>a.view===view)}/> :
        <PantsDrawing view={view} track={design.garment==="Track pants"} cargo={design.garment==="Cargo joggers" || design.garment==="Track pants"} colors={design.colors} finish={design.finish} previews={design.art.filter(a=>a.view===view)}/>}
      </svg>
      <figcaption>{view}</figcaption>
    </figure>;
  })}</div>;
}

function GarmentDrawing({view,garment,finish,pocket,colors,previews,active}:{
  view:View;garment:Garment;finish:string;pocket:boolean;colors:Record<Part,string>;previews:Artwork[];active?:Artwork;
}) {
  const prefix=useId().replace(/[^a-zA-Z0-9_-]/g,"")+"-";
  const half=garment==="Half zipper" || garment==="Zip jacket" || garment==="Fleece shirt";
  const side=isSleeve(view);
  const mirror=view==="Right"?"scale(-1 1)":undefined;
  const pieces=panels(view,half);
  const color=(part:Part)=>colors[part];
  return <>
          <defs>
            <pattern id={prefix+"nap"} width="6" height="6" patternUnits="userSpaceOnUse">
              {finish==="Sherpa fleece" ?
                <path d="M0 3Q0 0 3 1T6 3Q5 6 3 5T0 3" fill="white" fillOpacity=".12" stroke="black" strokeOpacity=".11" strokeWidth=".6"/> :
                <path d="M0 2l2-1m1 4 3-2M0 6l1-1M5 1l1-1" stroke="currentColor" strokeOpacity=".17" strokeWidth=".65"/>}
            </pattern>
            <mask id={prefix+"visibleArm"} maskUnits="userSpaceOnUse" x="-140" y="-10" width="280" height="310">
              <rect x="-140" y="-10" width="280" height="310" fill="white"/>
              {!side && pieces.map(([part,d])=>part==="Body" && <path key={part} d={d} fill="black"/>)}
            </mask>
            <clipPath id={prefix+"sleeveSurface"}>
              {pieces.filter(([name])=>name==="Sleeves").map(([name,d])=><path key={name} d={d} transform={mirror}/>)}
            </clipPath>
            <clipPath id={prefix+"fabric"}>
              {pieces.map(([part,d]) => <path key={part} d={d} transform={mirror}/>)}
            </clipPath>
          </defs>
          <g transform={mirror} stroke="#141414" strokeWidth="1.85" strokeLinejoin="round" strokeLinecap="round" fill="none">
            {pieces.map(([part,d]) => (
              <g key={part}>
                <path data-panel={part} fill={color(part)} d={d}/>
                {side && part==="Body" && pocket && <path fill={color("Kangaroo pocket")} d="M-55 164H-47Q-45 211-26 218L-27 257L-53 255Z"/>}
              </g>
            ))}
            {side ? <>
              <path d={half ? "M-35 18Q-16 27 32 19" : "M-14 10Q-18 47-38 65M46 19Q37 39 51 61"}/>
              {!half && <g>
                <path d="M-38 65L-54 109" strokeWidth="6"/>
                <path d="M-38 65L-54 109" stroke={color("Drawstring")} strokeWidth="3"/>
              </g>}
            </> : view==="Back" ? <path d={half ? "M-44 18Q0 30 44 18" : "M0 0V115"}/> : <>
              {half ? <>
                <path d="M-44 18Q0 8 44 18Q32 25 12 25Q5 25 0 27Q-5 25-12 25Q-32 25-44 18Z" fill={color("Hood lining")}/>
                <path d="M-25 24Q0 15 25 24Q19 25 12 25Q5 25 0 27Q-5 25-12 25Q-19 25-25 24Z" fill={color("Body lining")} strokeWidth="1"/>
              </> : <>
                <path d="M0 67C-23 52-40 35-40 25C-40 4 40 4 40 25C40 35 23 52 0 67Z" fill={color("Hood lining")}/>
                <path d="M-34 37C-26 25 26 25 34 37Q22 53 0 67Q-22 53-34 37Z" fill={color("Body lining")}/>
                <path d="M-49 21Q-53 43-9 66M49 21Q53 43 9 66"/>
                {[-19,19].map(x=><g key={x} transform={`translate(${x} 58)`} fill={color("Drawstring")}>
                  <rect x="-2.5" width="5" height="52" rx="2"/>
                  <rect x="-3.2" y="40" width="6.4" height="6" rx="2"/>
                </g>)}
              </>}
              {pocket && <>
                <path fill={color("Kangaroo pocket")} d="M-37 164H37Q38 196 63 218Q63 239 59 256Q0 260-59 256Q-63 239-63 218Q-38 196-37 164Z"/>
                <path d="M-27 164Q-29 215-63 227M27 164Q29 215 63 227"/>
              </>}
            </>}
          </g>
          <g clipPath={`url(#${prefix}fabric)`}>
          {finish!=="Smooth fleece" && <rect x="-130" width="260" height="290" fill={`url(#${prefix}nap)`}/>}
          {previews.map((item) => (
            <g key={item.id} mask={isSleeve(item.view)?`url(#${prefix}visibleArm)`:undefined} clipPath={isSleeve(item.view)?`url(#${prefix}sleeveSurface)`:undefined}>
            <ArtLayer item={item} active={active}/>
            </g>
          ))}
          </g>
        {view==="Front" && garment==="Fleece shirt" && <g fill="none" stroke="#141414" strokeWidth="1.4">
          <path d="M0 27V103"/>
          {[41,57,73,89].map(y=><circle key={y} cx="0" cy={y} r="1.8" fill={color("Cuffs")}/>)}
        </g>}
        {view==="Front" && garment!=="Pullover" && garment!=="Fleece shirt" && <Zipper jacket={garment==="Zip jacket"} prefix={prefix} half={half} tint={color("Zipper")}/>}

  </>;
}
