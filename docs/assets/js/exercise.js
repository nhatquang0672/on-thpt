(function () {
  function plain(s) {
    return s.replace(/\\_/g, "_").replace(/\*\*|\*|`/g, "").replace(/&emsp;/g, " ").trim();
  }

  function parseAnswers(md) {
    var answers = {};
    md.split("\n").forEach(function (line) {
      var id, letter, rest, m;
      var l = line.replace(/^\s*-\s+/, "");
      if ((m = l.match(/^\*\*([A-Z]?\d+)\.\s*([^*]*?)\*\*\s*(.*)$/))) {
        id = m[1];
        if (/^[A-D]$/.test(m[2])) letter = m[2];
        rest = (letter || !m[2] ? "" : m[2]) + m[3];
      } else if ((m = line.match(/^(\d+)\.\s+(.*)$/))) {
        id = m[1];
        rest = m[2];
      } else {
        return;
      }
      if (!letter) {
        var lm = rest.match(/^\*\*([A-D])\.?\*\*/) || rest.match(/^([A-D])(?=[\s:.,)]|$)/);
        if (lm) letter = lm[1];
      }
      if (letter) rest = rest.replace(/^\*\*[A-D]\.?\*\*|^[A-D](?=[\s:.,)]|$)/, "");
      rest = rest.replace(/^\s*[:.]\s*/, "");
      if (!(id in answers)) answers[id] = { letter: letter, text: plain(rest) };
    });
    return answers;
  }

  if (typeof module !== "undefined") {
    module.exports = { parseAnswers: parseAnswers };
    return;
  }

  var page = location.pathname.match(/\/(bai-tap|bai-hoc)\/(buoi-\d+)\.html$/);
  if (!page || !window.ANSWER_BASE) return;
  var kind = page[1];
  var answerUrl = window.ANSWER_BASE + kind + "/" + page[2] + ".md";
  var root = document.querySelector(".main-content") || document.body;
  var loading = null;

  function loadAnswers() {
    if (!loading) {
      loading = fetch(answerUrl, { cache: "no-cache" }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.text();
      }).then(parseAnswers);
      loading.catch(function () { loading = null; });
    }
    return loading;
  }

  function isSection(h) {
    var t = h.textContent.trim();
    return kind === "bai-tap" ? /^Phần /.test(t) : t === "Bài tập";
  }

  var sections = [];
  var section = null;
  var item = null;
  Array.prototype.slice.call(root.children).forEach(function (el) {
    if (el.tagName === "H2") {
      section = isSection(el) ? { head: el, items: [], end: null } : null;
      if (section) sections.push(section);
      item = null;
      return;
    }
    if (!section) return;
    section.end = el;
    if (/^H[3-6]$/.test(el.tagName)) {
      item = null;
      return;
    }
    var first = el.tagName === "P" && el.firstElementChild;
    var m = first && first.tagName === "STRONG" && el.textContent.indexOf(first.textContent) === 0 &&
      first.textContent.trim().match(/^(?:Câu\s+)?([A-Z]?\d+)\.$/);
    if (m) {
      item = { id: m[1], nodes: [el] };
      section.items.push(item);
    } else if (item) {
      item.nodes.push(el);
    }
  });

  sections.forEach(function (sec) {
    sec.items.forEach(function (it) {
      var text = it.nodes.map(function (n) { return n.innerText; }).join("\n").replace(/^\s*(?:Câu\s+)?[A-Z]?\d+\.\s*/, "\n");
      var sets = text.match(/(^|\n)\s*(Câu \d+\s*[:.]\s*|\(\d+\)\s*)?A\.\s/g) || [];
      it.mcq = sets.length === 1 && /\bB\.\s/.test(text);
      var box = document.createElement("div");
      box.className = "ex-ctrl";
      if (it.mcq) {
        "ABCD".split("").forEach(function (L) {
          var b = document.createElement("button");
          b.type = "button";
          b.textContent = L;
          b.onclick = function () {
            box.querySelectorAll("button").forEach(function (x) { x.classList.remove("sel"); });
            b.classList.add("sel");
            it.choice = L;
          };
          box.appendChild(b);
        });
      } else {
        it.input = document.createElement("input");
        it.input.className = "ex-input";
        it.input.placeholder = "Gõ câu trả lời";
        box.appendChild(it.input);
      }
      it.fb = document.createElement("div");
      it.fb.className = "ex-fb";
      box.appendChild(it.fb);
      it.box = box;
      var last = it.nodes[it.nodes.length - 1];
      last.parentNode.insertBefore(box, last.nextSibling);
    });

    if (!sec.items.length) return;
    var bar = document.createElement("div");
    bar.className = "ex-bar";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ex-check";
    btn.textContent = "Kiểm tra đáp án " + sec.head.textContent.split(":")[0].trim().toLowerCase();
    var score = document.createElement("span");
    score.className = "ex-score";
    bar.appendChild(btn);
    bar.appendChild(score);
    var lastBox = sec.items[sec.items.length - 1].box;
    var after = sec.end && sec.end.compareDocumentPosition(lastBox) & Node.DOCUMENT_POSITION_PRECEDING ? sec.end : lastBox;
    after.parentNode.insertBefore(bar, after.nextSibling);

    btn.onclick = function () {
      score.textContent = "Đang tải đáp án…";
      loadAnswers().then(function (answers) {
        var right = 0, total = 0;
        sec.items.forEach(function (it) {
          var a = answers[it.id];
          it.box.classList.remove("ex-ok", "ex-bad");
          if (!a) {
            it.fb.textContent = "Chưa có đáp án cho câu này.";
            return;
          }
          if (it.mcq && a.letter) {
            total++;
            var ok = it.choice === a.letter;
            if (ok) right++;
            it.box.classList.add(ok ? "ex-ok" : "ex-bad");
            it.fb.textContent = (ok ? "Đúng. " : it.choice ? "Sai. " : "Chưa chọn. ") + "Đáp án " + a.letter + ": " + a.text;
          } else {
            it.fb.textContent = "Đáp án: " + a.text;
          }
        });
        score.textContent = total ? "Trắc nghiệm đúng " + right + "/" + total + " câu" : "Tự so với đáp án bên dưới từng câu";
      }, function () {
        score.textContent = "Không tải được đáp án. Kiểm tra mạng rồi bấm lại.";
      });
    };
  });
})();
