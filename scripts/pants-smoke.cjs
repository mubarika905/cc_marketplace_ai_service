// Run against the local demo store with PLAYWRIGHT_MODULE and CHROME_PATH set if needed.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert=require("node:assert/strict");
const root="http://localhost:"+(process.env.PANTS_TEST_PORT||3276);
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage();
    page.setDefaultTimeout(10000);
    page.on("pageerror",err=>console.error(err.message));
    const button=name=>page.getByRole("button",{name,exact:true});
    const svg=page.locator(".hoodieSvg");
    for(const [path,style,width] of [
      ["fleece-shorts","Everyday shorts",1366],
      ["mens-fleece-shorts","Everyday shorts",375],
      ["womens-fleece-shorts","Drawcord shorts",390],
      ["fleece-pants","Wide leg",1366],
      ["womens-wide-leg-fleece-sweatpants","Wide leg",390],
      ["mens-cargo-fleece-sweatpants","Cargo joggers",375],
      ["","Pullover",1280]
    ]){
      await page.setViewportSize({width,height:850});
      await page.goto(root+"/custom/"+(path?path+"/":""));
      await svg.waitFor();
      // Generic entry points use the first available catalog item. Select the test fixture explicitly.
      if(path==="fleece-shorts" || path==="fleece-pants"){
        await page.locator(".hoodieOptions select").first().selectOption(
          path==="fleece-shorts"?"mens-fleece-shorts":"womens-wide-leg-fleece-sweatpants");
      }
      assert.equal(await svg.getAttribute("aria-label"),"Front view of "+style);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(path){
        assert.equal(await page.locator(".hoodieColorList input").count(),path.endsWith("shorts")?5:style==="Wide leg"?4:6);
        await page.getByLabel("Left leg color").fill("#458970");
        await page.locator(".hoodieDesigner").screenshot({path:".local/"+path+".png"});
      }
      for(const view of ["Back","Left","Right","Front"]){
        await button(view).click();
        assert.equal(await svg.getAttribute("aria-label"),view+" view of "+style);
      }
      await page.getByPlaceholder(/Add text to/).fill("TEAM");
      await button("Add text").click();
      await svg.locator("[data-art]").waitFor();
      if(path==="fleece-pants"||path==="fleece-shorts"){
        await page.getByLabel("Artwork rotation").press("ArrowRight");
        await page.getByLabel("Artwork size").press("ArrowRight");
        await button("Left").click();
        await page.locator('input[type=file]').first().setInputFiles({
          name:"mark.svg",mimeType:"image/svg+xml",
          buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="red"/></svg>')
        });
        const logo=svg.locator("[data-art]");
        await logo.waitFor();
        const box=await logo.boundingBox();
        const before=await logo.getAttribute("transform");
        await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
        await page.mouse.down();
        await page.mouse.move(box.x+box.width/2,box.y+box.height/2+44,{steps:6});
        await page.mouse.up();
        assert.notEqual(await logo.getAttribute("transform"),before);
        await button("Front").click();
      }
      await page.locator(".hoodiePurchase select").last().selectOption({index:1});
      await page.getByRole("button",{name:/Buy Now/}).click();
      await page.getByText("Order summary",{exact:true}).waitFor();
      if(path==="fleece-pants"||path==="fleece-shorts"){
        await button("Left").click();
        await svg.locator("[data-art] image").waitFor();
      }
      if(path==="fleece-shorts"){
        const status=await page.evaluate(async()=>{
          const draft=JSON.parse(sessionStorage.getItem("fts-shorts-checkout"));
          const response=await fetch("/api/checkout/",{method:"POST",headers:{"Content-Type":"application/json","x-custom-design":"1"},
            body:JSON.stringify({cart:[{slug:"womens-fleece-shorts",size:draft.size,qty:1}],design:draft.design,quote:true})});
          return response.status;
        });
        assert.equal(status,400);
      }
      await page.getByText("Edit design or size").click();
      await svg.locator("[data-art]").waitFor();
      if(path)assert.equal(await page.getByLabel("Left leg color").inputValue(),"#458970");
      if((path==="womens-fleece-shorts"||path==="mens-cargo-fleece-sweatpants") && process.env.TEST_DEMO_ORDER==="1"){
        await page.getByRole("button",{name:/Buy Now/}).click();
        await button("Place demo order").click();
        await page.getByText("Demo order received").waitFor();
      }
      console.log("Passed",path||"hoodie",width);
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
