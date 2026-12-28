/* CG Alert rule (2026-12-25): when might Chenggong break?

   Pure functions, no DOM, so the same file runs in the page and in Node for
   testing. Everything here was set from the owner's report that last
   Sun Dec 20's best window (afternoon into evening) had the Chenggong buoy at
   2.9–3.1 m, 6.3–7.0 s, 58–63° on a mid tide, while the same 3.0 m that
   morning at 47–51° was not the best. So the rule is about *effective* size:
   buoy height, credited for a more easterly angle and a longer period
   (the owner's rule: swell further E of N, and longer, wraps in more).

   Effective height  E = H × angle factor × period factor
     angle factor   1 + 0.01 per degree from 60°, direction capped at 70°,
                    clamped 0.85–1.10   (51° -> 0.91, 62° -> 1.02, 70°+ -> 1.10)
     period factor  1 + 0.06 per second from 6.6 s, clamped 0.90–1.15
   Likely   E >= 2.9 m   (last Sunday's best window: E 2.9–3.2)
   Possible E >= 2.5 m   (Dec 26, 06:00–07:30, buoy E 2.5–2.6: broke and was fun)
   A day's level counts DAYLIGHT hours only (Dec 26 swell peaked at 02:00, in the dark).
   Forecast ran ~20% high that day (3.3 m forecast, 2.4 m buoy) and it still broke.
   The two coefficients are judgment from ONE weekend plus the Sep–Dec logs;
   the thresholds are the owner's. Tune them after sessions are logged.

   Tide: mid tide = outside 1.5 h either side of a high or low (owner's rule).
   Daylight: civil twilight to civil twilight.

   Forecast side: the four Chenggong wave forecasts (Open-Meteo, ECMWF,
   GFS-Wave at the buoy position, and CWA's Chenggong coastal forecast) are
   each corrected for how they have run against the buoy in NE swells (the
   hours when Open-Meteo forecast >= 1.8 m from 30–75°, Sep 14–Dec 25, 259 h
   over 21 days, 24 h ahead), then the median is taken. ECMWF and CWA run
   high at Chenggong, Open-Meteo about right.
   Hindcast, 24 h ahead, 80 days: a day flagged when >= 3 hours had E >= 2.5
   caught 8 of 12 event days with 2 false alarms (48 h: 7 of 10, 1 false).
   At E >= 2.9: 5 caught, 1 false, 7 missed — so "Possible" is the level that
   catches marginal days and "Likely" is the confident one.

   Upstream (Longdong 46694A, Hualien 46699A): a reading >= 3.0 m, >= 6.3 s,
   from 20–90° is a heads-up only. In the three NE-monsoon events (Nov 9,
   Nov 25, Dec 20) it came 7, 8 and 11 hours ahead of Chenggong, but only 3 of
   12 such readings since Oct 21 were followed by a Chenggong event (post-
   typhoon swell and Longdong-only readings gave the false alarms), so it
   never raises the alert by itself. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.CGRule = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var HOUR = 3600000;
  var P = {
    likely: 2.9, possible: 2.5,   // buoy readings. Dec 26 06:00–07:30 broke and was fun at E 2.5–2.6, so 2.5 stays
    likelyFc: 2.9,                // forecast days use the same 2.9 (a 3.1 margin was tried 12-26 and reverted 12-28)
    refDir: 60, dirCap: 70, refT: 6.6,
    minHours: 3,              // hours at/above a level for a day to carry it
    midTideH: 1.5,            // hours either side of a turn that are not "mid"
    big: 4.5,                 // buoy height above which the rule is untested
    // Corrections to each forecast, observed/forecast in NE swell at the buoy.
    cal: {
      open_meteo: { h: 1.04, t: 0.82, d: -1 },
      ecmwf: { h: 0.71, t: 0.77, d: 14 },
      gfs_wave: { h: 0.95, t: 0.70, d: 12 },
      cwa: { h: 0.78, t: 0.89, d: null }
    },
    up: { minH: 3.0, minT: 6.3, dirMin: 20, dirMax: 90, staleMs: 6 * HOUR, leadText: "about 8–11 h" }
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; }

  // Effective height from a buoy-style reading (m, s, degrees).
  function heff(h, t, d) {
    if (h === null || h === undefined || t === null || t === undefined || d === null || d === undefined) return null;
    return h * clamp(1 + 0.01 * (Math.min(d, P.dirCap) - P.refDir), 0.85, 1.10) * clamp(1 + 0.06 * (t - P.refT), 0.90, 1.15);
  }
  function levelOf(e) { return e === null ? null : e >= P.likely ? "likely" : e >= P.possible ? "possible" : null; }

  /* ---------- tide ---------- */
  // turns: [{t: ms}] sorted. Returns [[from, to], ...] of mid-tide stretches.
  function midWindows(turns) {
    var out = [], m = P.midTideH * HOUR;
    for (var i = 0; i < turns.length - 1; i++) {
      var a = turns[i].t + m, b = turns[i + 1].t - m;
      if (b > a) out.push([a, b]);
    }
    return out;
  }
  function inAny(wins, t) { for (var i = 0; i < wins.length; i++) if (t >= wins[i][0] && t < wins[i][1]) return wins[i]; return null; }
  // Where is the tide, for the owner's rule, at time t?
  function tideNow(turns, t) {
    var wins = midWindows(turns), w = inAny(wins, t);
    if (w) return { mid: true, until: w[1] };
    var next = null;
    for (var i = 0; i < wins.length; i++) if (wins[i][0] > t) { next = wins[i]; break; }
    return { mid: false, from: next ? next[0] : null };
  }

  /* ---------- forecast consensus ---------- */
  // models: { open_meteo: [{t,h,p,d}], ecmwf: [...], gfs_wave: [...], cwa: [{t,h,p}] } with t in ms.
  // CWA is 3-hourly, so it is interpolated to the hour. Returns hourly
  // [{t, h, T, d, e, n}] where h, T, d are the corrected medians.
  function interp(arr, t, key) {
    if (!arr || !arr.length) return null;
    for (var i = 0; i < arr.length - 1; i++) {
      if (t >= arr[i].t && t <= arr[i + 1].t) {
        var a = arr[i][key], b = arr[i + 1][key];
        if (a === null || b === null || a === undefined || b === undefined) return null;
        if (arr[i + 1].t - arr[i].t > 4 * HOUR) return null;
        var f = (t - arr[i].t) / (arr[i + 1].t - arr[i].t);
        return a * (1 - f) + b * f;
      }
    }
    return null;
  }
  function consensus(models) {
    var base = models.open_meteo || models.ecmwf || models.gfs_wave || [], out = [];
    base.forEach(function (row) {
      var t = row.t, hs = [], ts = [], ds = [];
      ["open_meteo", "ecmwf", "gfs_wave"].forEach(function (n) {
        var r = (models[n] || []).filter(function (x) { return x.t === t; })[0];
        if (!r || r.h === null || r.h === undefined) return;
        var c = P.cal[n];
        hs.push(r.h * c.h);
        if (r.p !== null && r.p !== undefined) ts.push(r.p * c.t);
        if (r.d !== null && r.d !== undefined) ds.push(r.d + c.d);
      });
      var ch = interp(models.cwa, t, "h"), cp = interp(models.cwa, t, "p");
      if (ch !== null) { hs.push(ch * P.cal.cwa.h); if (cp !== null) ts.push(cp * P.cal.cwa.t); }
      if (hs.length < 3 || !ts.length || !ds.length) return;
      var h = median(hs), T = median(ts), d = median(ds);
      out.push({ t: t, h: h, T: T, d: d, e: heff(h, T, d), n: hs.length });
    });
    return out;
  }

  /* ---------- one forecast day ---------- */
  // cons: consensus rows; turns: tide turns; light: [fromMs, toMs] daylight; k: the day's key (YYYY-MM-DD, Taipei).
  // dayKeyOf(t) turns ms into that key. Returns null when the day has no alert.
  // A window is a stretch of daylight, on a mid tide, in hours at the level:
  // each qualifying forecast hour is cut to the daylight and the mid-tide
  // stretch it overlaps (so a tide that turns at 06:43 gives a window ending
  // 06:43, not 07:00). Pieces under 15 minutes are dropped.
  function windowsAt(rows, thr, wins, light) {
    var segs = [];
    rows.forEach(function (r) {
      if (r.e < thr) return;
      wins.forEach(function (w) {
        var a = Math.max(r.t, w[0], light ? light[0] : -Infinity), b = Math.min(r.t + HOUR, w[1], light ? light[1] : Infinity);
        if (b - a >= 15 * 60000) segs.push({ a: a, b: b, r: r });
      });
    });
    segs.sort(function (x, y) { return x.a - y.a; });
    var out = [];
    segs.forEach(function (s) {
      var last = out[out.length - 1];
      if (last && s.a - last.b <= 60000) { last.b = Math.max(last.b, s.b); if (s.r.e > last.pk.e) last.pk = s.r; }
      else out.push({ a: s.a, b: s.b, pk: s.r });
    });
    return out.map(function (w) { return { a: w.a, b: w.b, h: w.pk.h, T: w.pk.T, d: w.pk.d, e: w.pk.e }; });
  }
  function dayAlert(cons, turns, light, k, dayKeyOf) {
    var rows = cons.filter(function (r) { return dayKeyOf(r.t) === k; });
    if (!rows.length) return null;
    // Only daylight hours count toward the day's level: on Dec 25–26 the swell
    // peaked in the dark and was gone by dawn, which is what the 6–8 am surfer sees.
    var dl = light ? rows.filter(function (r) { return r.t + HOUR / 2 >= light[0] && r.t + HOUR / 2 <= light[1]; }) : rows;
    var nLikely = dl.filter(function (r) { return r.e >= P.likelyFc; }).length;
    var nPossible = dl.filter(function (r) { return r.e >= P.possible; }).length;
    var swell = nLikely >= P.minHours ? "likely" : nPossible >= P.minHours ? "possible" : null;
    if (!swell) return null;
    // The alert level follows the swell alone. Tide and daylight only decide
    // the "best windows": mid-tide daylight stretches where E >= Possible,
    // each tagged by its own peak (likely / possible).
    var level = swell, windows = windowsAt(rows, P.possible, midWindows(turns), light);
    windows.forEach(function (w) { w.level = w.e >= P.likelyFc ? "likely" : "possible"; });
    var peak = rows.reduce(function (x, y) { return y.e > x.e ? y : x; }, rows[0]);
    return {
      level: level, swellLevel: swell, windows: windows,
      tideBlocked: !windows.length,   // swell alert stands, but no mid-tide daylight hour reaches "possible"
      peak: { h: peak.h, T: peak.T, d: peak.d, e: peak.e, t: peak.t }, big: peak.h >= P.big
    };
  }

  /* ---------- right now ---------- */
  // cg: newest Chenggong reading {t, h, T, d}; ups: [{name, t, h, T, d}] for Longdong / Hualien.
  function nowAlert(cg, ups, turns, now) {
    var e = cg ? heff(cg.h, cg.T, cg.d) : null, level = levelOf(e), tide = tideNow(turns || [], now);
    if (level) return { kind: "now", level: level, e: e, cg: cg, tide: tide, big: cg.h >= P.big };
    var hot = (ups || []).filter(function (u) {
      return u && now - u.t <= P.up.staleMs && u.h >= P.up.minH && u.T >= P.up.minT && u.d >= P.up.dirMin && u.d <= P.up.dirMax;
    }).sort(function (a, b) { return b.h - a.h; })[0];
    if (hot) {
      var other = (ups || []).filter(function (u) { return u && u !== hot && now - u.t <= P.up.staleMs; })[0];
      return { kind: "upstream", level: "headsup", up: hot, other: other || null, weak: !!(other && other.h < 2.0), cg: cg, e: e };
    }
    return null;
  }

  return { P: P, heff: heff, levelOf: levelOf, midWindows: midWindows, tideNow: tideNow, consensus: consensus, dayAlert: dayAlert, nowAlert: nowAlert };
});
