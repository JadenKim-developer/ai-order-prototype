/* AI 주문 화면 비교 시험: 시안 A·B 와 안내 페이지가 같이 쓰는 데이터와 함수. 매장·메뉴·가격은 시험용 가짜다. */
/* 공개 주소에 올리는 파일이라 매장 이름도 실제 브랜드가 아닌 지어낸 이름을 쓴다. */
(function (root) {
  'use strict';

  var SIZE = { id: 'size', name: '사이즈', required: true, options: [
    { id: 'R', name: '레귤러', price: 0 },
    { id: 'L', name: '라지', price: 500 }
  ] };
  var SHOT = { id: 'shot', name: '샷 추가', required: false, options: [
    { id: '1', name: '1샷', price: 500 },
    { id: '2', name: '2샷', price: 1000 }
  ] };
  var TOPPING = { id: 'top', name: '토핑', required: false, options: [
    { id: 'W', name: '휘핑크림', price: 500 }
  ] };

  // 매장 좌표는 강남역에서 도보 3분·5분·9분이 되게 잡은 시험용 값이다.
  // accept: 'manual' 은 결제 뒤 매장이 수락해야 주문이 확정되고, 'auto' 는 결제하면 바로 접수된다. prep 은 준비 시간(분).
  // pay: 이 매장에서 되는 결제수단. C 카드, K 카카오페이. 매장마다 다르다.
  var STORES = [
    { id: 1, name: '샘플와플 강남점', brand: '샘플와플', addr: '서울 강남구 강남대로 (시험용 주소)', tel: '02-0000-0001', hours: '09:00~21:00', open: true, accept: 'manual', prep: 10, pay: ['C', 'K'], packFee: 300, lat: 37.49866, lng: 127.03008 },
    { id: 2, name: '샘플커피 강남역점', brand: '샘플커피', addr: '서울 강남구 테헤란로 (시험용 주소)', tel: '02-0000-0002', hours: '07:00~22:00', open: true, accept: 'auto', prep: 5, pay: ['C'], packFee: 0, lat: 37.49918, lng: 127.03178 },
    { id: 3, name: '샘플커피 역삼점', brand: '샘플커피', addr: '서울 강남구 논현로 (시험용 주소)', tel: '02-0000-0003', hours: '08:00~20:00', open: false, accept: 'manual', prep: 5, pay: ['C'], packFee: 0, lat: 37.50022, lng: 127.03516 },
    { id: 4, name: '샘플와플 홍대점', brand: '샘플와플', addr: '서울 마포구 양화로 (시험용 주소)', tel: '02-0000-0004', hours: '10:00~22:00', open: true, accept: 'manual', prep: 10, pay: ['C', 'K'], packFee: 300, lat: 37.559, lng: 126.9272 }
  ];
  // 매장이 이 시간 안에 수락하지 않으면 주문은 자동으로 취소되고 환불된다.
  var ACCEPT_WAIT_MIN = 5;
  function acceptLabel(store) { return store.accept === 'auto' ? '바로 접수' : '매장 확인 후 접수'; }
  var PAY_NAMES = { C: '카드', K: '카카오페이' };
  function payName(code) { return PAY_NAMES[code] || ''; }
  function payText(store) { return store.pay.map(payName).join(', '); }

  // 글자로 받은 위치를 좌표로 바꾸는 표. 실제로는 역·동 이름 표나 주소 검색이 이 일을 한다.
  var PLACES = [
    { name: '강남역', keys: ['강남'], lat: 37.4979, lng: 127.0276 },
    { name: '역삼역', keys: ['역삼'], lat: 37.5006, lng: 127.0364 },
    { name: '홍대입구역', keys: ['홍대', '홍익'], lat: 37.5572, lng: 126.9245 }
  ];
  var RADIUS_M = 1500;
  var WALK_M_PER_MIN = 80;

  var ITEMS = [
    { id: 101, store: 1, name: '아이스 아메리카노', price: 4000, syn: ['아아'], groups: [SIZE, SHOT] },
    { id: 102, store: 1, name: '아메리카노', price: 3500, syn: ['뜨아'], groups: [SIZE, SHOT] },
    { id: 103, store: 1, name: '아이스 바닐라 라떼', price: 5000, syn: ['아바라'], groups: [SIZE, SHOT] },
    { id: 111, store: 1, name: '플레인 와플', price: 3000, syn: [], groups: [] },
    { id: 112, store: 1, name: '딸기 와플', price: 4500, syn: [], groups: [], soldout: true },
    { id: 113, store: 1, name: '초코 와플', price: 3800, syn: [], groups: [TOPPING] },
    { id: 201, store: 2, name: '아이스 아메리카노', price: 2000, syn: ['아아'], groups: [SHOT] },
    { id: 202, store: 2, name: '아이스 바닐라 라떼', price: 3500, syn: ['아바라'], groups: [SHOT] },
    { id: 203, store: 2, name: '사라다빵', price: 3500, syn: [], groups: [] },
    { id: 301, store: 3, name: '아이스 아메리카노', price: 2000, syn: ['아아'], groups: [SHOT] },
    { id: 302, store: 3, name: '사라다빵', price: 3500, syn: [], groups: [] },
    { id: 401, store: 4, name: '아이스 아메리카노', price: 4000, syn: ['아아'], groups: [SIZE, SHOT] },
    { id: 411, store: 4, name: '플레인 와플', price: 3000, syn: [], groups: [] }
  ];

  function storeById(id) { return STORES.filter(function (s) { return s.id === Number(id); })[0] || null; }
  function itemById(id) { return ITEMS.filter(function (i) { return i.id === Number(id); })[0] || null; }
  function itemsOf(storeId) { return ITEMS.filter(function (i) { return i.store === Number(storeId); }); }
  function won(n) { return Number(n).toLocaleString('ko-KR') + '원'; }

  // 검색에 쓰는 글자만 남긴다. 아이스·ICE·iced, 핫·hot·따뜻한 은 같은 말로 본다.
  function norm(text) {
    return String(text || '').toLowerCase()
      .replace(/iced|ice|아이스/g, '아이스')
      .replace(/hot|핫|따뜻한/g, '핫')
      .replace(/[^0-9a-z가-힣ㄱ-ㅎ]/g, '');
  }

  // 두 좌표 사이 거리(미터). 게이트웨이 매장 검색과 같은 구면 근사다.
  function meters(lat1, lng1, lat2, lng2) {
    var rad = Math.PI / 180, h1 = (lat2 - lat1) * rad / 2, h2 = (lng2 - lng1) * rad / 2;
    var a = Math.sin(h1) * Math.sin(h1) + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(h2) * Math.sin(h2);
    return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function point(lat, lng, label) {
    var la = Number(lat), lo = Number(lng);
    if (String(lat).trim() === '' || String(lng).trim() === '' || !isFinite(la) || !isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180) {
      return { ok: false, reason: 'badcoord' };
    }
    return { ok: true, lat: la, lng: lo, label: label || '좌표 ' + la.toFixed(5) + ', ' + lo.toFixed(5) };
  }

  // 찾을 기준 위치를 정한다. 좌표 값(lat, lng)이 있으면 그것을 쓰고, 없으면 위치 칸의 글자를 본다.
  // 위치 칸에는 "강남역" 같은 이름이나 "37.4979, 127.0276" 같은 좌표를 쓸 수 있다.
  function locate(near, lat, lng) {
    lat = String(lat == null ? '' : lat).trim();
    lng = String(lng == null ? '' : lng).trim();
    near = String(near == null ? '' : near).trim();
    if (lat || lng) return point(lat, lng);
    if (!near) return { ok: false, reason: 'none' };
    var typed = /^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/.exec(near);
    if (typed) return point(typed[1], typed[2]);
    var n = norm(near);
    for (var k = 0; k < PLACES.length; k++) {
      var place = PLACES[k];
      if (place.keys.some(function (key) { return n.indexOf(key) >= 0; })) return point(place.lat, place.lng, place.name);
    }
    return { ok: false, reason: 'unknown' };
  }

  // 이름이 같으면 100, 유사어 90, 앞부분 80, 포함 60. 문서의 메뉴 검색 규칙을 줄인 것이다.
  function score(item, q) {
    var n = norm(q), title = norm(item.name);
    if (!n) return 0;
    if (title === n) return 100;
    if (item.syn.map(norm).indexOf(n) >= 0) return 90;
    if (title.indexOf(n) === 0) return 80;
    if (title.indexOf(n) >= 0) return 60;
    return 0;
  }

  function byOpenThenNear(a, b) {
    return (b.store.open - a.store.open) || (a.meters - b.meters) || ((b.score || 0) - (a.score || 0));
  }
  // 기준 위치에서 반경 안에 있는 매장과 거리.
  function nearby(where) {
    var rows = [];
    STORES.forEach(function (store) {
      var m = meters(where.lat, where.lng, store.lat, store.lng);
      if (m <= RADIUS_M) rows.push({ store: store, meters: Math.round(m / 10) * 10, minutes: Math.max(1, Math.round(m / WALK_M_PER_MIN)) });
    });
    return rows;
  }

  // 반경 안에서 상품을 파는 매장. 영업 중인 매장이 먼저, 그다음 가까운 순.
  function searchItems(q, where) {
    var rows = [];
    nearby(where).forEach(function (near) {
      itemsOf(near.store.id).forEach(function (item) {
        var s = score(item, q);
        if (s > 0) rows.push({ store: near.store, item: item, score: s, meters: near.meters, minutes: near.minutes });
      });
    });
    return rows.sort(byOpenThenNear);
  }

  function searchStores(q, where) {
    var n = norm(q);
    return nearby(where).filter(function (near) {
      var store = near.store;
      return !n || norm(store.name).indexOf(n) >= 0 || norm(store.brand).indexOf(n) >= 0 || norm(store.addr).indexOf(n) >= 0;
    }).sort(byOpenThenNear);
  }

  // 장바구니 한 줄: { i: 상품 번호, o: { 옵션 그룹: 옵션 }, q: 수량 }
  function optionOf(group, id) { return group.options.filter(function (o) { return o.id === id; })[0] || null; }
  function unitPrice(line) {
    var item = itemById(line.i), price = item.price;
    item.groups.forEach(function (g) { var o = optionOf(g, (line.o || {})[g.id]); if (o) price += o.price; });
    return price;
  }
  function lineAmount(line) { return unitPrice(line) * line.q; }
  function optionText(line) {
    var item = itemById(line.i), parts = [];
    item.groups.forEach(function (g) {
      var o = optionOf(g, (line.o || {})[g.id]);
      if (o) parts.push(o.name + (o.price ? ' +' + won(o.price) : ''));
    });
    return parts.join(', ');
  }
  function sameLine(a, b) {
    if (a.i !== b.i) return false;
    return itemById(a.i).groups.every(function (g) { return ((a.o || {})[g.id] || '') === ((b.o || {})[g.id] || ''); });
  }
  function addLine(cart, line) {
    for (var k = 0; k < cart.length; k++) {
      if (sameLine(cart[k], line)) { cart[k].q += line.q; return cart; }
    }
    cart.push(line);
    return cart;
  }
  function cartCount(cart) { return cart.reduce(function (n, l) { return n + l.q; }, 0); }
  function cartAmount(cart) { return cart.reduce(function (n, l) { return n + lineAmount(l); }, 0); }
  function packFee(storeId, method) { var s = storeById(storeId); return method === 'P' && s ? s.packFee : 0; }

  // 주문서 주소에 싣는 짧은 코드. 서버가 없어서 주문 내용과 시험 기록을 주소에 담는다.
  // 예: B1P_101.L-.2_yK_n9_t64_pSFC_amb3k2 (주소에서 바뀌지 않는 글자만 쓴다). y 는 미리 정한 결제수단이고 없을 수 있다.
  function encodeOrder(o) {
    var lines = o.c.map(function (line) {
      var item = itemById(line.i);
      var opts = item.groups.map(function (g) { return (line.o || {})[g.id] || '-'; }).join('');
      return line.i + '.' + opts + '.' + line.q;
    });
    return [o.v + o.st + o.m].concat(lines, o.pay ? ['y' + o.pay] : [], ['n' + o.n, 't' + o.sec, 'p' + o.path, 'a' + o.at.toString(36)]).join('_');
  }
  function decodeOrder(code) {
    var parts = String(code || '').split('_');
    var head = /^([AB])(\d+)([PS])$/.exec(parts[0] || '');
    if (!head || !storeById(head[2])) return null;
    var o = { v: head[1], st: Number(head[2]), m: head[3], c: [], pay: '', n: 0, sec: 0, path: '', at: 0 };
    for (var k = 1; k < parts.length; k++) {
      var part = parts[k], line = /^(\d+)\.([^.]*)\.(\d+)$/.exec(part);
      if (line) {
        var item = itemById(line[1]);
        if (!item || item.store !== o.st) return null;
        var chosen = {};
        item.groups.forEach(function (g, idx) {
          var id = line[2].charAt(idx);
          if (id && id !== '-' && optionOf(g, id)) chosen[g.id] = id;
        });
        o.c.push({ i: item.id, o: chosen, q: Number(line[3]) });
      } else if (part.charAt(0) === 'y') {
        // 그 매장에서 되는 결제수단만 받는다.
        if (storeById(o.st).pay.indexOf(part.slice(1)) >= 0) o.pay = part.slice(1);
      } else if (part.charAt(0) === 'n') o.n = Number(part.slice(1)) || 0;
      else if (part.charAt(0) === 't') o.sec = Number(part.slice(1)) || 0;
      else if (part.charAt(0) === 'p') o.path = part.slice(1);
      else if (part.charAt(0) === 'a') o.at = parseInt(part.slice(1), 36) || 0;
    }
    return o.c.length ? o : null;
  }

  root.ProtoData = {
    STORES: STORES, ITEMS: ITEMS, storeById: storeById, itemById: itemById, itemsOf: itemsOf, won: won,
    RADIUS_M: RADIUS_M, ACCEPT_WAIT_MIN: ACCEPT_WAIT_MIN, acceptLabel: acceptLabel, payName: payName, payText: payText,
    locate: locate, searchItems: searchItems, searchStores: searchStores,
    unitPrice: unitPrice, lineAmount: lineAmount, optionText: optionText, sameLine: sameLine, addLine: addLine,
    cartCount: cartCount, cartAmount: cartAmount, packFee: packFee,
    encodeOrder: encodeOrder, decodeOrder: decodeOrder
  };
})(window);
