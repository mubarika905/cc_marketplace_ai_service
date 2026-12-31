import { z } from "zod";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const outerColors = z.enum(["Body","Sleeves","Cuffs","Hood","Rib hem","Kangaroo pocket","Drawstring","Zipper"]);
const hoodieColors = z.union([
  z.record(z.enum([...outerColors.options,"Hood lining","Body lining"] as const),hex),
  z.record(outerColors,hex).transform(colors=>({
    ...colors,"Hood lining":colors.Hood,"Body lining":colors.Hood,
  })),
]);
const hoodieSchema = z.object({
  garment:z.enum(["Pullover","Full zipper","Half zipper"]),
  finish:z.enum(["Smooth fleece","Brushed fleece","Sherpa fleece"]),
  pocket:z.boolean(),
  colors:hoodieColors,
  art:z.array(z.object({
    id:z.number().int(),view:z.enum(["Front","Back","Left","Right"]),
    x:z.number().min(-140).max(140),y:z.number().min(-10).max(300),
    size:z.number().positive().max(1.5),rotation:z.number().min(-180).max(180),
    decoration:z.enum(["Print","Embroidery"]).default("Print"),
  }).and(z.discriminatedUnion("kind",[
    z.object({kind:z.literal("text"),value:z.string().trim().min(1).max(40),color:hex}),
    z.object({kind:z.literal("logo"),value:z.string().regex(/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/]+=*$/),color:z.literal("")}),
  ]))).max(100)
});

