# Snaps

Photo albums for T&Co. — Next.js on Vercel, styled with Grunnur (T&Co. design system).
Live: https://tryggvihilmars.com/snaps (rewritten from the tryggvihilmars project to this one, basePath /snaps)

## Vercel setup
Environment variables (Production + Preview):

| Name | Value |
| --- | --- |
| `SNAPS_PASSWORD` | the shared password |
| `SNAPS_SECRET` | any long random string (e.g. `openssl rand -hex 32`) |

| `R2_ACCOUNT_ID` | Cloudflare account ID |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | R2 API token `snaps-vercel` (Object Read only, bucket `snaps`) |
| `R2_BUCKET` | `snaps` |

Changing the password or secret logs everyone out. A login lasts 30 days.

## Photo storage
If the R2 variables are set and the bucket holds `data.json`, albums and photos come from R2
(private bucket; the site hands out signed URLs valid for a day or two). Otherwise the site uses `content/` in this repo.
Bucket layout mirrors `content/`: `data.json`, `albums/<folder>/full/*.jpg`, `albums/<folder>/thumb/*-640.webp|*-1280.webp`.
Fonts come from Adobe Fonts kit `usb7hfj`: add the site's domains under the Web Project in Adobe Fonts.

## How it works
- `proxy.js` and every page check a signed cookie; `/media/...` serves photos only after login.
- Photos live in `content/albums/<folder>/` (outside `public/`):
  - `full/*.jpg` — Lightroom export, served as-is (target: 2560 px long edge, JPEG 80, sRGB)
  - `thumb/<name>-640.webp`, `thumb/<name>-1280.webp` — grid images
  - `album.json` — optional `{ "title", "date", "cover" }`
- `content/data.json` is generated: albums newest first (earliest capture date), photos in file order,
  cover = first photo unless `album.json` says otherwise, EXIF line read at build time.

## Adding an album (until the Lightroom publish service is ready)
```sh
python3 tools/make_images.py ~/Export/Kerlingafjoll content/albums/kerlingafjoll
echo '{"title":"Kerlingafjöll"}' > content/albums/kerlingafjoll/album.json
npm run data
git add content && git commit -m "Kerlingafjöll" && git push
```
Next step: photos move to Cloudflare R2, published straight from Lightroom.
