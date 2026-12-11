/**
 * The samples saved in other encodings than UTF-8.
 *
 * @packageDocumentation
 */

import { encodeLatin1 } from "./xml-text"

/**
 * Creates the address book saved as ISO-8859-1.
 *
 * @returns The bytes of the file.
 */
export function latin1Sample(): Uint8Array {
  return encodeLatin1(`<?xml version="1.0" encoding="ISO-8859-1"?>
<!-- Saved as ISO-8859-1 (Latin-1), not UTF-8: the bytes for ä, ß, é, ñ, ©, ½ are
     single bytes here. Edge decodes them using the encoding in the declaration. -->
<adressbuch land="Österreich">
  <eintrag id="1">
    <name>Jürgen Weiß</name>
    <straße>Mariahilfer Straße 1½</straße>
    <ort plz="1060">Wien</ort>
    <notiz>Café-Besitzer · Größe: 1,85 m · «Grüß Gott» · © 2026</notiz>
  </eintrag>
  <eintrag id="2">
    <name>José Núñez</name>
    <ort plz="28013">Madrid</ort>
    <notiz>¿Señor? ¡Sí! Preis: 15 £ / 17 € (&#8364; is not in Latin-1, so it is a character reference)</notiz>
  </eintrag>
</adressbuch>
`)
}

/**
 * Creates the strings file saved as UTF-16 little-endian with a byte order mark.
 *
 * @returns The bytes of the file.
 */
export function utf16Sample(): Uint8Array {
  const text = `<?xml version="1.0" encoding="UTF-16"?>
<!-- Saved as UTF-16 little-endian with a byte order mark (as some Windows tools do). -->
<strings xml:lang="mul">
  <string key="greeting.de">Grüße aus Köln</string>
  <string key="greeting.el">Χαιρετισμούς από την Αθήνα</string>
  <string key="greeting.ru">Привет из Москвы</string>
  <string key="greeting.hi">नमस्ते दिल्ली से</string>
  <string key="greeting.zh">来自北京的问候</string>
  <string key="emoji">Astral plane: 𝄞 𝔘𝔫𝔦𝔠𝔬𝔡𝔢 🎉</string>
</strings>
`
  return Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")])
}
