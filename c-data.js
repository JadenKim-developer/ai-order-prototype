/* AI 주문 화면 시험 C(비회원 시안): 화면이 쓰는 데이터와 계산. 매장·메뉴·가격·주소는 모두 시험용 가짜다. */
/* 공개 주소에 올리는 파일이라 실제 브랜드와 실제 주소를 쓰지 않는다. */
(function (root) {
  'use strict';

  var SIZE = { id: 'size', name: '사이즈', required: true, max: 1, options: [
    { id: 'R', name: '레귤러', price: 0 },
    { id: 'L', name: '라지', price: 500 }
  ] };
  var EXTRA = { id: 'extra', name: '추가', required: false, max: 3, options: [
    { id: 'shot', name: '샷 추가', price: 500 },
    { id: 'syrup', name: '시럽 추가', price: 0 },
    { id: 'whip', name: '휘핑크림', price: 500, soldout: true }
  ] };

  var ALL_PAY = ['card', 'kakaopay', 'naverpay', 'tosspay', 'payco'];
  var PAY_NAMES = { card: '신용카드', kakaopay: '카카오페이', naverpay: '네이버페이', tosspay: '토스페이', payco: '페이코' };
  var WEEK = '10:00~21:00';

  // closed: 지금 주문을 받지 않는 까닭. paused: 잠시 멈춘 받는 방식. rejects: 결제 뒤 매장이 거절하는 매장(거절 화면 시험용).
  var STORES = [
    { id: 's1', name: '비버카페 강남점', addr: '서울 강남구 테헤란로 1 (시험용 주소)', tel: '02-0000-0001', lat: 37.4991, lng: 127.0290,
      methods: ['pickup', 'dine_in'], paused: [], closed: '', hours: WEEK, brk: '14:00~16:00', packFee: 300, pay: ALL_PAY },
    { id: 's2', name: '비버카페 강남사거리점', addr: '서울 서초구 반포대로 12 (시험용 주소)', tel: '02-0000-0002', lat: 37.4958, lng: 127.0250,
      methods: ['pickup', 'dine_in'], paused: ['pickup'], closed: '', hours: WEEK, brk: '', packFee: 0, pay: ['card', 'kakaopay'] },
    { id: 's3', name: '비버카페 역삼점', addr: '서울 강남구 논현로 80 (시험용 주소)', tel: '02-0000-0003', lat: 37.5003, lng: 127.0360,
      methods: ['pickup'], paused: [], closed: '', hours: WEEK, brk: '', packFee: 0, pay: ['card'], rejects: true },
    { id: 's4', name: '비버카페 선릉점', addr: '서울 강남구 선릉로 500 (시험용 주소)', tel: '02-0000-0004', lat: 37.5040, lng: 127.0480,
      methods: ['pickup', 'dine_in'], paused: [], closed: 'hours', hours: WEEK, brk: '', packFee: 0, pay: ALL_PAY },
    { id: 's5', name: '달빛커피 강남역점', addr: '서울 강남구 강남대로 400 (시험용 주소)', tel: '02-0000-0005', lat: 37.4970, lng: 127.0285,
      methods: ['pickup', 'dine_in'], paused: [], closed: '', hours: '08:00~22:00', brk: '', packFee: 0, pay: ['card', 'kakaopay'] },
    { id: 's6', name: '모닝샌드 서초점', addr: '서울 서초구 서초대로 250 (시험용 주소)', tel: '02-0000-0006', lat: 37.4925, lng: 127.0090,
      methods: ['pickup', 'dine_in'], paused: [], closed: '', hours: '07:00~20:00', brk: '', packFee: 0, pay: ['card'] }
  ];

  // prices 에 없는 방식으로는 팔지 않는다. failAtOrder: 주문서를 만들 때 "지금 주문할 수 없습니다"가 나오는 메뉴(시험용).
  var ITEMS = [
    { id: 'a1', store: 's1', cat: '커피', name: '아이스 아메리카노', desc: '진한 원두로 내린 시원한 커피', prices: { pickup: 4000, dine_in: 4500 }, badges: ['popular'], syn: ['아아'], groups: [SIZE, EXTRA] },
    { id: 'a2', store: 's1', cat: '커피', name: '카페라떼', desc: '', prices: { pickup: 4500, dine_in: 5000 }, badges: ['new'], syn: [], groups: [SIZE] },
    { id: 'a3', store: 's1', cat: '커피', name: '아이스 바닐라 라떼', desc: '', prices: { pickup: 5000, dine_in: 5500 }, badges: [], syn: ['아바라'], groups: [SIZE, EXTRA] },
    { id: 'a4', store: 's1', cat: '샌드위치', name: '베이컨 치즈 핫도그', desc: '', prices: { pickup: 8000, dine_in: 8000 }, badges: ['recommended'], syn: [], groups: [] },
    { id: 'a5', store: 's1', cat: '샌드위치', name: '오늘의 한정 샌드위치', desc: '하루 20개만 팝니다', prices: { pickup: 6500, dine_in: 6500 }, badges: [], syn: [], groups: [], failAtOrder: true },
    { id: 'a6', store: 's1', cat: '샐러드', name: '다이어트 샐러드볼', desc: '', prices: { pickup: 8000, dine_in: 8000 }, badges: [], syn: [], groups: [], soldout: true },
    { id: 'a7', store: 's1', cat: '디저트', name: '치즈 케이크', desc: '매장에서만 팝니다', prices: { dine_in: 5500 }, badges: [], syn: [], groups: [] },
    { id: 'b1', store: 's2', cat: '커피', name: '아이스 아메리카노', desc: '', prices: { pickup: 4000, dine_in: 4500 }, badges: [], syn: ['아아'], groups: [SIZE, EXTRA] },
    { id: 'b2', store: 's2', cat: '커피', name: '카페라떼', desc: '', prices: { pickup: 4500, dine_in: 5000 }, badges: [], syn: [], groups: [SIZE] },
    { id: 'c1', store: 's3', cat: '커피', name: '아이스 아메리카노', desc: '', prices: { pickup: 3800 }, badges: [], syn: ['아아'], groups: [SIZE] },
    { id: 'c2', store: 's3', cat: '디저트', name: '크로플', desc: '', prices: { pickup: 4500 }, badges: [], syn: [], groups: [] },
    { id: 'd1', store: 's4', cat: '커피', name: '아이스 아메리카노', desc: '', prices: { pickup: 4000, dine_in: 4500 }, badges: [], syn: ['아아'], groups: [SIZE] },
    { id: 'e1', store: 's5', cat: '커피', name: '아이스 아메리카노', desc: '', prices: { pickup: 3000, dine_in: 3500 }, badges: [], syn: ['아아'], groups: [SIZE] },
    { id: 'e2', store: 's5', cat: '음료', name: '자몽 에이드', desc: '', prices: { pickup: 3000, dine_in: 3500 }, badges: [], syn: [], groups: [] },
    { id: 'f1', store: 's6', cat: '샌드위치', name: '에그 샌드위치', desc: '', prices: { pickup: 5500, dine_in: 5500 }, badges: ['popular'], syn: [], groups: [] },
    { id: 'f2', store: 's6', cat: '커피', name: '아이스 아메리카노', desc: '', prices: { pickup: 2500, dine_in: 2500 }, badges: [], syn: ['아아'], groups: [] }
  ];

  var PLACES = [
    { keys: ['강남역', '강남', '강남역2호선'], name: '강남역 2호선', address: '서울 강남구 강남대로 396', lat: 37.4979, lng: 127.0276 },
    { keys: ['역삼역', '역삼'], name: '역삼역 2호선', address: '서울 강남구 테헤란로 156', lat: 37.5006, lng: 127.0364 },
    { keys: ['선릉역', '선릉'], name: '선릉역 2호선', address: '서울 강남구 테헤란로 340', lat: 37.5045, lng: 127.0490 },
    { keys: ['서초역', '서초'], name: '서초역 2호선', address: '서울 서초구 서초대로 233', lat: 37.4919, lng: 127.0076 },
    { keys: ['판교역', '판교'], name: '판교역 신분당선', address: '경기 성남시 분당구 판교역로 160', lat: 37.3948, lng: 127.1112 },
    { keys: ['중앙로역대전1호선'], name: '중앙로역 대전 1호선', address: '대전 중구 중앙로 지하 145', lat: 36.3288, lng: 127.4259 },
    { keys: ['중앙로역대구1호선'], name: '중앙로역 대구 1호선', address: '대구 중구 중앙대로 지하 424', lat: 35.8713, lng: 128.5940 }
  ];
  var AMBIGUOUS = { '중앙로': ['중앙로역 대전 1호선', '중앙로역 대구 1호선'], '중앙로역': ['중앙로역 대전 1호선', '중앙로역 대구 1호선'] };

  var METHOD_NAMES = { pickup: '포장', dine_in: '매장' };
  var METHOD_LONG = { pickup: '포장 (가져가기)', dine_in: '매장 (먹고 가기)' };
  var BADGE_NAMES = { new: '신메뉴', popular: '인기', recommended: '추천' };
  var CLOSED_TEXT = { hours: '영업시간이 아니에요', paused: '주문을 잠시 멈췄어요', preparing: '영업 준비 중이에요' };
  var RADIUS_M = 1500;
  var LINK_TTL_MS = 30 * 60 * 1000;

  function norm(text) { return String(text || '').toLowerCase().replace(/\s+/g, ''); }
  function won(n) { return Number(n).toLocaleString('ko-KR') + '원'; }
  /** 받침에 맞는 조사를 붙인다. 한글로 끝나지 않으면 둘 다 적는다. josa('사이즈', '을', '를') → '사이즈를' */
  function josa(word, withFinal, without) {
    var code = String(word).charCodeAt(String(word).length - 1);
    if (code < 0xAC00 || code > 0xD7A3) return word + withFinal + '(' + without + ')';
    return word + ((code - 0xAC00) % 28 ? withFinal : without);
  }
  function storeById(id) { return STORES.filter(function (s) { return s.id === id; })[0] || null; }
  function itemById(id) { return ITEMS.filter(function (i) { return i.id === id; })[0] || null; }
  function itemsOf(storeId) { return ITEMS.filter(function (i) { return i.store === storeId; }); }
  function meters(lat1, lng1, lat2, lng2) {
    var rad = Math.PI / 180, dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }
  function distText(m) { return m < 1000 ? m + 'm' : (Math.round(m / 100) / 10) + 'km'; }

  /** 지역 이름을 좌표로. 서버의 place.status 와 같은 세 가지로 답한다. */
  function resolvePlace(text) {
    var key = norm(text);
    if (!key) return null;
    if (AMBIGUOUS[key]) {
      return { status: 'AMBIGUOUS', candidates: AMBIGUOUS[key].map(function (name) {
        var p = PLACES.filter(function (x) { return x.name === name; })[0];
        return { name: p.name, address: p.address, place: p.name };
      }) };
    }
    var found = PLACES.filter(function (p) { return norm(p.name) === key || p.keys.indexOf(key) >= 0; })[0];
    return found ? { status: 'FOUND', name: found.name, address: found.address, lat: found.lat, lng: found.lng } : { status: 'NOT_FOUND' };
  }

  function activeMethods(store) {
    if (store.closed) return [];
    return store.methods.filter(function (m) { return store.paused.indexOf(m) < 0; });
  }
  function orderable(store) { return activeMethods(store).length > 0; }

  /** 매장명 찾기. 주문 불가 매장도 싣되 뒤로 보낸다. 지역이 있으면 가까운 순이다. */
  function searchStores(q, place) {
    var key = norm(q);
    var rows = STORES.filter(function (s) { return !key || norm(s.name).indexOf(key) >= 0; }).map(function (s) {
      return { store: s, dist: place ? meters(place.lat, place.lng, s.lat, s.lng) : null };
    });
    rows.sort(function (a, b) {
      var oa = orderable(a.store) ? 0 : 1, ob = orderable(b.store) ? 0 : 1;
      if (oa !== ob) return oa - ob;
      if (a.dist !== null && b.dist !== null) return a.dist - b.dist;
      return a.store.name.localeCompare(b.store.name, 'ko');
    });
    return rows;
  }

  function matches(item, key) {
    if (!key) return false;
    if (norm(item.name).indexOf(key) >= 0) return true;
    return item.syn.some(function (s) { return norm(s) === key; });
  }

  /** 메뉴명 찾기. 지금 주문을 받는 매장만, 매장이 지금 받는 방식의 가격만, 매장마다 3개까지. */
  function searchItems(q, place, radius) {
    var key = norm(q), cards = [];
    STORES.forEach(function (s) {
      var methods = activeMethods(s);
      if (!methods.length) return;
      var dist = meters(place.lat, place.lng, s.lat, s.lng);
      if (dist > radius) return;
      itemsOf(s.id).filter(function (i) { return !i.soldout && matches(i, key); }).slice(0, 3).forEach(function (i) {
        var prices = {};
        methods.forEach(function (m) { if (i.prices[m] !== undefined) prices[m] = i.prices[m]; });
        if (Object.keys(prices).length) cards.push({ store: s, item: i, dist: dist, prices: prices });
      });
    });
    cards.sort(function (a, b) { return a.dist - b.dist; });
    return cards;
  }

  function optionOf(group, id) { return group.options.filter(function (o) { return o.id === id; })[0] || null; }
  function groupOf(item, id) { return item.groups.filter(function (g) { return g.id === id; })[0] || null; }
  /** line = { i: 메뉴, q: 수량, o: { 그룹: [옵션, ...] } } */
  function unitPrice(line, method) {
    var item = itemById(line.i);
    var price = item.prices[method] || 0;
    item.groups.forEach(function (g) {
      ((line.o || {})[g.id] || []).forEach(function (oid) { var o = optionOf(g, oid); if (o) price += o.price; });
    });
    return price;
  }
  function lineAmount(line, method) { return unitPrice(line, method) * line.q; }
  function optionLines(line) {
    var item = itemById(line.i), out = [];
    item.groups.forEach(function (g) {
      var names = ((line.o || {})[g.id] || []).map(function (oid) { var o = optionOf(g, oid); return o ? o.name + (o.price ? ' (+' + won(o.price) + ')' : '') : ''; }).filter(Boolean);
      if (names.length) out.push(g.name + ': ' + names.join(', '));
    });
    return out;
  }
  function optionNames(line) {
    var item = itemById(line.i), out = [];
    item.groups.forEach(function (g) { ((line.o || {})[g.id] || []).forEach(function (oid) { var o = optionOf(g, oid); if (o) out.push(o.name); }); });
    return out;
  }
  function sameLine(a, b) { return a.i === b.i && JSON.stringify(a.o || {}) === JSON.stringify(b.o || {}); }
  function count(lines) { return lines.reduce(function (n, l) { return n + l.q; }, 0); }
  function amount(lines, method) { return lines.reduce(function (n, l) { return n + lineAmount(l, method); }, 0); }
  function packFee(store, method) { return method === 'pickup' ? store.packFee : 0; }

  /** 주문서를 만들 수 있는지 본다. 서버의 created:false 와 같은 모양의 까닭 목록을 준다. */
  function checkOrder(store, method, lines) {
    var reasons = [];
    if (activeMethods(store).indexOf(method) < 0) {
      reasons.push({ message: josa(store.name, '은', '는') + ' 지금 ' + METHOD_NAMES[method] + ' 주문을 받지 않습니다.' });
    }
    lines.forEach(function (l) {
      var item = itemById(l.i);
      if (!item || item.soldout || item.failAtOrder || item.prices[method] === undefined) {
        reasons.push({ itemId: l.i, message: josa(item ? item.name : '이 메뉴', '은', '는') + ' 지금 주문할 수 없습니다.' });
      }
    });
    return reasons;
  }

  // 주문서 값을 주소에 싣는다. 서버가 없어서 링크 하나로 다른 기기에서도 같은 주문서가 열리게 하려는 것이다.
  function b64(text) { return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(code) { return decodeURIComponent(escape(atob(code.replace(/-/g, '+').replace(/_/g, '/')))); }
  function encodeOrder(order) { return b64(JSON.stringify(order)); }
  function decodeOrder(code) {
    try {
      var o = JSON.parse(unb64(code));
      var store = storeById(o.s);
      if (!store || !o.id || !o.t || !Array.isArray(o.c) || !o.c.length || !METHOD_NAMES[o.m]) return null;
      if (!o.c.every(function (l) { return itemById(l.i) && itemById(l.i).store === o.s && l.q > 0; })) return null;
      return o;
    } catch (e) { return null; }
  }

  root.CData = {
    STORES: STORES, ITEMS: ITEMS, PAY_NAMES: PAY_NAMES, METHOD_NAMES: METHOD_NAMES, METHOD_LONG: METHOD_LONG, BADGE_NAMES: BADGE_NAMES,
    CLOSED_TEXT: CLOSED_TEXT, RADIUS_M: RADIUS_M, LINK_TTL_MS: LINK_TTL_MS,
    norm: norm, won: won, josa: josa, storeById: storeById, itemById: itemById, itemsOf: itemsOf, distText: distText, resolvePlace: resolvePlace,
    activeMethods: activeMethods, orderable: orderable, searchStores: searchStores, searchItems: searchItems,
    optionOf: optionOf, groupOf: groupOf, unitPrice: unitPrice, lineAmount: lineAmount, optionLines: optionLines, optionNames: optionNames,
    sameLine: sameLine, count: count, amount: amount, packFee: packFee, checkOrder: checkOrder, encodeOrder: encodeOrder, decodeOrder: decodeOrder
  };
})(window);
