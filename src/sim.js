/* ==========================================================================
   Globe Shell · sim module
   Real UTC clock, SGP4 orbit propagation (satellite.js), orbit paths,
   ground tracks and wireframe 3D models (built-in or glTF/GLB).
   Shared by the plain and Astro shells; talks to the page only through
   window.VIZ (drawing, camera, focus, clock) and VIZ.ui (panel controls).
   ========================================================================== */
(()=>{
const V=window.VIZ, SAT=window.satellite;
if(!V||!SAT){console.error('sim: VIZ or satellite.js missing');return;}
const {RE,proj,unit,cross,dot,norm,label,toLL}=V;
const MU=398600.4418, TAU=Math.PI*2, D2R=Math.PI/180, R2D=180/Math.PI;
const P=[0,0,0,0],Q=[0,0,0,0];

/* ---------- state ---------- */
const SIM={sats:[],orbits:true,tracks:false,models:true,labels:true,model:null};
const PALETTE=['c1','c2','c3','c4','c5','c6'];
let nextColor=0;

/* ---------- time ---------- */
const simDate=t=>new Date(V.epoch()+t*1000);
// Earth-fixed from inertial: rotate by Greenwich sidereal angle
function eciToEcef(p,g,out){const c=Math.cos(g),s=Math.sin(g);out[0]=p.x*c+p.y*s;out[1]=-p.x*s+p.y*c;out[2]=p.z;return out;}

/* ---------- satellites ---------- */
function periodMin(rec){return TAU/rec.no;}           // rec.no: rad/min
function addSat(name,rec,meta={}){
  if(!rec||rec.error){console.warn('sim: bad elements for',name,rec&&rec.error);return null;}
  const s={id:'s'+(SIM.sats.length+1)+'-'+Math.random().toString(36).slice(2,6),name:(name||('SAT '+rec.satnum)).trim(),rec,
    col:meta.col||PALETTE[(nextColor++)%PALETTE.length],source:meta.source||'TLE',pos:[0,0,0],vel:[0,0,0],ok:false,cache:null,track:null};
  SIM.sats.push(s);renderList();return s;}
function propagateTo(s,date,g){const pv=SAT.propagate(s.rec,date);
  if(!pv||!pv.position||typeof pv.position==='boolean'){s.ok=false;return false;}
  eciToEcef(pv.position,g,s.pos);eciToEcef(pv.velocity,g,s.vel);s.eci=pv.position;s.veci=pv.velocity;s.ok=true;return true;}
function satAt(s,t){const d=simDate(t),pv=SAT.propagate(s.rec,d);if(!pv||!pv.position||typeof pv.position==='boolean')return null;
  return eciToEcef(pv.position,SAT.gstime(d),[0,0,0]);}

// orbit path: one period of inertial positions around now, redrawn in today's Earth-fixed frame
function orbitPath(s,t){const T=periodMin(s.rec)*60,step=T/180;
  if(!s.cache||Math.abs(t-s.cache.t)>T/6){const pts=[];
    for(let k=-90;k<=90;k++){const pv=SAT.propagate(s.rec,simDate(t+k*step));if(pv&&pv.position&&typeof pv.position!=='boolean')pts.push(pv.position);}
    s.cache={t,pts};}
  return s.cache.pts;}
// ground track: sub-satellite points, half a period back and one period ahead (capped at 6 h)
function groundTrack(s,t){const T=Math.min(periodMin(s.rec)*60,21600),step=T/120;
  if(!s.track||Math.abs(t-s.track.t)>step*2){const pts=[];
    for(let k=-60;k<=120;k++){const d=simDate(t+k*step),pv=SAT.propagate(s.rec,d);if(!pv||!pv.position||typeof pv.position==='boolean')continue;
      const e=eciToEcef(pv.position,SAT.gstime(d),[0,0,0]),u=unit(e);pts.push([u[0]*RE,u[1]*RE,u[2]*RE,k]);}
    s.track={t,pts};}
  return s.track.pts;}

/* ---------- loaders: TLE text and CelesTrak OMM JSON ---------- */
function parseTLE(text){const L=text.split(/\r?\n/).map(l=>l.replace(/\s+$/,'')).filter(l=>l.trim());const out=[];
  for(let i=0;i<L.length;i++){if(L[i].startsWith('1 ')&&L[i+1]&&L[i+1].startsWith('2 ')){
      const nm=i>0&&!L[i-1].startsWith('1 ')&&!L[i-1].startsWith('2 ')?L[i-1].replace(/^0 /,''):null;
      out.push({name:nm,rec:SAT.twoline2satrec(L[i],L[i+1])});i++;}}
  return out;}
function parseOMM(text){let j=JSON.parse(text);if(!Array.isArray(j))j=[j];return j.map(o=>({name:o.OBJECT_NAME,rec:SAT.json2satrec(o)}));}
function loadElements(text,source){text=text.trim();if(!text)return 0;let list=[];
  try{list=text.startsWith('[')||text.startsWith('{')?parseOMM(text):parseTLE(text);}catch(e){setStatus(`Couldn't read the elements: ${e.message}`,true);return 0;}
  let n=0,old=0;list.forEach(o=>{const s=addSat(o.name,o.rec,{source});if(s){n++;if(Math.abs(epochMs(o.rec)-V.epoch())>30*864e5)old++;}});
  setStatus(n?`Added ${n} satellite${n>1?'s':''}.`+(old?` ${old} ha${old>1?'ve':'s'} elements more than 30 days from the time window, so ${old>1?'their':'its'} positions are rough or missing.`:''):'No TLE or OMM records found. Paste two-line elements (with an optional name line) or CelesTrak OMM JSON.',!n);
  return n;}

/* ---------- sample orbits (notional elements, epoch = window start) ---------- */
function omm(name,id,alt,ecc,inc,raan,argp,ma,revDay){const a=RE+alt,n=revDay||Math.sqrt(MU/a**3)*86400/TAU;
  return{OBJECT_NAME:name,OBJECT_ID:'NOTIONAL',NORAD_CAT_ID:id,EPOCH:new Date(V.epoch()).toISOString().replace('Z',''),
    MEAN_MOTION:n,ECCENTRICITY:ecc,INCLINATION:inc,RA_OF_ASC_NODE:raan,ARG_OF_PERICENTER:argp,MEAN_ANOMALY:ma,
    EPHEMERIS_TYPE:0,CLASSIFICATION_TYPE:'U',ELEMENT_SET_NO:999,REV_AT_EPOCH:0,BSTAR:0,MEAN_MOTION_DOT:0,MEAN_MOTION_DDOT:0};}
function addSamples(){const list=[
    omm('LEO-51 (ISS-like)',90001,420,0.0005,51.6,40,0,0),
    omm('SSO-98 (polar imager)',90002,700,0.001,98.2,120,90,180),
    omm('MEO-55 (GPS-like)',90003,20180,0.002,55,200,0,60,2.0056),
    omm('GEO-105W',90004,35786,0.0002,0.05,0,0,((SAT.gstime(new Date(V.epoch()))*R2D-105)%360+360)%360,1.0027),
    omm('HEO-63 (Molniya)',90005,0,0.72,63.4,280,270,180,2.0057)];
  list.forEach(o=>addSat(o.OBJECT_NAME,SAT.json2satrec(o),{source:'Sample (notional)'}));
  setStatus('Added 5 sample orbits. Elements are notional, with their epoch at the start of the time window.');}

/* ---------- wireframe models ---------- */
// model: {name, v:[[x,y,z]...] meters, e:[[i,j]...], r: bounding radius m}. Axes: +X along-track, +Y zenith, +Z = X × Y.
function boxEdges(v,e,cx,cy,cz,sx,sy,sz){const b=v.length;
  for(const dx of[-1,1])for(const dy of[-1,1])for(const dz of[-1,1])v.push([cx+dx*sx/2,cy+dy*sy/2,cz+dz*sz/2]);
  [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]].forEach(([a,c])=>e.push([b+a,b+c]));}
function defaultModel(){const v=[],e=[];
  boxEdges(v,e,0,0,0,1.4,1.6,1.4);                                       // bus
  for(const side of[-1,1]){                                              // solar wings along ±Z
    const z0=side*0.8,z1=side*5.6,b=v.length;
    v.push([0,0,side*0.7],[0,0,z0]);e.push([b,b+1]);                     // yoke
    const c=v.length;v.push([-0.9,0,z0],[0.9,0,z0],[0.9,0,z1],[-0.9,0,z1]);e.push([c,c+1],[c+1,c+2],[c+2,c+3],[c+3,c]);
    for(let k=1;k<4;k++){const z=z0+(z1-z0)*k/4,d=v.length;v.push([-0.9,0,z],[0.9,0,z]);e.push([d,d+1]);}
    const f=v.length;v.push([0,0,z0],[0,0,z1]);e.push([f,f+1]);}
  // sensor telescope pointing at nadir (-Y)
  const ring=(y,r,n)=>{const b=v.length;for(let k=0;k<n;k++){const a=k/n*TAU;v.push([Math.cos(a)*r,y,Math.sin(a)*r]);e.push([b+k,b+(k+1)%n]);}return b;};
  const r1=ring(-0.8,0.45,12),r2=ring(-1.7,0.38,12);for(let k=0;k<12;k+=3)e.push([r1+k,r2+k]);
  // comms dish on the zenith face
  const d1=ring(1.25,0.6,14),hub=v.length;v.push([0,0.8,0],[0,1.55,0]);e.push([hub,hub+1]);for(let k=0;k<14;k+=2)e.push([hub,d1+k]);
  return{name:'Built-in satellite',v,e,r:5.8};}

// glTF 2.0 / GLB: triangles → feature edges (silhouette-ish wireframe), centered, meters
function parseGLTF(buf,fileName){
  const u8=new Uint8Array(buf);let json,bin=null;
  const magic=String.fromCharCode(...u8.slice(0,4));
  if(magic==='glTF'){const dv=new DataView(buf);let o=12;
    while(o<dv.byteLength){const len=dv.getUint32(o,true),type=dv.getUint32(o+4,true),body=buf.slice(o+8,o+8+len);
      if(type===0x4E4F534A)json=JSON.parse(new TextDecoder().decode(body));else if(type===0x004E4942)bin=body;o+=8+len;}}
  else json=JSON.parse(new TextDecoder().decode(u8));
  if(!json)throw new Error('no glTF JSON found');
  const buffers=(json.buffers||[]).map((b,i)=>{if(b.uri===undefined)return bin;
    const m=/^data:.*?;base64,(.*)$/.exec(b.uri);if(!m)throw new Error('external .bin files are not supported: use a .glb or a .gltf with embedded buffers');
    const s=atob(m[1]),a=new Uint8Array(s.length);for(let k=0;k<s.length;k++)a[k]=s.charCodeAt(k);return a.buffer;});
  const CT={5120:[Int8Array,1],5121:[Uint8Array,1],5122:[Int16Array,2],5123:[Uint16Array,2],5125:[Uint32Array,4],5126:[Float32Array,4]};
  const NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
  function read(ai){const a=json.accessors[ai],bv=json.bufferViews[a.bufferView],[T,sz]=CT[a.componentType],nc=NC[a.type];
    const base=(bv.byteOffset||0)+(a.byteOffset||0),stride=bv.byteStride||sz*nc,src=buffers[bv.buffer],out=new Float64Array(a.count*nc),dv=new DataView(src);
    const get={5120:'getInt8',5121:'getUint8',5122:'getInt16',5123:'getUint16',5125:'getUint32',5126:'getFloat32'}[a.componentType];
    for(let i=0;i<a.count;i++)for(let c=0;c<nc;c++)out[i*nc+c]=dv[get](base+i*stride+c*sz,true);return out;}
  const mmul=(a,b)=>{const o=new Array(16).fill(0);for(let r=0;r<4;r++)for(let c=0;c<4;c++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o;};
  const trs=n=>{if(n.matrix)return n.matrix.slice();const[tx,ty,tz]=n.translation||[0,0,0],[x,y,z,w]=n.rotation||[0,0,0,1],[sx,sy,sz]=n.scale||[1,1,1];
    return[(1-2*(y*y+z*z))*sx,2*(x*y+z*w)*sx,2*(x*z-y*w)*sx,0,2*(x*y-z*w)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+x*w)*sy,0,2*(x*z+y*w)*sz,2*(y*z-x*w)*sz,(1-2*(x*x+y*y))*sz,0,tx,ty,tz,1];};
  const V3=[],tris=[];
  function addMesh(mi,M){(json.meshes[mi].primitives||[]).forEach(p=>{if((p.mode??4)!==4||p.attributes.POSITION===undefined)return;
    const pos=read(p.attributes.POSITION),b=V3.length,n=pos.length/3;
    for(let i=0;i<n;i++){const x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];V3.push([M[0]*x+M[4]*y+M[8]*z+M[12],M[1]*x+M[5]*y+M[9]*z+M[13],M[2]*x+M[6]*y+M[10]*z+M[14]]);}
    const idx=p.indices!==undefined?read(p.indices):Float64Array.from({length:n},(_,i)=>i);
    for(let i=0;i+2<idx.length;i+=3)tris.push([b+idx[i],b+idx[i+1],b+idx[i+2]]);});}
  const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  function walk(ni,M){const n=json.nodes[ni],W=mmul(M,trs(n));if(n.mesh!==undefined)addMesh(n.mesh,W);(n.children||[]).forEach(c=>walk(c,W));}
  const sc=json.scenes&&json.scenes[json.scene||0];
  if(sc)sc.nodes.forEach(n=>walk(n,I));else(json.meshes||[]).forEach((_,i)=>addMesh(i,I));
  if(!tris.length)throw new Error('no triangle meshes found');
  // weld vertices so shared edges line up, then keep edges on borders or sharp creases (> 25°)
  let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];V3.forEach(p=>{for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],p[k]);mx[k]=Math.max(mx[k],p[k]);}});
  const span=Math.max(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])||1,q=span*1e-5,key=p=>p.map(c=>Math.round(c/q)).join(',');
  const map=new Map(),W=[],remap=V3.map(p=>{const k=key(p);if(!map.has(k)){map.set(k,W.length);W.push(p);}return map.get(k);});
  const edges=new Map();
  tris.forEach(t=>{const[a,b,c]=t.map(i=>remap[i]);if(a===b||b===c||a===c)return;
    const n=unit(cross([W[b][0]-W[a][0],W[b][1]-W[a][1],W[b][2]-W[a][2]],[W[c][0]-W[a][0],W[c][1]-W[a][1],W[c][2]-W[a][2]]));if(!n.every(Number.isFinite))return;
    [[a,b],[b,c],[c,a]].forEach(([i,j])=>{const k=i<j?i+'_'+j:j+'_'+i;const ex=edges.get(k);if(ex)ex.push(n);else edges.set(k,[n]);});});
  const cosT=Math.cos(25*D2R),E=[];
  edges.forEach((ns,k)=>{if(ns.length===1||ns.some(n=>Math.abs(dot(n,ns[0]))<cosT)){const[i,j]=k.split('_').map(Number);E.push([i,j]);}});
  if(E.length>40000)E.length=40000;
  const c=[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2];let r=0;
  const v=W.map(p=>{const o=[p[0]-c[0],p[1]-c[1],p[2]-c[2]];r=Math.max(r,norm(o));return o;});
  return{name:fileName,v,e:E,r:r||1};}

