import { products,live } from "@/lib/server";
import {suitProduct,editorFor,editors,type EditorKind} from "@/lib/hoodie";
import Builder from "./builder";
import Paper from "../paper";
import "./custom.css";

export default async function Designer({checkout=false,slug,kind="hoodie"}:{kind?:EditorKind;checkout?:boolean;slug?:string}) {
  const choices=(await products()).filter(p=>{
    const editor=editorFor(p.slug,p.category);
    return p.category===(suitProduct(p.slug)?.category??editors[editor].category) && (checkout || editor===kind);
  })
    .map(p=>({slug:p.slug,category:p.category,name:p.name,price:p.price,sizes:p.sizes.filter(size=>!p.stock || p.stock[size]>0)}))
    .filter(p=>p.sizes.length);
  if(kind==="tracksuit")choices.sort((a,b)=>Number(suitProduct(a.slug)?.category==="tracksuits")-Number(suitProduct(b.slug)?.category==="tracksuits"));
  return <Paper><Builder kind={kind} choices={choices} checkout={checkout} live={live} slug={slug}/></Paper>;
}
