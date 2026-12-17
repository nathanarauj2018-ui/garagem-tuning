// Puts the Garagem Tuning icon and name into the Windows .exe without needing Wine.
const fs = require('fs');
const path = require('path');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const R = ResEdit.default || ResEdit;
  const exeName = fs.readdirSync(context.appOutDir).find((f) => /\.exe$/i.test(f) && !/^(elevate|Uninstall)/i.test(f));
  const exePath = path.join(context.appOutDir, exeName);
  const exe = R.NtExecutable.from(fs.readFileSync(exePath), { ignoreCert: true });
  const res = R.NtExecutableResource.from(exe);

  const ico = R.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  const groups = R.Resource.IconGroupEntry.fromEntries(res.entries);
  const id = groups.length ? groups[0].id : 1;
  const lang = groups.length ? groups[0].lang : 1033;
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, id, lang, ico.icons.map((i) => i.data));

  const vi = R.Resource.VersionInfo.fromEntries(res.entries)[0];
  if (vi) {
    const strings = {
      ProductName: 'Garagem Tuning',
      FileDescription: 'Garagem Tuning',
      CompanyName: 'Garagem Tuning',
      InternalName: 'GaragemTuning',
      OriginalFilename: exeName,
      LegalCopyright: 'Garagem Tuning'
    };
    const langs = vi.getAllLanguagesForStringValues();
    (langs.length ? langs : [{ lang: 1033, codepage: 1200 }]).forEach((l) => vi.setStringValues(l, strings));
    vi.setFileVersion(1, 3, 0, 0);
    vi.setProductVersion(1, 3, 0, 0);
    vi.outputToResourceEntries(res.entries);
  }
  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  • icon and name set on ' + exeName);
};