/* ---------- drawing ---------- */
const MIN_PX=36, MAX_PX=220;   // Cesium-style minimumPixelSize / cap for the model's bounding sphere
function drawModel(g,s,m,col,emph){const cam=V.camera();
  const pxkm=V.pxPerKm(s.pos);if(!(pxkm>0))return;
  const realPx=m.r/1000*pxkm,wantPx=Math.min(MAX_PX,Math.max(MIN_PX,realPx)),k=wantPx/pxkm/m.r;   // km per model meter
  const Y=unit(s.pos),vv=s.vel,X0=[vv[0]-Y[0]*dot(vv,Y),vv[1]-Y[1]*dot(vv,Y),vv[2]-Y[2]*dot(vv,Y)];
  const X=norm(X0)>1e-9?unit(X0):unit(cross(Y,[0,0,1])),Z=cross(X,Y);
  const sp=m.v.map(p=>{const w=[s.pos[0]+k*(p[0]*X[0]+p[1]*Y[0]+p[2]*Z[0]),s.pos[1]+k*(p[0]*X[1]+p[1]*Y[1]+p[2]*Z[1]),s.pos[2]+k*(p[0]*X[2]+p[1]*Y[2]+p[2]*Z[2])];
    return proj(w[0],w[1],w[2],[0,0,0,0]);});
  g.strokeStyle=col;g.lineWidth=emph?1.2:0.9;g.globalAlpha=emph?1:0.85;g.beginPath();
  for(const[i,j]of m.e){const a=sp[i],b=sp[j];if(a[3]||b[3])continue;g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);}
  g.stroke();g.globalAlpha=1;}

