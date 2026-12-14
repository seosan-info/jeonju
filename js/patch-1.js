/* 전주시 적용 패치 ① — index.html 인라인 스크립트에서 그대로 분리 */
/* 전주시 적용 패치 — 긴 상호가 카드 밖으로 넘치지 않게 줄바꿈 허용 */
(function(){
  const st = document.createElement('style');
  st.textContent = '.card-id h3,.card h3,.brlist .bn,.nstop-hub,.tlist h3{overflow-wrap:anywhere;word-break:break-word}'
    + '.subrow button .lbl{white-space:normal;line-height:1.2}';
  document.head.appendChild(st);
})();

/* ═══════════════════════════════════════════════════════════════
   전주시 적용 패치 — ① hx 파서 보강 ② 구(완산·덕진) 서브필터
   ③ 시내버스 노선표·터미널·KTX 화면 ④ 긴 목록 80개 단위 더 보기
   ═══════════════════════════════════════════════════════════════ */
/* ① hx 표기 확장: '1-2,4-5 08:30-17:30', '0,6 10:00-20:00', '6-7 09:00-18:00'(7=일) 모두 처리 */
hxParse = function(hx){
  if (!hx) return null;
  if (hx === 'always') return 'always';
  const out = [];
  String(hx).split(';').forEach(part => {
    const m = part.trim().match(/^([0-7][0-7,\-\s]*?)\s+(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
    if (!m) return;
    const days = [];
    m[1].split(',').forEach(tok => {
      tok = tok.trim(); if (!tok) return;
      if (tok.indexOf('-') > -1){
        const a = Number(tok.split('-')[0]) % 7, b = Number(tok.split('-')[1]) % 7;
        for (let i = 0; i < 7; i++){ const d = (a + i) % 7; days.push(d); if (d === b) break; }
      } else days.push(Number(tok) % 7);
    });
    const s = (+m[2]) * 60 + (+m[3]), e = (+m[4]) * 60 + (+m[5]);
    if (days.length) out.push({ days: [...new Set(days)], s, e });
  });
  return out.length ? out : null;
};

/* ② 구(완산구·덕진구) 서브필터 — 병의원·약국 탭 상단에 한 줄 추가 */
const _inSubPrev = inSub;
inSub = function(o, tier, sub){
  if (sub === 'gu-wansan') return o.gu === '완산구';
  if (sub === 'gu-deokjin') return o.gu === '덕진구';
  return _inSubPrev(o, tier, sub);
};
function districtCount(gu){
  return ALL.filter(o => (o.cat === 'clinic' || o.cat === 'pharm') && o.gu === gu).length;
}
function addDistrictRow(){
  if (state.tier !== 'clinic') return;
  const box = document.getElementById('subs');
  if (!box || box.querySelector('[data-sub^="gu-"]')) return;
  const row = document.createElement('div');
  row.className = 'subrow dongrow';
  row.innerHTML = [
    ['gu-wansan', '완산구', districtCount('완산구')],
    ['gu-deokjin', '덕진구', districtCount('덕진구')]
  ].sort((a, b) => b[2] - a[2]).map(([id, label, n]) =>
    `<button type="button" data-sub="${id}" aria-selected="${state.sub === id}" aria-pressed="${state.sub === id}"><span class="lbl">${label}</span><span class="n">${n}</span></button>`
  ).join('');
  box.appendChild(row);
}
const _renderSubs2 = renderSubs;
renderSubs = function(){ _renderSubs2(); addDistrictRow(); };

/* ①-1 kids 지도 링크가 비어 있으면 네이버지도로 대체 */
DATA.kids.forEach(k => { if (!k.kakao) k.kakao = k.naver || ''; });

/* ②-1 노선번호에 '-'가 섞이면(예: 3-1) 노선도 버튼을 만들지 않는다(다른 노선으로 잘못 연결됨) */
const _routeBtn0 = routeBtn;
routeBtn = function(no){
  if (!/^\d+$/.test(String(no || ''))) return '<span class="rtna">—</span>';
  return _routeBtn0(no);
};

/* ③ 버스 탭 — 시내버스 노선표(첫차·막차·노선도) · 터미널 · KTX */
const JJ_ROUTES = (BUS.routes || []).slice();
function jjRouteStops(r){ return (r.cs || []).reduce((a, c) => a + (c.stops || []).length, 0); }
function jjRouteRows(){
  return JJ_ROUTES.map(r => {
    const f = r.from || (r.cs[0] && r.cs[0].f) || '', t = r.to || (r.cs[0] && r.cs[0].t) || '';
    return `<tr><td class="xt0"><b>${r.no}</b></td>`
      + `<td class="xc">${f}${t ? ' → ' + t : ''}<span class="xvia">${r.type || '시내버스'}${jjRouteStops(r) ? ' · 정류장 ' + jjRouteStops(r) + '곳' : ''}</span></td>`
      + `<td class="xt0">${r.first || '—'}</td><td class="xt0">${r.last || '—'}</td>`
      + `<td class="xc">${routeBtn(r.no)}</td></tr>`;
  }).join('');
}
busCount = function(sub){
  if (sub === 'inter') return (typeof TERM2 !== 'undefined' ? TERM2.reduce((a, t) => a + t.rows.length, 0) : 0);
  return JJ_ROUTES.length;
};
renderCity = function(){
  el.count.innerHTML = '';
  const n = JJ_ROUTES.length;
  el.list.innerHTML = nsShell()
    + busCard('전주 시내버스 노선 첫차·막차', n + '개 노선',
        `<div class="xtables"><div class="xtbox">
           <p class="xthead"><span class="xdir go">전체</span><span class="xpath">노선 · 기점 → 종점 · 첫차 / 막차</span><span class="tcnt">${n}개 노선</span></p>
           <table class="xtab ct"><thead><tr><th>노선</th><th>기점 → 종점</th><th>첫차</th><th>막차</th><th>지도</th></tr></thead>
             <tbody>${jjRouteRows()}</tbody></table>
         </div></div>
         <p class="bnote">첫차·막차는 국가대중교통정보센터(TAGO) 전주시(35010) 노선 정보 기준입니다. 노선도를 누르면 정류장 순서와 위치, 지금 운행 중인 버스 위치를 볼 수 있어요.</p>`);
  nstopBind();
};
function term2Card(t){
  const rows = t.rows.map(r => `<tr>
      <td class="xc"><b>${r.dest}</b><span class="xvia">${r.kind}${r.note ? ' · ' + r.note : ''}</span></td>
      <td class="xt0">${r.n || ''}</td><td class="xt0">${r.first || ''}</td><td class="xt0">${r.last || ''}</td>
      <td class="xt0">${r.fare || ''}</td></tr>`).join('');
  return `<section class="xcard acc" data-open="false">
    <button class="acc-h" type="button" aria-expanded="false"><span class="xh2" role="heading" aria-level="2">${t.name}</span>
      <span class="xbadge">${t.rows.length}개 노선</span><span class="tg" aria-hidden="true">▾</span></button>
    <div class="acc-b">
      <p class="bnote">${t.addr}${t.tel ? ' · ' + t.tel : ''}</p>
      <div class="xtables"><div class="xtbox">
        <table class="xtab ct"><thead><tr><th>행선지</th><th>운행</th><th>첫차</th><th>막차</th><th>요금</th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div></div>
      ${t.note ? `<p class="bnote">${t.note}</p>` : ''}
      <div class="acts"><a class="btn solid" href="${t.book}" target="_blank" rel="noopener">${svg('link')}${t.bookLabel || '공식 예매·시간표'}</a></div>
    </div>
  </section>`;
}
function trainCard(){
  if (typeof TRAIN2 === 'undefined' || !TRAIN2.rows) return '';
  const rows = TRAIN2.rows.map(r => `<tr><td class="xt0">${r.t}</td><td class="xc"><b>${r.grade}</b> ${r.no || ''}<span class="xvia">${r.to}</span></td><td class="xt0">${r.arr || ''}</td><td class="xt0">${r.dur || ''}</td><td class="xt0">${r.fare || ''}</td></tr>`).join('');
  return `<section class="xcard acc" data-open="false">
    <button class="acc-h" type="button" aria-expanded="false"><span class="xh2" role="heading" aria-level="2">${TRAIN2.name}</span>
      <span class="xbadge">${TRAIN2.rows.length}편</span><span class="tg" aria-hidden="true">▾</span></button>
    <div class="acc-b">
      <p class="bnote">${TRAIN2.addr}${TRAIN2.note ? ' · ' + TRAIN2.note : ''}</p>
      <div class="xtables"><div class="xtbox">
        <table class="xtab ct"><thead><tr><th>출발</th><th>열차 · 행선</th><th>도착</th><th>소요</th><th>운임</th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div></div>
      <div class="acts"><a class="btn solid" href="${TRAIN2.link}" target="_blank" rel="noopener">${svg('link')}코레일 예매</a></div>
    </div>
  </section>`;
}
renderInter = function(){
  nstopStop();
  el.count.innerHTML = '';
  el.list.innerHTML = (typeof TERM2 !== 'undefined' ? TERM2.map(term2Card).join('') : '') + trainCard();
};

/* ④ 긴 목록은 80개 단위로 나눠 그린다 */
const JJ_PAGE = 80;
let jjLimit = JJ_PAGE, jjSig = '';
const _renderPlaces0 = renderPlaces;
renderPlaces = function(){
  const q = norm(state.q);
  if (state.pos){ _renderPlaces0(); return; }
  const sig = state.tier + '|' + state.sub + '|' + state.kt + '|' + q;
  if (sig !== jjSig){ jjSig = sig; jjLimit = JJ_PAGE; }
  const t = TIER_MAP[state.tier];
  const subLabel = state.sub === 'all' ? '' : (t.subs.find(x => x[0] === state.sub) || [])[1]
    || ({ 'gu-wansan': '완산구', 'gu-deokjin': '덕진구', opennow: '🟢 지금 문 연 곳' }[state.sub] || '');
  const where = state.tier === 'all' ? '' : `<span class="where">${t.label}${subLabel ? ' · ' + (state.tier === 'kids' ? (KID_BAND_MAP[state.sub] || subLabel) : subLabel) : ''}${(state.tier === 'kids' && state.kt !== 'all') ? ' · <span class="ktlb">' + (KID_TYPE_MAP[state.kt] || '') + '</span>' : ''}</span> `;
  const parts = []; let total = 0, shown = 0, budget = jjLimit;
  BLOCKS[state.tier].forEach(key => {
    const items = blockItems(key, state.tier, q);
    if (!items.length) return;
    total += items.length;
    const slice = items.slice(0, Math.max(0, budget));
    budget -= slice.length;
    if (!slice.length) return;
    shown += slice.length;
    const fn = (key === '1h' || key === '2h' || key === '3h') ? kidCard : placeCard;
    parts.push(grpHead(key, items) + `<div class="grid">${slice.map(fn).join('')}</div>`);
  });
  el.count.innerHTML = `${where}<b>${total}</b>곳${q ? '이 검색되었습니다' : '을 정리했습니다'}`
    + (total > shown ? ` <span class="upd">${shown}곳 표시 중</span>` : '');
  if (!total){
    el.list.innerHTML = `<div class="empty">${svg('none')}<p>조건에 맞는 곳이 없습니다. 다른 검색어나 분류를 골라 보세요.</p></div>`;
    return;
  }
  if (total > shown){
    parts.push(`<button class="brmore jjmore" type="button" id="jjmore">${total - shown}곳 더 보기</button>`);
  }
  el.list.innerHTML = parts.join('');
  const mb = document.getElementById('jjmore');
  if (mb) mb.addEventListener('click', () => { jjLimit += JJ_PAGE; renderPlaces(); });
};

/* 패치 적용 뒤 첫 화면을 새 렌더러로 다시 그린다(80개 단위·구 필터 반영) */
window.__jjauto = (function(){ try { renderTabs(); renderSubs(); render(); return 'ok'; } catch(e){ return 'ERR: ' + (e && e.message); } })();

/* [subscroll] 서브 칩을 다시 그려도 가로 스크롤이 왼쪽으로 돌아가지 않게 (2026-12-10) */
(function(){
  try{
    if (typeof renderSubs !== 'function' || !el || !el.subs) return;
    var _renderSubsScroll = renderSubs;
    renderSubs = function(){
      var box = el.subs, tier = state.tier, i;
      var prev = [], rows = box.children;
      for (i = 0; i < rows.length; i++) prev.push({ cls: rows[i].className, x: rows[i].scrollLeft });
      var sameTier = box.__subTier === tier;
      _renderSubsScroll.apply(this, arguments);
      if (sameTier){
        rows = box.children;
        for (i = 0; i < rows.length; i++){
          var r = rows[i], p = prev[i];
          if (!p || p.cls !== r.className || !p.x) continue;
          var snap = r.style.scrollSnapType;
          r.style.scrollSnapType = 'none';
          r.scrollLeft = p.x;
          void r.offsetWidth;
          (function(row, s){ requestAnimationFrame(function(){ row.style.scrollSnapType = s; }); })(r, snap);
        }
      }
      box.__subTier = tier;
    };
  }catch(e){}
})();
