
const lands = {space:"스페이스 행성", enter:"엔터 점프 타워", erase:"괴물 동굴", arrows:"보물 미로", master:"마스터 성"};
const unlock = id => id==="master" ? basicComplete() : basic.indexOf(id)===0 || medal(basic[basic.indexOf(id)-1]);

// Points are measured on the landscape view of the scanned classroom keyboard.
const keyboardHighlights = {
  space: ["M232 291H421V325H232Z"],
  enter: ["M650 151H706V233H615V198H650Z"],
  erase: ["M671 106H703V139H671Z"],
  arrows: [
    "M790 245H820V277H790Z", "M743 290H773V322H743Z",
    "M790 290H820V322H790Z", "M837 290H867V322H837Z"
  ]
};
function keyboardPhoto(id){
  const outlines=id==="master"?Object.values(keyboardHighlights).flat():keyboardHighlights[id];
  return '<figure class="keyboard-photo" role="img" aria-label="실제 자판에서 강조한 '+zones[id].key+' 위치">'+
    '<img src="keyboard.webp" width="1100" height="369" alt="">'+
    '<svg viewBox="0 0 1100 369" preserveAspectRatio="none" aria-hidden="true">'+
    outlines.map(path=>'<path d="'+path+'"></path>').join("")+'</svg></figure>';
}
function roundGems(cleared, size){
  const gems=Array.from({length:size},(_,index)=>'<span class="'+(index<cleared?"collected":"")+'">'+(index<cleared?"★":"◇")+'</span>').join("");
  return '<div class="round-gems" role="img" aria-label="'+size+'문제 중 '+cleared+'개 완료">'+gems+'</div>';
}
function celebrate(reward){
  const pieces=["✦","★","✧","★","✦","★","✧","★"].map(glyph=>'<span>'+glyph+'</span>').join("");
  const icon={clear:"★",halfway:"💎",badge:badge}[reward];
  return '<div class="celebrate reward-'+reward+'" aria-hidden="true"><span class="reward-icon">'+icon+'</span><div class="reward-pieces">'+pieces+'</div></div>';
}
function worldMap(unlocked){
  const current = [...basic,"master"].find(id=>!medal(id));
  const stops = [...basic,"master"].map((id,i)=>{
    const open=unlock(id), done=medal(id);
    const mark=done?badge+"★".repeat(count(id)):id===unlocked?"새로 열렸어요!":open?"출발!":"🔒";
    return btn('<img src="island-'+id+'.png" alt=""><b>'+lands[id]+'</b><small>'+mark+'</small>',
      basicComplete()&&id!=="master"?"practice":"start","land land-"+i+(current===id?" current":"")+(id===unlocked?" just-opened":""),
      idAttr(id)+' aria-label="'+lands[id]+' '+(done?'완료':mark)+'" '+(open?"":"disabled"));
  }).join("");
  return '<section class="atlas"><h1>왕국 탐험 지도</h1><svg class="route" viewBox="0 0 1000 500" preserveAspectRatio="none" aria-hidden="true"><path d="M115 335 Q205 380 294 218 T486 290 T682 195 T877 135"/></svg>'+stops+
    (unlocked?'<p class="unlock-toast" role="status">✦ '+lands[unlocked]+' 열렸어요!</p>':"")+
    (basicComplete()?'<footer><div class="master-timing"><label><input id="timed" type="checkbox" aria-describedby="timed-note"> 마스터 성 · 한 문제마다 60초</label><small id="timed-note">체크하지 않으면 시간 제한 없이 풀어요.</small></div>'+btn("탐험 보상","results")+'<a class="vault-link" href="./bonus-vault.html" target="_blank" rel="noopener" aria-label="보물 금고, 새 탭에서 열기">💎 보물 금고</a></footer>' :'')+'</section>';
}
function awardScene(){
  const strong=basic.filter(id=>progress[id].slice(1).every(x=>x==="solo"));
  const practice=basic.filter(id=>!strong.includes(id));
  const names=ids=>ids.map(id=>zones[id].key).join(" · ");
  const prizes=basic.map(id=>btn('<img src="island-'+id+'.png" alt=""><b>'+zones[id].key+'</b><strong>'+"★".repeat(count(id))+'</strong><small>혼자 '+progress[id].filter(x=>x==="solo").length+' · 안내 '+progress[id].filter(x=>x==="hint").length+'</small>',"practice","prize",idAttr(id)+' aria-label="'+lands[id]+' 다시 도전"')).join("");
  return '<section class="celebration"><div class="champ">'+bot("success")+computer(true)+'</div><div class="trophy"><h1>탐험 완료!</h1><h2>'+badge+' 특수키 비밀요원</h2>'+ (medal('master')?'<p>★ 마스터 성 복구 완료!</p>':'')+'<div class="prizes">'+prizes+'</div><p>잘하는 키 · '+(names(strong)||"함께 연습 중")+'</p><p>다시 연습할 키 · '+(names(practice)||"모두 성공!")+'</p>'+btn("자유 탐험하기","map","primary")+'</div></section>';
}
function playScene(){
  const id=run.id;
  const title=task().goalCursor!==undefined?"커서를 옮겨라!":{space:"글자를 떼어라!",enter:"다음 줄로 점프!",erase:"숫자 괴물을 지워라!",arrows:"보물을 찾아라!",master:"왕국을 복구해라!"}[id];
  const cursorTask=task().goalCursor!==undefined;
  const lines=task().target?.split("\n").length??0;
  const layout=(cursorTask?" cursor-task":"")+(lines>(cursorTask?1:2)?" multi-line":"");
  return '<section class="play stage '+id+' '+zone().color+layout+'" data-step="'+run.step+'" style="--scene:url('+ (id==="master"?"lab":"scene-"+id)+'.png)"><div class="bar"><div class="step-line">'+btn("탐험 지도","map")+'<strong>'+lands[id]+' · '+(run.step+1)+' / '+run.items.length+'</strong>'+meter(run.step,run.items.length)+(run.timed?'<span id="clock">남은 시간 60초</span>':'')+'</div></div><h1>'+title+'</h1>'+
    '<div class="theatre"><aside class="coach">'+bot(run.hint?"guide":"cheer")+(id==="erase"?'<div class="chest shut" aria-label="닫힌 보물 상자"></div>':"")+'</aside><section class="arena" tabindex="0" aria-label="키보드 게임 영역"><div id="board"></div><p class="status" role="status"></p><small id="focus-state"></small></section></div>'+
    '<div class="console"><div id="hint">'+hint()+'</div>'+(!run.hint&&run.step===1&&id!=="master"?'<kbd class="keycue">'+zone().key+'</kbd>':'')+'<div class="controls">'+roundGems(run.step,run.items.length)+btn("힌트","hint","",'aria-expanded="'+run.hint+'"')+btn("다시","reset")+'<span id="next"></span></div></div></section>';
}
