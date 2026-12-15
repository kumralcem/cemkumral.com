import {readFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('../src/sky/'+name+'.js', import.meta.url),'utf8');
// The painting helpers share a drawing context scoped to a single canvas.
export const sky=read('light')+'\n'+read('sky').replace(/\/\* (INK|PAINT|VALLEY|CATALOGUE) \*\//g,(_,name)=>
  read(({PAINT:'painting',CATALOGUE:'atlas'})[name]||name.toLowerCase()));
