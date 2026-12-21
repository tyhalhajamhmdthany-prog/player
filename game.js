const FRUITS = ['🍓','🍌','🍉','🍇','🍍','🍒','🥝','🍊','🥥','🍑','🍐','🫐'];
let cards=[], first=null, second=null, locked=true, started=false, paused=false;
let score=0, pairs=0, seconds=90, timer=null, audio=null, soundOn=true;
let moves=0, combo=0, hints=3, level=1, targetPairs=8, best=Number(localStorage.getItem('memoryBest')||0);
const $=id=>document.getElementById(id);
const ui={score:$('score'),time:$('time'),pairs:$('pairs'),progress:$('progress'),message:$('message'),overlay:$('overlay'),modalEmoji:$('modal-emoji'),modalTitle:$('modal-title'),modalText:$('modal-text'),start:$('start'),sound:$('sound-toggle'),hint:$('hint'),pause:$('pause'),moves:$('moves'),combo:$('combo'),best:$('best'),level:$('level')};
const config={type:Phaser.AUTO,parent:'game-container',width:640,height:520,transparent:true,input:{activePointers:2},scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},scene:{create}};
const game=new Phaser.Game(config);
function create(){this.cardObjects=[];this.redraw=()=>drawCards(this);drawCards(this);}
function drawCards(scene){
  scene.cardObjects.forEach(o=>o.destroy());
  scene.cardObjects=[];
  const cols=4,gap=12,rows=Math.ceil(cards.length/cols);
  const cw=Math.min(136,(scene.scale.width-50-gap*3)/4);
  const ch=Math.min(112,(scene.scale.height-40-gap*(rows-1))/rows);
  const sx=(scene.scale.width-(4*cw+3*gap))/2+cw/2;
  const sy=(scene.scale.height-(rows*ch+(rows-1)*gap))/2+ch/2;
  cards.forEach((card,i)=>{
    const x=sx+(i%cols)*(cw+gap), y=sy+Math.floor(i/cols)*(ch+gap);
    const revealed=card.open||card.matched;
    const shadow=scene.add.rectangle(x,y+5,cw,ch,0x070311,.5);
    const glow=scene.add.rectangle(x,y,cw+14,ch+14,0xff69c8,0).setStrokeStyle(4,0xff9be0,0);
    const face=scene.add.rectangle(x,y,cw,ch,card.matched?0x244b46:(revealed?0x52316e:0x302047),1)
      .setStrokeStyle(2,card.matched?0x7cf0c6:(revealed?0xffa0d5:0x9365c5),1);
    const label=scene.add.text(x,y,revealed?card.fruit:'✦',{
      fontFamily:'Arial',fontSize:cw<110?'32px':'42px',color:'#fff',fontStyle:'bold'
    }).setOrigin(.5);
    scene.cardObjects.push(shadow,glow,face,label);

    // Create the hit area LAST and above the artwork so it always receives taps.
    if(!card.matched&&!card.open&&started&&!locked&&!paused){
      const hit=scene.add.rectangle(x,y,cw,ch,0xffffff,0.001);
      hit.setDepth(1000);
      hit.setInteractive({useHandCursor:true});
      hit.on('pointerover',()=>{
        if(!started||locked||paused)return;
        glow.setFillStyle(0xff69c8,.22).setStrokeStyle(3,0xffa4e2,1);
        scene.tweens.add({targets:[face,label,glow],scale:1.045,duration:120,ease:'Back.Out'});
      });
      hit.on('pointerout',()=>{
        glow.setFillStyle(0xff69c8,0).setStrokeStyle(3,0xffa4e2,0);
        scene.tweens.add({targets:[face,label,glow],scale:1,duration:120});
      });
      hit.on('pointerdown',()=>flipCard(i));
      scene.cardObjects.push(hit);
    }
  });
}
function shuffledDeck(){const chosen=FRUITS.slice(0,targetPairs);return Phaser.Utils.Array.Shuffle([...chosen,...chosen]).map((fruit,id)=>({id,fruit,open:false,matched:false}));}
function initAudio(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!audio)audio=new AC();if(audio.state==='suspended')audio.resume();}
function beep(freq,duration=.13,type='sine',volume=.07,delay=0){if(!soundOn)return;initAudio();if(!audio)return;const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime+delay;osc.type=type;osc.frequency.setValueAtTime(freq,t);gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.015);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain);gain.connect(audio.destination);osc.start(t);osc.stop(t+duration+.03);}
function flipSound(){beep(520,.08,'triangle',.045);}
function matchSound(){beep(660,.12,'sine',.06);beep(880,.16,'sine',.055,.12);}
function wrongSound(){beep(190,.18,'sawtooth',.035);}
function winSound(){beep(523,.15);beep(659,.15,'sine',.07,.16);beep(784,.22,'sine',.07,.32);}
function loseSound(){beep(330,.2,'triangle',.05);beep(220,.28,'triangle',.05,.22);}
function startGame(nextLevel=false){initAudio();if(timer)timer.remove(false);game.scene.scenes[0].time.removeAllEvents();if(nextLevel)level=Math.min(3,level+1);targetPairs=8+(level-1)*2;seconds=level===1?90:level===2?110:130;cards=shuffledDeck();first=second=null;locked=false;started=true;paused=false;score=0;pairs=0;moves=0;combo=0;hints=3;updateStats();ui.hint.disabled=false;ui.hint.textContent='💡 تلميح (3)';ui.pause.disabled=false;ui.pause.textContent='⏸ إيقاف مؤقت';ui.message.textContent='ركّزي! كل ما تسرعي وتجيبي أزواج متتالية تزيد نقاطك ✨';ui.overlay.classList.add('hidden');game.scene.scenes[0].redraw();timer=game.scene.scenes[0].time.addEvent({delay:1000,loop:true,callback:()=>{if(!started||paused)return;seconds--;updateStats();if(seconds<=0)finish(false);}});}
function flipCard(index){if(!started||locked||paused)return;const card=cards[index];if(!card||card.open||card.matched)return;card.open=true;flipSound();if(first===null){first=index;game.scene.scenes[0].redraw();return;}second=index;locked=true;moves++;
 if(cards[first].fruit===cards[second].fruit){cards[first].matched=cards[second].matched=true;pairs++;combo++;score+=100+Math.max(0,combo-1)*25;first=second=null;locked=false;matchSound();ui.message.textContent=combo>1?`🔥 سلسلة ${combo} أزواج! نقاط إضافية!`:'ممتاز! زوج صحيح، كمّلي!';updateStats();game.scene.scenes[0].redraw();if(pairs===targetPairs)finish(true);}else{combo=0;score=Math.max(0,score-10);wrongSound();ui.message.textContent='مش متطابقين! حاولي تتذكري مكانهم 🧠';updateStats();game.scene.scenes[0].redraw();game.scene.scenes[0].time.delayedCall(850,()=>{if(!started)return;cards[first].open=cards[second].open=false;first=second=null;locked=false;game.scene.scenes[0].redraw();});}}
