(() => {
'use strict';
const $=selector=>document.querySelector(selector);
const stones=[
  {id:'amber',name:'Amber Dusk',element:'Fire · Sun · Letting go',img:'media/stone0.webp',accent:'#f2b45a',deep:'#4a2b1c',lore:'The last light before sunset settles inside the stone. Its keeper learns to leave one unnecessary thing behind at every pass.'},
  {id:'emerald',name:'Emerald Reach',element:'Wood · Qian · Humble craft',img:'media/stone1.webp',accent:'#7ee0b4',deep:'#153e34',lore:'A mountain hidden in the earth keeps its edge close. Its keeper sits beneath a pine and listens for a seed breaking ground.'},
  {id:'moon',name:'Moonlit Current',element:'Water · Guan · Clear seeing',img:'media/stone2.webp',accent:'#8fd0fa',deep:'#1e354d',lore:'Moonlight scatters across the water. Only a still surface returns one circle. Its keeper pauses before acting.'},
  {id:'midnight',name:'Midnight Edge',element:'Earth · Dun · Knowing when to stop',img:'media/stone3.webp',accent:'#ef9bac',deep:'#432538',lore:'At midnight the blade returns to its sheath. Its keeper seals an unfinished wish in violet veins and waits for the next flower.'}
];
const rarities=[
  {id:'quiet',name:'QUIET VEIN',weight:80,color:'#d8b46b',tone:'STANDARD DIGITAL CARD'},
  {id:'foil',name:'MOON-FOIL',weight:16,color:'#8be5c0',tone:'FOIL VARIANT'},
  {id:'celestial',name:'CELESTIAL',weight:4,color:'#ffe4a1',tone:'CELESTIAL VARIANT'}
];
const aliases=['Mountain Moonwatcher','Springwater Listener','Cloudblade Wanderer','Cinnabar Hermit','Riverlight Keeper','Pine-Snow Walker','Tea-Smoke Sage','Sunset Boatman','Bamboo-Shadow Reader','Dawnscript Courier'];
let result=null,portraitUris=null,storedState=null;
const orb=$('#draw-button'),reveal=$('#reveal-card'),resultImage=$('#result-image');
const nameInput=$('#collector-name'),makeButton=$('#make-card'),countLabel=$('#draw-count');
const DRAW_LIMIT=3;

function today(){
  const now=new Date();
  return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
}
function loadState(){
  try{
    const raw=JSON.parse(localStorage.getItem('shijian-draw-state')||'null');
    if(raw&&raw.date===today()){
      return {
        date:today(),
        count:Number.isInteger(raw.count)?Math.min(DRAW_LIMIT,Math.max(0,raw.count)):0,
        last:normalizeSavedResult(raw.last)
      };
    }
  }catch(error){}
  return {date:today(),count:0,last:null};
}
function saveState(){
  try{localStorage.setItem('shijian-draw-state',JSON.stringify(storedState))}catch(error){}
}
function random(){
  if(crypto.getRandomValues){
    const values=new Uint32Array(1);crypto.getRandomValues(values);return values[0]/4294967296;
  }
  return Math.random();
}
function roll(){
  const stone=stones[Math.floor(random()*stones.length)];
  const point=random()*100;let running=0,rarity=rarities[0];
  for(const option of rarities){running+=option.weight;if(point<running){rarity=option;break}}
  const id='SJ-'+Date.now().toString(36).toUpperCase().slice(-6)+'-'+Math.floor(random()*46656).toString(36).toUpperCase().padStart(3,'0');
  return {stone,rarity,id,at:Date.now()};
}
function normalizeSavedResult(value){
  if(!value||typeof value!=='object')return null;
  const stone=stones.find(option=>option.id===value.stone?.id);
  const rarity=rarities.find(option=>option.id===value.rarity?.id);
  const id=typeof value.id==='string'&&/^SJ-[A-Z0-9]{6}-[A-Z0-9]{3}$/.test(value.id)?value.id:'';
  if(!stone||!rarity||!id)return null;
  return {
    stone,rarity,id,
    at:Number.isFinite(value.at)?value.at:Date.now(),
    name:typeof value.name==='string'?value.name.slice(0,32):''
  };
}
function toast(message){
  const node=$('#toast');node.textContent=message;node.classList.add('show');
  clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),2200);
}
function updateCount(){
  const left=Math.max(0,DRAW_LIMIT-storedState.count);
  countLabel.textContent=left?left+' free draw'+(left===1?'':'s')+' available today.':'Today’s free draws are complete. Return tomorrow.';
  orb.disabled=left===0;orb.querySelector('small').textContent=left?'free · '+left+' left today':'come back tomorrow';
}
function updateDrawAgain(){
  const left=Math.max(0,DRAW_LIMIT-storedState.count);
  $('#draw-again').hidden=!result||left===0;
}
function clearLocalData(){
  try{localStorage.removeItem('shijian-draw-state')}catch(error){}
  storedState={date:today(),count:0,last:null};result=null;
  reveal.hidden=true;orb.classList.remove('opened','drawing');orb.querySelector('b').textContent='DRAW';
  $('#draw-again').hidden=true;$('#draw-title').textContent='01 · OPEN THE VEIN';
  $('#result').hidden=true;makeButton.disabled=true;makeButton.textContent='Create my collector card';
  nameInput.value='';updateCount();toast('Local draw data cleared.');
}
function showResult(item,animateCard=true){
  const {stone,rarity}=item;
  reveal.hidden=false;reveal.className='reveal-card '+rarity.id;
  if(animateCard){reveal.style.animation='none';void reveal.offsetWidth;reveal.style.animation=''}
  resultImage.src=stone.img;resultImage.alt=stone.name+' stone illustration';
  $('#result-rarity').textContent=rarity.name+' · '+rarity.tone;
  $('#result-name').textContent=stone.name;
  $('#result-element').textContent=stone.element;
}
async function preparePortraits(){
  if(location.protocol!=='file:')return;
  if(window.portraits){
    portraitUris=window.portraits;stones.forEach((stone,i)=>{stone.img=portraitUris[i]});return;
  }
  await new Promise(resolve=>{
    const script=document.createElement('script');script.src='media/portraits.js';
    script.onload=()=>{portraitUris=window.portraits;resolve()};script.onerror=resolve;document.head.append(script);
  });
  if(portraitUris)stones.forEach((stone,i)=>{stone.img=portraitUris[i]});
}
function drawOnce(){
  if(storedState.count>=DRAW_LIMIT){toast('No free draws left today.');return}
  orb.disabled=true;orb.classList.add('drawing');reveal.hidden=true;
  $('#draw-title').textContent='02 · READING THE VEIN';
  setTimeout(()=>{
    result=roll();storedState.count+=1;storedState.last=result;saveState();
    orb.classList.remove('drawing');orb.classList.add('opened');updateCount();
    showResult(result);$('#draw-title').textContent='03 · YOUR STONE HAS ANSWERED';updateDrawAgain();
    makeButton.disabled=false;
    setTimeout(()=>{nameInput.focus();toast('Your stone has answered. Name its keeper.')},500);
  },1700);
}
async function loadImage(src){
  const image=new Image();image.src=src;
  if(image.decode)await image.decode();else await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject});
  return image;
}
function roundRect(context,x,y,w,h,r){
  context.beginPath();context.roundRect?context.roundRect(x,y,w,h,r):context.rect(x,y,w,h);
}
function wrap(context,text,x,y,maxWidth,lineHeight,maxLines){
  const words=text.split(/\s+/);let line='',lineIndex=0;
  for(const word of words){
    const test=line?line+' '+word:word;
    if(context.measureText(test).width>maxWidth&&line){
      context.fillText(line,x,y+lineIndex*lineHeight);line=word;lineIndex++;
      if(lineIndex>=maxLines)return;
    }else line=test;
  }
  if(line&&lineIndex<maxLines)context.fillText(line,x,y+lineIndex*lineHeight);
}
async function paintCard(){
  if(!result)return null;
  const name=nameInput.value.trim()||'Unnamed Keeper';
  const canvas=$('#card-canvas'),context=canvas.getContext('2d'),width=canvas.width,height=canvas.height;
  const {stone,rarity,id}=result;
  const background=context.createLinearGradient(0,0,width,height);
  background.addColorStop(0,stone.deep);background.addColorStop(.52,'#091713');background.addColorStop(1,'#06110e');
  context.fillStyle=background;context.fillRect(0,0,width,height);

  const glow=context.createRadialGradient(width*.5,height*.35,20,width*.5,height*.35,width*.58);
  glow.addColorStop(0,stone.accent+'48');glow.addColorStop(.55,stone.accent+'12');glow.addColorStop(1,'#00000000');
  context.fillStyle=glow;context.fillRect(0,0,width,height);

  for(let i=0;i<90;i++){
    const x=(i*197+37)%width,y=(i*311+83)%height,radius=i%11===0?2:1;
    context.fillStyle=i%9===0?stone.accent+'88':'#ffffff2b';
    context.beginPath();context.arc(x,y,radius,0,Math.PI*2);context.fill();
  }
  context.strokeStyle=rarity.color+'aa';context.lineWidth=3;roundRect(context,34,34,width-68,height-68,28);context.stroke();
  context.strokeStyle='#ffffff24';context.lineWidth=1;roundRect(context,46,46,width-92,height-92,22);context.stroke();

  context.textAlign='center';
  context.fillStyle='#eadfc4';context.font='28px Georgia,serif';context.fillText('S H I J I A N   ·   S T O N E   A R C H I V E',width/2,112);
  context.fillStyle=rarity.color;context.font='19px Georgia,serif';context.fillText(rarity.name+'   /   '+rarity.tone,width/2,151);

  context.strokeStyle=rarity.color+'55';context.lineWidth=2;
  context.beginPath();context.ellipse(width/2,520,370,300,0,0,Math.PI*2);context.stroke();
  context.beginPath();context.ellipse(width/2,520,320,255,0,0,Math.PI*2);context.stroke();
  try{
    const image=await loadImage(stone.img);
    context.save();context.shadowColor='#000a';context.shadowBlur=55;context.shadowOffsetY=25;
    context.drawImage(image,225,215,630,610);context.restore();
  }catch(error){
    context.fillStyle=stone.accent+'44';context.beginPath();context.arc(width/2,520,220,0,Math.PI*2);context.fill();
  }
  context.fillStyle='#f8efd9';context.font='68px "Iowan Old Style",Georgia,serif';context.fillText(stone.name,width/2,935);
  context.fillStyle=rarity.color;context.font='28px Georgia,serif';context.fillText(stone.element,width/2,985);
  context.strokeStyle='#ffffff30';context.beginPath();context.moveTo(145,1040);context.lineTo(width-145,1040);context.stroke();
  context.fillStyle='#d4d3c5';context.font='29px Georgia,serif';context.textAlign='left';wrap(context,stone.lore,145,1100,790,43,3);
  context.textAlign='left';context.fillStyle='#9f9d91';context.font='18px Georgia,serif';context.fillText('C O L L E C T O R   N A M E',145,1270);
  context.fillStyle='#f7edd4';context.font='42px "Iowan Old Style",Georgia,serif';context.fillText(name,145,1324,790);
  context.fillStyle='#969589';context.font='17px Georgia,serif';context.fillText('FUZHOU  ·  ORIGINAL XIANXIA LORE  ·  FREE DIGITAL COLLECTIBLE',145,1370);
  context.textAlign='right';context.fillStyle=rarity.color;context.fillText('REF '+id,width-145,1370);
  return canvas;
}
async function makeCard(){
  if(!result){toast('Draw a stone first.');return}
  if(!nameInput.value.trim()){nameInput.focus();toast('Give your keeper a name.');return}
  makeButton.disabled=true;makeButton.textContent='Creating…';
  await paintCard();
  const {stone,rarity,id}=result;
  $('#result').hidden=false;$('#rarity-line').textContent=rarity.name+' · '+rarity.tone;
  $('#result-heading').textContent=stone.name;$('#result-lore').textContent=stone.lore;$('#card-id').textContent=id;
  makeButton.textContent='Card created ✓';
  setTimeout(()=>$('#result').scrollIntoView({behavior:'smooth',block:'start'}),120);
  storedState.last={...result,name:nameInput.value.trim()};saveState();
}
async function download(){
  const canvas=await paintCard();if(!canvas)return;
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob){toast('Could not create the image. Please take a screenshot.');return}
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='Shijian-'+result.stone.name.replaceAll(' ','-')+'-'+result.id+'.png';
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),10000);
  toast('Card downloaded.');
}
function claim(){
  if(!result)return;
  const name=nameInput.value.trim()||'Collector';
  const body=[
    'Hello Shijian,',
    '',
    'I would like to ask whether a physical option is available for this free draw result.',
    '',
    'Collector name: '+name,
    'Stone: '+result.stone.name,
    'Rarity: '+result.rarity.name,
    'Local reference code: '+result.id,
    'Destination country: ',
    '',
    'Please confirm whether a physical card is available, the exact contents and the delivered total before payment.'
  ].join('\n');
  const email=window.SHIJIAN_CONFIG?.contactEmail;
  if(email)window.location.href='mailto:'+email+'?subject='+encodeURIComponent('Question about my free Shijian draw · '+result.id)+'&body='+encodeURIComponent(body);
  else copy(body,'Claim text copied.');
}
async function copy(text,message){
  try{await navigator.clipboard.writeText(text);toast(message)}
  catch{const area=document.createElement('textarea');area.value=text;document.body.append(area);area.select();document.execCommand('copy');area.remove();toast(message)}
}
async function share(){
  if(!result)return;
  const text='I drew '+result.stone.name+' ('+result.rarity.name+') in the free Shijian stone draw.';
  const url=location.href.split('#')[0];
  if(navigator.share){try{await navigator.share({title:'My Shijian stone',text,url});return}catch(error){if(error.name==='AbortError')return}}
  copy(text+' '+url,'Share text copied.');
}
async function init(){
  await preparePortraits();
  storedState=loadState();updateCount();
  if(storedState.last){
    result=storedState.last;showResult(result,false);orb.classList.add('opened');
    if(result.name){nameInput.value=result.name;makeButton.disabled=false}
    $('#draw-title').textContent='03 · YOUR STONE HAS ANSWERED';updateDrawAgain();
  }
  orb.addEventListener('click',drawOnce);
  nameInput.addEventListener('input',()=>{
    makeButton.disabled=!result||!nameInput.value.trim();
    if(result)makeButton.textContent='Create my collector card';
  });
  makeButton.addEventListener('click',makeCard);
  $('#draw-again').onclick=()=>{
    reveal.hidden=true;orb.classList.remove('opened');orb.querySelector('b').textContent='DRAW';
    $('#draw-again').hidden=true;$('#draw-title').textContent='01 · OPEN THE VEIN';makeButton.disabled=true;
  };
  $('#name-idea').onclick=()=>{const choice=aliases[Math.floor(random()*aliases.length)];nameInput.value=choice;nameInput.dispatchEvent(new Event('input'))};
  $('#download-card').onclick=download;
  $('#claim-card').onclick=claim;
  $('#share-card').onclick=share;
  $('#copy-invite').onclick=()=>copy(location.href.split('#')[0],'Invite link copied.');
  $('#clear-local').onclick=clearLocalData;
}
init();
})();
