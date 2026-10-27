import fs from 'node:fs/promises';
await fs.rm('dist',{recursive:true,force:true});
await fs.mkdir('dist/server',{recursive:true});await fs.mkdir('dist/client',{recursive:true});
for(const file of ['index.html','styles.css','app.js','calculations.js','food-catalog.js','theme.js','theme.css','auth-ui.js','auth.css','improvements.js','improvements.css','personal-ui.js','personal.css']){await fs.copyFile('src/client/'+file,'dist/client/'+file)}
await fs.copyFile('src/personal.js','dist/client/personal.js');await fs.copyFile('src/worker.js','dist/server/index.js');await fs.copyFile('src/phone-auth.js','dist/server/phone-auth.js');
await fs.writeFile('dist/server/engine.js',(await fs.readFile('src/client/food-catalog.js','utf8'))+'\n'+(await fs.readFile('src/client/calculations.js','utf8'))+'\nexport default globalThis.CalorieEngine;\n');await fs.writeFile('dist/server/personal-engine.js',(await fs.readFile('src/personal.js','utf8'))+'\nexport default globalThis.PersonalEngine;\n');
await fs.writeFile('dist/server/wrangler.json',JSON.stringify({name:'calmargin',main:'index.js',compatibility_date:'2026-08-01',assets:{directory:'../client',binding:'ASSETS',run_worker_first:['/api/*']},r2_buckets:[{binding:'BUCKET',bucket_name:'sites-managed'}]},null,2));
console.log('CalMargin Worker and client built');
