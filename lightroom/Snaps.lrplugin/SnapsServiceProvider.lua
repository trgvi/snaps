-- Snaps publish service: each published collection is an album on the site.
-- Photos: 3000 px JPEG + 640/1280 px thumbnails (sips) → R2 via rclone, plus albums/<folder>/album.json.
local LrApplication = import 'LrApplication'
local LrDialogs = import 'LrDialogs'
local LrFileUtils = import 'LrFileUtils'
local LrPathUtils = import 'LrPathUtils'
local LrView = import 'LrView'
local Snaps = require 'Snaps'
local log = Snaps.log
local bind = LrView.bind

local provider = {
  supportsIncrementalPublish = 'only',
  hideSections = { 'exportLocation', 'fileNaming', 'fileSettings', 'imageSettings', 'outputSharpening', 'video', 'watermarking' },
  allowFileFormats = { 'JPEG' },
  allowColorSpaces = { 'sRGB' },
  canExportVideo = false,
  small_icon = nil,
  titleForPublishedCollection = 'Albúm',
  titleForPublishedCollection_standalone = 'Albúm',
  titleForGoToPublishedCollection = 'Opna á Snaps',
  titleForGoToPublishedPhoto = 'Opna á Snaps',
  exportPresetFields = {
    { key = 'rclonePath', default = '/usr/local/bin/rclone' },
    { key = 'remote', default = 'r2:snaps' },
    { key = 'siteUrl', default = 'https://snaps-tawny.vercel.app' },
  },
}

-- Fixed export quality, whatever the dialog says.
function provider.updateExportSettings(s)
  s.LR_format = 'JPEG'
  s.LR_jpeg_quality = 0.85
  s.LR_export_colorSpace = 'sRGB'
  s.LR_size_doConstrain = true
  s.LR_size_doNotEnlarge = true
  s.LR_size_resizeType = 'longEdge'
  s.LR_size_maxHeight = Snaps.LONG_EDGE
  s.LR_size_maxWidth = Snaps.LONG_EDGE
  s.LR_size_units = 'pixels'
  s.LR_size_resolution = 144
  s.LR_outputSharpeningOn = true
  s.LR_outputSharpeningMedia = 'screen'
  s.LR_outputSharpeningLevel = 2
  s.LR_removeLocationMetadata = true
  s.LR_removeFaceMetadata = true
  s.LR_embeddedMetadataOption = 'allExceptCameraRawInfo'
end

function provider.getCollectionBehaviorInfo()
  return { defaultCollectionName = 'Nýtt albúm', defaultCollectionCanBeDeleted = true, canAddCollection = true, maxCollectionSetDepth = 0 }
end

function provider.sectionsForTopOfDialog(f, p)
  return {
    {
      title = 'Snaps',
      synopsis = bind 'siteUrl',
      f:row { f:static_text { title = 'Vefur', width = 90 }, f:edit_field { value = bind 'siteUrl', width_in_chars = 40 } },
      f:row { f:static_text { title = 'rclone', width = 90 }, f:edit_field { value = bind 'rclonePath', width_in_chars = 40 } },
      f:row { f:static_text { title = 'Fata', width = 90 }, f:edit_field { value = bind 'remote', width_in_chars = 40 } },
      f:static_text { title = 'Myndir fara út 3000 px, JPEG 85, sRGB, án staðsetningar. Hvert safn er albúm. '
        .. 'Röð mynda fylgir tökutíma. Forsíða: fyrsta myndin, eða mynd með leitarorðinu „forsíða“.',
        wrap = true, width_in_chars = 56 },
    },
  }
end

local function siteLink(settings, folder)
  return (settings.siteUrl or ''):gsub('/+$', '') .. '/' .. folder
end

