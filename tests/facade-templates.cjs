const fs=require('node:fs'),{compile}=require('@vue/compiler-dom');
for(const path of ['client/js/views/ConstructorView.js','client/js/views/BasesView.js','client/js/components/FacadeWorkshop.js','client/js/components/GlazingGuide.js']){
  const code=fs.readFileSync(path,'utf8');let n=0;
  for(const m of code.matchAll(/template:\s*`([\s\S]*?)`\s*[,}]/g)){
    compile(m[1],{mode:'function',onError(e){throw Error(path+': '+e.message)}});n++;
  }
  if(!n)throw Error('No template '+path);console.log(path+': '+n+' templates compiled');
}