function satColor(s,C){return C[s.col]||C.accent;}
V.addLayer((g,t,api)=>{
  if(!SIM.sats.length)return;
  const C=api.C(),d=simDate(t),gst=SAT.gstime(d),foc=api.S.focus&&api.S.focus.simId;
  const tmp=[0,0,0],cam=V.camera();
  SIM.sats.forEach(s=>propagateTo(s,d,gst));
  // ground tracks (on the surface, faint behind, solid ahead)
  if(SIM.tracks)SIM.sats.forEach(s=>{if(!s.ok)return;const pts=groundTrack(s,t);if(pts.length<2)return;
    g.strokeStyle=satColor(s,C);g.lineWidth=s.id===foc?1.6:1;
    for(const ahead of[false,true]){g.globalAlpha=ahead?(s.id===foc?0.9:0.55):0.25;g.setLineDash(ahead?[]:[3,4]);g.beginPath();let pen=false,last=null;
      const k0=Math.round((t-s.track.t)/(Math.min(periodMin(s.rec)*60,21600)/120));
      for(const p of pts){if(ahead!==(p[3]>=k0)){pen=false;continue;}proj(p[0],p[1],p[2],P);
        if(P[3]||(last&&Math.hypot(P[0]-last[0],P[1]-last[1])>W2())){pen=false;last=null;if(P[3])continue;}
        pen?g.lineTo(P[0],P[1]):g.moveTo(P[0],P[1]);pen=true;last=[P[0],P[1]];}
      g.stroke();}
    g.setLineDash([]);g.globalAlpha=1;});
  // orbit paths: one period, inertial shape shown in today's Earth-fixed frame
  if(SIM.orbits)SIM.sats.forEach(s=>{if(!s.ok)return;const pts=orbitPath(s,t);
    g.strokeStyle=satColor(s,C);g.lineWidth=s.id===foc?1.6:1;g.globalAlpha=s.id===foc?0.95:0.5;g.beginPath();let pen=false;
    for(const p of pts){eciToEcef(p,gst,tmp);proj(tmp[0],tmp[1],tmp[2],P);if(P[3]){pen=false;continue;}pen?g.lineTo(P[0],P[1]):g.moveTo(P[0],P[1]);pen=true;}
    g.stroke();g.globalAlpha=1;});
  // satellites: model or dot, label, click target
  SIM.sats.forEach(s=>{if(!s.ok)return;proj(s.pos[0],s.pos[1],s.pos[2],Q);if(Q[3])return;
    const col=satColor(s,C),isF=s.id===foc,showM=SIM.models&&SIM.model&&(isF||SIM.sats.length<=40);
    if(showM)drawModel(g,s,SIM.model,col,isF);
    else{g.fillStyle=col;g.beginPath();g.arc(Q[0],Q[1],isF?4.5:3.2,0,TAU);g.fill();}
    if(isF){g.strokeStyle=C.sel||C.ink;g.lineWidth=1.5;g.beginPath();g.arc(Q[0],Q[1],showM?8:9,0,TAU);g.stroke();}
    if(SIM.labels||isF)label(g,s.name,Q[0]+(showM?14:8),Q[1]-(showM?12:7),isF?C.ink:C.muted,isF?11.5:10,isF);
    api.hits().push({x:Q[0],y:Q[1],f:focusFor(s)});});
});
const W2=()=>Math.max(200,V.camera().W*0.5);

