-- Library → Plug-in Extras → Snaps: Nota sem forsíðu
-- Makes the selected photo the album cover on the site right away (no Publish needed).
local LrApplication = import 'LrApplication'
local LrDialogs = import 'LrDialogs'
local LrTasks = import 'LrTasks'
local Snaps = require 'Snaps'
local PLUGIN = 'com.tryggvihilmars.snaps'

local function isSnaps(c)
  return type(c) == 'table' and c.type and c:type() == 'LrPublishedCollection'
    and c:getService():getPluginId() == PLUGIN
end

LrTasks.startAsyncTask(function()
  local catalog = LrApplication.activeCatalog()
  local photo = catalog:getTargetPhoto()
  if not photo then return LrDialogs.message('Snaps', 'Veldu eina mynd fyrst.', 'info') end

  -- The album shown now, or else the Snaps album the photo is in.
  local collection
  for _, src in ipairs(catalog:getActiveSources()) do
    if isSnaps(src) then collection = src break end
  end
  if not collection then
    for _, c in ipairs(photo:getContainedPublishedCollections()) do
      if isSnaps(c) then collection = c break end
    end
  end
  if not collection then return LrDialogs.message('Snaps', 'Myndin er ekki í Snaps-albúmi.', 'info') end

  local folder = collection:getRemoteId()
  local photos = Snaps.publishedPhotos(collection)
  local onSite = false
  for _, p in pairs(photos) do if p.localIdentifier == photo.localIdentifier then onSite = true end end
  if not folder or folder == '' or not onSite then
    return LrDialogs.message('Snaps', 'Birtu myndina fyrst (Publish), svo er hægt að nota hana sem forsíðu.', 'info')
  end

  catalog:withWriteAccessDo('Snaps: forsíða', function()
    local kw = catalog:createKeyword('forsíða', {}, false, nil, true)
    for _, p in ipairs(collection:getPhotos()) do p:removeKeyword(kw) end
    photo:addKeyword(kw)
  end, { timeout = 10 })

  local settings = collection:getService():getPublishSettings()
  local ok, err = Snaps.uploadAlbumJson(settings, collection:getName(), folder, photos)
  if ok then LrDialogs.showBezel('Ný forsíða á Snaps: ' .. collection:getName())
  else LrDialogs.message('Snaps: forsíða mistókst', tostring(err), 'critical') end
end)
