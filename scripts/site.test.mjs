// Selected Ascent homepage and interior regressions. Use a fresh cache
// on each visit so a hidden copy of the hero can't go unnoticed.
import {createRequire} from 'node:module';
import {strict as assert} from 'node:assert';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright-core');
const base='http://127.0.0.1:'+(process.env.PORT||4338);
const browser=await chromium.launch();
const errors=[];
try{
  for(const width of [1280,711,710,390,320]){
    const phone=width<711;
    const page=await browser.newPage({viewport:{width,height:850},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
    page.on('pageerror',err=>errors.push(err.message));
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
    await page.goto(base+'/');
    await page.locator('#poster canvas[width="'+(phone?1000:1800)+'"]').first().waitFor();
    assert.equal(await page.locator('#studies,#compare,.compare').count(),0);
    assert.ok(await page.locator('.drawn').evaluate(el=>el.clientWidth<=432));
    assert.ok(await page.locator('.intro p').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)<=24));
    assert.equal(await page.locator('body').getAttribute('data-flight'),'exposure');
    assert.equal(await page.getByRole('heading',{name:'Cem Kumral',level:1}).count(),1);
    assert.equal(await page.locator('.intro .drawn svg:visible').count(),1);
    assert.equal(await page.locator('.exhibits, .landscape, [href*="stories/inland/"]').count(),0);
    await page.evaluate(()=>document.fonts.ready);
    const bodyFace=await page.locator('.dispatch p').first().evaluate(el=>getComputedStyle(el).fontFamily);
    assert.ok(bodyFace.startsWith('Press'),bodyFace);
    assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).overscrollBehaviorY),'none');
    const capture=()=>page.locator('#poster canvas').first().evaluate(c=>c.toDataURL('image/jpeg',.45));
    const still=await capture();
    for(let i=0;i<4;i++){
      await page.mouse.wheel(0,5000);
      await page.waitForFunction(()=>scrollY>0);
      await page.mouse.wheel(0,-5100);
      await page.waitForFunction(()=>scrollY===0);
      assert.equal((await page.locator('#poster').boundingBox()).y,0);
    }
    assert.ok(still===await capture(),'The hero should survive rapid scroll returns');
    await page.locator('.dispatch .next').click();
    await page.waitForURL('**/articles/shelf/#continue');
    await page.evaluate(()=>document.fonts.ready);
    assert.ok(await page.locator('#continue').evaluate(el=>el.getBoundingClientRect().top<innerHeight/2));
    await page.goBack();
    await page.locator('.intro a').nth(1).click();
    assert.ok(page.url().endsWith('/curiosities/'));
    for(const id of ['names','switchboard']){
      const link=page.locator('.parlour .entry[href$="/'+id+'/"]');
      await link.scrollIntoViewIfNeeded();
      assert.equal(await link.locator('img').count(),0);
      assert.ok((await link.boundingBox()).width>250);
      await link.click();
      assert.ok(page.url().endsWith('/curiosities/'+id+'/'));
      await page.goBack();
    }
    for(const path of ['stories','articles','library','curiosities','stories/seconds','follow']){
      await page.goto(base+'/'+path+'/',{waitUntil:'load'});
      await page.evaluate(()=>document.fonts.ready);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' overflow at '+width);
      assert.ok(!await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>/prints\/|ridge\.webp/.test(r.name))),path+' repeated hero');
    }
    console.log(width,'Lettering, reading position, scroll returns, game links and interior checks passed.');
    await page.close();
  }
  const page=await browser.newPage({viewport:{width:1200,height:840}});
  page.on('pageerror',err=>errors.push(err.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await page.goto(base);
  const canvas=page.locator('#poster canvas').first();
  await page.waitForSelector('canvas.grain[data-ready]');
  await page.waitForTimeout(300);
  const before=await canvas.evaluate(c=>c.toDataURL());
  await page.mouse.move(840,180);
  await page.waitForTimeout(550);
  assert.notEqual(await canvas.evaluate(c=>c.toDataURL()),before,'Stars should respond to a brush');
  await page.locator('#shuffle').click();
  await page.goto(base+'/library/');
  await page.locator('.refine').click();
  await page.selectOption('select[name=genre]','Horror');
  assert.equal(await page.locator('.book:visible').count(),1);
  await page.locator('.book:visible').click();
  await page.locator('[data-back]').click();
  assert.equal(await page.locator('.book:visible').count(),1);
  await page.goto(base+'/curiosities/names/');
  await page.locator('[data-choice]').first().click();
  await page.locator('#quiz-next').click();
  await page.goto(base+'/curiosities/switchboard/');
  await page.locator('[data-cell]').first().click();
  assert.match(await page.locator('output').innerText(),/1 move/);
  assert.deepEqual(errors,[]);
  console.log('Sky interaction, shelves, quiz and puzzle passed.');
}finally{await browser.close()}
