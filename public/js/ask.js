/* Ask Fursat page: the input, the three tabs and the answer panel. The thinking is in ask-core.js (window.FKAsk). */
(function(){
  var q=document.getElementById("af-q"),send=document.getElementById("af-send"),out=document.getElementById("as-results");
  if(!q||!send||!out||!window.FKAsk)return;
  var mode="food",calm=matchMedia("(prefers-reduced-motion: reduce)").matches,items=[],ok=null,st=document.getElementById("as-status"),
    ready=fetch("/data/menu.json").then(function(r){return r.json()}).then(function(j){
      try{ok=JSON.parse(document.getElementById("ask-ok").textContent)}catch(e){ok=null}
      /* only items whose name and price match food.json / drinks.json are shown, under that name */
      items=ok?j.filter(function(it){return ok.hasOwnProperty(it.n+"|"+it.p)}).map(function(it){var c={};for(var k in it)c[k]=it[k];c.n=ok[it.n+"|"+it.p];return c}):[]}).catch(function(){items=[]});
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
  var HI={food:"Try: spicy veg under 300",drinks:"Try: soft drinks, coffee, cool",sree:"Filter the special menu"};
  var ARROW='<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-arrow"/></svg>',
      WAI='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2a9.9 9.9 0 0 0-8.47 15.04L2 22l5.1-1.34A9.9 9.9 0 1 0 12.04 2zm0 1.8a8.1 8.1 0 1 1-4.2 15.02l-.3-.18-3 .79.8-2.92-.2-.31A8.1 8.1 0 0 1 12.04 3.8zM8.6 7.4c-.2 0-.5.07-.75.35-.26.28-1 .97-1 2.37s1.03 2.75 1.17 2.94c.14.19 2 3.17 4.9 4.32 2.4.95 2.9.76 3.42.71.52-.05 1.68-.69 1.92-1.35.24-.66.24-1.23.17-1.35-.07-.12-.26-.19-.54-.33-.28-.14-1.68-.83-1.94-.92-.26-.1-.45-.14-.64.14-.19.28-.73.92-.9 1.1-.16.19-.33.21-.61.07-.28-.14-1.2-.44-2.28-1.4-.84-.75-1.41-1.68-1.58-1.96-.16-.28-.02-.43.12-.57.13-.13.28-.33.43-.5.14-.16.19-.28.28-.47.1-.19.05-.35-.02-.5-.07-.14-.62-1.55-.86-2.1-.22-.5-.45-.5-.64-.51z"/></svg>';
  function btn(c,cls){var ext=c.ext?' target="_blank" rel="noopener"':"";
    return '<a class="fk-btn fk-btn--md fk-btn--'+(c.k==="primary"?"primary":"secondary")+' fk-btn--on-dark '+cls+'" href="'+esc(c.h)+'"'+ext+'>'+(c.ext&&/wa\.me/.test(c.h)?WAI:"")+"<span>"+esc(c.t)+"</span>"+ARROW+"</a>"}
  /* gold tile icon by category: ONE map. Key = category text, lower case. Unknown category -> generic food (i-utensils) or generic drink (i-cup) by food/drink. */
  var CAT={"soft drinks":"i-soft","energy":"i-soft","mocktails":"i-mock","smoothies":"i-mock","milk shakes":"i-mock","cold coffee & frappes":"i-mock","iced coffee":"i-mock",
    "silly classic":"i-cocktail","the classic":"i-cocktail","long island iced tea":"i-cocktail","shooters":"i-cocktail","beer":"i-beer",
    "whisky":"i-spirit","vodka":"i-spirit","gin":"i-spirit","rum":"i-spirit","brandy":"i-spirit","tequila":"i-spirit","liqueur":"i-spirit",
    "starters":"i-starter","appetizers":"i-starter","finger bites":"i-starter","quick bites":"i-starter","momos":"i-starter",
    "mains":"i-main","asian mains":"i-main","regional specials":"i-main","pasta":"i-main","pizza":"i-main","sandwiches & burgers":"i-main","healthy bowls":"i-main",
    "biryani & rice":"i-biryani","desserts":"i-dessert","cookies":"i-dessert","breads":"i-bread","indian breads":"i-bread"};
  function catIcon(it){var c=String(it.c||"").toLowerCase();if(c==="special drinks"&&it.a)return"i-cocktail";
    return CAT[c]||(it.k==="drink"||c==="special drinks"?"i-cup":"i-utensils")}
  function card(r,k){var it=r.it,tags=[it.c,it.a?"Contains alcohol, 21+":""].filter(Boolean).join(" \u00b7 "),
    vg=it.v==="veg"?'<span class="ar-vg is-veg" role="img" aria-label="Veg"></span>':it.v==="nonveg"?'<span class="ar-vg is-nv" role="img" aria-label="Non-veg"></span>':"",
    ic=catIcon(it);/* gold tile icon by category (CAT map above); the veg / non-veg dot beside the name carries veg */
    return '<li class="fk-card ar" style="--k:'+k+'"><div class="fk-card__b"><span class="ar-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#'+ic+'"/></svg></span><h3 class="fk-ty-h4 fk-card__t" translate="no">'+vg+'<a href="/menu/#dish='+encodeURIComponent(it.n)+'"><span>'+esc(it.n)+'</span></a></h3><p class="fk-card__p">'+esc(tags)+'</p><div class="fk-card__foot"><span class="fk-card__price">'+(it.f?'<small>from</small>':'')+'\u20b9'+it.p+'</span><span class="fk-card__go" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div></div></li>'}
  function render(text,a,quiet){
    var list=a.items||[],dish=a.type==="dishes"&&list.length,fine=(a.fine||[]).slice();
    var h='<h2 class="fk-ty-h2 rs-h" id="as-rh" tabindex="-1"><span>'+esc(a.title||"")+"</span></h2>";
    if(a.lead)h+='<p class="rs-lead'+(dish?"":" rs-lead--big")+'">'+esc(a.lead)+"</p>";
    if(dish){h+='<ol class="rs-list">'+list.map(function(r,k){return card(r,k)}).join("")+"</ol>";
      (a.ctas||[]).forEach(function(c){h+=btn(c,"rs-cta")});
      if(!(a.ctas||[]).some(function(c){return c.ext&&c.k==="primary"}))h+=btn({t:"Reserve a table on WhatsApp",h:FKAsk.waUrl("Hi Fursat! I would like to reserve a table."),k:"primary",ext:1},"rs-wa")}
    else{
      if(a.chips&&a.chips.length)h+='<ul class="rs-chips" aria-label="Try one of these">'+a.chips.map(function(c){return'<li><button type="button" data-q="'+esc(c)+'">'+esc(c)+"</button></li>"}).join("")+"</ul>";
      h+='<div class="rs-ctas">'+(a.ctas||[]).map(function(c){return btn(c,"rs-cta")}).join("")+"</div>"}
    fine.unshift('Prices from the <span class="brand-t">Fursat</span> printed menu. Taxes extra.');
    if(!dish)fine=a.type==="route"||a.type==="info"||a.type==="talk"||a.type==="fallback"?[]:fine;
    if(fine.length)h+='<p class="rs-fine">'+fine.map(function(f,i){return i===0&&dish?f:esc(f)}).join(" ")+"</p>";
    out.className="rs"+(dish?"":" rs-plain");
    out.innerHTML=h;out.hidden=false;if(quiet)return;
    if(st)st.textContent=dish?list.length+(list.length===1?" result":" results")+" for "+text+". Press Tab to move through them.":(a.title||"")+". "+(a.lead||"");
    var hd=document.getElementById("as-rh"),pn=document.getElementById("ah-ans")||out,R=pn.getBoundingClientRect(),top0=parseInt(getComputedStyle(document.documentElement).getPropertyValue("--sh-h"))||80;
    if(R.top<top0||R.bottom>innerHeight+40)pn.scrollIntoView({behavior:calm?"auto":"smooth",block:"start"});
    hd.focus({preventScroll:true})}
  function sreeAnswer(){var l=items.filter(function(it){return it.k==="sree"}).map(function(it){return{it:it,why:[]}});
    return{type:"dishes",title:"Special menu",items:l,ctas:[],fine:l.some(function(r){return r.it.a})?["Alcohol is served to guests aged 21 and above only."]:[],mode:"sree"}}
  function setTab(m,keep){mode=m;document.querySelectorAll("[data-tab]").forEach(function(b){b.setAttribute("aria-pressed",b.dataset.tab===m?"true":"false")});
    document.querySelectorAll("[data-for]").forEach(function(c){c.hidden=c.dataset.for!==m});q.placeholder=HI[m];
    if(!keep){q.value="";out.hidden=true;out.innerHTML="";if(st)st.textContent=""}}
  function go(){var text=q.value.trim();
    if(!text&&mode!=="sree"){if(st)st.textContent="Type what you feel like, then press Enter.";q.focus();return}
    if(st)st.textContent="";out.hidden=false;out.className="rs";out.innerHTML=calm?"":'<div class="mot-skeleton" style="height:96px;border-radius:14px;margin:12px 0;"></div><div class="mot-skeleton" style="height:96px;border-radius:14px;margin:12px 0;"></div>';
    ready.then(function(){
      var a=text?FKAsk.answer(text,items,{mode:mode}):sreeAnswer();
      if(a.type==="empty"){out.hidden=true;return}
      if(a.mode&&a.mode!==mode&&a.type!=="route"&&a.type!=="info"&&a.type!=="talk")setTab(a.mode,true);
      render(text,a)})}
  function setMode(m){setTab(m);if(m==="sree")ready.then(function(){render("",sreeAnswer())})}
  document.querySelectorAll("[data-tab]").forEach(function(b){b.addEventListener("click",function(){setMode(b.dataset.tab)})});
  send.addEventListener("click",go);
  q.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();go()}});
  document.querySelectorAll("[data-mood]").forEach(function(b){b.addEventListener("click",function(){q.value=b.dataset.mood;go()})});
  out.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-q]");if(b){q.value=b.dataset.q;go()}});
  /* phone: the page is one screen; follow the visible height so the keyboard does not push the answer out of view */
  var vv=window.visualViewport;if(vv&&matchMedia("(max-width:900px)").matches){var setV=function(){document.documentElement.style.setProperty("--vvh",Math.round(vv.height)+"px")};var setT=function(){var a=document.querySelector(".ah");if(a)document.documentElement.style.setProperty("--ah-top",Math.max(0,Math.round(a.getBoundingClientRect().top+scrollY))+"px")};vv.addEventListener("resize",setV);addEventListener("resize",setT);setV();setT();addEventListener("load",setT)}
  /* page-aware start: /ask?q=coffee%20and%20desserts (from the Ask Fursat button on other pages) */
  var pq=new URLSearchParams(location.search).get("q");if(pq){q.value=pq.slice(0,80);go()}
  var mic=document.getElementById("af-mic"),SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(mic&&SR){mic.hidden=false;var rec=null;mic.addEventListener("click",function(){
    if(rec){rec.stop();return}
    rec=new SR();rec.lang="en-IN";rec.interimResults=false;rec.maxAlternatives=1;mic.setAttribute("aria-pressed","true");
    rec.onresult=function(e){q.value=e.results[0][0].transcript;go()};
    rec.onend=rec.onerror=function(){rec=null;mic.setAttribute("aria-pressed","false")};
    try{rec.start()}catch(x){rec=null;mic.setAttribute("aria-pressed","false")}})}
})();
