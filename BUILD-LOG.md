# BUILD LOG — Mudline Rally — Forest Stages (Akun 3, @desember179)

makefun anchor 123ee502d4077154170ec70693080d3f1140e71d round 34479531

- Builder: akun 3 — @desember179 / GitHub Desember17-cpu / repo racing-mudline-rally
- Kompetisi: best-racing-game-20261202-2000 ("Make the best racing game"), buka 3 Des 2026 03:00 WIB
- Sesi builder dimulai 03:10 WIB (setelah buka) — thinking_in_window aman.
- Konsep: rally hutan 2.5D low-poly (three.js r160 vendored di game/vendor/), etape point-to-point
  dengan checkpoint, permukaan lumpur/kerikil/aspal + hujan, pilihan ban gravel vs mud, pacenote.
- Varian duel: 3D-A (three.js, ini) vs 2D-A (top-down rally, di variants/2d-a/).

## Duel tangga (§36) — 3D-A vs 2D-A, dua arah, lensa juri BEDAH.md
- 3D-A (three.js chase-cam): cover = trek hutan + mobil kuning + CHECKPOINT 5/6 + 146 km/h +
  gantry FINISH terbaca dalam 1 frame; hujan, lumpur di bodi, FOV melebar saat cepat.
- 2D-A (top-down): cover juga lengkap (CHECKPOINT 5/6 + 153 km/h + garis FINISH catur +
  label FINISH), trek + permukaan terbaca sangat jelas, tapi kecepatan kurang terasa.
- Kriteria 1: seri (keduanya lengkap 1 frame). Kriteria 2: seri (simulasi sama).
  Kriteria 3 (feel): 3D-A menang jelas — chase-cam + FOV + hujan + lompatan.
  Kriteria 4 (look): 3D-A menang — hutan low-poly + gantry lebih diingat daripada ribbon hijau.
  Kriteria 5 (struktur): seri (3D-A 10 file, 2D-A 8 file, masing-masing 1 tugas jelas).
- PEMENANG: 3D-A. H2H vs STARTER (Block Dodger, house game #2): menang TELAK — starter bukan
  game balap (tanpa trek/mobil/lap/kecepatan/garis finis), 3D-A memenuhi semua kriteria 1–5.
- Varian B (3D-B pseudo-3D, 2D-B side-view) TIDAK dibangun — waktu dipakai memperkuat 3D-A;
  sesuai timebox, varian B hanya bila ada waktu sebelum ~07:00 WIB.
- Determinisme screenshot: ?shot=start&seed=1 dua run → sha256 identik
  e9e1a9626f00f392030483e65131cb0ff9a0d1f115fceb3ca8c9f3f4f99618bd.
- Semua kode game ditulis dari nol di sesi ini. Yang disalin via `cp` shell (isi tidak dibaca ke konteks):
  vendor/makefun-game.ts (kit, tak berubah) + game/vendor/three.min.js (three.js r160 UMD, unduh segar
  dari unpkg — BUKAN dari repo akun lain). LICENSE MIT sudah ada dari koordinator.
- Screenshot: render asli kode game di headless Chromium, ?shot=start|play|end&seed=1 + autopilot.
