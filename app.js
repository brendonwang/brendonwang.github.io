'use strict';

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const prefersStill = matchMedia('(prefers-reduced-motion: reduce)');

// The palette is explicit so the first visit always opens on the daylight page.
const theme = one('.theme');
function setTheme(night) {
  document.documentElement.dataset.theme = night ? 'night' : 'day';
  one('meta[name="theme-color"]').content = night ? '#141a24' : '#fbfaf7';
  theme.title = night ? 'Switch to light mode' : 'Switch to dark mode';
  theme.setAttribute('aria-label', theme.title);
}
setTheme(document.documentElement.dataset.theme === 'night');
theme.addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme !== 'night');
  try { localStorage.setItem('brendon-theme',document.documentElement.dataset.theme); } catch {}
});

const nav = one('#nav');
const burger = one('.burger');
function showMenu(open) {
  nav.classList.toggle('open',open);
  burger.setAttribute('aria-expanded',String(open));
  burger.setAttribute('aria-label',open ? 'Close menu' : 'Open menu');
}
burger.addEventListener('click', () => {
  const open = !nav.classList.contains('open');
  showMenu(open);
  if(open && burger.matches(':focus-visible')) one('a',nav).focus();
});
document.addEventListener('click', e => {
  if (!burger.contains(e.target)) showMenu(false);
});
document.addEventListener('keydown',e=>{
  if (e.key==='Escape' && nav.classList.contains('open')) {showMenu(false);burger.focus()}
});
document.addEventListener('focusin',e=>{if(!e.target.closest('.masthead'))showMenu(false)});
matchMedia('(max-width:45rem)').addEventListener('change',()=>showMenu(false));

const jazz = one('[data-music]');
const track = one('#track');
const jazzLabel = one('span:last-child',jazz);
track.volume = .6;
const mini = one('.mini-player');
let headerVisible=true;
const reflectPlayer=()=>{mini.hidden = headerVisible || track.paused;};
mini.addEventListener('click',()=>track.pause());
if('IntersectionObserver' in window) {
  const watchHeader=new IntersectionObserver(([entry])=>{
    headerVisible=entry.isIntersecting;
    reflectPlayer();
  });
  watchHeader.observe(jazz);
}
function updateJazz(){
  reflectPlayer();
  jazz.setAttribute('aria-pressed',String(!track.paused));
  jazzLabel.textContent = track.paused ? 'Play jazz' : 'Pause jazz';
}
track.addEventListener('play',updateJazz);
track.addEventListener('pause',updateJazz);
jazz.addEventListener('click',async () => {
  if (!track.paused) { track.pause(); return; }
  try {await track.play();}
  catch(error) {
    if(error.name==='AbortError')return;
    one('#player-status').textContent = 'The audio could not be played. Try again.';
    jazzLabel.textContent='Retry jazz';
    track.load();
  }
});

const stack = one('.stack');
const prints = all('.print',stack);
let current = 0;
let turning = false;
function turnPage(direction=1){
  if(turning)return;
  const incoming = prints[(current+direction+prints.length)%prints.length];
  const outgoing = prints[current];
  const move = () => {
    current=prints.indexOf(incoming);
    prints.forEach((pic,i) => {
      const depth = (i-current+prints.length)%prints.length;
      pic.dataset.pos = depth;
      pic.setAttribute('aria-hidden',String(depth!==0));
    });
    one('.hint').hidden = current!==0;
    one('.moment').textContent=incoming.dataset.caption || '';
    one('#photo-caption').textContent='Photo '+(current+1)+' of '+prints.length+'. '+one('img',incoming).alt+'.';
    turning=false;
  };
  if(prefersStill.matches || !outgoing.animate){ move(); return; }
  turning=true;
  const anim=outgoing.animate([
    {transform:getComputedStyle(outgoing).transform,opacity:1},
    {transform:'translate('+(-direction*27)+'%,-5%) rotate('+(-direction*13)+'deg)',opacity:0}
  ],{duration:230,easing:'cubic-bezier(.2,.55,.63,1)',fill:'forwards'});
  anim.finished.then(()=>{
    outgoing.style.transition='none';
    move();
    anim.cancel();
    void outgoing.offsetWidth;
    outgoing.style.transition='';
  },move);
}
let down=null,hasSwiped=false;
stack.addEventListener('pointerdown',e=>{
  if(e.isPrimary) { down=e.clientX;hasSwiped=false;stack.setPointerCapture(e.pointerId); }
});
stack.addEventListener('pointercancel',()=>{down=null});
stack.addEventListener('pointerup',e=>{
  if(down!==null&&Math.abs(e.clientX-down)>35){hasSwiped=true;turnPage(e.clientX<down?1:-1)}
  down=null;
});
stack.addEventListener('click',e=>{
  if (!hasSwiped || e.detail===0) turnPage();
  hasSwiped=false;
});
stack.addEventListener('keydown',e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();turnPage(e.key==='ArrowLeft'?-1:1);
  }
});

all('[data-filter]').forEach(filter=>filter.addEventListener('click',()=>{
  const kind=filter.dataset.filter;
  one('#projects').dataset.filter=kind;
  all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed', String(filter===b)));
  all('[data-kind]').forEach(card=>{card.hidden=kind!=='all'&&card.dataset.kind!==kind});
}));

