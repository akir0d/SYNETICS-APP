// Dernier Bastion : publicites AdMob, achats Google Play et transfert de partie.
//
// Script classique charge avant le moteur (assets/index-*.js). Il parle directement au pont
// natif de Capacitor (window.Capacitor.nativePromise), sans dependre de l'ordre de chargement.
// Le moteur l'appelle par window.play29 : voir tools/patch29.py pour les points d'entree.
//
// - Pub recompensee : AdMob, apres le consentement RGPD (UMP). Dans un navigateur, il n'y a
//   pas de pub et la recompense reste donnee directement, comme en 2.9.0.
// - Achats : Google Play Billing. Le moteur donne la recompense et l'enregistre, puis appelle
//   finish() qui consomme (gemmes, ravitaillement) ou valide (pack, sans pub) l'achat : une
//   coupure entre les deux ne fait rien perdre, l'achat revient au prochain lancement.
//   Rien n'est jamais simule : sans Google Play, les offres restent grisees.
// - Partie : export d'un code texte et import, pour changer de telephone.
(function () {
  'use strict';

  // Remplaces par tools/apk.sh quand ADMOB_REWARDED_ID est fourni (version Play Store).
  var REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917'; // bloc de test officiel de Google
  var ADS_TESTING = true;

  var PRODUCTS = ['starter', 'noads', 'monthly', 'pass_elite', 'gems_s', 'gems_m', 'gems_l', 'gems_xl', 'gems_xxl',
    'pack_secours', 'pack_colosse', 'echelle_1', 'echelle_2', 'echelle_3'];
  // Le passe Elite se rachete a chaque saison : il est consomme comme les gemmes.
  var CONSUMABLE = { monthly: 1, pass_elite: 1, gems_s: 1, gems_m: 1, gems_l: 1, gems_xl: 1, gems_xxl: 1,
    pack_secours: 1, pack_colosse: 1, echelle_1: 1, echelle_2: 1, echelle_3: 1 };
  var IMPORT_KEY = 'play29.import';
  var CODE_PREFIX = 'BASTION1:';

  // Une partie importee est posee avant que le moteur ne lise la sauvegarde : la page
  // precedente a pu reecrire la sienne en se fermant.
  try {
    var pending = window.sessionStorage.getItem(IMPORT_KEY);
    if (pending) {
      window.sessionStorage.removeItem(IMPORT_KEY);
      var data = JSON.parse(pending);
      window.localStorage.clear();
      Object.keys(data).forEach(function (k) { window.localStorage.setItem(k, data[k]); });
    }
  } catch (e) { /* rien a importer */ }

  var cap = window.Capacitor;
  var isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  function has(name) { return isNative && !!cap.isPluginAvailable && cap.isPluginAvailable(name); }
  function call(name, method, options) { return cap.nativePromise(name, method, options || {}); }
  function listen(name, event, fn) {
    if (cap.addListener) cap.addListener(name, event, fn);
    else cap.nativeCallback(name, 'addListener', { eventName: event }, fn);
  }

  var api = {
    native: isNative,
    /** Branche par le moteur sur son propre message en bas d'ecran. */
    say: function (text) { if (window.console) window.console.log(text); }, // i18n-ignore : journal
  };

  // ---------------------------------------------------------------- Publicites

  var ads = { ready: null, loaded: false, loading: null, privacy: false, busy: false, waiters: null };

  function adsReady() {
    if (ads.ready) return ads.ready;
    ads.ready = call('AdMob', 'initialize', { initializeForTesting: ADS_TESTING })
      .then(function () { return call('AdMob', 'requestConsentInfo', {}); })
      .then(function (info) {
        ads.privacy = info && info.privacyOptionsRequirementStatus === 'REQUIRED';
        if (info && info.isConsentFormAvailable && info.status === 'REQUIRED') {
          return call('AdMob', 'showConsentForm', {}).then(function (after) {
            ads.privacy = after && after.privacyOptionsRequirementStatus === 'REQUIRED';
          });
        }
      })
      .catch(function () { /* sans formulaire de consentement : les pubs restent possibles */ });
    listen('AdMob', 'onRewardedVideoAdReward', function () { if (ads.waiters) ads.waiters.earned = true; });
    listen('AdMob', 'onRewardedVideoAdDismissed', function () { settle(); });
    listen('AdMob', 'onRewardedVideoAdFailedToShow', function () { settle(); });
    return ads.ready;
  }

  // Filet de securite : si la fermeture de la video n'est pas signalee, le jeu reprend quand
  // meme la main en revenant au premier plan.
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && ads.waiters) window.setTimeout(function () { if (ads.waiters) settle(); }, 1500);
  });

  function settle() {
    var w = ads.waiters;
    ads.waiters = null;
    ads.busy = false;
    if (w) w.resolve(!!w.earned);
    preload();
  }

  function preload() {
    if (ads.loaded || ads.loading) return ads.loading || Promise.resolve();
    ads.loading = call('AdMob', 'prepareRewardVideoAd', { adId: REWARDED_ID, isTesting: ADS_TESTING })
      .then(function () { ads.loaded = true; })
      .finally(function () { ads.loading = null; });
    return ads.loading;
  }

  /** Pub recompensee : resout true si le joueur a gagne la recompense. */
  api.rewarded = function () {
    if (!has('AdMob')) return Promise.resolve(true);
    if (ads.busy) return Promise.resolve(false);
    ads.busy = true;
    return adsReady()
      .then(function () {
        if (!ads.loaded) api.say('📺 Chargement de la vidéo…');
        return preload();
      })
      .then(function () {
        ads.loaded = false;
        return new Promise(function (resolve) {
          ads.waiters = { resolve: resolve, earned: false };
          call('AdMob', 'showRewardVideoAd', {})
            .then(function (item) { if (item && ads.waiters && item.amount !== undefined) ads.waiters.earned = true; })
            .catch(function () { settle(); });
        });
      })
      .catch(function () {
        ads.busy = false;
        ads.loaded = false;
        api.say('📺 Aucune vidéo disponible pour le moment. Réessaie dans un instant.');
        return false;
      });
  };

  /** Icone des boutons de recompense : 📺 quand une vraie video va passer. */
  api.adIcon = function (noAds) { return has('AdMob') && !noAds ? '📺' : '⚡'; };

  // ---------------------------------------------------------------- Achats

  var shop = { ok: false, prices: {}, queue: [], busy: false, started: false };

  function startShop() {
    if (shop.started || !has('NativePurchases')) return;
    shop.started = true;
    call('NativePurchases', 'isBillingSupported', {})
      .then(function (r) {
        if (!r || !r.isBillingSupported) return;
        return call('NativePurchases', 'getProducts', { productIdentifiers: PRODUCTS, productType: 'inapp' })
          .then(function (r2) {
            (r2 && r2.products || []).forEach(function (p) { shop.prices[p.identifier] = p.priceString; });
            shop.ok = Object.keys(shop.prices).length > 0;
          });
      })
      .catch(function () { /* boutique Google Play injoignable */ })
      .then(refresh);
  }

  /** Achats payes mais pas encore consommes ou valides : le moteur les donne et les cloture. */
  function refresh() {
    if (!has('NativePurchases')) return Promise.resolve(0);
    return call('NativePurchases', 'getPurchases', { productType: 'inapp' })
      .then(function (r) {
        var n = 0;
        (r && r.purchases || []).forEach(function (t) {
          if (String(t.purchaseState) !== '1' || !t.purchaseToken || PRODUCTS.indexOf(t.productIdentifier) < 0) return;
          if (!CONSUMABLE[t.productIdentifier] && t.isAcknowledged) {
            shop.queue.push({ id: t.productIdentifier, token: t.purchaseToken, done: true });
          } else {
            shop.queue.push({ id: t.productIdentifier, token: t.purchaseToken });
          }
          n++;
        });
        return n;
      })
      .catch(function () { return 0; });
  }

  api.price = function (id) { return shop.prices[id] || null; };
  api.canBuy = function (id) { return shop.ok && !!shop.prices[id] && !shop.busy; };
  api.note = function () {
    if (!isNative) return 'Les achats se font dans l’appli Android.';
    if (!shop.ok) return 'Les achats sont possibles quand le jeu est installé depuis Google Play.';
    return 'Paiement sécurisé par Google Play.';
  };
  /** Achats a donner (paiement termine, recompense pas encore donnee). */
  api.drain = function () {
    if (!shop.queue.length) return null;
    var q = shop.queue;
    shop.queue = [];
    return q;
  };

  /** Lance le paiement. Resout { id, token } une fois paye, ou null. */
  api.buy = function (id) {
    if (!api.canBuy(id)) return Promise.resolve(null);
    shop.busy = true;
    return call('NativePurchases', 'purchaseProduct', {
      productIdentifier: id, productType: 'inapp', quantity: 1,
      isConsumable: false, autoAcknowledgePurchases: false,
    })
      .then(function (t) { return t && t.purchaseToken ? { id: id, token: t.purchaseToken } : null; })
      .catch(function (e) {
        var msg = String(e && e.message || e);
        if (/pending/i.test(msg)) api.say('⏳ Paiement en attente : ton achat arrivera dès qu’il sera validé.');
        else if (!/cancel/i.test(msg)) api.say('🛒 L’achat n’a pas abouti.');
        refresh();
        return null;
      })
      .finally(function () { shop.busy = false; });
  };

  /** A appeler une fois la recompense donnee et la partie enregistree. */
  api.finish = function (id, token) {
    if (!has('NativePurchases') || !token) return;
    var method = CONSUMABLE[id] ? 'consumePurchase' : 'acknowledgePurchase';
    call('NativePurchases', method, { purchaseToken: token }).catch(function () { /* deja fait */ });
  };

  api.restore = function () {
    refresh().then(function (n) {
      api.say(n ? '🛒 Achats retrouvés : ' + n : '🛒 Aucun achat à restaurer');
    });
  };

  // ---------------------------------------------------------------- Notifications locales
  // Le moteur donne la liste au moment ou le joueur quitte le jeu (api.plan) et la vide a son
  // retour. Jamais entre 22 h et 9 h : un rappel prevu la nuit part a 10 h.

  var NOTIFY_KEY = 'play29.notify'; // 'on', 'off' ou absent (pas encore demande)
  var NOTIFY_IDS = [2901, 2902, 2903, 2904];
  var notify = { state: null };
  function noop() {}
  function notifyPref() { try { return window.localStorage.getItem(NOTIFY_KEY); } catch (e) { return 'off'; } }
  function setPref(v) { try { window.localStorage.setItem(NOTIFY_KEY, v); } catch (e) { /* stockage plein */ } }
  function readState(r) { notify.state = r && r.display || 'denied'; return notify.state === 'granted'; }
  function checkNotify() {
    if (!has('LocalNotifications')) return Promise.resolve(false);
    return call('LocalNotifications', 'checkPermissions', {}).then(readState).catch(function () { return false; });
  }
  function daytime(at) {
    var d = new Date(at);
    if (d.getHours() >= 22) { d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); }
    else if (d.getHours() < 9) d.setHours(10, 0, 0, 0);
    return d.getTime();
  }
  /** Notifications voulues et autorisees par Android. */
  api.notifyOn = function () { return has('LocalNotifications') && notifyPref() !== 'off' && notify.state === 'granted'; };
  /** Vrai une seule fois, quand Android peut encore afficher sa demande d'autorisation. */
  api.notifyAsk = function () {
    return has('LocalNotifications') && notifyPref() === null && /^prompt/.test(notify.state || '');
  };
  api.askNotify = function () {
    if (!has('LocalNotifications')) return Promise.resolve(false);
    setPref('on');
    return call('LocalNotifications', 'requestPermissions', {}).then(readState).catch(function () { return false; });
  };
  api.plan = function (list) {
    if (!has('LocalNotifications')) return;
    var keep = {};
    var items = [];
    if (api.notifyOn()) {
      var now = Date.now();
      (list || []).forEach(function (n) {
        if (!(n.at > now + 60000) || keep[n.id]) return;
        keep[n.id] = true;
        items.push({ id: n.id, title: n.title, body: n.body, schedule: { at: new Date(daytime(n.at)).toISOString() } });
      });
    }
    var drop = NOTIFY_IDS.filter(function (id) { return !keep[id]; }).map(function (id) { return { id: id }; });
    if (drop.length) call('LocalNotifications', 'cancel', { notifications: drop }).catch(noop);
    if (items.length) call('LocalNotifications', 'schedule', { notifications: items }).catch(noop);
    if (!list || !list.length) call('LocalNotifications', 'removeAllDeliveredNotifications', {}).catch(noop);
  };
  // Vibrations (depuis 2.13) : plugin Haptics natif, sinon navigator.vibrate. Coupables dans les Reglages.
  var HAPTIC_KEY = 'db.haptics29';
  api.hapticsOn = function () { try { return window.localStorage.getItem(HAPTIC_KEY) !== 'off'; } catch (e) { return true; } };
  api.buzz = function (ms) {
    if (!api.hapticsOn()) return;
    ms = Math.max(8, Math.min(400, Math.round(ms || 20)));
    try {
      if (has('Haptics')) call('Haptics', 'vibrate', { duration: ms }).catch(noop);
      else if (navigator.vibrate) navigator.vibrate(ms);
    } catch (e) { /* pas de vibreur */ }
  };
  function hapticLabel() { return api.hapticsOn() ? 'Activées' : 'Coupées'; }
  function toggleHaptics(row) {
    try { window.localStorage.setItem(HAPTIC_KEY, api.hapticsOn() ? 'off' : 'on'); } catch (e) { /* stockage plein */ }
    var b = row && row.querySelector('b'); if (b) b.textContent = hapticLabel();
    api.buzz(40);
  }
  function notifyLabel() {
    if (notify.state === 'denied' && notifyPref() !== 'off') return 'Bloquées';
    return api.notifyOn() ? 'Activées' : 'Coupées';
  }
  function toggleNotify(row) {
    var paint = function () { var b = row && row.querySelector('b'); if (b) b.textContent = notifyLabel(); };
    if (api.notifyOn()) { setPref('off'); api.plan([]); paint(); return; }
    api.askNotify().then(function (ok) {
      if (!ok) api.say('🔔 Autorise les notifications de Dernier Bastion dans les réglages Android.');
      paint();
    });
  }

  // ---------------------------------------------------------------- Transfert de partie

  function encode(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj));
    var bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return CODE_PREFIX + btoa(bin);
  }
  function decode(text) {
    var s = String(text || '').replace(/\s+/g, '');
    if (s.indexOf(CODE_PREFIX) !== 0) throw new Error('prefix');
    var bin = atob(s.slice(CODE_PREFIX.length));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var obj = JSON.parse(new TextDecoder().decode(bytes));
    if (!obj || obj.v !== 1 || !obj.data || typeof obj.data !== 'object') throw new Error('format');
    return obj;
  }

  var layer = null;
  function overlay(html) {
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'p29-layer';
      document.body.appendChild(layer);
      layer.addEventListener('click', function (e) {
        if (e.target === layer || e.target.closest('[data-p29-close]')) layer.classList.remove('show');
      });
    }
    layer.innerHTML = '<div class="p29-card">' + html + '<button class="p29-close" data-p29-close>Fermer</button></div>';
    layer.classList.add('show');
    return layer;
  }

  function exportSave() {
    var data = {};
    for (var i = 0; i < window.localStorage.length; i++) {
      var k = window.localStorage.key(i);
      data[k] = window.localStorage.getItem(k);
    }
    var code = encode({ v: 1, at: new Date().toISOString(), data: data });
    var el = overlay('<h2>Exporter la partie</h2><p>Copie ce code et garde-le (notes, e-mail…). Sur l’autre téléphone : Réglages → Importer une partie.</p>' +
      '<textarea readonly spellcheck="false"></textarea><button class="p29-main" data-p29-copy>Copier le code</button>');
    var area = el.querySelector('textarea');
    area.value = code;
    el.querySelector('[data-p29-copy]').addEventListener('click', function () {
      var ok = function () { api.say('📋 Code copié'); };
      area.select();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(ok, function () { if (document.execCommand('copy')) ok(); });
      } else if (document.execCommand('copy')) ok();
    });
  }

  function importSave() {
    var el = overlay('<h2>Importer une partie</h2><p>Colle le code exporté depuis l’autre appareil. La partie de ce téléphone sera remplacée par celle du code.</p>' +
      '<textarea spellcheck="false" placeholder="BASTION1:…"></textarea><p class="p29-error" hidden>Ce code n’est pas valide.</p><button class="p29-main" data-p29-load>Remplacer ma partie</button>');
    el.querySelector('[data-p29-load]').addEventListener('click', function () {
      var obj;
      try { obj = decode(el.querySelector('textarea').value); } catch (e) {
        el.querySelector('.p29-error').hidden = false;
        return;
      }
      window.sessionStorage.setItem(IMPORT_KEY, JSON.stringify(obj.data));
      window.location.reload();
    });
  }

  /** Lignes ajoutees aux Reglages du jeu. */
  api.panel = function () {
    var row = function (k, name, state) {
      return '<button data-p29="' + k + '" class="row"><span>' + name + '</span><b>' + state + '</b></button>';
    };
    var html = row('export', 'Exporter la partie', 'Code') + row('import', 'Importer une partie', 'Code');
    if (has('LocalNotifications')) html += row('notify', 'Notifications', notifyLabel());
    html += row('haptics', 'Vibrations', hapticLabel());
    if (has('NativePurchases')) html += row('restore', 'Achats', 'Restaurer');
    html += row('prologue', 'Revoir le prologue', 'Le Refuge');
    if (ads.privacy) html += row('privacy', 'Confidentialité des pubs', 'Régler');
    return html;
  };

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-p29]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    var k = b.getAttribute('data-p29');
    if (k === 'export') exportSave();
    else if (k === 'import') importSave();
    else if (k === 'restore') api.restore();
    else if (k === 'notify') toggleNotify(b);
    else if (k === 'haptics') toggleHaptics(b);
    else if (k === 'prologue') {
      // Le jeu s'enregistre en quittant la page (pagehide), puis rouvre sur la bataille.
      window.sessionStorage.setItem('db.prologue29', '1');
      window.location.reload();
    }
    else if (k === 'privacy') call('AdMob', 'showPrivacyOptionsForm', {}).catch(function () {});
  }, true);

  var css = document.createElement('style');
  css.textContent =
    '.p29-layer{position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;background:#031821cc;padding:18px}' +
    '.p29-layer.show{display:flex}' +
    '.p29-card{width:min(420px,100%);max-height:90vh;overflow:auto;background:#0b3444;color:#fff;border:3px solid #fff;border-radius:18px;padding:18px;font:inherit;display:flex;flex-direction:column;gap:10px}' +
    '.p29-card h2{margin:0;font-size:22px}.p29-card p{margin:0;line-height:1.35;opacity:.92}' +
    '.p29-card textarea{width:100%;height:120px;border-radius:10px;border:2px solid #ffffff55;background:#03202b;color:#fff;font:12px/1.3 monospace;padding:8px;box-sizing:border-box}' +
    '.p29-card button{font:inherit;font-weight:800;border-radius:12px;border:0;padding:12px;cursor:pointer}' +
    '.p29-main{background:linear-gradient(180deg,#ffd84a,#f5a623);color:#3b2410}.p29-close{background:#ffffff22;color:#fff}' +
    '.p29-error{color:#ff9a8a}';
  (document.head || document.documentElement).appendChild(css);

  if (isNative) {
    // Laisser le jeu demarrer avant de parler a Google Play.
    window.setTimeout(function () {
      startShop();
      checkNotify();
      if (has('AdMob')) adsReady().then(preload).catch(function () {});
    }, 2500);
  }

  window.play29 = api;
})();
