// Czysta logika Secret Santa: losowanie i kodowanie linków.
// Ładowane w przeglądarce przez <script src="santa.js"> oraz w testach przez require().
(function (root) {
  "use strict";

  // ---------- Losowanie ----------

  function randomInt(n) {
    return root.crypto.getRandomValues(new Uint32Array(1))[0] % n;
  }

  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Losowe skojarzenie dawców z obdarowanymi (algorytm Kuhna, O(n³)), kolejność losowa.
  // Zwraca { dawca: obdarowany } albo null, gdy pełne skojarzenie nie istnieje.
  function randomMatching(people, ok) {
    const owner = new Map(); // obdarowany -> dawca
    function tryAssign(g, seen) {
      for (const r of shuffle([...people])) {
        if (!ok(g, r) || seen.has(r)) continue;
        seen.add(r);
        if (!owner.has(r) || tryAssign(owner.get(r), seen)) { owner.set(r, g); return true; }
      }
      return false;
    }
    for (const g of shuffle([...people])) if (!tryAssign(g, new Set())) return null;
    const result = {};
    for (const [r, g] of owner) result[g] = r;
    return result;
  }

  const MAX_TRIES = 20000;

  // Losowanie: nikt nie losuje siebie ani osoby, z którą jest w parze wykluczenia.
  // Zwraca obiekt { dawca: obdarowany } albo null, jeśli przypisanie nie istnieje.
  // Losowanie z odrzucaniem daje każdemu poprawnemu układowi równe szanse.
  function draw(people, exclusions) {
    const banned = new Set(exclusions.flatMap(([a, b]) => [a + "\u0000" + b, b + "\u0000" + a]));
    const ok = (g, r) => g !== r && !banned.has(g + "\u0000" + r);
    const fallback = randomMatching(people, ok);
    if (!fallback) return null;
    for (let t = 0; t < MAX_TRIES; t++) {
      const perm = shuffle([...people]);
      if (people.every((g, i) => ok(g, perm[i]))) {
        const result = {};
        people.forEach((g, i) => result[g] = perm[i]);
        return result;
      }
    }
    return fallback; // bardzo ciasne wykluczenia: poprawny, choć nie idealnie równomierny wynik
  }

  // ---------- Kodowanie linków (zaciemnienie, żeby nie dało się podejrzeć "na oko") ----------

  const KEY = new TextEncoder().encode("ho-ho-ho-mikolaj-2026-🎅");

  function b64urlEncode(bytes) {
    let s = ""; bytes.forEach(b => s += String.fromCharCode(b));
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function b64urlDecode(str) {
    str = str.replace(/-/g, "+").replace(/_/g, "/");
    while (str.length % 4) str += "=";
    return Uint8Array.from(atob(str), c => c.charCodeAt(0));
  }
  function xor(bytes, salt) {
    return bytes.map((b, i) => b ^ KEY[i % KEY.length] ^ salt[i % salt.length]);
  }
  // drawnAt (opcjonalnie): moment losowania jako Date albo ms – wspólny dla wszystkich linków z jednego losowania.
  function encodeTicket(giver, recipient, drawnAt) {
    const salt = root.crypto.getRandomValues(new Uint8Array(6)); // każdy link wygląda inaczej
    const payload = { g: giver, r: recipient };
    if (drawnAt != null) payload.d = Math.floor(+drawnAt / 1000); // sekundy – krótszy link
    const data = new TextEncoder().encode(JSON.stringify(payload));
    const out = new Uint8Array(salt.length + data.length);
    out.set(salt); out.set(xor(data, salt), salt.length);
    return b64urlEncode(out);
  }
  function decodeTicket(token) {
    const all = b64urlDecode(token);
    const salt = all.slice(0, 6);
    const obj = JSON.parse(new TextDecoder().decode(xor(all.slice(6), salt)));
    if (typeof obj.g !== "string" || typeof obj.r !== "string") throw new Error("bad");
    const out = { g: obj.g, r: obj.r };
    if (Number.isFinite(obj.d)) out.drawnAt = new Date(obj.d * 1000); // starsze linki nie mają daty
    return out;
  }

  function formatDrawDate(date) {
    return new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
  }

  const api = { formatDrawDate, shuffle, draw, randomMatching, encodeTicket, decodeTicket };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Santa = api;
})(globalThis);
