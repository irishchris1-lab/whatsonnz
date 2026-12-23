(()=>{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(console.warn);
  const chooser=document.querySelector('#choose');
  if(chooser){
    let last;
    try{ last=localStorage.getItem('won-city') }catch{}
    const city=[...chooser.querySelectorAll('a')].find(a=>a.dataset.city===last);
    if(city&&!new URLSearchParams(location.search).has('choose')) location.replace(city.href);
    chooser.insertAdjacentHTML('beforeend','<p>More cities coming soon.</p><button data-install>Add to home screen</button>');
    restoreTheme();
  }
  function restoreTheme(){
    try{document.documentElement.dataset.theme=localStorage.getItem('whatsonnz-theme')||'day'}catch{}
  }
  let promptEvent;
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  const hide=()=>{document.querySelectorAll('[data-install],#suggest').forEach(el=>el.hidden=true)};
  if(standalone){hide();return}
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event});
  window.addEventListener('appinstalled',hide);
  document.addEventListener('click',async event=>{
    if(!event.target.closest('[data-install]'))return;
    if(promptEvent){
      const prompt=promptEvent;promptEvent=null;
      await prompt.prompt();
      return;
    }
    const dialog=document.createElement('dialog');
    dialog.style.cssText='margin:auto;padding:24px;width:min(90%,370px);border:1px solid var(--line);background:var(--paper);color:var(--ink);font:16px/1.6 system-ui';
    const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
    dialog.innerHTML='<strong>Keep What’s On NZ handy</strong><p style="margin:16px 0">'+
      (apple?'Open this page in Safari. Tap Share → Add to Home Screen. Turn on Open as Web App if shown, then tap Add.':
      /Android/.test(navigator.userAgent)?'Open this page in Chrome. Tap ⋮ → Add to Home screen → Install. If only Create shortcut appears, open the city guide first and try again.':
      'In Chrome or Edge, look for the install icon in the address bar or the Install option in the browser menu.')+
      '</p><form method="dialog"><button style="background:var(--accent);color:var(--paper);padding:12px 20px;border:none;font:inherit">Got it</button></form>';
    document.body.append(dialog);dialog.onclose=()=>dialog.remove();dialog.showModal();
  });
  if(document.querySelector('#editionConfig')){
    try{
      if(localStorage.getItem('won-dismiss'))return;
      const visits=Number(localStorage.getItem('won-visits'))+1;
      localStorage.setItem('won-visits',visits);
      if(visits<2)return;
    }catch{return}
    const banner=document.createElement('aside');
    banner.id='suggest';
    banner.innerHTML='<button data-install>＋ Add What’s On NZ to home screen</button><button aria-label="Dismiss">×</button>';
    document.querySelector('header').after(banner);
    banner.lastChild.onclick=()=>{banner.remove();try{localStorage.setItem('won-dismiss','1')}catch{}};
  }
})();
