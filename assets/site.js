(function () {
  const PAPERS_OPEN = window.PAPERS_OPEN !== false;
  const books = window.BOOKS || [];
  const app = document.getElementById("app");

  const GROUPS = [
    "公共管理(管理)学与公共政策",
    "社会学与社会工作",
    "社会与公共管理研究方法",
    "新闻与传播学",
    "经济学",
    "政治学与国际关系",
    "农学(农业管理等)",
    "教育学",
  ];

  const state = {
    q: "",
    subject: "全部",
    scroll: 0,
    light: -1,
    paperLight: -1,
    paperKind: "",
    feedbackLight: -1,
    picking: false,
    picked: {},
    pickedOpen: false,
    outline: "",
  };

  function esc(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function previewBust(book) {
    if (book.id === "efddb09acb" || book.id === "a706096160") return "?v=4";
    if (book.id === "1578f221ac") return "?v=6";
    if (book.id === "c3fd5a48e6") return "?v=2";
    if (book.id === "3e1573a0c6") return "?v=2";
    if (book.id === "6ada24847a") return "?v=2";
    if (book.id === "01594032bc") return "?v=2";
    return "";
  }

  function pageSrc(book, page) {
    return "preview/" + book.id + "/p" + String(page).padStart(3, "0") + ".jpg" + previewBust(book);
  }

  function thumbSrc(book) {
    return "preview/" + book.id + "/thumb.jpg" + previewBust(book);
  }

  function currentId() {
    return decodeURIComponent(location.hash.replace(/^#\/?/, ""));
  }

  function findBook(id) {
    return books.filter(function (book) { return book.id === id; })[0];
  }

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return books.filter(function (book) {
      if (state.subject !== "全部" && book.subject !== state.subject) return false;
      if (!q) return true;
      const blob = [book.title, book.file, book.subject].join(" ");
      return blob.toLowerCase().indexOf(q) >= 0;
    });
  }

  function badge(kind) {
    if (!kind || kind === "小大题") return "";
    return '<span class="badge">' + esc(kind) + "</span>";
  }

  function stripOf(book) {
    const pages = [];
    ["front", "toc", "body"].forEach(function (key) {
      (book[key] || []).forEach(function (page) {
        if (pages.indexOf(page) < 0) pages.push(page);
      });
    });
    return pages;
  }

  function pickedIds() {
    return Object.keys(state.picked);
  }

  function bookTenths(book) {
    return 1200 + (Number(book.pages) || 0);
  }

  function yuanLabel(tenths) {
    const whole = Math.floor(tenths / 10);
    const dec = tenths % 10;
    return (dec ? whole + "." + dec : String(whole)) + "元";
  }

  function pickedTenths() {
    return books.reduce(function (sum, book) {
      return state.picked[book.id] ? sum + bookTenths(book) : sum;
    }, 0);
  }

  function displayTitle(book) {
    return String(book.title || "").replace(/\*/g, "");
  }

  function cardHtml(book, selectable) {
    if (book.locked) {
      return (
        '<li class="paper-row book-row"><div class="paper-title book-title is-locked" aria-disabled="true">' +
          '<span class="paper-title-name">' + esc(displayTitle(book)) + "</span>" +
          '<span class="book-side"><span class="paper-outline-cue">筹备中</span></span>' +
        "</div></li>"
      );
    }
    const on = selectable && !!state.picked[book.id];
    const cue = selectable ? (on ? "已选择" : "点此选择") : "预览样张";
    const pages = Number(book.pages) || 0;
    return (
      '<li class="paper-row book-row"><button class="paper-title book-title' + (on ? " is-picked" : "") + '" type="button" data-id="' + esc(book.id) + '"' +
        (selectable ? ' aria-pressed="' + (on ? "true" : "false") + '"' : "") + ">" +
        '<span class="paper-title-name">' + esc(displayTitle(book)) + "</span>" +
        '<span class="book-side"><span class="book-pages">' + pages + " 页</span>" +
        '<span class="paper-outline-cue">' + cue + "</span></span>" +
      "</button></li>"
    );
  }

  function groupedBooks(list) {
    const groups = [];
    list.forEach(function (book) {
      let group = groups.filter(function (item) { return item.subject === book.subject; })[0];
      if (!group) {
        group = { subject: book.subject, books: [] };
        groups.push(group);
      }
      group.books.push(book);
    });
    const order = GROUPS;
    groups.sort(function (a, b) {
      return order.indexOf(a.subject) - order.indexOf(b.subject);
    });
    groups.forEach(function (group) {
      group.books.sort(function (a, b) {
        return a.title.localeCompare(b.title, "zh", { numeric: true, sensitivity: "base" });
      });
    });
    return groups;
  }

  function pickBar() {
    const count = pickedIds().length;
    const on = state.picking;
    const done = on
      ? '<button class="pick-done" type="button" data-pick="done"' + (count ? "" : " disabled") + ">选择完毕" + (count ? " · " + count : "") + "</button>"
      : "";
    return '<div class="pick-intro"><div class="pick-bar"><button class="pick-toggle' + (on ? " is-on" : "") + '" type="button" data-pick="toggle" aria-pressed="' + (on ? "true" : "false") + '">' + (on ? "选择中" : "选择") + "</button>" + done + "</div></div>";
  }

  function bookSort(a, b) {
    return a.title.localeCompare(b.title, "zh", { numeric: true, sensitivity: "base" });
  }

  function catalogBody(list) {
    const known = {};
    GROUPS.forEach(function (name) { known[name] = true; });
    const names = GROUPS.filter(function (name) {
      return list.some(function (book) { return book.subject === name; });
    });
    list.forEach(function (book) {
      if (!known[book.subject] && names.indexOf(book.subject) < 0) names.push(book.subject);
    });
    if (!names.length) return '<p class="empty">没有对上的教材。</p>';
    return names.map(function (name) {
      const rows = list.filter(function (book) { return book.subject === name; }).sort(bookSort);
      return '<section class="disc-cat"><h2>' + esc(name) + " <em>" + rows.length + '</em></h2><ul class="paper-list book-list">' + rows.map(function (book) { return cardHtml(book, state.picking); }).join("") + "</ul></section>";
    }).join("");
  }

  function catalogHtml() {
    const list = filtered();
    return '<p class="count-line">共 ' + books.length + " 本 当前 " + list.length + ' 本<span class="hot">请一定阅读“笔记购买说明”。</span></p>' +
      '<p class="pick-note">点击选择后再点相应的笔记 系统会自动核算价格；点击“去结算”跳转小红书。</p>' +
      pickBar() +
      catalogBody(list);
  }

  function pickLayerHtml() {
    const selected = books.filter(function (book) { return state.picked[book.id]; });
    selected.sort(function (a, b) {
      const bySubject = a.subject.localeCompare(b.subject, "zh", { numeric: true, sensitivity: "base" });
      if (bySubject) return bySubject;
      return a.title.localeCompare(b.title, "zh", { numeric: true, sensitivity: "base" });
    });
    const body = '<ul class="paper-list book-list pick-list">' + selected.map(function (book) { return cardHtml(book, false); }).join("") + "</ul>";
    const total = yuanLabel(pickedTenths());
    const guide = '<div class="pick-guide"><p class="settle-foot">共计：<b>' + total + '</b></p><p class="pick-link"><a href="https://xhslink.com/o/4Y1NaLmqwYg" target="_blank" rel="noopener noreferrer">https://xhslink.com/o/4Y1NaLmqwYg（点击直接跳转小红书）</a></p><p>小红书主页的服务</p><figure class="pick-shot"><img src="assets/buy-xhs-service.jpg?v=1" alt="小红书主页的服务" width="1290" height="1648"></figure><p>点击“服务”下滑</p><p>服务列表中的小大题系列笔记</p><figure class="pick-shot"><img src="assets/buy-xhs-note.jpg?v=1" alt="服务列表中的小大题系列笔记" width="1290" height="1835"></figure><p>拍下“小大题系列笔记” 点击“购买” 但是不要支付。</p><p>可以将选择的笔记及共计价格截图私信给我。</p></div>';
    return '<div class="pick-layer" role="dialog" aria-modal="true" aria-label="已选笔记"><div class="pick-sheet"><div class="pick-sheet-head"><h2>已选笔记 <em>' + selected.length + '</em></h2><button class="pick-close" type="button" data-pick="close">关闭</button></div>' + body + guide + "</div></div>";
  }

  function settleBarHtml() {
    if (currentId() || !pickedIds().length || state.pickedOpen) return "";
    return '<div class="settle-bar"><button class="settle-go" type="button" data-pick="done">去结算：' + yuanLabel(pickedTenths()) + "</button></div>";
  }

  function syncSettle() {
    const old = document.querySelector(".settle-bar");
    if (old) old.remove();
    const html = settleBarHtml();
    document.body.classList.toggle("has-settle", !!html);
    if (html) app.insertAdjacentHTML("beforeend", html);
  }

  function syncPickLayer() {
    const old = app.querySelector(".pick-layer");
    if (old) old.remove();
    if (!state.pickedOpen || currentId()) {
      if (!state.pickedOpen) document.body.style.overflow = "";
      syncSettle();
      return;
    }
    app.insertAdjacentHTML("beforeend", pickLayerHtml());
    document.body.style.overflow = "hidden";
    syncSettle();
  }

  function sortedPaperGroups() {
    const source = (window.PAPERS && window.PAPERS.groups) || [];
    const groups = source.map(function (group) {
      const items = (group.items || []).slice().sort(function (a, b) {
        return a.title.localeCompare(b.title, "zh", { numeric: true, sensitivity: "base" });
      });
      return { subject: group.subject, items: items };
    });
    groups.sort(function (a, b) {
      if (b.items.length !== a.items.length) return b.items.length - a.items.length;
      return a.subject.localeCompare(b.subject, "zh");
    });
    return groups;
  }

  function paperNote() {
    const names = sortedPaperGroups().map(function (group) { return group.subject; });
    if (!names.length) return "含公共管理学、社会学";
    return "含" + names.join("、");
  }

  function waitNote() {
    return '<p class="wait-note">加载较慢的话 请稍等片刻。</p>';
  }

  function headerBrand(showBack) {
    const sub = "";
    const back = showBack ? '<button class="home-back" type="button" data-home="1">← 返回目录</button>' : "";
    return '<button class="brand" type="button" data-home="1"><span><h1>小大题系列笔记预览站</h1>' + sub + "</span></button>" + back;
  }

  function navHtml() {
    const id = currentId();
    function item(key, label, extra) {
      const on = id === key ? "page" : "false";
      const cls = extra ? "nav " + extra : "nav";
      return '<button class="' + cls + '" type="button" data-goto="' + key + '" aria-current="' + on + '">' + label + "</button>";
    }
    const papersOn = id === "papers" || id === "request" ? "page" : "false";
    const papersBtn = PAPERS_OPEN
      ? '<button class="nav nav-papers" type="button" data-goto="papers" aria-current="' + papersOn + '">点击预览预测卷</button>'
      : '<button class="nav nav-papers" type="button" disabled aria-disabled="true">27预测卷</button>';
    return '<nav class="navs">' + item("notice", "点击阅读购买须知", "nav-buy") +
      item("feedback", "反馈专栏") +
      '<span class="papers-pair"><span class="papers-slot">' +
      papersBtn + '<span class="papers-note">' + esc(paperNote()) + "</span>" +
      (PAPERS_OPEN ? "" : '<span class="papers-note">预测卷效果见反馈专栏</span>') +
      "</span></span></nav>";
  }

  function bindSearch(input) {
    let composing = false;
    input.addEventListener("compositionstart", function () { composing = true; });
    input.addEventListener("compositionend", function () {
      composing = false;
      state.q = input.value;
      paintCatalog();
    });
    input.addEventListener("input", function () {
      if (composing) return;
      state.q = input.value;
      paintCatalog();
    });
  }

  function paintCatalog() {
    const box = app.querySelector("#catalog");
    if (!box) return;
    box.innerHTML = catalogHtml();
    app.querySelectorAll(".chip").forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip.getAttribute("data-subject") === state.subject ? "true" : "false");
    });
  }

  function filterChips() {
    const chips = [{ id: "全部", label: "全部" }];
    GROUPS.forEach(function (name) {
      if (books.some(function (book) { return book.subject === name; })) chips.push({ id: name, label: name });
    });
    return chips;
  }

  function renderIndex() {
    const fresh = !app.querySelector("#catalog");
    if (fresh) {
      const chips = filterChips().map(function (chip) {
        const pressed = chip.id === state.subject ? "true" : "false";
        return '<button class="chip" type="button" data-subject="' + esc(chip.id) + '" aria-pressed="' + pressed + '">' + esc(chip.label) + "</button>";
      }).join("");
      app.innerHTML =
        '<div class="masthead"><div class="wrap mast">' +
          '<div class="mast-copy">' + headerBrand(false) + waitNote() + "</div>" +
          '<div class="mast-tools">' + navHtml() + "</div>" +
        "</div></div>" +
        '<header class="top"><div class="wrap index-bar"><div class="filters">' + chips + "</div>" +
          '<input class="search" type="text" lang="zh-CN" placeholder="搜书名、作者或类别" value="' + esc(state.q) + '" aria-label="搜索" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">' +
        "</div></header>" +
        '<main class="wrap" id="catalog"></main>';
      bindSearch(app.querySelector(".search"));
      window.scrollTo(0, state.scroll || 0);
    }
    paintCatalog();
    syncPickLayer();
  }

  function renderNotice() {
    app.innerHTML =
      '<header class="top"><div class="wrap top-row">' +
        headerBrand(true) +
        navHtml() +
      "</div></header>" +
      '<article class="notice">' +
        "<h2>笔记购买说明</h2>" +
        waitNote() +
        '<p class="kicker">不创作低质、烂大街的笔记 也不接受低廉的知识创作报酬。</p>' +
        "<p>同学你好：首先 非常感谢你的咨询；其次 请再阅览了解如下信息。</p>" +
        '<section class="panel panel-ink">' +
          "<h3>谁在买</h3>" +
          "<p>购买资料的同学报考院校包括但不限于：广西大学、南京大学、中国农业大学、四川大学、电子科技大学、对外经济贸易大学、华南理工大学、西南财经大学、浙江财经大学、大连理工大学、郑州大学、南京工业大学、西南政法大学、中国人民大学、吉林大学、福州大学等 30 所院校。为什么同学们买了自己直系学长学姐的笔记 还会买我的笔记？</p>" +
          '<p class="spot">购买任何《小大题》系列笔记后 可加入小红书分学科考研交流群（目前共计 <b>200 人↑</b>）。</p>' +
          "<p>不定期免费分享原创笔记。</p>" +
          "<p>群内免费分享均为个人自愿整理与更新 不属于固定服务内容 也不承诺更新频率。</p>" +
        "</section>" +
        '<section class="panel panel-note">' +
          "<h3>需要注意</h3>" +
          "<p>小大题笔记主要用于凝练教材重点、梳理知识框架、规范答题表达 减少自行整理资料的时间成本；但不能代替理解、背诵和练习 也不代表专业课会因此变得轻松。</p>" +
          "<p>每个人的基础、时间和背诵速度不同 因此不承诺、也不代为规划<span class=\"hot\">“每天背多少页”</span><span class=\"hot\">“多久完成一轮”</span>等个人进度。具体使用方法请先阅读笔记前言及《背诵笔记使用建议》。</p>" +
          "<p class=\"hot\">答疑仅围绕所购笔记及笔记使用方法展开 不包含一对一督导 每日学习安排 背诵页码规划 学习时长分配 个人复习进度设计 也不涉及答题排版布局相关问题 仅针对知识点本身答疑 感谢理解。</p>" +
        "</section>" +
        '<section class="panel panel-price">' +
          "<h3>价格规则</h3>" +
          "<p>单本笔记价格 = 120 元底价 + 0.1 × 对应笔记页码数。</p>" +
          "<p>例如 一本笔记 398 页 价格 = 120 + 0.1 × 398 = <b class=\"hot\">159.8 元</b>。</p>" +
          "<p>每本按自己的页数单独计价 选中多本后 总价为各本价格相加。</p>" +
          "<p class=\"hot\">拍下→不支付→我改价→改价后支付→添加微信oddpd925→资料确认。</p>" +
        "</section>" +
        '<section class="panel panel-stop">' +
          "<h3>购买及使用说明</h3>" +
          "<p>资料及群二维码发送后 <span class=\"hot\">不接受因<span class=\"hot\">“内容多、难背、时间不足”</span>等个人原因退款</span>。</p>" +
          "<p>答疑以微信／群聊留言为主 看到就会回复 不属于实时在线<span class=\"hot\">“服务”</span>。</p>" +
          "<p>笔记及群内原创资料、个人情况仅限本人学习使用或了解知情 <span class=\"hot\">请勿二传、拼单、倒卖或公开传播</span>；如有侵权 将依法维权。</p>" +
        "</section>" +
        "<h3>关于这个价格</h3>" +
        '<p><span class="mark">第一 是信息差。</span>笔记本身就是我已经筛选、整理过的信息 省下的是大家自己搜集资料、辨别重点、反复试错的时间成本。</p>' +
        '<p><span class="mark">第二 是后续服务。</span>笔记相关的问题我都会尽量回复 后续有需要调整、补充的地方 也会继续处理。不能说是什么<span class="hot">“高规格服务”</span> 但至少我会对自己整理出来的东西负责。网上价格更高的资料很多 内容是否陈旧、是否拼凑、是否有人后续负责 同学们可以货比三家、自行判断。</p>' +
        '<p><span class="mark">第三 我自己也是这样一路过来的。</span>考研本身就会产生教材、资料、打印、课程等各种支出。哪些钱值得花、哪些没必要花 每个人都会有自己的判断。</p>' +
        "<p>这个价格算不上便宜 所以我能做的 就是尽量让内容和后续都对得起这个价格。从目前收到的反馈来看 至少我确实没有辜负这份定价。</p>" +
        '<section class="panel panel-stop">' +
          "<h3>不接受的购买</h3>" +
          "<p><span class=\"hot\">不接受售出给学长学姐、机构组织</span>。目前<span class=\"hot\">“考研笔记 / 机构 / 辅导 / 班级”</span>等市场鱼龙混杂 本人不参与低质内容竞争 也<span class=\"hot\">不接受倒卖、搬运或机构批量采购</span>。</p>" +
          "<p>从现在起购买笔记 可能我会随机核验；我没有表示怀疑的 不会核验。（主要针对小号或水军号）</p>" +
          "<p>如果你是学长学姐或是其他什么考研机构 请拿实力做事 而不是靠窃取他人成果！</p>" +
        "</section>" +
        '<p class="close-line">认真做内容 也只把内容交给真实备考的人。</p>' +
        "<p>选择相互 理解至上。如果暂时不需要 也欢迎继续留意后续经验分享。</p>" +
        '<p class="dated">2026年9月23日星期三</p>' +
      "</article>" +
      '<article class="notice faq" id="faq">' +
        "<h2>常见疑问</h2>" +
        '<p class="kicker">常见疑问小大题</p>' +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">1.</span>小大题到底是什么？</h3>" +
          "<p>小大题是按指定考研专业课教材 整理成<span class=\"hot\">“小题＋大题”</span>的命题式笔记。</p>" +
          "<p>它要跨越的 是教材内容与考场所谓<span class=\"hot\">“标准答案”</span>之间那段看不见的距离：读懂教材 只是完成了知识输入；把知识在有限的考试时间内转化为规范、让人眼前一亮的表达 才算有效备考。它不是教材缩写本（据观察 目前市面上的笔记 尤其是换书后某些被整理出来的笔记 多是教材原封不动的复制粘贴 就冠以<span class=\"hot\">“重点”</span><span class=\"hot\">“考点”</span>名称 同学们可自行比对） 也不是真题汇编 而是一次主动的原创整理——把零散知识重新放入题型结构之中 变成可以记忆、可以提取、可以迁移的答案体系。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">2.</span>小题和大题分别对应什么？</h3>" +
          "<p>基于这一考虑 笔记按照<span class=\"hot\">“小题”</span>和<span class=\"hot\">“大题”</span>两个部分组织。</p>" +
          "<p>小题主要对应名词解释及基础知识考查。每个知识点先用完整定义回答<span class=\"hot\">“它是什么”</span> 再围绕本质属性、核心内容、适用对象、基本特征或理论意义展开 建立<span class=\"hot\">“知识点名称—核心定义—主要内涵”</span>之间的稳定联系。小题中的五个阐释 同时也是判断、辨析和选择的可能出题方向 放在这里 不仅可以作为名词解释的理解 也可以作为判断、辨析、选择题的作答依据。</p>" +
          "<p>大题主要以简答题形式呈现。论述题、案例分析题 其实就是简答题的扩展版。简答题的命题方式包括比较、评价、意义、原因、问题对策和材料分析。每道题通常按照<span class=\"hot\">“开头界定—分点展开—总结提升”</span>来组织。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">3.</span>要不要还看教材？</h3>" +
          "<p>时间宽裕的话 可以看；反之可以不看。教材按学科体系展开 重视概念的生成、理论的演进、观点的论证与知识的联系；考试则要求在有限时间内识别题型、判断范围、组织层次 并以准确、完整、规范的语言呈现答案。小大题管后半段 教材管前半段。</p>" +
          "<p>一个概念的定义可能出现于章节开头 其特征分散在后文 作用、意义和评价又隐藏在其他段落之中。第一轮对照教材 是为了知道这句话从哪来；第二轮以小大题为主 是为了写得出来。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">4.</span>是最全面的梳理吗？</h3>" +
          "<p>不说绝对 至少是当前最全的梳理之一。除了正文以外 有些小大题笔记中出现的<span class=\"hot\">“补充资料”</span>就是教材章节内容后面的<span class=\"hot\">“章末阅读”</span><span class=\"hot\">“拓展”</span><span class=\"hot\">“专栏”</span><span class=\"hot\">“学习卡片”</span><span class=\"hot\">“案例”</span>等。教材每一处 本人都做了详细的挖掘与研判。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">5.</span>是否适配报考院校？</h3>" +
          "<p>经过多次院校真题匹配 小大题与所有报考院校适配程度均在 <b>90%</b> 以上；因为小大题的整理逻辑 本身就是建立在教材之上 只要报考院校指定的是对应这本小大题的参考教材 就可以使用。教材上的要点梳理是不变的 唯一变的只是考试题型、分数而已。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">6.</span>如何背诵？感觉太厚了</h3>" +
          "<p>群内会有相关背诵建议。小题如何背诵、大题如何背诵；但实际要根据自身背书能力与习惯调整。简单总结一下用法是：先掌握骨架 再补充表达。小题先记住核心定义和提示词；大题先判断题干问了几个层面。不要从第一页逐字背到最后一页。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">7.</span>学校参考书版本和笔记不一致怎么办？</h3>" +
          "<p>一般来讲 新版本会比老版本更适用考试。有些教材的版本更新也只是对其章节案例的更新 对核心知识的改动甚少甚至全无。但何艳玲老师第二版 较第一版而言 改动较大 可见本人对新老版本的分析转帖。例如学校指定第三版、小大题是第四版的 一般仍可使用。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">8.</span>能不能发给同学、传到网盘？</h3>" +
          '<p class="ban">不能。全书仅限购买者本人打印学习；翻印、扫描、上传、拼团共享、转售、改名使用都不允许。</p>' +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">9.</span>用了就能拿高分吗？</h3>" +
          "<p>真正可靠的记忆来自理解 真正稳定的答案来自结构。逐字背诵能够帮助我们熟悉语言 逻辑理解则能保证我们在忘记个别句子时继续作答。所以小大题不保证拿高分 也不是押中原题的清单。（但多项验证表明 多所院校的真题 都能在小大题上找到原题。）</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">10.</span>跨考生能不能直接用？</h3>" +
          "<p>能用 而且往往更需要。跨考缺的是教材秩序和题型感觉。据反馈 小大题小题部分对概念的解释完备、对大题要点的阐释准而优。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">11.</span>小大题笔记与其他资料的差异</h3>" +
          "<p>常见差异有四条。第一 只依据指定教材 不从别的书、论文或常识里补观点。第二 小题阐释固定为五点制（加深概念理解 应对辨析、判断、选择） 大题严格保留教材一级要点数量。第三 目录收到每一道小题和大题题目 方便按题检索。第四 复刻<span class=\"hot\">“答卷”</span>呈现、工整、美观。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">12.</span>关于教材知识点与院校真题的对应关系</h3>" +
          "<p>《小大题》按照指定教材的知识结构、内容层次及一般命题规律进行题型化整理 并不将教材中的每一个知识点同时设置为名词解释、简答题和论述题。同一知识点可能被不同院校以不同题型考查 因此 笔记中的题型划分不代表该知识点只能以相应题型命题。</p>" +
          "<p>对于已收录的知识点 提供内容理解、教材依据及笔记使用方面的答疑；对于特定院校历年真题的逐题匹配、专项答案扩写、个性化题型转换及新增答案编制 不属于常规答疑服务范围。院校新增真题及考情反馈可作为后续版本优化的参考 但不构成即时增补或更新承诺。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">13.</span>适合谁用？不适合谁？</h3>" +
          '<p class="fit">适合：目标院校指定了这本参考书；愿意把专业课当成<span class="hot">“写出完整答案”</span>来准备的人；跨考需要从零建立题型感的人；二战发现<span class="hot">“看过但写不出”</span>的人。</p>' +
          '<p class="unfit">不适合：只想要几页关键词、希望一份笔记覆盖所有学校所有书、或者指望买完就不用自己默写的人。</p>' +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">14.</span>目录怎么用才对？</h3>" +
          "<p>把它当检索表 抽背单。第一轮按章往下读；第二轮按题目打勾；考前按<span class=\"hot\">“今天默哪几题”</span>跳页。目录里章、部分、主题加粗 1.题目不加粗 是为了同学们自行勾画 化为己用。</p>" +
        "</section>" +
        '<section class="faq-item">' +
          "<h3><span class=\"qnum\">15.</span>教材只写了三点和四点 笔记为什么有五点？</h3>" +
          "<p>先完整保留教材原有要点 再从该书上下文做解释性补足。补出的要点均能从教材得到支持 本人并没有另起炉灶加新理论、新观点。这叫<span class=\"hot\">“补足”</span> 不是<span class=\"hot\">“编造”</span>。此外 还可能是来自本书作者的学术论文观点。</p>" +
        "</section>" +
        '<section class="afterword">' +
          "<h3>写在后面</h3>" +
          "<p>笔记不便宜 但笔记优质、呈现亮眼 持续吸引着备考的同学们前来咨询与购买；期间收获不少肯定与支持。此外 笔记附带的赠送资料让不少同学发出<span class=\"hot\">“物超所值”</span>的感叹。</p>" +
          "<p>谨以一个过来人的身份 把曾经走过的弯路、反复验证的方法和逐渐建立的答案体系留在这套笔记中。希望它能够帮助你：少一些面对厚重教材时的茫然 多一些知道从何入手的笃定；少一些资料不断增加的焦虑 多一些知识逐渐清晰的踏实；少一些考场落笔时的迟疑 多一些胸中有序、笔下有言的从容。</p>" +
          "<p>愿你：合上教材以后依然能够说清知识；面对变化的题目依然能够找到逻辑；走进考场之际 曾经读过、理解过、背诵过和默写过的每一页 都能在那时被铿锵落笔。</p>" +
        "</section>" +
      "</article>";
    window.scrollTo(0, 0);
  }

  function bookLead(book) {
    return [book.subject, "全书 " + book.pages + " 页", "样张 " + stripOf(book).length + " 页"].join(" · ");
  }

  function renderBook(book) {
    const sections = [
      ["front", "壹", "封面与开头部分"],
      ["toc", "贰", "目录部分"],
      ["body", "叁", "正文部分"],
    ];
    const sheets = sections.map(function (item) {
      const pages = book[item[0]] || [];
      if (!pages.length) return "";
      const figs = pages.map(function (page, index) {
        const loading = index < 2 ? "eager" : "lazy";
        return (
          '<figure class="sheet"><button type="button" data-page="' + page + '">' +
            '<img src="' + esc(pageSrc(book, page)) + '" alt="' + esc(displayTitle(book)) + " 第 " + page + ' 页" loading="' + loading + '">' +
          "</button><figcaption>第 " + page + " 页 / 共 " + book.pages + " 页</figcaption></figure>"
        );
      }).join("");
      return (
        '<div class="section-head"><span class="num">' + item[1] + '</span><h3>' + item[2] + "</h3></div>" +
        figs
      );
    }).join("");
    app.innerHTML =
      '<header class="top"><div class="wrap top-row">' +
        headerBrand(true) +
        navHtml() +
      "</div></header>" +
      '<article class="book">' +
        "<h2>" + esc(displayTitle(book)) + "</h2>" +
        '<p class="lead">' + esc(bookLead(book)) + "</p>" +
        waitNote() +
        sheets +
      "</article>";
    window.scrollTo(0, 0);
  }

  function renderLight(book) {
    const pages = stripOf(book);
    if (state.light < 0 || state.light >= pages.length) return;
    const page = pages[state.light];
    removeLight();
    const node = document.createElement("div");
    node.className = "light";
    node.innerHTML =
      "<header><span>" + esc(displayTitle(book)) + "</span><button type=\"button\" data-close=\"1\">关闭</button></header>" +
      '<div class="stage"><img src="' + esc(pageSrc(book, page)) + '" alt="第 ' + page + ' 页"></div>' +
      "<footer><button type=\"button\" data-step=\"-1\">上一页</button><span>第 " + page + " 页 · " + (state.light + 1) + " / " + pages.length + "</span><button type=\"button\" data-step=\"1\">下一页</button></footer>";
    document.body.appendChild(node);
    document.body.style.overflow = "hidden";
  }

  function removeLight() {
    const node = document.querySelector(".light");
    if (node) node.remove();
    document.body.style.overflow = "";
  }

  function closeLight() {
    state.light = -1;
    state.paperLight = -1;
    state.paperKind = "";
    state.feedbackLight = -1;
    removeLight();
  }

  function paperFileOf(kind) {
    if (kind === "guide") {
      return { title: "试卷购买说明", pages: ["papers/p002.jpg", "papers/p003.jpg"] };
    }
    return { title: "样卷", pages: ["papers/p001.jpg"] };
  }

  function renderPaperLight() {
    const file = paperFileOf(state.paperKind);
    const total = file.pages.length;
    if (state.paperLight < 0 || state.paperLight >= total) return;
    const page = state.paperLight + 1;
    const src = file.pages[state.paperLight];
    const pager = total > 1
      ? "<button type=\"button\" data-step=\"-1\">上一页</button><span>第 " + page + " 页 · " + page + " / " + total + "</span><button type=\"button\" data-step=\"1\">下一页</button>"
      : "<span>第 1 页</span>";
    removeLight();
    const node = document.createElement("div");
    node.className = "light";
    node.innerHTML =
      "<header><span>" + esc(file.title) + "</span><button type=\"button\" data-close=\"1\">关闭</button></header>" +
      '<div class="stage"><img src="' + src + '" alt="' + esc(file.title) + "第 " + page + ' 页"></div>' +
      "<footer>" + pager + "</footer>";
    document.body.appendChild(node);
    document.body.style.overflow = "hidden";
  }

  function fileIcon(kind) {
    var marks = kind === "guide"
      ? '<path d="M9 16.5h12" stroke-width="2.1"/><path d="M9 22h12M9 26.5h8"/>'
      : '<path d="M9 17h12M9 22h12M9 27h8"/>';
    return '<svg class="file-ico" viewBox="0 0 32 40" aria-hidden="true">' +
      '<path d="M6.8 2.2h12.2L25.8 9.1V34.4a3.4 3.4 0 0 1-3.4 3.4H6.8a3.4 3.4 0 0 1-3.4-3.4V5.6a3.4 3.4 0 0 1 3.4-3.4z" fill="#ffffff" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<path d="M18.7 2.5v6.6h6.7" fill="#e7e7e7" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>' +
      '<g fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round">' + marks + "</g></svg>";
  }

  function fileButton(kind, name) {
    return '<button class="paper-file" type="button" data-paper-file="' + kind + '">' + fileIcon(kind) + '<span class="file-copy"><span class="file-name">' + name + '</span><span class="file-meta">点开预览</span></span></button>';
  }

  function renderPapers() {
    const groups = sortedPaperGroups();
    const body = groups.map(function (group) {
      const rows = group.items.map(function (item) {
        return '<li class="paper-row"><button class="paper-title" type="button" data-outline="' + esc(item.title) + '"><span class="paper-title-name">' + esc(item.title) + '</span><span class="paper-outline-cue">题型预览</span></button>' +
          '<table class="qty"><thead><tr><th>供量/余量</th></tr></thead><tbody><tr><td>' + esc(item.qty) + "</td></tr></tbody></table></li>";
      }).join("");
      const order = group.subject === "公共管理学"
        ? '<p class="paper-order">请在小红书(奇怪的下午茶派对-主页<span class="hot">“服务”</span>)下单→选择<span class="hot">“27考研预测卷一套”</span>→<span class="hot">直接支付</span>→<span class="hot">微信(oddpd925)</span>联系发送→<span class="hot">小红书确认收货</span>。</p>'
        : "";
      return '<section class="paper-group">' + order + "<h3>" + esc(group.subject) + " <em>" + group.items.length + "</em></h3><ul class=\"paper-list\">" + rows + "</ul></section>";
    }).join("");
    app.innerHTML =
      '<header class="top"><div class="wrap top-row">' +
        headerBrand(true) +
        navHtml() +
      "</div></header>" +
      '<article class="papers">' +
        "<h2>27预测卷</h2>" +
        '<p class="papers-lead">' + esc(paperNote()) + "</p>" +
        waitNote() +
        '<div class="paper-read"><div class="paper-sample">' + fileButton("sample", "样卷") +
          '<p class="paper-sample-note">点击下方对应院校 查看该校预测卷的题型设计。</p></div>' +
          '<span class="paper-guide">' +
          fileButton("guide", "点击阅读试卷购买说明") + "</span></div>" +
        body +
      "</article>";
    window.scrollTo(0, 0);
  }

  function cnIndex(n) {
    var digits = "一二三四五六七八九十";
    if (n >= 1 && n <= 10) return digits.charAt(n - 1);
    if (n < 20) return "十" + digits.charAt(n - 11);
    return String(n);
  }

  function outlineOf(title) {
    var list = window.PAPER_OUTLINES || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].title === title) return list[i];
    }
    return null;
  }

  function closeOutline() {
    state.outline = "";
    var node = document.querySelector(".outline-layer");
    if (node) node.remove();
    if (!state.pickedOpen) document.body.style.overflow = "";
  }

  function showOutline(title) {
    var item = outlineOf(title);
    closeOutline();
    if (!item) return;
    state.outline = title;
    var school = title.split(" ")[0];
    var round = (title.match(/预测卷[（(][一二三][）)]/) || [""])[0];
    var parts = item.parts.map(function (part) {
      var sections = part.sections.map(function (section, index) {
        var blanks = "";
        for (var n = 1; n <= section[1]; n++) blanks += "<li>" + n + ".</li>";
        return '<div class="outline-sec"><p>' + cnIndex(index + 1) + "、" + esc(section[0]) + "</p><ol>" + blanks + "</ol></div>";
      }).join("");
      var code = part.code ? "<span>" + esc(part.code) + "</span>" : "";
      return '<section class="outline-part"><p class="outline-sub">' + esc(part.subject) + code + "</p>" + sections + "</section>";
    }).join("");
    var node = document.createElement("div");
    node.className = "outline-layer";
    node.innerHTML = '<article class="outline-sheet" role="dialog" aria-modal="true" aria-label="题型预览"><button class="pick-close outline-close" type="button" data-outline-close="1">关闭</button><h2>' + esc(school) + "</h2>" + (round ? '<p class="outline-round">' + esc(round) + "</p>" : "") + parts + "</article>";
    document.body.appendChild(node);
    document.body.style.overflow = "hidden";
  }

  function renderFeedbackLight() {
    var items = window.FEEDBACK || [];
    if (state.feedbackLight < 0 || state.feedbackLight >= items.length) return;
    var item = items[state.feedbackLight];
    var pager = items.length > 1
      ? "<button type=\"button\" data-step=\"-1\">上一张</button><span>" + (state.feedbackLight + 1) + " / " + items.length + "</span><button type=\"button\" data-step=\"1\">下一张</button>"
      : "<span>1 / 1</span>";
    removeLight();
    var node = document.createElement("div");
    node.className = "light";
    node.innerHTML =
      "<header><span>" + esc(item.caption) + "</span><button type=\"button\" data-close=\"1\">关闭</button></header>" +
      '<div class="stage"><img src="feedback/' + esc(item.file) + '" alt="' + esc(item.caption) + '"></div>' +
      "<footer>" + pager + "</footer>";
    document.body.appendChild(node);
    document.body.style.overflow = "hidden";
  }

  function renderFeedback() {
    var items = window.FEEDBACK || [];
    var body = items.map(function (item, index) {
      return '<figure class="feedback-shot"><button type="button" data-feedback="' + index + '"><img src="feedback/' + esc(item.file) + '" alt="' + esc(item.caption) + '" loading="lazy"></button><figcaption>' + esc(item.caption) + "</figcaption></figure>";
    }).join("");
    app.innerHTML =
      '<header class="top"><div class="wrap top-row">' +
        headerBrand(true) +
        navHtml() +
      "</div></header>" +
      '<article class="feedback-col">' +
        "<h2>反馈专栏</h2>" +
        waitNote() +
        '<div class="feedback-grid">' + body + "</div>" +
      "</article>";
    window.scrollTo(0, 0);
  }

  function render() {
    closeLight();
    closeOutline();
    const id = currentId();
    if (id === "notice") renderNotice();
    else if (id === "feedback") renderFeedback();
    else if (id === "papers" || id === "request") {
      if (!PAPERS_OPEN) {
        if (location.hash) location.hash = "";
        else renderIndex();
      } else renderPapers();
    } else {
      const book = id ? findBook(id) : null;
      if (book && !book.locked) renderBook(book);
      else renderIndex();
    }
    syncSettle();
  }

  app.addEventListener("click", function (event) {
    const home = event.target.closest("[data-home]");
    if (home) {
      state.scroll = 0;
      if (location.hash) location.hash = "";
      else render();
      return;
    }
    const goto = event.target.closest("[data-goto]");
    if (goto) {
      const key = goto.getAttribute("data-goto");
      if (key === "papers" && !PAPERS_OPEN) return;
      const next = "#/" + key;
      if (location.hash !== next) location.hash = next;
      else render();
      return;
    }
    const chip = event.target.closest("[data-subject]");
    if (chip) {
      state.subject = chip.getAttribute("data-subject");
      state.scroll = 0;
      renderIndex();
      return;
    }
    if (event.target.classList && event.target.classList.contains("pick-layer")) {
      state.pickedOpen = false;
      syncPickLayer();
      return;
    }
    const pick = event.target.closest("[data-pick]");
    if (pick) {
      const action = pick.getAttribute("data-pick");
      if (action === "toggle") {
        state.picking = !state.picking;
        if (!state.picking) state.pickedOpen = false;
        paintCatalog();
        syncPickLayer();
        return;
      }
      if (action === "done") {
        if (!pickedIds().length) return;
        state.pickedOpen = true;
        syncPickLayer();
        return;
      }
      if (action === "close") {
        state.pickedOpen = false;
        syncPickLayer();
      }
      return;
    }
    const outlineBtn = event.target.closest("[data-outline]");
    if (outlineBtn) {
      showOutline(outlineBtn.getAttribute("data-outline"));
      return;
    }
    const card = event.target.closest("[data-id]");
    if (card) {
      if (state.picking && !card.closest(".pick-layer")) {
        const id = card.getAttribute("data-id");
        if (state.picked[id]) delete state.picked[id];
        else state.picked[id] = true;
        paintCatalog();
        syncSettle();
        return;
      }
      state.scroll = window.scrollY;
      location.hash = "#/" + card.getAttribute("data-id");
      return;
    }
    const paperFile = event.target.closest("[data-paper-file]");
    if (paperFile) {
      if (!PAPERS_OPEN) return;
      state.paperKind = paperFile.getAttribute("data-paper-file") || "sample";
      state.paperLight = 0;
      renderPaperLight();
      return;
    }
    const feedbackShot = event.target.closest("[data-feedback]");
    if (feedbackShot) {
      state.feedbackLight = Number(feedbackShot.getAttribute("data-feedback"));
      state.light = -1;
      state.paperLight = -1;
      renderFeedbackLight();
      return;
    }
    const shot = event.target.closest("[data-page]");
    if (shot) {
      const book = findBook(currentId());
      if (!book) return;
      const page = Number(shot.getAttribute("data-page"));
      state.light = stripOf(book).indexOf(page);
      renderLight(book);
    }
  });

  document.addEventListener("click", function (event) {
    if (event.target.classList && event.target.classList.contains("outline-layer")) {
      closeOutline();
      return;
    }
    if (event.target.closest("[data-outline-close]")) {
      closeOutline();
      return;
    }
    const close = event.target.closest("[data-close]");
    const step = event.target.closest("[data-step]");
    if (close) {
      closeLight();
      return;
    }
    if (!step) return;
    if (state.feedbackLight >= 0) {
      var totalFeedback = (window.FEEDBACK || []).length;
      state.feedbackLight = (state.feedbackLight + Number(step.getAttribute("data-step")) + totalFeedback) % totalFeedback;
      renderFeedbackLight();
      return;
    }
    if (state.paperLight >= 0) {
      const total = paperFileOf(state.paperKind).pages.length;
      state.paperLight = (state.paperLight + Number(step.getAttribute("data-step")) + total) % total;
      renderPaperLight();
      return;
    }
    const book = findBook(currentId());
    if (!book) return;
    const pages = stripOf(book);
    state.light = (state.light + Number(step.getAttribute("data-step")) + pages.length) % pages.length;
    renderLight(book);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      if (document.querySelector(".light")) {
        closeLight();
        return;
      }
      if (document.querySelector(".outline-layer")) {
        closeOutline();
        return;
      }
      if (state.pickedOpen) {
        state.pickedOpen = false;
        syncPickLayer();
      }
      return;
    }
    if (!document.querySelector(".light")) return;
    if (state.feedbackLight >= 0 && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      var totalFeedback = (window.FEEDBACK || []).length;
      var feedbackDelta = event.key === "ArrowLeft" ? -1 : 1;
      state.feedbackLight = (state.feedbackLight + feedbackDelta + totalFeedback) % totalFeedback;
      renderFeedbackLight();
      return;
    }
    if (state.paperLight >= 0 && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      const total = paperFileOf(state.paperKind).pages.length;
      const delta = event.key === "ArrowLeft" ? -1 : 1;
      state.paperLight = (state.paperLight + delta + total) % total;
      renderPaperLight();
      return;
    }
    const book = findBook(currentId());
    if (!book) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const pages = stripOf(book);
      const delta = event.key === "ArrowLeft" ? -1 : 1;
      state.light = (state.light + delta + pages.length) % pages.length;
      renderLight(book);
    }
  });

  window.addEventListener("hashchange", render);
  render();
})();
