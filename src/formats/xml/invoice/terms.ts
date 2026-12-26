/**
 * The business terms of e-invoices and where they are in a file.
 *
 * @remarks
 * EN 16931 numbers every field of an invoice (BT, a business term) and every group of fields
 * (BG, a business group). UBL and CII write the same terms as different elements. The places
 * follow the mapping in KoSIT's XRechnung Visualization (Apache License 2.0).
 *
 * @packageDocumentation
 */
/**
 * Where a term is: the local names from the root element's child down, separated by `/`. A last
 * step `@name` is an attribute. A name after `?` is one of the `CONDITIONS` that tell elements
 * with the same path apart.
 */
export type Place = string;

/** A field or a group of fields of an e-invoice. */
export interface Term {
  /** Its number in EN 16931, such as `BT-131` or `BG-25`. */
  readonly id: string;
  /** Its English name. */
  readonly en: string;
  /** Its German name. */
  readonly de: string;
  /** Where UBL invoices and credit notes have it. */
  readonly ubl: readonly Place[];
  /** Where CII invoices have it, such as ZUGFeRD and Factur-X. */
  readonly cii: readonly Place[];
}

const UBL_SELLER = "AccountingSupplierParty/Party";
const UBL_BUYER = "AccountingCustomerParty/Party";
const UBL_TOTALS = "LegalMonetaryTotal";
const UBL_VAT = "TaxTotal/TaxSubtotal";
const AGREEMENT = "SupplyChainTradeTransaction/ApplicableHeaderTradeAgreement";
const DELIVERY = "SupplyChainTradeTransaction/ApplicableHeaderTradeDelivery";
const SETTLEMENT = "SupplyChainTradeTransaction/ApplicableHeaderTradeSettlement";
const LINE = "SupplyChainTradeTransaction/IncludedSupplyChainTradeLineItem";
const SELLER = `${AGREEMENT}/SellerTradeParty`;
const BUYER = `${AGREEMENT}/BuyerTradeParty`;
const REPRESENTATIVE = `${AGREEMENT}/SellerTaxRepresentativeTradeParty`;
const PAYEE = `${SETTLEMENT}/PayeeTradeParty`;
const MEANS = `${SETTLEMENT}/SpecifiedTradeSettlementPaymentMeans`;
const TOTALS = `${SETTLEMENT}/SpecifiedTradeSettlementHeaderMonetarySummation`;
const VAT = `${SETTLEMENT}/ApplicableTradeTax`;
const LINE_AGREEMENT = `${LINE}/SpecifiedLineTradeAgreement`;
const LINE_SETTLEMENT = `${LINE}/SpecifiedLineTradeSettlement`;
const PRODUCT = `${LINE}/SpecifiedTradeProduct`;

/**
 * Describes a term.
 *
 * @param id - Its number.
 * @param en - Its English name.
 * @param de - Its German name.
 * @param ubl - Where UBL has it: one place, several, or none.
 * @param cii - Where CII has it.
 * @returns The term.
 */
function term(id: string, en: string, de: string, ubl: Place | Place[], cii: Place | Place[]): Term {
  return { id, en, de, ubl: [ubl].flat(), cii: [cii].flat() };
}

/**
 * Returns the places of something in the lines of a UBL invoice and of a UBL credit note.
 *
 * @param path - The path inside the line, or nothing for the line itself.
 * @returns The two places.
 */
function ublLine(path = ""): Place[] {
  return ["InvoiceLine", "CreditNoteLine"].map((line) => (path ? `${line}/${path}` : line));
}

/** An address, and whose it is. */
interface Address {
  /** The number of the group. */
  readonly group: string;
  /** The numbers of its three lines, city, post code, subdivision and country. */
  readonly ids: readonly [string, string, string, string, string, string, string];
  /** Whose it is in English, such as `Seller`. */
  readonly en: string;
  /** Whose it is in German, such as `des Verkäufers`. */
  readonly de: string;
  /** Where UBL has it. */
  readonly ubl: string;
  /** Where CII has it. */
  readonly cii: string;
}

/**
 * Describes the terms of an address.
 *
 * @param address - The address.
 * @returns Its group and its fields.
 */
function address({ group, ids, en, de, ubl, cii }: Address): Term[] {
  const [line1, line2, line3, city, postCode, subdivision, country] = ids;
  return [
    term(group, `${en} postal address`, `Anschrift ${de}`, ubl, cii),
    term(line1, `${en} address line 1`, `Adresszeile 1 ${de}`, `${ubl}/StreetName`, `${cii}/LineOne`),
    term(line2, `${en} address line 2`, `Adresszeile 2 ${de}`, `${ubl}/AdditionalStreetName`, `${cii}/LineTwo`),
    term(line3, `${en} address line 3`, `Adresszeile 3 ${de}`, `${ubl}/AddressLine/Line`, `${cii}/LineThree`),
    term(city, `${en} city`, `Stadt ${de}`, `${ubl}/CityName`, `${cii}/CityName`),
    term(postCode, `${en} post code`, `Postleitzahl ${de}`, `${ubl}/PostalZone`, `${cii}/PostcodeCode`),
    term(
      subdivision,
      `${en} country subdivision`,
      `Region ${de}`,
      `${ubl}/CountrySubentity`,
      `${cii}/CountrySubDivisionName`,
    ),
    term(country, `${en} country code`, `Ländercode ${de}`, `${ubl}/Country/IdentificationCode`, `${cii}/CountryID`),
  ];
}

