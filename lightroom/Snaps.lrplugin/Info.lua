return {
  LrSdkVersion = 10.0,
  LrSdkMinimumVersion = 6.0,
  LrToolkitIdentifier = 'com.tryggvihilmars.snaps',
  LrPluginName = 'Snaps 1.0.4',
  LrExportServiceProvider = { title = 'Snaps', file = 'SnapsServiceProvider.lua' },
  LrLibraryMenuItems = {
    { title = 'Snaps: Nota sem forsíðu', file = 'SetCover.lua', enabledWhen = 'photosSelected' },
  },
  VERSION = { major = 1, minor = 0, revision = 4 },
}
