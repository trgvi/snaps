-- Helpers for the Snaps publish service: names, EXIF line, JSON, shell, rclone.
local LrDate = import 'LrDate'
local LrTasks = import 'LrTasks'
local LrFileUtils = import 'LrFileUtils'
local LrPathUtils = import 'LrPathUtils'

local LrLogger = import 'LrLogger'

local Snaps = {}
-- Log: ~/Documents/LrClassicLogs/Snaps.log
Snaps.log = LrLogger('Snaps')
Snaps.log:enable('logfile')
Snaps.LONG_EDGE = 3000
Snaps.THUMBS = { 640, 1280 }

local map = {
  ['á']='a',['Á']='a',['é']='e',['É']='e',['í']='i',['Í']='i',['ó']='o',['Ó']='o',['ú']='u',['Ú']='u',
  ['ý']='y',['Ý']='y',['þ']='th',['Þ']='th',['æ']='ae',['Æ']='ae',['ö']='o',['Ö']='o',['ð']='d',['Ð']='d',
  ['ä']='a',['ü']='u',['ø']='o',['å']='a',['ñ']='n',['ç']='c',
}
function Snaps.slug(title)
  local s = title or ''
  for k, v in pairs(map) do s = s:gsub(k, v) end
  s = s:lower():gsub('[^a-z0-9]+', '-'):gsub('^%-+', ''):gsub('%-+$', '')
  if s == '' then s = 'album' end
  return s
end

-- Stable file id per photo: first 12 hex characters of the catalog uuid.
function Snaps.photoId(photo)
  local uuid = photo:getRawMetadata('uuid') or tostring(photo.localIdentifier)
  return (uuid:gsub('[^%w]', ''):lower():sub(1, 12))
end

-- Size of the exported file: cropped size, long edge limited, never enlarged.
function Snaps.size(photo)
  local d = photo:getRawMetadata('croppedDimensions') or { width = 3, height = 2 }
  local w, h = d.width, d.height
  local long = math.max(w, h)
  if long > Snaps.LONG_EDGE then
    local k = Snaps.LONG_EDGE / long
    w, h = math.floor(w * k + 0.5), math.floor(h * k + 0.5)
  end
  return w, h
end

local function trim(s) return s and (s:gsub('^%s+', ''):gsub('%s+$', '')) or nil end
local function num(n) -- 4.5 → "4.5", 23.0 → "23"
  if n == math.floor(n) then return string.format('%d', n) end
  return (string.format('%.1f', n):gsub('%.0$', ''))
end

