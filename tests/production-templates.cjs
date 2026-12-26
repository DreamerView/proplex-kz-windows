const fs=require('node:fs');
const {compile}=require('@vue/compiler-dom');
for(const path of ['client/js/views/JobsView.js','client/js/views/JobView.js','client/js/views/ShopAdminView.js','client/js/components/JobCarts.js','client/js/components/JobLabels.js','client/js/components/JobBlank.js']){
  const code=fs.readFileSync(path,'utf8');
  let n=0;
  for(const m of code.matchAll(/template:\s*`([\s\S]*?)`\s*,/g)){
    compile(m[1],{mode:'function',onError(e){throw Error(path+': '+e.message)}});
    n++;
  }
  if(!n)throw Error('No templates '+path);
  console.log(path+': '+n+' Vue template(s) compile');
}

