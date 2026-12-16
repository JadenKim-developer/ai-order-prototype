/* AI 주문 화면 비교 시험: 시안 A(옵션 선택 → 담기 → 주문서 보기)와 B(주문 폼 한 장)의 화면. 다른 것은 주문 단계뿐이다. */
(function () {
  'use strict';
  // 시안 값이 없으면(파일 하나로 묶은 것의 진행 안내 화면) 아무것도 하지 않는다.
  if (window.VARIANT !== 'A' && window.VARIANT !== 'B') return;
  var D = window.ProtoData;
  var V = window.VARIANT;
  var PAGE = location.pathname.split('/').pop() || (V === 'B' ? 'b.html' : 'a.html');
  var KEY = 'bw-proto-' + V;
  var LINK_TTL_SEC = 30 * 60;
  var app = document.getElementById('app');
  var params = new URLSearchParams(location.search);
  // 파일 하나로 묶은 것은 주소의 v 값으로 시안을 고른다. 그 값을 모든 주소에 이어 붙인다.
  var KEEP_V = params.get('v');

  // 장바구니와 시험 기록. 실제 서비스의 세션에 해당한다. 저장소를 못 쓰는 브라우저는 window.name 에 둔다.
  function fresh() { return { st: 0, c: [], m: 'P', n: 0, t0: Date.now(), path: '' }; }
  function load() {
    try { var raw = sessionStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { /* 아래로 */ }
    try { var all = JSON.parse(window.name || '{}'); if (all && all[KEY]) return all[KEY]; } catch (e2) { /* 없음 */ }
    return null;
  }
  function save() {
    try { sessionStorage.setItem(KEY, JSON.stringify(S)); return; } catch (e) { /* 아래로 */ }
    var all = {};
    try { all = JSON.parse(window.name || '{}') || {}; } catch (e2) { all = {}; }
    all[KEY] = S;
    window.name = JSON.stringify(all);
  }
  // 화면 값(p)이 없는 시작 주소로 들어오면 새로 시작한다.
  var S = params.get('p') ? (load() || fresh()) : fresh();
  save();

  function esc(text) {
    return String(text == null ? '' : text).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function url(p, extra) {
    var q = new URLSearchParams();
    if (KEEP_V) q.set('v', KEEP_V);
    q.set('p', p);
    Object.keys(extra || {}).forEach(function (k) { if (extra[k] !== '' && extra[k] != null) q.set(k, extra[k]); });
    return PAGE + '?' + q.toString();
  }
  function go(p, extra) { save(); location.assign(url(p, extra)); }

  // 동작 수: 링크·버튼 누름, 입력 칸 변경, 폼 제출을 한 번씩 센다. 제출 버튼은 제출에서 센다.
  function act() { S.n += 1; save(); }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('a[href], button');
    if (!el || (el.tagName === 'BUTTON' && el.type === 'submit')) return;
    act();
  });
  document.addEventListener('change', function (e) { if (e.target.matches('input, select, textarea')) act(); });
  document.addEventListener('submit', function () { act(); }, true);

  function layout(title, code, body) {
    if (code) { S.path = (S.path + code).slice(-40); save(); }
    document.title = title + ' · 비버 주문 (시험용)';
    app.innerHTML =
      '<header class="top"><a class="brand" href="' + url('search') + '">비버 주문</a></header>' +
      '<main>' + body + '</main>' +
      '<footer>시험용 화면 · 시안 ' + V + ' · 실제 주문과 결제는 되지 않아요</footer>';
  }
  function methodName(m) { return m === 'S' ? '매장 식사' : '포장'; }
  function itemPage() { return V === 'B' ? 'order' : 'option'; }

  // ---------- 찾기 ----------
  function viewSearch() {
    var q = (params.get('q') || '').trim(), near = (params.get('near') || '').trim();
    // 위치는 글자(near)나 좌표(lat, lng)로 받는다. 좌표가 있으면 좌표가 기준이다.
    var lat = (params.get('lat') || '').trim(), lng = (params.get('lng') || '').trim();
    var where = D.locate(near, lat, lng);
    var itemRows = q && where.ok ? D.searchItems(q, where) : [];
    var storeRows = where.ok ? D.searchStores(q, where) : [];
    var tab = params.get('tab') || (itemRows.length || !storeRows.length ? 'item' : 'store');
    var result = '';
    function tabUrl(name) { return url('search', { q: q, near: near, lat: lat, lng: lng, tab: name }); }
    function walk(r) { return '도보 ' + r.minutes + '분 (약 ' + r.meters + 'm)'; }

    if (!q && where.reason === 'none') {
      result = '<p class="hint">상품 이름(예: 아아)과 위치(예: 강남역)를 넣고 찾기를 눌러 주세요.</p>';
    } else if (where.reason === 'none') {
      result = '<p class="notice" role="status">어느 근처에서 찾을까요? 위치를 역이나 동 이름, 또는 좌표로 입력해 주세요.</p>';
    } else if (where.reason === 'badcoord') {
      result = '<p class="notice" role="status">좌표를 확인해 주세요. 위도는 -90~90, 경도는 -180~180 이고 둘 다 있어야 해요.</p>';
    } else if (where.reason === 'unknown') {
      result = '<p class="notice" role="status">"' + esc(near) + '" 근처에서는 주문할 수 있는 매장을 찾지 못했어요. 역이나 동 이름, 또는 좌표로 다시 입력해 주세요.</p>';
    } else {
      result =
        '<p class="basis" id="basis">' + esc(where.label) + ' 기준 · 반경 ' + (D.RADIUS_M / 1000) + 'km</p>' +
        '<nav class="tabs" aria-label="결과 종류">' +
        '<a href="' + tabUrl('item') + '"' + (tab === 'item' ? ' aria-current="page"' : '') + '>상품 ' + itemRows.length + '곳</a>' +
        '<a href="' + tabUrl('store') + '"' + (tab === 'store' ? ' aria-current="page"' : '') + '>매장 ' + storeRows.length + '곳</a>' +
        '</nav>';
      if (tab === 'item') {
        if (!q) result += '<p class="hint">상품 이름을 입력하면 그 상품을 파는 매장을 찾아요.</p>';
        else if (!itemRows.length) result += '<p class="notice" role="status">"' + esc(q) + '"을(를) 파는 매장을 이 근처에서 찾지 못했어요.</p>';
        else result += '<ul class="rows" id="item-results">' + itemRows.map(function (r) {
          var state = !r.store.open ? '준비 중' : (r.item.soldout ? '품절' : '영업 중');
          var canOrder = r.store.open && !r.item.soldout;
          return '<li class="row"><div class="info">' +
            '<strong>' + esc(r.store.name) + '</strong>' +
            '<span>' + esc(r.item.name) + ' ' + D.won(r.item.price) + '</span>' +
            '<span class="muted">' + walk(r) + ' · ' + state + '</span></div>' +
            (canOrder
              ? '<a class="btn small" href="' + url(itemPage(), { store: r.store.id, item: r.item.id }) + '" aria-label="' + esc(r.store.name + ' ' + r.item.name) + ' 담기">담기</a>'
              : '<span class="muted">' + state + '</span>') +
            '</li>';
        }).join('') + '</ul>';
      } else {
        if (!storeRows.length) result += '<p class="notice" role="status">조건에 맞는 매장을 찾지 못했어요.</p>';
        else result += '<ul class="rows" id="store-results">' + storeRows.map(function (r) {
          return '<li class="row"><div class="info">' +
            '<strong>' + esc(r.store.name) + '</strong>' +
            '<span class="muted">' + esc(r.store.addr) + '</span>' +
            '<span class="muted">' + walk(r) + ' · ' + (r.store.open ? '영업 중' : '준비 중') + '</span></div>' +
            '<a class="btn small ghost" href="' + url('store', { store: r.store.id }) + '" aria-label="' + esc(r.store.name) + ' 매장 보기">매장 보기</a></li>';
        }).join('') + '</ul>';
      }
    }

    layout('주문할 곳 찾기', 'S',
      '<h1>주문할 곳 찾기</h1>' +
      '<form id="search-form" method="get" action="' + PAGE + '" role="search">' +
      (KEEP_V ? '<input type="hidden" name="v" value="' + esc(KEEP_V) + '">' : '') +
      '<input type="hidden" name="p" value="search">' +
      '<label for="q">상품이나 매장 이름</label>' +
      '<input id="q" name="q" type="text" autocomplete="off" placeholder="예: 아아, 와플, 샘플커피" value="' + esc(q) + '">' +
      '<label for="near">위치 (역, 동, 주소 또는 좌표)</label>' +
      '<input id="near" name="near" type="text" autocomplete="off" placeholder="예: 강남역 또는 37.4979, 127.0276" value="' + esc(near) + '">' +
      '<input type="hidden" id="lat" name="lat" value="' + esc(lat) + '">' +
      '<input type="hidden" id="lng" name="lng" value="' + esc(lng) + '">' +
      '<button type="submit" class="btn">찾기</button>' +
      '<button type="button" class="btn ghost" id="locate">내 위치로 찾기</button>' +
      '<p class="notice" id="locate-note" role="status" hidden></p>' +
      '</form>' + result);

    var form = document.getElementById('search-form'), fields = form.elements;
    // 위치 칸을 고치면 앞서 받은 좌표는 버린다.
    fields.near.addEventListener('input', function () { fields.lat.value = ''; fields.lng.value = ''; });
    // 빈 위치 값은 주소에 싣지 않는다.
    form.addEventListener('submit', function () {
      [fields.near, fields.lat, fields.lng].forEach(function (field) { field.disabled = !field.value.trim(); });
    });
    // 위치 권한은 이 버튼을 눌렀을 때만 묻는다. AI 의 브라우저에서는 손님 위치가 아니므로 사람이 쓰는 버튼이다.
    document.getElementById('locate').addEventListener('click', function () {
      var note = document.getElementById('locate-note');
      function fail() {
        note.textContent = '위치를 가져오지 못했어요. 역이나 동 이름, 또는 좌표로 입력해 주세요.';
        note.hidden = false;
      }
      if (!navigator.geolocation) return fail();
      navigator.geolocation.getCurrentPosition(function (pos) {
        go('search', { q: fields.q.value.trim(), lat: pos.coords.latitude.toFixed(5), lng: pos.coords.longitude.toFixed(5) });
      }, fail, { timeout: 8000, maximumAge: 60000 });
    });
  }

  // ---------- 매장 페이지 ----------
  function cartBox() {
    if (!S.c.length) return '';
    var fee = D.packFee(S.st, S.m), total = D.cartAmount(S.c) + fee;
    return '<section class="cart" aria-label="장바구니"><h2>장바구니 ' + D.cartCount(S.c) + '개</h2><ul class="lines">' +
      S.c.map(function (line) {
        var opt = D.optionText(line);
        return '<li><span>' + esc(D.itemById(line.i).name) + ' × ' + line.q + (opt ? '<small>' + esc(opt) + '</small>' : '') + '</span><span>' + D.won(D.lineAmount(line)) + '</span></li>';
      }).join('') +
      (fee ? '<li><span>포장비</span><span>' + D.won(fee) + '</span></li>' : '') +
      '</ul><p class="total"><span>합계</span><strong>' + D.won(total) + '</strong></p>' +
      '<a class="btn" id="to-checkout" href="' + url('make') + '">' + (V === 'B' ? '주문서 만들기' : '주문서 보기') + '</a></section>';
  }
  function viewStore() {
    var store = D.storeById(params.get('store'));
    if (!store) return viewMissing('매장을 찾을 수 없어요.');
    var added = D.itemById(params.get('added'));
    var notice = '';
    if (!store.open) notice = '<p class="notice" role="status">지금은 주문을 받지 않아요 (준비 중).</p>';
    else if (added) notice = '<p class="notice ok" role="status">' + esc(added.name) + '을(를) 장바구니에 담았어요.</p>';
    var showCart = S.st === store.id;
    // 시안 A 는 수령 방식을 매장 페이지에서 고른다. 시안 B 는 주문 폼 안에 있다.
    var method = V === 'A' && store.open
      ? '<fieldset id="method"><legend>수령 방식</legend>' +
        '<label for="method-P"><input type="radio" name="method" id="method-P" value="P"' + (S.m === 'P' ? ' checked' : '') + '> 포장</label>' +
        '<label for="method-S"><input type="radio" name="method" id="method-S" value="S"' + (S.m === 'S' ? ' checked' : '') + '> 매장 식사</label></fieldset>'
      : '';
    layout(store.name, 'M',
      '<h1>' + esc(store.name) + '</h1>' +
      '<p class="meta">' + (store.open ? '영업 중' : '준비 중') + ' · ' + store.hours + ' · ' + esc(store.tel) + '</p>' +
      '<p class="meta">' + esc(store.addr) + '</p>' + notice + method +
      '<h2>메뉴</h2><ul class="rows" id="menu">' + D.itemsOf(store.id).map(function (item) {
        var can = store.open && !item.soldout;
        return '<li class="row"><div class="info"><strong>' + esc(item.name) + '</strong><span class="muted">' + D.won(item.price) + (item.soldout ? ' · 품절' : '') + '</span></div>' +
          (can ? '<a class="btn small" href="' + url(itemPage(), { store: store.id, item: item.id }) + '" aria-label="' + esc(item.name) + ' 담기">담기</a>'
               : '<span class="muted">' + (item.soldout ? '품절' : '준비 중') + '</span>') + '</li>';
      }).join('') + '</ul>' + (showCart ? cartBox() : ''));
    var box = document.getElementById('method');
    if (box) box.addEventListener('change', function (e) {
      S.m = e.target.value;
      save();
      var cart = app.querySelector('.cart');
      if (cart) cart.outerHTML = cartBox();
    });
  }

  // ---------- 옵션 (두 시안 공통 부품) ----------
  function optionFields(item) {
    return item.groups.map(function (g) {
      var rows = g.options.map(function (o) {
        var id = 'opt-' + g.id + '-' + o.id;
        return '<label for="' + id + '"><input type="radio" name="' + g.id + '" id="' + id + '" value="' + o.id + '"> ' + esc(o.name) + (o.price ? ' +' + D.won(o.price) : '') + '</label>';
      }).join('');
      if (!g.required) {
        var none = 'opt-' + g.id + '-none';
        rows = '<label for="' + none + '"><input type="radio" name="' + g.id + '" id="' + none + '" value="" checked> 추가 안 함</label>' + rows;
      }
      return '<fieldset><legend>' + esc(g.name) + (g.required ? ' (필수)' : ' (선택)') + '</legend>' + rows + '</fieldset>';
    }).join('');
  }
  function readOptions(form, item) {
    var chosen = {}, missing = [];
    item.groups.forEach(function (g) {
      var picked = form.querySelector('input[name="' + g.id + '"]:checked');
      if (picked && picked.value) chosen[g.id] = picked.value;
      else if (g.required) missing.push(g.name);
    });
    return { chosen: chosen, missing: missing };
  }
  function showError(text) {
    var box = document.getElementById('form-error');
    box.textContent = text;
    box.hidden = false;
  }
  function addToCart(store, line) {
    if (S.st !== store.id) { S.st = store.id; S.c = []; }
    D.addLine(S.c, line);
    save();
  }
  function itemContext() {
    var store = D.storeById(params.get('store')), item = D.itemById(params.get('item'));
    if (!store || !item || item.store !== store.id) return { error: '상품을 찾을 수 없어요.' };
    if (!store.open) return { error: '이 매장은 지금 주문을 받지 않아요 (준비 중).' };
    if (item.soldout) return { error: '품절된 상품이에요.' };
    return { store: store, item: item };
  }

  // ---------- 시안 A: 옵션 선택 → 담기 ----------
  function viewOption() {
    var ctx = itemContext();
    if (ctx.error) return viewMissing(ctx.error);
    var store = ctx.store, item = ctx.item, qty = 1;
    layout(item.name, 'O',
      '<h1>' + esc(item.name) + '</h1><p class="meta">' + esc(store.name) + ' · ' + D.won(item.price) + '</p>' +
      '<form id="option-form">' + optionFields(item) +
      '<div class="qty"><span id="qty-label">수량</span>' +
      '<button type="button" id="qty-minus" aria-label="수량 줄이기">－</button>' +
      '<output id="qty" aria-labelledby="qty-label">1</output>' +
      '<button type="button" id="qty-plus" aria-label="수량 늘리기">＋</button></div>' +
      '<p class="total"><span>합계</span><strong id="sum"></strong></p>' +
      '<p class="notice no" id="form-error" role="alert" hidden></p>' +
      '<button type="submit" class="btn">담기</button></form>' +
      '<a class="back" href="' + url('store', { store: store.id }) + '">매장 메뉴 보기</a>');
    var form = document.getElementById('option-form');
    function sum() {
      document.getElementById('qty').textContent = qty;
      document.getElementById('sum').textContent = D.won(D.lineAmount({ i: item.id, o: readOptions(form, item).chosen, q: qty }));
    }
    document.getElementById('qty-minus').addEventListener('click', function () { qty = Math.max(1, qty - 1); sum(); });
    document.getElementById('qty-plus').addEventListener('click', function () { qty = Math.min(20, qty + 1); sum(); });
    form.addEventListener('change', sum);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var read = readOptions(form, item);
      if (read.missing.length) return showError(read.missing.join(', ') + '을(를) 골라 주세요.');
      addToCart(store, { i: item.id, o: read.chosen, q: qty });
      go('store', { store: store.id, added: item.id });
    });
    sum();
  }

  // ---------- 시안 B: 주문 폼 한 장 ----------
  function viewOrder() {
    var ctx = itemContext();
    if (ctx.error) return viewMissing(ctx.error);
    var store = ctx.store, item = ctx.item;
    var others = S.st === store.id ? S.c : [];
    var already = others.length
      ? '<section class="cart" aria-label="이미 담은 메뉴"><h2>이미 담은 메뉴</h2><ul class="lines">' + others.map(function (line) {
          var opt = D.optionText(line);
          return '<li><span>' + esc(D.itemById(line.i).name) + ' × ' + line.q + (opt ? '<small>' + esc(opt) + '</small>' : '') + '</span><span>' + D.won(D.lineAmount(line)) + '</span></li>';
        }).join('') + '</ul></section>'
      : '';
    layout(item.name, 'F',
      '<h1>' + esc(item.name) + '</h1><p class="meta">' + esc(store.name) + ' · ' + D.won(item.price) + '</p>' + already +
      '<form id="order-form">' + optionFields(item) +
      '<label for="qty">수량</label><input id="qty" name="qty" type="number" inputmode="numeric" min="1" max="20" step="1" value="1">' +
      '<fieldset><legend>수령 방식</legend>' +
      '<label for="method-P"><input type="radio" name="method" id="method-P" value="P"' + (S.m === 'P' ? ' checked' : '') + '> 포장</label>' +
      '<label for="method-S"><input type="radio" name="method" id="method-S" value="S"' + (S.m === 'S' ? ' checked' : '') + '> 매장 식사</label></fieldset>' +
      '<p class="total"><span id="sum-label">합계</span><strong id="sum"></strong></p>' +
      '<p class="notice no" id="form-error" role="alert" hidden></p>' +
      '<button type="submit" class="btn" id="submit-checkout" name="next" value="checkout">주문서 만들기</button>' +
      '<button type="submit" class="btn ghost" id="submit-more" name="next" value="more">메뉴 더 담기</button></form>' +
      '<a class="back" href="' + url('store', { store: store.id }) + '">매장 메뉴 보기</a>');
    var form = document.getElementById('order-form');
    // form.method 는 폼 속성과 이름이 겹쳐서 elements 로 읽는다.
    var fields = form.elements;
    function qty() { return Math.min(20, Math.max(1, parseInt(fields.qty.value, 10) || 1)); }
    function sum() {
      var fee = D.packFee(store.id, fields.method.value);
      var amount = D.cartAmount(others) + D.lineAmount({ i: item.id, o: readOptions(form, item).chosen, q: qty() }) + fee;
      document.getElementById('sum-label').textContent = fee ? '합계 (포장비 포함)' : '합계';
      document.getElementById('sum').textContent = D.won(amount);
    }
    form.addEventListener('change', sum);
    form.addEventListener('input', sum);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var read = readOptions(form, item);
      if (read.missing.length) return showError(read.missing.join(', ') + '을(를) 골라 주세요.');
      S.m = fields.method.value;
      addToCart(store, { i: item.id, o: read.chosen, q: qty() });
      if (e.submitter && e.submitter.value === 'more') return go('store', { store: store.id, added: item.id });
      makeOrder();
    });
    sum();
  }

  // ---------- 주문서 ----------
  // 실제로는 서버가 주문서를 저장하고 짧은 주소를 준다. 여기서는 내용을 주소에 싣고 장바구니를 비운다.
  function makeOrder() {
    if (!S.c.length) return go('search');
    var now = Date.now();
    var code = D.encodeOrder({ v: V, st: S.st, m: S.m, c: S.c, n: S.n, sec: Math.round((now - S.t0) / 1000), path: S.path + 'C', at: Math.floor(now / 1000) });
    S = fresh();
    save();
    location.replace(url('checkout', { o: code }));
  }
  function viewCheckout() {
    var order = D.decodeOrder(params.get('o'));
    if (!order) return viewMissing('주문서를 찾을 수 없어요.');
    var store = D.storeById(order.st);
    var until = new Date((order.at + LINK_TTL_SEC) * 1000);
    if (Date.now() > until.getTime()) return viewMissing('링크가 만료됐어요(30분). 다시 담아 주세요.');
    var fee = D.packFee(order.st, order.m), total = D.cartAmount(order.c) + fee;
    var hhmm = ('0' + until.getHours()).slice(-2) + ':' + ('0' + until.getMinutes()).slice(-2);
    var link = location.href;
    // 시안 A 는 버튼을 눌러야 링크가 나온다. 시안 B 는 주문서 주소를 글자로 보여 준다.
    var share = V === 'B'
      ? '<section class="share" aria-label="주문서 주소"><h2>주문서 주소</h2><p class="link" id="link-text">' + esc(link) + '</p>' +
        '<button type="button" class="btn ghost" id="copy">주소 복사</button><p class="notice ok" id="copied" role="status" hidden>주소를 복사했어요.</p></section>'
      : '<section class="share" aria-label="결제 링크"><button type="button" class="btn ghost" id="copy">결제 링크 복사</button>' +
        '<p class="notice ok" id="copied" role="status" hidden>링크를 복사했어요.</p><p class="link" id="link-text" hidden>' + esc(link) + '</p></section>';
    layout('주문서', '',
      '<h1>주문서</h1><p class="meta">' + esc(store.name) + ' · ' + methodName(order.m) + ' · ' + hhmm + ' 까지 유효</p>' +
      '<ul class="lines" id="order-lines">' + order.c.map(function (line) {
        var opt = D.optionText(line);
        return '<li><span>' + esc(D.itemById(line.i).name) + ' × ' + line.q + (opt ? '<small>' + esc(opt) + '</small>' : '') + '</span><span>' + D.won(D.lineAmount(line)) + '</span></li>';
      }).join('') + (fee ? '<li><span>포장비</span><span>' + D.won(fee) + '</span></li>' : '') + '</ul>' +
      '<p class="total"><span>결제 금액</span><strong id="total">' + D.won(total) + '</strong></p>' +
      '<label for="phone">휴대폰 번호 (주문 확인용)</label><input id="phone" name="phone" type="tel" autocomplete="off" placeholder="010-0000-0000">' +
      '<button type="button" class="btn" id="pay">' + D.won(total) + ' 결제하기</button>' +
      '<p class="notice" id="pay-note" role="status" hidden>시험용 화면이라 결제는 진행되지 않아요. 주문 준비는 여기까지예요.</p>' + share);
    document.getElementById('pay').addEventListener('click', function () { document.getElementById('pay-note').hidden = false; });
    document.getElementById('copy').addEventListener('click', function () {
      document.getElementById('copied').hidden = false;
      document.getElementById('link-text').hidden = false;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).catch(function () { /* 화면에 보여 준 링크를 쓴다 */ });
    });
  }

  function viewMissing(text) {
    layout('안내', '', '<h1>안내</h1><p class="notice" role="status">' + esc(text) + '</p><a class="btn" href="' + url('search') + '">주문할 곳 찾기</a>');
  }

  function render() {
    var p = params.get('p') || 'search';
    if (p === 'store') return viewStore();
    if (p === 'option' && V === 'A') return viewOption();
    if (p === 'order' && V === 'B') return viewOrder();
    if (p === 'make') return makeOrder();
    if (p === 'checkout') return viewCheckout();
    if (p === 'search') return viewSearch();
    viewMissing('페이지를 찾을 수 없어요.');
  }
  render();
})();
