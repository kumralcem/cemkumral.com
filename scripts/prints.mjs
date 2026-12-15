// Regenerate the stills and the transparent mountain engravings directly
// from the art program. No running server or remote assets are needed.
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {sky} from './sky.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright-core');
const dir=fileURLToPath(new URL('../public/assets/prints/',import.meta.url));
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch();
try{
  const page=await browser.newPage({reducedMotion:'reduce'});
  await page.setContent('<section><canvas></canvas><canvas class="grain"></canvas></section>');
  await page.addScriptTag({content:sky});
  {
    const name="exposure";

    for(const width of [1800,1000]){
      const [still,range]=await page.evaluate(({name,width})=>{
        const el=document.querySelector('section');
        el.style.cssText=width===1800?'width:900px;height:432px':'width:500px;height:695px';
        const stop=fly(el);
        const canvas=el.firstChild,ctx=canvas.getContext('2d');
        ctx.globalCompositeOperation='overlay';ctx.globalAlpha=.6;
        ctx.drawImage(el.lastChild,0,0);
        const result=[canvas,terrainCache.get(name+'-'+width)].map(c=>c.toDataURL().split(',')[1]);
        stop();return result;
      },{width,name});
      const write=(data,suffix,quality)=>sharp(Buffer.from(data,'base64')).webp({quality}).toFile(`${dir}${name}-${width}${suffix}.webp`);
      await write(still,'',86);
      await write(range,'-range',96);
    }
    console.log('Engraved',name);
  }
}finally{await browser.close()}
