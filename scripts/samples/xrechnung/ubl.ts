/**
 * Elements of UBL 2.1 that the e-invoice uses more than once: amounts, VAT categories and parties.
 *
 * @packageDocumentation
 */

import { money } from "../money"
import { escapeXml } from "../xml-text"
import { EXEMPTION_REASON, type TaxCategory } from "./articles"

/**
 * Writes an amount element with the currency.
 *
 * @param tag - The tag name, such as `cbc:Amount`.
 * @param cents - The amount in cents.
 * @returns The element on one line.
 */
export function amount(tag: string, cents: number): string {
  return `<${tag} currencyID="EUR">${money(cents)}</${tag}>`
}

/**
 * Writes a VAT category element.
 *
 * @param tag - `TaxCategory` or `ClassifiedTaxCategory`.
 * @param category - The category.
 * @param withReason - Whether an exempt category names the reason.
 * @returns One item per tag.
 */
export function taxCategory(tag: string, { id, percent }: TaxCategory, withReason = true): string[] {
  const reason =
    id === "E" && withReason
      ? [
          "<cbc:TaxExemptionReasonCode>VATEX-EU-132-1I</cbc:TaxExemptionReasonCode>",
          `<cbc:TaxExemptionReason>${escapeXml(EXEMPTION_REASON)}</cbc:TaxExemptionReason>`,
        ]
      : []
  return [
    `<cac:${tag}>`,
    `<cbc:ID>${id}</cbc:ID>`,
    `<cbc:Percent>${percent}</cbc:Percent>`,
    ...reason,
    "<cac:TaxScheme>",
    "<cbc:ID>VAT</cbc:ID>",
    "</cac:TaxScheme>",
    `</cac:${tag}>`,
  ]
}

/** A seller or a buyer. */
export interface Party {
  /** The e-mail address the e-invoice is sent to or from. */
  readonly endpoint: string
  /** The name it trades under. */
  readonly name: string
  /** The street and house number. */
  readonly street: string
  /** The city. */
  readonly city: string
  /** The postcode. */
  readonly postalZone: string
  /** The VAT identification number. */
  readonly vatId: string
  /** The name it is registered under. */
  readonly legalName: string
  /** The person to contact, with their telephone number and e-mail address. */
  readonly contact: readonly [name: string, telephone: string, email: string]
}

/**
 * Writes a party element.
 *
 * @param party - The seller or the buyer.
 * @returns One item per tag.
 */
export function partyItems(party: Party): string[] {
  const [contactName, telephone, email] = party.contact
  return [
    "<cac:Party>",
    `<cbc:EndpointID schemeID="EM">${party.endpoint}</cbc:EndpointID>`,
    "<cac:PartyName>",
    `<cbc:Name>${escapeXml(party.name)}</cbc:Name>`,
    "</cac:PartyName>",
    "<cac:PostalAddress>",
    `<cbc:StreetName>${party.street}</cbc:StreetName>`,
    `<cbc:CityName>${party.city}</cbc:CityName>`,
    `<cbc:PostalZone>${party.postalZone}</cbc:PostalZone>`,
    "<cac:Country>",
    "<cbc:IdentificationCode>DE</cbc:IdentificationCode>",
    "</cac:Country>",
    "</cac:PostalAddress>",
    "<cac:PartyTaxScheme>",
    `<cbc:CompanyID>${party.vatId}</cbc:CompanyID>`,
    "<cac:TaxScheme>",
    "<cbc:ID>VAT</cbc:ID>",
    "</cac:TaxScheme>",
    "</cac:PartyTaxScheme>",
    "<cac:PartyLegalEntity>",
    `<cbc:RegistrationName>${escapeXml(party.legalName)}</cbc:RegistrationName>`,
    "</cac:PartyLegalEntity>",
    "<cac:Contact>",
    `<cbc:Name>${contactName}</cbc:Name>`,
    `<cbc:Telephone>${telephone}</cbc:Telephone>`,
    `<cbc:ElectronicMail>${email}</cbc:ElectronicMail>`,
    "</cac:Contact>",
    "</cac:Party>",
  ]
}
