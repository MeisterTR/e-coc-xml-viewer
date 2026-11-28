// Minimaler ZIP-Leser mit Browser-Bordmitteln (DecompressionStream).
// Grenze: kein ZIP64 und keine Verschlüsselung – reicht für die KBA-ZIP; sonst eine Bibliothek wie fflate nehmen.
export async function entpacke(puffer) {
  const v = new DataView(puffer);
  let ende = puffer.byteLength - 22;
  while (ende >= 0 && v.getUint32(ende, true) !== 0x06054b50) ende--;
  if (ende < 0) throw new Error('Keine gültige ZIP-Datei');

  const anzahl = v.getUint16(ende + 10, true);
  let p = v.getUint32(ende + 16, true);
  const dateien = [];
  for (let i = 0; i < anzahl; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP-Verzeichnis beschädigt');
    const methode = v.getUint16(p + 10, true);
    const groesse = v.getUint32(p + 20, true);
    const nameLaenge = v.getUint16(p + 28, true);
    const lokal = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(puffer, p + 46, nameLaenge));
    p += 46 + nameLaenge + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (name.endsWith('/')) continue;

    const start = lokal + 30 + v.getUint16(lokal + 26, true) + v.getUint16(lokal + 28, true);
    let daten = new Uint8Array(puffer, start, groesse);
    if (methode === 8) {
      const strom = new Blob([daten]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      daten = new Uint8Array(await new Response(strom).arrayBuffer());
    } else if (methode !== 0) {
      throw new Error(`ZIP-Methode ${methode} wird nicht unterstützt`);
    }
    dateien.push({ name, text: new TextDecoder().decode(daten) });
  }
  return dateien;
}
