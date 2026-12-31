import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {OrderViews} from "../app/custom/builder";
import {shortsColors} from "../app/custom/fleece-shorts/shorts-svg";
import {pantsColors} from "../app/custom/fleece-pants/pants-svg";
import {designSchema} from "../lib/hoodie";

for(const garment of ["Wide leg","Cargo joggers","Everyday shorts","Drawcord shorts"]){
  const design=designSchema.parse({
    garment,colors:garment.endsWith("shorts")?shortsColors(garment):pantsColors(garment),finish:"Brushed fleece",pocket:false,
    art:[{id:1,kind:"text",value:"TEAM",view:"Left",x:0,y:150,color:"#ffffff",rotation:30,size:.4}]
  });
  assert(design.garment!=="Tracksuit");
  const html=renderToStaticMarkup(<OrderViews design={design}/>);
  assert.equal(html.match(/<figure/g)?.length,4);
  assert.equal(html.match(/TEAM/g)?.length,1);
  assert.match(html,/rotate\(30\)/);
  assert.equal(designSchema.safeParse({...design,garment:garment==="Wide leg"?"Cargo joggers":"Wide leg"}).success,false);
  console.log("Order preview passed",garment);
}