/* ---------- focus: tracked entity with live info ---------- */
function focusFor(s){return{kind:'Satellite · '+s.source,name:s.name,simId:s.id,p:s.pos.slice(),
  pos:t=>satAt(s,t)||s.pos,
  info:t=>{const r=norm(s.pos),v=s.veci?Math.hypot(s.veci.x,s.veci.y,s.veci.z):0,rec=s.rec;
    return[['Altitude',`${Math.round(r-RE).toLocaleString('en-US')} km`],['Speed',`${v.toFixed(2)} km/s`],
      ['Period',`${periodMin(rec).toFixed(1)} min`],['Inclination',`${(rec.inclo*R2D).toFixed(2)}°`],
      ['Eccentricity',rec.ecco.toFixed(4)],['Element epoch',epochStr(rec)]];}};}
function epochMs(rec){const y=rec.epochyr<57?2000+rec.epochyr:1900+rec.epochyr;return Date.UTC(y,0,1)+(rec.epochdays-1)*864e5;}
function epochStr(rec){return new Date(epochMs(rec)).toISOString().slice(0,16).replace('T',' ')+'Z';}

/* ---------- panels ---------- */
const ui=V.ui;let statusEl,listEl;
function setStatus(msg,err){if(statusEl){statusEl.textContent=msg;statusEl.classList.toggle('err',!!err);}}
function renderList(){if(!listEl)return;const foc=V.S.focus&&V.S.focus.simId;
  if(!SIM.sats.length){listEl.innerHTML='';listEl.appendChild(ui.note('No satellites yet. Add the samples, paste TLEs or load a file in the Scenario panel.'));return;}
  listEl.innerHTML='';
  SIM.sats.forEach(s=>{const per=periodMin(s.rec),alt=Math.round((Math.cbrt(MU*(per*60/TAU)**2))-RE);
    listEl.appendChild(ui.item({title:s.name,sub:`${per<200?alt.toLocaleString('en-US')+' km · ':''}${per.toFixed(0)} min · ${(s.rec.inclo*R2D).toFixed(1)}°`,
      swatch:s.col,selected:s.id===foc,onclick:()=>{V.setFocus(focusFor(s));V.follow(true);renderList();},
      onremove:()=>{SIM.sats=SIM.sats.filter(x=>x!==s);if(V.S.focus&&V.S.focus.simId===s.id)V.setFocus(null);renderList();}}));});}