/** An allowance or a charge, on the whole invoice or on a line. */
interface Adjustment {
  /** The number of the group. */
  readonly group: string;
  /** The numbers of its amount, base amount, percentage, reason and reason code. */
  readonly ids: readonly [string, string, string, string, string];
  /** Whether it is an allowance or a charge. */
  readonly kind: "allowance" | "charge";
  /** What it is in English, such as `Invoice line allowance`. */
  readonly en: string;
  /** What it is in German, such as `Nachlass auf Positionsebene`. */
  readonly de: string;
  /** Where UBL has it. */
  readonly ubl: readonly string[];
  /** Where CII has it. */
  readonly cii: string;
}

/**
 * Describes the terms of an allowance or a charge.
 *
 * @param adjustment - The allowance or charge.
 * @returns Its group and its fields, without its VAT.
 */
function adjustment({ group, ids, kind, en, de, ubl, cii }: Adjustment): Term[] {
  const [amount, base, percentage, reason, reasonCode] = ids;
  const inUbl = (name: string): Place[] => ubl.map((place) => `${place}${name}?${kind}`);
  const inCii = (name: string): Place => `${cii}${name}?${kind}`;
  return [
    term(group, en, de, inUbl(""), inCii("")),
    term(amount, `${en} amount`, `${de}: Betrag`, inUbl("/Amount"), inCii("/ActualAmount")),
    term(base, `${en} base amount`, `${de}: Grundbetrag`, inUbl("/BaseAmount"), inCii("/BasisAmount")),
    term(
      percentage,
      `${en} percentage`,
      `${de}: Prozentsatz`,
      inUbl("/MultiplierFactorNumeric"),
      inCii("/CalculationPercent"),
    ),
    term(reason, `${en} reason`, `${de}: Grund`, inUbl("/AllowanceChargeReason"), inCii("/Reason")),
    term(
      reasonCode,
      `${en} reason code`,
      `${de}: Code für den Grund`,
      inUbl("/AllowanceChargeReasonCode"),
      inCii("/ReasonCode"),
    ),
  ];
}

