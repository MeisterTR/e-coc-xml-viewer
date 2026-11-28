// Erkennt einen neuen Download im freigegebenen Ordner (File System Access API, nur Chrome/Edge).
// ordner: FileSystemDirectoryHandle (oder etwas mit entries(), z. B. im Test).
const PASST = /\.(zip|xml)$/i;

// Namen der XML/ZIP-Dateien, die schon vor der Abfrage im Ordner lagen
export async function namen(ordner) {
  const liste = new Set();
  for await (const [name, h] of ordner.entries()) if (h.kind === 'file' && PASST.test(name)) liste.add(name);
  return liste;
}

// Neue Datei = Name war beim Start nicht da und die Größe ist seit dem letzten Blick gleich geblieben.
// Chrome legt Downloads erst unter „….crdownload“ an und benennt sie am Ende um – das Größen-Paar ist nur die Sicherheit.
export async function neueDatei(ordner, bekannt, groessen) {
  for await (const [name, h] of ordner.entries()) {
    if (h.kind !== 'file' || !PASST.test(name) || bekannt.has(name)) continue;
    const datei = await h.getFile();
    if (datei.size > 0 && groessen.get(name) === datei.size) return datei;
    groessen.set(name, datei.size);
  }
  return null;
}