function updateStats(){ui.score.textContent=score;ui.time.textContent=seconds;ui.time.style.color=seconds<=15?'#ff789d':'#fff';ui.pairs.textContent=`${pairs} / ${targetPairs}`;ui.progress.style.width=`${pairs/targetPairs*100}%`;ui.moves.textContent=moves;ui.combo.textContent=combo;ui.best.textContent=best;ui.level.textContent=level;}
function finish(won){if(!started)return;started=false;locked=true;paused=false;if(timer)timer.remove(false);if(score>best){best=score;localStorage.setItem('memoryBest',String(best));}updateStats();won?winSound():loseSound();ui.modalEmoji.textContent=won?'🏆':'⏰';ui.modalTitle.textContent=won?'مبرووووك! فزتي 🎉':'انتهى الوقت!';ui.modalText.textContent=won?`أنهيتي المستوى ${level} في ${moves} محاولة وجمعتي ${score} نقطة. ${level<3?'جاهزة للتحدي الأصعب؟':'وصلتي لأعلى مستوى!'} `:`جمعتي ${pairs} من ${targetPairs} زوج وسجلتي ${score} نقطة. حاولي مرة ثانية!`;ui.start.textContent=won&&level<3?'المستوى التالي ←':'العبِي من جديد ↻';ui.start.dataset.next=won&&level<3?'yes':'no';ui.overlay.classList.remove('hidden');ui.message.textContent=won?'بطلة! خلصتي التحدي 🎊':'حظ أوفر في المحاولة الجاية 💗';game.scene.scenes[0].redraw();}
ui.start.addEventListener('click',()=>startGame(ui.start.dataset.next==='yes'));
$('restart').addEventListener('click',()=>{if(timer)timer.remove(false);game.scene.scenes[0].time.removeAllEvents();started=false;paused=false;locked=true;seconds=level===1?90:level===2?110:130;first=second=null;updateStats();ui.modalEmoji.textContent='🍉';ui.modalTitle.textContent='جاهزة للتحدّي؟';ui.modalText.textContent='الوقت يبدأ بعد الضغط على ابدئي اللعب. عندك 3 تلميحات في كل جولة.';ui.start.textContent='ابدئي اللعب ←';ui.start.dataset.next='no';ui.overlay.classList.remove('hidden');ui.message.textContent='الوقت متوقف لين تبدئي اللعب.';game.scene.scenes[0].redraw();});
ui.pause.addEventListener('click',()=>{if(!started)return;paused=!paused;ui.pause.textContent=paused?'▶️ مواصلة اللعب':'⏸ إيقاف مؤقت';ui.message.textContent=paused?'اللعبة متوقفة مؤقتاً. خذي راحتك 🙂':'رجعنا! بالتوفيق 💜';game.scene.scenes[0].redraw();});
ui.hint.addEventListener('click',()=>{if(!started||paused||hints<=0||locked)return;const remaining=cards.map((c,i)=>!c.matched&&!c.open?i:-1).filter(i=>i>=0);if(remaining.length<2)return;hints--;seconds=Math.max(1,seconds-5);const a=remaining[0],b=remaining.find(i=>cards[i].fruit===cards[a].fruit);cards[a].open=cards[b].open=true;locked=true;ui.hint.textContent=`💡 تلميح (${hints})`;ui.message.textContent='تلميح سريع! حفظي أماكن الفواكه قبل ما تختفي 👀';updateStats();game.scene.scenes[0].redraw();game.scene.scenes[0].time.delayedCall(1100,()=>{if(!started)return;cards[a].open=cards[b].open=false;locked=false;game.scene.scenes[0].redraw();});if(!hints)ui.hint.disabled=true;});
ui.sound.addEventListener('click',()=>{soundOn=!soundOn;ui.sound.textContent=soundOn?'🔊 الصوت يعمل':'🔇 الصوت متوقف';if(soundOn){initAudio();beep(740,.12);}});
cards=shuffledDeck();seconds=90;timer=null;started=false;paused=false;locked=true;updateStats();ui.message.textContent='اضغطي «ابدئي اللعب» باش يبدأ التحدّي 🍒';ui.start.dataset.next='no';