export const pantsPath="/custom/fleece-pants/";
export const pantsKey="fts-pants-checkout";
export function pantsStyle(slug:string){
  if(slug==="womens-wide-leg-fleece-sweatpants")return "Wide leg";
  if(slug==="mens-cargo-fleece-sweatpants")return "Cargo joggers";
}
export function bottomStyle(slug:string){
  if(slug==="mens-fleece-shorts")return "Everyday shorts";
  if(slug==="womens-fleece-shorts")return "Drawcord shorts";
  return pantsStyle(slug);
}
export function suitProduct(slug:string){
  switch(slug){
    case "womens-matching-sweat-set":return {category:"sets",color:"#c48f95"} as const;
    case "mens-matching-sweat-set":return {category:"sets",color:"#234e41"} as const;
    case "mens-fleece-tracksuit":return {category:"tracksuits",color:"#1c2e49"} as const;
    case "womens-fleece-tracksuit":return {category:"tracksuits",color:"#bdd5dd"} as const;
  }
}
export const editors={
  tracksuit:{path:"/custom/fleece-tracksuits/",key:"fts-tracksuit-checkout",checkout:"/checkout/?tracksuit=1",label:"fleece tracksuit",category:"tracksuits"},
  hoodie:{path:"/custom/",key:"fts-hoodie-checkout",checkout:"/checkout/",label:"hoodie",category:"hoodies"},
  pants:{path:pantsPath,key:pantsKey,checkout:"/checkout/?pants=1",label:"fleece pants",category:"sweatpants"},
  shorts:{path:"/custom/fleece-shorts/",key:"fts-shorts-checkout",checkout:"/checkout/?shorts=1",label:"fleece shorts",category:"shorts"},
  shirt:{path:"/custom/fleece-shirts/",key:"fts-shirt-checkout",checkout:"/checkout/?shirt=1",label:"fleece shirt",category:"shirts"}
};
export type EditorKind=keyof typeof editors;
export function editorFor(slug:string,category?:string):EditorKind{
  if(suitProduct(slug))return "tracksuit";
  if(category==="shirts" || (!category && /shirt/i.test(slug)))return "shirt";
  return pantsStyle(slug)?"pants":bottomStyle(slug)?"shorts":"hoodie";
}
const legColors=z.object({"Left leg":hex,"Right leg":hex,Waistband:hex,Drawstring:hex});
const shortsColors=legColors.extend({"Pocket trim":hex}).strict();
const cargoColors=legColors.extend({"Cargo pockets":hex,Cuffs:hex});
const pantsSchema=hoodieSchema.pick({art:true,finish:true}).extend({pocket:z.literal(false)});
const singleSchema=z.union([
  hoodieSchema,
  hoodieSchema.extend({garment:z.literal("Fleece shirt"),pocket:z.literal(false)}),
  pantsSchema.extend({garment:z.enum(["Everyday shorts","Drawcord shorts"]),colors:shortsColors}),
  pantsSchema.extend({garment:z.literal("Wide leg"),colors:legColors.strict()}),
  pantsSchema.extend({garment:z.literal("Cargo joggers"),colors:cargoColors.strict()})
]);
const topSchema=hoodieSchema.extend({garment:z.enum(["Pullover","Zip jacket"])});
const trackPants=pantsSchema.extend({garment:z.literal("Track pants"),colors:legColors.extend({Cuffs:hex}).strict()});
const suitSchema=z.object({
  garment:z.literal("Tracksuit"),top:topSchema,pants:trackPants
}).refine(s=>s.top.finish===s.pants.finish && (s.top.garment!=="Zip jacket" || !s.top.pocket));
export const designSchema=z.union([singleSchema,suitSchema]);
export type Hoodie=z.infer<typeof hoodieSchema>|z.infer<typeof topSchema>;
export type Piece=z.infer<typeof singleSchema>|z.infer<typeof topSchema>|z.infer<typeof trackPants>;
export function pieces(design:Design):Piece[]{
  return design.garment==="Tracksuit"?[design.top,design.pants]:[design];
}
export function matchesProduct(slug:string,design:Design,category?:string){
  const suit=suitProduct(slug);
  if(design.garment==="Tracksuit")return !!suit && design.top.garment===(suit.category==="sets"?"Pullover":"Zip jacket");
  if(suit)return false;
  if(design.garment==="Fleece shirt")return editorFor(slug,category)==="shirt";
  return "Body" in design.colors ? editorFor(slug,category)==="hoodie" : bottomStyle(slug)===design.garment;
}
export type Design = z.infer<typeof designSchema>;
export const teamSchema = z.array(z.object({
  name:z.string().trim().max(40),
  number:z.string().trim().max(6),
  size:z.string().min(1).max(12),
}).refine(member=>!!(member.name || member.number),"Add a name or number.")).max(30);
export type TeamMember = z.infer<typeof teamSchema>[number];
export function teamCart(team: TeamMember[], slug: string) {
  return [...new Set(team.map(member => member.size))].map(size => ({
    slug, size, qty: team.filter(member => member.size === size).length,
  }));
}
export function matchesTeamCart(team: TeamMember[], cart: {slug:string;size:string;qty:number}[], slug:string) {
  const expected = teamCart(team, slug);
  return cart.length === expected.length && cart.every(line =>
    line.slug === slug && expected.some(row => row.size === line.size && row.qty === line.qty),
  );
}
export const teamPlacementSchema = z.enum(["Front","Back"]);
export const draftSchema = z.object({design:designSchema,slug:z.string(),size:z.string(),category:z.string().optional(),team:teamSchema.optional(),teamPlacement:teamPlacementSchema.default("Back")}).refine(d=>matchesProduct(d.slug,d.design,d.category));
export type Draft = z.infer<typeof draftSchema>;
export const draftKey = editors.hoodie.key;
export const designLimit = 3000000;

export function colorName(hex:string) {
  const palette:Record<string,string> = {
    Black:"000000",White:"ffffff",Gray:"808080",Silver:"c0c0c0",Charcoal:"303030",Cream:"fffdd0",
    Red:"ff0000",Maroon:"800000",Burgundy:"800020",Coral:"ff7f50",Orange:"ff8000",Gold:"daa520",
    Yellow:"ffff00",Beige:"e6d5b8",Brown:"804020",Pink:"ffc0cb","Hot pink":"ff69b4",
    Purple:"800080",Lavender:"c4aff0",Magenta:"ff00ff",Blue:"0000ff",Navy:"000080",
    "Sky blue":"87ceeb",Teal:"008080",Cyan:"00ffff",Green:"008000",Lime:"00ff00",
    Olive:"808000",Mint:"98ffbb", "Forest green":"164530"
  };
  const rgb = (v:string)=>[0,2,4].map(i=>parseInt(v.slice(i,i+2),16));
  const channels=rgb(hex.slice(1));
  const distance=(v:string)=>rgb(v).reduce((sum,n,i)=>sum+(n-channels[i])**2,0);
  return Object.keys(palette).reduce((a,b)=>distance(palette[a])<=distance(palette[b])?a:b);
}
