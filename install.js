(()=>{
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(console.warn);
  if (location.pathname.startsWith('/app/') && new URLSearchParams(location.search).get('install') === '1') {
    history.replaceState(null,'',location.pathname+location.hash);
    if (!matchMedia('(display-mode: standalone)').matches && !navigator.standalone) {
      const link=document.createElement('button');
      link.dataset.install='';
      link.textContent='Add to home screen';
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
  let completed=false;
  const installed=()=>completed||standalone.matches||navigator.standalone;
  function sync(){
    document.documentElement.classList.toggle('won-installed',!!installed());
    if(installed())remove();
  }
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
    bar.innerHTML='<img src="/pin192.png" width="46" height="46" alt=""><div><b>What’s On NZ</b><small>Your guide in one tap</small></div>'+
      '<button data-install>'+(promptEvent?'Install':'How to add')+'</button><button class="close-offer" aria-label="Dismiss installation offer">×</button>';
    bar.lastChild.onclick=dismiss;
    document.body.append(bar);
  }
  window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;offer()});
  window.addEventListener('appinstalled',()=>{completed=true;promptEvent=null;sync();document.querySelector('#install-help')?.close()});
  standalone.addEventListener?.('change',sync);
  sync();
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
    const city=document.querySelector('#editionConfig');
    if(city)try{localStorage.setItem('won-city',JSON.parse(city.textContent).id)}catch{}
    dismiss();
    if(promptEvent){
      const prompt=promptEvent;promptEvent=null;
      try{await prompt.prompt();return}catch{}
    }
    instructions();
  });
  function instructions(){
    const ua=navigator.userAgent;
    const android=/Android/.test(ua);
    const embedded=/Instagram|FBAN|FBAV|; wv\)/i.test(ua);
    const samsung=/SamsungBrowser/i.test(ua);
    let steps, note='';
    if(embedded){
      steps=['Open the <b>⋯</b> menu in this browser.', 'Choose <b>Open in '+(apple?'Safari':'browser')+'</b>.', 'Tap <b>☰</b> on What’s On NZ and choose <b>Add to home screen</b>.'];
    }else if(apple){
      steps=['Tap the <b>Share</b> button in Safari.', 'Choose <b>Add to Home Screen</b>.', 'Turn on <b>Open as Web App</b> if shown, then tap <b>Add</b>.'];
      if(/CriOS|FxiOS|EdgiOS/.test(ua)) steps[0]='Open this page in <b>Safari</b> and tap <b>Share</b>.';
    }else if(samsung){
      steps=['Tap <b>☰</b> in Samsung Internet.', 'Choose <b>Add page to</b> → <b>Home screen</b>.', 'Tap <b>Add</b> to confirm.'];
    }else if(android){
      steps=['Tap the <b>⋮</b> browser menu at the top right.', 'Choose <b>Add to Home screen</b> or <b>Install app</b>.', 'Tap <b>Install</b> to confirm.'];
      note='If you see Create shortcut, it adds a link that opens in your browser.';
      if(/Firefox|EdgA/.test(ua))steps[0]='Open your browser’s <b>menu</b>.';
    }else if(/Macintosh/.test(ua)&&/Safari/.test(ua)&&!/Chrome/.test(ua)){
      steps=['Choose <b>File</b> → <b>Add to Dock</b> in Safari.', 'Select <b>Add</b>.'];
    }else{
      steps=['In Chrome or Edge, look for the <b>install icon</b> in the address bar.', 'Select <b>Install</b> to confirm.'];
      note='If the option is missing, check your apps for What’s On NZ or try a supported browser.';
    }
    const dialog=document.createElement('dialog');
    dialog.id='install-help';
    dialog.setAttribute('aria-labelledby','install-title');
    dialog.innerHTML='<form method="dialog"><img width="46" height="46" src="/pin192.png" alt=""><strong>What’s On NZ</strong><button aria-label="Close instructions">×</button></form>'+
      '<h2 id="install-title">'+(apple||android?'Add to home screen':'Add to your computer')+'</h2>'+
      '<p>Open your local guide and saved outings in one tap.</p><ol>'+
      steps.map(s=>'<li><span>'+s+'</span></li>').join('')+'</ol>'+
      (note?'<p class="note">'+note+'</p>':'');
    document.body.append(dialog);
    dialog.onclose=()=>{dialog.remove();document.querySelector('#menuToggle')?.focus({preventScroll:true})};
    dialog.onclick=e=>{
      const r=dialog.getBoundingClientRect();
      if(e.target===dialog && (e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)) dialog.close();
    };
    dialog.showModal();
  }
})();
