/* hitch website. Plain JavaScript, no dependencies, nothing sent anywhere except a read of
   the public release feed (to show the newest version and link its files). */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* ---------- the systems (from catalog/catalog.toml and the boot tests) ---------- */
  var SYSTEMS = [
    { id: "ubuntu", name: "Ubuntu", rel: "26.10 · 26.04 LTS · 24.04 LTS · 22.04 LTS", eds: "Desktop, Server and ten flavours: Kubuntu, Xubuntu, Lubuntu, MATE, Budgie, Studio, Unity, Cinnamon, Edubuntu, Kylin", sb: "on", f: ["sb", "lts"], tint: "#F8DACB", accent: "#E95420" },
    { id: "fedora", name: "Fedora", rel: "45 · 44", eds: "Workstation, KDE Plasma, 12 Spins, 8 Labs, and Atomic: Silverblue, Kinoite, Sway, Budgie, COSMIC", sb: "on", f: ["sb", "atomic"], tint: "#D4E7F6", accent: "#3A8FD6" },
    { id: "debian", name: "Debian", rel: "13 “trixie”", eds: "GNOME, KDE Plasma, Xfce, Cinnamon, MATE, LXQt, LXDE", sb: "on", f: ["sb", "lts"], tint: "#F7D8DF", accent: "#A81D33" },
    { id: "arch", name: "Arch Linux", rel: "Rolling", eds: "12 desktops: KDE Plasma, GNOME, Hyprland, Sway, i3, COSMIC, Xfce and more", sb: "off", f: ["rolling"], tint: "#D2ECFA", accent: "#1793D1" },
    { id: "linuxmint", name: "Linux Mint", rel: "22.3 · 21.3 · LMDE 7", eds: "Cinnamon, MATE, Xfce, and LMDE", sb: "on", f: ["sb", "lts"], tint: "#DDEDCB", accent: "#559A2B" },
    { id: "bazzite", name: "Bazzite", rel: "Stable", eds: "KDE Plasma, GNOME, NVIDIA, and Deck / handheld", sb: "key", f: ["atomic", "gaming"], tint: "#E3D9FA", accent: "#8B5CF6" },
    { id: "kali", name: "Kali Linux", rel: "2026.3", eds: "The live desktop, from your own ISO", sb: "off", f: ["rolling"], tint: "#D5E0F2", accent: "#2653A8" },
    { id: "cachyos", name: "CachyOS", rel: "Rolling", eds: "11 desktops: KDE Plasma, GNOME, Hyprland, COSMIC, Sway and more", sb: "off", f: ["rolling", "gaming"], tint: "#C9EAE2", accent: "#0E9479" },
    { id: "popos", name: "Pop!_OS", rel: "26.04 · 24.04", eds: "Intel/AMD and NVIDIA graphics, with its own recovery partition", sb: "off", f: ["lts"], tint: "#CFEBEF", accent: "#1C96A5" },
    { id: "opensuse", name: "openSUSE", rel: "Tumbleweed · Leap 16.0", eds: "KDE Plasma, GNOME, Xfce", sb: "on", f: ["sb", "rolling"], tint: "#DFF0CF", accent: "#64A625" },
    { id: "zorin", name: "Zorin OS", rel: "18 · 17", eds: "Core", sb: "on", f: ["sb", "lts"], tint: "#CFEAFA", accent: "#168ED0" },
    { id: "nixos", name: "NixOS", rel: "26.11 · 26.05", eds: "GNOME, KDE Plasma, Xfce, Minimal", sb: "off", f: [], tint: "#D9E1F3", accent: "#5277C3" },
    { id: "windows", name: "Windows To Go", rel: "Windows 11 · 10", eds: "From your own ISO, any edition. Windows that runs from a USB drive", sb: "on", f: ["sb"], tint: "#DCE6F0", accent: "#2B6CB0" }
  ];
  var SB_TAG = { on: ["Secure Boot ✓", ""], off: ["Secure Boot off", "warn"], key: ["Enrol its key once", "warn"] };
  var byId = {};
  SYSTEMS.forEach(function (s) { byId[s.id] = s; });

  var state = { sys: SYSTEMS[0], count: 3, writing: false, timer: null };

  function setAccent(el, s) {
    el.style.setProperty("--accent", s.accent);
    el.style.setProperty("--tint", s.tint);
  }

  /* ---------- light or dark ---------- */
  var root = document.documentElement, themeBtn = $("#theme-btn");
  function themeLabel() {
    themeBtn.setAttribute("aria-label", root.dataset.theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
  }
  themeLabel();
  themeBtn.addEventListener("click", function () {
    var next = root.dataset.theme === "dark" ? "light" : "dark";
    function flip() {
      root.dataset.theme = next;
      try { localStorage.setItem("hitch-theme", next); } catch (e) { }
      themeLabel();
    }
    if (reduce) { flip(); return; }
    // The new theme spreads out from the button as a circle, where the browser can.
    if (document.startViewTransition) {
      var r = themeBtn.getBoundingClientRect();
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      var end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      var t = document.startViewTransition(flip);
      t.ready.then(function () {
        root.animate(
          { clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + end + "px at " + x + "px " + y + "px)"] },
          { duration: 620, easing: "cubic-bezier(.2, .8, .2, 1)", pseudoElement: "::view-transition-new(root)" }
        );
      }).catch(function () { });
      return;
    }
    root.classList.add("theming");
    setTimeout(function () { root.classList.remove("theming"); }, 450);
    flip();
  });
  // Follow the system's setting until a choice is made here.
  if (window.matchMedia) {
    var mq = matchMedia("(prefers-color-scheme: dark)");
    var follow = function (e) {
      try { if (localStorage.getItem("hitch-theme")) return; } catch (x) { }
      root.dataset.theme = e.matches ? "dark" : "light"; themeLabel();
    };
    if (mq.addEventListener) mq.addEventListener("change", follow);
  }

  /* ---------- nav ---------- */
  var nav = $(".nav");
  function onScroll() { nav.classList.toggle("is-scrolled", window.scrollY > 8); }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- hero: system picker ---------- */
  var sysBtn = $("#sys-btn"), sysMenu = $("#sys-menu"), sysName = $("#sys-name");
  SYSTEMS.forEach(function (s) {
    var li = document.createElement("li");
    li.setAttribute("role", "option");
    li.dataset.id = s.id;
    li.tabIndex = -1;
    li.innerHTML = '<span class="dot" style="background:' + s.accent + '"></span>' + s.name + "<small>" + s.rel.split(" · ")[0] + "</small>";
    li.addEventListener("click", function () { pick(s.id); closeMenu(); sysBtn.focus(); });
    li.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); li.click(); }
      if (e.key === "ArrowDown") { e.preventDefault(); (li.nextElementSibling || li).focus(); }
      if (e.key === "ArrowUp") { e.preventDefault(); (li.previousElementSibling || li).focus(); }
      if (e.key === "Escape") { closeMenu(); sysBtn.focus(); }
    });
    sysMenu.appendChild(li);
  });
  function openMenu() {
    sysMenu.hidden = false;
    sysBtn.setAttribute("aria-expanded", "true");
    var cur = $('li[data-id="' + state.sys.id + '"]', sysMenu);
    if (cur) cur.focus();
  }
  function closeMenu() { sysMenu.hidden = true; sysBtn.setAttribute("aria-expanded", "false"); }
  sysBtn.addEventListener("click", function (e) { e.stopPropagation(); if (sysMenu.hidden) openMenu(); else closeMenu(); });
  document.addEventListener("click", function (e) { if (!sysMenu.hidden && !sysMenu.contains(e.target)) closeMenu(); });

  function pick(id) {
    var s = byId[id];
    if (!s) return;
    state.sys = s;
    sysName.textContent = s.name;
    setAccent(sysBtn, s);
    $$("li", sysMenu).forEach(function (li) { li.setAttribute("aria-selected", li.dataset.id === id ? "true" : "false"); });
    resetDrives();
  }

  /* ---------- hero: drive count and the write demo ---------- */
  var out = $("#count-out"), minus = $("#count-minus"), plus = $("#count-plus"), word = $("#count-word");
  var drivesEl = $("#drives"), note = $("#stage-note"), writeBtn = $("#write-btn"), stage = $("#stage");
  function setCount(n) {
    state.count = Math.max(1, Math.min(8, n));
    out.textContent = state.count;
    out.classList.remove("bump"); void out.offsetWidth; out.classList.add("bump");
    minus.disabled = state.count === 1;
    plus.disabled = state.count === 8;
    word.textContent = state.count === 1 ? "drive." : "drives.";
    resetDrives();
  }
  minus.addEventListener("click", function () { setCount(state.count - 1); });
  plus.addEventListener("click", function () { setCount(state.count + 1); });

  /* A mix of what people really plug in, not only sticks. */
  var KINDS = [
    ["stick", "USB stick"], ["ssd", "Portable SSD"], ["hdd", "External HDD"],
    ["sata", "SSD + SATA adapter"], ["nvme", "NVMe enclosure"], ["stick", "USB stick"],
    ["hdd", "External HDD"], ["ssd", "Portable SSD"]
  ];
  // Where each kind's port is (x, from the left of a 128 x 64 box): its cable leaves there,
  // droops, and ends in a plug lying on the desk.
  var PORT = { ssd: 62, hdd: 38, sata: 33, nvme: 36 };
  function cord(kind) {
    var x = PORT[kind];
    if (!x) return "";
    var end = Math.max(16, x - 26);
    return '<svg class="cord" viewBox="0 0 128 64" aria-hidden="true">' +
      '<path class="wire" d="M' + x + ' 32 C' + (x - 14) + ' 32 ' + (x - 10) + ' 57 ' + (end + 2) + ' 57 L' + (end - 2) + ' 57"/>' +
      '<path class="boot" d="M' + (x - 1) + ' 32 h-4"/>' +
      '<rect class="head" x="' + (end - 13) + '" y="53" width="11" height="8" rx="2"/>' +
      '<rect class="tip" x="' + (end - 19) + '" y="54.5" width="7" height="5" rx="1"/></svg>';
  }
  function resetDrives() {
    clearInterval(state.timer);
    state.writing = false;
    setAccent(stage, state.sys);
    drivesEl.innerHTML = "";
    drivesEl.dataset.size = state.count <= 3 ? "l" : state.count <= 5 ? "m" : "s";
    for (var i = 1; i <= state.count; i++) {
      var d = document.createElement("div");
      d.className = "drive";
      d.style.animationDelay = (i - 1) * 40 + "ms";
      var k = KINDS[i - 1];
      d.dataset.kind = k[1];
      d.title = k[1];
      d.innerHTML = '<div class="dev dev-' + k[0] + '">' + cord(k[0]) + '<span class="plug"></span><div class="body"><div class="fill"></div><span class="led"></span>' +
        '<span class="ok"><svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div></div>' +
        '<span class="host">Drive ' + i + '</span><span class="pct">' + k[1] + '</span>';
      drivesEl.appendChild(d);
    }
    note.textContent = state.count === 1
      ? "One drive with " + state.sys.name + ". Press Write to see it."
      : state.count + " drives, one build of " + state.sys.name + ". Press Write to see them go together.";
    writeBtn.textContent = state.count === 1 ? "Write it" : "Write them";
    writeBtn.disabled = false;
  }

  writeBtn.addEventListener("click", function () {
    if (state.writing) return;
    var drives = $$(".drive", drivesEl);
    if (drives[0] && drives[0].classList.contains("is-done")) { resetDrives(); drives = $$(".drive", drivesEl); }
    state.writing = true;
    writeBtn.disabled = true;
    note.textContent = "Building " + state.sys.name + " once on this PC…";
    var p = drives.map(function () { return 0; });
    var speed = drives.map(function () { return 0.9 + Math.random() * 1.3; });
    var t0 = Date.now(), build = reduce ? 0 : 900;
    state.timer = setInterval(function () {
      if (Date.now() - t0 < build) return;
      var done = 0;
      drives.forEach(function (d, i) {
        p[i] = Math.min(100, p[i] + (reduce ? 100 : speed[i] * 1.3));
        d.classList.toggle("is-writing", p[i] < 100);
        $(".fill", d).style.width = p[i] + "%";
        $(".pct", d).textContent = p[i] < 100 ? Math.floor(p[i]) + "%" : "checked";
        if (p[i] >= 100) { d.classList.add("is-done"); done++; }
      });
      note.textContent = done < drives.length
        ? "Writing " + drives.length + (drives.length === 1 ? " drive" : " drives at once") + "… " + done + " ready"
        : (drives.length === 1 ? "Ready. It boots on any UEFI PC." : "All " + drives.length + " ready, each with its own name and IDs. Each boots on any UEFI PC.");
      if (done === drives.length) {
        clearInterval(state.timer);
        state.writing = false;
        writeBtn.disabled = false;
        writeBtn.textContent = "Again";
      }
    }, 60);
  });

  /* ---------- how it works: the screenshot follows the step in view ---------- */
  var shots = $$(".story-stage .shot");
  var steps = $$(".step");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        steps.forEach(function (s) { s.classList.toggle("is-on", s === e.target); });
        var k = e.target.dataset.shot;
        shots.forEach(function (img) { img.classList.toggle("is-on", img.dataset.shot === k); });
      });
    }, { rootMargin: "-45% 0px -45% 0px" });
    steps.forEach(function (s) { io.observe(s); });
  } else {
    steps.forEach(function (s) { s.classList.add("is-on"); });
  }

  /* ---------- every drive is its own computer ---------- */
  var idsEl = $("#ids"), idN = 0;
  function hex(n) {
    var a = new Uint8Array(n);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  function guid() { var h = hex(16).toUpperCase(); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20); }
  function b64(n) {
    var c = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", s = "", a = new Uint8Array(n);
    window.crypto.getRandomValues(a);
    for (var i = 0; i < n; i++) s += c[a[i] % 64];
    return s;
  }
  function scramble(el, final) {
    if (reduce) { el.textContent = final; return; }
    var chars = "0123456789abcdef", i = 0;
    el.classList.add("scramble");
    var t = setInterval(function () {
      i++;
      var n = Math.floor(final.length * i / 14);
      el.textContent = final.slice(0, n) + final.slice(n).replace(/[^-:]/g, function () { return chars[Math.floor(Math.random() * 16)]; });
      if (i >= 14) { clearInterval(t); el.textContent = final; el.classList.remove("scramble"); }
    }, 45);
  }
  function addId() {
    if (idN >= 8) { idsEl.firstElementChild.remove(); }
    idN++;
    var c = document.createElement("article");
    c.className = "id-card";
    var rows = [["Disk ID", guid()], ["Machine ID", hex(16)], ["SSH host key", "SHA256:" + b64(43)]];
    c.innerHTML = "<h3><span class=\"dot\"></span>lab-" + idN + "</h3><dl>" +
      rows.map(function (r) { return "<dt>" + r[0] + "</dt><dd></dd>"; }).join("") + "</dl>";
    idsEl.appendChild(c);
    $$("dd", c).forEach(function (dd, i) { scramble(dd, rows[i][1]); });
  }
  function resetIds() { idsEl.innerHTML = ""; idN = 0; addId(); addId(); addId(); }
  $("#ids-add").addEventListener("click", addId);
  $("#ids-reset").addEventListener("click", resetIds);
  resetIds();

  /* ---------- accounts ---------- */
  var acct = $("#acct");
  var PEOPLE = [["arnova8g2_xda", "Morka"], ["suh4shini", "Suha Gaming"], ["celsoazevedo", "Celso"]];
  var WORDS = ["tulip", "cedar", "comet", "maple", "otter", "quartz", "willow", "ember", "harbor", "lilac"];
  function pw() { var a = new Uint8Array(3); window.crypto.getRandomValues(a); return WORDS[a[0] % 10] + "-" + WORDS[a[1] % 10] + "-" + (10 + a[2] % 90); }
  function showAccounts(mode) {
    $$(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.mode === mode ? "true" : "false"); });
    var html = "";
    PEOPLE.forEach(function (p, i) {
      var who, sub;
      if (mode === "ask") { who = "<span>Asks on first start</span>"; sub = "name, username, password"; }
      else if (mode === "same") { who = "<span>student</span>"; sub = "the same password on every drive"; }
      else { who = "<span>" + p[1] + "</span>"; sub = p[0] + " · " + pw(); }
      html += '<div class="acct-row" style="animation-delay:' + i * 60 + 'ms"><span class="mini"></span><div><b>lab-' + (i + 1) + '</b><small>SanDisk · 64 GB</small></div>' +
        '<div class="who">' + who + '<div class="pw">' + sub + "</div></div></div>";
    });
    html += '<p class="acct-note">' + (mode === "each" ? "Import names from a CSV; Hitch can make up the passwords and save the list for you." :
      mode === "same" ? "Handy for a lab: everyone signs in the same way." : "Each person picks their own name and password the first time the drive starts.") + "</p>";
    acct.innerHTML = html;
  }
  $$(".seg button").forEach(function (b) { b.addEventListener("click", function () { showAccounts(b.dataset.mode); }); });
  showAccounts("each");

  /* ---------- language ---------- */
  var LANGS = [
    ["English (US)", "Welcome", "us", "America/New_York"],
    ["Deutsch", "Willkommen", "de", "Europe/Berlin"],
    ["Français", "Bienvenue", "fr", "Europe/Paris"],
    ["Español", "Bienvenido", "es", "Europe/Madrid"],
    ["Português (Brasil)", "Bem-vindo", "br", "America/Sao_Paulo"],
    ["日本語", "ようこそ", "jp", "Asia/Tokyo"],
    ["中文 (简体)", "欢迎", "cn", "Asia/Shanghai"],
    ["العربية", "أهلاً وسهلاً", "ara", "Asia/Riyadh"],
    ["Türkçe", "Hoş geldiniz", "tr", "Europe/Istanbul"],
    ["한국어", "환영합니다", "kr", "Asia/Seoul"],
    ["Українська", "Ласкаво просимо", "ua", "Europe/Kyiv"],
    ["Polski", "Witamy", "pl", "Europe/Warsaw"]
  ];
  var chipsEl = $("#lang-chips"), gw = $("#greet-word"), gl = $("#greet-lang"), gk = $("#greet-kb"), gt = $("#greet-tz");
  var langI = 0, langTimer = null;
  LANGS.forEach(function (l, i) {
    var b = document.createElement("button");
    b.className = "chip";
    b.textContent = l[0];
    b.addEventListener("click", function () { clearInterval(langTimer); showLang(i); });
    chipsEl.appendChild(b);
  });
  function showLang(i) {
    langI = i;
    var l = LANGS[i];
    $$(".chip", chipsEl).forEach(function (c, j) { c.classList.toggle("is-on", j === i); });
    gw.classList.add("out");
    setTimeout(function () {
      gw.textContent = l[1];
      gw.dir = l[2] === "ara" ? "rtl" : "ltr";
      gl.textContent = l[0]; gk.textContent = l[2]; gt.textContent = l[3];
      gw.classList.remove("out");
    }, reduce ? 0 : 220);
  }
  showLang(0);
  var greet = $(".greet");
  if (!reduce && "IntersectionObserver" in window) {
    new IntersectionObserver(function (en) {
      clearInterval(langTimer);
      if (en[0].isIntersecting) langTimer = setInterval(function () { showLang((langI + 1) % LANGS.length); }, 2200);
    }).observe(greet);
  }

  /* ---------- systems grid ---------- */
  var grid = $("#grid");
  SYSTEMS.forEach(function (s) {
    var b = document.createElement("button");
    b.className = s.id === "windows" ? "card wide" : "card";
    b.dataset.id = s.id;
    setAccent(b, s);
    var sb = SB_TAG[s.sb];
    b.innerHTML = "<div><h3>" + s.name + '</h3><p class="rel">' + s.rel + '</p></div><p class="eds">' + s.eds + '</p><div class="tags"><span class="tag ' + sb[1] + '">' + sb[0] + "</span>" +
      (s.f.indexOf("rolling") >= 0 ? '<span class="tag">Rolling</span>' : "") + (s.f.indexOf("atomic") >= 0 ? '<span class="tag">Atomic</span>' : "") + "</div>";
    b.setAttribute("aria-label", s.name + ", " + s.rel + ". Try it at the top of the page");
    b.addEventListener("click", function () {
      pick(s.id);
      $(".hero").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });
    if (s.id === "windows") {
      var sep = document.createElement("p");
      sep.className = "grid-sep";
      sep.id = "grid-sep";
      sep.textContent = "And for Windows";
      grid.appendChild(sep);
    }
    grid.appendChild(b);
  });
  $$(".filters .chip").forEach(function (c) {
    c.addEventListener("click", function () {
      var f = c.dataset.filter;
      $$(".filters .chip").forEach(function (x) { x.classList.toggle("is-on", x === c); x.setAttribute("aria-pressed", x === c ? "true" : "false"); });
      $$(".card", grid).forEach(function (card) {
        var s = byId[card.dataset.id];
        card.classList.toggle("is-hidden", f !== "all" && s.f.indexOf(f) < 0);
      });
      var w = $('.card[data-id="windows"]', grid);
      $("#grid-sep").classList.toggle("is-hidden", w.classList.contains("is-hidden"));
    });
  });

  /* ---------- bring your own ISO ---------- */
  var drop = $("#drop"), dt = $("#drop-title"), ds = $("#drop-sub");
  var RULES = [
    [/kubuntu/i, "ubuntu", "Kubuntu"], [/xubuntu/i, "ubuntu", "Xubuntu"], [/lubuntu/i, "ubuntu", "Lubuntu"],
    [/ubuntu/i, "ubuntu", "Ubuntu"], [/fedora.*kde/i, "fedora", "Fedora KDE Plasma"], [/fedora/i, "fedora", "Fedora"],
    [/lmde/i, "linuxmint", "LMDE"], [/mint/i, "linuxmint", "Linux Mint"], [/zorin/i, "zorin", "Zorin OS"], [/pop[-_]?os/i, "popos", "Pop!_OS"],
    [/debian/i, "debian", "Debian"], [/kali/i, "kali", "Kali Linux"], [/opensuse|tumbleweed|leap/i, "opensuse", "openSUSE"],
    [/cachy/i, "cachyos", "CachyOS"], [/arch/i, "arch", "Arch Linux"], [/nixos/i, "nixos", "NixOS"], [/bazzite/i, "bazzite", "Bazzite"],
    [/win(dows)?[ _-]?1[01]|^win1[01]/i, "windows", "Windows To Go"]
  ];
  function recognise(name) {
    drop.classList.remove("is-known");
    drop.classList.add("is-spin");
    drop.style.removeProperty("--accent"); drop.style.removeProperty("--tint");
    dt.textContent = name;
    ds.textContent = "Reading the disc…";
    setTimeout(function () {
      drop.classList.remove("is-spin");
      var ver = (name.match(/(\d{2}\.\d{2}|\d{2}H\d|\b\d{2}(?=[-_.]))/) || [])[0];
      var hit = null;
      for (var i = 0; i < RULES.length; i++) { if (RULES[i][0].test(name)) { hit = RULES[i]; break; } }
      if (name === "download (3).iso") hit = [null, "ubuntu", "Ubuntu 26.04 LTS"], ver = null;
      if (!hit) { dt.textContent = "Not one it knows by name"; ds.textContent = "The app reads the disc itself to tell: " + name; return; }
      var s = byId[hit[1]];
      setAccent(drop, s);
      drop.classList.add("is-known");
      dt.textContent = hit[2] + (ver ? " " + ver : "");
      ds.textContent = (name === "download (3).iso" ? "Recognised from what's inside, not the name. " : "") +
        (s.sb === "on" ? "Boots with Secure Boot on." : s.sb === "key" ? "Needs its key enrolled once." : "Needs Secure Boot off.");
    }, reduce ? 0 : 900);
  }
  $$("[data-iso]").forEach(function (b) { b.addEventListener("click", function () { recognise(b.dataset.iso); }); });
  ["dragenter", "dragover"].forEach(function (ev) {
    drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add("is-over"); });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    drop.addEventListener(ev, function () { drop.classList.remove("is-over"); });
  });
  drop.addEventListener("drop", function (e) {
    e.preventDefault();
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) recognise(f.name);
  });
  // A file dropped anywhere else must not make the browser open it.
  window.addEventListener("dragover", function (e) { e.preventDefault(); });
  window.addEventListener("drop", function (e) { e.preventDefault(); });

  /* ---------- safety demo ---------- */
  var sysDisk = $("#disk-sys"), why = $("#sys-why");
  function nope() {
    sysDisk.classList.remove("shake"); void sysDisk.offsetWidth; sysDisk.classList.add("shake");
    why.textContent = "Not this one: your PC is running from it.";
  }
  sysDisk.addEventListener("click", nope);
  sysDisk.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); nope(); } });
  var cin = $("#confirm-in"), cbtn = $("#confirm-btn"), cnote = $("#confirm-note");
  var target = $("#disk-target"), twhy = $("#target-why"), meter = $("#target-meter");
  var TWHY = twhy.textContent, erasing = null;
  function eraseReset() {
    clearInterval(erasing); erasing = null;
    target.classList.remove("is-writing", "is-installed");
    target.classList.add("is-internal");
    meter.style.width = "0";
    twhy.textContent = TWHY;
    cin.value = ""; cin.disabled = false;
    cbtn.textContent = "Erase and install"; cbtn.disabled = true;
    cbtn.classList.replace("btn-soft", "btn-danger");
    cnote.textContent = "A demo. Nothing on this page can touch your drives.";
  }
  cin.addEventListener("input", function () {
    cbtn.disabled = cin.value.trim().toLowerCase() !== "wd blue sn580";
    cnote.textContent = cbtn.disabled ? "A demo. Nothing on this page can touch your drives." : "That's the one. Press the button to watch.";
  });
  cin.addEventListener("keydown", function (e) { if (e.key === "Enter" && !cbtn.disabled) cbtn.click(); });
  cbtn.addEventListener("click", function () {
    if (target.classList.contains("is-installed")) { eraseReset(); cin.focus(); return; }
    if (erasing) return;
    var name = state.sys.id === "windows" ? "Windows" : state.sys.name;
    // The helper looks again just before writing; then the drive is erased, written and read back.
    var steps = [
      [6, "Checking again: not the disk this PC runs from", "Checking the drive one last time…"],
      [22, "Erasing the whole disk", "Erasing WD Blue SN580…"],
      [78, "Writing " + name, "Writing " + name + "…"],
      [100, "Reading back and checking", "Reading it back to check…"]
    ];
    cin.disabled = true; cbtn.disabled = true;
    target.classList.add("is-writing");
    var p = 0, t0 = Date.now();
    erasing = setInterval(function () {
      p = reduce ? 100 : Math.min(100, (Date.now() - t0) / 40);
      meter.style.width = p + "%";
      var st = steps.filter(function (x) { return p <= x[0]; })[0] || steps[steps.length - 1];
      twhy.textContent = "NVMe · 1 TB · " + st[1];
      cnote.textContent = st[2] + " (just a demo)";
      if (p >= 100) {
        clearInterval(erasing); erasing = null;
        target.classList.remove("is-writing", "is-internal");
        target.classList.add("is-installed");
        twhy.textContent = "NVMe · 1 TB · " + name + ", checked. The other disks weren't touched.";
        cnote.textContent = "Done. In the app, that drive now boots " + name + ". Your PC's own disk was never on the list.";
        cbtn.textContent = "Reset"; cbtn.disabled = false;
        cbtn.classList.replace("btn-danger", "btn-soft");
      }
    }, 50);
  });


  /* ---------- download tabs ---------- */
  function showTab(name) {
    $$(".tabs button").forEach(function (b) { b.setAttribute("aria-selected", b.dataset.tab === name ? "true" : "false"); b.tabIndex = b.dataset.tab === name ? 0 : -1; });
    $$(".panel").forEach(function (p) { p.hidden = p.dataset.panel !== name; });
  }
  $$(".tabs button").forEach(function (b, i, all) {
    b.addEventListener("click", function () { showTab(b.dataset.tab); });
    b.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      var n = all[(i + d + all.length) % all.length];
      n.focus(); showTab(n.dataset.tab);
    });
  });
  $$(".copy").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var code = $("code", btn.parentNode).textContent;
      (navigator.clipboard ? navigator.clipboard.writeText(code) : Promise.reject()).then(function () {
        btn.textContent = "Copied"; btn.classList.add("done");
        setTimeout(function () { btn.textContent = "Copy"; btn.classList.remove("done"); }, 1600);
      }, function () { btn.textContent = "Select and copy"; });
    });
  });

  var ua = navigator.userAgent || "";
  var os = /Windows/i.test(ua) ? "windows" : /Android|iPhone|iPad/i.test(ua) ? "mobile" : /Linux|X11|CrOS/i.test(ua) ? "linux" : /Mac/i.test(ua) ? "mac" : "other";
  var main = $("#dl-main"), fine = $("#dl-fine");
  if (os === "windows") { main.textContent = "Download for Windows"; showTab("windows"); }
  else if (os === "linux") { main.textContent = "Get it for Linux"; showTab("apt"); }
  else {
    showTab("windows");
    if (os === "mac") fine.textContent = "Hitch runs on Windows and Linux PCs, not on Macs. Free and open source.";
  }

  /* ---------- the newest release ---------- */
  var MATCH = {
    "win-setup": /setup\.exe$/i, "win-zip": /windows.*\.zip$/i, "linux-appimage": /\.AppImage$/i,
    "linux-deb": /\.deb$/i, "linux-rpm": /\.rpm$/i, "linux-tar": /linux.*\.tar\.gz$/i, checksums: /^SHA256SUMS$/
  };
  function apply(rel) {
    if (!rel || !rel.tag_name) return;
    var v = rel.tag_name.replace(/^v/, "");
    $("#notes-link").href = rel.html_url || "https://github.com/hitch-os/hitch/releases/tag/" + rel.tag_name;
    (rel.assets || []).forEach(function (a) {
      Object.keys(MATCH).forEach(function (k) {
        if (!MATCH[k].test(a.name || "")) return;
        $$('[data-asset="' + k + '"]').forEach(function (el) { el.href = a.browser_download_url; });
        if (k === "win-setup" && os === "windows") main.href = a.browser_download_url;
      });
    });
  }
  function stable(list) {
    if (!Array.isArray(list)) return list;
    for (var i = 0; i < list.length; i++) if (!list[i].draft && !list[i].prerelease) return list[i];
    return null;
  }
  fetch("https://hitch-os.github.io/hitch/updates.json").then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (j) { var s = stable(j); if (!s) throw 0; apply(s); })
    .catch(function () {
      return fetch("https://api.github.com/repos/hitch-os/hitch/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
        .then(function (r) { return r.ok ? r.json() : null; }).then(apply).catch(function () { });
    });

  /* ---------- reveal headings as they come into view ---------- */
  if (!reduce && "IntersectionObserver" in window) {
    var rv = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); rv.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    $$(".band .big, .split .big, .systems .big, .faq .big, .download .big, .lead, .grid, .ids, .greet, .disks, .drop, .acct").forEach(function (el) {
      el.classList.add("reveal"); rv.observe(el);
    });
  }

  pick("ubuntu");
  setCount(3);
})();
