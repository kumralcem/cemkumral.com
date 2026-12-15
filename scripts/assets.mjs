import {rmSync,copyFileSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import sharp from 'sharp';
import {sky} from './sky.mjs';
import {coverArt,print} from './covers.mjs';
import {books} from '../src/data/sample-books.mjs';
const root='public/assets/';
rmSync(root+"generated",{recursive:true,force:true});
mkdirSync(root+'generated',{recursive:true});
writeFileSync(root+'generated/night.js',sky+'\n'+readFileSync('src/sky/start.js','utf8'));
for(const name of ['newsreader','manrope','space-grotesk']){
  const base='node_modules/@fontsource-variable/'+name;
  copyFileSync(base+'/LICENSE',root+'generated/'+name+'-LICENSE.txt');
  for(const set of ['latin','latin-ext'])for(const style of ['normal','italic']){
    if(name!=='newsreader'&&style==='italic')continue;
    const axis=name==='newsreader'?'standard':'wght';
    copyFileSync(base+'/files/'+name+'-'+set+'-'+axis+'-'+style+'.woff2',
      root+'generated/'+name+'-'+set+'-'+style+'.woff2');
  }
}
for(const width of [1000,1800]){
  await sharp(root+'prints/exposure-'+width+'.webp').resize(width/4).webp({quality:64}).toFile(root+'generated/sky-'+width+'.webp');
}
if(!process.argv.includes('--release')){
  for(const book of books){
    const art=coverArt(book.number);
    await print(art,root+'generated/'+book.id+'.webp',580,82);
    await print(art,root+'generated/'+book.id+'-small.webp',340,75,14);
  }
}
