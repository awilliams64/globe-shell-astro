import * as esbuild from 'esbuild';
const KEEP=new Set(['play-arrow','pause','skip-previous','repeat','zoom-in','zoom-out','navigation','gps-fixed','close','satellite-transmit','apps','public']);
const iconFilter={name:'icons',setup(b){
  b.onResolve({filter:/^\.\/[a-z0-9-]+\.js$/},a=>{
    if(!/rux-icon2\.js$/.test(a.importer))return;
    const n=a.path.slice(2,-3);if(KEEP.has(n))return;
    return {path:n,namespace:'empty'};});
  b.onLoad({filter:/.*/,namespace:'empty'},()=>({contents:'export default undefined;',loader:'js'}));}};
await esbuild.build({entryPoints:['entry.js'],bundle:true,minify:true,format:'iife',outfile:'astro.bundle.js',plugins:[iconFilter],legalComments:'none',logLevel:'warning'});
