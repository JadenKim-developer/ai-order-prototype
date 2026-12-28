/* AI 주문 화면 시험 C: 비회원 시안(V1)을 눌러지게 만든 것.
   찾기 → 메뉴 → 옵션 → 장바구니 → 결제 링크 → 결제 화면 → 주문 상세. 서버가 없어서 주문서는 주소에 싣고, 결제와 주문 진행은 흉내만 낸다.
   화면마다 주소가 하나다. 주소의 from, ticket 값은 모든 링크에 그대로 이어 붙인다. */
(function () {
  'use strict';
  var D = window.CData;
  var app = document.getElementById('app');
  var Q = new URLSearchParams(location.search);
  var PAGE = location.pathname.split('/').pop() || 'c.html';
  var KEEP = {};
  ['from', 'ticket'].forEach(function (k) { var v = Q.get(k); if (v) KEEP[k] = v; });
  var CART_KEY = 'bwc-cart';
  var METHODS = ['pickup', 'dine_in'];
  var PHONE = /^01[016789]-?\d{3,4}-?\d{4}$/;
  function digits(text) { return String(text || '').replace(/[\s-]/g, ''); }
  function dashed(d) { return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(-4); }

  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function url(params) {
    var q = new URLSearchParams();
    Object.keys(params).forEach(function (k) { if (params[k] !== undefined && params[k] !== null && params[k] !== '') q.set(k, params[k]); });
    Object.keys(KEEP).forEach(function (k) { q.set(k, KEEP[k]); });
    return PAGE + '?' + q.toString();
  }
  function hidden(params) {
    var all = {};
    Object.keys(params).forEach(function (k) { all[k] = params[k]; });
    Object.keys(KEEP).forEach(function (k) { all[k] = KEEP[k]; });
    return Object.keys(all).filter(function (k) { return all[k] !== '' && all[k] !== undefined; })
      .map(function (k) { return '<input type="hidden" name="' + esc(k) + '" value="' + esc(all[k]) + '">'; }).join('');
  }
  function read(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 저장소를 못 쓰면 이 화면 안에서만 유지된다 */ } }
  function loadCart() { var c = read(CART_KEY); return c && Array.isArray(c.c) ? c : { s: '', m: '', c: [] }; }
  function saveCart(c) { write(CART_KEY, c); }
  function won(n) { return D.won(n); }
  function clock(ms) {
    var d = new Date(ms), h = d.getHours(), m = d.getMinutes();
    return (h < 12 ? '오전 ' : '오후 ') + (h % 12 === 0 ? 12 : h % 12) + ':' + (m < 10 ? '0' : '') + m;
  }
  function stamp(ms) {
    var d = new Date(ms), two = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + ' ' + two(d.getHours()) + ':' + two(d.getMinutes());
  }
  function show(html) { app.innerHTML = html + '<p class="testnote">시험용 화면입니다. 실제 주문과 결제는 일어나지 않습니다.</p>'; window.scrollTo(0, 0); }
  function header(title, back) {
    return '<header class="hd">' + (back ? '<a class="l" href="' + back + '">← 뒤로</a>' : '') + '<h1>' + esc(title) + '</h1>'
      + '<a class="r" href="' + url({ p: 'search' }) + '">매장 찾기</a></header>';
  }
  function plainHeader(title) { return '<header class="hd"><h1>' + esc(title) + '</h1></header>'; }
  function notFound(title, text) {
    show(plainHeader(title) + '<div class="pad center"><p class="big">' + esc(title) + '</p><p class="sub">' + esc(text) + '</p>'
      + '<a class="btn line" href="' + url({ p: 'search' }) + '">매장 찾기로 가기</a></div>');
  }
  function copyButton(id, text, label) {
    return '<button type="button" class="btn sec sm" data-copy="' + esc(text) + '" id="' + id + '">' + esc(label) + '</button>';
  }
  function bindCopy() {
    Array.prototype.forEach.call(app.querySelectorAll('[data-copy]'), function (b) {
      b.addEventListener('click', function () {
        var text = b.getAttribute('data-copy');
        var done = function () { b.textContent = '복사했어요'; };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, done); else done();
      });
    });
  }

  // ---------- ① 찾기
  function field(name, label, value, placeholder, error) {
    return '<label class="lb" for="f-' + name + '">' + label + '</label><input class="inp' + (error ? ' err' : '') + '" id="f-' + name + '" name="' + name
      + '" type="text" value="' + esc(value) + '" placeholder="' + esc(placeholder) + '" autocomplete="off">';
  }
  function methodButton(store, m) {
    var label = D.METHOD_NAMES[m];
    if (store.methods.indexOf(m) < 0) return '<button class="btn dis sm" disabled>' + label + ' 주문 안 받음</button>';
    if (store.paused.indexOf(m) >= 0) return '<button class="btn dis sm" disabled>' + label + ' 잠시 중지</button>';
    return '<a class="btn sec sm" href="' + url({ p: 'store', id: store.id, method: m }) + '">' + label + '</a>';
  }
  function storeCard(row) {
    var s = row.store, dist = row.dist === null ? '' : ' · ' + D.distText(row.dist);
    if (!D.orderable(s)) {
      var why = s.closed ? D.CLOSED_TEXT[s.closed] : D.CLOSED_TEXT.paused;
      return '<li class="store off"><h3>' + esc(s.name) + '</h3><p class="a">' + esc(s.addr) + dist + '</p>'
        + '<p class="why">지금 주문 불가 · ' + why + ' (오늘 ' + s.hours + ')</p>'
        + '<button class="btn dis sm" disabled>지금은 주문할 수 없어요</button>'
        + '<p class="more"><a href="' + url({ p: 'store', id: s.id }) + '">메뉴만 보기</a></p></li>';
    }
    return '<li class="store"><h3>' + esc(s.name) + '</h3><p class="a">' + esc(s.addr) + dist + '</p><div class="two">'
      + methodButton(s, 'pickup') + methodButton(s, 'dine_in') + '</div></li>';
  }
  function search() {
    var mode = Q.get('mode') === 'menu' ? 'menu' : 'store';
    var q = (Q.get('q') || '').trim(), placeText = (Q.get('place') || '').trim();
    var tab = Q.get('tab') === 'dine_in' ? 'dine_in' : 'pickup';
    var radius = Number(Q.get('r')) === 3000 ? 3000 : D.RADIUS_M;
    var searched = Q.has('q') || Q.has('place');
    var place = D.resolvePlace(placeText);
    var placeMsg = '', placeErr = false, results = '';

    if (searched && mode === 'menu' && !placeText) { placeErr = true; placeMsg = '<p class="ferr">지역을 넣어 주세요.</p>'; }
    if (place && place.status === 'NOT_FOUND') { placeErr = true; placeMsg = '<p class="ferr">"' + esc(placeText) + '" 지역을 찾지 못했어요. 역 이름이나 동 이름으로 다시 넣어 주세요.</p>'; }
    if (place && place.status === 'AMBIGUOUS') {
      placeMsg = '<p class="fnote">"' + esc(placeText) + '" 지역이 여러 곳이에요. 한 곳을 골라 주세요.</p><ul class="cands">' + place.candidates.map(function (c) {
        return '<li><a href="' + url({ p: 'search', mode: mode, q: q, place: c.place }) + '"><b>' + esc(c.name) + '</b><span>' + esc(c.address) + '</span></a></li>';
      }).join('') + '</ul>';
    }
    var found = place && place.status === 'FOUND' ? place : null;
    var blocked = placeErr || (place && place.status === 'AMBIGUOUS');
    // 지역을 못 정했으면 결과 대신 할 일만 알린다. 틀린 까닭은 지역 칸 아래에 이미 적었다
    var waiting = place && place.status === 'AMBIGUOUS' ? '<p class="hint">지역을 고르면 결과를 보여 드려요.</p>' : '';

    if (!searched) {
      results = '<p class="hint">' + (mode === 'store' ? '매장명이나 지역을 넣고 검색해 주세요.' : '메뉴명과 지역을 넣고 검색해 주세요.') + '</p>';
    } else if (mode === 'store') {
      if (!q && !placeText) results = '<p class="ferr pad0">매장명이나 지역을 넣어 주세요.</p>';
      else if (blocked) results = waiting;
      else {
        var rows = D.searchStores(q, found);
        results = rows.length
          ? '<div class="pad"><p class="cnt">검색 결과 <b>' + rows.length + '</b>건</p>' + (found ? '<p class="basis">' + esc(found.name) + ' 기준 · 가까운 순</p>' : '') + '</div>'
            + '<ul class="list">' + rows.map(storeCard).join('') + '</ul>'
          : '<div class="pad center"><p class="big">"' + esc(q) + '" 매장을 찾지 못했어요</p><p class="sub">매장 이름을 다시 확인해 주세요.</p></div>';
      }
    } else {
      if (!q) results = '<p class="ferr pad0">메뉴명을 넣어 주세요.</p>';
      else if (blocked || !found) results = waiting;
      else results = menuResults(q, placeText, found, tab, radius);
    }

    var chip = function (label, m) {
      return '<a class="chip' + (mode === m ? ' on' : '') + '" href="' + url({ p: 'search', mode: m }) + '"' + (mode === m ? ' aria-current="true"' : '') + '>' + label + '</a>';
    };
    var loading = searched && mode === 'menu' && q && found;
    show(plainHeader('매장 찾기')
      + '<form class="pad" method="get" action="' + PAGE + '">' + hidden({ p: 'search', mode: mode })
      + '<nav class="chips" aria-label="찾는 방법">' + chip('매장명', 'store') + chip('메뉴명', 'menu') + '</nav>'
      + field('q', mode === 'store' ? '매장명' : '메뉴명', q, mode === 'store' ? '예: 비버카페' : '예: 아이스 아메리카노')
      + field('place', '지역', placeText, '예: 강남역', placeErr) + placeMsg
      + '<button class="btn pri" type="submit">검색</button></form><div class="gap"></div>'
      + '<section id="results" aria-live="polite">' + (loading ? '<p class="hint">찾고 있어요…</p>' : results) + '</section>');
    // 메뉴명 찾기는 실제로 몇 초 걸린다. 그동안 글자로 알리는 모습을 흉내 낸다
    if (loading) setTimeout(function () { document.getElementById('results').innerHTML = results; }, 900);
  }
  function menuResults(q, placeText, place, tab, radius) {
    var cards = D.searchItems(q, place, radius);
    var mine = cards.filter(function (c) { return c.prices[tab] !== undefined; });
    var other = tab === 'pickup' ? 'dine_in' : 'pickup';
    var otherCount = cards.filter(function (c) { return c.prices[other] !== undefined; }).length;
    var tabLink = function (m) {
      return '<a class="' + (tab === m ? 'on' : '') + '" href="' + url({ p: 'search', mode: 'menu', q: q, place: placeText, tab: m, r: radius === 3000 ? 3000 : '' }) + '"'
        + (tab === m ? ' aria-current="true"' : '') + '>' + D.METHOD_NAMES[m] + '</a>';
    };
    var km = radius / 1000 + 'km';
    var html = '<nav class="tabs" aria-label="받는 방식">' + tabLink('pickup') + tabLink('dine_in') + '</nav>';
    if (!mine.length) {
      html += '<div class="pad center"><p class="big">지금 ' + D.METHOD_NAMES[tab] + ' 주문을 받는 매장이 근처에 없어요</p><p class="sub">' + esc(place.name) + ' 기준 · 반경 ' + km + '</p>'
        + (radius < 3000 ? '<a class="btn line" href="' + url({ p: 'search', mode: 'menu', q: q, place: placeText, tab: tab, r: 3000 }) + '">3km까지 넓혀서 찾기</a>' : '')
        + (otherCount ? '<p class="more"><a href="' + url({ p: 'search', mode: 'menu', q: q, place: placeText, tab: other, r: radius === 3000 ? 3000 : '' }) + '">'
          + D.METHOD_NAMES[other] + ' 탭에는 ' + otherCount + '건이 있어요</a></p>' : '') + '</div>';
      return html;
    }
    html += '<p class="info">선택된 주문방식을 꼭 확인해주세요. 지금은 <b>' + D.METHOD_LONG[tab] + '</b> 가격이에요.</p>'
      + '<div class="pad"><p class="cnt">검색 결과 <b>' + mine.length + '</b>건</p><p class="basis">' + esc(place.name) + ' 기준 · 반경 ' + km + ' · 가까운 순</p></div><ul class="list">';
    mine.forEach(function (c) {
      html += '<li><a class="prod" href="' + url({ p: 'item', store: c.store.id, item: c.item.id, method: tab }) + '"><span><b class="n">' + esc(c.item.name) + '</b>'
        + '<span class="s">' + esc(c.store.name) + ' · ' + D.distText(c.dist) + '</span><b class="p">' + won(c.prices[tab]) + '</b></span></a></li>';
    });
    return html + '</ul>';
  }

  // ---------- ② 메뉴
  function segment(store, method, extra) {
    return '<nav class="seg" aria-label="받는 방식">' + METHODS.map(function (m) {
      var label = D.METHOD_LONG[m];
      if (store.methods.indexOf(m) < 0) return '<span class="off">' + D.METHOD_NAMES[m] + ' (받지 않음)</span>';
      if (store.closed) return '<span class="off">' + label + '</span>';
      if (store.paused.indexOf(m) >= 0) return '<span class="off">' + D.METHOD_NAMES[m] + ' (잠시 중지)</span>';
      var p = { p: 'store', id: store.id, method: m };
      Object.keys(extra).forEach(function (k) { p[k] = extra[k]; });
      return '<a class="' + (method === m ? 'on' : '') + '" href="' + url(p) + '"' + (method === m ? ' aria-current="true"' : '') + '>' + label + '</a>';
    }).join('') + '</nav>';
  }
  function badges(item) { return item.badges.map(function (b) { return '<span class="bdg ' + b + '">' + D.BADGE_NAMES[b] + '</span>'; }).join(''); }
  function storePage() {
    var s = D.storeById(Q.get('id'));
    if (!s) return notFound('매장을 찾을 수 없어요', 'AI 주문을 받지 않는 매장이거나 주소가 틀렸어요.');
    var act = D.activeMethods(s);
    var method = Q.get('method');
    if (act.indexOf(method) < 0) method = '';
    // 한 가지만 받는 매장은 고를 것이 없다. 그 방식이 켜진 주소로 바꾼다
    if (!method && act.length === 1) { location.replace(url({ p: 'store', id: s.id, method: act[0] })); return; }
    var cat = Q.get('cat') || '', mq = (Q.get('mq') || '').trim();
    var keep = { cat: cat, mq: mq };
    var html = header(s.name, url({ p: 'search' }));
    html += '<div class="pad"><p class="meta1"><span>' + esc(s.addr) + ' · ' + (s.closed ? '영업 전' : '영업 중') + '</span>'
      + '<a href="' + url({ p: 'info', id: s.id, method: method }) + '">매장정보</a></p>' + segment(s, method, keep);
    if (!act.length) {
      html += '<p class="errb"><b>지금은 주문할 수 없어요.</b> ' + (s.closed ? D.CLOSED_TEXT[s.closed] : D.CLOSED_TEXT.paused) + '. 오늘 영업시간 ' + s.hours + '</p>';
    } else if (!method) {
      html += '<p class="warn">받는 방식을 먼저 골라 주세요. 방식에 따라 가격이 달라요.</p>';
    }
    if (Q.get('added')) html += '<p class="okb">장바구니에 담았어요.</p>';
    html += '</div>';
    var items = D.itemsOf(s.id);
    var cats = [];
    items.forEach(function (i) { if (cats.indexOf(i.cat) < 0) cats.push(i.cat); });
    var catLink = function (label, value) {
      return '<a class="chip' + (cat === value ? ' fill' : '') + '" href="' + url({ p: 'store', id: s.id, method: method, cat: value, mq: mq }) + '"'
        + (cat === value ? ' aria-current="true"' : '') + '>' + esc(label) + '</a>';
    };
    html += '<nav class="cats" aria-label="분류">' + catLink('전체', '') + cats.map(function (c) { return catLink(c, c); }).join('') + '</nav>'
      + '<form class="msearch" method="get" action="' + PAGE + '">' + hidden({ p: 'store', id: s.id, method: method, cat: cat })
      + '<label class="sr" for="f-mq">이 매장의 메뉴 이름</label><input class="inp" id="f-mq" name="mq" type="text" value="' + esc(mq) + '" placeholder="이 매장의 메뉴 이름">'
      + '<button class="btn line sm" type="submit">메뉴 검색</button></form>';
    var key = D.norm(mq), shown = 0;
    cats.filter(function (c) { return !cat || c === cat; }).forEach(function (c) {
      var rows = items.filter(function (i) {
        if (i.cat !== c) return false;
        if (key && D.norm(i.name).indexOf(key) < 0 && !i.syn.some(function (x) { return D.norm(x) === key; })) return false;
        return !method || i.prices[method] !== undefined;
      });
      if (!rows.length) return;
      html += '<h2 class="sect">' + esc(c) + '</h2><ul class="list">';
      rows.forEach(function (i) {
        shown++;
        var body = '<span>' + badges(i) + '<b class="n">' + esc(i.name) + '</b>' + (i.desc ? '<span class="d">' + esc(i.desc) + '</span>' : '');
        if (i.soldout) {
          html += '<li class="mi off">' + body + '<span class="sold">품절</span></span></li>';
        } else if (!method) {
          html += '<li class="mi">' + body + '<span class="d">' + (act.length ? '방식을 고르면 가격이 보여요' : METHODS.filter(function (m) { return i.prices[m] !== undefined; })
            .map(function (m) { return D.METHOD_NAMES[m] + ' ' + won(i.prices[m]); }).join(' · ')) + '</span></span></li>';
        } else {
          html += '<li><a class="mi" href="' + url({ p: 'item', store: s.id, item: i.id, method: method }) + '">' + body + '<b class="p">' + won(i.prices[method]) + '</b></span></a></li>';
        }
      });
      html += '</ul>';
    });
    if (!shown) html += '<p class="hint">' + (mq ? '"' + esc(mq) + '" 메뉴가 없어요.' : '이 방식으로 주문할 수 있는 메뉴가 없어요.') + '</p>';
    var cart = loadCart();
    if (!act.length) html += '<div class="ft"><button class="btn dis" disabled>지금은 담을 수 없어요</button></div>';
    else if (!method) html += '<div class="ft"><button class="btn dis" disabled>받는 방식을 골라 주세요</button></div>';
    else if (cart.s === s.id && cart.c.length) {
      html += '<div class="ft"><a class="btn pri bar" href="' + url({ p: 'cart' }) + '"><span>장바구니 보기</span><span>' + D.count(cart.c) + '개 · ' + won(D.amount(cart.c, cart.m)) + '</span></a></div>';
    }
    show(html);
  }
  function infoPage() {
    var s = D.storeById(Q.get('id'));
    if (!s) return notFound('매장을 찾을 수 없어요', 'AI 주문을 받지 않는 매장이거나 주소가 틀렸어요.');
    var hours = s.brk ? s.hours.split('~')[0] + '~' + s.brk.split('~')[0] + ', ' + s.brk.split('~')[1] + '~' + s.hours.split('~')[1] : s.hours;
    var row = function (day, text, sub) { return '<tr><th scope="row">' + day + '</th><td>' + text + (sub ? '<br><span class="d">' + sub + '</span>' : '') + '</td></tr>'; };
    var week = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일'].map(function (d) { return row(d, hours, s.brk ? '쉬는 시간 ' + s.brk : ''); }).join('') + row('일요일', '영업 안 함');
    show(header('매장정보', url({ p: 'store', id: s.id, method: Q.get('method') || '' }))
      + '<div class="pad"><p class="big">' + esc(s.name) + '</p></div><div class="gap"></div>'
      + '<div class="pad"><h2 class="h5">주소</h2><p>' + esc(s.addr) + '</p>' + copyButton('copy-addr', s.addr, '주소 복사')
      + '<h2 class="h5 mt">전화</h2><p><a href="tel:' + esc(s.tel) + '">' + esc(s.tel) + '</a></p></div><div class="gap"></div>'
      + '<div class="pad"><h2 class="h5">영업시간</h2><table class="hours">' + week + '</table></div><div class="gap"></div>'
      + '<div class="pad"><h2 class="h5">받는 방식</h2><p>' + s.methods.map(function (m) { return D.METHOD_NAMES[m]; }).join(', ') + '</p></div>');
    bindCopy();
  }

  // ---------- ③ 옵션
  function itemPage() {
    var s = D.storeById(Q.get('store')), item = D.itemById(Q.get('item')), method = Q.get('method');
    if (!s || !item || item.store !== s.id) return notFound('메뉴를 찾을 수 없어요', '주소를 다시 확인해 주세요.');
    var back = url({ p: 'store', id: s.id, method: method });
    if (D.activeMethods(s).indexOf(method) < 0) { location.replace(url({ p: 'store', id: s.id })); return; }
    if (item.soldout || item.prices[method] === undefined) {
      show(header(s.name, back) + '<div class="pad center"><p class="big">' + esc(item.name) + '</p><p class="sub">'
        + (item.soldout ? '품절이라 지금은 담을 수 없어요.' : D.METHOD_NAMES[method] + ' 주문으로는 팔지 않는 메뉴예요.') + '</p><a class="btn line" href="' + back + '">메뉴로 돌아가기</a></div>');
      return;
    }
    var html = header(s.name, back) + '<form id="item-form"><div class="pad">' + badges(item) + '<p class="big">' + esc(item.name) + '</p>'
      + (item.desc ? '<p class="sub">' + esc(item.desc) + '</p>' : '')
      + '<p class="price"><b>' + won(item.prices[method]) + '</b> <span class="d">' + D.METHOD_NAMES[method] + ' 가격</span></p>'
      + '<div class="qtyrow"><span>수량</span><span class="qty"><button type="button" id="q-minus" aria-label="수량 줄이기">−</button><output id="q-val">1</output>'
      + '<button type="button" id="q-plus" aria-label="수량 늘리기">+</button></span></div></div>';
    item.groups.forEach(function (g) {
      html += '<div class="gap"></div><fieldset class="pad grp" data-g="' + g.id + '"><legend class="h5">' + esc(g.name)
        + (g.required ? '<span class="req">필수</span> <span class="d">1개 선택</span>' : ' <span class="d">선택 · 최대 ' + g.max + '개</span>') + '</legend>'
        + '<p class="ferr" data-msg hidden></p>';
      g.options.forEach(function (o) {
        var id = 'o-' + g.id + '-' + o.id;
        html += '<div class="orow' + (o.soldout ? ' off' : '') + '"><label for="' + id + '"><input id="' + id + '" type="' + (g.required ? 'radio' : 'checkbox') + '" name="' + g.id
          + '" value="' + o.id + '"' + (o.soldout ? ' disabled' : '') + '> ' + esc(o.name) + '</label><span>' + (o.soldout ? '<span class="sold">품절</span>' : '+' + won(o.price)) + '</span></div>';
      });
      html += '</fieldset>';
    });
    html += '<div id="other" class="pad" hidden></div><div class="ft"><button class="btn pri" type="submit" id="add">담기</button></div></form>';
    show(html);

    var form = document.getElementById('item-form'), qty = 1;
    function selection() {
      var o = {};
      item.groups.forEach(function (g) {
        var picked = Array.prototype.filter.call(form.querySelectorAll('input[name="' + g.id + '"]'), function (i) { return i.checked; }).map(function (i) { return i.value; });
        if (picked.length) o[g.id] = picked;
      });
      return o;
    }
    function update() {
      var sel = selection(), missing = [];
      item.groups.forEach(function (g) {
        var box = form.querySelector('[data-g="' + g.id + '"]'), msg = box.querySelector('[data-msg]'), n = (sel[g.id] || []).length;
        if (g.required && !n) { missing.push(g.name); msg.textContent = D.josa(g.name, '을', '를') + ' 골라 주세요.'; msg.hidden = false; }
        else if (!g.required && n >= g.max) { msg.textContent = '최대 ' + g.max + '개까지 고를 수 있어요.'; msg.hidden = false; }
        else msg.hidden = true;
        // 정해진 개수를 채우면 나머지를 고를 수 없게 한다
        if (!g.required) Array.prototype.forEach.call(box.querySelectorAll('input'), function (i) {
          var opt = D.optionOf(g, i.value);
          i.disabled = !!opt.soldout || (!i.checked && n >= g.max);
        });
      });
      var btn = document.getElementById('add');
      document.getElementById('q-val').textContent = qty;
      if (missing.length) { btn.disabled = true; btn.className = 'btn dis'; btn.textContent = '필수 옵션을 골라 주세요'; }
      else { btn.disabled = false; btn.className = 'btn pri'; btn.textContent = won(D.lineAmount({ i: item.id, q: qty, o: sel }, method)) + ' 담기'; }
    }
    function add(replace) {
      var cart = replace ? { s: '', m: '', c: [] } : loadCart();
      var line = { i: item.id, q: qty, o: selection() };
      var same = cart.c.filter(function (l) { return D.sameLine(l, line); })[0];
      if (same) same.q = Math.min(99, same.q + qty); else cart.c.push(line);
      cart.s = s.id; cart.m = method;
      saveCart(cart);
      location.href = url({ p: 'store', id: s.id, method: method, added: 1 });
    }
    form.addEventListener('change', update);
    document.getElementById('q-minus').addEventListener('click', function () { qty = Math.max(1, qty - 1); update(); });
    document.getElementById('q-plus').addEventListener('click', function () { qty = Math.min(99, qty + 1); update(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var cart = loadCart();
      // 주문서 하나에 매장 하나, 받는 방식 하나다. 다르면 묻는다(창을 띄우지 않고 화면 안에서)
      if (cart.c.length && (cart.s !== s.id || cart.m !== method)) {
        var box = document.getElementById('other'), old = D.storeById(cart.s);
        box.hidden = false;
        box.innerHTML = '<p class="warn">장바구니에 ' + esc(old ? old.name : '다른 매장') + '의 ' + D.METHOD_NAMES[cart.m] + ' 메뉴가 있어요. 한 번에 매장 한 곳, 받는 방식 한 가지만 주문할 수 있어요.</p>'
          + '<div class="two"><button type="button" class="btn line sm" id="keep">그대로 두기</button><button type="button" class="btn pri sm" id="replace">장바구니를 비우고 담기</button></div>';
        document.getElementById('keep').addEventListener('click', function () { box.hidden = true; });
        document.getElementById('replace').addEventListener('click', function () { add(true); });
        box.scrollIntoView();
        return;
      }
      add(false);
    });
    update();
  }

  // ---------- ④ 장바구니
  function cartPage() {
    var restore = Q.get('restore');
    if (restore) {
      var old = D.decodeOrder(restore);
      if (old) saveCart({ s: old.s, m: old.m, c: old.c, p: old.p ? dashed(old.p) : '' });
      location.replace(url({ p: 'cart' }));
      return;
    }
    renderCart([]);
  }
  function renderCart(reasons, phoneError) {
    var cart = loadCart(), s = D.storeById(cart.s);
    if (!s || !cart.c.length) {
      show(header('장바구니', url({ p: 'search' })) + '<div class="pad center"><p class="big">장바구니가 비어 있어요</p><a class="btn line" href="' + url({ p: 'search' }) + '">매장 찾기로 가기</a></div>');
      return;
    }
    var back = url({ p: 'store', id: s.id, method: cart.m });
    var top = reasons.filter(function (r) { return !r.itemId; });
    var html = header(s.name, back) + '<div class="pad"><p class="big">장바구니</p><p class="sub">' + esc(s.name) + ' · ' + D.METHOD_LONG[cart.m] + '</p>';
    if (reasons.length) {
      html += '<p class="errb"><b>주문서를 만들지 못했어요.</b> ' + (top.length ? top.map(function (r) { return esc(r.message); }).join(' ') : '아래 메뉴를 확인해 주세요.') + '</p>';
    }
    html += '</div><ul class="list">';
    cart.c.forEach(function (l, idx) {
      var item = D.itemById(l.i), bad = reasons.filter(function (r) { return r.itemId === l.i; })[0];
      html += '<li class="ci"><b class="n">' + esc(item.name) + '</b>' + D.optionLines(l).map(function (t) { return '<span class="d">' + esc(t) + '</span>'; }).join('')
        + (bad ? '<p class="ferr">' + esc(bad.message) + '</p>' : '')
        + '<div class="cirow"><span class="qty"><button type="button" data-dec="' + idx + '" aria-label="' + esc(item.name) + ' 수량 줄이기">−</button><output>' + l.q + '</output>'
        + '<button type="button" data-inc="' + idx + '" aria-label="' + esc(item.name) + ' 수량 늘리기">+</button></span>'
        + '<button type="button" class="lnk" data-del="' + idx + '">' + (bad ? '이 메뉴 빼기' : '빼기') + '</button><b class="p">' + won(D.lineAmount(l, cart.m)) + '</b></div></li>';
    });
    html += '</ul><div class="pad"><a class="btn line sm" href="' + back + '">메뉴 더 담기</a></div><div class="gap"></div>'
      + '<div class="pad"><p class="kv tot"><span>주문 금액 (예상)</span><b>' + won(D.amount(cart.c, cart.m)) + '</b></p><p class="d">포장비와 할인은 주문서를 만들 때 정해져요.</p></div>'
      // AI 가 채팅으로 물어 넣은 번호가, 손님이 다른 기기에서 결제 링크를 열어도 이어지게 주문서에 싣는다
      + '<div class="gap"></div><div class="pad"><label class="h5" for="f-cphone">손님 휴대폰 번호<span class="d">선택</span></label>'
      + '<p class="d">손님에게 물어서 넣어 주세요. 넣으면 결제 화면에 미리 채워져요. 비워 두면 손님이 결제 화면에서 넣어요.</p>'
      + '<input class="inp" id="f-cphone" type="tel" inputmode="tel" placeholder="010-0000-0000" value="' + esc(cart.p || '') + '" autocomplete="off">'
      + '<p class="ferr" id="cphone-err"' + (phoneError ? '' : ' hidden') + '>휴대폰 번호를 다시 확인해 주세요. 예: 010-1234-5678</p></div>'
      + '<div class="ft"><button class="btn pri" type="button" id="order">' + D.count(cart.c) + '개 주문하기</button></div>';
    show(html);
    document.getElementById('f-cphone').addEventListener('input', function (e) { var c = loadCart(); c.p = e.target.value; saveCart(c); });
    var change = function (attr, fn) {
      Array.prototype.forEach.call(app.querySelectorAll('[' + attr + ']'), function (b) {
        b.addEventListener('click', function () { var c = loadCart(); fn(c, Number(b.getAttribute(attr))); saveCart(c); renderCart([]); });
      });
    };
    change('data-dec', function (c, i) { c.c[i].q = Math.max(1, c.c[i].q - 1); });
    change('data-inc', function (c, i) { c.c[i].q = Math.min(99, c.c[i].q + 1); });
    change('data-del', function (c, i) { c.c.splice(i, 1); });
    document.getElementById('order').addEventListener('click', function () {
      var c = loadCart(), store = D.storeById(c.s);
      var phone = digits(c.p);
      if (phone && !PHONE.test(phone)) { renderCart([], true); document.getElementById('cphone-err').scrollIntoView({ block: 'center' }); return; }
      var why = D.checkOrder(store, c.m, c.c);
      if (why.length) { renderCart(why); return; }
      var order = { id: Math.random().toString(36).slice(2, 10), s: c.s, m: c.m, c: c.c, t: Date.now() };
      if (phone) order.p = phone;
      if (KEEP.from) order.f = KEEP.from;
      if (KEEP.ticket) order.k = KEEP.ticket;
      saveCart({ s: '', m: '', c: [] });
      location.href = url({ p: 'link', c: D.encodeOrder(order) });
    });
  }

  // ---------- 주문서 공통
  function orderOf() { return D.decodeOrder(Q.get('c') || ''); }
  // 결제 링크에는 from, ticket 을 붙이지 않는다. 주문서가 이미 알고 있다
  function payUrl(code, extra) {
    var q = new URLSearchParams({ p: 'pay', c: code });
    Object.keys(extra || {}).forEach(function (k) { q.set(k, extra[k]); });
    return PAGE + '?' + q.toString();
  }
  function totals(o) {
    var store = D.storeById(o.s), goods = D.amount(o.c, o.m), pack = D.packFee(store, o.m);
    return { store: store, goods: goods, pack: pack, total: goods + pack };
  }
  function itemRows(o, struck) {
    return '<ul class="rows">' + o.c.map(function (l) {
      var names = D.optionNames(l);
      return '<li><span>' + esc(D.itemById(l.i).name) + ' <b class="q">' + l.q + '개</b>' + (names.length ? '<span class="d">' + esc(names.join(', ')) + '</span>' : '') + '</span>'
        + '<b' + (struck ? ' class="st"' : '') + '>' + won(D.lineAmount(l, o.m)) + '</b></li>';
    }).join('') + '</ul>';
  }
  function amountRows(t, label, struck) {
    var c = struck ? ' class="st"' : '';
    return '<p class="kv"><span>주문 금액</span><b' + c + '>' + won(t.goods) + '</b></p>' + (t.pack ? '<p class="kv"><span>포장비</span><b' + c + '>' + won(t.pack) + '</b></p>' : '')
      + '<p class="kv tot"><span>' + label + '</span><b' + c + '>' + won(t.total) + '</b></p>';
  }
  function badLink() { show(plainHeader('주문서') + '<div class="pad center"><p class="big">주문서를 찾을 수 없어요</p><p class="sub">주소를 다시 확인해 주세요.</p></div>'); }

  // ---------- ⑤ 결제 링크
  function linkPage() {
    var code = Q.get('c') || '', o = orderOf();
    if (!o) return badLink();
    var t = totals(o), link = new URL(payUrl(code), location.href).href;
    show(header(t.store.name, url({ p: 'cart', restore: code }))
      + '<div class="pad center"><p class="big">주문서를 만들었어요</p><p class="sub">아직 주문이 들어가지 않았어요. 손님이 결제하면 매장에 전달돼요.</p></div>'
      + '<div class="pad"><h2 class="h5">결제 링크</h2><p class="urlbig" id="pay-link">' + esc(link) + '</p>' + copyButton('copy-link', link, '링크 복사')
      + '<p class="dead"><b>' + clock(o.t + D.LINK_TTL_MS) + '까지</b> 결제해야 해요.</p>'
      + '<p class="guide">손님이 이 화면을 보고 있으면 아래 <b>결제 화면 열기</b>를 누르세요. 아니면 위 링크를 손님에게 보내 주세요.</p></div><div class="gap"></div>'
      + '<div class="pad"><h2 class="h5">주문 내용</h2><p class="sub">' + esc(t.store.name) + ' · ' + D.METHOD_LONG[o.m] + '</p>' + itemRows(o) + amountRows(t, '결제할 금액')
      + (o.p ? '<p class="kv"><span>손님 휴대폰 번호</span><b>' + dashed(o.p) + '</b></p>' : '<p class="d">휴대폰 번호는 손님이 결제 화면에서 넣어요.</p>') + '</div>'
      + '<div class="ft two"><a class="btn line" href="' + url({ p: 'cart', restore: code }) + '">메뉴 고치기</a><a class="btn pri" href="' + payUrl(code) + '">결제 화면 열기</a></div>');
    bindCopy();
  }

  // ---------- ⑥ 결제, ⑦ 주문 상세
  function orderState(o) { return read('bwc-order-' + o.id); }
  var REJECT_AFTER_MS = 15000;
  function stageOf(o, st) {
    var ms = Date.now() - st.paidAt, store = D.storeById(o.s);
    if (store.rejects) return ms < REJECT_AFTER_MS ? 'received' : 'rejected';
    return ms < 20000 ? 'received' : ms < 60000 ? 'preparing' : ms < 120000 ? 'ready' : 'completed';
  }
  function payPage() {
    var code = Q.get('c') || '', o = orderOf();
    if (!o) return badLink();
    var st = orderState(o), payment = Q.get('payment');
    if (st && st.paidAt) return detailPage(o, st);
    if (payment === 'pending') {
      show(plainHeader('결제') + '<div class="pad center"><p class="big">결제 결과를 확인하고 있어요.</p><p class="sub">잠시만 기다려 주세요.</p></div>');
      setTimeout(function () {
        var draft = read('bwc-draft-' + o.id) || {};
        write('bwc-order-' + o.id, { paidAt: Date.now(), phone: draft.phone || '', pay: draft.pay || '', orderNo: orderNo(o), waitNo: 10 + parseInt(o.id, 36) % 80 });
        location.replace(payUrl(code));
      }, 2500);
      return;
    }
    if (Date.now() > o.t + D.LINK_TTL_MS) {
      var te = totals(o);
      show(plainHeader('결제') + '<div class="pad center"><p class="big">결제 시간이 지났어요</p><p class="sub">주문은 들어가지 않았고, 결제된 금액도 없어요. 메뉴를 다시 담아 주세요.</p></div><div class="gap"></div>'
        + '<div class="pad dim"><h2 class="h5">주문 내역</h2><p class="sub">' + esc(te.store.name) + ' · ' + D.METHOD_LONG[o.m] + '</p>' + itemRows(o) + amountRows(te, '총 결제 금액') + '</div>');
      return;
    }
    var t = totals(o), draft = read('bwc-draft-' + o.id) || {};
    var left = Math.max(1, Math.ceil((o.t + D.LINK_TTL_MS - Date.now()) / 60000));
    var notice = payment === 'cancel' ? '<p class="errb"><b>결제가 끝나지 않았어요.</b> 결제창을 닫았어요. 아래에서 다시 결제할 수 있어요.</p>'
      : payment === 'fail' ? '<p class="errb"><b>결제가 끝나지 않았어요.</b> 결제가 승인되지 않았어요. 아래에서 다시 결제할 수 있어요.</p>' : '';
    var pays = t.store.pay.map(function (p, i) {
      var on = draft.pay ? draft.pay === p : i === 0;
      return '<div class="orow"><label for="pm-' + p + '"><input type="radio" id="pm-' + p + '" name="pay" value="' + p + '"' + (on ? ' checked' : '') + '> ' + D.PAY_NAMES[p] + '</label></div>';
    }).join('');
    show(plainHeader('결제')
      + '<form id="pay-form" novalidate><div class="pad">' + notice + '<p class="warn"><b>' + clock(o.t + D.LINK_TTL_MS) + '까지</b> 결제해 주세요. 남은 시간 ' + left + '분</p>'
      + '<p class="big">' + esc(t.store.name) + '</p><p class="mth">' + D.METHOD_LONG[o.m] + '</p></div><div class="gap"></div>'
      + '<div class="pad"><h2 class="h5">주문 내역</h2>' + itemRows(o) + '</div><div class="gap"></div>'
      + '<div class="pad"><h2 class="h5">결제 금액</h2>' + amountRows(t, '총 결제 금액') + '</div><div class="gap"></div>'
      + '<div class="pad"><label class="h5" for="f-phone">휴대폰 번호<span class="req">필수</span></label><p class="d">'
      + (o.p && !draft.phone ? '주문할 때 받은 번호예요. 맞는지 확인하고, 다르면 고쳐 주세요.' : '매장이 주문을 확인할 때 연락하는 번호예요. 손님 본인의 번호를 넣어 주세요.') + '</p>'
      + '<input class="inp" id="f-phone" name="phone" type="tel" inputmode="tel" placeholder="010-0000-0000" value="' + esc(draft.phone || (o.p ? dashed(o.p) : '')) + '" autocomplete="tel">'
      + '<p class="ferr" id="phone-err" hidden></p></div><div class="gap"></div>'
      + '<fieldset class="pad grp"><legend class="h5">결제수단<span class="req">필수</span></legend>' + pays + '<p class="d">카드사와 할부는 결제창에서 골라요.</p></fieldset><div class="gap"></div>'
      + '<div class="pad"><div class="orow"><label for="f-agree"><input type="checkbox" id="f-agree" name="agree"> 주문 내용을 확인했고 약관에 동의합니다.</label></div>'
      + '<details><summary>약관 보기</summary><p class="d">시험용 화면이라 약관 내용은 없습니다.</p></details><p class="ferr" id="agree-err" hidden></p></div>'
      + '<div class="ft"><button class="btn pri" type="submit">' + won(t.total) + ' 결제하기</button></div></form>');
    document.getElementById('pay-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var phone = document.getElementById('f-phone').value.trim(), agree = document.getElementById('f-agree').checked;
      var pay = (app.querySelector('input[name="pay"]:checked') || {}).value || '';
      var pe = document.getElementById('phone-err'), ae = document.getElementById('agree-err'), ok = true;
      if (!PHONE.test(phone)) { pe.textContent = '휴대폰 번호를 넣어 주세요. 예: 010-1234-5678'; pe.hidden = false; ok = false; } else pe.hidden = true;
      if (!agree) { ae.textContent = '약관에 동의해 주세요.'; ae.hidden = false; ok = false; } else ae.hidden = true;
      if (!ok) { (PHONE.test(phone) ? ae : pe).scrollIntoView({ block: 'center' }); return; }
      write('bwc-draft-' + o.id, { phone: phone, pay: pay });
      location.href = PAGE + '?' + new URLSearchParams({ p: 'pg', c: code, m: pay }).toString();
    });
  }
  function orderNo(o) {
    var d = new Date(o.t), two = function (n) { return (n < 10 ? '0' : '') + n; };
    return String(d.getFullYear()).slice(2) + two(d.getMonth() + 1) + two(d.getDate()) + String(parseInt(o.id, 36) % 10000000000).padStart(10, '0');
  }
  var STAGE = {
    received: ['주문 요청', '결제가 끝났어요. 매장에서 주문을 확인하고 있어요.'],
    preparing: ['메뉴 준비중', '주문이 확정됐어요. 메뉴를 준비하고 있어요.'],
    ready: ['픽업 대기', '준비가 끝났어요. 매장에서 대기번호를 말하고 받아 가세요.'],
    completed: ['전달 완료', '주문이 끝났어요. 이용해 주셔서 고맙습니다.'],
    rejected: ['주문 거절', '매장에서 주문을 받지 못했어요. 결제한 금액은 환불돼요.']
  };
  function detailPage(o, st) {
    var t = totals(o), stage = stageOf(o, st), rejected = stage === 'rejected';
    var sub = stage === 'ready' && o.m === 'dine_in' ? '준비가 끝났어요. 카운터에서 대기번호를 말하고 받아 주세요.' : STAGE[stage][1];
    show(plainHeader('주문 상세')
      + '<div class="pad"><p class="stage" id="stage">' + STAGE[stage][0] + '</p><p class="mth">' + D.METHOD_NAMES[o.m] + '주문</p><p class="sub">' + sub + '</p>'
      + '<p class="big">' + esc(t.store.name) + '</p><p class="wait">대기번호 #' + st.waitNo + '</p>'
      + (rejected ? '' : '<p class="kv"><span>주문일시</span><b>' + stamp(st.paidAt) + '</b></p>')
      + '<p class="kv"><span>주문번호</span><b>' + st.orderNo + '</b></p>'
      + (rejected ? '<p class="kv"><span>거절일시</span><b>' + stamp(st.paidAt + REJECT_AFTER_MS) + '</b></p><p class="kv"><span>거절 사유</span><b>재료가 떨어졌어요</b></p>' : '')
      + '</div><div class="gap"></div>'
      + '<div class="pad"><h2 class="h5">주문 내역</h2>' + itemRows(o, rejected) + '</div><div class="gap"></div>'
      + '<div class="pad">' + amountRows(t, rejected ? '결제 취소' : '총 결제 금액', rejected) + (rejected ? '<p class="kv"><span>환불</span><b class="ok">환불 완료</b></p>' : '') + '</div>'
      + '<div class="gap"></div><div class="pad"><p class="kv"><span>결제 수단</span><b>' + (D.PAY_NAMES[st.pay] || D.PAY_NAMES.card) + '</b></p></div>');
    // 실제 화면은 5~10초마다 서버에 다시 묻는다. 여기서는 시간이 지나면 단계가 넘어간다. 단계가 바뀔 때만 다시 그린다
    if (stage === 'completed' || stage === 'rejected') return;
    var timer = setInterval(function () {
      if (stageOf(o, st) === stage) return;
      clearInterval(timer);
      detailPage(o, st);
    }, 3000);
  }

  // ---------- 결제창 흉내. 실제로는 PG 화면이 같은 창에 뜬다
  function pgPage() {
    var code = Q.get('c') || '', o = orderOf();
    if (!o) return badLink();
    var t = totals(o), name = D.PAY_NAMES[Q.get('m')] || '신용카드';
    show(plainHeader('결제창 (시험용)')
      + '<div class="pad"><p class="warn">실제 결제는 일어나지 않습니다. 실제 서비스에서는 이 자리에 ' + esc(name) + ' 인증 화면이 뜹니다. 인증은 손님 본인만 할 수 있습니다.</p>'
      + '<p class="kv"><span>결제수단</span><b>' + esc(name) + '</b></p><p class="kv tot"><span>결제 금액</span><b>' + won(t.total) + '</b></p></div>'
      + '<div class="pad stack"><a class="btn pri" href="' + payUrl(code, { payment: 'pending' }) + '">본인 인증하고 결제 승인 (시험용)</a>'
      + '<a class="btn line" href="' + payUrl(code, { payment: 'cancel' }) + '">결제창 닫기</a>'
      + '<a class="btn line" href="' + payUrl(code, { payment: 'fail' }) + '">승인 실패 흉내 (시험용)</a></div>');
  }

  var routes = { search: search, store: storePage, info: infoPage, item: itemPage, cart: cartPage, link: linkPage, pay: payPage, pg: pgPage };
  (routes[Q.get('p')] || search)();
})();
