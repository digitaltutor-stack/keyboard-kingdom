"use strict";
const app = document.querySelector("#app");
const stars = document.querySelector("#stars");
const sound = document.querySelector("#sound");
const progress = Object.fromEntries([...basic,"master"].map(id => [id, []]));
const keys = new Set(["Space","Enter","Backspace","ArrowLeft","ArrowRight","ArrowUp","ArrowDown"]);
const held = new Set();
let view = "home", run, muted = false, audio, timer, composing = false;
const e = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const bot = (pose = "basic") => '<img draggable="false" class="robot pose-' + pose + '" src="' +
  (pose === "basic" ? "robot.png" : "robot-" + pose + ".png") + '" alt="">';
const computer = fixed => '<div class="hardware"><img class="computer" src="' + (fixed ? "computer.png" : "computer-broken.png") +
  '" alt="' + (fixed ? "수리된 컴퓨터" : "고장 난 컴퓨터") + '">' + (fixed ? '<span aria-hidden="true">✦</span>' : "") + '</div>';
const badge = '<img class="badge" src="badge.svg" alt="">';
const btn = (label, act, cls="", attrs="") => '<button type="button" data-action="'+act+'" class="'+cls+'" '+attrs+'>'+label+'</button>';
const meter = (n,max) => '<div class="meter" role="progressbar" aria-label="진도" aria-valuenow="'+n+'" aria-valuemax="'+max+'"><span style="width:'+100*n/max+'%"></span></div>';
const count = id => progress[id].filter(Boolean).length;
const total = () => basic.reduce((sum,id) => sum+count(id),0);
const medal = id => count(id) === zones[id].main.length;
const basicComplete = () => basic.every(medal);
const task = () => run.items[run.step];
const zone = () => zones[run.id];
const focusArena = () => document.querySelector(".arena")?.focus({preventScroll:true});
const idAttr = id => 'data-zone="'+id+'"';
function header(){
  stars.textContent = "★ "+(total()+count("master"));
  sound.textContent = muted ? "♪ 소리 꺼짐" : "♪ 소리 켜짐";
  sound.setAttribute("aria-pressed",String(!muted));
}
function tone(kind){
  if(muted) return;
  try {
    audio ||= new AudioContext();
    audio.resume().catch(()=>{});
    const notes = {
      tap: [350], gem: [784,1175], clear: [523,659,784],
      halfway: [659,784,988,1319], badge: [523,659,784,1047,1319]
    }[kind];
    notes.forEach((hz,i)=>{
      const osc=audio.createOscillator(), gain=audio.createGain(), start=audio.currentTime+i*.08;
      osc.frequency.value=hz;
      gain.gain.setValueAtTime(.07,start);
      gain.gain.exponentialRampToValueAtTime(.001,start+.13);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start+.14);
    });
  } catch {}
}
function screen(next, unlocked){
  clearInterval(timer);
  view=next;
  header();
  document.body.dataset.view=next;
  if(next==="home"){
    app.innerHTML='<section class="hero"><div class="hero-copy"><h1><span class="hero-title">키보드 비밀요원</span><span>특수키 탐험</span></h1><h2>고장 난 컴퓨터 왕국을 구해요!</h2>'+btn("탐험 시작!","map","primary")+'</div><div class="hero-art">'+bot()+'</div></section>';
  } else app.innerHTML=next==="map"?worldMap(unlocked):awardScene();
  const heading=app.querySelector("h1");
  heading.tabIndex=-1;
  heading.focus({preventScroll:true});
  window.scrollTo(0,0);
}
function start(id,practice,timed){
  if(!zones[id] || !unlock(id) || (practice && (!basicComplete() || id==="master"))) return;
  const list=practice?zones[id].extra:zones[id].main;
  const first=list.findIndex((_,i)=>!progress[id][i]);
  run={id,practice,timed,items:list,step:!practice&&first!==-1?first:0,newlyUnlocked:null};
  view="play";
  reset(true);
}
function reset(fresh){
  clearInterval(timer);
  const q=task();
  run.text=q.start;
  run.cursor=q.start === undefined ? 0 : Math.min(q.cursor,q.start.length);
  run.column=null;
  run.done=false;
  run.expired=false;
  run.hint=run.id!=="master"&&run.step===0;
  if(fresh) run.helped=run.hint;
  run.status="";
  run.gems=new Set();
  if(q.rows){
    run.row=q.rows.findIndex(line=>line.includes("S"));
    run.col=q.rows[run.row].indexOf("S");
  }
  showPlay();
  if(run.timed){
    run.deadline=Date.now()+60000;
    timer=setInterval(()=>{
      const seconds=Math.max(0,Math.ceil((run.deadline-Date.now())/1000));
      document.querySelector("#clock").textContent="남은 시간 "+seconds+"초";
      if(seconds>0) return;
      clearInterval(timer);
      run.expired=true;
      run.status="시간이 끝났어요. 처음부터 버튼으로 다시 해요.";
      board();
    },150);
  }
}
function hint(){
  if(!run.hint) return "";
  return '<div class="hint"><p><strong>'+zone().key+'</strong> · '+e(task().clue||zone().action)+'</p>'+keyboardPhoto(run.id)+'</div>';
}
function goal(){
  if(task().rows) return "로봇을 보물까지 움직여요.";
  if(task().goalCursor!==undefined) return "보라색 커서를 초록색 표시까지 옮겨요.";
  return {space:"붙은 글자를 띄워요.",enter:"글자를 새 줄로 내려요.",erase:"분홍 숫자 괴물을 지워요.",master:"고장 난 글자를 목표와 똑같이 고쳐요."}[run.id];
}
function showPlay(){
  document.body.dataset.view="play";
  app.innerHTML=playScene();
  board();
  focusArena();
  window.scrollTo(0,0);
}
function glyphs(text,pos,marker,monsters,jump){
  let offset=0;
  return text.split("\n").map((line,row)=>{
    const chars=Array.from(line);
    const cursor=pos-offset;
    offset+=chars.length+1;
    const caret='<i class="'+marker+'"></i>';
    const out=chars.map((c,i)=>(i===cursor?caret:"")+(c===" "?'<span class="space-mark">␣</span>':
      monsters&&/\d/.test(c)?'<span class="monster">'+c+'</span>':'<span>'+e(c)+'</span>'));
    if(cursor===chars.length) out.push(caret);
    return '<div aria-hidden="true" class="line-text '+(jump&&row>0?"jump":"")+'">'+out.join("")+'</div>';
  }).join("");
}
function board(jump=false){
  const q=task(), node=document.querySelector("#board"), arena=node.closest(".arena");
  arena.classList.toggle("complete",run.done);
  if(q.rows){
    const cells=q.rows.flatMap((line,y)=>Array.from(line,(c,x)=>{
      const here=run.row===y&&run.col===x;
      const terrain=c==="#"?" wall":c==="G"?" treasure":"";
      const piece=here?bot(run.done?"success":"basic"):c==="G"?"💎":c==="*"&&!run.gems.has(y+","+x)?"⭐":"";
      return '<div class="cell'+terrain+(here?" occupied":"")+'">'+piece+'</div>';
    })).join("");
    node.innerHTML='<span class="sr">로봇 위치 '+(run.row+1)+'행 '+(run.col+1)+'열</span><div class="maze" aria-hidden="true" style="--maze-cols:'+q.rows[0].length+'">'+cells+'</div>';
  } else {
    node.innerHTML='<div class="edit-grid"><section class="editor"><h2>'+(q.goalCursor===undefined?"내 글자":"내 커서")+'</h2><span class="sr">'+e(run.text)+
      ' · 커서 '+run.cursor+'</span>'+glyphs(run.text,run.cursor,"cursor",true,jump)+'</section><section class="editor target"><h2>목표 모습</h2><span class="sr">'+e(q.target)+
      (q.goalCursor===undefined?"":" · 목표 커서 "+q.goalCursor)+'</span>'+glyphs(q.target,q.goalCursor,"goal-cursor",false,false)+'</section></div>';
  }
  const status=document.querySelector(".status");
  if(status.textContent!==run.status) status.textContent=run.status;
  if(!run.done) return;
  arena.insertAdjacentHTML("beforeend",celebrate(run.reward));
  const coach=document.querySelector(".coach");
  coach.classList.add("success");
  const coachPrize={clear:"★",halfway:"💎",badge}[run.reward];
  coach.innerHTML=bot("success")+'<p class="spark">'+coachPrize+' 성공!</p>'+(run.id==="erase"?'<div class="chest opened">💎</div>':"");
  document.querySelector('[data-action="hint"]').disabled=true;
  document.querySelector('[data-action="reset"]').disabled=true;
  document.querySelector("#next").innerHTML=btn(run.step+1<run.items.length?"다음 문제":run.id==="master"?"탐험 결과":"미션 선택으로","next","primary",'id="next-button"');
  document.querySelector(".step-line .meter").outerHTML=meter(run.step+1,run.items.length);
  document.querySelector(".round-gems").outerHTML=roundGems(run.step+1,run.items.length);
}

