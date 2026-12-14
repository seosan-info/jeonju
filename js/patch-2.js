/* 전주시 적용 패치 ② — index.html 인라인 스크립트에서 그대로 분리 */
/* 카드 슬림화 + 설명 2줄 접기 · 더보기 토글 — 2026-12-11
   병의원·약국·마트·운동·놀이터·나들이·축제 카드 공통:
   1) '● 지금 영업중' 배지를 이름 오른쪽(☆ 왼쪽)으로 옮긴다
   2) 진료과목(취급 품목·종목 포함) 분류 줄은 지운다 (상단 칩과 중복)
   3) 주소는 동/읍/면 이름만 보여 준다 (원본 데이터·검색은 그대로)
   4) 진료·영업·운영 시간, 시설 안내, 축제 시간·관람·차량은 '더보기' 안으로
   5) 전화 줄은 하단 전화 버튼과 중복이므로 지운다
   6) 설명에 이미 시간이 적힌 카드는 시간 줄을 겹쳐 보여 주지 않는다
   렌더 결과(DOM)만 다듬고 데이터 객체는 건드리지 않는다. */
(function(){
  try{
    if (window.__slimCards) return;
    window.__slimCards = 1;
    if (typeof render !== 'function') return;

    var HOUR = { '진료': 1, '영업': 1, '운영': 1, '이용': 1 };   /* 시간 안내 줄 → 더보기 */
    var HIDE = { '시간': 1, '관람': 1, '차량': 1 };              /* 축제·공연 부가 줄 → 더보기 */

    /* 주소에서 동/읍/면(없으면 리·구·시/군)만 뽑는다.
       괄호 안(법정동)을 먼저 보고, 없으면 도로명 주소 안에서 찾는다. */
    function pickLoc(s){
      var toks = String(s || '').split(/[\s,]+/), dong = '', li = '', gu = '', si = '', i, t;
      for (i = 0; i < toks.length; i++){
        t = toks[i].replace(/[^가-힣0-9]/g, '');
        if (!t || t.length > 7) continue;
        if (!dong && /(동|읍|면)$/.test(t)) dong = t;
        else if (!li && /리$/.test(t)) li = t;
        else if (!gu && /구$/.test(t)) gu = t;
        else if (!si && /(시|군)$/.test(t)) si = t;
      }
      return { dong: dong, li: li, gu: gu, si: si };
    }
    function shortLoc(txt){
      if (!txt) return '';
      var s = String(txt);
      var par = s.match(/\(([^)]*)\)/);
      if (par){
        var p1 = pickLoc(par[1]);
        var inPar = p1.dong || p1.li || p1.gu;
        if (inPar) return inPar;
      }
      var p2 = pickLoc(s.replace(/\([^)]*\)/g, ' '));
      return p2.dong || p2.li || p2.gu || p2.si;
    }
    function txtOf(el){ return el ? (el.textContent || '').trim() : ''; }
    function hasTime(txt){
      return /\d{1,2}\s*:\s*\d{2}\s*[~∼\-–]\s*\d{1,2}\s*:\s*\d{2}/.test(txt)
          || /\d{1,2}\s*:\s*\d{2}\s*(까지|부터)/.test(txt);
    }
    function rowsOf(dl){
      var out = [], kids = dl.children, i;
      for (i = 0; i < kids.length; i++) if (kids[i].tagName === 'DIV') out.push(kids[i]);
      return out;
    }

    /* ── 1단계: 카드 내용 다듬기 (DOM 쓰기만) ── */
    function slimCard(card, pending){
      if (!card || card.getAttribute('data-slim') === '1') return;
      card.setAttribute('data-slim', '1');
      var i, j, el, row, dt, dd, lab, descs, dtext = '';

      descs = card.querySelectorAll('p.desc');
      for (i = 0; i < descs.length; i++) dtext += ' ' + txtOf(descs[i]);

      /* 설명 끝에 붙은 '문의 041-000-0000'은 하단 전화 버튼과 중복 */
      if (card.querySelector('a[href^="tel:"]')){
        for (i = 0; i < descs.length; i++){
          var raw = descs[i].textContent;
          var fixed = raw.replace(/\s*(?:문의|전화)\s*0\d{1,2}-\d{3,4}-\d{4}\s*\.?\s*$/, '');
          if (fixed !== raw) descs[i].textContent = fixed;
        }
        dtext = '';
        for (i = 0; i < descs.length; i++) dtext += ' ' + txtOf(descs[i]);
      }

      /* 주소 줄은 지우고 동/읍/면 이름만 칩으로 옮긴다 (원본 데이터·검색은 그대로) */
      var ad = card.querySelector('.addr');
      var adSpan = ad ? ad.querySelector('span') : null;
      var loc = adSpan ? shortLoc(adSpan.textContent || '') : '';
      if (ad && ad.parentNode) ad.parentNode.removeChild(ad);

      var extra = document.createElement('div');
      extra.className = 'extra';
      var exdl = null;
      function pushRow(node){
        if (!exdl){ exdl = document.createElement('dl'); exdl.className = 'facts'; extra.appendChild(exdl); }
        exdl.appendChild(node);
      }

      /* 분류 메타 줄: 진료과목 등은 삭제, 시설 안내는 더보기로 */
      var specs = card.querySelectorAll('p.specs');
      for (i = specs.length - 1; i >= 0; i--){
        el = specs[i];
        lab = txtOf(el.querySelector('b'));
        if (lab === '시설') pushRow(el);
        else if (el.parentNode) el.parentNode.removeChild(el);
      }

      /* facts 줄 정리 */
      var keepRows = [];
      var dls = card.querySelectorAll('dl.facts');
      for (i = 0; i < dls.length; i++){
        var rows = rowsOf(dls[i]);
        for (j = 0; j < rows.length; j++){
          row = rows[j];
          if (!row.parentNode) continue;
          dt = row.querySelector('dt');
          dd = row.querySelector('dd');
          lab = txtOf(dt);
          if (lab === '전화'){
            if (card.querySelector('a[href^="tel:"]')) row.parentNode.removeChild(row);
            continue;
          }
          if (HOUR[lab]){
            row.parentNode.removeChild(row);
            var na = dd && dd.className && /\bna\b/.test(dd.className);
            if (!na && !hasTime(dtext)) keepRows.push(row);   /* '전화 문의' 같은 빈 줄·설명 중복 시간은 넣지 않는다 */
            continue;
          }
          if (HIDE[lab]){
            row.parentNode.removeChild(row);
            keepRows.push(row);
            continue;
          }
          if (lab === '장소' && dd){
            var jb = dd.querySelector('.jibun');
            if (jb && jb.parentNode) jb.parentNode.removeChild(jb);
            var chip = card.querySelector('.card-id .chip');
            var ct = chip ? chip.textContent : '';
            var parts = txtOf(dd).split('·'), all = parts.length > 0, k;
            for (k = 0; k < parts.length; k++){
              parts[k] = parts[k].trim();
              if (!parts[k] || ct.indexOf(parts[k]) < 0){ all = false; break; }
            }
            if (all) row.parentNode.removeChild(row);
          }
        }
      }
      for (i = 0; i < keepRows.length; i++) pushRow(keepRows[i]);
      /* 빈 facts 상자 정리 */
      var dls2 = card.querySelectorAll('dl.facts');
      for (i = 0; i < dls2.length; i++){
        if (dls2[i].closest('.extra')) continue;
        if (!dls2[i].querySelector('div') && dls2[i].parentNode) dls2[i].parentNode.removeChild(dls2[i]);
      }

      /* '약 12km'·'차 19분' 고정 배지 제거 (위치 기준 거리 칩만 남긴다) */
      var bs = card.querySelectorAll('.badge');
      for (i = bs.length - 1; i >= 0; i--){
        var btxt = txtOf(bs[i]);
        if ((/^약\s*[\d.]+\s*km$/.test(btxt) || /^(?:군내\s*·\s*)?차\s*\d+\s*분$/.test(btxt)) && bs[i].parentNode){
          bs[i].parentNode.removeChild(bs[i]);
          continue;
        }
        if (bs[i].classList.contains('time') && /분/.test(btxt) && bs[i].parentNode) bs[i].parentNode.removeChild(bs[i]);
      }

      /* 똑닥 정보 없음 배지 제거 */
      var mbs = card.querySelectorAll('.medb .mb');
      for (i = mbs.length - 1; i >= 0; i--){
        if (/똑닥\s*정보\s*없음/.test(txtOf(mbs[i])) && mbs[i].parentNode) mbs[i].parentNode.removeChild(mbs[i]);
      }
      var medb = card.querySelector('.medb');
      if (medb && !medb.children.length && medb.parentNode) medb.parentNode.removeChild(medb);

      /* 할인 카드의 지점 주소 줄: 전화번호·긴 주소 중복은 줄인다 */
      var br = card.querySelector('.braddr');
      if (br && card.querySelector('a[href^="tel:"]')){
        var seg = (br.textContent || '').split('·');
        var keepS = [];
        for (i = 0; i < seg.length; i++){
          var sv = seg[i].trim();
          if (!sv) continue;
          if (/^0\d{1,2}-\d{3,4}-\d{4}$/.test(sv)) continue;              /* 전화번호 중복 */
          if (i > 0){ var sl = shortLoc(sv); if (sl) sv = sl; }            /* 주소는 동 이름만 */
          keepS.push(sv);
        }
        if (keepS.length) br.textContent = keepS.join(' · ');
      }

      /* 할인 카드: 가까운 지점 요약줄과 하단 버튼줄(지점 목록에 이미 링크가 있음)은 들어낸다 */
      if (card.classList.contains('dcard')){
        var br0 = card.querySelector('.braddr');
        if (br0 && br0.parentNode) br0.parentNode.removeChild(br0);
        var acts0 = card.querySelector('.acts');
        if (acts0 && acts0.parentNode) acts0.parentNode.removeChild(acts0);
      }

      /* '● 지금 영업중' 배지를 이름 오른쪽으로 */
      var ob = card.querySelector('.badge.opennow');
      var idBox = card.querySelector('.card-id');
      if (ob && idBox){
        var h3 = idBox.querySelector('h3');
        if (h3){
          var crow = idBox.querySelector('.cid-row');
          if (!crow){
            crow = document.createElement('div'); crow.className = 'cid-row';
            h3.parentNode.insertBefore(crow, h3);
            crow.appendChild(h3);
          }
          ob.parentNode.removeChild(ob);
          crow.appendChild(ob);
        }
      }
      var bwrap = card.querySelector('.badges');
      if (bwrap && !bwrap.children.length && bwrap.parentNode) bwrap.parentNode.removeChild(bwrap);

      /* 분류 칩 옆에 동 이름 칩, 그 옆에 거리 칩을 같은 크기로 나란히 */
      if (idBox){
        var dchip = idBox.querySelector('.chip');
        var dlist = idBox.querySelectorAll('.distb');
        if (dchip || dlist.length || loc){
          var crow2 = document.createElement('div');
          crow2.className = 'chiprow';
          if (dchip) idBox.insertBefore(crow2, dchip); else if (dlist.length) idBox.insertBefore(crow2, dlist[0]); else idBox.appendChild(crow2);
          if (dchip) crow2.appendChild(dchip);
          if (loc){
            var lchip = document.createElement('span');
            lchip.className = 'chip';
            lchip.innerHTML = '\u{1F4CD} ';
            lchip.appendChild(document.createTextNode(loc));
            crow2.appendChild(lchip);
          }
          for (var di = 0; di < dlist.length; di++) crow2.appendChild(dlist[di]);

          /* 거리 칩: 누르면 위치 권한 요청 → 가까운 순 정렬 (다시 누르면 해제) */
          var h3n = card.querySelector('h3');
          var nm = h3n ? h3n.textContent.trim() : '';
          var hasC = false;
          try{ hasC = (typeof COORD !== 'undefined') && !!COORD[nm] && !!COORD[nm].length; }catch(e2){}
          if (!dlist.length && hasC){
            var db = document.createElement('button');
            db.type = 'button';
            db.className = 'chip distbtn';
            db.setAttribute('aria-label', '내 위치로 가까운 순 정렬');
            db.textContent = '가까운순';
            db.addEventListener('click', function(e3){
              e3.preventDefault(); e3.stopPropagation();
              var g = document.getElementById('geobtn');
              if (g) g.click();
            });
            crow2.appendChild(db);
          } else {
            for (var dj = 0; dj < dlist.length; dj++){
              (function(sp){
                sp.setAttribute('role', 'button');
                sp.setAttribute('tabindex', '0');
                sp.setAttribute('aria-label', '가까운 순 정렬 해제');
                sp.addEventListener('click', function(e4){
                  e4.preventDefault(); e4.stopPropagation();
                  var g2 = document.getElementById('geobtn');
                  if (g2) g2.click();
                });
              })(dlist[dj]);
            }
          }
        }
      }

      /* 더보기 영역 붙이기 */
      var hasExtra = !!exdl;
      if (hasExtra){
        var acts = card.querySelector('.acts');
        if (acts && acts.parentNode === card) card.insertBefore(extra, acts);
        else card.appendChild(extra);
      }
      pending.push({ card: card, descs: descs, extra: hasExtra ? extra : null });
    }

    /* ── 2단계: 두 줄 넘침을 한 번에 재고 버튼을 붙인다 ── */
    function decorate(){
      /* 검색줄 아래 '가까운순' 줄(.georow)은 완전히 들어낸다.
         버튼(#geobtn)은 화면 밖 숨김 상자로 옮겨 클릭 리스너·위치 로직은 그대로 살려 둔다. */
      try{
        var gr = document.querySelector('.georow');
        if (gr){
          var gb = document.getElementById('geobtn');
          if (gb){
            var holder = document.getElementById('geoholder');
            if (!holder){
              holder = document.createElement('div');
              holder.id = 'geoholder';
              holder.style.cssText = 'position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden';
              holder.setAttribute('aria-hidden', 'true');
              document.body.appendChild(holder);
            }
            holder.appendChild(gb);
          }
          if (gr.parentNode) gr.parentNode.removeChild(gr);
        }
      }catch(e){}
      var list = document.getElementById('list');
      if (!list) return;
      var cards = list.querySelectorAll('article.card'), pending = [], i, p;
      for (i = 0; i < cards.length; i++){ try{ slimCard(cards[i], pending); }catch(e){} }

      var over = [];
      for (i = 0; i < pending.length; i++){
        p = pending[i];
        var o = false;
        for (var j = 0; j < p.descs.length; j++){
          if (p.descs[j].scrollHeight - p.descs[j].clientHeight > 1){ o = true; break; }
        }
        over.push(o);
      }
      for (i = 0; i < pending.length; i++){
        p = pending[i];
        if (!over[i] && !p.extra) continue;
        if (p.card.querySelector('[data-dc-more]')) continue;
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'dc-more';
        b.setAttribute('data-dc-more', '1');
        b.setAttribute('aria-expanded', 'false');
        b.textContent = '더보기';
        (function(card, btn){
          btn.addEventListener('click', function(e){
            e.preventDefault(); e.stopPropagation();
            var open = card.classList.toggle('dc-open');
            btn.textContent = open ? '접기' : '더보기';
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
          });
        })(p.card, b);
        if (p.extra) p.extra.parentNode.insertBefore(b, p.extra.nextSibling);
        else {
          var last = p.descs[p.descs.length - 1];
          if (last && last.nextSibling) last.parentNode.insertBefore(b, last.nextSibling);
          else if (last) last.parentNode.appendChild(b);
        }
      }
    }

    var _r = render;
    render = function(){ var out = _r.apply(this, arguments); try{ decorate(); }catch(e){} return out; };
    if (document.readyState === 'loading'){
      document.addEventListener('DOMContentLoaded', function(){ setTimeout(decorate, 60); });
    } else setTimeout(decorate, 60);
  }catch(e){}
})();
