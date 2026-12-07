(function(){
var S='.kf-green-btn,.btn-create,.btn-cancel,.am-btn-primary,.am-btn-secondary,.am-pill,.am-mode-card,.circle-icon-btn,.ed-icon-btn,.mid-btn,.dock-item,.wb-chip,.seg-btn,.ratio-tile,.ps-btn,.xp-btn,.xp-chip,.chip-opt,.drawer-mini-btn,.k-btn,.tx-pre-card,.tx-color-pill,.tx-align-btn,.tx-select-pill,.tx-fp-import,.tx-fp-pill,.tx-ap-card,.tx-ap-presets,.tx-anim-add,.tx-fl-unit,.tx-fl-rand-btn,.tx-ra-tile,.tx-rg-add-btn,.tx-rg-dbtn,.sl-comp-btn,.sl-drop-btn,.sl-pal-add,.bl-grp-head,.cm-param-btn,.sheet-option,.mv-preset-btn,.mv-align-btn,.mk-add-btn,.mk-pill,.mk-sq-btn,.mk-seg-btn,.mk-mode-btn,.mk-step-btn,.fx-add-btn,.mv-tab,.mk-tab,.vc-tab,.sc3d-tab,.ge-tab';
document.addEventListener('pointerdown',function(e){
  var t=e.target.closest&&e.target.closest(S);if(!t)return;
  if(!(window.kfPress&&kfPress.owns(t))&&navigator.vibrate){try{navigator.vibrate(6)}catch(x){}}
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
