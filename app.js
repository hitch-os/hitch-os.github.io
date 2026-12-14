(function () {
  "use strict";

  var API_LATEST = "https://api.github.com/repos/hitch-os/hitch/releases/latest";
  var API_LIST = "https://api.github.com/repos/hitch-os/hitch/releases?per_page=1";

  var ASSET_MATCHERS = {
    "win-setup": function (name) { return /setup\.exe$/i.test(name); },
    "win-zip": function (name) { return /windows.*\.zip$/i.test(name); },
    "linux-appimage": function (name) { return /\.AppImage$/i.test(name); },
    "linux-deb": function (name) { return /\.deb$/i.test(name); },
    "linux-rpm": function (name) { return /\.rpm$/i.test(name); },
    "linux-tar": function (name) { return /linux.*\.tar\.gz$/i.test(name); },
    "checksums": function (name) { return /^SHA256SUMS$/i.test(name); }
  };

  function fetchLatestRelease() {
    return fetch(API_LATEST, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (res) {
        if (res.ok) return res.json();
        return fetch(API_LIST, { headers: { Accept: "application/vnd.github+json" } })
          .then(function (listRes) {
            if (!listRes.ok) return null;
            return listRes.json().then(function (items) {
              return Array.isArray(items) && items.length > 0 ? items[0] : null;
            });
          });
      })
      .catch(function () {
        return null;
      });
  }

  function applyRelease(release) {
    if (!release || !release.tag_name) return;

    var tag = release.tag_name;
    var badge = document.getElementById("release-badge");
    if (badge) {
      badge.textContent = release.prerelease ? tag + " · Pre-release" : tag + " · Latest release";
    }

    var notes = document.getElementById("release-notes-link");
    if (notes && release.html_url) {
      notes.href = release.html_url;
      notes.textContent = "Release notes (" + tag + ")";
    }

    var assets = Array.isArray(release.assets) ? release.assets : [];
    Object.keys(ASSET_MATCHERS).forEach(function (key) {
      var matcher = ASSET_MATCHERS[key];
      var match = assets.find(function (a) { return a && a.name && matcher(a.name); });
      if (!match || !match.browser_download_url) return;
      var el = document.querySelector('[data-asset="' + key + '"]');
      if (el) {
        el.href = match.browser_download_url;
      }
    });
  }

  if (typeof window.fetch === "function") {
    fetchLatestRelease().then(applyRelease);
  }
})();
