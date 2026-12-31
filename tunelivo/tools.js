'use strict';
const catalog = {
  play:['网页播放器','搜索和切换分组，播放 M3U、HLS 或 Xtream 直播'],
  edit:['M3U 编辑器','合并文件、新增频道、修改分组、去重与撤销'],
  xc:['Xtream ↔ M3U','在服务商登录信息和播放列表地址间转换'],
  login:['Xtream 登录检查','查看账号状态、到期日期和连接数'],
  convert:['播放列表转换','导出 M3U、M3U8、CSV、JSON 或 TXT'],
  analyze:['列表分析','统计分组、重复地址和缺失的节目单 ID'],
  test:['直播源检测','逐条检查所选列表中的媒体响应'],
  hls:['HLS 检查','查看清晰度、码率、分片和加密方式'],
  split:['拆分播放列表','按分组或每份频道数量导出'],
  sample:['示例播放列表','下载示例或直接体验网页播放器'],
  match:['匹配节目单','按频道名称补全或修正 tvg-id'],
  merge:['XMLTV 编辑器','合并节目单，按频道及日期筛选导出'],
  view:['节目单浏览','搜索频道与节目，查看本地播出时间'],
  validate:['XMLTV 校验','检查 XML、频道引用及播出时间'],
  shift:['节目单时差调整','按分钟移动全部节目的开始和结束时间']
};
const help = [
 ['IPTV 如何工作？','播放器读取你提供的频道目录，选台时才向媒体服务请求视频。目录链接和视频链接用途不同。请确认你有权访问和播放其中的内容。'],
 ['M3U 和 Xtream 怎么选？','收到一个播放列表网址时选 M3U。收到服务器、用户名和密码时选 Xtream。网页播放器可通过转换工具生成 get.php 地址后加载直播列表。转换后的网址含密码，请勿分享。'],
 ['为什么登录失败？','核对服务器协议、端口及账号大小写。登录检查返回过期或停用时请联系服务商。浏览器网络错误可能来自跨域限制，可在应用中验证。'],
 ['如何在电视观看？','电视有兼容播放器时，可直接在电视中添加来源。也可以使用手机投屏或通过 HDMI 连接电脑，将网页播放器全屏显示。'],
 ['如何投屏？','让手机和接收设备连接同一 Wi-Fi，在支持投屏的播放界面选择接收设备。找不到设备时检查局域网权限与设备兼容性。'],
 ['如何使用节目单？','先校验 XMLTV，再用匹配工具导出带 tvg-id 的 M3U。时间整体偏早一小时可在时差工具中输入 60，导出新的 XMLTV。'],
 ['哪些内容可以使用？','请使用自己制作、获得许可或服务商授权的内容。播放器不提供付费频道权限。使用前请核对授权地区、设备限制和转播许可。']
];
const sample = '#EXTM3U\n#EXTINF:-1 tvg-id="demo" group-title="Demo",Flower · MP4\nhttps://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4\n';
const main = document.querySelector('main');
let session, links=[], player;
function el(parent,tag,text='',attrs={}){
  const node=document.createElement(tag);
  if(Array.isArray(text)) siteLanguage.label(node,...text);
  else if(text===''||tag==='span'||attrs.download||attrs.raw) node.textContent=text;
  else siteLanguage.label(node,text);
  Object.assign(node,attrs);
  parent.append(node);
  return node;
}
const row=p=>el(p,'div','',{className:'row'});
const btn=(p,t,fn)=>el(p,'button',t,{onclick:fn});
function field(p,title,value='',type='text'){
  const n=el(p,'input','',{placeholder:title,title,value,type,autocomplete:'off'});
  siteLanguage.field(n,title);
  return n;
}
function pick(p,items){
  const s=el(p,'select');
  for(const item of items) el(s,'option',item,{raw:items[0]==='全部分组' && s.length>0});
  return s;
}
function download(p,data,name){
  const href=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));
  links.push(href);
  el(p,'a','↓ '+name,{href,download:name,className:'download'});
}
function url(s){
  let u;
  try{u=new URL(s)}catch{}
  if(!u || u.protocol!=='https:' || u.username || u.password) throw Error('请使用完整的 HTTPS 地址');
  return u;
}
async function read(s,signal,probe=false){
  const r=await fetch(url(s),{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)]),credentials:'omit',cache:'no-store',redirect:'error'});
  if(!r.ok) throw Error('HTTP '+r.status);
  if(probe){
    const reader=r.body.getReader();
    const first=await reader.read();
    await reader.cancel();
    if(first.done) throw Error('空响应');
    return [r.status+' · ',r.headers.get('content-type')||'未知类型'];
  }
  return r.text();
}
function source(p,title){
  el(p,'small',[title,' · 粘贴内容、单个 HTTPS 地址或选择文件（支持多选）']);
  const box=el(p,'textarea','',{rows:5,placeholder:title,spellcheck:false});
  siteLanguage.field(box,title);
  const picker=el(p,'div','',{className:'file-picker'});
  const file=el(picker,'input','',{type:'file',multiple:true,hidden:true});
  btn(picker,'选择文件',()=>file.click());
  const names=el(picker,'small');
  file.onchange=()=>{names.textContent=Array.from(file.files,f=>f.name).join(', ')};
  return async signal=>{
    const docs=await Promise.all(Array.from(file.files,f=>f.text().catch(()=>{throw Error('无法读取文件')})));
    const v=box.value.trim();
    if(v) docs.unshift(/^https:\/\/\S+$/i.test(v)?await read(v,signal):v);
    if(!docs.length) throw Object.assign(Error(),{parts:['请提供',title]});
    return docs;
  };
}
function parse(data){
  if(/^#EXT-X-/m.test(data)) throw Error('这是 HLS 清单，请用 HLS 检查或在播放器输入流地址');
  let meta='';
  const list=[];
  for(const line of data.split(/\r?\n/).map(v=>v.trim())){
    if(line.startsWith('#EXTINF:')) meta=line;
    if(!line||line.startsWith('#')) continue;
    if(!/^(https?|rtsp|rtmp):\/\/\S+$/i.test(line)) throw Error('无法识别频道地址，请检查列表格式');
    const attr=k=>meta.match(new RegExp(k+'="([^"]*)"','i'))?.[1]||'';
    list.push({name:meta.replace(/^#EXTINF:(?:"[^"]*"|[^",])*,/,'')||attr('tvg-name')||siteLanguage.t('频道 ')+(list.length+1),group:attr('group-title'),id:attr('tvg-id'),logo:attr('tvg-logo'),url:line});
    meta='';
  }
  return list;
}
function encode(list,format='m3u'){
  if(format==='json') return JSON.stringify(list,null,2);
  if(format==='txt') return list.map(c=>c.url).join('\n');
  if(format==='csv'){
    const quote=v=>'"'+v.replace(/^[\s=+@-]/,"'$&").replaceAll('"','""')+'"';
    return '\ufeffname,group,id,logo,url\r\n'+list.map(c=>[c.name,c.group,c.id,c.logo,c.url].map(quote).join(',')).join('\r\n');
  }
  const clean=s=>s.replace(/["\r\n]/g,' ');
  return '#EXTM3U\n'+list.map(c=>'#EXTINF:-1 tvg-id="'+clean(c.id)+'" tvg-logo="'+clean(c.logo)+'" group-title="'+clean(c.group)+'",'+c.name+'\n'+c.url).join('\n');
}
function browse(p,list,render){
  const bar=row(p), query=field(bar,'搜索频道或节目'), groups=pick(bar,['全部分组',...new Set(list.map(c=>c.group))]);
  const area=el(p,'div');
  function update(){
    area.replaceChildren();
    const found=list.filter(c=>(!groups.selectedIndex||groups.value===c.group)&&c.name.toLowerCase().includes(query.value.toLowerCase()));
    el(area,'small',[found.length,' 项']);
    let i=0;
    function more(){
      for(const c of found.slice(i,i+40)) render(row(area),c);
      i+=40;
      if(i<found.length) btn(area,'加载更多',e=>{e.target.remove();more()});
    }
    more();
  }
  query.oninput=groups.onchange=update;
  update();
}
function editor(out,list){
  const history=[], bar=row(out), body=el(out,'div');
  function save(){
    history.push(list.map(c=>({...c})));
    if(history.length>20) history.shift();
  }
  btn(bar,'新增频道',()=>{save();list.unshift({name:'',group:'',url:'',id:'',logo:''});draw()});
  btn(bar,'按地址去重',()=>{save();const seen=new Set();list=list.filter(c=>!seen.has(c.url)&&seen.add(c.url));draw()});
  btn(bar,'撤销',()=>{if(history.length){list=history.pop();draw()}});
  btn(bar,'导出 M3U',()=>{
    if(!list.length||list.some(c=>!c.name.trim()||!/^(https?|rtsp|rtmp):\/\/\S+$/i.test(c.url))) return alert(siteLanguage.t('请填写频道名称和有效地址'));
    download(row(out),encode(list),'edited.m3u');
  });
  function draw(){
    body.replaceChildren();
    browse(body,list,(r,c)=>{
      for(const [key,label] of Object.entries({name:'名称',group:'分组',id:'tvg-id',url:'地址',logo:'图标'})){
        const n=field(r,label,c[key]);
        n.onchange=()=>{save();c[key]=n.value.trim()};
      }
      btn(r,'删除',()=>{save();list.splice(list.indexOf(c),1);draw()});
    });
  }
  draw();
}
function play(out,list,forceHls=false){
  const video=el(out,'video','',{controls:true,playsInline:true});
  const note=el(out,'p','选择频道开始播放');
  video.onerror=()=>siteLanguage.label(note,'播放失败，请检查格式和访问权限');
  browse(out,list,(r,c)=>btn(r,'▶ '+c.name,()=>{
    let address;
    try{address=url(c.url).href}catch(e){siteLanguage.label(note,e.message);return}
    player?.destroy();
    siteLanguage.label(note,()=>c.name);
    if((forceHls||/\.m3u8(?:$|\?)|output=m3u8/i.test(address))&&window.Hls?.isSupported()){
      player=new Hls();
      player.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal) siteLanguage.label(note,'HLS 加载失败，请检查跨域权限和流格式')});
      player.loadSource(address);
      player.attachMedia(video);
    }else video.src=address;
    video.play().catch(()=>siteLanguage.label(note,'请点击播放键或检查浏览器格式支持'));
  }));
}
function xtream(p,key){
  const link=field(row(p),'含 username 和 password 的 M3U 地址');
  const bar=row(p), host=field(bar,'https://服务器:端口'), user=field(bar,'用户名'), pass=field(bar,'密码','','password'), format=pick(bar,['m3u8','ts']);
  link.oninput=()=>{
    try{
      const u=url(link.value);
      host.value=u.origin;
      user.value=u.searchParams.get('username')||'';
      pass.value=u.searchParams.get('password')||'';
      format.value=u.searchParams.get('output')==='ts'?'ts':'m3u8';
    }catch{host.value=user.value=pass.value=''}
  };
  el(p,'small','生成的链接含密码。仅使用自己的账号，提交前核对服务器。');
  return async(out,signal)=>{
    const u=url(host.value);
    if(!user.value||!pass.value) throw Error('请填写用户名和密码');
    u.pathname=key==='login'?'/player_api.php':'/get.php';
    u.hash='';
    u.search=new URLSearchParams({username:user.value,password:pass.value});
    if(key==='xc'){
      u.searchParams.set('type','m3u_plus');
      u.searchParams.set('output',format.value);
      link.value=u.href;
      link.select();
      el(out,'p','已生成并选中上方链接，可复制到播放器。');
    }else{
      const info=JSON.parse(await read(u.href,signal)).user_info;
      if(!info||String(info.auth)!=='1') throw Error('服务商未确认登录，请核对账号');
      const statuses={active:'有效',expired:'已过期',disabled:'已禁用',banned:'已封禁'};
      const state=String(info.status||'').toLowerCase();
      el(out,'p',['状态 ',Object.hasOwn(statuses,state)?statuses[state]:info.status||'未提供',' · 到期 ',(Number(info.exp_date)>0?()=>new Date(info.exp_date*1000).toLocaleString(siteLanguage.language()):'未提供'),' · 连接 ',(info.active_cons??'?'),' / ',(info.max_connections??'?')]);
    }
  };
}
function time(value){
  const m=value?.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?(?:\s*([+-])(\d\d)(\d\d))?$/);
  if(!m||+m[8]>23||+m[9]>59) return NaN;
  const local=Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0));
  if(stamp(local).slice(0,14)!==m.slice(1,6).join('')+(m[6]||'00')) return NaN;
  return local-(m[7]==='-'?-1:1)*((+m[8]||0)*60+(+m[9]||0))*60000;
}
function stamp(ms){return new Date(ms).toISOString().slice(0,19).replace(/\D/g,'')+' +0000'}
function guide(out,key,docs,list,options){
  const channels=new Map(), shows=[], errors=[];
  for(const text of docs){
    const doc=new DOMParser().parseFromString(text,'application/xml');
    if(doc.querySelector('parsererror')||doc.documentElement.nodeName!=='tv') throw Error('XML 无效或缺少 tv 根节点');
    for(const ch of doc.querySelectorAll('tv > channel')){
      const id=ch.getAttribute('id');
      if(!id) errors.push('频道缺少 ID');
      else if(channels.has(id)) errors.push(['重复频道 ',id]);
      else channels.set(id,ch);
    }
    for(const node of doc.querySelectorAll("tv > programme")) shows.push(node);
  }
  const title=id=>channels.get(id)?.querySelector('display-name')?.textContent||id;
  const entries=shows.map(node=>{
    const id=node.getAttribute('channel'), start=time(node.getAttribute('start')), stop=time(node.getAttribute('stop'));
    if(!channels.has(id)) errors.push(['未知频道 ',id]);
    if(!Number.isFinite(start)||!Number.isFinite(stop)||stop<=start) errors.push(['缺失或异常时间 ',id]);
    return {node,id,start,stop,group:title(id),name:title(id)+' · '+(node.querySelector('title')?.textContent||siteLanguage.t('无标题'))};
  });
  el(out,'p',[channels.size,' 个频道 · ',shows.length,' 个节目 · ',errors.length,' 个问题']);
  for(const error of errors.slice(0,30)) el(out,'small',error);
  if(key==='validate') return;
  if(key==='view') return browse(out,entries.sort((a,b)=>a.start-b.start),(r,e)=>el(r,'span',[()=>title(e.id)+' · '+(e.node.querySelector('title')?.textContent||siteLanguage.t('无标题'))+'　'+new Date(e.start).toLocaleString(siteLanguage.language())+' – '+new Date(e.stop).toLocaleTimeString(siteLanguage.language())]));
  if(key==='match'){
    const norm=s=>s.trim().toLowerCase(), ids=new Map();
    for(const id of channels.keys()){
      const n=norm(title(id));
      ids.set(n,ids.has(n)?null:id);
    }
    let count=0;
    for(const c of list){
      const id=ids.get(norm(c.name));
      if(id&&id!==c.id){count++;c.id=id}
    }
    el(out,'p',['已更新 ',count,' 项，重名或未匹配的频道保持原值']);
    return download(out,encode(list),'matched.m3u');
  }
  const xml=document.implementation.createDocument(null,'tv'), tv=xml.documentElement;
  const {minutes,filter,from,to}=options;
  if(from>=to||!Number.isInteger(minutes)||Math.abs(minutes)>1440) throw Error('检查日期范围或分钟数（±1440）');
  const keep=new Set();
  for(const [id,ch] of channels){
    if(filter&&!title(id).includes(filter)&&!id.includes(filter)) continue;
    keep.add(id);
    tv.append(xml.importNode(ch,true));
  }
  const seen=new Set();
  for(const {node,id,start,stop} of entries){
    if(key==='merge'&&(!keep.has(id)||start<from||start>=to)) continue;
    const copy=xml.importNode(node,true);
    if(key==='shift'){
      if(!Number.isFinite(start)||!Number.isFinite(stop)) throw Error('请先修复节目时间');
      copy.setAttribute('start',stamp(start+minutes*60000));
      copy.setAttribute('stop',stamp(stop+minutes*60000));
    }else{
      const identity=JSON.stringify([id,start,stop,node.querySelector('title')?.textContent]);
      if(seen.has(identity)) continue;
      seen.add(identity);
    }
    tv.append(copy);
  }
  el(out,'p',['输出 ',tv.getElementsByTagName('programme').length,' 个节目']);
  download(out,new XMLSerializer().serializeToString(xml),'guide.xml');
}
function setup(p,key){
  if(key==='xc'||key==='login') return xtream(p,key);
  if(key==='sample'){
    download(row(p),sample,'demo.m3u');
    return out=>play(out,parse(sample));
  }
  const xml=['view','match','validate','merge','shift'].includes(key);
  const input=(!xml||key==='match')&&source(p,key==='hls'?'HLS 清单':'M3U 或逐行媒体地址');
  const epg=xml&&source(p,'XMLTV（未压缩）');
  let fmt,size,minutes,filter,from,to;
  let server,username,password;
  if(key==='play'){
    fmt=pick(p,['加载列表','单路直播','单路 HLS','Xtream 登录']);
    const bar=row(p);
    server=field(bar,'https://服务器:端口');
    username=field(bar,'用户名');
    password=field(bar,'密码','','password');
    fmt.onchange=()=>{
      bar.style.display=fmt.selectedIndex===3?'flex':'none';
      for(const n of [p.querySelector('textarea'),p.querySelector('.file-picker'),p.querySelector('small')]) n.style.display=fmt.selectedIndex===3?'none':'block';
    };
    fmt.onchange();
  }
  if(key==='convert') fmt=pick(p,['m3u','m3u8','csv','json','txt']);
  if(key==='split') size=field(row(p),'每份数量，0 按分组','0','number');
  if(key==='shift'){
    el(p,'small','偏移分钟数，负数提前，正数延后。输出使用 UTC。');
    minutes=field(row(p),'分钟','60','number');
  }
  if(key==='merge'){
    el(p,'small','按频道名称或 ID、开始日期和结束日期筛选（UTC，可留空）');
    const bar=row(p);
    filter=field(bar,'频道');from=field(bar,'起始','','date');to=field(bar,'结束','','date');
  }
  if(key==='test') el(p,'small','开始后会逐条访问媒体地址，检测响应不代表能解码。请仅检测获授权的来源。');
  if(key==='edit') el(p,'small','留空即可新建。导出保留名称、分组、ID、图标和地址，不保留自定义指令。');
  return async(out,signal)=>{
    const start=performance.now();
    let data=[];
    if(input){
      if(key==='play'&&fmt.selectedIndex===3){
        const u=new URL('/get.php',url(server.value));
        if(!username.value||!password.value) throw Error('请填写用户名和密码');
        u.search=new URLSearchParams({username:username.value,password:password.value,type:'m3u_plus',output:'m3u8'});
        data=[await read(u.href,signal)];
      }else if(key==='play'&&fmt.selectedIndex) data=[p.querySelector('textarea').value.trim()];
      else if(key!=='edit'||p.querySelector('textarea').value.trim()||p.querySelector('input').files.length) data=await input(signal);
    }
    if(key==='hls'){
      for(const text of data){
        if(!/^#EXTM3U/m.test(text)||!/^#EXT-X-/m.test(text)) throw Error('未识别 HLS 清单');
        const variants=text.match(/^#EXT-X-STREAM-INF:.*/gm)||[];
        const segments=text.match(/^#EXTINF:.*/gm)||[];
        const methods=Array.from(text.matchAll(/#EXT-X-KEY:.*?METHOD=([^,\s]+)/g),m=>m[1]);
        el(out,'p',[variants.length,' 个版本 · ',segments.length,' 个分片 · ',segments.reduce((s,v)=>s+parseFloat(v.slice(8)),0).toFixed(1),' 秒 · 加密 ',([...new Set(methods)].join(', ')||'未声明')]);
        for(const v of variants) el(out,'small',v.slice(18));
      }
      return;
    }
    const list=data.flatMap(parse);
    if(input&&!list.length&&key!=='edit') throw Error('没有频道');
    if(xml) return guide(out,key,await epg(signal),list,{
      minutes:Number(minutes?.value||0),filter:filter?.value.trim(),
      from:from?.value?from.valueAsNumber:-Infinity,to:to?.value?to.valueAsNumber+86400000:Infinity
    });
    const groups=new Map();
    for(const c of list){
      if(!groups.has(c.group)) groups.set(c.group,[]);
      groups.get(c.group).push(c);
    }
    switch(key){
      case 'play': return play(out,list,fmt.selectedIndex===2||fmt.selectedIndex===3);
      case 'edit': return editor(out,list);
      case 'convert': return download(out,encode(list,fmt.value),'playlist.'+fmt.value);
      case 'analyze':
        el(out,'p',[list.length,' 个频道 · 重复地址 ',(list.length-new Set(list.map(c=>c.url)).size),' · 缺少 ID ',list.filter(c=>!c.id).length,' · 读取与解析 ',Math.round(performance.now()-start),' ms']);
        for(const [name,items] of groups) el(out,'small',[name?()=>name:'未分组',' · ',items.length]);
        break;
      case 'test':
        for(const c of list){
          signal.throwIfAborted();
          const line=el(out,'p',c.name+' …');
          try{siteLanguage.label(line,c.name+' · ',await read(c.url,signal,true))}
          catch(e){siteLanguage.label(line,c.name+' · ',message(e))}
        }
        break;
      case 'split':{
        const n=Number(size.value);
        if(!Number.isSafeInteger(n)||n<0) throw Error('请输入非负整数');
        if(n) for(let i=0;i<list.length;i+=n) download(row(out),encode(list.slice(i,i+n)),'part-'+(1+i/n)+'.m3u');
        else for(const [name,items] of groups) download(row(out),encode(items),(name||siteLanguage.t('未分组'))+'.m3u');
      }
    }
  };
}
function message(e){
  if(e.name==='TimeoutError') return '请求超时';
  if(e instanceof TypeError) return '无法读取，请检查网络、跨域权限或重定向';
  if(e instanceof SyntaxError) return '服务商响应格式异常';
  return e.parts || e.message;
}
function clear(){
  session?.abort();
  player?.destroy();
  player=null;
  for(const href of links) URL.revokeObjectURL(href);
  links=[];
}
function route(){
  clear();
  main.replaceChildren();
  const key=location.hash.slice(1);
  if(key==='help'){
    el(main,'h1','IPTV 使用指南');
    for(const [q,a] of help){
      const d=el(main,'details');
      el(d,'summary',q);el(d,'p',a);
    }
  }else if(Object.hasOwn(catalog,key)){
    el(main,'a','← 全部工具',{href:'#'});
    el(main,'h1',catalog[key][0]);
    el(main,'p',catalog[key][1]);
    const panel=el(main,'article');
    const run=setup(panel,key);
    el(panel,'small','文件在浏览器中处理。网络来源需支持 HTTPS 和跨域访问。仅加载可信来源，播放时会连接其媒体服务器。');
    const bar=row(panel), go=btn(bar,({login:'检查登录',xc:'生成链接',test:'开始检测',play:'加载频道',edit:'打开编辑器',sample:'体验播放'})[key]||'开始处理');
    go.className='primary';
    const stop=btn(bar,'停止',()=>session.abort());
    stop.hidden=true;
    const status=el(main,'p','',{id:'status'}), out=el(main,'div','',{id:'out'});
    status.setAttribute('role','status');
    go.onclick=async()=>{
      clear();
      session=new AbortController();
      const {signal}=session;
      out.replaceChildren();
      go.disabled=true;stop.hidden=false;
      siteLanguage.label(status,'处理中…');
      try{await run(out,signal);siteLanguage.label(status,'处理完成')}
      catch(e){siteLanguage.label(status,message(e))}
      finally{
        if(signal.aborted) siteLanguage.label(status,'已停止');
        stop.hidden=true;go.disabled=false;
      }
    };
  }else{
    el(main,'small','IPTV Player:Online Live TV　 /　 工具');
    el(main,'h1','IPTV 在线工具');
    el(main,'p','整理播放列表、检查直播源，或让节目单与频道对应。');
    let nav;
    for(const [i,[id,[title,desc]]] of Object.entries(catalog).entries()){
      if([0,4,10].includes(i)){
        el(main,'h2',i===0?'播放与连接':i===4?'播放列表':'电子节目单');
        nav=el(main,'nav');
      }
      const a=el(nav,'a',String(i+1).padStart(2,'0')+'　↗',{href:'#'+id});
      el(a,'strong',title);el(a,'small',desc);
    }
  }
  scrollTo(0,0);
}
window.addEventListener('hashchange',route);
route();

