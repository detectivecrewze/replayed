import {mkdir,cp,writeFile} from 'node:fs/promises';
await mkdir(new URL('./dist/',import.meta.url),{recursive:true});
for(const name of ['index.html','styles.css','app.js','model.js','studio.html','studio.css','studio.js','admin.html','admin.css','admin.js','favicon.svg','assets'])await cp(new URL(name,import.meta.url),new URL('dist/'+name,import.meta.url),{recursive:true});
await writeFile(new URL('dist/runtime-config.js',import.meta.url),`window.US_REPLAYED_API_ORIGIN=${JSON.stringify(process.env.US_REPLAYED_API_ORIGIN || 'https://api-us.for-you-always.my.id')};\n`);
console.log('Gift Pages static build ready: us-replayed/dist');