-- Folder name is fixed on first publish (stored as the collection's remote id), so renaming only changes the title.
-- Recorded through the export session, as Lightroom's own publish samples do (no catalog write during export).
local function folderFor(collection, settings, exportSession)
  local folder = collection:getRemoteId()
  if folder and folder ~= '' then return folder end
  folder = Snaps.slug(collection:getName())
  exportSession:recordRemoteCollectionId(folder)
  exportSession:recordRemoteCollectionUrl(siteLink(settings, folder))
  return folder
end

-- Photos already on the site: remoteId → photo.
local function publishedPhotos(collection, exclude)
  local photos = {}
  for _, pub in ipairs(collection:getPublishedPhotos()) do
    local id = pub:getRemoteId()
    if id and id ~= '' and not (exclude and exclude[id]) then photos[id] = pub:getPhoto() end
  end
  return photos
end

local function uploadAlbumJson(settings, title, folder, photos)
  local dir = Snaps.freshDir('snaps-json-' .. folder)
  Snaps.writeFile(LrPathUtils.child(dir, 'album.json'), Snaps.albumJson(title, folder, photos))
  return Snaps.rclone(settings, 'copy', dir, 'albums/' .. folder)
end

function provider.processRenderedPhotos(functionContext, exportContext)
  local settings = exportContext.propertyTable
  local collection = exportContext.publishedCollection
  local count = exportContext.exportSession:countRenditions()
  local progress = exportContext:configureProgress { title = 'Sendi á Snaps: ' .. collection:getName() }
  log:info('publish start', collection:getName(), count)
  local folder = folderFor(collection, settings, exportContext.exportSession)
  local stage = Snaps.freshDir('snaps-' .. folder)
  local fullDir, thumbDir = LrPathUtils.child(stage, 'full'), LrPathUtils.child(stage, 'thumb')
  LrFileUtils.createAllDirectories(fullDir)
  LrFileUtils.createAllDirectories(thumbDir)

  local done = {}
  local i = 0
  for _, rendition in exportContext:renditions { stopIfCanceled = true } do
    i = i + 1
    progress:setCaption('Undirbý ' .. i .. ' af ' .. count)
    local ok, path = rendition:waitForRender()
    if ok then
      local id = Snaps.photoId(rendition.photo)
      local full = LrPathUtils.child(fullDir, id .. '.jpg')
      local moved = LrFileUtils.copy(path, full)
      local thumbOk, err = Snaps.thumbs(full, thumbDir, id)
      if moved and thumbOk then done[#done + 1] = { rendition = rendition, id = folder .. '/' .. id, photo = rendition.photo }
      else rendition:uploadFailed(err or 'Gat ekki afritað mynd.') end
      LrFileUtils.delete(path)
    else
      rendition:uploadFailed(path)
    end
    progress:setPortionComplete(i, count + 2)
  end
  if progress:isCanceled() then return end

  log:info('rendered', #done)
  progress:setCaption('Sendi myndir í R2…')
  local ok, err = Snaps.rclone(settings, 'copy', stage, 'albums/' .. folder)
  if not ok then
    for _, d in ipairs(done) do d.rendition:uploadFailed('rclone: ' .. tostring(err)) end
    LrDialogs.message('Snaps: upphleðsla mistókst', tostring(err), 'critical')
    return
  end
  local link = siteLink(settings, folder)
  for n, d in ipairs(done) do
    d.rendition:recordPublishedPhotoId(d.id)
    d.rendition:recordPublishedPhotoUrl(link)
  end

  log:info('uploaded', folder)
  progress:setCaption('Uppfæri albúmið…')
  local photos = publishedPhotos(collection)
  for _, d in ipairs(done) do photos[d.id] = d.photo end
  local okJson, errJson = uploadAlbumJson(settings, collection:getName(), folder, photos)
  if not okJson then LrDialogs.message('Snaps: album.json mistókst', tostring(errJson), 'critical') end
  LrFileUtils.delete(stage)
  progress:setPortionComplete(1, 1)
end

function provider.deletePhotosFromPublishedCollection(settings, photoIds, deletedCallback, localCollectionId)
  local collection = LrApplication.activeCatalog():getPublishedCollectionByLocalIdentifier(localCollectionId)
  local removed = {}
  for _, remoteId in ipairs(photoIds) do
    local folder, id = remoteId:match('^(.-)/([^/]+)$')
    if folder then
      Snaps.rclone(settings, 'deletefile', 'albums/' .. folder .. '/full/' .. id .. '.jpg')
      for _, w in ipairs(Snaps.THUMBS) do
        Snaps.rclone(settings, 'deletefile', 'albums/' .. folder .. '/thumb/' .. id .. '-' .. w .. '.jpg')
      end
    end
    removed[remoteId] = true
    deletedCallback(remoteId)
  end
  if collection then
    local folder = collection:getRemoteId()
    local photos = publishedPhotos(collection, removed)
    if folder and next(photos) then
      local ok, err = uploadAlbumJson(settings, collection:getName(), folder, photos)
      if not ok then LrDialogs.message('Snaps: album.json mistókst', tostring(err), 'critical') end
    elseif folder then
      Snaps.rclone(settings, 'purge', 'albums/' .. folder)
    end
  end
end

function provider.deletePublishedCollection(settings, info)
  local folder = info.remoteId
  if folder and folder ~= '' then
    local ok, err = Snaps.rclone(settings, 'purge', 'albums/' .. folder)
    if not ok then LrDialogs.message('Snaps: gat ekki eytt albúmi', tostring(err), 'warning') end
  end
end

function provider.renamePublishedCollection(settings, info)
  local collection = info.publishedCollection
  local folder = info.remoteId or (collection and collection:getRemoteId())
  if collection and folder and folder ~= '' then
    local photos = publishedPhotos(collection)
    if next(photos) then
      local ok, err = uploadAlbumJson(settings, info.name, folder, photos)
      if not ok then LrDialogs.message('Snaps: album.json mistókst', tostring(err), 'critical') end
    end
  end
end

-- Changing the cover keyword or capture info should republish.
function provider.metadataThatTriggersRepublish()
  return { default = false, keywords = true, dateCreated = true }
end

return provider
