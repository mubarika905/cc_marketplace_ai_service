const {chromium}=require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert=require("node:assert/strict");
const root="http://localhost:"+(process.env.PANTS_TEST_PORT||3276);
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
  try{
    const page=await browser.newPage();
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const button=name=>page.getByRole("button",{name,exact:true});
    const svg=page.locator(".hoodieSvg");
    const buy=page.getByRole("button",{name:/Buy Now/});
    const add=async value=>{
      await page.getByPlaceholder(/Add text to/).fill(value);
      await button("Add text").click();
      await svg.getByText(value).waitFor();
    };
    for(const [path,top,width,price] of [
      ["fleece-tracksuits","Hoodie",1366,112],
      ["mens-matching-sweat-set","Hoodie",390,118],
      ["womens-matching-sweat-set","Hoodie",375,112],
      ["mens-fleece-tracksuit","Jacket",1366,128],
      ["womens-fleece-tracksuit","Jacket",375,128]
    ]){
      await page.setViewportSize({width,height:850});
      await page.goto(root+"/custom/"+path+"/");
      await svg.waitFor();
      if(path==="fleece-tracksuits")await page.getByLabel("Tracksuit style").selectOption("womens-matching-sweat-set");
      assert.equal(await svg.getAttribute("aria-label"),"Front view of Tracksuit");
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert((await buy.textContent()).includes("$"+price+".00"));
      await page.screenshot({path:".local/"+path+".png"});
      for(const view of ["Back","Left","Right","Front"]){
        await button(view).click();
        assert.equal(await svg.getAttribute("aria-label"),view+" view of Tracksuit");
      }
      await button(top).click();
      await page.getByLabel("Body color",{exact:true}).fill("#195e4a");
      await page.getByRole("button",{name:/Match pants/}).click();
      await add("NORTH");
      await button("Pants").click();
      assert.equal(await page.getByLabel("Left leg color").inputValue(),"#195e4a");
      await page.getByLabel("Right leg color").fill("#ae5810");
      assert.equal(await svg.locator("[data-art]").count(),0);
      await add("WEST");
      await button("Set").click();
      assert.equal(await svg.locator("[data-art]").count(),2);
      await page.locator(".hoodiePurchase select").selectOption({index:1});
      await buy.click();
      await page.getByText("Order summary",{exact:true}).waitFor();
      assert.equal(await svg.locator("[data-art]").count(),2);
      assert((await page.locator(".designReview").innerText()).includes("Track pants"));
      if(path==="mens-fleece-tracksuit"){
        const status=await page.evaluate(async()=>{
          const draft=JSON.parse(sessionStorage.getItem("fts-tracksuit-checkout"));
          const res=await fetch("/api/checkout/",{method:"POST",headers:{"Content-Type":"application/json","x-custom-design":"1"},
            body:JSON.stringify({cart:[{slug:"mens-matching-sweat-set",size:draft.size,qty:1}],design:draft.design,quote:true})});
          return res.status;
        });
        assert.equal(status,400);
      }
      await page.getByText("Edit design or size").click();
      await svg.waitFor();
      assert.equal(await svg.locator("[data-art]").count(),2);
      await button("Pants").click();
      assert.equal(await page.getByLabel("Right leg color").inputValue(),"#ae5810");
      await svg.getByText("WEST").waitFor();
      await button(top).click();
      await svg.getByText("NORTH").waitFor();
      if(["fleece-tracksuits","mens-fleece-tracksuit"].includes(path) && process.env.TEST_DEMO_ORDER==="1"){
        await buy.click();
        await button("Place demo order").click();
        await page.getByText("Demo order received").waitFor();
      }
      console.log("Passed",path,width);
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
