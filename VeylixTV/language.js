const siteLanguage = (() => {
  const names = {
    en:'English', es:'Español', pt:'Português', fr:'Français',
    de:'Deutsch', it:'Italiano', pl:'Polski', tr:'Türkçe',
    eu:'Euskara', ar:'العربية', zh:'简体中文'
  };
  const key = 'VeylixTV.language';
  const choices = ['auto', ...Object.keys(names)];
  let preference = 'auto';
  try {
    const saved = localStorage.getItem(key);
    if (choices.includes(saved)) preference = saved;
  } catch {}
  function language() {
    if (preference !== 'auto') return preference;
    for (const locale of navigator.languages?.length ? navigator.languages : [navigator.language]) {
      const code = locale.toLowerCase().split(/[-_]/)[0];
      if (Object.hasOwn(names,code)) return code;
    }
    return 'en';
  }
  function t(value) {
    if (typeof value === 'function') return value();
    const dictionary = translations[language()];
    return dictionary && Object.hasOwn(dictionary,value) ? dictionary[value] : value;
  }

  // Bind only interface strings. Never rewrite a user's input or media data.
  const bindings = new WeakMap();
  function bind(node,update) {
    bindings.set(node,update);
    update();
  }
  function label(node,...parts) {
    const text = node.firstChild?.nodeType === Node.TEXT_NODE
      ? node.firstChild : node.appendChild(document.createTextNode(''));
    bind(node,()=>{ text.data = parts.flat().map(t).join(''); });
  }
  function field(node,title) {
    bind(node,()=>{
      node.placeholder = node.title = t(title);
      node.setAttribute('aria-label',t(title));
    });
  }
  const original = [];
  const walker = document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const source = node.data.trim();
    if (Object.hasOwn(translations.en,source)) original.push(()=>{node.data=t(source)});
  }
  for (const image of document.images) {
    const alt = image.alt;
    if (alt) original.push(()=>{image.alt=t(alt)});
  }
  const trigger = document.createElement('button');
  trigger.className='locale-trigger';
  trigger.setAttribute('aria-haspopup','dialog');
  document.querySelector('header').append(trigger);
  const dialog=document.createElement('dialog');
  dialog.className='locale-dialog';
  dialog.setAttribute('aria-labelledby','locale-heading');
  dialog.innerHTML='<form method="dialog"><div><h2 id="locale-heading"></h2><button value="close">×</button></div><button value="auto"></button></form>';
  for (const [code,name] of Object.entries(names)) {
    const button=document.createElement('button');
    button.lang=button.value=code;
    button.textContent=name;
    dialog.querySelector('form').append(button);
  }
  document.body.append(dialog);
  function render(){
    const code=language();
    for(const link of document.querySelectorAll('a[href^="privacy-policy.html"],a[href^="terms-of-use.html"]')){
      link.hash=link.pathname.endsWith('terms-of-use.html') && code!=='zh'?'en':code;
    }
    document.documentElement.lang=code==='zh'?'zh-CN':code;
    document.documentElement.dir=code==='ar'?'rtl':'ltr';
    for(const update of original) update();
    for(const node of document.querySelectorAll('main *')) bindings.get(node)?.();
    const selected=document.querySelector('[data-shot][aria-pressed=true]');
    if(selected) document.querySelector('#preview').alt=selected.querySelector('b').textContent;
    trigger.textContent=(code==='zh'?'中文':code.toUpperCase())+' ▾';
    trigger.setAttribute('aria-label',t('选择语言'));
    dialog.querySelector('h2').textContent=t('选择语言');
    dialog.querySelector('[value=close]').setAttribute('aria-label',t('关闭'));
    dialog.querySelector('[value=auto]').textContent=t('跟随系统');
    for(const option of dialog.querySelectorAll('button:not([value=close])')){
      option.setAttribute('aria-pressed',option.value===preference);
    }
  }
  trigger.onclick=()=>{
    dialog.returnValue='';
    dialog.showModal();
    dialog.querySelector('[aria-pressed=true]').focus();
  };
  dialog.onclose=()=>{
    if(!choices.includes(dialog.returnValue)) return;
    preference=dialog.returnValue;
    try { localStorage.setItem(key,preference); } catch {}
    render();
  };
  window.addEventListener('languagechange',render);
  window.addEventListener('storage',event=>{
    if(event.key===key){
      preference=choices.includes(event.newValue)?event.newValue:'auto';
      render();
    }
  });
  render();
  return {t,label,field,language};
})();
