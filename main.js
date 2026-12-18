(() => {
'use strict';
const find=selector=>document.querySelector(selector);
const all=selector=>Array.from(document.querySelectorAll(selector));
const stones=[
  {name:'半山晚照',tone:'蜜黄',sign:'火 · 礼',symbol:'损',lesson:'取舍',accent:'245,175,78',color:'#5b3923',lore:'日落前，山巅的最后一缕光收进石中。修习损卦的旅人，每走一程，便放下一件多余的行囊。'},
  {name:'青山入怀',tone:'青绿',sign:'木 · 仁',symbol:'谦',lesson:'守拙',accent:'127,225,174',color:'#19483e',lore:'山藏于地，锋芒内敛。入谦门的第一课，是坐在松荫下，听一粒种子破土的声音。'},
  {name:'月下观澜',tone:'烟蓝',sign:'水 · 智',symbol:'观',lesson:'澄心',accent:'143,203,251',color:'#253d55',lore:'月影散在波心，水静时才拼回一轮圆月。观门弟子随身携石，提醒自己遇事先静观片刻。'},
  {name:'乙夜藏锋',tone:'绛紫',sign:'土 · 信',symbol:'遁',lesson:'知止',accent:'249,153,168',color:'#522c42',lore:'夜深，剑归鞘。遁门弟子把未尽的心愿封在紫色石纹里，等来年花开，再下山赴约。'}
];
const stage=find('#stage'),scene=find('.scene'),model=find('#model'),fallback=find('#fallback');
const reduce=matchMedia('(prefers-reduced-motion:reduce)');
let index=0,paused=reduce.matches,visible=true,yaw=.36,pitch=-.1,light=0,drag=null,draw=null,frame=0,previous=0,hold=0;
const motion=find('#motion');
function animate(element,frames,duration=530){
  if(paused||!element.animate)return;
  element.getAnimations().filter(animation=>animation.id==='interaction').forEach(animation=>animation.cancel());
  const animation=element.animate(frames,{duration,easing:'cubic-bezier(.19,.73,.22,1)'});
  animation.id='interaction';
}
function render(){
  if(draw)draw(index,yaw,pitch,light);
  else fallback.style.filter=light?'brightness(1.18) contrast(1.12)':'none';
}
function initModel(){
  try{
    model.width=model.height=Math.min(840,Math.max(440,Math.round(stage.clientWidth*Math.min(devicePixelRatio,1.6))));
    draw=window.createMineral?.(model);
    render();
  }catch(error){draw=null}
  stage.classList.toggle('ready',!!draw);
  find('.hint span').textContent=draw?'拖动旋转':'双击放大';
  stage.setAttribute('aria-label',draw?'拖动或按左右方向键旋转，双击放大':'三维静帧，双击放大');
}
model.addEventListener('webglcontextlost',event=>{event.preventDefault();draw=null;stage.classList.remove('ready');find('.hint span').textContent='双击放大'});
model.addEventListener('webglcontextrestored',initModel);
function tick(now){
  if(!visible||paused||document.hidden){frame=0;return}
  if(now-previous>=32){
    if(!drag&&now>hold&&draw){yaw+=Math.min(55,now-previous)*.000155;render()}
    previous=now;
  }
  frame=requestAnimationFrame(tick);
}
function resume(){if(!frame&&!paused&&visible&&!document.hidden)frame=requestAnimationFrame(tick)}
function setMotion(stopped){
  paused=stopped;
  document.body.classList.toggle('paused',paused);
  document.body.classList.toggle('enabled',!paused);
  const title=paused?'播放动画':'暂停动画';motion.title=title;motion.setAttribute('aria-label',title);
  find('#motion path').setAttribute('d',paused?'M8 5l10 7-10 7z':'M9 6v12m6-12v12');
  if(paused){document.getAnimations().filter(animation=>animation.id==='interaction').forEach(animation=>animation.finish())}
  else {hold=0;resume()}
}
reduce.addEventListener('change',()=>setMotion(reduce.matches));
motion.onclick=()=>setMotion(!paused);
document.addEventListener('visibilitychange',resume);
for(let mote=0;mote<44;mote++){
  const spark=document.createElement('i');
  spark.style.cssText='left:'+Math.random()*100+'%;top:'+(12+Math.random()*86)+'%;--duration:'+(4+Math.random()*8)+'s;--start:-'+Math.random()*12+'s;--size:'+(1+Math.random()*2)+'px';
  find('#motes').append(spark);
}
stage.onpointerdown=event=>{
  if(!draw||!event.isPrimary||event.button!==0)return;
  stage.setPointerCapture(event.pointerId);
  drag={startX:event.clientX,startY:event.clientY,yaw,pitch};
};
stage.onpointermove=event=>{
  if(!drag||!event.isPrimary)return;
  yaw=drag.yaw+(event.clientX-drag.startX)*5/stage.clientWidth;
  pitch=Math.min(1.4,Math.max(-1.4,drag.pitch+(event.clientY-drag.startY)*3/stage.clientHeight));
  render();
};
stage.onlostpointercapture=()=>{drag=null;hold=performance.now()+2000};
function zoom(){
  const enabled=scene.classList.toggle('zoomed');
  const button=find('#zoom');button.setAttribute('aria-pressed',enabled);
  button.title=enabled?'缩小灵石':'放大灵石';button.setAttribute('aria-label',button.title);
  find('#zoom path').setAttribute('d','m15 15 6 6M6.8 10h6.4'+(enabled?'':'M10 6.8v6.4'));
}
stage.ondblclick=zoom;find('#zoom').onclick=zoom;
stage.onkeydown=event=>{
  if(event.key==='Enter')zoom();
  if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
  event.preventDefault();const delta=event.key==='ArrowLeft'?-1:1;
  if(!draw){select(index+delta);return}
  yaw+=delta*.3;hold=performance.now()+2100;render();
};
find('#light').onclick=()=>{light=light?0:-1.54;find('#light').setAttribute('aria-pressed',!!light);render()};
const card=find('#card'),owner=find('#dao-name'),message=find('#vault-message');
const context=card.getContext('2d');
const portrait=all('.choices img');
if(location.protocol==='file:'&&!portrait[0].src.startsWith('data:')){
  const offline=document.createElement('script');offline.src='media/portraits.js';
  offline.onload=()=>{
    card.width=960;
    window.portraits.forEach((uri,i)=>{portrait[i]=new Image();portrait[i].onload=paint;portrait[i].src=uri});
  };
  document.head.append(offline);
}
const aliases=['山中观月者','云外听泉人','青云问剑客','石上栖霞客','江心拾月人','松间抱雪人','望海采芝人','晚照归舟客','竹影煮茶人'];
function paint(){
  const stone=stones[index],name=owner.value.trim()||'待题名';
  const background=context.createLinearGradient(0,0,900,1420);
  background.addColorStop(0,stone.color);background.addColorStop(.77,'#0d1a1c');background.addColorStop(1,stone.color);
  context.fillStyle=background;context.fillRect(0,0,960,1420);
  context.strokeStyle='#e9cd91a6';context.lineWidth=2;context.strokeRect(32,32,896,1356);
  context.strokeStyle='#f7e2be44';context.strokeRect(42,42,876,1336);
  context.lineWidth=1.2;
  for(let ring=0;ring<15;ring++){
    context.beginPath();context.ellipse(480,545,300+ring*8,300+ring*1.5,ring*.083,0,Math.PI*2);context.stroke();
  }
  function label(text,vertical,size,color='#f4e4bf',font='"Songti SC","SimSun",serif'){
    context.fillStyle=color;context.textAlign='center';context.font=size+'px '+font;context.fillText(text,480,vertical,800);
  }
  label('石 间 典 藏',133,49);label('S H I J I A N    /    0 '+(index+1),177,22,'#ccb48d','Georgia');
  const image=portrait[index];
  if(image.complete&&image.naturalWidth)context.drawImage(image,191,258,578,578);
  label(stone.name.split('').join(' '),975,79);label(stone.sign+'　／　'+stone.symbol+'卦　／　'+stone.lesson,1042,32);
  context.fillStyle='#f6dbad75';context.fillRect(125,1119,710,1);
  label('入 藏 道 号',1190,26,'#cbbeaa');label(name,1266,52);label('福 州   ·   灵 石 意 象   /   原 创 故 事 卡',1341,20,'#cbbeaa');
  card.setAttribute('aria-label',stone.name+' · '+name+' 的灵石鉴藏卡');
}
portrait.forEach(image=>image.addEventListener('load',paint));
function select(next){
  index=(next+stones.length)%stones.length;yaw=.36;pitch=-.1;
  const stone=stones[index];
  find('#number').textContent='0'+(index+1);find('.track b').style.transform='translateX('+100*index+'%)';
  find('#hero-name').textContent=stone.name;find('#stone-info').textContent=stone.sign+'　/　'+stone.tone;
  find('#lore').textContent=stone.lore;find('.scene').style.setProperty('--accent',stone.accent);
  all('[data-stone]').forEach((button,slot)=>button.setAttribute('aria-pressed',slot===index));
  fallback.src=portrait[index].src;fallback.alt=stone.name+'三维灵石';
  render();paint();
  animate(find('.rock'),[{opacity:.23,scale:'.91'},{opacity:1,scale:'1'}]);
  for(const element of [find('.caption div'),card,find('#lore')])animate(element,[{opacity:.5,translate:'0 10px'},{opacity:1,translate:'0 0'}]);
}
find('#prev').onclick=()=>select(index-1);find('#next').onclick=()=>select(index+1);
all('[data-stone]').forEach((button,slot)=>button.onclick=()=>select(slot));
owner.oninput=()=>{owner.setCustomValidity('');paint();message.textContent='道号仅在本机生成。卡片为原创修仙设定。'};
find('#random-name').onclick=()=>{
  const options=aliases.filter(value=>value!==owner.value);owner.value=options[Math.floor(Math.random()*options.length)];owner.oninput();
};
const preview=find('#card-preview');
preview.onpointermove=event=>{
  if(paused||event.pointerType!=='mouse')return;
  const box=preview.getBoundingClientRect(),horizontal=(event.clientX-box.left)/box.width,vertical=(event.clientY-box.top)/box.height;
  preview.style.setProperty('--ry',(horizontal-.5)*26+'deg');preview.style.setProperty('--rx',(.5-vertical)*25+'deg');preview.style.setProperty('--foil',horizontal*100+'%');
};
preview.onpointerleave=()=>preview.removeAttribute('style');
find('#vault-form').onsubmit=async event=>{
  event.preventDefault();
  if(!owner.value.trim()){owner.setCustomValidity('请先填写道号');owner.reportValidity();return}
  try{
    await portrait[index].decode();paint();
    const blob=await new Promise(resolve=>card.toBlob(resolve,'image/png'));
    const filename='石间鉴藏卡-'+stones[index].name+'.png';
    if(!blob)throw Error('卡片生成失败');
    const link=document.createElement('a');link.download=filename;link.href=URL.createObjectURL(blob);
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),15000);
    message.textContent='已生成 '+filename;
  }catch(error){if(error.name!=='AbortError')message.textContent='此浏览器无法保存文件，可截屏保留卡面。'}
};

