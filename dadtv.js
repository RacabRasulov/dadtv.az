(function() {

  var EPOCH = 1742860800;

  var PLAYLIST = [
    { id: '8cbBQXO1NjY', dur: 1051  },
    { id: 'R96jYwIEGXw', dur: 2314  },
    { id: 'pfzqGG6M9r8', dur: 2283  },
    { id: '096K-g9vqnM', dur: 2344  },
    { id: 'eRF0NuRdJZI', dur: 2195  },
    { id: 'MTWFz0OmQ2w', dur: 3342  }
  ];

  var TOTAL = PLAYLIST.reduce(function(s, v) { return s + v.dur; }, 0); // 13529

  function liveSync() {
    var elapsed = Math.floor(Date.now() / 1000) - EPOCH;
    var pos = ((elapsed % TOTAL) + TOTAL) % TOTAL;
    for (var i = 0; i < PLAYLIST.length; i++) {
      if (pos < PLAYLIST[i].dur) {
        return { id: PLAYLIST[i].id, t: pos, idx: i };
      }
      pos -= PLAYLIST[i].dur;
    }
    return { id: PLAYLIST[0].id, t: 0, idx: 0 };
  }

  var PNAMES = [
    'G\u00fcnelin M\u0259tb\u0259xi',
    'F\u00fczuli Baban\u0131n M\u0259tb\u0259xi',
    '\u015e\u0259bn\u0259m Yan\u0131mla M\u0259tb\u0259xd\u0259',
    '\u015eef \u00c7\u0259l\u0259bi R\u0259himov',
    'C\u0259nub Az\u0259rbaycan M\u0259tb\u0259xi',
    'Bak\u0131 M\u0259tb\u0259xi'
  ];
  var PDURS = [1051, 2314, 2283, 2344, 2195, 3342];
  var PIDS  = ['8cbBQXO1NjY','R96jYwIEGXw','pfzqGG6M9r8','096K-g9vqnM','eRF0NuRdJZI','MTWFz0OmQ2w'];
  var TOTAL_DUR = 13529;

  function updatePanel(idx) {
    var items = document.querySelectorAll('.playlist-item');
    items.forEach(function(item, i) {
      var icon  = item.querySelector('.pi-icon');
      var title = item.querySelector('.pi-title');
      if (i === idx) {
        item.style.background     = 'rgba(232,24,27,0.12)';
        item.style.borderLeftColor = '#e8181b';
        if (icon) {
          icon.style.background = 'linear-gradient(135deg,#e8181b,#ff6b35)';
          var svg = icon.querySelector('svg');
          if (svg) svg.setAttribute('fill', '#fff');
        }
        if (title) { title.style.color = '#fff'; title.style.fontWeight = '800'; }
        try { item.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch(e) {}
      } else {
        item.style.background     = 'transparent';
        item.style.borderLeftColor = 'transparent';
        if (icon) {
          icon.style.background = 'rgba(255,255,255,0.06)';
          var svg = icon.querySelector('svg');
          if (svg) svg.setAttribute('fill', 'rgba(255,255,255,0.35)');
        }
        if (title) { title.style.color = 'rgba(255,255,255,0.5)'; title.style.fontWeight = '700'; }
      }
    });
    var ni = (idx + 1) % PNAMES.length;
    var nextEl = document.getElementById('nextTitle');
    if (nextEl) nextEl.textContent = PNAMES[ni];
    var nowTitle = document.getElementById('nowPlayingTitle');
    if (nowTitle) nowTitle.textContent = PNAMES[idx];
  }

  function updateClock() {
    var now = new Date();
    var el = document.getElementById('liveClock');
    if (el) el.textContent = String(now.getHours()).padStart(2,'0') + ':' + String(now.getMinutes()).padStart(2,'0');
  }
  updateClock();
  setInterval(updateClock, 10000);

  function updateCountdown() {
    var elapsed = Math.floor(Date.now() / 1000) - EPOCH;
    var pos = ((elapsed % TOTAL_DUR) + TOTAL_DUR) % TOTAL_DUR;
    var acc = 0;
    for (var i = 0; i < PDURS.length; i++) {
      if (pos < acc + PDURS[i]) {
        var remaining = acc + PDURS[i] - pos;
        var cd = document.getElementById('nextCountdown');
        if (cd) cd.textContent = Math.floor(remaining / 60) + 'd ' + String(remaining % 60).padStart(2,'0') + 's';
        break;
      }
      acc += PDURS[i];
    }
  }
  updateCountdown();
  setInterval(updateCountdown, 1000);

  function updateViewers() {
    var base = 600 + Math.floor((Date.now() / 60000) % 500);
    var v = base + Math.floor(Math.sin(Date.now() / 30000) * 120) + Math.floor(Math.random() * 30);
    var el = document.getElementById('viewerCount');
    if (el) el.textContent = v.toLocaleString();
  }
  updateViewers();
  setInterval(updateViewers, 8000);

  (function() { updatePanel(liveSync().idx); })();

  var thumbEl  = document.getElementById('videoThumb');
  var thumbBtn = document.getElementById('thumbPlayBtn');
  var ytDiv    = document.getElementById('ytPlayer');
  var controls = document.getElementById('customControls');
  var player   = null;
  var ready    = false;
  var started  = false;
  var playing  = false;
  var muted    = false;

  var overlay = document.createElement('div');
  overlay.style.cssText = 'position:absolute;inset:0;background:#000;z-index:8;pointer-events:none;display:none;';
  document.getElementById('videoCard').appendChild(overlay);
  function showOverlay() { overlay.style.display = 'block'; }
  function hideOverlay() { setTimeout(function() { overlay.style.display = 'none'; }, 300); }

  function setIcon(isPlaying) {
    document.getElementById('iconPlay').style.display  = isPlaying ? 'none'  : 'block';
    document.getElementById('iconPause').style.display = isPlaying ? 'block' : 'none';
    playing = isPlaying;
  }

  // ── TV PAUSE DÜZƏLTMƏSI ───────────────────────────────
  // Pause zamanı cari UTC mövqeyini yadda saxla.
  // Resume edildikdə daima live mövqeyinə qayıt, qaldığı yerə yox.
  var _pauseResyncNeeded = false;

  window.onYouTubeIframeAPIReady = function() {
    var s = liveSync();
    player = new YT.Player('ytPlayer', {
      videoId: s.id,
      width: '100%', height: '100%',
      playerVars: {
        autoplay: 0, controls: 0, rel: 0,
        modestbranding: 1, playsinline: 1,
        iv_load_policy: 3, cc_load_policy: 0,
        origin: location.origin
      },
      events: {
        onReady: function(e) {
          e.target.getIframe().style.cssText =
            'position:absolute;top:-5%;left:-10%;width:120%;height:120%;border:none;';
          ready = true;
        },
        onStateChange: function(e) {
          var S = YT.PlayerState;
          if (e.data === S.PLAYING) {

            // TV düzəltməsi: əgər pause sonrası resync lazımdırsa,
            // dərhal cari live mövqeyinə get
            if (_pauseResyncNeeded) {
              _pauseResyncNeeded = false;
              var live = liveSync();
              var curId = '';
              try { curId = player.getVideoData().video_id; } catch(ex) {}
              if (curId === live.id) {
                var drift = live.t - player.getCurrentTime();
                if (drift > 2) {
                  player.seekTo(live.t, true);
                  return;
                }
              } else {
                player.loadVideoById({ videoId: live.id, startSeconds: live.t });
                return;
              }
            }

            setIcon(true);
            if (started) hideOverlay();

            try {
              var curId2 = player.getVideoData().video_id;
              updatePanel(PIDS.indexOf(curId2));
            } catch(ex) {}

            if (window._liveChk) clearInterval(window._liveChk);
            window._liveChk = setInterval(function() {
              if (player.getPlayerState() !== 1) return;
              var d = player.getDuration();
              var c = player.getCurrentTime();
              if (d > 0 && c > 0 && (d - c) <= 3) {
                clearInterval(window._liveChk);
                goNext();
              }
            }, 500);

          } else if (e.data === S.PAUSED) {
            setIcon(false);
            if (window._liveChk) clearInterval(window._liveChk);
            // Növbəti resume-da live mövqeyinə qayıtmaq lazımdır
            _pauseResyncNeeded = true;

          } else if (e.data === S.ENDED) {
            setIcon(false);
            if (window._liveChk) clearInterval(window._liveChk);
            _pauseResyncNeeded = false;
            goNext();
          }
        }
      }
    });
  };

  function goNext() {
    if (window._liveChk) clearInterval(window._liveChk);
    _pauseResyncNeeded = false;
    var s = liveSync();
    showOverlay();
    var curId = '';
    try { curId = player.getVideoData().video_id; } catch(e) {}
    if (curId && curId === s.id) {
      player.seekTo(s.t, true);
      player.playVideo();
      if (!muted) setTimeout(function() { player.unMute(); player.setVolume(100); }, 300);
    } else {
      player.loadVideoById({ videoId: s.id, startSeconds: s.t });
      if (!muted) setTimeout(function() { player.unMute(); player.setVolume(100); }, 600);
    }
  }

  function doStart() {
    if (!ready) return;
    started = true;
    _pauseResyncNeeded = false;
    thumbEl.style.display = 'none';
    ytDiv.style.opacity = '1';
    ytDiv.style.pointerEvents = 'auto';
    controls.style.opacity = '1';
    showOverlay();
    var s = liveSync();
    player.loadVideoById({ videoId: s.id, startSeconds: s.t });
    player.unMute();
    player.setVolume(100);
    muted = false;
    updateVolIcon();
  }

  function doResume() {
    // Həmişə live mövqeyindən başla — qaldığı yerdən deyil
    _pauseResyncNeeded = false;
    showOverlay();
    var s = liveSync();
    player.loadVideoById({ videoId: s.id, startSeconds: s.t });
    if (!muted) { setTimeout(function() { player.unMute(); player.setVolume(100); }, 400); }
  }

  function updateVolIcon() {
    document.getElementById('iconVol').style.display   = muted ? 'none'  : 'block';
    document.getElementById('iconMuted').style.display = muted ? 'block' : 'none';
    document.getElementById('volSlider').value = muted ? 0 : 1;
  }

  thumbEl.addEventListener('click', doStart);
  thumbBtn.addEventListener('mouseenter', function() {
    thumbBtn.style.transform = 'scale(1.1)';
    thumbBtn.style.boxShadow = '0 8px 32px rgba(232,24,27,.7)';
  });
  thumbBtn.addEventListener('mouseleave', function() {
    thumbBtn.style.transform = 'scale(1)';
    thumbBtn.style.boxShadow = '0 4px 24px rgba(232,24,27,.5)';
  });

  document.getElementById('ctrlPlay').addEventListener('click', function() {
    if (!started) { doStart(); return; }
    if (!player || !ready) return;
    var state = player.getPlayerState();
    if (state === 1 || state === 3) {
      player.pauseVideo();
    } else {
      doResume();
    }
  });

  document.getElementById('ctrlMute').addEventListener('click', function() {
    if (!player) return;
    muted = !muted;
    muted ? player.mute() : (player.unMute(), player.setVolume(100));
    updateVolIcon();
  });

  document.getElementById('volSlider').addEventListener('input', function() {
    if (!player) return;
    var v = parseFloat(this.value);
    muted = (v === 0);
    if (!muted) { player.unMute(); player.setVolume(v * 100); }
    else { player.mute(); }
    updateVolIcon();
  });

  document.getElementById('ctrlSettings').addEventListener('click', function() {
    var s = this.querySelector('svg');
    s.style.transform = s.style.transform === 'rotate(90deg)' ? 'rotate(0deg)' : 'rotate(90deg)';
  });

  document.getElementById('ctrlFullscreen').addEventListener('click', function() {
    var el = document.getElementById('videoCard');
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      var req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen;
      if (req) req.call(el);
      document.getElementById('iconExpand').style.display   = 'none';
      document.getElementById('iconCompress').style.display = 'block';
    } else {
      var ex = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen;
      if (ex) ex.call(document);
      document.getElementById('iconExpand').style.display   = 'block';
      document.getElementById('iconCompress').style.display = 'none';
    }
  });

  function onFsChange() {
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      document.getElementById('iconExpand').style.display   = 'block';
      document.getElementById('iconCompress').style.display = 'none';
    }
  }
  document.addEventListener('fullscreenchange', onFsChange);
  document.addEventListener('webkitfullscreenchange', onFsChange);

  function applyLayout() {
    var W = window.innerWidth;
    var H = window.innerHeight;
    var isLandMobile = (W > H) && (W <= 1024);
    if (player && player.getIframe) {
      var iframe = player.getIframe();
      if (iframe) {
        iframe.style.height = isLandMobile ? '100%' : (W <= 900 ? '155%' : '138%');
        iframe.style.transform = isLandMobile ? 'none' : 'translateY(-50%)';
        iframe.style.top = isLandMobile ? '0' : '50%';
      }
    }
  }

  applyLayout();
  window.addEventListener('resize', applyLayout);
  window.addEventListener('orientationchange', function() {
    setTimeout(applyLayout, 350);
  });

  var burgerBtn = document.getElementById('burgerBtn');
  var sidebarOverlay = document.getElementById('sidebarOverlay');
  function closeSidebar() { document.body.classList.remove('sidebar-open'); }
  burgerBtn.addEventListener('click', function(e) {
    e.stopPropagation();
    document.body.classList.toggle('sidebar-open');
  });
  sidebarOverlay.addEventListener('click', function(e) {
    e.stopPropagation();
    closeSidebar();
  });
  document.getElementById('sidebar').addEventListener('click', function() {
    if (window.innerWidth <= 900) closeSidebar();
  });

  var themeBtn = document.getElementById('themeBtn');
  if (localStorage.getItem('dadtv-theme') === 'dark') {
    document.body.classList.add('dark');
    themeBtn.textContent = '\u2600\uFE0F';
  }
  themeBtn.addEventListener('click', function() {
    document.body.classList.toggle('dark');
    var d = document.body.classList.contains('dark');
    themeBtn.textContent = d ? '\u2600\uFE0F' : '\uD83C\uDF19';
    localStorage.setItem('dadtv-theme', d ? 'dark' : 'light');
  });

  var langBtn      = document.getElementById('langBtn');
  var langDropdown = document.getElementById('langDropdown');
  var dotsBtn      = document.getElementById('dotsBtn');
  var moreDropdown = document.getElementById('moreDropdown');

  function setLang(lang) {
    localStorage.setItem('dadtv-lang', lang);
    langBtn.textContent = lang;
    langDropdown.classList.remove('open');
    ['AZ','RU','EN'].forEach(function(l) {
      document.getElementById('lang-' + l).classList.toggle('active', l === lang);
    });
    document.querySelectorAll('[data-az]').forEach(function(el) {
      var v = el.getAttribute('data-' + lang.toLowerCase());
      if (v) el.textContent = v;
    });
    document.documentElement.lang = lang === 'AZ' ? 'az' : lang === 'RU' ? 'ru' : 'en';
    document.getElementById('searchInput').placeholder = { AZ:'Axtar\u0131\u015f\u2026', RU:'\u041f\u043e\u0438\u0441\u043a\u2026', EN:'Search\u2026' }[lang];
  }
  window.setLang = setLang;
  setLang(localStorage.getItem('dadtv-lang') || 'AZ');

  langBtn.addEventListener('click', function(e) {
    e.stopPropagation();
    langDropdown.classList.toggle('open');
    moreDropdown.classList.remove('open');
  });
  dotsBtn.addEventListener('click', function(e) {
    e.stopPropagation();
    moreDropdown.classList.toggle('open');
    langDropdown.classList.remove('open');
  });
  document.addEventListener('click', function() {
    document.body.classList.remove('sidebar-open');
    moreDropdown.classList.remove('open');
    langDropdown.classList.remove('open');
  });

})();
