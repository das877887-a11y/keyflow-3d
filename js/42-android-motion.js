(function(){
var S='.kf-green-btn,.btn-create,.btn-cancel,.am-btn-primary,.am-btn-secondary,.circle-icon-btn,.ed-icon-btn,.mid-btn,.dock-item,.wb-chip,.seg-btn,.ratio-tile,.ps-btn,.xp-btn,.xp-chip,.chip-opt,.drawer-mini-btn';
document.addEventListener('pointerdown',function(e){
  var t=e.target.closest&&e.target.closest(S);if(!t)return;
  if(navigator.vibrate){try{navigator.vibrate(6)}catch(x){}}
  var r=t.getBoundingClientRect(),d=Math.max(r.width,r.height)*2.2,s=document.createElement('span');
  s.className='k-rip';
  s.style.cssText='width:'+d+'px;height:'+d+'px;left:'+(e.clientX-r.left-d/2)+'px;top:'+(e.clientY-r.top-d/2)+'px';
  if(!t._kr)t._kr={n:0,p:t.style.position,o:t.style.overflow};
  t._kr.n++;
  if(getComputedStyle(t).position==='static')t.style.position='relative';
  t.style.overflow='hidden';t.appendChild(s);
  setTimeout(function(){s.remove();var k=t._kr;if(k&&--k.n<=0){t.style.position=k.p;t.style.overflow=k.o;t._kr=null;}},700);
},{passive:true});
})();