const exhibits=[
  ['云石纹对章','20 世纪 · 寿山石 · 各高 6.5 厘米','先看云纹的转折，再看下方的留白。两方印章并排，天然石色的差别就显出来了。',73666,[['clouds','对章']]],
  ['田黄石兽钮印','清 · 18 世纪 · 高 4.5 厘米','三只小兽依势相偎。转到背面，看看雕刻最密的印钮与平整的印身如何相接。',73668,[['felines','侧面'],['front','正面'],['back','背面']]],
  ['白芙蓉石瓦钮印','清 · 19 世纪 · 高 4.2 厘米','瓦钮上拱，形如屋瓦。俯看弧面，再回到正面，细看浅色石身里若隐若现的纹路。',73665,[['arch','侧面'],['facing','正面'],['top','俯视']]]
];
const photo=find('#exhibit-image'),views=find('.views');
function exhibit(active){
  all('[data-exhibit]').forEach((button,i)=>{
    button.setAttribute('aria-pressed',i===active);button.nextElementSibling.hidden=i!==active;
  });
  views.replaceChildren();
  const [title,,,id,angles]=exhibits[active];
  const show=i=>{
    photo.src=window.gallery?.[angles[i][0]]||'media/'+angles[i][0]+'.jpg';photo.alt=title+' · '+angles[i][1]+'，纽约大都会艺术博物馆馆藏';
    all('.views button').forEach((button,k)=>button.setAttribute('aria-pressed',i===k));
    animate(photo,[{opacity:.48,transform:'scale(1.06)'},{opacity:1,transform:'scale(1)'}]);
  };
  if(angles.length>1)angles.forEach((angle,i)=>{
    const button=document.createElement('button');button.textContent=angle[1];button.onclick=()=>show(i);views.append(button);
  });
  show(0);
}
all('[data-exhibit]').forEach((button,i)=>{
  const [,era,note,id]=exhibits[i];
  const link=document.createElement('a');link.href='https://www.metmuseum.org/art/collection/search/'+id;link.target='_blank';link.rel='noopener noreferrer';link.textContent='查看馆藏原件 ↗';
  button.nextElementSibling.append(era,document.createElement('br'),note,document.createElement('br'),link);
  button.onclick=()=>exhibit(i);
});
exhibit(0);
const menu=find('#menu'),header=find('header');
function toggleMenu(open){header.classList.toggle('open',open);menu.setAttribute('aria-expanded',open);menu.setAttribute('aria-label',open?'收起导航':'展开导航')}
menu.onclick=()=>toggleMenu(!header.classList.contains('open'));
all('header a').forEach(a=>a.onclick=()=>toggleMenu(false));
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMenu(false)});
const modal=find('#inquiry'),form=find('#custom-form'),interest=find('#interest'),state=find('#copy-state');
const manual=document.createElement('textarea');manual.id='manual';manual.readOnly=true;manual.hidden=true;manual.className='full';manual.setAttribute('aria-label','意向单内容');form.append(manual);
const initial=state.textContent;
function reset(){manual.hidden=true;state.textContent=initial}
form.oninput=reset;
const kinds=all('[data-work] h3').map(node=>node.textContent);
let kind=0;
all('[data-work]').forEach((button,i)=>button.onclick=()=>{
  kind=i;all('[data-work]').forEach((option,k)=>option.setAttribute('aria-pressed',k===i));
  find('#order').firstChild.nodeValue='咨询'+kinds[i]+' ';
});
all('[data-ask]').forEach(button=>button.onclick=()=>{
  toggleMenu(false);reset();const stone=button.dataset.ask==='stone';
  interest.replaceChildren(...[...kinds,'灵石鉴藏卡 · '+stones[index].name].map(title=>new Option(title,title)));
  interest.selectedIndex=stone?kinds.length:kind;
  const name=form.elements.namedItem('name');if(stone&&!name.value)name.value=owner.value.trim();
  modal.showModal();modal.scrollTop=0;
});
find('#close-inquiry').onclick=()=>modal.close();modal.onclick=event=>{if(event.target===modal)modal.close()};
form.onsubmit=async event=>{
  event.preventDefault();const info=new FormData(form);
  const draft=['石间 · 定制意向单',...[['interest','意向'],['name','称呼'],['region','收件地区'],['email','回信邮箱'],['budget','预算（人民币）'],['date','期待收货日期'],['brief','想法']].flatMap(([key,label])=>String(info.get(key)||'').trim()?[label+'：'+String(info.get(key)).trim()]:[])].join('\n');
  try{await navigator.clipboard.writeText(draft);state.textContent='意向单已复制。'+(window.SHIJIAN_CONFIG?.contactEmail?'正在打开邮件，发送前请核对。':'请粘贴至聊天或邮件，自行发送。')}
  catch{manual.value=draft;manual.hidden=false;manual.focus();manual.select();state.textContent='请手动复制下方文字，核对后自行发送。'}
  const email=window.SHIJIAN_CONFIG?.contactEmail;
  if(email){
    const subject=encodeURIComponent('石间 · 定制意向单｜'+(String(info.get('name')||'').trim()||'新咨询'));
    const body=encodeURIComponent(draft);
    setTimeout(()=>{window.location.href='mailto:'+email+'?subject='+subject+'&body='+body},180);
  }
};
const links=all('nav a'),sky=find('.landscape img');
function scrollUpdate(){
  header.classList.toggle('solid',scrollY>35);
  let active=0;links.forEach((link,i)=>{if(link.hash&&find(link.hash).getBoundingClientRect().top<innerHeight*.36)active=i});
  links.forEach((link,i)=>link.classList.toggle('current',i===active));
  if(visible&&!paused)sky.style.setProperty('--drift',Math.min(scrollY*.1,75)+'px');
}
window.addEventListener('scroll',scrollUpdate,{passive:true});window.addEventListener('resize',scrollUpdate);
initModel();select(0);setMotion(reduce.matches);scrollUpdate();
if('IntersectionObserver' in window){
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){resume();scrollUpdate()}}).observe(find('.hero'));
  const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
    if(!entry.isIntersecting)return;
    observer.unobserve(entry.target);animate(entry.target,[{opacity:.05,translate:'0 32px'},{opacity:1,translate:'0 0'}],850);
  }),{threshold:.08});
  all('.reveal').forEach(element=>observer.observe(element));
}
})();
