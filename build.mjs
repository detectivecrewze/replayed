import {mkdir,cp} from 'node:fs/promises';
await mkdir(new URL('./dist/',import.meta.url),{recursive:true});
for(const name of ['index.html','styles.css','app.js','model.js','studio.html','studio.css','studio.js','favicon.svg','assets'])await cp(new URL(name,import.meta.url),new URL('dist/'+name,import.meta.url),{recursive:true});
console.log('Gift Pages static build ready: us-replayed/dist');
