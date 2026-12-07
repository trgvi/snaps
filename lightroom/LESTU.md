# Snaps – Lightroom-viðbót

## Uppsetning
1. Afritaðu `Snaps.lrplugin` á fastan stað, t.d. `~/Documents/Lightroom/Snaps.lrplugin`.
2. Lightroom Classic → **File → Plug-in Manager → Add** → veldu `Snaps.lrplugin` → **Done**.
3. Í Library: vinstra megin undir **Publish Services** → **Snaps: Set Up…**
   - Vefur: `https://tryggvihilmars.com/snaps`
   - rclone: `/usr/local/bin/rclone`
   - Fata: `r2:snaps`
   → **Save**.

## Albúm
- Hægrismelltu á **Snaps** → **Create Albúm…** → nafnið verður titill albúmsins.
- Dragðu myndir í safnið og ýttu á **Publish**.
- Taka mynd út: fjarlægðu hana úr safninu og ýttu á **Publish**.
- Endurnefna safn: titillinn breytist, slóðin heldur sér.
- Eyða safni: albúmið hverfur af vefnum.
- Forsíða: veldu mynd → Library → Plug-in Extras → Snaps: Nota sem forsíðu (vefurinn uppfærist strax). Annars fyrsta mynd eftir tökutíma.
- Röð: eftir tökutíma.

Myndir: 3000 px langhlið, JPEG 90, sRGB, engin skerping, staðsetning fjarlægð.
Smámyndir 640 og 1280 px eru búnar til með `sips` (innbyggt í macOS).