-- "FUJIFILM · X100VI · 23 mm · f/4.5 · 1/320 · ISO 500 · 19/10/2026" as a list.
function Snaps.exif(photo)
  local parts = {}
  local function add(v) if v and v ~= '' then parts[#parts + 1] = v end end
  add(trim(photo:getFormattedMetadata('cameraMake')))
  add(trim(photo:getFormattedMetadata('cameraModel')))
  local focal = photo:getRawMetadata('focalLength')
  if type(focal) == 'number' and focal > 0 then add(num(focal) .. ' mm') end
  local f = photo:getRawMetadata('aperture')
  if type(f) == 'number' and f > 0 then add('f/' .. num(f)) end
  local t = photo:getRawMetadata('shutterSpeed')
  if type(t) == 'number' and t > 0 then
    if t >= 1 then add(num(t) .. 's') else add('1/' .. math.floor(1 / t + 0.5)) end
  end
  local iso = photo:getRawMetadata('isoSpeedRating')
  if type(iso) == 'number' and iso > 0 then add('ISO ' .. math.floor(iso)) end
  local d = photo:getRawMetadata('dateTimeOriginal')
  if type(d) == 'number' then add(LrDate.timeToUserFormat(d, '%d/%m/%Y')) end
  return parts
end

function Snaps.isCover(photo)
  for _, kw in ipairs(photo:getRawMetadata('keywords') or {}) do
    local n = kw:getName():lower()
    if n == 'forsíða' or n == 'forsida' or n == 'cover' then return true end
  end
  return false
end

-- Minimal JSON encoder (strings, numbers, booleans, arrays, objects).
local function encode(v)
  local t = type(v)
  if t == 'string' then
    return '"' .. v:gsub('[%c"\\]', function(c)
      if c == '"' then return '\\"' elseif c == '\\' then return '\\\\' end
      return string.format('\\u%04x', c:byte())
    end) .. '"'
  elseif t == 'number' then return num(v)
  elseif t == 'boolean' then return tostring(v)
  elseif t == 'table' then
    if #v > 0 or next(v) == nil then
      local out = {}
      for i = 1, #v do out[i] = encode(v[i]) end
      return '[' .. table.concat(out, ',') .. ']'
    end
    local keys, out = {}, {}
    for k in pairs(v) do keys[#keys + 1] = k end
    table.sort(keys)
    for _, k in ipairs(keys) do out[#out + 1] = encode(k) .. ':' .. encode(v[k]) end
    return '{' .. table.concat(out, ',') .. '}'
  end
  return 'null'
end
Snaps.json = encode

function Snaps.writeFile(path, text)
  local f = assert(io.open(path, 'wb'))
  f:write(text)
  f:close()
end

local function q(s) return "'" .. tostring(s):gsub("'", "'\\''") .. "'" end
Snaps.quote = q

-- Run a shell command. Returns true, or false and the error text (no pcall needed: Lightroom cannot yield inside pcall).
function Snaps.run(cmd)
  local log = LrFileUtils.chooseUniqueFileName(LrPathUtils.child(LrPathUtils.getStandardFilePath('temp'), 'snaps-log.txt'))
  Snaps.log:info('run', cmd:sub(1, 300))
  local status = LrTasks.execute(cmd .. ' > ' .. q(log) .. ' 2>&1')
  local out = LrFileUtils.exists(log) and (LrFileUtils.readFile(log) or '') or ''
  LrFileUtils.delete(log)
  if status ~= 0 then
    Snaps.log:error('failed', status, out:sub(-600))
    return false, 'Skipun mistókst (' .. tostring(status) .. '):\n' .. cmd:sub(1, 200) .. '\n' .. out:sub(-600)
  end
  return true
end

function Snaps.rclonePath(settings)
  local candidates = { settings.rclonePath, '/usr/local/bin/rclone', '/opt/homebrew/bin/rclone' }
  for _, p in ipairs(candidates) do
    if p and p ~= '' and LrFileUtils.exists(p) then return p end
  end
  return nil
end

-- rclone subcommand against the bucket path, e.g. Snaps.rclone(s, 'copy', localDir, 'albums/x')
function Snaps.rclone(settings, sub, a, b)
  local exe = Snaps.rclonePath(settings)
  if not exe then return false, 'rclone fannst ekki. Settu slóðina í Snaps-stillingarnar (t.d. /usr/local/bin/rclone).' end
  local remote = (settings.remote or 'r2:snaps'):gsub('/+$', '')
  local args = { q(exe), sub }
  if b then args[#args + 1] = q(a); args[#args + 1] = q(remote .. '/' .. b)
  else args[#args + 1] = q(remote .. '/' .. a) end
  args[#args + 1] = '--s3-no-check-bucket --exclude .DS_Store'
  return Snaps.run(table.concat(args, ' '))
end

function Snaps.thumbs(fullPath, thumbDir, id)
  for _, w in ipairs(Snaps.THUMBS) do
    local out = LrPathUtils.child(thumbDir, id .. '-' .. w .. '.jpg')
    local ok, err = Snaps.run('/usr/bin/sips -s format jpeg -s formatOptions 84 -Z ' .. w .. ' ' .. q(fullPath) .. ' --out ' .. q(out))
    if not ok then return false, err end
  end
  return true
end

function Snaps.freshDir(name)
  local dir = LrPathUtils.child(LrPathUtils.getStandardFilePath('temp'), name)
  if LrFileUtils.exists(dir) then LrFileUtils.delete(dir) end
  LrFileUtils.createAllDirectories(dir)
  return dir
end

-- album.json from a map remoteId → photo (all photos that are on the site).
function Snaps.albumJson(title, folder, photos)
  local list = {}
  for _, photo in pairs(photos) do
    local w, h = Snaps.size(photo)
    list[#list + 1] = { photo = photo, t = photo:getRawMetadata('dateTimeOriginal') or 0,
      entry = { file = Snaps.photoId(photo) .. '.jpg', w = w, h = h, exif = Snaps.exif(photo) } }
  end
  table.sort(list, function(a, b) if a.t ~= b.t then return a.t < b.t end return a.entry.file < b.entry.file end)
  local out, cover, first = {}, nil, nil
  for i, item in ipairs(list) do
    out[i] = item.entry
    if not cover and Snaps.isCover(item.photo) then cover = item.entry.file end
    if not first and item.t > 0 then first = item.t end
  end
  return Snaps.json({
    title = title, slug = folder, thumbExt = 'jpg',
    date = first and LrDate.timeToUserFormat(first, '%Y-%m-%d') or nil,
    cover = cover or (out[1] and out[1].file) or nil,
    photos = out,
  })
end

-- Photos already on the site: remoteId → photo.
function Snaps.publishedPhotos(collection, exclude)
  local photos = {}
  for _, pub in ipairs(collection:getPublishedPhotos()) do
    local id = pub:getRemoteId()
    if id and id ~= '' and not (exclude and exclude[id]) then photos[id] = pub:getPhoto() end
  end
  return photos
end

function Snaps.uploadAlbumJson(settings, title, folder, photos)
  local dir = Snaps.freshDir('snaps-json-' .. folder)
  Snaps.writeFile(LrPathUtils.child(dir, 'album.json'), Snaps.albumJson(title, folder, photos))
  return Snaps.rclone(settings, 'copy', dir, 'albums/' .. folder)
end

return Snaps
