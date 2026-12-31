import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {OrderViews} from "../app/custom/builder";
import {draftSchema,pieces} from "../lib/hoodie";

const ink="#195e4a";
const topColors=Object.fromEntries(["Body","Hood","Sleeves","Drawstring","Zipper","Cuffs","Rib hem","Kangaroo pocket"].map(k=>[k,ink]));
const art={id:1,kind:"text",value:"NORTH",color:ink,size:.3,rotation:0,x:0,y:110,view:"Front"};
for(const [slug,garment] of [["mens-matching-sweat-set","Pullover"],["womens-fleece-tracksuit","Zip jacket"]]){
  const base={finish:"Smooth fleece",pocket:false};
  const top={...base,garment,colors:topColors,art:[art]};
  const pants={...base,garment:"Track pants",art:[{...art,x:35,value:"WEST",view:"Back"}],
    colors:{"Left leg":ink,"Right leg":ink,Waistband:ink,Cuffs:ink,Drawstring:ink}};
  const draft={slug,size:"M",design:{garment:"Tracksuit",top,pants}};
  const parsed=draftSchema.parse(draft);
  const html=pieces(parsed.design).map(piece=>renderToStaticMarkup(<OrderViews design={piece}/>)).join("");
  assert.equal(html.match(/<figure/g)?.length,8);
  for(const word of ["NORTH","WEST"])assert.equal(html.split(word).length,2);
  assert(!draftSchema.safeParse({...draft,design:{garment:"Tracksuit",top}}).success);
  assert(!draftSchema.safeParse({...draft,slug:"mens-fleece-shorts"}).success);
  console.log("Saved order passed",slug);
}
