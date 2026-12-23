(()=>{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(console.warn);
  if (location.pathname.startsWith('/app/') && new URLSearchParams(location.search).get('install') === '1') {
    history.replaceState(null,'',location.pathname+location.hash);
    if (!matchMedia('(display-mode: standalone)').matches && !navigator.standalone) {
      const link=document.createElement('button');
      link.dataset.install='';
      link.textContent='Install web app';
      link.className='action';
      document.querySelector('header').after(link);
      link.addEventListener('click',()=>link.hidden=true);
    }
  }
  const chooser=document.querySelector('#choose');
  if(chooser){
    let last;
    try{ last=localStorage.getItem('won-city') }catch{}
    const city=[...chooser.querySelectorAll('a')].find(a=>a.dataset.city===last);
    if(city&&!new URLSearchParams(location.search).has('choose')) location.replace(city.href);
    chooser.insertAdjacentHTML("beforeend","<p>More cities coming soon.</p>");
    restoreTheme();
  }
  function restoreTheme(){
    try{document.documentElement.dataset.theme=localStorage.getItem('whatsonnz-theme')||'day'}catch{}
  }
  const standalone=matchMedia('(display-mode: standalone)');
  const installed=()=>standalone.matches||navigator.standalone;
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
  let promptEvent, declined=false, active=0, interacted=false, saved=false;
  try{declined=!!localStorage.getItem('won-dismiss')}catch{}
  const remove=()=>document.querySelector('#install-offer')?.remove();
  function dismiss(){
    declined=true;
    remove();
    try{localStorage.setItem('won-dismiss','1')}catch{}
  }
  function offer(){
    if(declined||installed()||document.hidden||(!promptEvent&&!apple)||document.querySelector('#install-offer,dialog[open]'))return;
    if(!saved&&(!interacted||active<45))return;
    const bar=document.createElement('aside');
    bar.id='install-offer';
    bar.setAttribute('aria-label','What’s On NZ');
    bar.style.cssText='position:fixed;bottom:calc(env(safe-area-inset-bottom,0px) + '+(document.querySelector('#editionConfig')?'84':'14')+'px);left:50%;transform:translateX(-50%);display:flex;align-items:center;max-width:95%;width:max-content;border-radius:30px;box-shadow:0 3px 18px #0003;background:var(--ink);color:var(--paper);padding:3px 5px;z-index:10;';
    bar.innerHTML='<button data-install>＋ Install What’s On NZ</button><button aria-label="Dismiss installation offer">×</button>';
    for(const b of bar.children)b.style.cssText='background:transparent;border:none;font:600 15px system-ui;min-height:44px;min-width:44px;cursor:pointer;padding:0 12px;color:inherit;margin:0;';
    bar.lastChild.onclick=dismiss;
    document.body.append(bar);
  }
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;offer()});
  window.addEventListener('appinstalled',()=>{promptEvent=null;remove();document.querySelectorAll('[data-install]').forEach(el=>el.hidden=true)});
  standalone.addEventListener?.('change',()=>{if(installed())remove()});
  window.addEventListener('outing-saved',()=>{saved=true;offer()});
  for(const type of ['pointerdown','keydown','scroll']){
    window.addEventListener(type,()=>{interacted=true},{once:true,passive:true});
  }
  const clock=setInterval(()=>{
    if(!document.hidden)active++;
    if(declined||installed()||active>=45&&interacted){clearInterval(clock);offer()}
  },1000);
  document.addEventListener('visibilitychange',offer);
  document.addEventListener('click',async event=>{
    if(!event.target.closest('[data-install]')||installed())return;
    dismiss();
    if(promptEvent){
      const prompt=promptEvent;promptEvent=null;
      try{await prompt.prompt();return}catch{}
    }
    const dialog=document.createElement('dialog');
    dialog.style.cssText='margin:auto;padding:24px;width:min(90%,370px);border:1px solid var(--line);background:var(--paper);color:var(--ink);font:16px/1.6 system-ui';
    dialog.innerHTML='<strong>Keep What’s On NZ handy</strong><p style="margin:16px 0">'+
      (apple?'Open this page in Safari. Tap Share → Add to Home Screen. Turn on Open as Web App if shown, then tap Add.':
      /Android/.test(navigator.userAgent)?'Open this page in Chrome. Tap ⋮ → Add to Home screen → Install. If only Create shortcut appears, open the city guide first and try again.':
      'In Chrome or Edge, look for the install icon in the address bar or the Install option in the browser menu.')+
      '</p><form method="dialog"><button style="background:var(--accent);color:var(--paper);padding:12px 20px;border:none;font:inherit">Got it</button></form>';
    document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
  });
})();
