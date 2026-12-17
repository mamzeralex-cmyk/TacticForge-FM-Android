(function (global) {
"use strict";
var ROOT_ID = "tfOpponentAnalysisContent";
var selectedOpponentId = "";

function el(id) { return document.getElementById(id); }
function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
    return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
  });
}
function dateLabel(value) {
  var match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? match[3] + "." + match[2] + "." + match[1] : "—";
}
function average(values) {
  var list = values.map(Number).filter(function (value) { return isFinite(value); });
  return list.length ? list.reduce(function (sum, value) { return sum + value; }, 0) / list.length : null;
}
function context() {
  var game = global.TFGame;
  var state = game && game.state;
  var world = game && typeof game.getWorld === "function" ? game.getWorld() : null;
  if (!state || !world) return null;
  var clubs = Array.isArray(state.clubs) ? state.clubs : world.clubs || [];
  var leagues = Array.isArray(state.leagues) ? state.leagues : world.leagues || [];
  var byId = new Map(clubs.map(function (club) { return [club.id, club]; }));
  var matches = Object.keys(state.schedule || {}).reduce(function (all, key) {
    return all.concat(Array.isArray(state.schedule[key]) ? state.schedule[key] : []);
  }, []);
  return { game: game, state: state, world: world, clubs: clubs, leagues: leagues, byId: byId, matches: matches };
}
function resultFor(match, clubId) {
  var home = match.homeId === clubId;
  var gf = Number(home ? match.homeGoals : match.awayGoals);
  var ga = Number(home ? match.awayGoals : match.homeGoals);
  return { gf: gf, ga: ga, code: gf > ga ? "W" : gf < ga ? "L" : "D" };
}
function matchesFor(data, clubId, played) {
  return data.matches.filter(function (match) {
    return (match.homeId === clubId || match.awayId === clubId) && !!match.played === !!played;
  }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
}
function defaultOpponent(data) {
  var id = data.state.managedClubId;
  var upcoming = data.matches.filter(function (match) {
    return (match.homeId === id || match.awayId === id) && !match.played && String(match.date) >= String(data.state.date);
  }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); })[0];
  if (upcoming) return upcoming.homeId === id ? upcoming.awayId : upcoming.homeId;
  var previous = data.matches.filter(function (match) {
    return (match.homeId === id || match.awayId === id) && match.played;
  }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); })[0];
  if (previous) return previous.homeId === id ? previous.awayId : previous.homeId;
  var managed = data.byId.get(id);
  var sameLeague = data.clubs.filter(function (club) {
    return club.id !== id && managed && club.leagueId === managed.leagueId;
  }).sort(function (a, b) { return Number(b.strength || 0) - Number(a.strength || 0); });
  return sameLeague[0] ? sameLeague[0].id : ((data.clubs.find(function (club) { return club.id !== id; }) || {}).id || "");
}
function standingFor(data, club) {
  var table = data.state.standings && data.state.standings[club.leagueId] || {};
  var rows = Object.keys(table).map(function (id) {
    var s = table[id] || {};
    return { clubId: id, played: Number(s.played || 0), w: Number(s.w || 0), d: Number(s.d || 0),
      l: Number(s.l || 0), gf: Number(s.gf || 0), ga: Number(s.ga || 0), pts: Number(s.pts || 0),
      gd: Number(s.gf || 0) - Number(s.ga || 0) };
  }).sort(function (a, b) { return b.pts - a.pts || b.gd - a.gd || b.gf - a.gf; });
  var row = rows.find(function (item) { return item.clubId === club.id; });
  return { row: row || null, rank: row ? rows.findIndex(function (item) { return item.clubId === club.id; }) + 1 : 0, total: rows.length };
}
function optionsHtml(data) {
  var managed = data.byId.get(data.state.managedClubId);
  var all = data.clubs.filter(function (club) { return club.id !== data.state.managedClubId; });
  var same = all.filter(function (club) { return managed && club.leagueId === managed.leagueId; })
    .sort(function (a, b) { return a.name.localeCompare(b.name); });
  var other = all.filter(function (club) { return !managed || club.leagueId !== managed.leagueId; })
    .sort(function (a, b) { return String(a.league || "").localeCompare(String(b.league || "")) || a.name.localeCompare(b.name); });
  var html = "";
  if (same.length) html += '<optgroup label="Текущий чемпионат">' + same.map(function (club) {
    return '<option value="' + esc(club.id) + '">' + esc(club.name) + '</option>';
  }).join("") + "</optgroup>";
  if (other.length) html += '<optgroup label="Другие чемпионаты">' + other.map(function (club) {
    var league = data.leagues.find(function (item) { return item.id === club.leagueId; });
    return '<option value="' + esc(club.id) + '">' + esc(club.name) + " · " +
      esc(league ? league.name : club.league || "") + '</option>';
  }).join("") + "</optgroup>";
  return html;
}
function lastFiveHtml(data, opponent) {
  var recent = matchesFor(data, opponent.id, true).slice(-5).reverse();
  if (!recent.length) return '<div class="tf-opponent-empty">Соперник ещё не провёл матчей в этом сезоне.</div>';
  return recent.map(function (match) {
    var home = data.byId.get(match.homeId);
    var away = data.byId.get(match.awayId);
    var result = resultFor(match, opponent.id);
    var league = data.leagues.find(function (item) { return item.id === match.leagueId; });
    var outcome = result.code === "W" ? "В" : result.code === "L" ? "П" : "Н";
    return '<article class="tf-opponent-match"><div class="tf-opponent-date">' + dateLabel(match.date) +
      '<small>' + esc(league ? league.name : "") + '</small></div><div class="tf-opponent-match-teams"><strong>' +
      esc(home ? home.name : "Клуб") + '</strong><span>—</span><strong>' + esc(away ? away.name : "Клуб") +
      '</strong></div><b class="tf-opponent-score">' + Number(match.homeGoals) + ':' + Number(match.awayGoals) +
      '</b><span class="tf-opponent-outcome ' + result.code.toLowerCase() + '">' + outcome + '</span></article>';
  }).join("");
}
function nextFixtureHtml(data, opponent) {
  var fixture = matchesFor(data, opponent.id, false).filter(function (match) {
    return String(match.date) >= String(data.state.date);
  })[0];
  if (!fixture) return '<div class="tf-opponent-empty">Нет предстоящих матчей в календаре.</div>';
  var home = data.byId.get(fixture.homeId);
  var away = data.byId.get(fixture.awayId);
  return '<div class="tf-opponent-next"><span>' + dateLabel(fixture.date) +
    (fixture.homeId === opponent.id ? " · Дома" : " · В гостях") + '</span><div>' +
    '<strong>' + esc(home ? home.name : "Клуб") + '</strong><b>VS</b><strong>' +
    esc(away ? away.name : "Клуб") + '</strong></div></div>';
}
function h2hHtml(data, managedId, opponentId) {
  var rows = data.matches.filter(function (match) {
    return match.played && ((match.homeId === managedId && match.awayId === opponentId) ||
      (match.homeId === opponentId && match.awayId === managedId));
  }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }).slice(0, 4);
  if (!rows.length) return '<div class="tf-opponent-empty">Очных встреч пока нет.</div>';
  return rows.map(function (match) {
    return '<div class="tf-opponent-h2h"><span>' + dateLabel(match.date) + '</span><strong>' +
      (match.homeId === managedId ? "Дома" : "В гостях") + '</strong><b>' +
      Number(match.homeGoals) + ':' + Number(match.awayGoals) + '</b></div>';
  }).join("");
}
function playersHtml(data, opponent) {
  var players = data.state.players.filter(function (player) {
    return player.clubId === opponent.id && !player.retired;
  }).sort(function (a, b) { return Number(b.ca || 0) - Number(a.ca || 0); });
  if (!players.length) return '<div class="tf-opponent-empty">Нет доступных карточек игроков этого клуба.</div>';
  return '<div class="tf-opponent-player-list">' + players.slice(0, 5).map(function (player, index) {
    var pos = player.primaryPosition || (Array.isArray(player.positions) ? player.positions.join("/") : "—");
    return '<article><span class="tf-opponent-player-rank">0' + (index + 1) +
      '</span><div><strong>' + esc(player.name) + '</strong><small>' + esc(pos) + ' · ' +
      Number(player.age || 0) + ' лет</small></div><b>' + Number(player.ca || 0) + '<small>CA</small></b>' +
      '<b class="potential">' + Number(player.pa || 0) + '<small>PA</small></b></article>';
  }).join("") + '</div><div class="tf-opponent-footnote">Игроки отсортированы по текущему CA. PA — потенциал, а не текущий уровень.</div>';
}
function managerHtml(data, opponent) {
  var managerMap = data.state.managers && typeof data.state.managers === "object"
    ? data.state.managers : {};
  var manager = managerMap[opponent.id];
  if (!manager) {
    return '<section class="tf-opponent-manager tf-opponent-manager-missing">' +
      '<div><small>МЕНЕДЖЕР СОПЕРНИКА</small><strong>Профиль пока недоступен</strong>' +
      '<p>Данные менеджера появятся после обновления карьеры.</p></div></section>';
  }
  var instructions = manager.instructions || {};
  var shape = instructions.shape || {};
  var defence = instructions.defence || {};
  var attack = instructions.attack || {};
  var mentalityLabels = { attacking: "Атакующая", balanced: "Сбалансированная", defensive: "Оборонительная" };
  var pressLabels = { high: "Высокий", medium: "Средний", low: "Низкий" };
  var tempoLabels = { high: "Высокий", medium: "Средний", low: "Низкий" };
  var passingLabels = { short: "Короткий пас", direct: "Прямые передачи" };
  var lineLabels = { high: "Высокая", standard: "Средняя", deep: "Низкая" };
  return '<section class="tf-opponent-manager">' +
    '<div class="tf-opponent-manager-identity"><small>МЕНЕДЖЕР СОПЕРНИКА</small>' +
    '<h3>' + esc(manager.name || "Менеджер клуба") + '</h3>' +
    '<strong>' + esc(manager.styleName || "Тактическая философия") + '</strong>' +
    '<p>' + esc(manager.philosophy || "Индивидуальный стиль игры команды.") + '</p></div>' +
    '<div class="tf-opponent-manager-facts">' +
    '<div><small>СХЕМА</small><b>' + esc(manager.formation || "—") + '</b></div>' +
    '<div><small>МЕНТАЛЬНОСТЬ</small><b>' + esc(mentalityLabels[manager.mentality] || "—") + '</b></div>' +
    '<div><small>ПРЕССИНГ</small><b>' + esc(pressLabels[defence.press] || "—") + '</b></div>' +
    '<div><small>ЛИНИЯ ОБОРОНЫ</small><b>' + esc(lineLabels[defence.line] || "—") + '</b></div>' +
    '<div><small>ТЕМП</small><b>' + esc(tempoLabels[shape.tempo] || "—") + '</b></div>' +
    '<div><small>ПАС</small><b>' + esc(passingLabels[shape.passing] || "—") + '</b></div>' +
    '<div><small>КОНТРАТАКИ</small><b>' + (attack.counter === "on" ? "Да" : attack.counter === "off" ? "Нет" : "—") + '</b></div>' +
    '<div><small>ФЛАНГИ</small><b>' + esc(attack.overlap === "both" ? "Оба" : attack.overlap === "one" ? "Один" : attack.overlap === "none" ? "Без подключений" : "—") + '</b></div>' +
    '</div></section>';
}
function balanceHtml(data, opponent) {
  var players = data.state.players.filter(function (player) { return player.clubId === opponent.id && !player.retired; });
  var categories = [{ id: "GK", title: "Вратари" }, { id: "DF", title: "Защита" },
    { id: "MF", title: "Полузащита" }, { id: "FW", title: "Атака" }];
  var groups = categories.map(function (group) {
    var members = players.filter(function (player) { return player.group === group.id; });
    return { title: group.title, count: members.length, ca: average(members.map(function (player) { return player.ca; })) };
  });
  var measured = groups.filter(function (group) { return group.ca !== null; }).sort(function (a, b) { return b.ca - a.ca; });
  return '<div class="tf-opponent-units">' + groups.map(function (group) {
    var width = group.ca === null ? 0 : Math.max(0, Math.min(100, group.ca / 2));
    return '<div><span>' + group.title + ' <small>' + group.count + '</small></span><b>' +
      (group.ca === null ? "—" : group.ca.toFixed(1)) + '</b><i><em style="width:' + width + '%"></em></i></div>';
  }).join("") + '</div><div class="tf-opponent-footnote">' +
    (measured.length ? "Наивысший средний CA: " + esc(measured[0].title.toLowerCase()) + ". " : "Данные состава пока недоступны. ") +
    "Средние рассчитаны по всем доступным карточкам игроков, а не по стартовому составу на матч.</div>";
}
function notesHtml(opponent, managed, recent, standing) {
  var notes = [];
  if (!recent.length) notes.push("Сезонный отрезок ещё не содержит сыгранных матчей. Тактические выводы пока преждевременны.");
  else {
    var gf = average(recent.map(function (match) { return resultFor(match, opponent.id).gf; }));
    var ga = average(recent.map(function (match) { return resultFor(match, opponent.id).ga; }));
    var pts = recent.reduce(function (sum, match) {
      var code = resultFor(match, opponent.id).code;
      return sum + (code === "W" ? 3 : code === "D" ? 1 : 0);
    }, 0);
    if (gf >= 1.8) notes.push("Результативный отрезок: " + gf.toFixed(1) + " гола за матч в среднем.");
    if (ga >= 1.8) notes.push("За последние матчи соперник пропускает в среднем " + ga.toFixed(1) + " гола за игру.");
    if (pts <= 4 && recent.length >= 3) notes.push("Нестабильные результаты: " + pts + " очков из возможных " + (recent.length * 3) + ".");
    if (!notes.length) notes.push("Последние результаты не показывают выраженного перекоса по голам. Сопоставьте форму с доступностью игроков.");
  }
  var delta = Number(opponent.strength || 0) - Number(managed.strength || 0);
  if (delta >= 8) notes.push("Модельная сила клуба выше вашей на " + Math.round(delta) + " пунктов. Перед матчем проверьте баланс обороны и центра поля.");
  else if (delta <= -8) notes.push("Модельная сила клуба ниже вашей на " + Math.abs(Math.round(delta)) + " пунктов. Можно рассмотреть более инициативный план.");
  else notes.push("Модельная сила команд близка. Решение лучше опирать на свежую форму и доступность игроков.");
  if (!standing.row || !standing.row.played) notes.push("Положение в таблице станет информативнее после первых сыгранных туров.");
  return notes.map(function (note) { return "<li>" + esc(note) + "</li>"; }).join("");
}
function render() {
  var root = el(ROOT_ID);
  var data = context();
  if (!root) return;
  if (!data) { root.innerHTML = '<div class="tf-opponent-empty">Игровые данные ещё не загружены.</div>'; return; }
  var managed = data.byId.get(data.state.managedClubId);
  if (!managed) { root.innerHTML = '<div class="tf-opponent-empty">Сначала выберите клуб для управления.</div>'; return; }
  var opponent = data.byId.get(selectedOpponentId);
  if (!opponent || opponent.id === managed.id) {
    selectedOpponentId = defaultOpponent(data);
    opponent = data.byId.get(selectedOpponentId);
  }
  if (!opponent) { root.innerHTML = '<div class="tf-opponent-empty">В базе пока нет другого клуба для анализа.</div>'; return; }
  var league = data.leagues.find(function (item) { return item.id === opponent.leagueId; });
  var standing = standingFor(data, opponent);
  var row = standing.row;
  var recent = matchesFor(data, opponent.id, true).slice(-5);
  var players = data.state.players.filter(function (player) { return player.clubId === opponent.id && !player.retired; });
  var points = recent.reduce(function (sum, match) {
    var code = resultFor(match, opponent.id).code;
    return sum + (code === "W" ? 3 : code === "D" ? 1 : 0);
  }, 0);
  var gf = average(recent.map(function (match) { return resultFor(match, opponent.id).gf; }));
  var ga = average(recent.map(function (match) { return resultFor(match, opponent.id).ga; }));
  var delta = Number(opponent.strength || 0) - Number(managed.strength || 0);
  var otherOptions = optionsHtml(data);
  root.innerHTML =
    '<header class="tf-opponent-header"><div><span>SCOUTING DEPARTMENT · CAREER</span><h2>Анализ соперника</h2><p>Данные по расписанию, результатам, таблице и характеристикам состава.</p></div>' +
    '<label><small>Выбрать клуб</small><select id="tfOpponentSelect">' + otherOptions + '</select></label></header>' +
    '<section class="tf-opponent-banner"><div class="tf-opponent-crest">' + esc(String(opponent.shortName || opponent.name || "КЛУБ").slice(0, 3).toUpperCase()) + '</div>' +
    '<div class="tf-opponent-identity"><small>СОПЕРНИК ДЛЯ АНАЛИЗА</small><h3>' + esc(opponent.name) + '</h3><p>' +
    esc(opponent.country || "") + (opponent.city ? " · " + esc(opponent.city) : "") +
    (opponent.stadium ? " · " + esc(opponent.stadium) : "") + '</p></div>' +
    '<div class="tf-opponent-rank"><small>' + esc(league ? league.name : opponent.league || "Чемпионат") +
    '</small><b>' + (standing.rank ? standing.rank + " / " + standing.total : "—") + '</b><span>Место</span></div></section>' +
    managerHtml(data, opponent) +
    '<div class="tf-opponent-metrics">' +
    '<article><span>Сыграно</span><b>' + (row ? row.played : 0) + '</b><small>' + (standing.rank ? standing.rank + " место" : "Старт сезона") + '</small></article>' +
    '<article><span>Очки</span><b>' + (row ? row.pts : "—") + '</b><small>' + (row ? row.w + "В · " + row.d + "Н · " + row.l + "П" : "Нет сыгранных туров") + '</small></article>' +
    '<article><span>Сила клуба</span><b>' + (Number(opponent.strength) || "—") + '</b><small>Модельная оценка</small></article>' +
    '<article><span>Состав</span><b>' + players.length + '</b><small>Доступных игроков</small></article></div>' +
    '<div class="tf-opponent-grid">' +
    '<section class="tf-opponent-panel"><header><div><small>RECENT FORM</small><h3>Последние 5 матчей</h3></div><b>' + (recent.length ? points + " очков" : "Нет данных") + '</b></header>' +
    '<div class="tf-opponent-formline">' + (recent.length ? recent.map(function (match) {
      var code = resultFor(match, opponent.id).code;
      return '<span class="' + code.toLowerCase() + '">' + code + '</span>';
    }).join("") : '<span>Форма появится после первых игр</span>') + '</div>' + lastFiveHtml(data, opponent) + '</section>' +
    '<section class="tf-opponent-panel"><header><div><small>NEXT FIXTURE</small><h3>Следующий матч соперника</h3></div></header>' +
    nextFixtureHtml(data, opponent) + '<h4>Очные встречи с ' + esc(managed.name) + '</h4>' + h2hHtml(data, managed.id, opponent.id) + '</section></div>' +
    '<div class="tf-opponent-grid secondary">' +
    '<section class="tf-opponent-panel"><header><div><small>SQUAD REPORT</small><h3>Ключевые футболисты</h3></div><small>по CA</small></header>' + playersHtml(data, opponent) + '</section>' +
    '<section class="tf-opponent-panel"><header><div><small>SQUAD BALANCE</small><h3>Баланс состава</h3></div></header>' + balanceHtml(data, opponent) + '</section></div>' +
    '<div class="tf-opponent-grid secondary">' +
    '<section class="tf-opponent-panel"><header><div><small>SCOUTING NOTES</small><h3>Наблюдения перед матчем</h3></div></header><ul>' +
    notesHtml(opponent, managed, recent, standing) + '</ul></section>' +
    '<section class="tf-opponent-panel tf-opponent-data"><header><div><small>TEAM COMPARISON</small><h3>Сравнение команд</h3></div></header>' +
    '<p>Тактические сведения соперника берутся из закреплённого профиля его менеджера. Схема и установки используются AI при подготовке стартового состава и проведении 2D-матча.</p>' +
    '<div><span>Ваша команда</span><b>' + esc(managed.name) + '</b></div>' +
    '<div><span>Сила соперника относительно вашей</span><b>' + (delta > 0 ? "+" : "") + Math.round(delta) + '</b></div>' +
    '<div><span>Голы за матч · последние игры</span><b>' + (gf === null ? "—" : gf.toFixed(1)) + '</b></div>' +
    '<div><span>Пропущено за матч · последние игры</span><b>' + (ga === null ? "—" : ga.toFixed(1)) + '</b></div>' +
    '<p class="tf-opponent-footnote">Статистика обновляется после игровых дней. Дата карьеры: ' + dateLabel(data.state.date) + '.</p></section></div>';
  var select = el("tfOpponentSelect");
  if (select) select.value = opponent.id;
}
function openPage(page, button) {
  document.querySelectorAll(".page").forEach(function (item) { item.classList.toggle("active", item === page); });
  document.querySelectorAll(".nav button").forEach(function (item) { item.classList.toggle("active", item === button); });
  var modal = el("tf-career-match-modal");
  if (modal) modal.classList.remove("open");
  render();
}
function init() {
  var main = document.querySelector(".layout main");
  var nav = document.querySelector(".layout > nav.nav") || document.querySelector("nav.nav");
  if (!main || !nav) return;
  var page = el("page-opponent");
  if (!page) {
    page = document.createElement("section");
    page.id = "page-opponent";
    page.className = "page";
    page.innerHTML = '<div class="tf-opponent-page"><div id="' + ROOT_ID + '"></div></div>';
    main.appendChild(page);
  }
  var root = el(ROOT_ID);
  if (!root) {
    var wrapper = page.querySelector(".tf-opponent-page") || page;
    root = document.createElement("div");
    root.id = ROOT_ID;
    wrapper.appendChild(root);
  }
  var button = nav.querySelector('button[data-page="opponent"]');
  if (!button) {
    button = document.createElement("button");
    button.type = "button";
    button.dataset.page = "opponent";
    button.textContent = "Анализ соперника";
    button.title = "Анализ соперника";
    button.setAttribute("aria-label", "Анализ соперника");
    var training = nav.querySelector('button[data-page="training"]');
    if (training && training.parentElement === nav) training.insertAdjacentElement("afterend", button);
    else nav.appendChild(button);
  }
  if (!button.dataset.tfOpponentBound) {
    button.dataset.tfOpponentBound = "1";
    button.addEventListener("click", function () { openPage(page, button); });
  }
  if (!root.dataset.tfOpponentBound) {
    root.dataset.tfOpponentBound = "1";
    root.addEventListener("change", function (event) {
      if (event.target && event.target.id === "tfOpponentSelect") {
        selectedOpponentId = event.target.value;
        render();
      }
    });
  }
}
global.TFOpponentAnalysis = { init: init, render: render, selectedOpponent: function () { return selectedOpponentId; } };
init();
})(window);