// A fragment link restores the open entry, including after a page reload.
const reader=one('#reader'),story=one('#story');
let returnTo=null;
function openArticle(key){
  const template=document.getElementById(key);
  if(!(template instanceof HTMLTemplateElement))return false;
  story.replaceChildren(template.content.cloneNode(true));
  one('h2',story).id='article-title';
  if(key==='nim') playNim();
  if(key==='greedy') coinDemo();
  if(!reader.open)reader.showModal();
  reader.scrollTop=0;
  return true;
}
function syncReader(){
  if(!openArticle(location.hash.slice(1)) && reader.open) reader.close();
}
all('[data-open]').forEach(b=>b.addEventListener('click',()=>{
  returnTo=b;
  history.pushState({article:b.dataset.open},'','#'+b.dataset.open);
  openArticle(b.dataset.open);
}));
function closeArticle(){
  if(history.state?.article && '#'+history.state.article===location.hash)history.back();
  else {
    history.replaceState(null,'',location.pathname+location.search);
    reader.close();
  }
}
one('.close').addEventListener('click',closeArticle);
reader.addEventListener('cancel',e=>{e.preventDefault();closeArticle()});
reader.addEventListener('click',e=>{
  const r=reader.getBoundingClientRect();
  if(e.target===reader&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))closeArticle();
});
reader.addEventListener('close',()=>{
  story.replaceChildren();
  if(returnTo?.isConnected && !returnTo.closest('[hidden]'))returnTo.focus({preventScroll:true});
  returnTo=null;
});
addEventListener('hashchange',syncReader);
syncReader();

function coinDemo(){
  const amount=one('#amount');
  const coins=[4,3,1];
  const best=[[]];
  for(let n=1;n<=Number(amount.max);n++){
    best[n]=coins.filter(c=>c<=n).map(c=>[c,...best[n-c]]).sort((a,b)=>a.length-b.length)[0];
  }
  const render=(selector,solution)=>{
    one(selector).replaceChildren(...solution.map(v=>{
      const el=document.createElement('b');el.textContent=v;return el;
    }));
  };
  const refresh=()=>{
    let n=Number(amount.value);
    one('.change output').value=n;
    const greedy=[];
    const optimal=best[n];
    while(n){
      const c=coins.find(c=>c<=n);
      greedy.push(c);n-=c;
    }
    render('#greedy-coins',greedy);
    render('#opt-coins',optimal);
    const diff=greedy.length-optimal.length;
    one('#coin-result').textContent=diff?'Greedy uses '+greedy.length+' coins. You only need '+optimal.length+'.':'Both use '+greedy.length+(greedy.length===1?' coin.':' coins.');
  };
  amount.addEventListener('input',refresh);
  refresh();
}

// Normal-play Nim. A computer move leaves zero XOR whenever possible.
function playNim(){
  const root=one('.nim'),board=one('#piles'),take=one('.take'),message=one('#match');
  let piles,selected,count,locked,timeout;
  const rows=['A','B','C'].map((name,i)=>{
    const row=document.createElement('div');
    row.className='pile';
    row.innerHTML='<span>Pile '+name+'</span><span class="stones"></span><button type="button" aria-label="Select one fewer in pile '+name+'">−</button><output>0</output><button type="button" aria-label="Select one more in pile '+name+'">+</button>';
    const [minus,plus]=all('button',row);
    minus.onclick=()=>{count--;if(!count)selected=-1;draw()};
    plus.onclick=()=>{if(selected!==i)count=0;selected=i;count++;draw()};
    board.append(row);
    return {minus,plus,stones:one('.stones',row),out:one('output',row)};
  });
  function draw(){
    rows.forEach(({stones,minus,plus,out},i)=>{
      const pending=selected===i?count:0;
      stones.setAttribute('aria-label',piles[i]+(piles[i]===1?' stone':' stones'));
      stones.setAttribute('role','img');
      stones.innerHTML='<i></i>'.repeat(piles[i]-pending)+'<i class="chosen"></i>'.repeat(pending);
      out.value=pending;
      minus.disabled=locked||!pending;
      plus.disabled=locked||pending===piles[i];
    });
    take.disabled=locked||!count;
    take.textContent=count?'Take '+count+(count===1?' stone':' stones'):'Take stones';
  }
  function reset(){
    clearTimeout(timeout);locked=false;selected=-1;count=0;piles=[3,4,5];
    message.textContent='Use + to select stones from a single pile.';
    draw();
  }
  take.onclick=()=>{
    if(locked || !count)return;
    piles[selected]-=count;
    locked=true;selected=-1;count=0;
    draw();
    if(!piles.some(Boolean)){message.textContent='You took the last stone. You win!';return}
    message.textContent='My turn…';
    timeout=setTimeout(()=>{
      if(!root.isConnected)return;
      const total=piles.reduce((a,b)=>a^b,0);
      const i=total?piles.findIndex(v=>(v^total)<v):piles.indexOf(Math.max(...piles));
      const removed=total?piles[i]-(piles[i]^total):1;
      piles[i]-=removed;
      locked=!piles.some(Boolean);
      draw();
      message.textContent='I took '+removed+' from pile '+'ABC'[i]+'. '+(locked?'I win this one. Try again?':'Your turn.');
    },420);
  };
  one('.reset').onclick=reset;
  reset();
}

const seattleClock=new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/Los_Angeles'});
function setClock(){
  const now=new Date();const clock=one('#clock');
  clock.dateTime=now.toISOString();
  clock.textContent=seattleClock.format(now);
}
setClock();setInterval(setClock,15000);

