"""Regenerates the samples that are awkward to write by hand: non-UTF-8 encodings,
deep nesting, the large catalogue, the large e-invoice and the empty file.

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
         f'<!-- {depth} levels of nesting: indent guides cycle through six colours. Try the Levels buttons and Alt+click. -->']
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
         '     Opens partly folded to stay fast. "Expand all" draws everything. -->',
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

# ---- Large e-invoice: XRechnung 3.0 (UBL 2.1) ----
def xrechnung_invoice(path, line_count=150):
    """All amounts are computed, so the totals add up the way EN 16931 requires."""
    import base64
    from decimal import Decimal, ROUND_HALF_UP
    from xml.sax.saxutils import escape

    rng = random.Random(2026)
    cent = Decimal("0.01")
    money = lambda d: str(Decimal(d).quantize(cent, ROUND_HALF_UP))
    eur = lambda d: f'currencyID="EUR">{money(d)}'

    # (category id, percent) -> catalogue of (seller id, name, unit, price, GTIN or None, UNSPSC)
    catalogue = {
        ("S", 19): [
            ("HW-NB14", "Notebook 14 Zoll, 32 GB RAM", "C62", "1249.00", "4012345000108", "43211503"),
            ("HW-DOCK", "USB-C Dockingstation", "C62", "189.90", "4012345000115", "43211602"),
            ("HW-MON27", "Monitor 27 Zoll, höhenverstellbar", "C62", "329.00", "4012345000122", "43211902"),
            ("OF-PAPER", "Kopierpapier A4, 80 g/m², 500 Blatt", "PK", "5.49", "4012345000139", "14111507"),
            ("OF-TONER", "Toner schwarz, 3.000 Seiten", "C62", "74.90", "4012345000146", "44103103"),
            ("SRV-DEV", "Softwareentwicklung (Stundensatz)", "HUR", "115.00", None, "81111500"),
            ("SRV-OPS", "Betrieb & Monitoring (Pauschale)", "MON", "890.00", None, "81112200"),
        ],
        ("S", 7): [
            ("BK-XML", 'Fachbuch "XML in der Praxis", 4. Auflage', "C62", "49.90", "9783000000016", "55101509"),
            ("BK-UBL", "Handbuch E-Rechnung mit UBL und CII", "C62", "39.00", "9783000000023", "55101509"),
            ("FD-COFFEE", "Kaffeebohnen, Bio, 1 kg", "KGM", "18.90", "4012345000153", "50201706"),
        ],
        ("E", 0): [
            ("TR-XR", "Schulung XRechnung für die Buchhaltung (1 Tag)", "DAY", "640.00", None, "86101700"),
        ],
    }
    exemption = "Steuerfrei nach § 4 Nr. 21 UStG (berufliche Bildung)"

    lines = []
    for n in range(1, line_count + 1):
        category = rng.choices(list(catalogue), weights=[70, 22, 8])[0]
        sku, name, unit, price, gtin, unspsc = rng.choice(catalogue[category])
        qty = Decimal(rng.choice([1, 1, 2, 3, 5, 10, 12, 20])) if unit != "HUR" else Decimal(rng.choice(["2.5", "4", "7.5", "16"]))
        gross = (qty * Decimal(price)).quantize(cent, ROUND_HALF_UP)
        allowance = (gross * Decimal("0.10")).quantize(cent, ROUND_HALF_UP) if qty >= 10 else Decimal(0)
        lines.append(dict(n=n, category=category, sku=sku, name=name, unit=unit, price=Decimal(price), qty=qty,
                          gtin=gtin, unspsc=unspsc, gross=gross, allowance=allowance, net=gross - allowance,
                          order_line=rng.randint(1, 60), cost_centre=rng.choice(["KST-4100", "KST-4200", "KST-7300"])))

    # Document level: one allowance and one charge, both at the standard rate
    doc_allowance = Decimal("250.00")
    doc_charge = Decimal("49.90")
    prepaid = Decimal("5000.00")

    subtotals = {}
    for category in catalogue:
        taxable = sum((l["net"] for l in lines if l["category"] == category), Decimal(0))
        if category == ("S", 19):
            taxable += doc_charge - doc_allowance
        if taxable:
            subtotals[category] = (taxable, (taxable * Decimal(category[1]) / 100).quantize(cent, ROUND_HALF_UP))

    line_total = sum((l["net"] for l in lines), Decimal(0))
    tax_exclusive = line_total - doc_allowance + doc_charge
    tax_total = sum((t for _, t in subtotals.values()), Decimal(0))
    tax_inclusive = tax_exclusive + tax_total

    timesheet = "Datum;Mitarbeiter;Stunden;Taetigkeit\n" + "".join(
        f"2026-11-{d:02d};{rng.choice(['A. Weber', 'J. Novak', 'S. Yilmaz'])};{rng.choice(['4,0', '7,5', '8,0'])};"
        f"{rng.choice(['Schnittstelle UBL-Export', 'Code-Review', 'Testdaten XRechnung', 'Deployment'])}\n"
        for d in range(3, 29)
    )
    attachment = base64.b64encode(timesheet.encode("utf-8")).decode("ascii")

    def tax_category(tag, category, reason=True):
        cid, percent = category
        x = [f"<cac:{tag}>", f"<cbc:ID>{cid}</cbc:ID>", f"<cbc:Percent>{percent}</cbc:Percent>"]
        if cid == "E" and reason:
            x += ["<cbc:TaxExemptionReasonCode>VATEX-EU-132-1I</cbc:TaxExemptionReasonCode>",
                  f"<cbc:TaxExemptionReason>{escape(exemption)}</cbc:TaxExemptionReason>"]
        return x + ["<cac:TaxScheme>", "<cbc:ID>VAT</cbc:ID>", "</cac:TaxScheme>", f"</cac:{tag}>"]

    def party(endpoint, name, street, city, zone, vat, legal, contact):
        return [
            "<cac:Party>",
            f'<cbc:EndpointID schemeID="EM">{endpoint}</cbc:EndpointID>',
            "<cac:PartyName>", f"<cbc:Name>{escape(name)}</cbc:Name>", "</cac:PartyName>",
            "<cac:PostalAddress>", f"<cbc:StreetName>{street}</cbc:StreetName>", f"<cbc:CityName>{city}</cbc:CityName>",
            f"<cbc:PostalZone>{zone}</cbc:PostalZone>", "<cac:Country>",
            "<cbc:IdentificationCode>DE</cbc:IdentificationCode>", "</cac:Country>", "</cac:PostalAddress>",
            "<cac:PartyTaxScheme>", f"<cbc:CompanyID>{vat}</cbc:CompanyID>", "<cac:TaxScheme>", "<cbc:ID>VAT</cbc:ID>",
            "</cac:TaxScheme>", "</cac:PartyTaxScheme>",
            "<cac:PartyLegalEntity>", f"<cbc:RegistrationName>{escape(legal)}</cbc:RegistrationName>",
            "</cac:PartyLegalEntity>",
            "<cac:Contact>", f"<cbc:Name>{contact[0]}</cbc:Name>", f"<cbc:Telephone>{contact[1]}</cbc:Telephone>",
            f"<cbc:ElectronicMail>{contact[2]}</cbc:ElectronicMail>", "</cac:Contact>",
            "</cac:Party>",
        ]

    x = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        "<!--",
        f"  Large e-invoice: XRechnung 3.0 (the German EN 16931 profile) in UBL 2.1 syntax, {line_count} lines.",
        "  Three VAT categories (19 %, 7 % and exempt), line and document level allowances,",
        "  a freight charge, a deposit already paid, a Skonto payment term in XRechnung",
        "  syntax and an embedded CSV timesheet. Generated by tests/generate-samples.py,",
        "  so all totals add up. All names, numbers and bank details are made up.",
        "-->",
        '<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"\n'
        '             xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"\n'
        '             xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">',
        "<cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>",
        "<cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>",
        "<cbc:ID>2026-RE-118734</cbc:ID>",
        "<cbc:IssueDate>2026-12-04</cbc:IssueDate>",
        "<cbc:DueDate>2027-01-03</cbc:DueDate>",
        "<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>",
        "<cbc:Note>#AAI#Leistungszeitraum November 2026 gemäß Rahmenvertrag RV-2025-17.</cbc:Note>",
        "<cbc:Note>#REG#Nordlicht Software GmbH · Amtsgericht Hamburg HRB 123456 · Geschäftsführung: L. Vogt</cbc:Note>",
        "<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>",
        "<cbc:BuyerReference>04011000-12345-34</cbc:BuyerReference>",
        "<cac:InvoicePeriod>", "<cbc:StartDate>2026-11-01</cbc:StartDate>", "<cbc:EndDate>2026-11-30</cbc:EndDate>",
        "</cac:InvoicePeriod>",
        "<cac:OrderReference>", "<cbc:ID>BEST-2026-0815</cbc:ID>", "</cac:OrderReference>",
        "<cac:ContractDocumentReference>", "<cbc:ID>RV-2025-17</cbc:ID>", "</cac:ContractDocumentReference>",
        "<cac:AdditionalDocumentReference>",
        "<cbc:ID>Stundennachweis-2026-11</cbc:ID>",
        "<cbc:DocumentDescription>Stundennachweis November 2026 (CSV)</cbc:DocumentDescription>",
        "<cac:Attachment>",
        f'<cbc:EmbeddedDocumentBinaryObject mimeCode="text/csv" filename="stundennachweis-2026-11.csv">{attachment}</cbc:EmbeddedDocumentBinaryObject>',
        "</cac:Attachment>",
        "</cac:AdditionalDocumentReference>",
        "<cac:ProjectReference>", "<cbc:ID>PRJ-EINV-MIGRATION</cbc:ID>", "</cac:ProjectReference>",
        "<cac:AccountingSupplierParty>",
        *party("rechnung@nordlicht.example", "Nordlicht Software", "Hafenstraße 12", "Hamburg", "20457",
               "DE123456789", "Nordlicht Software GmbH", ("Lena Vogt", "+49 40 1234567", "l.vogt@nordlicht.example")),
        "</cac:AccountingSupplierParty>",
        "<cac:AccountingCustomerParty>",
        *party("eingangsrechnung@stadtwerke-beispiel.example", "Stadtwerke Beispielstadt", "Am Wasserturm 3",
               "Beispielstadt", "12345", "DE811234567", "Stadtwerke Beispielstadt GmbH",
               ("Zentrale Rechnungsprüfung", "+49 30 9876543", "kreditoren@stadtwerke-beispiel.example")),
        "</cac:AccountingCustomerParty>",
        "<cac:Delivery>", "<cbc:ActualDeliveryDate>2026-11-28</cbc:ActualDeliveryDate>", "<cac:DeliveryLocation>",
        "<cac:Address>", "<cbc:StreetName>Am Wasserturm 3, Gebäude C, Wareneingang</cbc:StreetName>",
        "<cbc:CityName>Beispielstadt</cbc:CityName>", "<cbc:PostalZone>12345</cbc:PostalZone>", "<cac:Country>",
        "<cbc:IdentificationCode>DE</cbc:IdentificationCode>", "</cac:Country>", "</cac:Address>",
        "</cac:DeliveryLocation>", "</cac:Delivery>",
        "<cac:PaymentMeans>", '<cbc:PaymentMeansCode name="SEPA-Überweisung">58</cbc:PaymentMeansCode>',
        "<cbc:PaymentID>2026-RE-118734</cbc:PaymentID>", "<cac:PayeeFinancialAccount>",
        "<cbc:ID>DE89370400440532013000</cbc:ID>", "<cbc:Name>Nordlicht Software GmbH</cbc:Name>",
        "<cac:FinancialInstitutionBranch>", "<cbc:ID>COBADEFFXXX</cbc:ID>", "</cac:FinancialInstitutionBranch>",
        "</cac:PayeeFinancialAccount>", "</cac:PaymentMeans>",
        "<cac:PaymentTerms>",
        "<cbc:Note>Zahlbar innerhalb von 30 Tagen ohne Abzug, bei Zahlung innerhalb von 14 Tagen 2 % Skonto.\n"
        "#SKONTO#TAGE=14#PROZENT=2.00#\n</cbc:Note>",
        "</cac:PaymentTerms>",
        "<cac:AllowanceCharge>", "<cbc:ChargeIndicator>false</cbc:ChargeIndicator>",
        "<cbc:AllowanceChargeReasonCode>95</cbc:AllowanceChargeReasonCode>",
        "<cbc:AllowanceChargeReason>Treuerabatt Rahmenvertrag</cbc:AllowanceChargeReason>",
        f"<cbc:Amount {eur(doc_allowance)}</cbc:Amount>", *tax_category("TaxCategory", ("S", 19)),
        "</cac:AllowanceCharge>",
        "<cac:AllowanceCharge>", "<cbc:ChargeIndicator>true</cbc:ChargeIndicator>",
        "<cbc:AllowanceChargeReasonCode>FC</cbc:AllowanceChargeReasonCode>",
        "<cbc:AllowanceChargeReason>Versand und Verpackung</cbc:AllowanceChargeReason>",
        f"<cbc:Amount {eur(doc_charge)}</cbc:Amount>", *tax_category("TaxCategory", ("S", 19)),
        "</cac:AllowanceCharge>",
        "<cac:TaxTotal>", f"<cbc:TaxAmount {eur(tax_total)}</cbc:TaxAmount>",
    ]
    for category, (taxable, tax) in subtotals.items():
        x += ["<cac:TaxSubtotal>", f"<cbc:TaxableAmount {eur(taxable)}</cbc:TaxableAmount>",
              f"<cbc:TaxAmount {eur(tax)}</cbc:TaxAmount>", *tax_category("TaxCategory", category), "</cac:TaxSubtotal>"]
    x += [
        "</cac:TaxTotal>",
        "<cac:LegalMonetaryTotal>",
        f"<cbc:LineExtensionAmount {eur(line_total)}</cbc:LineExtensionAmount>",
        f"<cbc:TaxExclusiveAmount {eur(tax_exclusive)}</cbc:TaxExclusiveAmount>",
        f"<cbc:TaxInclusiveAmount {eur(tax_inclusive)}</cbc:TaxInclusiveAmount>",
        f"<cbc:AllowanceTotalAmount {eur(doc_allowance)}</cbc:AllowanceTotalAmount>",
        f"<cbc:ChargeTotalAmount {eur(doc_charge)}</cbc:ChargeTotalAmount>",
        f"<cbc:PrepaidAmount {eur(prepaid)}</cbc:PrepaidAmount>",
        f"<cbc:PayableAmount {eur(tax_inclusive - prepaid)}</cbc:PayableAmount>",
        "</cac:LegalMonetaryTotal>",
    ]
    for l in lines:
        x += ["<cac:InvoiceLine>", f"<cbc:ID>{l['n']}</cbc:ID>"]
        if l["allowance"]:
            x.append("<cbc:Note>Mengenrabatt 10 % ab 10 Einheiten</cbc:Note>")
        x += [f'<cbc:InvoicedQuantity unitCode="{l["unit"]}">{l["qty"]}</cbc:InvoicedQuantity>',
              f"<cbc:LineExtensionAmount {eur(l['net'])}</cbc:LineExtensionAmount>",
              f"<cbc:AccountingCost>{l['cost_centre']}</cbc:AccountingCost>"]
        if l["unit"] in ("HUR", "MON"):
            x += ["<cac:InvoicePeriod>", "<cbc:StartDate>2026-11-01</cbc:StartDate>",
                  "<cbc:EndDate>2026-11-30</cbc:EndDate>", "</cac:InvoicePeriod>"]
        x += ["<cac:OrderLineReference>", f"<cbc:LineID>{l['order_line']}</cbc:LineID>", "</cac:OrderLineReference>"]
        if l["allowance"]:
            x += ["<cac:AllowanceCharge>", "<cbc:ChargeIndicator>false</cbc:ChargeIndicator>",
                  "<cbc:AllowanceChargeReasonCode>95</cbc:AllowanceChargeReasonCode>",
                  "<cbc:AllowanceChargeReason>Mengenrabatt</cbc:AllowanceChargeReason>",
                  "<cbc:MultiplierFactorNumeric>10</cbc:MultiplierFactorNumeric>",
                  f"<cbc:Amount {eur(l['allowance'])}</cbc:Amount>",
                  f"<cbc:BaseAmount {eur(l['gross'])}</cbc:BaseAmount>", "</cac:AllowanceCharge>"]
        x += ["<cac:Item>", f"<cbc:Name>{escape(l['name'])}</cbc:Name>",
              "<cac:SellersItemIdentification>", f"<cbc:ID>{l['sku']}</cbc:ID>", "</cac:SellersItemIdentification>"]
        if l["gtin"]:
            x += ["<cac:StandardItemIdentification>", f'<cbc:ID schemeID="0160">{l["gtin"]}</cbc:ID>',
                  "</cac:StandardItemIdentification>"]
        x += ["<cac:CommodityClassification>",
              f'<cbc:ItemClassificationCode listID="TST" listVersionID="UNSPSC 26.0801">{l["unspsc"]}</cbc:ItemClassificationCode>',
              "</cac:CommodityClassification>", *tax_category("ClassifiedTaxCategory", l["category"], reason=False)]
        if l["sku"].startswith("HW-"):
            x += ["<cac:AdditionalItemProperty>", "<cbc:Name>Seriennummer</cbc:Name>",
                  f"<cbc:Value>SN-{rng.randint(10**7, 10**8 - 1)}</cbc:Value>", "</cac:AdditionalItemProperty>",
                  "<cac:AdditionalItemProperty>", "<cbc:Name>Garantie</cbc:Name>", "<cbc:Value>36 Monate</cbc:Value>",
                  "</cac:AdditionalItemProperty>"]
        x += ["</cac:Item>", "<cac:Price>", f"<cbc:PriceAmount {eur(l['price'])}</cbc:PriceAmount>", "</cac:Price>",
              "</cac:InvoiceLine>"]
    x.append("</ubl:Invoice>")

    # The list holds one tag per item: indent each by how many elements are open
    out_lines, depth = [], 0
    for item in x:
        if item.startswith("</"):
            depth -= 1
        out_lines.append("  " * depth + item)
        is_open_tag = item.startswith("<") and not item.startswith(("</", "<?", "<!--")) and not item.endswith("/>")
        if is_open_tag and "</" not in item:
            depth += 1
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(out_lines) + "\n")


xrechnung_invoice(os.path.join(out, "einvoice-xrechnung-ubl-large.xml"))

# ---- Empty file ----
open(os.path.join(out, "limitation-empty.xml"), "wb").close()