function win(){
  run.done=true;
  clearInterval(timer);
  const last=run.step+1===run.items.length;
  if(!run.practice && run.id!=="master" && last && !medal(run.id)){
    run.newlyUnlocked=[...basic,"master"][basic.indexOf(run.id)+1];
  }
  if(!run.practice){
    const old=progress[run.id][run.step];
    progress[run.id][run.step]=old==="solo"||!run.helped?"solo":"hint";
  }
  run.reward=last?"badge":run.step===2?"halfway":"clear";
  run.status=last
    ? (run.practice?"자유 연습 완료!": "★ "+zone().badge+" 획득!")
    : (run.reward==="halfway"?"보너스 보석! 이제 두 문제만 더!":"별 하나 획득!");
  header();
  tone(run.reward);
}
function moveCursor(code){
  if(code==="ArrowLeft"||code==="ArrowRight"){
    run.column=null;
    run.cursor=Math.max(0,Math.min(run.text.length,run.cursor+(code==="ArrowLeft"?-1:1)));
    return;
  }
  const lines=run.text.split("\n");
  let start=0, row=0;
  while(run.cursor>start+lines[row].length){
    start+=lines[row].length+1;
    row++;
  }
  run.column ??= run.cursor-start;
  const next=row+(code==="ArrowUp"?-1:1);
  if(next<0||next>=lines.length) return;
  const nextStart=lines.slice(0,next).reduce((sum,line)=>sum+line.length+1,0);
  run.cursor=nextStart+Math.min(run.column,lines[next].length);
}
function input(code){
  const q=task(), arrow=code.startsWith("Arrow");
  const previous=run.text;
  const gemsBefore=run.gems.size;
  run.status="";
  if(q.rows){
    if(!arrow){
      run.status="로봇을 한 칸 움직여요.";
    } else {
      const [dy,dx]={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[code];
      const y=run.row+dy, x=run.col+dx, cell=q.rows[y]?.[x];
      if(!cell||cell==="#") run.status="막힌 길이에요. 다른 쪽으로 가요.";
      else {
        run.row=y;
        run.col=x;
        if(cell==="*") run.gems.add(y+","+x);
        if(cell==="G"){
          if(run.gems.size===q.rows.join("").split("*").length-1) win();
          else run.status="별을 모두 모아요!";
        }
      }
    }
  } else if(arrow) {
    moveCursor(code);
    if(q.goalCursor!==undefined&&run.cursor===q.goalCursor) win();
  } else if(q.goalCursor!==undefined) {
    run.status="보라색 커서를 초록색 표시까지 옮겨요.";
  } else {
    const allowed={space:["Space","Backspace"],enter:["Enter","Backspace"],erase:["Backspace"],master:["Space","Enter","Backspace"]}[run.id];
    if(!allowed.includes(code)) run.status="목표 모습을 보고 한 번 더 해 봐요.";
    else {
      const before=run.text.slice(0,run.cursor), after=run.text.slice(run.cursor);
      run.column=null;
      if(code==="Backspace"){
        if(before){
          run.text=before.slice(0,-1)+after;
          run.cursor--;
        }
      } else if(run.text.length<q.start.length+5){
        run.text=before+(code==="Space"?" ":"\n")+after;
        run.cursor++;
      } else run.status="글자가 너무 많아요. 처음부터 다시 할 수 있어요.";
      const needed=q.start.replace(/[\d \n]/g,""), remaining=run.text.replace(/[\d \n]/g,"");
      if(needed!==remaining) run.status="필요한 글자가 사라졌어요. 처음부터 버튼을 눌러요.";
      else if(run.text===q.target) win();
      else if(run.text!==q.start && (code==="Space"||code==="Enter") && !q.target.startsWith(run.text.slice(0,run.cursor))){
        run.status="목표와 위치가 달라요. 처음부터 다시 할 수 있어요.";
      } else if(code==="Backspace"&&/\d$/.test(before)) {
        run.status="숫자 괴물이 하나 사라졌어요!";
      }
    }
  }
  if(!run.done) tone(run.gems.size>gemsBefore?"gem":"tap");
  board(code==="Enter"&&!q.rows);
  if((run.id==="erase" && previous?.length>run.text.length) || (code==="Space" && previous!==run.text && q.target?.startsWith(run.text.slice(0,run.cursor)))){const fx=document.createElement("i");fx.className="poof";fx.textContent="✦";document.querySelector(".arena").append(fx);setTimeout(()=>fx.remove(),550);}
}
function focusText(){
  const state=document.querySelector("#focus-state");
  if(state) state.textContent=document.activeElement?.classList.contains("arena")?"":"게임 칸을 눌러 키보드를 연결해요";
}
function next(){
  if(!run.done) return;
  if(run.step+1<run.items.length){
    run.step++;
    reset(true);
  } else screen(run.id==="master"?"results":"map",run.newlyUnlocked);
}
document.addEventListener("click",event=>{
  const target=event.target.closest("button[data-action]");
  if(!target) return;
  const {action,zone:id}=target.dataset;
  if(action==="map"||action==="results") screen(action);
  else if(action==="sound"){
    muted=!muted;
    header();
    if(view==="play") focusArena();
  } else if(action==="start"||action==="practice") start(id,action==="practice",id==="master"&&Boolean(document.querySelector("#timed")?.checked));
  else if(view==="play"){
    if(action==="reset"&&!run.done) reset(false);
    if(action==="next") next();
    if(action==="hint"&&!run.done){
      run.hint=!run.hint;
      run.helped ||= run.hint;
      target.setAttribute("aria-expanded",String(run.hint));
      document.querySelector("#hint").innerHTML=hint();
      focusArena();
    }
  }
});
document.addEventListener("focusin",focusText);
document.addEventListener("focusout",()=>queueMicrotask(focusText));
document.addEventListener("compositionstart",()=>{composing=true;});
document.addEventListener("compositionend",()=>{composing=false;});
window.addEventListener("blur",()=>{held.clear();composing=false;});
const inputCode = event => keys.has(event.code) ? event.code : event.key === " " ? "Space" : event.key;
document.addEventListener("keyup",event=>held.delete(inputCode(event)),true);
document.addEventListener("keydown",event=>{
  const code=inputCode(event);
  if(!event.isTrusted||!keys.has(code)) return;
  const repeated=event.repeat||held.has(code);
  held.add(code);
  if(view!=="play") return;
  const inArena=event.target.closest?.(".arena");
  const activation=event.target.closest?.("button")&&["Enter","Space"].includes(code);
  if(!inArena && !(activation && (repeated||composing||event.isComposing||event.keyCode===229))) return;
  event.preventDefault();
  if(!inArena||repeated||composing||event.isComposing||event.keyCode===229||event.ctrlKey||event.altKey||event.metaKey) return;
  if(run.done){
    if(code==="Enter") next();
    return;
  }
  if(!run.expired && (!run.timed || Date.now()<run.deadline)) input(code);
},true);
screen("home");
