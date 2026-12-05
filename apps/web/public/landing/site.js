/* Last Blackhole sub-pages: the 日本語 / EN switch (shared with the main page) and the demo forms */
(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // zero-width break chances between Japanese phrases in headings, so Safari never splits a word
  (() => {
    const JP = /[\u3040-\u30ff\u3400-\u9fff]/;
    const KEEP = ["つなぎ切", "見た目", "作りかけ", "引き直", "行き先", "書き直", "デザインし"]; // compounds the kana→kanji rule would split
    const mark = (s) => {
      let t = s
        .replace(/([、。！？」』）])(?=[^\s​])/g, "$1​")
        .replace(/([ぁ-ゟ])(?=[ァ-ヺ㐀-鿿A-Za-z])/g, "$1​")
        .replace(/([ァ-ヺー])(?=[ぁ-ん])(?![がをにはのともでへやか])/g, "$1​")
        .replace(/([ァ-ヺー㐀-鿿][がをは])(?=[ぁ-ん])/g, "$1​");
      KEEP.forEach((k) => {
        t = t.split([...k].join("​")).join(k);
        for (let i = 1; i < k.length; i++) t = t.split(k.slice(0, i) + "​" + k.slice(i)).join(k);
      });
      return t;
    };
    $$("h1, h2, h3, .ab-h span, .ab-end span").forEach((el) => {
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT),
        ns = [];
      while (w.nextNode()) ns.push(w.currentNode);
      ns.forEach((n) => {
        if (JP.test(n.nodeValue) && !n.nodeValue.includes("\u200B"))
          n.nodeValue = mark(n.nodeValue);
      });
    });
  })();
  let lang = "ja";
  try {
    if (localStorage.getItem("lbh-lang") === "en") lang = "en";
  } catch {}
  function apply() {
    document.documentElement.lang = lang;
    $$("[data-en]").forEach((el) => {
      if (el.dataset.ja == null) el.dataset.ja = el.textContent;
      el.textContent = lang === "en" ? el.dataset.en : el.dataset.ja;
    });
    $$("[data-en-ph]").forEach((el) => {
      if (el.dataset.jaPh == null) el.dataset.jaPh = el.placeholder;
      el.placeholder = lang === "en" ? el.dataset.enPh : el.dataset.jaPh;
    });

    const t = document.querySelector('meta[name="title-en"]');
    if (t) {
      if (!document.documentElement.dataset.jaTitle)
        document.documentElement.dataset.jaTitle = document.title;
      document.title = lang === "en" ? t.content : document.documentElement.dataset.jaTitle;
    }
    $$("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-lang]");
    if (!b) return;
    lang = b.dataset.lang;
    try {
      localStorage.setItem("lbh-lang", lang);
    } catch {}
    apply();
  });
  // demo forms: nothing leaves the page and nothing is stored
  $$("form[data-demo]").forEach((f) =>
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const out = f.querySelector(".done");
      if (out) {
        out.hidden = false;
        out.focus?.();
      }
      f.querySelectorAll("input").forEach((i) => {
        i.value = "";
      });
    }),
  );
  apply();
})();
