# TacticForge Project Inspection

## Project files
extracted/tfandroid/.github/workflows/build-apk.yml
extracted/tfandroid/README.md
extracted/tfandroid/app/build.gradle.kts
extracted/tfandroid/app/src/main/AndroidManifest.xml
extracted/tfandroid/app/src/main/assets/index.html
extracted/tfandroid/app/src/main/java/com/mamzerov/tacticforge/MainActivity.kt
extracted/tfandroid/build.gradle.kts
extracted/tfandroid/gradle.properties
extracted/tfandroid/settings.gradle.kts

## Source code

### extracted/tfandroid/app/build.gradle.kts

```
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.mamzerov.tacticforge"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.mamzerov.tacticforge"
        minSdk = 23
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
    }
}

```

### extracted/tfandroid/app/src/main/AndroidManifest.xml

```
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="true"
        android:label="TacticForge FM"
        android:theme="@android:style/Theme.Material.NoActionBar"
        android:usesCleartextTraffic="false">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|keyboardHidden"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>

```

### extracted/tfandroid/app/src/main/assets/index.html

```
<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>TacticForge FM</title><link rel="manifest" href="./manifest.json"><meta name="theme-color" content="#08111e"><style>
:root{--bg:#08111e;--panel:#132136;--panel2:#1a2c45;--text:#eef5ff;--muted:#9bb0c9;--green:#57e39b;--line:#304760}*{box-sizing:border-box}body{margin:0;padding:16px;background:radial-gradient(at top,#193653,#08111e 60%);font-family:system-ui;color:var(--text)}.wrap{max-width:1100px;margin:auto}.top{display:flex;justify-content:space-between;align-items:center;gap:12px}.brand{font-weight:900;font-size:23px}.brand span{color:var(--green)}.badge,.pill{display:inline-block;border:1px solid #33506e;color:#b9f4dc;background:#19364a;padding:6px 10px;border-radius:20px;font-size:12px;margin:3px}h1{font-size:clamp(28px,5vw,44px);margin:14px 0 4px}.sub{color:var(--muted);margin:0 0 20px}.grid{display:grid;grid-template-columns:1fr 1.15fr;gap:16px}.card{background:linear-gradient(180deg,var(--panel),#101a2b);border:1px solid var(--line);border-radius:18px;padding:18px;margin-bottom:16px}.card h2{margin:0 0 12px;font-size:19px}label{display:block;color:#c5d2e5;font-size:13px;margin:12px 0 6px}input,select,textarea{width:100%;background:#0b1424;color:var(--text);border:1px solid #31445f;border-radius:10px;padding:11px;font:inherit}textarea{min-height:75px}button{border:0;border-radius:11px;padding:12px;font-weight:800;cursor:pointer;background:var(--green);color:#082018;margin:8px 0;width:100%}.secondary{background:#243955;color:white}.row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.field{position:relative;height:430px;border:2px solid #d5efdc;border-radius:12px;margin:12px 0;background:repeating-linear-gradient(90deg,#246b45 0,#246b45 50%,#2c774e 50%,#2c774e 100%);overflow:hidden}.field:before{content:'';position:absolute;left:0;right:0;top:50%;border-top:2px solid #d5efdc}.field:after{content:'';position:absolute;width:100px;height:100px;border:2px solid #d5efdc;border-radius:50%;left:calc(50% - 50px);top:calc(50% - 50px)}.box{position:absolute;width:58%;height:14%;border:2px solid #d5efdc;left:21%;top:0;border-top:0}.box.bottom{top:auto;bottom:0;border-top:2px solid;border-bottom:0}.player{position:absolute;transform:translate(-50%,-50%);z-index:3;text-align:center;width:70px;touch-action:none;cursor:grab}.player b{display:block;background:#071321;border:2px solid #b5f6d2;border-radius:50%;width:32px;height:32px;line-height:28px;margin:auto;font-size:11px}.player span{display:block;font-size:10px;font-weight:700;text-shadow:0 1px 3px #000;white-space:nowrap}.tabs{display:flex;gap:6px;flex-wrap:wrap}.tabs button{width:auto;margin:0;padding:8px 12px}.tabs button.active{background:#57e39b;color:#082018}.tabpane{display:none}.tabpane.active{display:block}.list{padding-left:20px;line-height:1.55}.muted{color:var(--muted)}.savebox{display:flex;gap:8px}.savebox button{flex:1}.foot{text-align:center;color:#71849e;font-size:12px;margin:20px}.item{border:1px solid var(--line);padding:10px;border-radius:10px;margin:7px 0}.item button{width:auto;padding:6px 10px}.playersGrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.playerEdit{background:#0c1727;padding:9px;border-radius:10px;border:1px solid #304760}.playerEdit select,.playerEdit input{padding:7px;font-size:12px}.warn{color:#ffd58b}@media(max-width:760px){.grid{grid-template-columns:1fr}.row{grid-template-columns:1fr}.field{height:360px}.playersGrid{grid-template-columns:1fr}}

.bottomnav{position:sticky;bottom:0;z-index:20;display:flex;justify-content:space-around;gap:4px;padding:8px;margin:12px -4px 0;background:#091322ee;border:1px solid #304760;border-radius:16px;backdrop-filter:blur(12px)}.bottomnav button{width:auto;flex:1;background:#16263b;color:#dce9f8;font-size:11px;padding:9px 5px;margin:0}.bottomnav button.active{background:var(--green);color:#082018}.top{position:sticky;top:0;background:#08111eea;padding:8px 0;z-index:10;backdrop-filter:blur(8px)}.card{box-shadow:0 12px 30px #0002}.brand{letter-spacing:.3px}.apphero{border:1px solid #31516b;border-radius:18px;padding:16px;background:linear-gradient(120deg,#102a40,#132136);margin:14px 0}.apphero p{color:#a7bdd4;margin:5px 0}.bottomnav button{font-size:10px}@media(max-width:760px){body{padding:10px}.bottomnav{position:fixed;left:8px;right:8px;bottom:8px;margin:0;box-shadow:0 8px 30px #0008}body{padding-bottom:90px}}
</style></head><body><div class="wrap"><div class="top"><div class="brand">⚽ Tactic<span>Forge</span> FM</div><div class="badge">BUILD 0.7 · TACTICAL INTELLIGENCE</div></div><div class="apphero"><h1>Тактическая лаборатория</h1><p>Создай, проверь и сохрани футбольную идею.</p></div><p class="sub">Собирай структуру, роли и командные инструкции. Сохраняй тактики в браузере.</p><div class="grid"><section class="card"><h2>🧩 Профиль команды</h2><label>Версия FM</label><select id="version"><option>FM 26</option><option>FM 24</option><option>FM 23</option><option>Другая версия</option></select><label>Клуб</label><input id="team" placeholder="Название клуба"><label>Схема</label><select id="shape"><option>Подбери сам</option><option>4-3-3</option><option>4-2-3-1</option><option>3-4-2-1</option><option>4-4-2</option><option>4-1-4-1</option></select><label>Основная философия</label><select id="style"><option value="pos">Владение + контрпрессинг</option><option value="press">Высокий прессинг</option><option value="counter">Контратаки</option><option value="direct">Прямой футбол</option><option value="balanced">Сбалансированно</option></select><label>Сильные стороны</label><textarea id="strength" placeholder="Скорость, техника, креатив, фланги, форварды..."></textarea><label>Слабые стороны</label><textarea id="weak" placeholder="Медленная защита, слабый центр, короткая скамейка..."></textarea><button onclick="generate()">⚡ Собрать тактику</button><button class="secondary" onclick="loadExample()">Заполнить пример (Barcelona-style)</button></section><section class="card"><h2>📋 Тактический конструктор</h2><p id="placeholder" class="muted">Создай тактику, чтобы увидеть поле и настройки.</p><div id="result" style="display:none"><div id="summary"></div><div class="tabs"><button class="active" onclick="tab('pitch',this)">Поле</button><button onclick="tab('teamInstructions',this)">Команда</button><button onclick="tab('playerRoles',this)">Роли</button><button onclick="tab('saved',this)">Сохранённое</button></div><div id="pitch" class="tabpane active"><div class="field" id="field"><div class="box"></div><div class="box bottom"></div></div><p class="muted">Перетаскивай кружки. Нажми игрока для редактирования позиции и роли. На телефоне поддерживается touch.</p><button class="secondary" onclick="resetPositions()">Сброс расстановки</button><div id="roleEditors" class="playersGrid"></div></div><div id="teamInstructions" class="tabpane"><div id="instructions"></div></div><div id="playerRoles" class="tabpane"><div id="rolesList"></div></div><div id="saved" class="tabpane"><div id="savedList"></div><button class="secondary" onclick="saveTactic()">💾 Сохранить текущую тактику</button></div></div></section></div><nav class="bottomnav"><button class="active" onclick="navHome(this)">🏠 Главная</button><button onclick="navPitch(this)">⚽ Тактика</button><button onclick="navAnalysis(this)">🧠 Анализ</button><button onclick="navSaved(this)">💾 Сохранено</button></nav><div class="foot">Демонстрационный тактический помощник. Рекомендации основаны на эвристиках, не на официальной базе FM или подключённой модели ИИ.</div></div>
<script>
const layouts={'4-3-3':[['GK',50,91],['LB',17,72],['LCB',38,72],['RCB',62,72],['RB',83,72],['DM',50,58],['LCM',34,43],['RCM',66,43],['LW',17,23],['ST',50,17],['RW',83,23]],'4-2-3-1':[['GK',50,91],['LB',17,72],['LCB',38,72],['RCB',62,72],['RB',83,72],['DM1',40,58],['DM2',60,58],['LW',17,35],['AM',50,38],['RW',83,35],['ST',50,17]],'3-4-2-1':[['GK',50,91],['LCB',28,72],['CB',50,72],['RCB',72,72],['LWB',12,53],['LCM',38,55],['RCM',62,55],['RWB',88,53],['LAM',34,35],['RAM',66,35],['ST',50,17]],'4-4-2':[['GK',50,91],['LB',17,72],['LCB',38,72],['RCB',62,72],['RB',83,72],['LM',17,52],['LCM',40,52],['RCM',60,52],['RM',83,52],['ST1',40,17],['ST2',60,17]],'4-1-4-1':[['GK',50,91],['LB',17,72],['LCB',38,72],['RCB',62,72],['RB',83,72],['DM',50,60],['LM',17,40],['LCM',38,40],['RCM',62,40],['RM',83,40],['ST',50,17]]};
const roleOptions=['Goalkeeper','Sweeper Keeper (Support)','Full-Back (Defend)','Full-Back (Support)','Wing-Back (Support)','Wing-Back (Attack)','Inverted Wing-Back','Central Defender','Ball-Playing Defender','Stopper','Defensive Midfielder (Defend)','Anchor','Half Back','Deep-Lying Playmaker','Box-to-Box Midfielder','Central Midfielder','Advanced Playmaker','Mezzala','Winger (Attack)','Winger (Support)','Inside Forward','Inverted Winger','Wide Playmaker','Attacking Midfielder','Shadow Striker','Pressing Forward','Advanced Forward','Complete Forward','Target Forward'];
let formation='',positions=[],roles={},dragIndex=null,current=null;
function choose(style,s,w){let text=(s+' '+w).toLowerCase();if(/медлен|слаб.*защит|коротк.*состав/.test(text))return style==='direct'?'4-4-2':'4-2-3-1';if(/дв.*форвард|нападающ.*силь|высок.*форвард/.test(s.toLowerCase()))return '4-4-2';if(style==='direct')return '4-4-2';if(style==='counter')return '4-2-3-1';if(style==='press'||style==='pos')return '4-3-3';return '4-2-3-1'}
function generate(){formation=document.getElementById('shape').value==='Подбери сам'?choose(document.getElementById('style').value,document.getElementById('strength').value,document.getElementById('weak').value):document.getElementById('shape').value;positions=layouts[formation].map(([pos,x,y])=>({pos,x,y}));roles={};positions.forEach(p=>roles[p.pos]=defaultRole(p.pos,document.getElementById('style').value));current={formation,style:document.getElementById('style').value,team:document.getElementById('team').value||'Моя команда',strength:document.getElementById('strength').value,weak:document.getElementById('weak').value,version:document.getElementById('version').value};document.getElementById('placeholder').style.display='none';document.getElementById('result').style.display='block';render();tab('pitch',document.querySelector('.tabs button'));}
function defaultRole(pos,style){let map={GK:'Sweeper Keeper (Support)',LB:'Wing-Back (Support)',RB:'Wing-Back (Support)',LCB:'Ball-Playing Defender',RCB:'Central Defender',CB:'Central Defender',DM:'Anchor',DM1:'Deep-Lying Playmaker',DM2:'Defensive Midfielder',LCM:'Box-to-Box Midfielder',RCM:'Advanced Playmaker',LM:'Winger (Support)',RM:'Winger (Attack)',LW:'Inside Forward (Attack)',RW:'Winger (Attack)',AM:'Attacking Midfielder',LAM:'Inside Forward',RAM:'Attacking Midfielder',LWB:'Wing-Back (Attack)',RWB:'Wing-Back (Support)',ST:'Advanced Forward',ST1:'Advanced Forward',ST2:'Target Forward'};if(style==='pos'&&['LW','RW','LCM','RCM'].includes(pos))return ({LW:'Inside Forward (Attack)',RW:'Winger (Attack)',LCM:'Advanced Playmaker',RCM:'Box-to-Box Midfielder'})[pos];return map[pos]||'Central Midfielder'}
function render(){document.getElementById('summary').innerHTML=`<div class="item"><b>${esc(current.team)}</b><br><span class="pill">${esc(current.version)}</span><span class="pill">${formation}</span><span class="pill">${esc(styleName(current.style))}</span></div>`;drawField();renderEditors();renderInstructions();renderRoleList();renderSaved()}
function drawField(){let f=document.getElementById('field');f.querySelectorAll('.player').forEach(x=>x.remove());positions.forEach((p,i)=>{let n=document.createElement('div');n.className='player';n.style.left=p.x+'%';n.style.top=p.y+'%';n.innerHTML=`<b>${esc(p.pos.slice(0,3))}</b><span>${esc(roles[p.pos]||p.pos)}</span>`;n.addEventListener('pointerdown',e=>{dragIndex=i;n.setPointerCapture(e.pointerId)});n.addEventListener('pointermove',e=>{if(dragIndex!==i)return;let r=f.getBoundingClientRect();p.x=Math.max(5,Math.min(95,(e.clientX-r.left)/r.width*100));p.y=Math.max(5,Math.min(95,(e.clientY-r.top)/r.height*100));n.style.left=p.x+'%';n.style.top=p.y+'%'});n.addEventListener('pointerup',()=>{dragIndex=null});n.addEventListener('click',()=>editRole(p.pos));f.append(n)})}
function renderEditors(){document.getElementById('roleEditors').innerHTML=positions.map(p=>`<div class="playerEdit"><b>${p.pos}</b><label>Роль</label><select onchange="roles['${p.pos}']=this.value;drawField();renderRoleList()">${roleOptions.map(r=>`<option ${r===roles[p.pos]?'selected':''}>${esc(r)}</option>`).join('')}</select></div>`).join('')}
function editRole(pos){let val=prompt('Роль игрока ('+pos+')',roles[pos]);if(val){roles[pos]=val;drawField();renderEditors();renderRoleList()}}
function renderRoleList(){document.getElementById('rolesList').innerHTML='<ul class="list">'+positions.map(p=>`<li><b>${p.pos}</b>: ${esc(roles[p.pos]||'')}</li>`).join('')+'</ul>'}
function styleName(s){return ({pos:'Владение + контрпрессинг',press:'Высокий прессинг',counter:'Контратаки',direct:'Прямой футбол',balanced:'Сбалансированно'})[s]}
function renderInstructions(){let s=current.style,w=current.weak.toLowerCase(),strong=current.strength.toLowerCase();let pres,tempo,width,block,defline,trans,att;switch(s){case'pos':pres='Контрпрессинг';tempo='Высокий, если команда выдерживает интенсивность';width='Умеренно широко, растягивать оборону';block='Высокий';defline='Высокая, осторожно при медленных защитниках';trans='После потери: контрпрессинг. После отбора: сохранять мяч или ускоряться по ситуации';att='Короткий пас, терпеливое продвижение, перегруз центра';break;case'press':pres='Активный прессинг и контрпрессинг';tempo='Высокий';width='Широко';block='Высокий';defline='Высокая только при подходящей скорости защитников';trans='Контрпрессинг, после отбора быстро использовать свободное пространство';att='Более вертикальное продвижение после отборов';break;case'counter':pres='Средний / выборочный прессинг';tempo='Высокий в переходах';width='Компактно, быстро выходить в зоны';block='Средний';defline='Средняя или ниже средней';trans='После отбора: контратака. После потери: regroup';att='Более прямые передачи в пространство';break;case'direct':pres='Средний блок';tempo='Высокий';width='Смешанная ширина';block='Средний';defline='Средняя';trans='Быстро искать форварда, поддерживать подборы';att='Более прямой пас, борьба за вторые мячи';break;default:pres='Умеренный';tempo='Средний';width='Сбалансированная';block='Средний';defline='Средняя';trans='По ситуации';att='Смешанный пас и темп'}if(/медлен/.test(w))defline='Средняя или ниже: избегать пространства за спиной';if(/мало|коротк.*состав/.test(w))pres='Умеренный: экономить силы';document.getElementById('instructions').innerHTML=`<div class="item"><h3>Владение мячом</h3><p><b>Пас:</b> ${att}<br><b>Темп:</b> ${tempo}<br><b>Ширина:</b> ${width}</p></div><div class="item"><h3>Переходы</h3><p>${trans}</p></div><div class="item"><h3>Без мяча</h3><p><b>Прессинг:</b> ${pres}<br><b>Блок:</b> ${block}<br><b>Линия обороны:</b> ${defline}</p></div>${analyzeTactic()}<button class="secondary" onclick="applySuggestedFixes()">🛠️ Применить осторожные исправления</button><p class="warn">Настройки ориентировочные. Это эвристический анализ, не симуляция матчевого движка FM.</p>`}
function analyzeTactic(){
 let notes=[], fixes=[], score=70, roleVals=Object.values(roles).map(x=>(x||'').toLowerCase()),style=current.style,weak=(current.weak||'').toLowerCase(),strong=(current.strength||'').toLowerCase();
 const has=(terms)=>roleVals.some(r=>terms.some(t=>r.includes(t))), count=(terms)=>roleVals.filter(r=>terms.some(t=>r.includes(t))).length;
 const attack=count(['inside forward','advanced forward','shadow striker','attacking midfielder','winger (attack)']), creators=count(['advanced playmaker','deep-lying playmaker','wide playmaker']), runners=count(['box-to-box','mezzala','wing-back (attack)']), protectors=count(['anchor','half back','defensive midfielder (defend)','central defender','stopper']);
 if(formation==='4-3-3'&&has(['anchor','defensive midfielder','half back'])){score+=5;notes.push('Опорная зона имеет профильную защитную роль.');}else if(formation==='4-3-3'){score-=7;notes.push('В 4-3-3 неочевидно, кто закрывает пространство перед центральными защитниками при потере.');fixes.push('Рассмотри опорника с защитной задачей или более осторожную роль одного из центральных полузащитников.');}
 if(formation==='4-2-3-1'&&count(['deep-lying playmaker','anchor','defensive midfielder'])>=2){score+=5;notes.push('Двойная опорная зона выглядит достаточно защищённой.');}
 if(attack>=5){score-=8;notes.push('Много атакующих ролей одновременно: возможен недостаток поддержки при обороне.');fixes.push('Сделай минимум одного игрока в центральной или фланговой зоне более сбалансированным.');}
 if(creators>=3){score-=5;notes.push('Несколько игроков с акцентом на созидание могут занимать похожие зоны.');fixes.push('Разведи функции: один игрок организует, другой атакует пространство или поддерживает темп.');}
 if(runners>=3){score-=4;notes.push('Много ролей с активными забеганиями: проверь структуру rest defence.');fixes.push('Оставь 2–3 игрока в страховочной структуре при атаке.');}
 if(protectors>=4){score+=3;notes.push('В составе тактики есть несколько ролей, ориентированных на страховку и защиту.');}
 if(has(['wing-back (attack)'])&&has(['inside forward'])){score+=2;notes.push('Атакующий латераль и инсайд могут создавать динамику фланга, но требуют страховки.');fixes.push('Проверь, кто прикрывает канал за латералем при потере.');}
 if(/медлен/.test(weak)){score-=12;notes.push('Указана низкая скорость защитников: риск пространства за высокой линией.');fixes.push('Используй умеренную линию обороны и избегай чрезмерно агрессивного прессинга без страховки.');}
 if(/коротк.*состав|мало игрок|глубин/.test(weak)){score-=8;notes.push('Недостаточная глубина состава может осложнить интенсивный стиль.');fixes.push('Снизь интенсивность прессинга или планируй ротацию.');}
 if(/скорост|быстр/.test(strong)&&style==='counter'){score+=6;notes.push('Заявленная скорость подходит для атак в свободное пространство.');}
 if(style==='pos'&&has(['target forward']))notes.push('Таргет-форвард может быть опорой атаки, но проверь поддержку вокруг него.');
 // Rough zone occupancy based on edited pitch coordinates. This is a visual heuristic, not FM match simulation.
 const zones={def:positions.filter(p=>p.y>=65).length,mid:positions.filter(p=>p.y>32&&p.y<65).length,att:positions.filter(p=>p.y<=32).length,left:positions.filter(p=>p.x<30).length,right:positions.filter(p=>p.x>70).length};
 if(zones.att>=4){notes.push(`Передняя зона перегружена (${zones.att} игрока в верхней трети поля).`);fixes.push('Проверь, не оставлены ли слишком большие разрывы между линиями.');}
 if(zones.mid<=2){score-=5;notes.push('Мало игроков в средней зоне по текущему расположению на поле.');fixes.push('Перемести одного игрока ближе к центральной зоне для связки линий.');}
 if(Math.abs(zones.left-zones.right)>=4){score-=3;notes.push('Расстановка визуально смещена на один фланг.');fixes.push('Проверь баланс противоположного фланга и ширину атаки.');}
 if(!notes.length)notes.push('Явных сигналов риска по базовым правилам не найдено. Проверь атрибуты игроков и поведение в матчах.');if(!fixes.length)fixes.push('Протестируй тактику в нескольких матчах и сравни статистику потерь, ударов и допущенных атак.');
 score=Math.max(35,Math.min(95,score));let label=score>=82?'Сильная структурная основа':score>=68?'Рабочая основа, есть что проверить':'Есть потенциальные уязвимости';
 return `<div class="item"><h3>🧠 Тактическая диагностика 0.7</h3><p><b>Оценка структуры: ${score}/100</b> · ${label}</p><ul class="list">${notes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul><h4>🛠️ Что попробовать</h4><ul class="list">${fixes.map(n=>`<li>${esc(n)}</li>`).join('')}</ul><h4>📍 Распределение по текущему полю</h4><p>Оборона: ${zones.def} · Центр: ${zones.mid} · Атака: ${zones.att}<br>Левый сектор: ${zones.left} · Правый сектор: ${zones.right}</p><p class="muted">Правила и геометрические подсказки, не симуляция движка FM и не анализ атрибутов реальных игроков.</p></div>`}


function applySuggestedFixes(){
 if(!current){alert('Сначала создай тактику.');return;}
 let changes=[]; const weak=(current.weak||'').toLowerCase();
 // Heuristic, conservative role-duty adjustments only.
 const keys=Object.keys(roles);
 if(/медлен/.test(weak)){['LCB','RCB','CB'].forEach(k=>{if(roles[k]&&/cover|attack/i.test(roles[k])){roles[k]='Central Defender (Defend)';changes.push(k+' → Central Defender (Defend)');}});}
 const attacking=keys.filter(k=>/Attack/i.test(roles[k]||''));
 if(attacking.length>=4){let candidates=['LB','RB','LWB','RWB','LCM','RCM','LM','RM'];let k=candidates.find(x=>roles[x]&&/Attack/i.test(roles[x]));if(k){roles[k]=roles[k].replace('(Attack)','(Support)');changes.push(k+' → задача Support');}}
 const creators=keys.filter(k=>/Advanced Playmaker|Deep-Lying Playmaker|Wide Playmaker/i.test(roles[k]||''));
 if(creators.length>=3){let k=creators.find(x=>x!=='DM'&&x!=='DM1');if(k){roles[k]='Central Midfielder (Support)';changes.push(k+' → Central Midfielder (Support), чтобы развести функции');}}
 if(!changes.length)changes.push('Автоматических изменений не требуется. Попробуй проверить роли и инструкции вручную.');
 render(); alert('Предложенные корректировки:\n• '+changes.join('\n• '));
}

function resetPositions(){positions=layouts[formation].map(([pos,x,y])=>({pos,x,y}));drawField()}
function tab(id,b){document.querySelectorAll('.tabpane').forEach(x=>x.classList.remove('active'));document.querySelectorAll('.tabs button').forEach(x=>x.classList.remove('active'));document.getElementById(id).classList.add('active');if(b)b.classList.add('active');else document.querySelectorAll('.tabs button')[0].classList.add('active')}
function saveTactic(){if(!current)return;let arr=JSON.parse(localStorage.getItem('tfm_saved')||'[]');arr.unshift({name:current.team,formation,style:current.style,version:current.version,positions,roles,weak:current.weak,strength:current.strength,date:new Date().toLocaleDateString()});localStorage.setItem('tfm_saved',JSON.stringify(arr.slice(0,30)));renderSaved();alert('Тактика сохранена в браузере!')}
function renderSaved(){let a=JSON.parse(localStorage.getItem('tfm_saved')||'[]');document.getElementById('savedList').innerHTML=a.length?a.map((x,i)=>`<div class="item"><b>${esc(x.name)}</b> · ${x.formation} · ${esc(styleName(x.style))}<small class="muted"> ${x.date}</small><div class="row"><button onclick="loadSaved(${i})">Открыть</button><button class="secondary" onclick="deleteSaved(${i})">Удалить</button></div></div>`).join(''):'<p class="muted">Пока ничего не сохранено.</p>'}
function loadSaved(i){let a=JSON.parse(localStorage.getItem('tfm_saved')||'[]'),x=a[i];if(!x)return;formation=x.formation;positions=x.positions;roles=x.roles;current={team:x.name,formation,style:x.style,version:x.version,strength:x.strength||'',weak:x.weak||''};document.getElementById('result').style.display='block';document.getElementById('placeholder').style.display='none';render();tab('pitch')}
function deleteSaved(i){let a=JSON.parse(localStorage.getItem('tfm_saved')||'[]');a.splice(i,1);localStorage.setItem('tfm_saved',JSON.stringify(a));renderSaved()}
function loadExample(){document.getElementById('team').value='Barcelona';document.getElementById('shape').value='Подбери сам';document.getElementById('style').value='pos';document.getElementById('strength').value='Техничные центральные полузащитники, быстрые крайние, высокий уровень паса и мобильный нападающий';document.getElementById('weak').value='Не хватает скорости у некоторых защитников, глубина состава ограничена';generate()}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

function navHome(b){document.querySelectorAll('.bottomnav button').forEach(x=>x.classList.remove('active'));b.classList.add('active');window.scrollTo({top:0,behavior:'smooth'})}
function navPitch(b){if(!current)generate();tab('pitch');document.querySelectorAll('.bottomnav button').forEach(x=>x.classList.remove('active'));b.classList.add('active');document.getElementById('result').scrollIntoView({behavior:'smooth'})}
function navAnalysis(b){if(!current)generate();tab('teamInstructions');document.querySelectorAll('.bottomnav button').forEach(x=>x.classList.remove('active'));b.classList.add('active');document.getElementById('result').scrollIntoView({behavior:'smooth'})}
function navSaved(b){if(!current)generate();tab('saved');document.querySelectorAll('.bottomnav button').forEach(x=>x.classList.remove('active'));b.classList.add('active');document.getElementById('result').scrollIntoView({behavior:'smooth'})}
if('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(()=>{});
</script></body></html>

```

### extracted/tfandroid/app/src/main/java/com/mamzerov/tacticforge/MainActivity.kt

```
package com.mamzerov.tacticforge

import android.app.Activity
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {
    private lateinit var webView: WebView

    @Suppress("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.allowFileAccess = true
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = WebViewClient()
        setContentView(webView)
        if (savedInstanceState == null) {
            webView.loadUrl("file:///android_asset/index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    @Deprecated("Deprecated in Android API")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}

```

### extracted/tfandroid/build.gradle.kts

```
plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}

```

### extracted/tfandroid/settings.gradle.kts

```
pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }
dependencyResolutionManagement { repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS); repositories { google(); mavenCentral() } }
rootProject.name = "TacticForge-FM-Android"
include(":app")

```