/** The terms, by the part of the invoice they belong to. */
export const TERMS: readonly Term[] = [
  // The invoice
  term("BT-1", "Invoice number", "Rechnungsnummer", "ID", "ExchangedDocument/ID"),
  term("BT-2", "Invoice issue date", "Rechnungsdatum", "IssueDate", "ExchangedDocument/IssueDateTime/DateTimeString"),
  term(
    "BT-3",
    "Invoice type code",
    "Code für die Rechnungsart",
    ["InvoiceTypeCode", "CreditNoteTypeCode"],
    "ExchangedDocument/TypeCode",
  ),
  term(
    "BT-5",
    "Invoice currency code",
    "Code für die Rechnungswährung",
    "DocumentCurrencyCode",
    `${SETTLEMENT}/InvoiceCurrencyCode`,
  ),
  term(
    "BT-6",
    "VAT accounting currency code",
    "Code für die Währung der Umsatzsteuer",
    "TaxCurrencyCode",
    `${SETTLEMENT}/TaxCurrencyCode`,
  ),
  term("BT-7", "VAT point date", "Datum der Steuerfälligkeit", "TaxPointDate", `${VAT}/TaxPointDate/DateString`),
  term(
    "BT-8",
    "VAT point date code",
    "Code für das Datum der Steuerfälligkeit",
    "InvoicePeriod/DescriptionCode",
    `${VAT}/DueDateTypeCode`,
  ),
  term(
    "BT-9",
    "Payment due date",
    "Fälligkeitsdatum",
    ["DueDate", "PaymentMeans/PaymentDueDate"],
    `${SETTLEMENT}/SpecifiedTradePaymentTerms/DueDateDateTime/DateTimeString`,
  ),
  term("BT-10", "Buyer reference", "Käuferreferenz (Leitweg-ID)", "BuyerReference", `${AGREEMENT}/BuyerReference`),
  term(
    "BT-11",
    "Project reference",
    "Projektnummer",
    ["ProjectReference/ID", "AdditionalDocumentReference/ID?type50"],
    `${AGREEMENT}/SpecifiedProcuringProject/ID`,
  ),
  term(
    "BT-12",
    "Contract reference",
    "Vertragsnummer",
    "ContractDocumentReference/ID",
    `${AGREEMENT}/ContractReferencedDocument/IssuerAssignedID`,
  ),
  term(
    "BT-13",
    "Purchase order reference",
    "Bestellnummer",
    "OrderReference/ID",
    `${AGREEMENT}/BuyerOrderReferencedDocument/IssuerAssignedID`,
  ),
  term(
    "BT-14",
    "Sales order reference",
    "Auftragsnummer",
    "OrderReference/SalesOrderID",
    `${AGREEMENT}/SellerOrderReferencedDocument/IssuerAssignedID`,
  ),
  term(
    "BT-15",
    "Receiving advice reference",
    "Nummer der Wareneingangsmeldung",
    "ReceiptDocumentReference/ID",
    `${DELIVERY}/ReceivingAdviceReferencedDocument/IssuerAssignedID`,
  ),
  term(
    "BT-16",
    "Despatch advice reference",
    "Lieferavisnummer",
    "DespatchDocumentReference/ID",
    `${DELIVERY}/DespatchAdviceReferencedDocument/IssuerAssignedID`,
  ),
  term(
    "BT-17",
    "Tender or lot reference",
    "Nummer der Ausschreibung oder des Loses",
    "OriginatorDocumentReference/ID",
    `${AGREEMENT}/AdditionalReferencedDocument/IssuerAssignedID?type50`,
  ),
  term(
    "BT-18",
    "Invoiced object identifier",
    "Kennung des abgerechneten Objekts",
    "AdditionalDocumentReference/ID?type130",
    `${AGREEMENT}/AdditionalReferencedDocument/IssuerAssignedID?type130`,
  ),
  term(
    "BT-19",
    "Buyer accounting reference",
    "Buchungsreferenz des Käufers",
    "AccountingCost",
    `${SETTLEMENT}/ReceivableSpecifiedTradeAccountingAccount/ID`,
  ),
  term(
    "BT-20",
    "Payment terms",
    "Zahlungsbedingungen",
    "PaymentTerms/Note",
    `${SETTLEMENT}/SpecifiedTradePaymentTerms/Description`,
  ),
  term("BG-1", "Invoice note", "Bemerkung zur Rechnung", [], "ExchangedDocument/IncludedNote"),
  term(
    "BT-21",
    "Invoice note subject code",
    "Code für den Betreff der Bemerkung",
    [],
    "ExchangedDocument/IncludedNote/SubjectCode",
  ),
  term("BT-22", "Invoice note", "Bemerkung zur Rechnung", "Note", "ExchangedDocument/IncludedNote/Content"),
  term("BG-2", "Process control", "Prozesssteuerung", [], "ExchangedDocumentContext"),
  term(
    "BT-23",
    "Business process type",
    "Art des Geschäftsprozesses",
    "ProfileID",
    "ExchangedDocumentContext/BusinessProcessSpecifiedDocumentContextParameter/ID",
  ),
  term(
    "BT-24",
    "Specification identifier",
    "Kennung der Spezifikation",
    "CustomizationID",
    "ExchangedDocumentContext/GuidelineSpecifiedDocumentContextParameter/ID",
  ),
  term(
    "BG-3",
    "Preceding invoice reference",
    "Verweis auf eine vorausgegangene Rechnung",
    "BillingReference/InvoiceDocumentReference",
    `${SETTLEMENT}/InvoiceReferencedDocument`,
  ),
  term(
    "BT-25",
    "Preceding invoice number",
    "Nummer der vorausgegangenen Rechnung",
    "BillingReference/InvoiceDocumentReference/ID",
    `${SETTLEMENT}/InvoiceReferencedDocument/IssuerAssignedID`,
  ),
  term(
    "BT-26",
    "Preceding invoice issue date",
    "Datum der vorausgegangenen Rechnung",
    "BillingReference/InvoiceDocumentReference/IssueDate",
    `${SETTLEMENT}/InvoiceReferencedDocument/FormattedIssueDateTime/DateTimeString`,
  ),

  // The seller
  term("BG-4", "Seller", "Verkäufer", "AccountingSupplierParty", SELLER),
  term(
    "BT-27",
    "Seller name",
    "Name des Verkäufers",
    `${UBL_SELLER}/PartyLegalEntity/RegistrationName`,
    `${SELLER}/Name`,
  ),
  term(
    "BT-28",
    "Seller trading name",
    "Handelsname des Verkäufers",
    `${UBL_SELLER}/PartyName/Name`,
    `${SELLER}/SpecifiedLegalOrganization/TradingBusinessName`,
  ),
  term("BT-29", "Seller identifier", "Kennung des Verkäufers", `${UBL_SELLER}/PartyIdentification/ID?notSepa`, [
    `${SELLER}/ID`,
    `${SELLER}/GlobalID`,
  ]),
  term(
    "BT-30",
    "Seller legal registration identifier",
    "Registernummer des Verkäufers",
    `${UBL_SELLER}/PartyLegalEntity/CompanyID`,
    `${SELLER}/SpecifiedLegalOrganization/ID`,
  ),
  term(
    "BT-31",
    "Seller VAT identifier",
    "Umsatzsteuer-ID des Verkäufers",
    `${UBL_SELLER}/PartyTaxScheme/CompanyID?vat`,
    `${SELLER}/SpecifiedTaxRegistration/ID?vat`,
  ),
  term(
    "BT-32",
    "Seller tax registration identifier",
    "Steuernummer des Verkäufers",
    `${UBL_SELLER}/PartyTaxScheme/CompanyID?otherTax`,
    `${SELLER}/SpecifiedTaxRegistration/ID?otherTax`,
  ),
  term(
    "BT-33",
    "Seller additional legal information",
    "Weitere rechtliche Angaben zum Verkäufer",
    `${UBL_SELLER}/PartyLegalEntity/CompanyLegalForm`,
    `${SELLER}/Description`,
  ),
  term(
    "BT-34",
    "Seller electronic address",
    "Elektronische Adresse des Verkäufers",
    `${UBL_SELLER}/EndpointID`,
    `${SELLER}/URIUniversalCommunication/URIID`,
  ),
  ...address({
    group: "BG-5",
    ids: ["BT-35", "BT-36", "BT-162", "BT-37", "BT-38", "BT-39", "BT-40"],
    en: "Seller",
    de: "des Verkäufers",
    ubl: `${UBL_SELLER}/PostalAddress`,
    cii: `${SELLER}/PostalTradeAddress`,
  }),
  term("BG-6", "Seller contact", "Kontakt des Verkäufers", `${UBL_SELLER}/Contact`, `${SELLER}/DefinedTradeContact`),
  term("BT-41", "Seller contact point", "Ansprechpartner des Verkäufers", `${UBL_SELLER}/Contact/Name`, [
    `${SELLER}/DefinedTradeContact/PersonName`,
    `${SELLER}/DefinedTradeContact/DepartmentName`,
  ]),
  term(
    "BT-42",
    "Seller contact telephone number",
    "Telefonnummer des Verkäufers",
    `${UBL_SELLER}/Contact/Telephone`,
    `${SELLER}/DefinedTradeContact/TelephoneUniversalCommunication/CompleteNumber`,
  ),
  term(
    "BT-43",
    "Seller contact email address",
    "E-Mail-Adresse des Verkäufers",
    `${UBL_SELLER}/Contact/ElectronicMail`,
    `${SELLER}/DefinedTradeContact/EmailURIUniversalCommunication/URIID`,
  ),

  // The buyer
  term("BG-7", "Buyer", "Käufer", "AccountingCustomerParty", BUYER),
  term("BT-44", "Buyer name", "Name des Käufers", `${UBL_BUYER}/PartyLegalEntity/RegistrationName`, `${BUYER}/Name`),
  term(
    "BT-45",
    "Buyer trading name",
    "Handelsname des Käufers",
    `${UBL_BUYER}/PartyName/Name`,
    `${BUYER}/SpecifiedLegalOrganization/TradingBusinessName`,
  ),
  term("BT-46", "Buyer identifier", "Kennung des Käufers", `${UBL_BUYER}/PartyIdentification/ID`, [
    `${BUYER}/ID`,
    `${BUYER}/GlobalID`,
  ]),
  term(
    "BT-47",
    "Buyer legal registration identifier",
    "Registernummer des Käufers",
    `${UBL_BUYER}/PartyLegalEntity/CompanyID`,
    `${BUYER}/SpecifiedLegalOrganization/ID`,
  ),
  term(
    "BT-48",
    "Buyer VAT identifier",
    "Umsatzsteuer-ID des Käufers",
    `${UBL_BUYER}/PartyTaxScheme/CompanyID?vat`,
    `${BUYER}/SpecifiedTaxRegistration/ID?vat`,
  ),
  term(
    "BT-49",
    "Buyer electronic address",
    "Elektronische Adresse des Käufers",
    `${UBL_BUYER}/EndpointID`,
    `${BUYER}/URIUniversalCommunication/URIID`,
  ),
  ...address({
    group: "BG-8",
    ids: ["BT-50", "BT-51", "BT-163", "BT-52", "BT-53", "BT-54", "BT-55"],
    en: "Buyer",
    de: "des Käufers",
    ubl: `${UBL_BUYER}/PostalAddress`,
    cii: `${BUYER}/PostalTradeAddress`,
  }),
  term("BG-9", "Buyer contact", "Kontakt des Käufers", `${UBL_BUYER}/Contact`, `${BUYER}/DefinedTradeContact`),
  term("BT-56", "Buyer contact point", "Ansprechpartner des Käufers", `${UBL_BUYER}/Contact/Name`, [
    `${BUYER}/DefinedTradeContact/PersonName`,
    `${BUYER}/DefinedTradeContact/DepartmentName`,
  ]),
  term(
    "BT-57",
    "Buyer contact telephone number",
    "Telefonnummer des Käufers",
    `${UBL_BUYER}/Contact/Telephone`,
    `${BUYER}/DefinedTradeContact/TelephoneUniversalCommunication/CompleteNumber`,
  ),
  term(
    "BT-58",
    "Buyer contact email address",
    "E-Mail-Adresse des Käufers",
    `${UBL_BUYER}/Contact/ElectronicMail`,
    `${BUYER}/DefinedTradeContact/EmailURIUniversalCommunication/URIID`,
  ),

  // The payee and the tax representative
  term("BG-10", "Payee", "Zahlungsempfänger", "PayeeParty", PAYEE),
  term("BT-59", "Payee name", "Name des Zahlungsempfängers", "PayeeParty/PartyName/Name", `${PAYEE}/Name`),
  term("BT-60", "Payee identifier", "Kennung des Zahlungsempfängers", "PayeeParty/PartyIdentification/ID?notSepa", [
    `${PAYEE}/ID`,
    `${PAYEE}/GlobalID`,
  ]),
  term(
    "BT-61",
    "Payee legal registration identifier",
    "Registernummer des Zahlungsempfängers",
    "PayeeParty/PartyLegalEntity/CompanyID",
    `${PAYEE}/SpecifiedLegalOrganization/ID`,
  ),
  term(
    "BG-11",
    "Seller tax representative",
    "Steuervertreter des Verkäufers",
    "TaxRepresentativeParty",
    REPRESENTATIVE,
  ),
  term(
    "BT-62",
    "Seller tax representative name",
    "Name des Steuervertreters",
    "TaxRepresentativeParty/PartyName/Name",
    `${REPRESENTATIVE}/Name`,
  ),
  term(
    "BT-63",
    "Seller tax representative VAT identifier",
    "Umsatzsteuer-ID des Steuervertreters",
    "TaxRepresentativeParty/PartyTaxScheme/CompanyID?vat",
    `${REPRESENTATIVE}/SpecifiedTaxRegistration/ID?vat`,
  ),
  ...address({
    group: "BG-12",
    ids: ["BT-64", "BT-65", "BT-164", "BT-66", "BT-67", "BT-68", "BT-69"],
    en: "Tax representative",
    de: "des Steuervertreters",
    ubl: "TaxRepresentativeParty/PostalAddress",
    cii: `${REPRESENTATIVE}/PostalTradeAddress`,
  }),

  // The delivery
  term("BG-13", "Delivery information", "Angaben zur Lieferung", "Delivery", DELIVERY),
  term(
    "BT-70",
    "Deliver to party name",
    "Name des Warenempfängers",
    "Delivery/DeliveryParty/PartyName/Name",
    `${DELIVERY}/ShipToTradeParty/Name`,
  ),
  term("BT-71", "Deliver to location identifier", "Kennung des Lieferorts", "Delivery/DeliveryLocation/ID", [
    `${DELIVERY}/ShipToTradeParty/ID`,
    `${DELIVERY}/ShipToTradeParty/GlobalID`,
  ]),
  term(
    "BT-72",
    "Actual delivery date",
    "Tatsächliches Lieferdatum",
    "Delivery/ActualDeliveryDate",
    `${DELIVERY}/ActualDeliverySupplyChainEvent/OccurrenceDateTime/DateTimeString`,
  ),
  term("BG-14", "Invoicing period", "Abrechnungszeitraum", "InvoicePeriod", `${SETTLEMENT}/BillingSpecifiedPeriod`),
  term(
    "BT-73",
    "Invoicing period start date",
    "Beginn des Abrechnungszeitraums",
    "InvoicePeriod/StartDate",
    `${SETTLEMENT}/BillingSpecifiedPeriod/StartDateTime/DateTimeString`,
  ),
  term(
    "BT-74",
    "Invoicing period end date",
    "Ende des Abrechnungszeitraums",
    "InvoicePeriod/EndDate",
    `${SETTLEMENT}/BillingSpecifiedPeriod/EndDateTime/DateTimeString`,
  ),
  ...address({
    group: "BG-15",
    ids: ["BT-75", "BT-76", "BT-165", "BT-77", "BT-78", "BT-79", "BT-80"],
    en: "Deliver to",
    de: "des Lieferorts",
    ubl: "Delivery/DeliveryLocation/Address",
    cii: `${DELIVERY}/ShipToTradeParty/PostalTradeAddress`,
  }),

  // The payment
  term("BG-16", "Payment instructions", "Zahlungsanweisungen", "PaymentMeans", MEANS),
  term(
    "BT-81",
    "Payment means type code",
    "Code für die Zahlungsart",
    "PaymentMeans/PaymentMeansCode",
    `${MEANS}/TypeCode`,
  ),
  term(
    "BT-82",
    "Payment means text",
    "Beschreibung der Zahlungsart",
    "PaymentMeans/PaymentMeansCode/@name",
    `${MEANS}/Information`,
  ),
  term(
    "BT-83",
    "Remittance information",
    "Verwendungszweck",
    "PaymentMeans/PaymentID",
    `${SETTLEMENT}/PaymentReference`,
  ),
  term(
    "BG-17",
    "Credit transfer",
    "Überweisung",
    "PaymentMeans/PayeeFinancialAccount",
    `${MEANS}/PayeePartyCreditorFinancialAccount`,
  ),
  term("BT-84", "Payment account identifier", "Kontonummer (IBAN)", "PaymentMeans/PayeeFinancialAccount/ID", [
    `${MEANS}/PayeePartyCreditorFinancialAccount/IBANID`,
    `${MEANS}/PayeePartyCreditorFinancialAccount/ProprietaryID`,
  ]),
  term(
    "BT-85",
    "Payment account name",
    "Name des Kontos",
    "PaymentMeans/PayeeFinancialAccount/Name",
    `${MEANS}/PayeePartyCreditorFinancialAccount/AccountName`,
  ),
  term(
    "BT-86",
    "Payment service provider identifier",
    "Kennung der Bank (BIC)",
    "PaymentMeans/PayeeFinancialAccount/FinancialInstitutionBranch/ID",
    `${MEANS}/PayeeSpecifiedCreditorFinancialInstitution/BICID`,
  ),
  term(
    "BG-18",
    "Payment card information",
    "Angaben zur Zahlungskarte",
    "PaymentMeans/CardAccount",
    `${MEANS}/ApplicableTradeSettlementFinancialCard`,
  ),
  term(
    "BT-87",
    "Payment card primary account number",
    "Nummer der Zahlungskarte",
    "PaymentMeans/CardAccount/PrimaryAccountNumberID",
    `${MEANS}/ApplicableTradeSettlementFinancialCard/ID`,
  ),
  term(
    "BT-88",
    "Payment card holder name",
    "Name des Karteninhabers",
    "PaymentMeans/CardAccount/HolderName",
    `${MEANS}/ApplicableTradeSettlementFinancialCard/CardholderName`,
  ),
  term("BG-19", "Direct debit", "Lastschrift", "PaymentMeans/PaymentMandate", []),
  term(
    "BT-89",
    "Mandate reference identifier",
    "Mandatsreferenz",
    "PaymentMeans/PaymentMandate/ID",
    `${SETTLEMENT}/SpecifiedTradePaymentTerms/DirectDebitMandateID`,
  ),
  term(
    "BT-90",
    "Bank assigned creditor identifier",
    "Gläubiger-ID",
    [`${UBL_SELLER}/PartyIdentification/ID?sepa`, "PayeeParty/PartyIdentification/ID?sepa"],
    `${SETTLEMENT}/CreditorReferenceID`,
  ),
  term(
    "BT-91",
    "Debited account identifier",
    "Belastetes Konto (IBAN)",
    "PaymentMeans/PaymentMandate/PayerFinancialAccount/ID",
    `${MEANS}/PayerPartyDebtorFinancialAccount/IBANID`,
  ),

  // Allowances and charges on the whole invoice
  ...adjustment({
    group: "BG-20",
    ids: ["BT-92", "BT-93", "BT-94", "BT-97", "BT-98"],
    kind: "allowance",
    en: "Document level allowance",
    de: "Nachlass auf Rechnungsebene",
    ubl: ["AllowanceCharge"],
    cii: `${SETTLEMENT}/SpecifiedTradeAllowanceCharge`,
  }),
  term(
    "BT-95",
    "Document level allowance VAT category code",
    "Nachlass auf Rechnungsebene: Code der Umsatzsteuerkategorie",
    "AllowanceCharge/TaxCategory/ID?allowance",
    `${SETTLEMENT}/SpecifiedTradeAllowanceCharge/CategoryTradeTax/CategoryCode?allowance`,
  ),
  term(
    "BT-96",
    "Document level allowance VAT rate",
    "Nachlass auf Rechnungsebene: Umsatzsteuersatz",
    "AllowanceCharge/TaxCategory/Percent?allowance",
    `${SETTLEMENT}/SpecifiedTradeAllowanceCharge/CategoryTradeTax/RateApplicablePercent?allowance`,
  ),
  ...adjustment({
    group: "BG-21",
    ids: ["BT-99", "BT-100", "BT-101", "BT-104", "BT-105"],
    kind: "charge",
    en: "Document level charge",
    de: "Zuschlag auf Rechnungsebene",
    ubl: ["AllowanceCharge"],
    cii: `${SETTLEMENT}/SpecifiedTradeAllowanceCharge`,
  }),
  term(
    "BT-102",
    "Document level charge VAT category code",
    "Zuschlag auf Rechnungsebene: Code der Umsatzsteuerkategorie",
    "AllowanceCharge/TaxCategory/ID?charge",
    `${SETTLEMENT}/SpecifiedTradeAllowanceCharge/CategoryTradeTax/CategoryCode?charge`,
  ),
  term(
    "BT-103",
    "Document level charge VAT rate",
    "Zuschlag auf Rechnungsebene: Umsatzsteuersatz",
    "AllowanceCharge/TaxCategory/Percent?charge",
    `${SETTLEMENT}/SpecifiedTradeAllowanceCharge/CategoryTradeTax/RateApplicablePercent?charge`,
  ),

  // The totals and the VAT
  term("BG-22", "Document totals", "Gesamtbeträge der Rechnung", UBL_TOTALS, TOTALS),
  term(
    "BT-106",
    "Sum of invoice line net amounts",
    "Summe der Nettobeträge aller Positionen",
    `${UBL_TOTALS}/LineExtensionAmount`,
    `${TOTALS}/LineTotalAmount`,
  ),
  term(
    "BT-107",
    "Sum of allowances on document level",
    "Summe der Nachlässe auf Rechnungsebene",
    `${UBL_TOTALS}/AllowanceTotalAmount`,
    `${TOTALS}/AllowanceTotalAmount`,
  ),
  term(
    "BT-108",
    "Sum of charges on document level",
    "Summe der Zuschläge auf Rechnungsebene",
    `${UBL_TOTALS}/ChargeTotalAmount`,
    `${TOTALS}/ChargeTotalAmount`,
  ),
  term(
    "BT-109",
    "Invoice total amount without VAT",
    "Rechnungsbetrag ohne Umsatzsteuer",
    `${UBL_TOTALS}/TaxExclusiveAmount`,
    `${TOTALS}/TaxBasisTotalAmount`,
  ),
  term(
    "BT-110",
    "Invoice total VAT amount",
    "Umsatzsteuerbetrag der Rechnung",
    "TaxTotal/TaxAmount?invoiceCurrency",
    `${TOTALS}/TaxTotalAmount?invoiceCurrency`,
  ),
  term(
    "BT-111",
    "Invoice total VAT amount in accounting currency",
    "Umsatzsteuerbetrag in der Währung der Umsatzsteuer",
    "TaxTotal/TaxAmount?vatCurrency",
    `${TOTALS}/TaxTotalAmount?vatCurrency`,
  ),
  term(
    "BT-112",
    "Invoice total amount with VAT",
    "Rechnungsbetrag mit Umsatzsteuer",
    `${UBL_TOTALS}/TaxInclusiveAmount`,
    `${TOTALS}/GrandTotalAmount`,
  ),
  term(
    "BT-113",
    "Paid amount",
    "Bereits gezahlter Betrag",
    `${UBL_TOTALS}/PrepaidAmount`,
    `${TOTALS}/TotalPrepaidAmount`,
  ),
  term(
    "BT-114",
    "Rounding amount",
    "Rundungsbetrag",
    `${UBL_TOTALS}/PayableRoundingAmount`,
    `${TOTALS}/RoundingAmount`,
  ),
  term(
    "BT-115",
    "Amount due for payment",
    "Fälliger Betrag",
    `${UBL_TOTALS}/PayableAmount`,
    `${TOTALS}/DuePayableAmount`,
  ),
  term("BG-23", "VAT breakdown", "Aufschlüsselung der Umsatzsteuer", UBL_VAT, VAT),
  term(
    "BT-116",
    "VAT category taxable amount",
    "Steuerbasisbetrag der Umsatzsteuerkategorie",
    `${UBL_VAT}/TaxableAmount`,
    `${VAT}/BasisAmount`,
  ),
  term(
    "BT-117",
    "VAT category tax amount",
    "Steuerbetrag der Umsatzsteuerkategorie",
    `${UBL_VAT}/TaxAmount`,
    `${VAT}/CalculatedAmount`,
  ),
  term(
    "BT-118",
    "VAT category code",
    "Code der Umsatzsteuerkategorie",
    `${UBL_VAT}/TaxCategory/ID`,
    `${VAT}/CategoryCode`,
  ),
  term(
    "BT-119",
    "VAT category rate",
    "Umsatzsteuersatz der Kategorie",
    `${UBL_VAT}/TaxCategory/Percent`,
    `${VAT}/RateApplicablePercent`,
  ),
  term(
    "BT-120",
    "VAT exemption reason text",
    "Grund der Steuerbefreiung",
    `${UBL_VAT}/TaxCategory/TaxExemptionReason`,
    `${VAT}/ExemptionReason`,
  ),
  term(
    "BT-121",
    "VAT exemption reason code",
    "Code für den Grund der Steuerbefreiung",
    `${UBL_VAT}/TaxCategory/TaxExemptionReasonCode`,
    `${VAT}/ExemptionReasonCode`,
  ),

  // Supporting documents
  term(
    "BG-24",
    "Additional supporting documents",
    "Rechnungsbegründende Unterlagen",
    "AdditionalDocumentReference?supporting",
    `${AGREEMENT}/AdditionalReferencedDocument?supporting`,
  ),
  term(
    "BT-122",
    "Supporting document reference",
    "Kennung der Unterlage",
    "AdditionalDocumentReference/ID?supporting",
    `${AGREEMENT}/AdditionalReferencedDocument/IssuerAssignedID?supporting`,
  ),
  term(
    "BT-123",
    "Supporting document description",
    "Beschreibung der Unterlage",
    "AdditionalDocumentReference/DocumentDescription",
    `${AGREEMENT}/AdditionalReferencedDocument/Name`,
  ),
  term(
    "BT-124",
    "External document location",
    "Externe Adresse der Unterlage",
    "AdditionalDocumentReference/Attachment/ExternalReference/URI",
    `${AGREEMENT}/AdditionalReferencedDocument/URIID`,
  ),
  term(
    "BT-125",
    "Attached document",
    "Angehängte Unterlage",
    "AdditionalDocumentReference/Attachment/EmbeddedDocumentBinaryObject",
    `${AGREEMENT}/AdditionalReferencedDocument/AttachmentBinaryObject`,
  ),

  // The lines
  term("BG-25", "Invoice line", "Rechnungsposition", ublLine(), LINE),
  term(
    "BT-126",
    "Invoice line identifier",
    "Positionsnummer",
    ublLine("ID"),
    `${LINE}/AssociatedDocumentLineDocument/LineID`,
  ),
  term(
    "BT-127",
    "Invoice line note",
    "Bemerkung zur Position",
    ublLine("Note"),
    `${LINE}/AssociatedDocumentLineDocument/IncludedNote/Content`,
  ),
  term(
    "BT-128",
    "Invoice line object identifier",
    "Kennung des Objekts der Position",
    ublLine("DocumentReference/ID?type130"),
    `${LINE_SETTLEMENT}/AdditionalReferencedDocument/IssuerAssignedID?type130`,
  ),
  term(
    "BT-129",
    "Invoiced quantity",
    "Abgerechnete Menge",
    ["InvoiceLine/InvoicedQuantity", "CreditNoteLine/CreditedQuantity"],
    `${LINE}/SpecifiedLineTradeDelivery/BilledQuantity`,
  ),
  term(
    "BT-130",
    "Invoiced quantity unit of measure code",
    "Code für die Einheit der Menge",
    ["InvoiceLine/InvoicedQuantity/@unitCode", "CreditNoteLine/CreditedQuantity/@unitCode"],
    `${LINE}/SpecifiedLineTradeDelivery/BilledQuantity/@unitCode`,
  ),
  term(
    "BT-131",
    "Invoice line net amount",
    "Nettobetrag der Position",
    ublLine("LineExtensionAmount"),
    `${LINE_SETTLEMENT}/SpecifiedTradeSettlementLineMonetarySummation/LineTotalAmount`,
  ),
  term(
    "BT-132",
    "Referenced purchase order line",
    "Referenzierte Bestellposition",
    ublLine("OrderLineReference/LineID"),
    `${LINE_AGREEMENT}/BuyerOrderReferencedDocument/LineID`,
  ),
  term(
    "BT-133",
    "Invoice line buyer accounting reference",
    "Buchungsreferenz des Käufers zur Position",
    ublLine("AccountingCost"),
    `${LINE_SETTLEMENT}/ReceivableSpecifiedTradeAccountingAccount/ID`,
  ),
  term(
    "BG-26",
    "Invoice line period",
    "Abrechnungszeitraum der Position",
    ublLine("InvoicePeriod"),
    `${LINE_SETTLEMENT}/BillingSpecifiedPeriod`,
  ),
  term(
    "BT-134",
    "Invoice line period start date",
    "Beginn des Abrechnungszeitraums der Position",
    ublLine("InvoicePeriod/StartDate"),
    `${LINE_SETTLEMENT}/BillingSpecifiedPeriod/StartDateTime/DateTimeString`,
  ),
  term(
    "BT-135",
    "Invoice line period end date",
    "Ende des Abrechnungszeitraums der Position",
    ublLine("InvoicePeriod/EndDate"),
    `${LINE_SETTLEMENT}/BillingSpecifiedPeriod/EndDateTime/DateTimeString`,
  ),
  ...adjustment({
    group: "BG-27",
    ids: ["BT-136", "BT-137", "BT-138", "BT-139", "BT-140"],
    kind: "allowance",
    en: "Invoice line allowance",
    de: "Nachlass auf Positionsebene",
    ubl: ublLine("AllowanceCharge"),
    cii: `${LINE_SETTLEMENT}/SpecifiedTradeAllowanceCharge`,
  }),
  ...adjustment({
    group: "BG-28",
    ids: ["BT-141", "BT-142", "BT-143", "BT-144", "BT-145"],
    kind: "charge",
    en: "Invoice line charge",
    de: "Zuschlag auf Positionsebene",
    ubl: ublLine("AllowanceCharge"),
    cii: `${LINE_SETTLEMENT}/SpecifiedTradeAllowanceCharge`,
  }),
  term("BG-29", "Price details", "Angaben zum Preis", ublLine("Price"), LINE_AGREEMENT),
  term(
    "BT-146",
    "Item net price",
    "Nettopreis des Artikels",
    ublLine("Price/PriceAmount"),
    `${LINE_AGREEMENT}/NetPriceProductTradePrice/ChargeAmount`,
  ),
  term(
    "BT-147",
    "Item price discount",
    "Nachlass auf den Artikelpreis",
    ublLine("Price/AllowanceCharge/Amount"),
    `${LINE_AGREEMENT}/GrossPriceProductTradePrice/AppliedTradeAllowanceCharge/ActualAmount`,
  ),
  term(
    "BT-148",
    "Item gross price",
    "Bruttopreis des Artikels",
    ublLine("Price/AllowanceCharge/BaseAmount"),
    `${LINE_AGREEMENT}/GrossPriceProductTradePrice/ChargeAmount`,
  ),
  term("BT-149", "Item price base quantity", "Basismenge zum Artikelpreis", ublLine("Price/BaseQuantity"), [
    `${LINE_AGREEMENT}/NetPriceProductTradePrice/BasisQuantity`,
    `${LINE_AGREEMENT}/GrossPriceProductTradePrice/BasisQuantity`,
  ]),
  term(
    "BT-150",
    "Item price base quantity unit of measure code",
    "Code für die Einheit der Basismenge",
    ublLine("Price/BaseQuantity/@unitCode"),
    [
      `${LINE_AGREEMENT}/NetPriceProductTradePrice/BasisQuantity/@unitCode`,
      `${LINE_AGREEMENT}/GrossPriceProductTradePrice/BasisQuantity/@unitCode`,
    ],
  ),
  term(
    "BG-30",
    "Line VAT information",
    "Umsatzsteuer der Position",
    ublLine("Item/ClassifiedTaxCategory"),
    `${LINE_SETTLEMENT}/ApplicableTradeTax`,
  ),
  term(
    "BT-151",
    "Invoiced item VAT category code",
    "Code der Umsatzsteuerkategorie des Artikels",
    ublLine("Item/ClassifiedTaxCategory/ID"),
    `${LINE_SETTLEMENT}/ApplicableTradeTax/CategoryCode`,
  ),
  term(
    "BT-152",
    "Invoiced item VAT rate",
    "Umsatzsteuersatz des Artikels",
    ublLine("Item/ClassifiedTaxCategory/Percent"),
    `${LINE_SETTLEMENT}/ApplicableTradeTax/RateApplicablePercent`,
  ),
  term("BG-31", "Item information", "Angaben zum Artikel", ublLine("Item"), PRODUCT),
  term("BT-153", "Item name", "Artikelname", ublLine("Item/Name"), `${PRODUCT}/Name`),
  term("BT-154", "Item description", "Artikelbeschreibung", ublLine("Item/Description"), `${PRODUCT}/Description`),
  term(
    "BT-155",
    "Item seller's identifier",
    "Artikelnummer des Verkäufers",
    ublLine("Item/SellersItemIdentification/ID"),
    `${PRODUCT}/SellerAssignedID`,
  ),
  term(
    "BT-156",
    "Item buyer's identifier",
    "Artikelnummer des Käufers",
    ublLine("Item/BuyersItemIdentification/ID"),
    `${PRODUCT}/BuyerAssignedID`,
  ),
  term(
    "BT-157",
    "Item standard identifier",
    "Artikelnummer nach Standard (GTIN)",
    ublLine("Item/StandardItemIdentification/ID"),
    `${PRODUCT}/GlobalID`,
  ),
  term(
    "BT-158",
    "Item classification identifier",
    "Code der Artikelklassifizierung",
    ublLine("Item/CommodityClassification/ItemClassificationCode"),
    `${PRODUCT}/DesignatedProductClassification/ClassCode`,
  ),
  term(
    "BT-159",
    "Item country of origin",
    "Herkunftsland des Artikels",
    ublLine("Item/OriginCountry/IdentificationCode"),
    `${PRODUCT}/OriginTradeCountry/ID`,
  ),
  term(
    "BG-32",
    "Item attributes",
    "Eigenschaften des Artikels",
    ublLine("Item/AdditionalItemProperty"),
    `${PRODUCT}/ApplicableProductCharacteristic`,
  ),
  term(
    "BT-160",
    "Item attribute name",
    "Name der Artikeleigenschaft",
    ublLine("Item/AdditionalItemProperty/Name"),
    `${PRODUCT}/ApplicableProductCharacteristic/Description`,
  ),
  term(
    "BT-161",
    "Item attribute value",
    "Wert der Artikeleigenschaft",
    ublLine("Item/AdditionalItemProperty/Value"),
    `${PRODUCT}/ApplicableProductCharacteristic/Value`,
  ),
];
