from pathlib import Path
import sys

assets = Path(sys.argv[1])
app = assets / "app.js"
if not app.is_file():
    raise SystemExit(f"Career app.js not found: {app}")
s = app.read_text(encoding="utf-8")

old_next = "function nextMatch(){let all=Object.values(state.schedule).flat().filter(m=>(m.homeId===state.managedClubId||m.awayId===state.managedClubId)&&!m.played&&m.date>=state.date).sort((a,b)=>a.date.localeCompare(b.date));if(!all.length)return;while(state.date<all[0].date)processDay();if(state.date===all[0].date)processDay();}"
new_next = "function nextMatch(){let all=Object.values(state.schedule).flat().filter(m=>(m.homeId===state.managedClubId||m.awayId===state.managedClubId)&&!m.played&&m.date>=state.date).sort((a,b)=>a.date.localeCompare(b.date));if(!all.length)return null;while(state.date<all[0].date)processDay();return all[0];}"
if old_next not in s:
    raise SystemExit("Could not locate nextMatch() source; refusing unsafe patch.")
s = s.replace(old_next, new_next, 1)

old_process = "function processDay(){let old=state.date;runDate(old);processTraining(old);state.date=addDays(state.date,1);state.week=Math.floor((new Date(state.date+'T12:00:00Z')-new Date('2026-07-01T12:00:00Z'))/(7*DAY))+1;if(old.endsWith('30')&&old.slice(5,7)==='06'){let y=Number(old.slice(0,4))+1;seasonReset(y)}save();renderAll()}"
new_process = "function processDay(){let old=state.date;let due=Object.values(state.schedule).flat().find(m=>m.date===old&&!m.played&&(m.homeId===state.managedClubId||m.awayId===state.managedClubId));if(due){window.dispatchEvent(new CustomEvent('tf:fixture-ready',{detail:{fixtureId:due.id}}));return false;}runDate(old);processTraining(old);state.date=addDays(state.date,1);state.week=Math.floor((new Date(state.date+'T12:00:00Z')-new Date('2026-07-01T12:00:00Z'))/(7*DAY))+1;if(old.endsWith('30')&&old.slice(5,7)==='06'){let y=Number(old.slice(0,4))+1;seasonReset(y)}save();renderAll();return true}"
if old_process not in s:
    raise SystemExit("Could not locate processDay() source; refusing unsafe patch.")
s = s.replace(old_process, new_process, 1)

old_click = "$('nextEvent').onclick=()=>{nextMatch();renderAll()};"
new_click = "$('nextEvent').onclick=()=>{let fixture=nextMatch();renderAll();if(fixture)window.dispatchEvent(new CustomEvent('tf:fixture-ready',{detail:{fixtureId:fixture.id}}));};"
if old_click not in s:
    raise SystemExit("Could not locate nextEvent click handler; refusing unsafe patch.")
s = s.replace(old_click, new_click, 1)

old_api = "careerLimit:'none'}}};"
new_api = """careerLimit:'none'}},
getNextManagedFixture:()=>Object.values(state.schedule).flat().filter(m=>(m.homeId===state.managedClubId||m.awayId===state.managedClubId)&&!m.played&&m.date>=state.date).sort((a,b)=>a.date.localeCompare(b.date))[0]||null,
getClub:id=>W.clubs.find(c=>c.id===id)||null,
getPlayersForClub:id=>state.players.filter(p=>p.clubId===id),
recordManagedMatch(id,homeGoals,awayGoals){let m=Object.values(state.schedule).flat().find(x=>x.id===id);if(!m||m.played||(m.homeId!==state.managedClubId&&m.awayId!==state.managedClubId))return false;homeGoals=Math.max(0,Math.min(20,Math.round(Number(homeGoals)||0)));awayGoals=Math.max(0,Math.min(20,Math.round(Number(awayGoals)||0)));m.homeGoals=homeGoals;m.awayGoals=awayGoals;m.played=true;let sh=state.standings[m.leagueId][m.homeId],sa=state.standings[m.leagueId][m.awayId];for(let x of [sh,sa])x.played++;sh.gf+=homeGoals;sh.ga+=awayGoals;sa.gf+=awayGoals;sa.ga+=homeGoals;if(homeGoals>awayGoals){sh.w++;sh.pts+=3;sa.l++}else if(homeGoals<awayGoals){sa.w++;sa.pts+=3;sh.l++}else{sh.d++;sa.d++;sh.pts++;sa.pts++}save();renderAll();return true}
};"""
if old_api not in s:
    raise SystemExit("Could not locate TFGame API end; refusing unsafe patch.")
s = s.replace(old_api, new_api, 1)


# The simulation awards training XP only on Mondays; keep both calendar views accurate.
old_training = "training=wd>=1&&wd<=5"
new_training = "training=wd===1"
if old_training in s:
    if s.count(old_training) < 2:
        raise SystemExit("Expected both calendar and day-detail training rules; refusing partial patch.")
    s = s.replace(old_training, new_training)
elif s.count(new_training) < 2:
    raise SystemExit("Could not verify the Monday-only training rules.")

app.write_text(s, encoding="utf-8")
print("Patched career calendar: next match now opens on fixture day; 2D result can update the official schedule and table.")
