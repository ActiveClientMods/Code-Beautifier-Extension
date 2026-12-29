# XML

`.xml` files open in the formatted view, as the browser parsed them. What works in every language is described in [Using it](usage.md).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/xml-dark.png">
  <img alt="An XRechnung e-invoice with the third invoice line selected by an XPath query" src="images/xml-light.png">
</picture>

## What the view shows

- **Highlighting:** tags, attributes, values, namespaces, entities, comments and CDATA each get their own colour. Long opening tags put one attribute per line.
- **Orientation:** hovering a line highlights its element's opening and closing tag and its indent guide. An element on one line keeps its parent lit, so moving across mixed content doesn't flicker. Deep inside a long element, the opening tags of the elements around you stay pinned under the toolbar.
- **Namespace hints:** resting the pointer on a prefix such as `cbc:` shows the namespace it stands for at that place, such as `xmlns:cbc="urn:oasis:…:CommonBasicComponents-2"`, or that the prefix is not declared.
- **Invoice fields:** in an e-invoice (UBL invoices and credit notes, and CII such as ZUGFeRD, Factur-X and XRechnung), resting the pointer on a tag shows the number and name of its field in EN 16931, such as `BT-131 Invoice line net amount`. The status bar shows the same for the hovered or selected element. Attributes and elements beyond EN 16931, such as those only ZUGFeRD EXTENDED has, show nothing.
- **Sums of an invoice:** the toolbar says whether the amounts of an e-invoice add up. If not, a note lists each wrong sum with the amount it should be and its rule in EN 16931, and a click goes to it. This is not a full validation, see [Checking the sums](#checking-the-sums).
- **Attachments:** embedded files (elements with a `mimeCode` or `filename` attribute, as in UBL and CII e-invoices) get **Open** and **Save** buttons. Open shows PDFs, images and text in a new tab, and Save stores the file under its `filename`.
- **Faithful formatting:** content inside `xml:space="preserve"` (for example `<w:t>` in Word files) is kept exactly as it is. Copy output parses back to the same XML.
- **Broken files:** a banner shows the browser's error with line and column, and the view marks where the browser stopped reading.

## Paths and queries

| In the search box | What happens |
| --- | --- |
| A path starting with `/` | Goes to that element and selects it with **Enter**. Any XPath 1.0 works, with names as written in the file, so `/Invoice` finds the root of a UBL invoice without a namespace mapping. |
| A location from a validator report | Paths with `*:Name[namespace-uri()='…']`, as the KoSIT validator and Schematron write them, or `Q{uri}Name`, as Saxon writes them, go to the element too |
| The number of an invoice field, such as `BT-131`, or of a group, such as `BG-25` | In an e-invoice, goes to the element that holds it and steps through all of them, such as the net amount of each line |
| A query that finds several elements, such as `//cac:InvoiceLine[cbc:ID='2']` or `//*[@currencyID!='EUR']` | **Enter** selects the first one, the counter shows how many, such as "1 of 12", and their names are highlighted. **Enter** and **Shift+Enter** select the next and previous one. |

**Copy XPath** copies the selected element's path, such as `/Invoice/cac:InvoiceLine[3]/cbc:ID`. Paths use the names as they appear in the file, with their prefixes. Elements in a default namespace (no prefix) need a namespace mapping in most XPath tools.

**Copy text** copies the selected element's text without tags, with references such as `&amp;` read as `&`.

## More file types

`.xsd`, `.xslt`, `.config`, `.csproj` and other XML files can be added: add the extension to `extensions` of `XML` in `src/formats/xml/xml-document.ts`, and `"file:///*.xsd"` and `"file:///*.XSD"` to `"matches"` in `src/manifest.json`. Files the browser shows as plain text (like `.config`) work too, and their error banner also quotes the broken line.

## Limitations

- The view is built from what the browser parsed, not from the raw bytes. So Source view and Copy show the file as the browser read it: `<a></a>` may come back as `<a/>` and character references like `&#169;` become the character. The XML content is the same.
- A `<!DOCTYPE …>` line is usually not shown, because the browser's own viewer drops it before the extension runs. Its entities and default attributes are still applied.
- In Edge and Chrome, empty files and files with an error before the first element are left to the browser's own error page. It runs no extension scripts on them. Firefox shows them with the error.
- In Edge, files that start with an XSLT stylesheet instruction (`<?xml-stylesheet type="text/xsl" href="…"?>`) show a **blank page**. Edge stops building the page at that line and refuses to load a local `.xsl` file, and it runs no extension scripts there either. Remove that line to view the file. Chrome removed XSLT in version 158, so there the extension shows these files normally. Firefox applies the stylesheet and shows its result, or its own error page if the stylesheet can't be loaded. A CSS stylesheet instruction (`type="text/css"`) is fine in all of them.
- In Firefox, a file that is not well-formed is read a second time to find its error, and only the part before the error is shown. A response is not requested a second time, so there only the error shows. Where Chromium keeps an element whose prefix is not declared, Firefox stops before it.
- Chromium reports parse errors in English, whatever the language of the page. Firefox reports them in its own language.
- Line numbers count the lines of the formatted view, not of the file. For most XML files the browser doesn't give extensions the original text, only what it parsed, so the file's own line numbers can't be known exactly.
- After **Expand all** on a very large file, parts far off screen are drawn in the background for a second or two. Until then, selecting everything with Ctrl+A and copying it misses those parts. The Copy button always copies the whole file.
- XPath queries are XPath 1.0, the version browsers have. XPath 2.0 functions such as `matches()` are not available.

## Checking the sums

In a UBL or CII e-invoice, these sums are calculated again, exactly and with the tolerances of the official rules:

| Sum | Rule |
| --- | --- |
| Sum of the lines, of the allowances and of the charges | BR-CO-10, BR-CO-11, BR-CO-12 |
| Total without VAT, sum of the VAT and total with VAT | BR-CO-13, BR-CO-14, BR-CO-15 |
| Amount due | BR-CO-16 |
| VAT of each rate | BR-CO-17 |
| Taxable amount of each VAT category | BR-S-08 and the same rule of the other categories |

**It is not a validation.** Only these sums are checked. Whether an invoice is valid, such as whether every required field is there, only a validator can say, for example the one of [KoSIT](https://github.com/itplr-kosit/validator).

**Lines:** a line whose amount is not its quantity times its price is only pointed out, in a folded note without any warning. EN 16931 allows it, and it happens in valid invoices, such as when a price is given with tax.

**What isn't checked:** where a file goes beyond EN 16931, the affected sum is left out, and the tooltip in the toolbar says why. That is the case for lines within lines, separate logistics charges and payments of a third party (all ZUGFeRD EXTENDED or XRechnung Extension), for invoices without lines (ZUGFeRD MINIMUM and BASIC WL), and for the amount due in MINIMUM. An invoice that doesn't say it follows EN 16931:2017 is not checked at all, nor is a file with an error.

## Invoices in PDFs

A ZUGFeRD or Factur-X invoice is a PDF with the invoice embedded in it as XML. [Tabs](usage.md#tabs) reads that XML and shows it like any other file, with everything above.

- **Which file:** `factur-x.xml`, `xrechnung.xml` or `zugferd-invoice.xml`, in upper or lower case, otherwise the only XML file in the PDF. When there are several others, none is shown, as nothing says which one is the invoice.
- **Changed PDFs:** only files that are still in the PDF count, not ones an earlier version had.
- **Not shown:** the pages of the PDF, encrypted PDFs, even ones that open without a password, and files packed in another way than Flate, which hardly any program uses.
- **No comparison with the pages:** whether the XML says the same as the pages of the PDF isn't checked.

## Samples

| File | What it shows |
| --- | --- |
| `einvoice-ubl-simple.xml` | A short UBL 2.1 e-invoice (Peppol BIS Billing 3.0): parties, payment, VAT, two lines |
| `einvoice-wrong-sums.xml` | The same invoice with sums that don't add up: VAT, total and amount due, and a line whose amount is not its quantity times its price |
| `einvoice-xrechnung-ubl-large.xml` | A 150-line XRechnung 3.0 invoice: three VAT categories, allowances and charges, deposit, Skonto terms, an embedded CSV attachment and a PDF copy (a long value with Open and Save) |
| `zugferd-en16931.xml` | A ZUGFeRD 2.5 / Factur-X invoice in the EN 16931 profile (CII syntax): 7 % and 19 % VAT, price discount, allowances and a freight charge, SEPA transfer, a delivery note attached as CSV |
| `zugferd-extended.xml` | A ZUGFeRD 2.5 / Factur-X collective invoice in the EXTENDED profile: GROUP and DETAIL lines, a return, delivery notes per line, an invoicee, Incoterms, a logistics charge, an advance payment and Skonto |
| `sample.xml` | Small order export written on one line: indentation, a stylesheet instruction, CDATA, entities |
| `soap-envelope.xml` | SOAP 1.2 with WS-Security: many prefixes, a redefined and undeclared default namespace, long tags |
| `atom-feed.xml` | Atom feed with embedded XHTML (the browser skips its own viewer for this), escaped HTML, mixed content |
| `maven-pom.xml` | Deep build file with comments, `${…}` placeholders and many same-named siblings |
| `zugferd-invoice.pdf` | A one-page PDF with `zugferd-en16931.xml` embedded as `factur-x.xml`, for Tabs. It is no PDF/A-3 file, as a real ZUGFeRD invoice has to be |
| `invoice-schema.xml` | XML Schema with nested types, multi-line documentation and regex patterns |
| `xslt-stylesheet.xml` | An XSLT stylesheet as data: XPath with `&lt;` and `&amp;`, `{…}` attribute templates |
| `word-document.xml` | WordprocessingML (the XML inside a .docx): many namespaces, `xml:space="preserve"`, math, a table |
| `doctype-entities.xml` | Internal DTD: entities and default attribute values, character references |
| `unicode-and-whitespace.xml` | Non-ASCII names, right-to-left text, emoji, tabs and newlines in attributes, preserved whitespace |
| `encoding-latin1.xml`, `encoding-utf16-bom.xml` | Files that are not UTF-8 |
| `svg-drawing.xml` | An SVG image saved as .xml |
| `deep-nesting.xml` | 40 levels: indent guides, the 1 to 5 buttons, Alt+click |
| `large-catalog.xml` | About 24,000 elements: opens partly folded |
| `broken*.xml` | One error each: tag mismatch, bare `&`, cut-off file, unbound prefix, duplicate attribute, two root elements |
| `limitation-*.xml` | The cases from [Limitations](#limitations) where the browser doesn't let the extension run |
