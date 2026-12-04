"""Regenerates the samples that are awkward to write by hand: non-UTF-8 encodings,
deep nesting, the large catalogue and the empty file.

    python tests/generate-samples.py samples
"""
import os, random, sys

out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "samples")
random.seed(42)

# ---- ISO-8859-1 file (bytes are Latin-1, not UTF-8) ----
latin1 = """<?xml version="1.0" encoding="ISO-8859-1"?>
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
"""
with open(os.path.join(out, "encoding-latin1.xml"), "wb") as f:
    f.write(latin1.encode("iso-8859-1", errors="xmlcharrefreplace"))

# ---- UTF-16 LE with BOM ----
utf16 = """<?xml version="1.0" encoding="UTF-16"?>
<!-- Saved as UTF-16 little-endian with a byte order mark (as some Windows tools do). -->
<strings xml:lang="mul">
  <string key="greeting.de">Grüße aus Köln</string>
  <string key="greeting.el">Χαιρετισμούς από την Αθήνα</string>
  <string key="greeting.ru">Привет из Москвы</string>
  <string key="greeting.hi">नमस्ते दिल्ली से</string>
  <string key="greeting.zh">来自北京的问候</string>
  <string key="emoji">Astral plane: 𝄞 𝔘𝔫𝔦𝔠𝔬𝔡𝔢 🎉</string>
</strings>
"""
with open(os.path.join(out, "encoding-utf16-bom.xml"), "wb") as f:
    f.write(b"\xff\xfe" + utf16.encode("utf-16-le"))

# ---- Deep nesting ----
depth = 40
lines = ['<?xml version="1.0" encoding="UTF-8"?>',
         f'<!-- {depth} levels of nesting: indent guides cycle through six colours; try the Levels buttons and Alt+click. -->']
for i in range(depth):
    attrs = f' level="{i + 1}"' + (' marker="halfway"' if i == depth // 2 else "")
    lines.append("  " * i + f"<level{i + 1}{attrs}>")
    if i % 7 == 3:
        lines.append("  " * (i + 1) + f"<sibling note=\"leaf next to level {i + 2}\"/>")
lines.append("  " * depth + "<bottom>You found the bottom.</bottom>")
for i in reversed(range(depth)):
    lines.append("  " * i + f"</level{i + 1}>")
with open(os.path.join(out, "deep-nesting.xml"), "w", encoding="utf-8", newline="\n") as f:
    f.write("\n".join(lines) + "\n")

# ---- Large file ----
words = ("alpha bravo charlie delta echo foxtrot golf hotel india juliett kilo lima mike november oscar papa quebec "
         "romeo sierra tango uniform victor whiskey xray yankee zulu").split()
cats = ["Books", "Garden", "Kitchen", "Toys", "Tools", "Music", "Office", "Sports"]
n = 3500
parts = ['<?xml version="1.0" encoding="UTF-8"?>',
         f'<!-- Generated catalogue: {n} products, about 24,000 elements (~1 MB).',
         '     Opens partly folded to stay fast; "Expand all" draws everything. -->',
         '<catalog xmlns="urn:example:catalog" generated="2026-12-04T00:00:00Z" count="%d">' % n]
for i in range(1, n + 1):
    name = " ".join(random.choice(words).capitalize() for _ in range(random.randint(2, 4)))
    price = random.randint(100, 99999) / 100
    cat = random.choice(cats)
    p = [f'  <product id="P{i:05d}" category="{cat}" active="{str(random.random() > .1).lower()}">',
         f'    <name>{name}</name>',
         f'    <price currency="EUR">{price:.2f}</price>',
         f'    <stock warehouse="W{random.randint(1, 5)}">{random.randint(0, 500)}</stock>']
    if random.random() < .5:
        p.append('    <tags>' + "".join(f'<tag>{random.choice(words)}</tag>' for _ in range(random.randint(1, 4))) + '</tags>')
    if random.random() < .2:
        p.append(f'    <description>{" ".join(random.choice(words) for _ in range(random.randint(8, 30)))} &amp; more.</description>')
    if random.random() < .05:
        p.append(f'    <!-- reviewed by team {random.choice(words)} -->')
    p.append('    <dimensions w="%d" h="%d" d="%d" unit="mm"/>' % (random.randint(10, 900), random.randint(10, 900), random.randint(10, 900)))
    p.append('  </product>')
    parts.extend(p)
parts.append('</catalog>')
with open(os.path.join(out, "large-catalog.xml"), "w", encoding="utf-8", newline="\n") as f:
    f.write("\n".join(parts) + "\n")

# ---- Empty file ----
open(os.path.join(out, "limitation-empty.xml"), "wb").close()