let lastFoc=null;setInterval(()=>{const f=V.S.focus&&V.S.focus.simId;if(f!==lastFoc){lastFoc=f;renderList();}},300);

function buildPanels(){
  const L=V.slots.left,R=V.slots.right;L.innerHTML='';R.innerHTML='';L.classList.remove('slot');R.classList.remove('slot');
  const ta=ui.textarea('Paste TLEs (2 or 3 lines each) or CelesTrak OMM JSON',4);
  L.append(
    ui.row(ui.button('Add sample orbits',addSamples,{primary:true}),ui.button('Clear all',()=>{SIM.sats=[];V.setFocus(null);renderList();setStatus('Cleared.');})),
    ta,
    ui.row(ui.button('Add pasted elements',()=>{if(loadElements(ta.value,'TLE'))ta.value='';}),
           ui.file('Load TLE / OMM file','.txt,.tle,.json,.3le',f=>f.text().then(x=>loadElements(x,f.name)))),
    ui.heading('Show'),
    ui.grid(ui.toggle('Orbit paths',SIM.orbits,v=>SIM.orbits=v),ui.toggle('Ground tracks',SIM.tracks,v=>SIM.tracks=v),
            ui.toggle('3D models',SIM.models,v=>SIM.models=v),ui.toggle('Labels',SIM.labels,v=>SIM.labels=v)),
    ui.heading('3D model'),
    (modelNote=ui.note('')),
    ui.row(ui.file('Load glTF / GLB','.glb,.gltf',f=>f.arrayBuffer().then(b=>{try{SIM.model=parseGLTF(b,f.name);showModel();setStatus(`Loaded ${f.name}: ${SIM.model.e.length.toLocaleString('en-US')} edges.`);}
              catch(e){setStatus(`Couldn't load ${f.name}: ${e.message}`,true);}})),
           ui.button('Use built-in',()=>{SIM.model=defaultModel();showModel();})),
    (statusEl=ui.status('')));
  listEl=ui.list();R.append(listEl);renderList();showModel();}
let modelNote;
function showModel(){if(modelNote)modelNote.textContent=`${SIM.model.name} · ${SIM.model.e.length.toLocaleString('en-US')} edges. Drawn at real size up close and at least ${MIN_PX} px across when zoomed out.`;}

SIM.model=defaultModel();
buildPanels();
V.sim={SIM,addSat,loadElements,addSamples,parseGLTF,setModel:m=>{SIM.model=m;showModel();}};
addSamples();
})();
