# Asset rigged (GLB/glTF) — pipeline opsional

Little Us **belum menyertakan model GLB ber-rig**. Semua karakter di game dibangun secara
prosedural oleh `src/game/characters/CharacterRig.ts` (rig segmented + animasi berbasis kode),
dan lingkungan dibangun oleh `src/game/world/WorldEnvironment.ts` + `WorldDecor.ts`.

Modul `AssetManager.ts` di folder ini adalah **pipeline siap pakai** untuk mengganti/menambah
model ber-rig berlisensi legal tanpa mengubah arsitektur game.

## Cara menambahkan model karakter ber-rig

1. Ekspor dari Blender sebagai **glTF 2.0 Binary (.glb)**, skala metrik, +Y up, menghadap +Z,
   kaki di y = 0, tinggi ±1.45–1.6 m (karakter chibi).
2. Nama bone yang disarankan: `root`, `hips`, `spine`, `chest`, `neck`, `head`,
   `upper_arm_L/R`, `forearm_L/R`, `hand_L/R`, `thigh_L/R`, `shin_L/R`, `foot_L/R`.
3. Sertakan clip animasi dengan nama yang dikenali `CHARACTER_CLIP_MAP`:
   `Idle`, `Walk`, `Run`, `Sit`, `Wave`, `Dance`, `Hug`, `HoldHands`, `Kiss`, `Jump`,
   `Happy`, `Sad`, `Sleep`, `Interact` (atau petakan lewat `clipMap`).
4. Simpan file di `apps/web/public/assets/models/` (mis. `character_hero.glb`).
5. Daftarkan di `RIGGED_MODELS` pada `AssetManager.ts`:

```ts
export const RIGGED_MODELS: RiggedAssetEntry[] = [
  {
    id: "character_hero",
    kind: "character",
    url: "assets/models/character_hero.glb",
    scale: 1,
    yOffset: 0,
    credit: "Nama penulis — CC-BY 4.0 — sumber URL",
  },
];
```

6. Gunakan di `WorldEntities.ts`:

```ts
const entry = assetManager.get("character_hero");
if (entry) {
  const bundle = await assetManager.load(entry);
  const model = await assetManager.instantiate(bundle);
  const animator = assetManager.createAnimator(model, bundle);
  // root.add(model); animator.play(anim); tiap frame animator.update(dt);
} else {
  // fallback prosedural yang sudah ada
}
```

## Cara menambahkan prop dekoratif (pohon, gazebo, dsb.)

Sama seperti di atas dengan `kind: "prop"`, lalu `assetManager.instantiate(bundle)` dan
tempatkan di `WorldDecor.ts` (atau ganti mesh prosedural terkait). Simpan poligon rendah
(< 5k tris per prop) agar tetap ramah perangkat kelas bawah.

## Prinsip

- **Lazy**: `GLTFLoader` diimpor dinamis, tidak masuk bundel utama sampai model diminta.
- **Cache & reuse**: satu file dimuat sekali per URL; instance digandakan lewat
  `SkeletonUtils.clone` sehingga geometri, tekstur, dan tulang dibagi.
- **Jujur**: selama `RIGGED_MODELS` kosong, tidak ada jalur GLB yang diklaim aktif — game
  memakai rig prosedural. Jangan menambah model tanpa lisensi yang jelas (CC0 / CC-BY /
  aset orisinal) dan cantumkan kredit di `credit`.
- **Lisensi**: hindari aset berbayar/berlisensi tertutup atau hasil rip dari game komersial.
