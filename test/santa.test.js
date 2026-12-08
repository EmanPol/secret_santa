const { test, describe } = require("node:test");
const assert = require("node:assert/strict");
const { draw, randomMatching, encodeTicket, decodeTicket, formatDrawDate } = require("../santa.js");

// ---------- Pomocnicze ----------

const names = n => Array.from({ length: n }, (_, i) => "Osoba" + (i + 1));

function isExcluded(exclusions, a, b) {
  return exclusions.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

// Sprawdza wszystkie reguły losowania dla jednego wyniku.
function assertValid(people, exclusions, result) {
  assert.ok(result, "oczekiwano wyniku, dostałem null");
  assert.deepEqual(Object.keys(result).sort(), [...people].sort(), "każdy musi być dawcą dokładnie raz");
  assert.deepEqual(Object.values(result).sort(), [...people].sort(), "każdy musi dostać prezent dokładnie raz");
  for (const [g, r] of Object.entries(result)) {
    assert.notEqual(g, r, `${g} wylosował(a) siebie`);
    assert.ok(!isExcluded(exclusions, g, r), `${g} wylosował(a) wykluczoną osobę ${r}`);
  }
}

// Wszystkie poprawne układy wyznaczone siłowo (dla małych n).
function allValidAssignments(people, exclusions) {
  const out = [];
  const perm = [], used = new Set();
  (function go(i) {
    if (i === people.length) { out.push(perm.join(",")); return; }
    for (const r of people) {
      if (used.has(r) || r === people[i] || isExcluded(exclusions, people[i], r)) continue;
      used.add(r); perm.push(r);
      go(i + 1);
      used.delete(r); perm.pop();
    }
  })(0);
  return out;
}

// Deterministyczny PRNG do generowania przypadków testowych (powtarzalne konfiguracje).
function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomExclusions(people, rnd, prob) {
  const ex = [];
  for (let i = 0; i < people.length; i++)
    for (let j = i + 1; j < people.length; j++)
      if (rnd() < prob) ex.push([people[i], people[j]]);
  return ex;
}

const key = (people, result) => people.map(p => result[p]).join(",");

// ---------- Losowanie: poprawność ----------

describe("draw – reguły", () => {
  test("2 osoby losują siebie nawzajem", () => {
    assert.deepEqual(draw(["Ania", "Bartek"], []), { Ania: "Bartek", Bartek: "Ania" });
  });

  test("pusta lista i 1 osoba", () => {
    assert.deepEqual(draw([], []), {});
    assert.equal(draw(["Ania"], []), null);
  });

  test("bez wykluczeń: wiele losowań dla różnych rozmiarów grupy", () => {
    for (let n = 2; n <= 30; n++) {
      const people = names(n);
      for (let k = 0; k < 50; k++) assertValid(people, [], draw(people, []));
    }
  });

  test("z wykluczeniami (pary): wynik zawsze zgodny z regułami", () => {
    const people = ["Ania", "Bartek", "Celina", "Darek", "Ewa", "Filip"];
    const ex = [["Ania", "Bartek"], ["Celina", "Darek"], ["Ewa", "Filip"]];
    for (let k = 0; k < 2000; k++) assertValid(people, ex, draw(people, ex));
  });

  test("wykluczenie działa w obie strony", () => {
    const people = ["A", "B", "C"];
    // Przy 3 osobach są 2 cykle: A→B→C→A oraz A→C→B→A. Wykluczenie A⇄B wyklucza oba.
    assert.equal(draw(people, [["A", "B"]]), null);
  });

  test("niemożliwe konfiguracje zwracają null", () => {
    assert.equal(draw(["A", "B"], [["A", "B"]]), null);
    // A wykluczona ze wszystkimi – nie ma komu dać prezentu
    const p = names(6);
    assert.equal(draw(p, p.slice(1).map(x => [p[0], x])), null);
  });

  test("zgodność z pełnym przeglądem: null ⇔ brak poprawnego układu, wynik ∈ poprawne układy", () => {
    const rnd = mulberry32(2026);
    let possible = 0, impossible = 0;
    for (let c = 0; c < 400; c++) {
      const n = 2 + Math.floor(rnd() * 6); // 2..7 osób
      const people = names(n);
      const ex = randomExclusions(people, rnd, rnd() * 0.6);
      const valid = new Set(allValidAssignments(people, ex));
      for (let k = 0; k < 10; k++) {
        const res = draw(people, ex);
        if (valid.size === 0) assert.equal(res, null, `n=${n} ex=${JSON.stringify(ex)}`);
        else { assertValid(people, ex, res); assert.ok(valid.has(key(people, res))); }
      }
      valid.size ? possible++ : impossible++;
    }
    // upewnij się, że generator pokrył oba przypadki
    assert.ok(possible > 50 && impossible > 20, `possible=${possible} impossible=${impossible}`);
  });

  test("nie modyfikuje przekazanych tablic", () => {
    const people = ["A", "B", "C", "D"], ex = [["A", "B"]];
    const p0 = JSON.stringify(people), e0 = JSON.stringify(ex);
    draw(people, ex);
    assert.equal(JSON.stringify(people), p0);
    assert.equal(JSON.stringify(ex), e0);
  });

  test("działa z polskimi znakami i emoji w imionach", () => {
    const people = ["Łukasz", "Źdźisław", "Ćma 🦋", "Żaneta"];
    for (let k = 0; k < 200; k++) assertValid(people, [["Łukasz", "Żaneta"]], draw(people, [["Łukasz", "Żaneta"]]));
  });
});

// ---------- Losowanie: wydajność ----------

describe("draw – wydajność", () => {
  test("niemożliwa konfiguracja dla 40 osób kończy się szybko", () => {
    const p = names(40);
    const ex = p.slice(1).map(x => [p[0], x]);
    const t = performance.now();
    assert.equal(draw(p, ex), null);
    assert.ok(performance.now() - t < 500, "trwało zbyt długo");
  });

  test("bardzo ciasne wykluczenia dla 30 osób: poprawny wynik i szybko", () => {
    // Każdy może dać prezent tylko 2 osobom – losowanie z odrzucaniem prawie nigdy nie trafia,
    // więc działa ścieżka awaryjna (skojarzenie).
    const p = names(30);
    const ex = [];
    for (let i = 0; i < 30; i++)
      for (let j = i + 1; j < 30; j++) {
        const d = (j - i + 30) % 30;
        if (d !== 1 && d !== 29) ex.push([p[i], p[j]]);
      }
    const t = performance.now();
    for (let k = 0; k < 5; k++) assertValid(p, ex, draw(p, ex));
    assert.ok(performance.now() - t < 5000, "trwało zbyt długo");
  });
});

// ---------- Losowanie: losowość ----------

describe("draw – równomierność", () => {
  // Każdy poprawny układ powinien wypadać równie często. Tolerancja ±15% przy ~1000
  // oczekiwanych trafieniach to ~4.7σ, więc fałszywy alarm jest praktycznie niemożliwy,
  // a wyraźne skrzywienie (np. 25%) zostanie wykryte.
  function checkUniform(people, ex) {
    const valid = allValidAssignments(people, ex);
    const N = valid.length * 1000;
    const counts = new Map(valid.map(v => [v, 0]));
    for (let i = 0; i < N; i++) {
      const k = key(people, draw(people, ex));
      counts.set(k, counts.get(k) + 1);
    }
    assert.equal(counts.size, valid.length, "pojawił się układ spoza listy poprawnych");
    for (const [k, c] of counts) {
      assert.ok(c > 850 && c < 1150, `układ ${k} wypadł ${c} razy (oczekiwano ~1000)`);
    }
  }

  test("4 osoby bez wykluczeń: każdy z 9 układów równie prawdopodobny", () => {
    checkUniform(["A", "B", "C", "D"], []);
  });

  test("6 osób z wykluczeniami: każdy z poprawnych układów równie prawdopodobny", () => {
    checkUniform(["A", "B", "C", "D", "E", "F"], [["A", "B"], ["A", "C"], ["D", "E"]]);
  });

  test("każdy może wylosować każdą dozwoloną osobę (6 osób, bez wykluczeń)", () => {
    const people = names(6);
    const seen = new Map(people.map(p => [p, new Set()]));
    for (let i = 0; i < 3000; i++) for (const [g, r] of Object.entries(draw(people, []))) seen.get(g).add(r);
    for (const [g, s] of seen) assert.equal(s.size, 5, `${g} trafiał(a) tylko na: ${[...s]}`);
  });
});

// ---------- Losowanie: kolejne losowania na tym samym setupie ----------

describe("draw – kolejne losowania są niezależne", () => {
  // Ile osób ma tego samego obdarowanego w dwóch wynikach.
  const overlap = (a, b) => Object.keys(a).filter(g => a[g] === b[g]).length;

  test("4 osoby: dwa kolejne wyniki są identyczne tylko przypadkiem (~1/9)", () => {
    const people = ["A", "B", "C", "D"];
    let prev = draw(people, []), same = 0;
    const N = 9000;
    for (let i = 0; i < N; i++) {
      const cur = draw(people, []);
      if (key(people, cur) === key(people, prev)) same++;
      prev = cur;
    }
    // oczekiwane ~1000 (9 możliwych układów); zawsze to samo dałoby 9000, przechodzenie po kolei – 0
    assert.ok(same > 800 && same < 1200, `identyczne kolejne wyniki: ${same} na ${N} (oczekiwano ~1000)`);
  });

  test("10 osób: kolejne wyniki nie powtarzają się i nie są do siebie podobne", () => {
    const people = names(10);
    const N = 2000;
    let prev = draw(people, []), identical = 0, nearlySame = 0, totalOverlap = 0;
    for (let i = 0; i < N; i++) {
      const cur = draw(people, []);
      const o = overlap(prev, cur);
      totalOverlap += o;
      if (o === people.length) identical++;
      if (o >= people.length - 2) nearlySame++; // różnią się najwyżej zamianą jednej pary
      prev = cur;
    }
    const avg = totalOverlap / N;
    // 1 334 961 możliwych układów – powtórka jest praktycznie niemożliwa
    assert.equal(identical, 0, "ten sam wynik dwa razy z rzędu");
    assert.ok(nearlySame <= 5, `prawie identyczne kolejne wyniki: ${nearlySame} na ${N}`);
    // przy czystym losowaniu każdy ma 1/9 szans na tego samego obdarowanego → średnio ~1.1 osoby
    assert.ok(avg > 0.8 && avg < 1.5, `średnio ${avg.toFixed(2)} osób z tym samym obdarowanym (oczekiwano ~1.1)`);
  });

  test("z wykluczeniami: kolejne wyniki też nie są do siebie podobne", () => {
    const people = names(10);
    const ex = [[people[0], people[1]], [people[2], people[3]], [people[4], people[5]]];
    const N = 2000;
    let prev = draw(people, ex), identical = 0, totalOverlap = 0;
    for (let i = 0; i < N; i++) {
      const cur = draw(people, ex);
      const o = overlap(prev, cur);
      totalOverlap += o;
      if (o === people.length) identical++;
      prev = cur;
    }
    assert.equal(identical, 0, "ten sam wynik dwa razy z rzędu");
    // każdy ma 8–9 dozwolonych osób, więc średnio ok. 1.2 osoby z tym samym obdarowanym
    assert.ok(totalOverlap / N < 1.6, `średnio ${(totalOverlap / N).toFixed(2)} osób z tym samym obdarowanym`);
  });
});

// ---------- Skojarzenie awaryjne ----------

describe("randomMatching", () => {
  test("zgodność z pełnym przeglądem", () => {
    const rnd = mulberry32(7);
    for (let c = 0; c < 300; c++) {
      const people = names(2 + Math.floor(rnd() * 6));
      const ex = randomExclusions(people, rnd, rnd() * 0.7);
      const ok = (g, r) => g !== r && !isExcluded(ex, g, r);
      const res = randomMatching(people, ok);
      if (allValidAssignments(people, ex).length === 0) assert.equal(res, null);
      else assertValid(people, ex, res);
    }
  });
});

// ---------- Linki ----------

describe("encodeTicket / decodeTicket", () => {
  test("koduje i dekoduje parę bez zmian (w tym polskie znaki i emoji)", () => {
    for (const [g, r] of [["Ania", "Bartek"], ["Łucja Żółć", "Grzegorz Brzęczyszczykiewicz"], ["🎅", "Ćma 🦋"], ["", "x"]]) {
      assert.deepEqual(decodeTicket(encodeTicket(g, r)), { g, r });
    }
  });

  test("token jest bezpieczny do URL i nie zawiera imion jawnym tekstem", () => {
    const t = encodeTicket("Ania", "Bartek");
    assert.match(t, /^[A-Za-z0-9_-]+$/);
    assert.ok(!t.includes("Ania") && !t.includes("Bartek"));
    assert.ok(!Buffer.from(t, "base64url").toString("latin1").includes("Bartek"));
  });

  test("ten sam los daje za każdym razem inny token", () => {
    const tokens = new Set(Array.from({ length: 100 }, () => encodeTicket("Ania", "Bartek")));
    assert.equal(tokens.size, 100);
  });

  test("uszkodzony lub obcy token zgłasza błąd", () => {
    const t = encodeTicket("Ania", "Bartek");
    for (const bad of ["", "abc", "!!!!", t.slice(0, -3), btoaUrl('{"g":"A","r":"B"}')]) {
      assert.throws(() => decodeTicket(bad), `token ${JSON.stringify(bad)} powinien być odrzucony`);
    }
  });

  test("data losowania przechodzi przez link (z dokładnością do sekundy)", () => {
    const when = new Date("2026-12-10T14:32:45.678Z");
    const t = decodeTicket(encodeTicket("Ania", "Bartek", when));
    assert.equal(t.g, "Ania");
    assert.equal(t.r, "Bartek");
    assert.equal(t.drawnAt.getTime(), Date.parse("2026-12-10T14:32:45Z"));
  });

  test("link bez daty (stary format) nadal działa i nie ma drawnAt", () => {
    const t = decodeTicket(encodeTicket("Ania", "Bartek"));
    assert.deepEqual(t, { g: "Ania", r: "Bartek" });
    assert.equal("drawnAt" in t, false);
  });

  test("formatDrawDate zwraca polską datę z godziną", () => {
    const s = formatDrawDate(new Date(2026, 11, 10, 14, 32));
    assert.match(s, /10 grudnia 2026/);
    assert.match(s, /14:32/);
  });

  test("pełny przebieg: losowanie → linki → odczyt", () => {
    const people = ["Ania", "Bartek", "Celina", "Darek", "Ewa"];
    const ex = [["Ania", "Bartek"]];
    const res = draw(people, ex);
    const tickets = people.map(p => decodeTicket(encodeTicket(p, res[p])));
    assertValid(people, ex, Object.fromEntries(tickets.map(({ g, r }) => [g, r])));
  });
});

function btoaUrl(s) { return Buffer.from(s).toString("base64url"); }
