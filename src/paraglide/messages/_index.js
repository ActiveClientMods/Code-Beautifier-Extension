/* eslint-disable */
import { getLocale, experimentalStaticLocale } from "../runtime.js"

/** @typedef {import('../runtime.js').LocalizedString} LocalizedString */
/** @typedef {{}} AccentInputs */
/** @typedef {{}} Accentblue1Inputs */
/** @typedef {{}} Accentdescription1Inputs */
/** @typedef {{}} Accentgreen1Inputs */
/** @typedef {{}} Accentpink1Inputs */
/** @typedef {{}} Accentteal1Inputs */
/** @typedef {{}} Accentviolet1Inputs */
/** @typedef {{ group: NonNullable<unknown> }} Addtogroup2Inputs */
/** @typedef {{}} Addtonewgroup3Inputs */
/** @typedef {{}} Allowreading1Inputs */
/** @typedef {{}} Allowsite1Inputs */
/** @typedef {{}} Allowedsites1Inputs */
/** @typedef {{}} Allowedsitesdescription2Inputs */
/** @typedef {{}} Alwaysformat1Inputs */
/** @typedef {{}} Alwaysformattitle2Inputs */
/** @typedef {{}} Attachmentfilename2Inputs */
/** @typedef {{}} Attachmentinvalid1Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Changecount1Inputs */
/** @typedef {{ current: NonNullable<unknown>, count: NonNullable<unknown> }} Changeposition1Inputs */
/** @typedef {{}} Choosefile1Inputs */
/** @typedef {{}} Clearcopies1Inputs */
/** @typedef {{}} Clearfilehistory2Inputs */
/** @typedef {{}} Clearhistory1Inputs */
/** @typedef {{}} Clearlog1Inputs */
/** @typedef {{}} Closegroup1Inputs */
/** @typedef {{}} Closeothertabs2Inputs */
/** @typedef {{}} Closetab1Inputs */
/** @typedef {{}} Closetabtitle2Inputs */
/** @typedef {{}} Closetabstotheright4Inputs */
/** @typedef {{}} Closingmaybemissing2Inputs */
/** @typedef {{}} Collapseall1Inputs */
/** @typedef {{}} Collapsegroup1Inputs */
/** @typedef {{ group: NonNullable<unknown>, count: NonNullable<unknown> }} Collapsedgroup1Inputs */
/** @typedef {{}} Colorblue1Inputs */
/** @typedef {{}} Colorcyan1Inputs */
/** @typedef {{}} Colorgreen1Inputs */
/** @typedef {{}} Colorgrey1Inputs */
/** @typedef {{}} Colorpink1Inputs */
/** @typedef {{}} Colorpurple1Inputs */
/** @typedef {{}} Colorred1Inputs */
/** @typedef {{}} Coloryellow1Inputs */
/** @typedef {{}} Compareformattedtitle2Inputs */
/** @typedef {{}} Compareinline1Inputs */
/** @typedef {{}} Compareinlinetitle2Inputs */
/** @typedef {{}} Comparelayoutswitch2Inputs */
/** @typedef {{}} Comparemenu1Inputs */
/** @typedef {{}} Comparesidebyside3Inputs */
/** @typedef {{}} Comparesidebysidetitle4Inputs */
/** @typedef {{ name: NonNullable<unknown> }} Comparesideproblem2Inputs */
/** @typedef {{}} Comparesourcetitle2Inputs */
/** @typedef {{}} Comparetextswitch2Inputs */
/** @typedef {{}} Comparewith1Inputs */
/** @typedef {{}} Comparestwofiles2Inputs */
/** @typedef {{ language: NonNullable<unknown> }} Conversionoff1Inputs */
/** @typedef {{}} CopiedInputs */
/** @typedef {{}} Copiescleared1Inputs */
/** @typedef {{ count: NonNullable<unknown>, size: NonNullable<unknown> }} Copiesstored1Inputs */
/** @typedef {{}} CopyInputs */
/** @typedef {{ language: NonNullable<unknown> }} Copyas1Inputs */
/** @typedef {{ date: NonNullable<unknown> }} Copychangedhint2Inputs */
/** @typedef {{ name: NonNullable<unknown> }} Copychangedtitle2Inputs */
/** @typedef {{ kind: NonNullable<unknown> }} Copyentry1Inputs */
/** @typedef {{ kind: NonNullable<unknown>, language: NonNullable<unknown> }} Copyentryastitle3Inputs */
/** @typedef {{ kind: NonNullable<unknown> }} Copyentrytitle2Inputs */
/** @typedef {{}} Copyfailed1Inputs */
/** @typedef {{ language: NonNullable<unknown> }} Copyfileas2Inputs */
/** @typedef {{ date: NonNullable<unknown> }} Copygonehint2Inputs */
/** @typedef {{}} Copyindentation1Inputs */
/** @typedef {{}} Copyindentationdescription2Inputs */
/** @typedef {{ date: NonNullable<unknown> }} Copylockedhint2Inputs */
/** @typedef {{ name: NonNullable<unknown> }} Copynoroom2Inputs */
/** @typedef {{ pathKind: NonNullable<unknown> }} Copypath1Inputs */
/** @typedef {{ kind: NonNullable<unknown>, example: NonNullable<unknown> }} Copypathtitle2Inputs */
/** @typedef {{}} Copytext1Inputs */
/** @typedef {{ kind: NonNullable<unknown> }} Copytexttitle2Inputs */
/** @typedef {{}} Copytitle1Inputs */
/** @typedef {{}} Defaultsrestored1Inputs */
/** @typedef {{}} Depthall1Inputs */
/** @typedef {{}} Depthauto1Inputs */
/** @typedef {{ kind: NonNullable<unknown> }} Depthtitle1Inputs */
/** @typedef {{}} Difftruncated1Inputs */
/** @typedef {{}} Downloadlog1Inputs */
/** @typedef {{}} Dropfileshere2Inputs */
/** @typedef {{}} Earliersearches1Inputs */
/** @typedef {{ line: NonNullable<unknown>, column: NonNullable<unknown>, message: NonNullable<unknown> }} Errorat1Inputs */
/** @typedef {{}} Errortitlejson2Inputs */
/** @typedef {{}} Errortitlexml2Inputs */
/** @typedef {{}} Errortitleyaml2Inputs */
/** @typedef {{}} Errorwithoutreason2Inputs */
/** @typedef {{}} Everythingshown1Inputs */
/** @typedef {{}} Expandall1Inputs */
/** @typedef {{}} Expandgroup1Inputs */
/** @typedef {{}} Filefromcomputer2Inputs */
/** @typedef {{}} Fileneedspermissionhint3Inputs */
/** @typedef {{ name: NonNullable<unknown> }} Fileneedspermissiontitle3Inputs */
/** @typedef {{}} Fileunreadablehint2Inputs */
/** @typedef {{ name: NonNullable<unknown> }} Fileunreadabletitle2Inputs */
/** @typedef {{}} Filesdifferinlineendings4Inputs */
/** @typedef {{}} Filesidentical1Inputs */
/** @typedef {{}} Filessamecontent2Inputs */
/** @typedef {{}} Foldtodepth2Inputs */
/** @typedef {{}} Foldtoggle1Inputs */
/** @typedef {{ count: NonNullable<unknown>, kind: NonNullable<unknown> }} Foldedchildren1Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Foldedotherlines2Inputs */
/** @typedef {{ children: NonNullable<unknown> }} Foldedsummary1Inputs */
/** @typedef {{ children: NonNullable<unknown>, others: NonNullable<unknown> }} Foldedsummarywithothers3Inputs */
/** @typedef {{}} Formatresponses1Inputs */
/** @typedef {{}} Formatresponsesdescription2Inputs */
/** @typedef {{}} FoundInputs */
/** @typedef {{ count: NonNullable<unknown> }} Foundcount1Inputs */
/** @typedef {{}} Gotosum2Inputs */
/** @typedef {{}} Gotoworkspace2Inputs */
/** @typedef {{}} Groupappearance1Inputs */
/** @typedef {{ group: NonNullable<unknown> }} Groupchiptitle2Inputs */
/** @typedef {{}} Groupcopy1Inputs */
/** @typedef {{}} Grouplog1Inputs */
/** @typedef {{}} Groupmenu1Inputs */
/** @typedef {{}} Groupopening1Inputs */
/** @typedef {{}} Groupsearch1Inputs */
/** @typedef {{ group: NonNullable<unknown> }} Groupsettings1Inputs */
/** @typedef {{}} Grouptabs1Inputs */
/** @typedef {{}} Groupwebsites1Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Hiddencharacters1Inputs */
/** @typedef {{ size: NonNullable<unknown> }} Hiddenkilobytes1Inputs */
/** @typedef {{ size: NonNullable<unknown> }} Hiddenmegabytes1Inputs */
/** @typedef {{}} Hidelongvalues2Inputs */
/** @typedef {{}} Hidelongvaluesdescription3Inputs */
/** @typedef {{}} Hidelongvaluestitle3Inputs */
/** @typedef {{}} Historycleared1Inputs */
/** @typedef {{ group: NonNullable<unknown> }} Ingroup1Inputs */
/** @typedef {{}} Indentfourspaces2Inputs */
/** @typedef {{}} Indenttab1Inputs */
/** @typedef {{}} Indenttwospaces2Inputs */
/** @typedef {{}} Invalidpath1Inputs */
/** @typedef {{}} Invalidpattern1Inputs */
/** @typedef {{}} Jsonaftervalue2Inputs */
/** @typedef {{}} Jsonstringnotclosed3Inputs */
/** @typedef {{ found: NonNullable<unknown>, where: NonNullable<unknown> }} Jsonunexpected1Inputs */
/** @typedef {{ character: NonNullable<unknown> }} Jsonunexpectedcharacter2Inputs */
/** @typedef {{}} Jsonunexpectedend2Inputs */
/** @typedef {{}} Jsonwherecolon2Inputs */
/** @typedef {{}} Jsonwherekey2Inputs */
/** @typedef {{ close: NonNullable<unknown> }} Jsonwhereseparator2Inputs */
/** @typedef {{}} Jsonwherevalue2Inputs */
/** @typedef {{}} Jumptoerror2Inputs */
/** @typedef {{}} Keepfilecopies2Inputs */
/** @typedef {{}} Keepfilecopiesdescription3Inputs */
/** @typedef {{}} Keepstoredcopy2Inputs */
/** @typedef {{}} Keptforsession2Inputs */
/** @typedef {{}} LanguageInputs */
/** @typedef {{}} Languagebrowser1Inputs */
/** @typedef {{}} Languagedescription1Inputs */
/** @typedef {{ added: NonNullable<unknown>, removed: NonNullable<unknown> }} Lineschangedtitle2Inputs */
/** @typedef {{ name: NonNullable<unknown> }} Loadingfile1Inputs */
/** @typedef {{}} Logcleared1Inputs */
/** @typedef {{}} Logfulladdresses2Inputs */
/** @typedef {{}} Logfulladdressesdescription3Inputs */
/** @typedef {{}} Loglevel1Inputs */
/** @typedef {{}} Logleveldebug2Inputs */
/** @typedef {{}} Logleveldescription2Inputs */
/** @typedef {{}} Loglevelerror2Inputs */
/** @typedef {{}} Loglevelinfo2Inputs */
/** @typedef {{}} Logleveloff2Inputs */
/** @typedef {{}} Logleveltrace2Inputs */
/** @typedef {{}} Loglevelwarning2Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Logstored1Inputs */
/** @typedef {{}} Manytabs1Inputs */
/** @typedef {{}} Manytabsdescription2Inputs */
/** @typedef {{}} Manytabsscroll2Inputs */
/** @typedef {{}} Manytabsshrink2Inputs */
/** @typedef {{}} Manytabswrap2Inputs */
/** @typedef {{}} Matchcase1Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Matchcount1Inputs */
/** @typedef {{ position: NonNullable<unknown>, count: NonNullable<unknown> }} Matchposition1Inputs */
/** @typedef {{}} Matchwholeword2Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Morecharacters1Inputs */
/** @typedef {{ size: NonNullable<unknown> }} Morekilobytes1Inputs */
/** @typedef {{ size: NonNullable<unknown> }} Moremegabytes1Inputs */
/** @typedef {{ number: NonNullable<unknown> }} Newgroupname2Inputs */
/** @typedef {{}} Nextchange1Inputs */
/** @typedef {{}} Nextmatch1Inputs */
/** @typedef {{}} Nextmatchtitle2Inputs */
/** @typedef {{}} Nochanges1Inputs */
/** @typedef {{}} Nocopiesstored2Inputs */
/** @typedef {{}} Nologstored2Inputs */
/** @typedef {{}} Nomatches1Inputs */
/** @typedef {{ kind: NonNullable<unknown> }} Noowntext2Inputs */
/** @typedef {{}} Nosearchesstored2Inputs */
/** @typedef {{ name: NonNullable<unknown> }} Notafiletype3Inputs */
/** @typedef {{}} Notfound1Inputs */
/** @typedef {{}} Nothingread1Inputs */
/** @typedef {{}} Nothingreadsourcehasall4Inputs */
/** @typedef {{}} OffInputs */
/** @typedef {{}} OnInputs */
/** @typedef {{}} Onallowedsites2Inputs */
/** @typedef {{}} Oneverysite2Inputs */
/** @typedef {{}} Openattachment1Inputs */
/** @typedef {{}} Openattachmenttitle2Inputs */
/** @typedef {{}} Openfilenowinnewtab5Inputs */
/** @typedef {{}} Openfiles1Inputs */
/** @typedef {{}} Openfilesin2Inputs */
/** @typedef {{}} Openfilesindescription3Inputs */
/** @typedef {{}} Openfilesinowntab4Inputs */
/** @typedef {{}} Openfilesinworkspace3Inputs */
/** @typedef {{}} Openfilestitle2Inputs */
/** @typedef {{}} Openinowntab3Inputs */
/** @typedef {{}} Openintabs2Inputs */
/** @typedef {{}} Openintabstitle3Inputs */
/** @typedef {{ kind: NonNullable<unknown> }} Pathofentry2Inputs */
/** @typedef {{}} Pdfencryptedhint2Inputs */
/** @typedef {{ name: NonNullable<unknown> }} Pdfencryptedtitle2Inputs */
/** @typedef {{}} Pdfnote1Inputs */
/** @typedef {{}} Pdfwithoutinvoicehint3Inputs */
/** @typedef {{ name: NonNullable<unknown> }} Pdfwithoutinvoicetitle3Inputs */
/** @typedef {{}} Pingroup1Inputs */
/** @typedef {{}} Pintab1Inputs */
/** @typedef {{}} Pinnedtab1Inputs */
/** @typedef {{}} Pinnedtags1Inputs */
/** @typedef {{}} Pinnedtagsdescription2Inputs */
/** @typedef {{ prefix: NonNullable<unknown> }} Prefixnotdeclared2Inputs */
/** @typedef {{}} Previouschange1Inputs */
/** @typedef {{}} Previousmatch1Inputs */
/** @typedef {{}} Previousmatchtitle2Inputs */
/** @typedef {{}} Privacynote1Inputs */
/** @typedef {{}} Readingstopped1Inputs */
/** @typedef {{ line: NonNullable<unknown>, column: NonNullable<unknown> }} Readingstoppedat2Inputs */
/** @typedef {{}} Readingstops1Inputs */
/** @typedef {{}} Recentelsewhere1Inputs */
/** @typedef {{}} Reloadtab1Inputs */
/** @typedef {{}} Remembersearches1Inputs */
/** @typedef {{}} Remembersearchesdescription2Inputs */
/** @typedef {{}} Remembersearchesoff2Inputs */
/** @typedef {{}} Removefromgroup2Inputs */
/** @typedef {{}} Removeownsearch2Inputs */
/** @typedef {{}} Removesearcheverywhere2Inputs */
/** @typedef {{ site: NonNullable<unknown> }} Removesite1Inputs */
/** @typedef {{}} Renamegroup1Inputs */
/** @typedef {{}} Renametab1Inputs */
/** @typedef {{}} Resetdefaults1Inputs */
/** @typedef {{ date: NonNullable<unknown> }} Responsenote1Inputs */
/** @typedef {{}} Responserebuiltnote2Inputs */
/** @typedef {{}} Saveattachment1Inputs */
/** @typedef {{ fileName: NonNullable<unknown> }} Saveattachmenttitle2Inputs */
/** @typedef {{}} SavedInputs */
/** @typedef {{}} Savedautomatically1Inputs */
/** @typedef {{}} Searchhistory1Inputs */
/** @typedef {{}} Searchlabel1Inputs */
/** @typedef {{ line: NonNullable<unknown> }} Searchmarktitle2Inputs */
/** @typedef {{ pathKind: NonNullable<unknown> }} Searchplaceholder1Inputs */
/** @typedef {{ example: NonNullable<unknown>, queryExample: NonNullable<unknown> }} Searchtitle1Inputs */
/** @typedef {{}} Searchesperfile2Inputs */
/** @typedef {{}} Searchesperfiledescription3Inputs */
/** @typedef {{ searches: NonNullable<unknown>, files: NonNullable<unknown> }} Searchesstored1Inputs */
/** @typedef {{ kind: NonNullable<unknown> }} Selectcrumb1Inputs */
/** @typedef {{ title: NonNullable<unknown> }} Selectfirst1Inputs */
/** @typedef {{}} Settingspagetitle2Inputs */
/** @typedef {{}} Settingstitle1Inputs */
/** @typedef {{}} Shortenvalues1Inputs */
/** @typedef {{}} Shortenvaluesdescription2Inputs */
/** @typedef {{}} Shortenvalueslabel2Inputs */
/** @typedef {{}} Showfilenow2Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Showhidden1Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Showremaining1Inputs */
/** @typedef {{}} Showtab1Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Showunchangedlines2Inputs */
/** @typedef {{}} Showsstoredcopy2Inputs */
/** @typedef {{}} Sitenotallowed2Inputs */
/** @typedef {{}} Sitenotreadable2Inputs */
/** @typedef {{}} Sitetoallow2Inputs */
/** @typedef {{ size: NonNullable<unknown> }} Sizekilobytes1Inputs */
/** @typedef {{ size: NonNullable<unknown> }} Sizemegabytes1Inputs */
/** @typedef {{}} Snapshotfailed1Inputs */
/** @typedef {{}} Sourcerebuilt1Inputs */
/** @typedef {{}} Stampchangedlines2Inputs */
/** @typedef {{}} Stampchanges1Inputs */
/** @typedef {{ kind: NonNullable<unknown> }} Stampcount1Inputs */
/** @typedef {{}} Stampdepth1Inputs */
/** @typedef {{}} Stampfile1Inputs */
/** @typedef {{}} Stampfiles1Inputs */
/** @typedef {{}} Stampsums1Inputs */
/** @typedef {{}} Stampversion1Inputs */
/** @typedef {{}} Statushint1Inputs */
/** @typedef {{}} Storedcopies1Inputs */
/** @typedef {{}} Storedlog1Inputs */
/** @typedef {{ name: NonNullable<unknown>, calculated: NonNullable<unknown> }} Summissing1Inputs */
/** @typedef {{ name: NonNullable<unknown>, value: NonNullable<unknown>, calculated: NonNullable<unknown> }} Sumwrong1Inputs */
/** @typedef {{}} Sumshint1Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Sumslines1Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Sumsmore1Inputs */
/** @typedef {{}} Sumsnotchecked2Inputs */
/** @typedef {{}} Sumsright1Inputs */
/** @typedef {{}} Sumsskippedlogistics2Inputs */
/** @typedef {{}} Sumsskippedminimum2Inputs */
/** @typedef {{}} Sumsskippednolines3Inputs */
/** @typedef {{ value: NonNullable<unknown> }} Sumsskippednumber2Inputs */
/** @typedef {{}} Sumsskippedspecification2Inputs */
/** @typedef {{}} Sumsskippedsublines3Inputs */
/** @typedef {{}} Sumsskippedthirdparty3Inputs */
/** @typedef {{}} Sumstitle1Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Sumswrong1Inputs */
/** @typedef {{}} Swapsides1Inputs */
/** @typedef {{ label: NonNullable<unknown>, key: NonNullable<unknown> }} Switchtitle1Inputs */
/** @typedef {{}} Tabmenu1Inputs */
/** @typedef {{}} Tabslabel1Inputs */
/** @typedef {{}} Takesnapshottitle2Inputs */
/** @typedef {{}} ThemeInputs */
/** @typedef {{}} Themedark1Inputs */
/** @typedef {{}} Themedescription1Inputs */
/** @typedef {{}} Themelight1Inputs */
/** @typedef {{}} Themesystem1Inputs */
/** @typedef {{}} Tryagain1Inputs */
/** @typedef {{ count: NonNullable<unknown> }} Unfoldlevels1Inputs */
/** @typedef {{}} Unfoldonopen2Inputs */
/** @typedef {{}} Unfoldonopendescription3Inputs */
/** @typedef {{}} UngroupInputs */
/** @typedef {{}} Unitcharacters1Inputs */
/** @typedef {{}} Unitsearches1Inputs */
/** @typedef {{}} Unpingroup1Inputs */
/** @typedef {{}} Unpintab1Inputs */
/** @typedef {{}} Useregex1Inputs */
/** @typedef {{}} Viewformatted1Inputs */
/** @typedef {{}} Viewformattedtitle2Inputs */
/** @typedef {{}} Viewsource1Inputs */
/** @typedef {{}} Viewsourcetitle2Inputs */
/** @typedef {{}} Viewswitch1Inputs */
/** @typedef {{ wasRegex: NonNullable<unknown> }} Wildcardnote1Inputs */
/** @typedef {{ pattern: NonNullable<unknown> }} Wildcardtitle1Inputs */
/** @typedef {{}} Workspaceelsewherehint2Inputs */
/** @typedef {{}} Workspaceelsewheretitle2Inputs */
/** @typedef {{}} Workspaceemptyhint2Inputs */
/** @typedef {{}} Workspaceemptytitle2Inputs */
/** @typedef {{}} Workspacetitle1Inputs */
/** @typedef {{}} Wrapdescription1Inputs */
/** @typedef {{}} Wraplines1Inputs */
/** @typedef {{}} Wraplinestitle2Inputs */
import * as __en from "./en.js"
import * as __de from "./de.js"
/**
* | output |
* | --- |
* | "Accent colour" |
*
* @param {AccentInputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
export const accent = /** @type {((inputs?: AccentInputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<AccentInputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.accent(inputs)
	return __en.accent(inputs)
});
/**
* | output |
* | --- |
* | "Blue" |
*
* @param {Accentblue1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const accentblue1 = /** @type {((inputs?: Accentblue1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Accentblue1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.accentblue1(inputs)
	return __en.accentblue1(inputs)
});
export { accentblue1 as "accentBlue" }
/**
* | output |
* | --- |
* | "Marks what is selected, focused, switched on or in front. Each colour keeps text readable in light and dark mode." |
*
* @param {Accentdescription1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const accentdescription1 = /** @type {((inputs?: Accentdescription1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Accentdescription1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.accentdescription1(inputs)
	return __en.accentdescription1(inputs)
});
export { accentdescription1 as "accentDescription" }
/**
* | output |
* | --- |
* | "Green" |
*
* @param {Accentgreen1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const accentgreen1 = /** @type {((inputs?: Accentgreen1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Accentgreen1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.accentgreen1(inputs)
	return __en.accentgreen1(inputs)
});
export { accentgreen1 as "accentGreen" }
/**
* | output |
* | --- |
* | "Pink" |
*
* @param {Accentpink1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const accentpink1 = /** @type {((inputs?: Accentpink1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Accentpink1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.accentpink1(inputs)
	return __en.accentpink1(inputs)
});
export { accentpink1 as "accentPink" }
/**
* | output |
* | --- |
* | "Teal" |
*
* @param {Accentteal1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const accentteal1 = /** @type {((inputs?: Accentteal1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Accentteal1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.accentteal1(inputs)
	return __en.accentteal1(inputs)
});
export { accentteal1 as "accentTeal" }
/**
* | output |
* | --- |
* | "Violet" |
*
* @param {Accentviolet1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const accentviolet1 = /** @type {((inputs?: Accentviolet1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Accentviolet1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.accentviolet1(inputs)
	return __en.accentviolet1(inputs)
});
export { accentviolet1 as "accentViolet" }
/**
* | output |
* | --- |
* | "Add to {group}" |
*
* @param {Addtogroup2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const addtogroup2 = /** @type {((inputs: Addtogroup2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Addtogroup2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.addtogroup2(inputs)
	return __en.addtogroup2(inputs)
});
export { addtogroup2 as "addToGroup" }
/**
* | output |
* | --- |
* | "Add to new group" |
*
* @param {Addtonewgroup3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const addtonewgroup3 = /** @type {((inputs?: Addtonewgroup3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Addtonewgroup3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.addtonewgroup3(inputs)
	return __en.addtonewgroup3(inputs)
});
export { addtonewgroup3 as "addToNewGroup" }
/**
* | output |
* | --- |
* | "Allow" |
*
* @param {Allowreading1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const allowreading1 = /** @type {((inputs?: Allowreading1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Allowreading1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.allowreading1(inputs)
	return __en.allowreading1(inputs)
});
export { allowreading1 as "allowReading" }
/**
* | output |
* | --- |
* | "Allow" |
*
* @param {Allowsite1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const allowsite1 = /** @type {((inputs?: Allowsite1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Allowsite1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.allowsite1(inputs)
	return __en.allowsite1(inputs)
});
export { allowsite1 as "allowSite" }
/**
* | output |
* | --- |
* | "Allowed sites" |
*
* @param {Allowedsites1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const allowedsites1 = /** @type {((inputs?: Allowedsites1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Allowedsites1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.allowedsites1(inputs)
	return __en.allowedsites1(inputs)
});
export { allowedsites1 as "allowedSites" }
/**
* | output |
* | --- |
* | "Such as api.example.com, localhost, or *.example.com for all sites under it. The browser asks once for each. Reset to defaults keeps them." |
*
* @param {Allowedsitesdescription2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const allowedsitesdescription2 = /** @type {((inputs?: Allowedsitesdescription2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Allowedsitesdescription2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.allowedsitesdescription2(inputs)
	return __en.allowedsitesdescription2(inputs)
});
export { allowedsitesdescription2 as "allowedSitesDescription" }
/**
* | output |
* | --- |
* | "Always format this site" |
*
* @param {Alwaysformat1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const alwaysformat1 = /** @type {((inputs?: Alwaysformat1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Alwaysformat1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.alwaysformat1(inputs)
	return __en.alwaysformat1(inputs)
});
export { alwaysformat1 as "alwaysFormat" }
/**
* | output |
* | --- |
* | "Always format this site: opens the settings, where you allow it" |
*
* @param {Alwaysformattitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const alwaysformattitle2 = /** @type {((inputs?: Alwaysformattitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Alwaysformattitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.alwaysformattitle2(inputs)
	return __en.alwaysformattitle2(inputs)
});
export { alwaysformattitle2 as "alwaysFormatTitle" }
/**
* | output |
* | --- |
* | "attachment" |
*
* @param {Attachmentfilename2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const attachmentfilename2 = /** @type {((inputs?: Attachmentfilename2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Attachmentfilename2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.attachmentfilename2(inputs)
	return __en.attachmentfilename2(inputs)
});
export { attachmentfilename2 as "attachmentFileName" }
/**
* | output |
* | --- |
* | "The attachment is not valid base64" |
*
* @param {Attachmentinvalid1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const attachmentinvalid1 = /** @type {((inputs?: Attachmentinvalid1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Attachmentinvalid1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.attachmentinvalid1(inputs)
	return __en.attachmentinvalid1(inputs)
});
export { attachmentinvalid1 as "attachmentInvalid" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "1 change" |
* | * | "{count} changes" |
*
* @param {Changecount1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const changecount1 = /** @type {((inputs: Changecount1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Changecount1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.changecount1(inputs)
	return __en.changecount1(inputs)
});
export { changecount1 as "changeCount" }
/**
* | output |
* | --- |
* | "Change {current} of {count}" |
*
* @param {Changeposition1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const changeposition1 = /** @type {((inputs: Changeposition1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Changeposition1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.changeposition1(inputs)
	return __en.changeposition1(inputs)
});
export { changeposition1 as "changePosition" }
/**
* | output |
* | --- |
* | "Choose file…" |
*
* @param {Choosefile1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const choosefile1 = /** @type {((inputs?: Choosefile1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Choosefile1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.choosefile1(inputs)
	return __en.choosefile1(inputs)
});
export { choosefile1 as "chooseFile" }
/**
* | output |
* | --- |
* | "Clear copies" |
*
* @param {Clearcopies1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const clearcopies1 = /** @type {((inputs?: Clearcopies1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Clearcopies1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.clearcopies1(inputs)
	return __en.clearcopies1(inputs)
});
export { clearcopies1 as "clearCopies" }
/**
* | output |
* | --- |
* | "Clear history of this file" |
*
* @param {Clearfilehistory2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const clearfilehistory2 = /** @type {((inputs?: Clearfilehistory2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Clearfilehistory2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.clearfilehistory2(inputs)
	return __en.clearfilehistory2(inputs)
});
export { clearfilehistory2 as "clearFileHistory" }
/**
* | output |
* | --- |
* | "Clear history" |
*
* @param {Clearhistory1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const clearhistory1 = /** @type {((inputs?: Clearhistory1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Clearhistory1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.clearhistory1(inputs)
	return __en.clearhistory1(inputs)
});
export { clearhistory1 as "clearHistory" }
/**
* | output |
* | --- |
* | "Clear log" |
*
* @param {Clearlog1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const clearlog1 = /** @type {((inputs?: Clearlog1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Clearlog1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.clearlog1(inputs)
	return __en.clearlog1(inputs)
});
export { clearlog1 as "clearLog" }
/**
* | output |
* | --- |
* | "Close group" |
*
* @param {Closegroup1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const closegroup1 = /** @type {((inputs?: Closegroup1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Closegroup1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.closegroup1(inputs)
	return __en.closegroup1(inputs)
});
export { closegroup1 as "closeGroup" }
/**
* | output |
* | --- |
* | "Close other tabs" |
*
* @param {Closeothertabs2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const closeothertabs2 = /** @type {((inputs?: Closeothertabs2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Closeothertabs2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.closeothertabs2(inputs)
	return __en.closeothertabs2(inputs)
});
export { closeothertabs2 as "closeOtherTabs" }
/**
* | output |
* | --- |
* | "Close" |
*
* @param {Closetab1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const closetab1 = /** @type {((inputs?: Closetab1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Closetab1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.closetab1(inputs)
	return __en.closetab1(inputs)
});
export { closetab1 as "closeTab" }
/**
* | output |
* | --- |
* | "Close this tab (Delete)" |
*
* @param {Closetabtitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const closetabtitle2 = /** @type {((inputs?: Closetabtitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Closetabtitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.closetabtitle2(inputs)
	return __en.closetabtitle2(inputs)
});
export { closetabtitle2 as "closeTabTitle" }
/**
* | output |
* | --- |
* | "Close tabs to the right" |
*
* @param {Closetabstotheright4Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const closetabstotheright4 = /** @type {((inputs?: Closetabstotheright4Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Closetabstotheright4Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.closetabstotheright4(inputs)
	return __en.closetabstotheright4(inputs)
});
export { closetabstotheright4 as "closeTabsToTheRight" }
/**
* | output |
* | --- |
* | "Reading stopped near here, so this closing line may be missing from the file" |
*
* @param {Closingmaybemissing2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const closingmaybemissing2 = /** @type {((inputs?: Closingmaybemissing2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Closingmaybemissing2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.closingmaybemissing2(inputs)
	return __en.closingmaybemissing2(inputs)
});
export { closingmaybemissing2 as "closingMaybeMissing" }
/**
* | output |
* | --- |
* | "Collapse all" |
*
* @param {Collapseall1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const collapseall1 = /** @type {((inputs?: Collapseall1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Collapseall1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.collapseall1(inputs)
	return __en.collapseall1(inputs)
});
export { collapseall1 as "collapseAll" }
/**
* | output |
* | --- |
* | "Collapse group" |
*
* @param {Collapsegroup1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const collapsegroup1 = /** @type {((inputs?: Collapsegroup1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Collapsegroup1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.collapsegroup1(inputs)
	return __en.collapsegroup1(inputs)
});
export { collapsegroup1 as "collapseGroup" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "{group}, collapsed, {count} tab" |
* | * | "{group}, collapsed, {count} tabs" |
*
* @param {Collapsedgroup1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const collapsedgroup1 = /** @type {((inputs: Collapsedgroup1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Collapsedgroup1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.collapsedgroup1(inputs)
	return __en.collapsedgroup1(inputs)
});
export { collapsedgroup1 as "collapsedGroup" }
/**
* | output |
* | --- |
* | "Blue" |
*
* @param {Colorblue1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const colorblue1 = /** @type {((inputs?: Colorblue1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Colorblue1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.colorblue1(inputs)
	return __en.colorblue1(inputs)
});
export { colorblue1 as "colorBlue" }
/**
* | output |
* | --- |
* | "Cyan" |
*
* @param {Colorcyan1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const colorcyan1 = /** @type {((inputs?: Colorcyan1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Colorcyan1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.colorcyan1(inputs)
	return __en.colorcyan1(inputs)
});
export { colorcyan1 as "colorCyan" }
/**
* | output |
* | --- |
* | "Green" |
*
* @param {Colorgreen1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const colorgreen1 = /** @type {((inputs?: Colorgreen1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Colorgreen1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.colorgreen1(inputs)
	return __en.colorgreen1(inputs)
});
export { colorgreen1 as "colorGreen" }
/**
* | output |
* | --- |
* | "Grey" |
*
* @param {Colorgrey1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const colorgrey1 = /** @type {((inputs?: Colorgrey1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Colorgrey1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.colorgrey1(inputs)
	return __en.colorgrey1(inputs)
});
export { colorgrey1 as "colorGrey" }
/**
* | output |
* | --- |
* | "Pink" |
*
* @param {Colorpink1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const colorpink1 = /** @type {((inputs?: Colorpink1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Colorpink1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.colorpink1(inputs)
	return __en.colorpink1(inputs)
});
export { colorpink1 as "colorPink" }
/**
* | output |
* | --- |
* | "Purple" |
*
* @param {Colorpurple1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const colorpurple1 = /** @type {((inputs?: Colorpurple1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Colorpurple1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.colorpurple1(inputs)
	return __en.colorpurple1(inputs)
});
export { colorpurple1 as "colorPurple" }
/**
* | output |
* | --- |
* | "Red" |
*
* @param {Colorred1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const colorred1 = /** @type {((inputs?: Colorred1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Colorred1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.colorred1(inputs)
	return __en.colorred1(inputs)
});
export { colorred1 as "colorRed" }
/**
* | output |
* | --- |
* | "Yellow" |
*
* @param {Coloryellow1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const coloryellow1 = /** @type {((inputs?: Coloryellow1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Coloryellow1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.coloryellow1(inputs)
	return __en.coloryellow1(inputs)
});
export { coloryellow1 as "colorYellow" }
/**
* | output |
* | --- |
* | "Compare the formatted text, as the files are shown" |
*
* @param {Compareformattedtitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const compareformattedtitle2 = /** @type {((inputs?: Compareformattedtitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Compareformattedtitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.compareformattedtitle2(inputs)
	return __en.compareformattedtitle2(inputs)
});
export { compareformattedtitle2 as "compareFormattedTitle" }
/**
* | output |
* | --- |
* | "Inline" |
*
* @param {Compareinline1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const compareinline1 = /** @type {((inputs?: Compareinline1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Compareinline1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.compareinline1(inputs)
	return __en.compareinline1(inputs)
});
export { compareinline1 as "compareInline" }
/**
* | output |
* | --- |
* | "Show the changes of both files in one column" |
*
* @param {Compareinlinetitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const compareinlinetitle2 = /** @type {((inputs?: Compareinlinetitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Compareinlinetitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.compareinlinetitle2(inputs)
	return __en.compareinlinetitle2(inputs)
});
export { compareinlinetitle2 as "compareInlineTitle" }
/**
* | output |
* | --- |
* | "Layout of the comparison" |
*
* @param {Comparelayoutswitch2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const comparelayoutswitch2 = /** @type {((inputs?: Comparelayoutswitch2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Comparelayoutswitch2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.comparelayoutswitch2(inputs)
	return __en.comparelayoutswitch2(inputs)
});
export { comparelayoutswitch2 as "compareLayoutSwitch" }
/**
* | output |
* | --- |
* | "Compare with" |
*
* @param {Comparemenu1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const comparemenu1 = /** @type {((inputs?: Comparemenu1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Comparemenu1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.comparemenu1(inputs)
	return __en.comparemenu1(inputs)
});
export { comparemenu1 as "compareMenu" }
/**
* | output |
* | --- |
* | "Side by side" |
*
* @param {Comparesidebyside3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const comparesidebyside3 = /** @type {((inputs?: Comparesidebyside3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Comparesidebyside3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.comparesidebyside3(inputs)
	return __en.comparesidebyside3(inputs)
});
export { comparesidebyside3 as "compareSideBySide" }
/**
* | output |
* | --- |
* | "Show both files side by side" |
*
* @param {Comparesidebysidetitle4Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const comparesidebysidetitle4 = /** @type {((inputs?: Comparesidebysidetitle4Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Comparesidebysidetitle4Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.comparesidebysidetitle4(inputs)
	return __en.comparesidebysidetitle4(inputs)
});
export { comparesidebysidetitle4 as "compareSideBySideTitle" }
/**
* | output |
* | --- |
* | "{name} can't be read, so the files can't be compared." |
*
* @param {Comparesideproblem2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const comparesideproblem2 = /** @type {((inputs: Comparesideproblem2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Comparesideproblem2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.comparesideproblem2(inputs)
	return __en.comparesideproblem2(inputs)
});
export { comparesideproblem2 as "compareSideProblem" }
/**
* | output |
* | --- |
* | "Compare the source text, as it is in the files" |
*
* @param {Comparesourcetitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const comparesourcetitle2 = /** @type {((inputs?: Comparesourcetitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Comparesourcetitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.comparesourcetitle2(inputs)
	return __en.comparesourcetitle2(inputs)
});
export { comparesourcetitle2 as "compareSourceTitle" }
/**
* | output |
* | --- |
* | "What is compared" |
*
* @param {Comparetextswitch2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const comparetextswitch2 = /** @type {((inputs?: Comparetextswitch2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Comparetextswitch2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.comparetextswitch2(inputs)
	return __en.comparetextswitch2(inputs)
});
export { comparetextswitch2 as "compareTextSwitch" }
/**
* | output |
* | --- |
* | "Compare with…" |
*
* @param {Comparewith1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const comparewith1 = /** @type {((inputs?: Comparewith1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Comparewith1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.comparewith1(inputs)
	return __en.comparewith1(inputs)
});
export { comparewith1 as "compareWith" }
/**
* | output |
* | --- |
* | "Compares the files of two tabs" |
*
* @param {Comparestwofiles2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const comparestwofiles2 = /** @type {((inputs?: Comparestwofiles2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Comparestwofiles2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.comparestwofiles2(inputs)
	return __en.comparestwofiles2(inputs)
});
export { comparestwofiles2 as "comparesTwoFiles" }
/**
* | output |
* | --- |
* | "The file has an error, so it can't be copied as {language}" |
*
* @param {Conversionoff1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const conversionoff1 = /** @type {((inputs: Conversionoff1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Conversionoff1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.conversionoff1(inputs)
	return __en.conversionoff1(inputs)
});
export { conversionoff1 as "conversionOff" }
/**
* | output |
* | --- |
* | "Copied" |
*
* @param {CopiedInputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
export const copied = /** @type {((inputs?: CopiedInputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<CopiedInputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copied(inputs)
	return __en.copied(inputs)
});
/**
* | output |
* | --- |
* | "Copies cleared" |
*
* @param {Copiescleared1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copiescleared1 = /** @type {((inputs?: Copiescleared1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copiescleared1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copiescleared1(inputs)
	return __en.copiescleared1(inputs)
});
export { copiescleared1 as "copiesCleared" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "{count} file is stored, {size}." |
* | * | "{count} files are stored, {size} in all." |
*
* @param {Copiesstored1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copiesstored1 = /** @type {((inputs: Copiesstored1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copiesstored1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copiesstored1(inputs)
	return __en.copiesstored1(inputs)
});
export { copiesstored1 as "copiesStored" }
/**
* | output |
* | --- |
* | "Copy" |
*
* @param {CopyInputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
export const copy = /** @type {((inputs?: CopyInputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<CopyInputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copy(inputs)
	return __en.copy(inputs)
});
/**
* | output |
* | --- |
* | "Copy as {language}" |
*
* @param {Copyas1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copyas1 = /** @type {((inputs: Copyas1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copyas1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copyas1(inputs)
	return __en.copyas1(inputs)
});
export { copyas1 as "copyAs" }
/**
* | output |
* | --- |
* | "You see the copy stored on {date}. The file in its place has other content now, such as another file a program put there." |
*
* @param {Copychangedhint2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copychangedhint2 = /** @type {((inputs: Copychangedhint2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copychangedhint2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copychangedhint2(inputs)
	return __en.copychangedhint2(inputs)
});
export { copychangedhint2 as "copyChangedHint" }
/**
* | output |
* | --- |
* | "{name} changed since it was stored" |
*
* @param {Copychangedtitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copychangedtitle2 = /** @type {((inputs: Copychangedtitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copychangedtitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copychangedtitle2(inputs)
	return __en.copychangedtitle2(inputs)
});
export { copychangedtitle2 as "copyChangedTitle" }
/**
* | kind | output |
* | --- | --- |
* | "element" | "Copy element" |
* | "entry" | "Copy entry" |
* | * | "Copy value" |
*
* @param {Copyentry1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copyentry1 = /** @type {((inputs: Copyentry1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copyentry1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copyentry1(inputs)
	return __en.copyentry1(inputs)
});
export { copyentry1 as "copyEntry" }
/**
* | kind | output |
* | --- | --- |
* | "element" | "Copy the selected element as {language}" |
* | "entry" | "Copy the selected entry as {language}" |
* | * | "Copy the selected value as {language}" |
*
* @param {Copyentryastitle3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copyentryastitle3 = /** @type {((inputs: Copyentryastitle3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copyentryastitle3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copyentryastitle3(inputs)
	return __en.copyentryastitle3(inputs)
});
export { copyentryastitle3 as "copyEntryAsTitle" }
/**
* | kind | output |
* | --- | --- |
* | "element" | "Copy the selected element, formatted" |
* | "entry" | "Copy the selected entry, formatted" |
* | * | "Copy the selected value, formatted" |
*
* @param {Copyentrytitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copyentrytitle2 = /** @type {((inputs: Copyentrytitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copyentrytitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copyentrytitle2(inputs)
	return __en.copyentrytitle2(inputs)
});
export { copyentrytitle2 as "copyEntryTitle" }
/**
* | output |
* | --- |
* | "Copy failed" |
*
* @param {Copyfailed1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copyfailed1 = /** @type {((inputs?: Copyfailed1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copyfailed1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copyfailed1(inputs)
	return __en.copyfailed1(inputs)
});
export { copyfailed1 as "copyFailed" }
/**
* | output |
* | --- |
* | "Copy the whole file as {language}" |
*
* @param {Copyfileas2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copyfileas2 = /** @type {((inputs: Copyfileas2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copyfileas2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copyfileas2(inputs)
	return __en.copyfileas2(inputs)
});
export { copyfileas2 as "copyFileAs" }
/**
* | output |
* | --- |
* | "You see the copy stored on {date}. The file may have been moved, renamed or deleted." |
*
* @param {Copygonehint2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copygonehint2 = /** @type {((inputs: Copygonehint2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copygonehint2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copygonehint2(inputs)
	return __en.copygonehint2(inputs)
});
export { copygonehint2 as "copyGoneHint" }
/**
* | output |
* | --- |
* | "Copy indentation" |
*
* @param {Copyindentation1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copyindentation1 = /** @type {((inputs?: Copyindentation1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copyindentation1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copyindentation1(inputs)
	return __en.copyindentation1(inputs)
});
export { copyindentation1 as "copyIndentation" }
/**
* | output |
* | --- |
* | "How Copy indents each level of the formatted text." |
*
* @param {Copyindentationdescription2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copyindentationdescription2 = /** @type {((inputs?: Copyindentationdescription2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copyindentationdescription2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copyindentationdescription2(inputs)
	return __en.copyindentationdescription2(inputs)
});
export { copyindentationdescription2 as "copyIndentationDescription" }
/**
* | output |
* | --- |
* | "You see the copy stored on {date}. Allow reading the file to check whether it changed." |
*
* @param {Copylockedhint2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copylockedhint2 = /** @type {((inputs: Copylockedhint2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copylockedhint2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copylockedhint2(inputs)
	return __en.copylockedhint2(inputs)
});
export { copylockedhint2 as "copyLockedHint" }
/**
* | output |
* | --- |
* | "{name} could not be stored, because the browser has no room left." |
*
* @param {Copynoroom2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copynoroom2 = /** @type {((inputs: Copynoroom2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copynoroom2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copynoroom2(inputs)
	return __en.copynoroom2(inputs)
});
export { copynoroom2 as "copyNoRoom" }
/**
* | pathKind | output |
* | --- | --- |
* | "xpath" | "Copy XPath" |
* | * | "Copy path" |
*
* @param {Copypath1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copypath1 = /** @type {((inputs: Copypath1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copypath1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copypath1(inputs)
	return __en.copypath1(inputs)
});
export { copypath1 as "copyPath" }
/**
* | kind | output |
* | --- | --- |
* | "element" | "Copy the selected element's path, e.g. {example}" |
* | "entry" | "Copy the selected entry's path, e.g. {example}" |
* | * | "Copy the selected value's path, e.g. {example}" |
*
* @param {Copypathtitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copypathtitle2 = /** @type {((inputs: Copypathtitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copypathtitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copypathtitle2(inputs)
	return __en.copypathtitle2(inputs)
});
export { copypathtitle2 as "copyPathTitle" }
/**
* | output |
* | --- |
* | "Copy text" |
*
* @param {Copytext1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copytext1 = /** @type {((inputs?: Copytext1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copytext1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copytext1(inputs)
	return __en.copytext1(inputs)
});
export { copytext1 as "copyText" }
/**
* | kind | output |
* | --- | --- |
* | "element" | "Copy the value of the selected element as plain text, without markup, quotes or escapes" |
* | "entry" | "Copy the value of the selected entry as plain text, without markup, quotes or escapes" |
* | * | "Copy the selected value as plain text, without markup, quotes or escapes" |
*
* @param {Copytexttitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copytexttitle2 = /** @type {((inputs: Copytexttitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copytexttitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copytexttitle2(inputs)
	return __en.copytexttitle2(inputs)
});
export { copytexttitle2 as "copyTextTitle" }
/**
* | output |
* | --- |
* | "Copy the whole file (formatted, or as-is in Source view)" |
*
* @param {Copytitle1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const copytitle1 = /** @type {((inputs?: Copytitle1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Copytitle1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.copytitle1(inputs)
	return __en.copytitle1(inputs)
});
export { copytitle1 as "copyTitle" }
/**
* | output |
* | --- |
* | "Defaults restored" |
*
* @param {Defaultsrestored1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const defaultsrestored1 = /** @type {((inputs?: Defaultsrestored1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Defaultsrestored1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.defaultsrestored1(inputs)
	return __en.defaultsrestored1(inputs)
});
export { defaultsrestored1 as "defaultsRestored" }
/**
* | output |
* | --- |
* | "All" |
*
* @param {Depthall1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const depthall1 = /** @type {((inputs?: Depthall1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Depthall1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.depthall1(inputs)
	return __en.depthall1(inputs)
});
export { depthall1 as "depthAll" }
/**
* | output |
* | --- |
* | "Auto" |
*
* @param {Depthauto1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const depthauto1 = /** @type {((inputs?: Depthauto1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Depthauto1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.depthauto1(inputs)
	return __en.depthauto1(inputs)
});
export { depthauto1 as "depthAuto" }
/**
* | kind | output |
* | --- | --- |
* | "element" | "How many levels of elements are nested, the top level counted as level 1" |
* | "entry" | "How many levels of entries are nested, the top level counted as level 1" |
* | * | "How many levels of values are nested, the top level counted as level 1" |
*
* @param {Depthtitle1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const depthtitle1 = /** @type {((inputs: Depthtitle1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Depthtitle1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.depthtitle1(inputs)
	return __en.depthtitle1(inputs)
});
export { depthtitle1 as "depthTitle" }
/**
* | output |
* | --- |
* | "The files differ too much to compare line by line. Everything between their first and last difference is shown as removed and added." |
*
* @param {Difftruncated1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const difftruncated1 = /** @type {((inputs?: Difftruncated1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Difftruncated1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.difftruncated1(inputs)
	return __en.difftruncated1(inputs)
});
export { difftruncated1 as "diffTruncated" }
/**
* | output |
* | --- |
* | "Download" |
*
* @param {Downloadlog1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const downloadlog1 = /** @type {((inputs?: Downloadlog1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Downloadlog1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.downloadlog1(inputs)
	return __en.downloadlog1(inputs)
});
export { downloadlog1 as "downloadLog" }
/**
* | output |
* | --- |
* | "Drop the files to open them in tabs" |
*
* @param {Dropfileshere2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const dropfileshere2 = /** @type {((inputs?: Dropfileshere2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Dropfileshere2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.dropfileshere2(inputs)
	return __en.dropfileshere2(inputs)
});
export { dropfileshere2 as "dropFilesHere" }
/**
* | output |
* | --- |
* | "Earlier searches" |
*
* @param {Earliersearches1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const earliersearches1 = /** @type {((inputs?: Earliersearches1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Earliersearches1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.earliersearches1(inputs)
	return __en.earliersearches1(inputs)
});
export { earliersearches1 as "earlierSearches" }
/**
* | output |
* | --- |
* | "Line {line}, column {column}: {message}" |
*
* @param {Errorat1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const errorat1 = /** @type {((inputs: Errorat1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Errorat1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.errorat1(inputs)
	return __en.errorat1(inputs)
});
export { errorat1 as "errorAt" }
/**
* | output |
* | --- |
* | "This file is not valid JSON" |
*
* @param {Errortitlejson2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const errortitlejson2 = /** @type {((inputs?: Errortitlejson2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Errortitlejson2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.errortitlejson2(inputs)
	return __en.errortitlejson2(inputs)
});
export { errortitlejson2 as "errorTitleJson" }
/**
* | output |
* | --- |
* | "This file is not well-formed XML" |
*
* @param {Errortitlexml2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const errortitlexml2 = /** @type {((inputs?: Errortitlexml2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Errortitlexml2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.errortitlexml2(inputs)
	return __en.errortitlexml2(inputs)
});
export { errortitlexml2 as "errorTitleXml" }
/**
* | output |
* | --- |
* | "This file is not valid YAML" |
*
* @param {Errortitleyaml2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const errortitleyaml2 = /** @type {((inputs?: Errortitleyaml2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Errortitleyaml2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.errortitleyaml2(inputs)
	return __en.errortitleyaml2(inputs)
});
export { errortitleyaml2 as "errorTitleYaml" }
/**
* | output |
* | --- |
* | "Firefox gives no reason here. Its console may name the line, open it with F12." |
*
* @param {Errorwithoutreason2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const errorwithoutreason2 = /** @type {((inputs?: Errorwithoutreason2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Errorwithoutreason2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.errorwithoutreason2(inputs)
	return __en.errorwithoutreason2(inputs)
});
export { errorwithoutreason2 as "errorWithoutReason" }
/**
* | output |
* | --- |
* | "Everything that could be read is shown below." |
*
* @param {Everythingshown1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const everythingshown1 = /** @type {((inputs?: Everythingshown1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Everythingshown1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.everythingshown1(inputs)
	return __en.everythingshown1(inputs)
});
export { everythingshown1 as "everythingShown" }
/**
* | output |
* | --- |
* | "Expand all" |
*
* @param {Expandall1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const expandall1 = /** @type {((inputs?: Expandall1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Expandall1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.expandall1(inputs)
	return __en.expandall1(inputs)
});
export { expandall1 as "expandAll" }
/**
* | output |
* | --- |
* | "Expand group" |
*
* @param {Expandgroup1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const expandgroup1 = /** @type {((inputs?: Expandgroup1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Expandgroup1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.expandgroup1(inputs)
	return __en.expandgroup1(inputs)
});
export { expandgroup1 as "expandGroup" }
/**
* | output |
* | --- |
* | "Opened from your computer" |
*
* @param {Filefromcomputer2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const filefromcomputer2 = /** @type {((inputs?: Filefromcomputer2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Filefromcomputer2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.filefromcomputer2(inputs)
	return __en.filefromcomputer2(inputs)
});
export { filefromcomputer2 as "fileFromComputer" }
/**
* | output |
* | --- |
* | "After a restart the browser asks once more before the extension may read a file you opened." |
*
* @param {Fileneedspermissionhint3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const fileneedspermissionhint3 = /** @type {((inputs?: Fileneedspermissionhint3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Fileneedspermissionhint3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.fileneedspermissionhint3(inputs)
	return __en.fileneedspermissionhint3(inputs)
});
export { fileneedspermissionhint3 as "fileNeedsPermissionHint" }
/**
* | output |
* | --- |
* | "Allow reading {name} again" |
*
* @param {Fileneedspermissiontitle3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const fileneedspermissiontitle3 = /** @type {((inputs: Fileneedspermissiontitle3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Fileneedspermissiontitle3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.fileneedspermissiontitle3(inputs)
	return __en.fileneedspermissiontitle3(inputs)
});
export { fileneedspermissiontitle3 as "fileNeedsPermissionTitle" }
/**
* | output |
* | --- |
* | "It may have been moved, renamed or deleted. Choose the file again, or close the tab." |
*
* @param {Fileunreadablehint2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const fileunreadablehint2 = /** @type {((inputs?: Fileunreadablehint2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Fileunreadablehint2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.fileunreadablehint2(inputs)
	return __en.fileunreadablehint2(inputs)
});
export { fileunreadablehint2 as "fileUnreadableHint" }
/**
* | output |
* | --- |
* | "{name} can't be read" |
*
* @param {Fileunreadabletitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const fileunreadabletitle2 = /** @type {((inputs: Fileunreadabletitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Fileunreadabletitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.fileunreadabletitle2(inputs)
	return __en.fileunreadabletitle2(inputs)
});
export { fileunreadabletitle2 as "fileUnreadableTitle" }
/**
* | output |
* | --- |
* | "The files differ only in their line endings." |
*
* @param {Filesdifferinlineendings4Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const filesdifferinlineendings4 = /** @type {((inputs?: Filesdifferinlineendings4Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Filesdifferinlineendings4Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.filesdifferinlineendings4(inputs)
	return __en.filesdifferinlineendings4(inputs)
});
export { filesdifferinlineendings4 as "filesDifferInLineEndings" }
/**
* | output |
* | --- |
* | "The files are identical." |
*
* @param {Filesidentical1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const filesidentical1 = /** @type {((inputs?: Filesidentical1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Filesidentical1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.filesidentical1(inputs)
	return __en.filesidentical1(inputs)
});
export { filesidentical1 as "filesIdentical" }
/**
* | output |
* | --- |
* | "The files have the same content. Only their layout differs. Switch to Source to see it." |
*
* @param {Filessamecontent2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const filessamecontent2 = /** @type {((inputs?: Filessamecontent2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Filessamecontent2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.filessamecontent2(inputs)
	return __en.filessamecontent2(inputs)
});
export { filessamecontent2 as "filesSameContent" }
/**
* | output |
* | --- |
* | "Fold to depth" |
*
* @param {Foldtodepth2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const foldtodepth2 = /** @type {((inputs?: Foldtodepth2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Foldtodepth2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.foldtodepth2(inputs)
	return __en.foldtodepth2(inputs)
});
export { foldtodepth2 as "foldToDepth" }
/**
* | output |
* | --- |
* | "Fold / unfold (Alt+click: everything inside too)" |
*
* @param {Foldtoggle1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const foldtoggle1 = /** @type {((inputs?: Foldtoggle1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Foldtoggle1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.foldtoggle1(inputs)
	return __en.foldtoggle1(inputs)
});
export { foldtoggle1 as "foldToggle" }
/**
* | kind | countPlural | output |
* | --- | --- | --- |
* | "element" | "one" | "{count} child element" |
* | "element" | * | "{count} child elements" |
* | "entry" | "one" | "{count} child entry" |
* | "entry" | * | "{count} child entries" |
* | * | "one" | "{count} child value" |
* | * | * | "{count} child values" |
*
* @param {Foldedchildren1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const foldedchildren1 = /** @type {((inputs: Foldedchildren1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Foldedchildren1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.foldedchildren1(inputs)
	return __en.foldedchildren1(inputs)
});
export { foldedchildren1 as "foldedChildren" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "{count} other line" |
* | * | "{count} other lines" |
*
* @param {Foldedotherlines2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const foldedotherlines2 = /** @type {((inputs: Foldedotherlines2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Foldedotherlines2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.foldedotherlines2(inputs)
	return __en.foldedotherlines2(inputs)
});
export { foldedotherlines2 as "foldedOtherLines" }
/**
* | output |
* | --- |
* | "{children} (click to unfold)" |
*
* @param {Foldedsummary1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const foldedsummary1 = /** @type {((inputs: Foldedsummary1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Foldedsummary1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.foldedsummary1(inputs)
	return __en.foldedsummary1(inputs)
});
export { foldedsummary1 as "foldedSummary" }
/**
* | output |
* | --- |
* | "{children}, {others} (click to unfold)" |
*
* @param {Foldedsummarywithothers3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const foldedsummarywithothers3 = /** @type {((inputs: Foldedsummarywithothers3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Foldedsummarywithothers3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.foldedsummarywithothers3(inputs)
	return __en.foldedsummarywithothers3(inputs)
});
export { foldedsummarywithothers3 as "foldedSummaryWithOthers" }
/**
* | output |
* | --- |
* | "Format responses" |
*
* @param {Formatresponses1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const formatresponses1 = /** @type {((inputs?: Formatresponses1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Formatresponses1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.formatresponses1(inputs)
	return __en.formatresponses1(inputs)
});
export { formatresponses1 as "formatResponses" }
/**
* | output |
* | --- |
* | "Where JSON, XML and YAML from a web server are formatted as they open. The extension's button does it anywhere. For every website, the browser asks for acces..." |
*
* @param {Formatresponsesdescription2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const formatresponsesdescription2 = /** @type {((inputs?: Formatresponsesdescription2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Formatresponsesdescription2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.formatresponsesdescription2(inputs)
	return __en.formatresponsesdescription2(inputs)
});
export { formatresponsesdescription2 as "formatResponsesDescription" }
/**
* | output |
* | --- |
* | "Found" |
*
* @param {FoundInputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
export const found = /** @type {((inputs?: FoundInputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<FoundInputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.found(inputs)
	return __en.found(inputs)
});
/**
* | output |
* | --- |
* | "{count} found" |
*
* @param {Foundcount1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const foundcount1 = /** @type {((inputs: Foundcount1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Foundcount1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.foundcount1(inputs)
	return __en.foundcount1(inputs)
});
export { foundcount1 as "foundCount" }
/**
* | output |
* | --- |
* | "Go to this element" |
*
* @param {Gotosum2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const gotosum2 = /** @type {((inputs?: Gotosum2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Gotosum2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.gotosum2(inputs)
	return __en.gotosum2(inputs)
});
export { gotosum2 as "goToSum" }
/**
* | output |
* | --- |
* | "Go there" |
*
* @param {Gotoworkspace2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const gotoworkspace2 = /** @type {((inputs?: Gotoworkspace2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Gotoworkspace2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.gotoworkspace2(inputs)
	return __en.gotoworkspace2(inputs)
});
export { gotoworkspace2 as "goToWorkspace" }
/**
* | output |
* | --- |
* | "Appearance" |
*
* @param {Groupappearance1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const groupappearance1 = /** @type {((inputs?: Groupappearance1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Groupappearance1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.groupappearance1(inputs)
	return __en.groupappearance1(inputs)
});
export { groupappearance1 as "groupAppearance" }
/**
* | output |
* | --- |
* | "{group}: click to collapse or expand, right-click for more, drag to move the group. Drop a tab here to add it." |
*
* @param {Groupchiptitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const groupchiptitle2 = /** @type {((inputs: Groupchiptitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Groupchiptitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.groupchiptitle2(inputs)
	return __en.groupchiptitle2(inputs)
});
export { groupchiptitle2 as "groupChipTitle" }
/**
* | output |
* | --- |
* | "Copy" |
*
* @param {Groupcopy1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const groupcopy1 = /** @type {((inputs?: Groupcopy1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Groupcopy1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.groupcopy1(inputs)
	return __en.groupcopy1(inputs)
});
export { groupcopy1 as "groupCopy" }
/**
* | output |
* | --- |
* | "Log" |
*
* @param {Grouplog1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const grouplog1 = /** @type {((inputs?: Grouplog1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Grouplog1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.grouplog1(inputs)
	return __en.grouplog1(inputs)
});
export { grouplog1 as "groupLog" }
/**
* | output |
* | --- |
* | "More for this group (Shift+F10)" |
*
* @param {Groupmenu1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const groupmenu1 = /** @type {((inputs?: Groupmenu1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Groupmenu1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.groupmenu1(inputs)
	return __en.groupmenu1(inputs)
});
export { groupmenu1 as "groupMenu" }
/**
* | output |
* | --- |
* | "Opening files" |
*
* @param {Groupopening1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const groupopening1 = /** @type {((inputs?: Groupopening1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Groupopening1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.groupopening1(inputs)
	return __en.groupopening1(inputs)
});
export { groupopening1 as "groupOpening" }
/**
* | output |
* | --- |
* | "Search" |
*
* @param {Groupsearch1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const groupsearch1 = /** @type {((inputs?: Groupsearch1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Groupsearch1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.groupsearch1(inputs)
	return __en.groupsearch1(inputs)
});
export { groupsearch1 as "groupSearch" }
/**
* | output |
* | --- |
* | "Group: {group}…" |
*
* @param {Groupsettings1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const groupsettings1 = /** @type {((inputs: Groupsettings1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Groupsettings1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.groupsettings1(inputs)
	return __en.groupsettings1(inputs)
});
export { groupsettings1 as "groupSettings" }
/**
* | output |
* | --- |
* | "Tabs" |
*
* @param {Grouptabs1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const grouptabs1 = /** @type {((inputs?: Grouptabs1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Grouptabs1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.grouptabs1(inputs)
	return __en.grouptabs1(inputs)
});
export { grouptabs1 as "groupTabs" }
/**
* | output |
* | --- |
* | "Websites" |
*
* @param {Groupwebsites1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const groupwebsites1 = /** @type {((inputs?: Groupwebsites1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Groupwebsites1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.groupwebsites1(inputs)
	return __en.groupwebsites1(inputs)
});
export { groupwebsites1 as "groupWebsites" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "{count} character hidden" |
* | * | "{count} characters hidden" |
*
* @param {Hiddencharacters1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const hiddencharacters1 = /** @type {((inputs: Hiddencharacters1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Hiddencharacters1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.hiddencharacters1(inputs)
	return __en.hiddencharacters1(inputs)
});
export { hiddencharacters1 as "hiddenCharacters" }
/**
* | output |
* | --- |
* | "{size} KB hidden" |
*
* @param {Hiddenkilobytes1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const hiddenkilobytes1 = /** @type {((inputs: Hiddenkilobytes1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Hiddenkilobytes1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.hiddenkilobytes1(inputs)
	return __en.hiddenkilobytes1(inputs)
});
export { hiddenkilobytes1 as "hiddenKilobytes" }
/**
* | output |
* | --- |
* | "{size} MB hidden" |
*
* @param {Hiddenmegabytes1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const hiddenmegabytes1 = /** @type {((inputs: Hiddenmegabytes1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Hiddenmegabytes1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.hiddenmegabytes1(inputs)
	return __en.hiddenmegabytes1(inputs)
});
export { hiddenmegabytes1 as "hiddenMegabytes" }
/**
* | output |
* | --- |
* | "Hide long values" |
*
* @param {Hidelongvalues2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const hidelongvalues2 = /** @type {((inputs?: Hidelongvalues2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Hidelongvalues2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.hidelongvalues2(inputs)
	return __en.hidelongvalues2(inputs)
});
export { hidelongvalues2 as "hideLongValues" }
/**
* | output |
* | --- |
* | "Shortened values show only a badge with their size, and Source view folds lines just as long. The button in a file switches it for that file only, until it i..." |
*
* @param {Hidelongvaluesdescription3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const hidelongvaluesdescription3 = /** @type {((inputs?: Hidelongvaluesdescription3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Hidelongvaluesdescription3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.hidelongvaluesdescription3(inputs)
	return __en.hidelongvaluesdescription3(inputs)
});
export { hidelongvaluesdescription3 as "hideLongValuesDescription" }
/**
* | output |
* | --- |
* | "Show long values in this file, such as embedded files, only as a badge with their size. Whether files open with them hidden is set on the settings page." |
*
* @param {Hidelongvaluestitle3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const hidelongvaluestitle3 = /** @type {((inputs?: Hidelongvaluestitle3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Hidelongvaluestitle3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.hidelongvaluestitle3(inputs)
	return __en.hidelongvaluestitle3(inputs)
});
export { hidelongvaluestitle3 as "hideLongValuesTitle" }
/**
* | output |
* | --- |
* | "Search history cleared" |
*
* @param {Historycleared1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const historycleared1 = /** @type {((inputs?: Historycleared1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Historycleared1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.historycleared1(inputs)
	return __en.historycleared1(inputs)
});
export { historycleared1 as "historyCleared" }
/**
* | output |
* | --- |
* | "In the group {group}" |
*
* @param {Ingroup1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const ingroup1 = /** @type {((inputs: Ingroup1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Ingroup1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.ingroup1(inputs)
	return __en.ingroup1(inputs)
});
export { ingroup1 as "inGroup" }
/**
* | output |
* | --- |
* | "4 spaces" |
*
* @param {Indentfourspaces2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const indentfourspaces2 = /** @type {((inputs?: Indentfourspaces2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Indentfourspaces2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.indentfourspaces2(inputs)
	return __en.indentfourspaces2(inputs)
});
export { indentfourspaces2 as "indentFourSpaces" }
/**
* | output |
* | --- |
* | "Tab" |
*
* @param {Indenttab1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const indenttab1 = /** @type {((inputs?: Indenttab1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Indenttab1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.indenttab1(inputs)
	return __en.indenttab1(inputs)
});
export { indenttab1 as "indentTab" }
/**
* | output |
* | --- |
* | "2 spaces" |
*
* @param {Indenttwospaces2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const indenttwospaces2 = /** @type {((inputs?: Indenttwospaces2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Indenttwospaces2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.indenttwospaces2(inputs)
	return __en.indenttwospaces2(inputs)
});
export { indenttwospaces2 as "indentTwoSpaces" }
/**
* | output |
* | --- |
* | "Invalid path" |
*
* @param {Invalidpath1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const invalidpath1 = /** @type {((inputs?: Invalidpath1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Invalidpath1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.invalidpath1(inputs)
	return __en.invalidpath1(inputs)
});
export { invalidpath1 as "invalidPath" }
/**
* | output |
* | --- |
* | "Invalid pattern" |
*
* @param {Invalidpattern1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const invalidpattern1 = /** @type {((inputs?: Invalidpattern1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Invalidpattern1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.invalidpattern1(inputs)
	return __en.invalidpattern1(inputs)
});
export { invalidpattern1 as "invalidPattern" }
/**
* | output |
* | --- |
* | "after the end of the value" |
*
* @param {Jsonaftervalue2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const jsonaftervalue2 = /** @type {((inputs?: Jsonaftervalue2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Jsonaftervalue2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.jsonaftervalue2(inputs)
	return __en.jsonaftervalue2(inputs)
});
export { jsonaftervalue2 as "jsonAfterValue" }
/**
* | output |
* | --- |
* | "This string is not closed, or holds a line break or control character" |
*
* @param {Jsonstringnotclosed3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const jsonstringnotclosed3 = /** @type {((inputs?: Jsonstringnotclosed3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Jsonstringnotclosed3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.jsonstringnotclosed3(inputs)
	return __en.jsonstringnotclosed3(inputs)
});
export { jsonstringnotclosed3 as "jsonStringNotClosed" }
/**
* | output |
* | --- |
* | "{found} {where}" |
*
* @param {Jsonunexpected1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const jsonunexpected1 = /** @type {((inputs: Jsonunexpected1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Jsonunexpected1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.jsonunexpected1(inputs)
	return __en.jsonunexpected1(inputs)
});
export { jsonunexpected1 as "jsonUnexpected" }
/**
* | output |
* | --- |
* | "Unexpected {character}" |
*
* @param {Jsonunexpectedcharacter2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const jsonunexpectedcharacter2 = /** @type {((inputs: Jsonunexpectedcharacter2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Jsonunexpectedcharacter2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.jsonunexpectedcharacter2(inputs)
	return __en.jsonunexpectedcharacter2(inputs)
});
export { jsonunexpectedcharacter2 as "jsonUnexpectedCharacter" }
/**
* | output |
* | --- |
* | "Unexpected end of the file" |
*
* @param {Jsonunexpectedend2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const jsonunexpectedend2 = /** @type {((inputs?: Jsonunexpectedend2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Jsonunexpectedend2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.jsonunexpectedend2(inputs)
	return __en.jsonunexpectedend2(inputs)
});
export { jsonunexpectedend2 as "jsonUnexpectedEnd" }
/**
* | output |
* | --- |
* | "where \":\" should follow the key" |
*
* @param {Jsonwherecolon2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const jsonwherecolon2 = /** @type {((inputs?: Jsonwherecolon2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Jsonwherecolon2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.jsonwherecolon2(inputs)
	return __en.jsonwherecolon2(inputs)
});
export { jsonwherecolon2 as "jsonWhereColon" }
/**
* | output |
* | --- |
* | "where a key in double quotes should be" |
*
* @param {Jsonwherekey2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const jsonwherekey2 = /** @type {((inputs?: Jsonwherekey2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Jsonwherekey2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.jsonwherekey2(inputs)
	return __en.jsonwherekey2(inputs)
});
export { jsonwherekey2 as "jsonWhereKey" }
/**
* | output |
* | --- |
* | "where \",\" or \"{close}\" should be" |
*
* @param {Jsonwhereseparator2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const jsonwhereseparator2 = /** @type {((inputs: Jsonwhereseparator2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Jsonwhereseparator2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.jsonwhereseparator2(inputs)
	return __en.jsonwhereseparator2(inputs)
});
export { jsonwhereseparator2 as "jsonWhereSeparator" }
/**
* | output |
* | --- |
* | "where a value should be" |
*
* @param {Jsonwherevalue2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const jsonwherevalue2 = /** @type {((inputs?: Jsonwherevalue2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Jsonwherevalue2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.jsonwherevalue2(inputs)
	return __en.jsonwherevalue2(inputs)
});
export { jsonwherevalue2 as "jsonWhereValue" }
/**
* | output |
* | --- |
* | "Jump to where reading stopped" |
*
* @param {Jumptoerror2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const jumptoerror2 = /** @type {((inputs?: Jumptoerror2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Jumptoerror2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.jumptoerror2(inputs)
	return __en.jumptoerror2(inputs)
});
export { jumptoerror2 as "jumpToError" }
/**
* | output |
* | --- |
* | "Keep copies of files" |
*
* @param {Keepfilecopies2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const keepfilecopies2 = /** @type {((inputs?: Keepfilecopies2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Keepfilecopies2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.keepfilecopies2(inputs)
	return __en.keepfilecopies2(inputs)
});
export { keepfilecopies2 as "keepFileCopies" }
/**
* | output |
* | --- |
* | "Stores the text of each file open in tabs in the browser, on this device only. When a file was moved, changed or deleted, its tab still shows it and tells yo..." |
*
* @param {Keepfilecopiesdescription3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const keepfilecopiesdescription3 = /** @type {((inputs?: Keepfilecopiesdescription3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Keepfilecopiesdescription3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.keepfilecopiesdescription3(inputs)
	return __en.keepfilecopiesdescription3(inputs)
});
export { keepfilecopiesdescription3 as "keepFileCopiesDescription" }
/**
* | output |
* | --- |
* | "Keep the copy" |
*
* @param {Keepstoredcopy2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const keepstoredcopy2 = /** @type {((inputs?: Keepstoredcopy2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Keepstoredcopy2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.keepstoredcopy2(inputs)
	return __en.keepstoredcopy2(inputs)
});
export { keepstoredcopy2 as "keepStoredCopy" }
/**
* | output |
* | --- |
* | "Kept until this page closes, because the browser doesn't let the extension open the file again" |
*
* @param {Keptforsession2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const keptforsession2 = /** @type {((inputs?: Keptforsession2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Keptforsession2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.keptforsession2(inputs)
	return __en.keptforsession2(inputs)
});
export { keptforsession2 as "keptForSession" }
/**
* | output |
* | --- |
* | "Language" |
*
* @param {LanguageInputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
export const language = /** @type {((inputs?: LanguageInputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<LanguageInputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.language(inputs)
	return __en.language(inputs)
});
/**
* | output |
* | --- |
* | "Browser" |
*
* @param {Languagebrowser1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const languagebrowser1 = /** @type {((inputs?: Languagebrowser1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Languagebrowser1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.languagebrowser1(inputs)
	return __en.languagebrowser1(inputs)
});
export { languagebrowser1 as "languageBrowser" }
/**
* | output |
* | --- |
* | "Browser uses the language the browser is shown in. Without a translation for it, the browser's preferred languages decide, then English." |
*
* @param {Languagedescription1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const languagedescription1 = /** @type {((inputs?: Languagedescription1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Languagedescription1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.languagedescription1(inputs)
	return __en.languagedescription1(inputs)
});
export { languagedescription1 as "languageDescription" }
/**
* | output |
* | --- |
* | "Lines added: {added}, lines removed: {removed}" |
*
* @param {Lineschangedtitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const lineschangedtitle2 = /** @type {((inputs: Lineschangedtitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Lineschangedtitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.lineschangedtitle2(inputs)
	return __en.lineschangedtitle2(inputs)
});
export { lineschangedtitle2 as "linesChangedTitle" }
/**
* | output |
* | --- |
* | "Reading {name}…" |
*
* @param {Loadingfile1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const loadingfile1 = /** @type {((inputs: Loadingfile1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Loadingfile1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.loadingfile1(inputs)
	return __en.loadingfile1(inputs)
});
export { loadingfile1 as "loadingFile" }
/**
* | output |
* | --- |
* | "Log cleared" |
*
* @param {Logcleared1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const logcleared1 = /** @type {((inputs?: Logcleared1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Logcleared1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.logcleared1(inputs)
	return __en.logcleared1(inputs)
});
export { logcleared1 as "logCleared" }
/**
* | output |
* | --- |
* | "Full file addresses" |
*
* @param {Logfulladdresses2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const logfulladdresses2 = /** @type {((inputs?: Logfulladdresses2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Logfulladdresses2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.logfulladdresses2(inputs)
	return __en.logfulladdresses2(inputs)
});
export { logfulladdresses2 as "logFullAddresses" }
/**
* | output |
* | --- |
* | "Off writes only the name of a file to the log, such as invoice.xml, so a log you share doesn't show your folders or your user name." |
*
* @param {Logfulladdressesdescription3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const logfulladdressesdescription3 = /** @type {((inputs?: Logfulladdressesdescription3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Logfulladdressesdescription3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.logfulladdressesdescription3(inputs)
	return __en.logfulladdressesdescription3(inputs)
});
export { logfulladdressesdescription3 as "logFullAddressesDescription" }
/**
* | output |
* | --- |
* | "Log level" |
*
* @param {Loglevel1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const loglevel1 = /** @type {((inputs?: Loglevel1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Loglevel1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.loglevel1(inputs)
	return __en.loglevel1(inputs)
});
export { loglevel1 as "logLevel" }
/**
* | output |
* | --- |
* | "Debug" |
*
* @param {Logleveldebug2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const logleveldebug2 = /** @type {((inputs?: Logleveldebug2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Logleveldebug2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.logleveldebug2(inputs)
	return __en.logleveldebug2(inputs)
});
export { logleveldebug2 as "logLevelDebug" }
/**
* | output |
* | --- |
* | "How much the extension writes to its log, to find out what went wrong. Each level also keeps the more severe ones: Debug adds every click, Trace every key an..." |
*
* @param {Logleveldescription2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const logleveldescription2 = /** @type {((inputs?: Logleveldescription2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Logleveldescription2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.logleveldescription2(inputs)
	return __en.logleveldescription2(inputs)
});
export { logleveldescription2 as "logLevelDescription" }
/**
* | output |
* | --- |
* | "Errors" |
*
* @param {Loglevelerror2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const loglevelerror2 = /** @type {((inputs?: Loglevelerror2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Loglevelerror2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.loglevelerror2(inputs)
	return __en.loglevelerror2(inputs)
});
export { loglevelerror2 as "logLevelError" }
/**
* | output |
* | --- |
* | "Info" |
*
* @param {Loglevelinfo2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const loglevelinfo2 = /** @type {((inputs?: Loglevelinfo2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Loglevelinfo2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.loglevelinfo2(inputs)
	return __en.loglevelinfo2(inputs)
});
export { loglevelinfo2 as "logLevelInfo" }
/**
* | output |
* | --- |
* | "Off" |
*
* @param {Logleveloff2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const logleveloff2 = /** @type {((inputs?: Logleveloff2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Logleveloff2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.logleveloff2(inputs)
	return __en.logleveloff2(inputs)
});
export { logleveloff2 as "logLevelOff" }
/**
* | output |
* | --- |
* | "Trace" |
*
* @param {Logleveltrace2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const logleveltrace2 = /** @type {((inputs?: Logleveltrace2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Logleveltrace2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.logleveltrace2(inputs)
	return __en.logleveltrace2(inputs)
});
export { logleveltrace2 as "logLevelTrace" }
/**
* | output |
* | --- |
* | "Warnings" |
*
* @param {Loglevelwarning2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const loglevelwarning2 = /** @type {((inputs?: Loglevelwarning2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Loglevelwarning2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.loglevelwarning2(inputs)
	return __en.loglevelwarning2(inputs)
});
export { loglevelwarning2 as "logLevelWarning" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "{count} entry is stored." |
* | * | "{count} entries are stored." |
*
* @param {Logstored1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const logstored1 = /** @type {((inputs: Logstored1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Logstored1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.logstored1(inputs)
	return __en.logstored1(inputs)
});
export { logstored1 as "logStored" }
/**
* | output |
* | --- |
* | "Many tabs" |
*
* @param {Manytabs1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const manytabs1 = /** @type {((inputs?: Manytabs1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Manytabs1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.manytabs1(inputs)
	return __en.manytabs1(inputs)
});
export { manytabs1 as "manyTabs" }
/**
* | output |
* | --- |
* | "What the tabs do when they don't fit in one row. Shrink makes them narrower, down to a few letters, and then the row scrolls. Scroll keeps their names readab..." |
*
* @param {Manytabsdescription2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const manytabsdescription2 = /** @type {((inputs?: Manytabsdescription2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Manytabsdescription2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.manytabsdescription2(inputs)
	return __en.manytabsdescription2(inputs)
});
export { manytabsdescription2 as "manyTabsDescription" }
/**
* | output |
* | --- |
* | "Scroll" |
*
* @param {Manytabsscroll2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const manytabsscroll2 = /** @type {((inputs?: Manytabsscroll2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Manytabsscroll2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.manytabsscroll2(inputs)
	return __en.manytabsscroll2(inputs)
});
export { manytabsscroll2 as "manyTabsScroll" }
/**
* | output |
* | --- |
* | "Shrink" |
*
* @param {Manytabsshrink2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const manytabsshrink2 = /** @type {((inputs?: Manytabsshrink2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Manytabsshrink2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.manytabsshrink2(inputs)
	return __en.manytabsshrink2(inputs)
});
export { manytabsshrink2 as "manyTabsShrink" }
/**
* | output |
* | --- |
* | "Wrap" |
*
* @param {Manytabswrap2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const manytabswrap2 = /** @type {((inputs?: Manytabswrap2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Manytabswrap2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.manytabswrap2(inputs)
	return __en.manytabswrap2(inputs)
});
export { manytabswrap2 as "manyTabsWrap" }
/**
* | output |
* | --- |
* | "Match case" |
*
* @param {Matchcase1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const matchcase1 = /** @type {((inputs?: Matchcase1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Matchcase1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.matchcase1(inputs)
	return __en.matchcase1(inputs)
});
export { matchcase1 as "matchCase" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "{count} match" |
* | * | "{count} matches" |
*
* @param {Matchcount1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const matchcount1 = /** @type {((inputs: Matchcount1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Matchcount1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.matchcount1(inputs)
	return __en.matchcount1(inputs)
});
export { matchcount1 as "matchCount" }
/**
* | output |
* | --- |
* | "{position} of {count}" |
*
* @param {Matchposition1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const matchposition1 = /** @type {((inputs: Matchposition1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Matchposition1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.matchposition1(inputs)
	return __en.matchposition1(inputs)
});
export { matchposition1 as "matchPosition" }
/**
* | output |
* | --- |
* | "Match whole word" |
*
* @param {Matchwholeword2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const matchwholeword2 = /** @type {((inputs?: Matchwholeword2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Matchwholeword2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.matchwholeword2(inputs)
	return __en.matchwholeword2(inputs)
});
export { matchwholeword2 as "matchWholeWord" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "{count} more character" |
* | * | "{count} more characters" |
*
* @param {Morecharacters1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const morecharacters1 = /** @type {((inputs: Morecharacters1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Morecharacters1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.morecharacters1(inputs)
	return __en.morecharacters1(inputs)
});
export { morecharacters1 as "moreCharacters" }
/**
* | output |
* | --- |
* | "{size} KB more" |
*
* @param {Morekilobytes1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const morekilobytes1 = /** @type {((inputs: Morekilobytes1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Morekilobytes1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.morekilobytes1(inputs)
	return __en.morekilobytes1(inputs)
});
export { morekilobytes1 as "moreKilobytes" }
/**
* | output |
* | --- |
* | "{size} MB more" |
*
* @param {Moremegabytes1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const moremegabytes1 = /** @type {((inputs: Moremegabytes1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Moremegabytes1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.moremegabytes1(inputs)
	return __en.moremegabytes1(inputs)
});
export { moremegabytes1 as "moreMegabytes" }
/**
* | output |
* | --- |
* | "Group {number}" |
*
* @param {Newgroupname2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const newgroupname2 = /** @type {((inputs: Newgroupname2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Newgroupname2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.newgroupname2(inputs)
	return __en.newgroupname2(inputs)
});
export { newgroupname2 as "newGroupName" }
/**
* | output |
* | --- |
* | "Next change (F7)" |
*
* @param {Nextchange1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const nextchange1 = /** @type {((inputs?: Nextchange1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nextchange1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.nextchange1(inputs)
	return __en.nextchange1(inputs)
});
export { nextchange1 as "nextChange" }
/**
* | output |
* | --- |
* | "Next match" |
*
* @param {Nextmatch1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const nextmatch1 = /** @type {((inputs?: Nextmatch1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nextmatch1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.nextmatch1(inputs)
	return __en.nextmatch1(inputs)
});
export { nextmatch1 as "nextMatch" }
/**
* | output |
* | --- |
* | "Next match (Enter)" |
*
* @param {Nextmatchtitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const nextmatchtitle2 = /** @type {((inputs?: Nextmatchtitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nextmatchtitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.nextmatchtitle2(inputs)
	return __en.nextmatchtitle2(inputs)
});
export { nextmatchtitle2 as "nextMatchTitle" }
/**
* | output |
* | --- |
* | "No changes" |
*
* @param {Nochanges1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const nochanges1 = /** @type {((inputs?: Nochanges1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nochanges1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.nochanges1(inputs)
	return __en.nochanges1(inputs)
});
export { nochanges1 as "noChanges" }
/**
* | output |
* | --- |
* | "No copies are stored." |
*
* @param {Nocopiesstored2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const nocopiesstored2 = /** @type {((inputs?: Nocopiesstored2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nocopiesstored2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.nocopiesstored2(inputs)
	return __en.nocopiesstored2(inputs)
});
export { nocopiesstored2 as "noCopiesStored" }
/**
* | output |
* | --- |
* | "The log is empty." |
*
* @param {Nologstored2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const nologstored2 = /** @type {((inputs?: Nologstored2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nologstored2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.nologstored2(inputs)
	return __en.nologstored2(inputs)
});
export { nologstored2 as "noLogStored" }
/**
* | output |
* | --- |
* | "No matches" |
*
* @param {Nomatches1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const nomatches1 = /** @type {((inputs?: Nomatches1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nomatches1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.nomatches1(inputs)
	return __en.nomatches1(inputs)
});
export { nomatches1 as "noMatches" }
/**
* | kind | output |
* | --- | --- |
* | "element" | "The selected element has no text of its own. Copy element copies it whole." |
* | "entry" | "The selected entry has no text of its own. Copy entry copies it whole." |
* | * | "The selected value has no text of its own. Copy value copies it whole." |
*
* @param {Noowntext2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const noowntext2 = /** @type {((inputs: Noowntext2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Noowntext2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.noowntext2(inputs)
	return __en.noowntext2(inputs)
});
export { noowntext2 as "noOwnText" }
/**
* | output |
* | --- |
* | "No searches are stored." |
*
* @param {Nosearchesstored2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const nosearchesstored2 = /** @type {((inputs?: Nosearchesstored2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nosearchesstored2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.nosearchesstored2(inputs)
	return __en.nosearchesstored2(inputs)
});
export { nosearchesstored2 as "noSearchesStored" }
/**
* | output |
* | --- |
* | "{name} isn't an XML, YAML, JSON or PDF file, so it wasn't opened." |
*
* @param {Notafiletype3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const notafiletype3 = /** @type {((inputs: Notafiletype3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Notafiletype3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.notafiletype3(inputs)
	return __en.notafiletype3(inputs)
});
export { notafiletype3 as "notAFileType" }
/**
* | output |
* | --- |
* | "Not found" |
*
* @param {Notfound1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const notfound1 = /** @type {((inputs?: Notfound1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Notfound1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.notfound1(inputs)
	return __en.notfound1(inputs)
});
export { notfound1 as "notFound" }
/**
* | output |
* | --- |
* | "Nothing before the error could be read." |
*
* @param {Nothingread1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const nothingread1 = /** @type {((inputs?: Nothingread1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nothingread1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.nothingread1(inputs)
	return __en.nothingread1(inputs)
});
export { nothingread1 as "nothingRead" }
/**
* | output |
* | --- |
* | "Nothing before the error could be read. Source view shows the whole text of the file." |
*
* @param {Nothingreadsourcehasall4Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const nothingreadsourcehasall4 = /** @type {((inputs?: Nothingreadsourcehasall4Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Nothingreadsourcehasall4Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.nothingreadsourcehasall4(inputs)
	return __en.nothingreadsourcehasall4(inputs)
});
export { nothingreadsourcehasall4 as "nothingReadSourceHasAll" }
/**
* | output |
* | --- |
* | "Off" |
*
* @param {OffInputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
export const off = /** @type {((inputs?: OffInputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<OffInputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.off(inputs)
	return __en.off(inputs)
});
/**
* | output |
* | --- |
* | "On" |
*
* @param {OnInputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
export const on = /** @type {((inputs?: OnInputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<OnInputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.on(inputs)
	return __en.on(inputs)
});
/**
* | output |
* | --- |
* | "On allowed sites" |
*
* @param {Onallowedsites2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const onallowedsites2 = /** @type {((inputs?: Onallowedsites2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Onallowedsites2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.onallowedsites2(inputs)
	return __en.onallowedsites2(inputs)
});
export { onallowedsites2 as "onAllowedSites" }
/**
* | output |
* | --- |
* | "On every website" |
*
* @param {Oneverysite2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const oneverysite2 = /** @type {((inputs?: Oneverysite2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Oneverysite2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.oneverysite2(inputs)
	return __en.oneverysite2(inputs)
});
export { oneverysite2 as "onEverySite" }
/**
* | output |
* | --- |
* | "Open" |
*
* @param {Openattachment1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openattachment1 = /** @type {((inputs?: Openattachment1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openattachment1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openattachment1(inputs)
	return __en.openattachment1(inputs)
});
export { openattachment1 as "openAttachment" }
/**
* | output |
* | --- |
* | "Open the attachment in a new tab" |
*
* @param {Openattachmenttitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openattachmenttitle2 = /** @type {((inputs?: Openattachmenttitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openattachmenttitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openattachmenttitle2(inputs)
	return __en.openattachmenttitle2(inputs)
});
export { openattachmenttitle2 as "openAttachmentTitle" }
/**
* | output |
* | --- |
* | "Open it in a new tab" |
*
* @param {Openfilenowinnewtab5Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openfilenowinnewtab5 = /** @type {((inputs?: Openfilenowinnewtab5Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openfilenowinnewtab5Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openfilenowinnewtab5(inputs)
	return __en.openfilenowinnewtab5(inputs)
});
export { openfilenowinnewtab5 as "openFileNowInNewTab" }
/**
* | output |
* | --- |
* | "Open files" |
*
* @param {Openfiles1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openfiles1 = /** @type {((inputs?: Openfiles1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openfiles1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openfiles1(inputs)
	return __en.openfiles1(inputs)
});
export { openfiles1 as "openFiles" }
/**
* | output |
* | --- |
* | "Open local files" |
*
* @param {Openfilesin2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openfilesin2 = /** @type {((inputs?: Openfilesin2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openfilesin2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openfilesin2(inputs)
	return __en.openfilesin2(inputs)
});
export { openfilesin2 as "openFilesIn" }
/**
* | output |
* | --- |
* | "Where a file shows when you open it from your disk. In tabs, it moves to the page of tabs, which opens in its browser tab if none is open yet. Files in priva..." |
*
* @param {Openfilesindescription3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openfilesindescription3 = /** @type {((inputs?: Openfilesindescription3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openfilesindescription3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openfilesindescription3(inputs)
	return __en.openfilesindescription3(inputs)
});
export { openfilesindescription3 as "openFilesInDescription" }
/**
* | output |
* | --- |
* | "In their own tab" |
*
* @param {Openfilesinowntab4Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openfilesinowntab4 = /** @type {((inputs?: Openfilesinowntab4Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openfilesinowntab4Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openfilesinowntab4(inputs)
	return __en.openfilesinowntab4(inputs)
});
export { openfilesinowntab4 as "openFilesInOwnTab" }
/**
* | output |
* | --- |
* | "In tabs" |
*
* @param {Openfilesinworkspace3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openfilesinworkspace3 = /** @type {((inputs?: Openfilesinworkspace3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openfilesinworkspace3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openfilesinworkspace3(inputs)
	return __en.openfilesinworkspace3(inputs)
});
export { openfilesinworkspace3 as "openFilesInWorkspace" }
/**
* | output |
* | --- |
* | "Open XML, YAML, JSON or ZUGFeRD PDF files in new tabs" |
*
* @param {Openfilestitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openfilestitle2 = /** @type {((inputs?: Openfilestitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openfilestitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openfilestitle2(inputs)
	return __en.openfilestitle2(inputs)
});
export { openfilestitle2 as "openFilesTitle" }
/**
* | output |
* | --- |
* | "Open in its own browser tab" |
*
* @param {Openinowntab3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openinowntab3 = /** @type {((inputs?: Openinowntab3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openinowntab3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openinowntab3(inputs)
	return __en.openinowntab3(inputs)
});
export { openinowntab3 as "openInOwnTab" }
/**
* | output |
* | --- |
* | "Open in tabs" |
*
* @param {Openintabs2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openintabs2 = /** @type {((inputs?: Openintabs2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openintabs2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openintabs2(inputs)
	return __en.openintabs2(inputs)
});
export { openintabs2 as "openInTabs" }
/**
* | output |
* | --- |
* | "Move this file to the page of tabs, next to your other files" |
*
* @param {Openintabstitle3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const openintabstitle3 = /** @type {((inputs?: Openintabstitle3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Openintabstitle3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.openintabstitle3(inputs)
	return __en.openintabstitle3(inputs)
});
export { openintabstitle3 as "openInTabsTitle" }
/**
* | kind | output |
* | --- | --- |
* | "element" | "Path of the element" |
* | "entry" | "Path of the entry" |
* | * | "Path of the value" |
*
* @param {Pathofentry2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pathofentry2 = /** @type {((inputs: Pathofentry2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pathofentry2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pathofentry2(inputs)
	return __en.pathofentry2(inputs)
});
export { pathofentry2 as "pathOfEntry" }
/**
* | output |
* | --- |
* | "Save it without encryption in a PDF program, then choose the new file." |
*
* @param {Pdfencryptedhint2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pdfencryptedhint2 = /** @type {((inputs?: Pdfencryptedhint2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pdfencryptedhint2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pdfencryptedhint2(inputs)
	return __en.pdfencryptedhint2(inputs)
});
export { pdfencryptedhint2 as "pdfEncryptedHint" }
/**
* | output |
* | --- |
* | "{name} is encrypted" |
*
* @param {Pdfencryptedtitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pdfencryptedtitle2 = /** @type {((inputs: Pdfencryptedtitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pdfencryptedtitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pdfencryptedtitle2(inputs)
	return __en.pdfencryptedtitle2(inputs)
});
export { pdfencryptedtitle2 as "pdfEncryptedTitle" }
/**
* | output |
* | --- |
* | "This is the XML invoice embedded in the PDF. The PDF pages aren't shown." |
*
* @param {Pdfnote1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pdfnote1 = /** @type {((inputs?: Pdfnote1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pdfnote1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pdfnote1(inputs)
	return __en.pdfnote1(inputs)
});
export { pdfnote1 as "pdfNote" }
/**
* | output |
* | --- |
* | "Only PDFs with an embedded XML invoice can be shown, such as ZUGFeRD and Factur-X." |
*
* @param {Pdfwithoutinvoicehint3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pdfwithoutinvoicehint3 = /** @type {((inputs?: Pdfwithoutinvoicehint3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pdfwithoutinvoicehint3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pdfwithoutinvoicehint3(inputs)
	return __en.pdfwithoutinvoicehint3(inputs)
});
export { pdfwithoutinvoicehint3 as "pdfWithoutInvoiceHint" }
/**
* | output |
* | --- |
* | "{name} has no e-invoice in it" |
*
* @param {Pdfwithoutinvoicetitle3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pdfwithoutinvoicetitle3 = /** @type {((inputs: Pdfwithoutinvoicetitle3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pdfwithoutinvoicetitle3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pdfwithoutinvoicetitle3(inputs)
	return __en.pdfwithoutinvoicetitle3(inputs)
});
export { pdfwithoutinvoicetitle3 as "pdfWithoutInvoiceTitle" }
/**
* | output |
* | --- |
* | "Pin group" |
*
* @param {Pingroup1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pingroup1 = /** @type {((inputs?: Pingroup1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pingroup1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pingroup1(inputs)
	return __en.pingroup1(inputs)
});
export { pingroup1 as "pinGroup" }
/**
* | output |
* | --- |
* | "Pin" |
*
* @param {Pintab1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pintab1 = /** @type {((inputs?: Pintab1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pintab1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pintab1(inputs)
	return __en.pintab1(inputs)
});
export { pintab1 as "pinTab" }
/**
* | output |
* | --- |
* | "Pinned" |
*
* @param {Pinnedtab1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pinnedtab1 = /** @type {((inputs?: Pinnedtab1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pinnedtab1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pinnedtab1(inputs)
	return __en.pinnedtab1(inputs)
});
export { pinnedtab1 as "pinnedTab" }
/**
* | output |
* | --- |
* | "Pinned tags" |
*
* @param {Pinnedtags1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pinnedtags1 = /** @type {((inputs?: Pinnedtags1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pinnedtags1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pinnedtags1(inputs)
	return __en.pinnedtags1(inputs)
});
export { pinnedtags1 as "pinnedTags" }
/**
* | output |
* | --- |
* | "How many opening tags of the elements around the top of the window stay pinned under the toolbar." |
*
* @param {Pinnedtagsdescription2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const pinnedtagsdescription2 = /** @type {((inputs?: Pinnedtagsdescription2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Pinnedtagsdescription2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.pinnedtagsdescription2(inputs)
	return __en.pinnedtagsdescription2(inputs)
});
export { pinnedtagsdescription2 as "pinnedTagsDescription" }
/**
* | output |
* | --- |
* | "The prefix {prefix} is not declared" |
*
* @param {Prefixnotdeclared2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const prefixnotdeclared2 = /** @type {((inputs: Prefixnotdeclared2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Prefixnotdeclared2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.prefixnotdeclared2(inputs)
	return __en.prefixnotdeclared2(inputs)
});
export { prefixnotdeclared2 as "prefixNotDeclared" }
/**
* | output |
* | --- |
* | "Previous change (Shift+F7)" |
*
* @param {Previouschange1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const previouschange1 = /** @type {((inputs?: Previouschange1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Previouschange1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.previouschange1(inputs)
	return __en.previouschange1(inputs)
});
export { previouschange1 as "previousChange" }
/**
* | output |
* | --- |
* | "Previous match" |
*
* @param {Previousmatch1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const previousmatch1 = /** @type {((inputs?: Previousmatch1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Previousmatch1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.previousmatch1(inputs)
	return __en.previousmatch1(inputs)
});
export { previousmatch1 as "previousMatch" }
/**
* | output |
* | --- |
* | "Previous match (Shift+Enter)" |
*
* @param {Previousmatchtitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const previousmatchtitle2 = /** @type {((inputs?: Previousmatchtitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Previousmatchtitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.previousmatchtitle2(inputs)
	return __en.previousmatchtitle2(inputs)
});
export { previousmatchtitle2 as "previousMatchTitle" }
/**
* | output |
* | --- |
* | "Settings and searches stay in this browser, on this device. The contents of files you open are never sent anywhere, and only stored with Keep copies of files..." |
*
* @param {Privacynote1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const privacynote1 = /** @type {((inputs?: Privacynote1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Privacynote1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.privacynote1(inputs)
	return __en.privacynote1(inputs)
});
export { privacynote1 as "privacyNote" }
/**
* | output |
* | --- |
* | "⚠ Last content that could be read is above" |
*
* @param {Readingstopped1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const readingstopped1 = /** @type {((inputs?: Readingstopped1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Readingstopped1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.readingstopped1(inputs)
	return __en.readingstopped1(inputs)
});
export { readingstopped1 as "readingStopped" }
/**
* | output |
* | --- |
* | "⚠ Last content that could be read is above. The error is at line {line}, column {column}." |
*
* @param {Readingstoppedat2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const readingstoppedat2 = /** @type {((inputs: Readingstoppedat2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Readingstoppedat2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.readingstoppedat2(inputs)
	return __en.readingstoppedat2(inputs)
});
export { readingstoppedat2 as "readingStoppedAt" }
/**
* | output |
* | --- |
* | "Reading stops at the first error, so only the part before it is shown below." |
*
* @param {Readingstops1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const readingstops1 = /** @type {((inputs?: Readingstops1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Readingstops1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.readingstops1(inputs)
	return __en.readingstops1(inputs)
});
export { readingstops1 as "readingStops" }
/**
* | output |
* | --- |
* | "Recent in other files" |
*
* @param {Recentelsewhere1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const recentelsewhere1 = /** @type {((inputs?: Recentelsewhere1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Recentelsewhere1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.recentelsewhere1(inputs)
	return __en.recentelsewhere1(inputs)
});
export { recentelsewhere1 as "recentElsewhere" }
/**
* | output |
* | --- |
* | "Reload from disk" |
*
* @param {Reloadtab1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const reloadtab1 = /** @type {((inputs?: Reloadtab1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Reloadtab1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.reloadtab1(inputs)
	return __en.reloadtab1(inputs)
});
export { reloadtab1 as "reloadTab" }
/**
* | output |
* | --- |
* | "Remember searches" |
*
* @param {Remembersearches1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const remembersearches1 = /** @type {((inputs?: Remembersearches1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Remembersearches1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.remembersearches1(inputs)
	return __en.remembersearches1(inputs)
});
export { remembersearches1 as "rememberSearches" }
/**
* | output |
* | --- |
* | "Searches run with Enter are offered again under the search box: the file's own first, then recent ones from other files. Never in private windows." |
*
* @param {Remembersearchesdescription2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const remembersearchesdescription2 = /** @type {((inputs?: Remembersearchesdescription2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Remembersearchesdescription2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.remembersearchesdescription2(inputs)
	return __en.remembersearchesdescription2(inputs)
});
export { remembersearchesdescription2 as "rememberSearchesDescription" }
/**
* | output |
* | --- |
* | "Turn Remember searches on to keep searches" |
*
* @param {Remembersearchesoff2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const remembersearchesoff2 = /** @type {((inputs?: Remembersearchesoff2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Remembersearchesoff2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.remembersearchesoff2(inputs)
	return __en.remembersearchesoff2(inputs)
});
export { remembersearchesoff2 as "rememberSearchesOff" }
/**
* | output |
* | --- |
* | "Remove from group" |
*
* @param {Removefromgroup2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const removefromgroup2 = /** @type {((inputs?: Removefromgroup2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Removefromgroup2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.removefromgroup2(inputs)
	return __en.removefromgroup2(inputs)
});
export { removefromgroup2 as "removeFromGroup" }
/**
* | output |
* | --- |
* | "Remove from this file's history" |
*
* @param {Removeownsearch2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const removeownsearch2 = /** @type {((inputs?: Removeownsearch2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Removeownsearch2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.removeownsearch2(inputs)
	return __en.removeownsearch2(inputs)
});
export { removeownsearch2 as "removeOwnSearch" }
/**
* | output |
* | --- |
* | "Remove from the history of every file" |
*
* @param {Removesearcheverywhere2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const removesearcheverywhere2 = /** @type {((inputs?: Removesearcheverywhere2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Removesearcheverywhere2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.removesearcheverywhere2(inputs)
	return __en.removesearcheverywhere2(inputs)
});
export { removesearcheverywhere2 as "removeSearchEverywhere" }
/**
* | output |
* | --- |
* | "Remove {site}" |
*
* @param {Removesite1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const removesite1 = /** @type {((inputs: Removesite1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Removesite1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.removesite1(inputs)
	return __en.removesite1(inputs)
});
export { removesite1 as "removeSite" }
/**
* | output |
* | --- |
* | "Rename group" |
*
* @param {Renamegroup1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const renamegroup1 = /** @type {((inputs?: Renamegroup1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Renamegroup1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.renamegroup1(inputs)
	return __en.renamegroup1(inputs)
});
export { renamegroup1 as "renameGroup" }
/**
* | output |
* | --- |
* | "Rename" |
*
* @param {Renametab1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const renametab1 = /** @type {((inputs?: Renametab1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Renametab1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.renametab1(inputs)
	return __en.renametab1(inputs)
});
export { renametab1 as "renameTab" }
/**
* | output |
* | --- |
* | "Reset to defaults" |
*
* @param {Resetdefaults1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const resetdefaults1 = /** @type {((inputs?: Resetdefaults1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Resetdefaults1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.resetdefaults1(inputs)
	return __en.resetdefaults1(inputs)
});
export { resetdefaults1 as "resetDefaults" }
/**
* | output |
* | --- |
* | "The response from {date}. It is not requested again, and is gone when this page closes." |
*
* @param {Responsenote1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const responsenote1 = /** @type {((inputs: Responsenote1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Responsenote1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.responsenote1(inputs)
	return __en.responsenote1(inputs)
});
export { responsenote1 as "responseNote" }
/**
* | output |
* | --- |
* | "Its text is rebuilt from what the browser read, so quotes and character references can differ from what was sent." |
*
* @param {Responserebuiltnote2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const responserebuiltnote2 = /** @type {((inputs?: Responserebuiltnote2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Responserebuiltnote2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.responserebuiltnote2(inputs)
	return __en.responserebuiltnote2(inputs)
});
export { responserebuiltnote2 as "responseRebuiltNote" }
/**
* | output |
* | --- |
* | "Save" |
*
* @param {Saveattachment1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const saveattachment1 = /** @type {((inputs?: Saveattachment1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Saveattachment1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.saveattachment1(inputs)
	return __en.saveattachment1(inputs)
});
export { saveattachment1 as "saveAttachment" }
/**
* | output |
* | --- |
* | "Save the attachment as {fileName}" |
*
* @param {Saveattachmenttitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const saveattachmenttitle2 = /** @type {((inputs: Saveattachmenttitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Saveattachmenttitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.saveattachmenttitle2(inputs)
	return __en.saveattachmenttitle2(inputs)
});
export { saveattachmenttitle2 as "saveAttachmentTitle" }
/**
* | output |
* | --- |
* | "Saved" |
*
* @param {SavedInputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
export const saved = /** @type {((inputs?: SavedInputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<SavedInputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.saved(inputs)
	return __en.saved(inputs)
});
/**
* | output |
* | --- |
* | "Saved automatically" |
*
* @param {Savedautomatically1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const savedautomatically1 = /** @type {((inputs?: Savedautomatically1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Savedautomatically1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.savedautomatically1(inputs)
	return __en.savedautomatically1(inputs)
});
export { savedautomatically1 as "savedAutomatically" }
/**
* | output |
* | --- |
* | "Search history" |
*
* @param {Searchhistory1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const searchhistory1 = /** @type {((inputs?: Searchhistory1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Searchhistory1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.searchhistory1(inputs)
	return __en.searchhistory1(inputs)
});
export { searchhistory1 as "searchHistory" }
/**
* | output |
* | --- |
* | "Search, or go to a path" |
*
* @param {Searchlabel1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const searchlabel1 = /** @type {((inputs?: Searchlabel1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Searchlabel1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.searchlabel1(inputs)
	return __en.searchlabel1(inputs)
});
export { searchlabel1 as "searchLabel" }
/**
* | output |
* | --- |
* | "Line {line}" |
*
* @param {Searchmarktitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const searchmarktitle2 = /** @type {((inputs: Searchmarktitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Searchmarktitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.searchmarktitle2(inputs)
	return __en.searchmarktitle2(inputs)
});
export { searchmarktitle2 as "searchMarkTitle" }
/**
* | pathKind | output |
* | --- | --- |
* | "xpath" | "Search or /path" |
* | * | "Search or $.path" |
*
* @param {Searchplaceholder1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const searchplaceholder1 = /** @type {((inputs: Searchplaceholder1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Searchplaceholder1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.searchplaceholder1(inputs)
	return __en.searchplaceholder1(inputs)
});
export { searchplaceholder1 as "searchPlaceholder" }
/**
* | output |
* | --- |
* | "Find text as it is shown, also in folded parts (Ctrl+F · Enter: search, then next · Shift+Enter: previous · Alt+C, Alt+W, Alt+R: switch the options). Paste a..." |
*
* @param {Searchtitle1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const searchtitle1 = /** @type {((inputs: Searchtitle1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Searchtitle1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.searchtitle1(inputs)
	return __en.searchtitle1(inputs)
});
export { searchtitle1 as "searchTitle" }
/**
* | output |
* | --- |
* | "Searches kept per file" |
*
* @param {Searchesperfile2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const searchesperfile2 = /** @type {((inputs?: Searchesperfile2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Searchesperfile2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.searchesperfile2(inputs)
	return __en.searchesperfile2(inputs)
});
export { searchesperfile2 as "searchesPerFile" }
/**
* | output |
* | --- |
* | "Each file keeps its newest searches. Older ones are dropped." |
*
* @param {Searchesperfiledescription3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const searchesperfiledescription3 = /** @type {((inputs?: Searchesperfiledescription3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Searchesperfiledescription3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.searchesperfiledescription3(inputs)
	return __en.searchesperfiledescription3(inputs)
});
export { searchesperfiledescription3 as "searchesPerFileDescription" }
/**
* | searchesPlural | filesPlural | output |
* | --- | --- | --- |
* | "one" | "one" | "{searches} search in {files} file is stored." |
* | * | "one" | "{searches} searches in {files} file are stored." |
* | * | * | "{searches} searches in {files} files are stored." |
*
* @param {Searchesstored1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const searchesstored1 = /** @type {((inputs: Searchesstored1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Searchesstored1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.searchesstored1(inputs)
	return __en.searchesstored1(inputs)
});
export { searchesstored1 as "searchesStored" }
/**
* | kind | output |
* | --- | --- |
* | "element" | "Select this element" |
* | "entry" | "Select this entry" |
* | * | "Select this value" |
*
* @param {Selectcrumb1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const selectcrumb1 = /** @type {((inputs: Selectcrumb1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Selectcrumb1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.selectcrumb1(inputs)
	return __en.selectcrumb1(inputs)
});
export { selectcrumb1 as "selectCrumb" }
/**
* | output |
* | --- |
* | "{title}. Click a line to select one first." |
*
* @param {Selectfirst1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const selectfirst1 = /** @type {((inputs: Selectfirst1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Selectfirst1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.selectfirst1(inputs)
	return __en.selectfirst1(inputs)
});
export { selectfirst1 as "selectFirst" }
/**
* | output |
* | --- |
* | "Code Language Beautifier settings" |
*
* @param {Settingspagetitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const settingspagetitle2 = /** @type {((inputs?: Settingspagetitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settingspagetitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.settingspagetitle2(inputs)
	return __en.settingspagetitle2(inputs)
});
export { settingspagetitle2 as "settingsPageTitle" }
/**
* | output |
* | --- |
* | "Settings" |
*
* @param {Settingstitle1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const settingstitle1 = /** @type {((inputs?: Settingstitle1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Settingstitle1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.settingstitle1(inputs)
	return __en.settingstitle1(inputs)
});
export { settingstitle1 as "settingsTitle" }
/**
* | output |
* | --- |
* | "Shorten values longer than" |
*
* @param {Shortenvalues1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const shortenvalues1 = /** @type {((inputs?: Shortenvalues1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Shortenvalues1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.shortenvalues1(inputs)
	return __en.shortenvalues1(inputs)
});
export { shortenvalues1 as "shortenValues" }
/**
* | output |
* | --- |
* | "Longer values show their start and a badge that shows the rest. Copy always copies the whole value." |
*
* @param {Shortenvaluesdescription2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const shortenvaluesdescription2 = /** @type {((inputs?: Shortenvaluesdescription2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Shortenvaluesdescription2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.shortenvaluesdescription2(inputs)
	return __en.shortenvaluesdescription2(inputs)
});
export { shortenvaluesdescription2 as "shortenValuesDescription" }
/**
* | output |
* | --- |
* | "Shorten values longer than this many characters" |
*
* @param {Shortenvalueslabel2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const shortenvalueslabel2 = /** @type {((inputs?: Shortenvalueslabel2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Shortenvalueslabel2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.shortenvalueslabel2(inputs)
	return __en.shortenvalueslabel2(inputs)
});
export { shortenvalueslabel2 as "shortenValuesLabel" }
/**
* | output |
* | --- |
* | "Show the file as it is now" |
*
* @param {Showfilenow2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const showfilenow2 = /** @type {((inputs?: Showfilenow2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Showfilenow2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.showfilenow2(inputs)
	return __en.showfilenow2(inputs)
});
export { showfilenow2 as "showFileNow" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "Show the hidden character" |
* | * | "Show the {count} hidden characters" |
*
* @param {Showhidden1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const showhidden1 = /** @type {((inputs: Showhidden1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Showhidden1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.showhidden1(inputs)
	return __en.showhidden1(inputs)
});
export { showhidden1 as "showHidden" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "Show the remaining character" |
* | * | "Show the remaining {count} characters" |
*
* @param {Showremaining1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const showremaining1 = /** @type {((inputs: Showremaining1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Showremaining1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.showremaining1(inputs)
	return __en.showremaining1(inputs)
});
export { showremaining1 as "showRemaining" }
/**
* | output |
* | --- |
* | "Show its tab" |
*
* @param {Showtab1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const showtab1 = /** @type {((inputs?: Showtab1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Showtab1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.showtab1(inputs)
	return __en.showtab1(inputs)
});
export { showtab1 as "showTab" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "Show 1 unchanged line" |
* | * | "Show {count} unchanged lines" |
*
* @param {Showunchangedlines2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const showunchangedlines2 = /** @type {((inputs: Showunchangedlines2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Showunchangedlines2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.showunchangedlines2(inputs)
	return __en.showunchangedlines2(inputs)
});
export { showunchangedlines2 as "showUnchangedLines" }
/**
* | output |
* | --- |
* | "Shows a stored copy" |
*
* @param {Showsstoredcopy2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const showsstoredcopy2 = /** @type {((inputs?: Showsstoredcopy2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Showsstoredcopy2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.showsstoredcopy2(inputs)
	return __en.showsstoredcopy2(inputs)
});
export { showsstoredcopy2 as "showsStoredCopy" }
/**
* | output |
* | --- |
* | "Not allowed" |
*
* @param {Sitenotallowed2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sitenotallowed2 = /** @type {((inputs?: Sitenotallowed2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sitenotallowed2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sitenotallowed2(inputs)
	return __en.sitenotallowed2(inputs)
});
export { sitenotallowed2 as "siteNotAllowed" }
/**
* | output |
* | --- |
* | "Type the name of a site, such as api.example.com" |
*
* @param {Sitenotreadable2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sitenotreadable2 = /** @type {((inputs?: Sitenotreadable2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sitenotreadable2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sitenotreadable2(inputs)
	return __en.sitenotreadable2(inputs)
});
export { sitenotreadable2 as "siteNotReadable" }
/**
* | output |
* | --- |
* | "Site to allow" |
*
* @param {Sitetoallow2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sitetoallow2 = /** @type {((inputs?: Sitetoallow2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sitetoallow2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sitetoallow2(inputs)
	return __en.sitetoallow2(inputs)
});
export { sitetoallow2 as "siteToAllow" }
/**
* | output |
* | --- |
* | "{size} KB" |
*
* @param {Sizekilobytes1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sizekilobytes1 = /** @type {((inputs: Sizekilobytes1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sizekilobytes1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sizekilobytes1(inputs)
	return __en.sizekilobytes1(inputs)
});
export { sizekilobytes1 as "sizeKilobytes" }
/**
* | output |
* | --- |
* | "{size} MB" |
*
* @param {Sizemegabytes1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sizemegabytes1 = /** @type {((inputs: Sizemegabytes1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sizemegabytes1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sizemegabytes1(inputs)
	return __en.sizemegabytes1(inputs)
});
export { sizemegabytes1 as "sizeMegabytes" }
/**
* | output |
* | --- |
* | "This response could not be opened in tabs. Those above about 10 MB are too large." |
*
* @param {Snapshotfailed1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const snapshotfailed1 = /** @type {((inputs?: Snapshotfailed1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Snapshotfailed1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.snapshotfailed1(inputs)
	return __en.snapshotfailed1(inputs)
});
export { snapshotfailed1 as "snapshotFailed" }
/**
* | output |
* | --- |
* | "Rebuilt from what the browser parsed: quoting and entities may differ slightly from the file" |
*
* @param {Sourcerebuilt1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sourcerebuilt1 = /** @type {((inputs?: Sourcerebuilt1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sourcerebuilt1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sourcerebuilt1(inputs)
	return __en.sourcerebuilt1(inputs)
});
export { sourcerebuilt1 as "sourceRebuilt" }
/**
* | output |
* | --- |
* | "Changed lines" |
*
* @param {Stampchangedlines2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const stampchangedlines2 = /** @type {((inputs?: Stampchangedlines2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Stampchangedlines2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.stampchangedlines2(inputs)
	return __en.stampchangedlines2(inputs)
});
export { stampchangedlines2 as "stampChangedLines" }
/**
* | output |
* | --- |
* | "Changes" |
*
* @param {Stampchanges1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const stampchanges1 = /** @type {((inputs?: Stampchanges1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Stampchanges1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.stampchanges1(inputs)
	return __en.stampchanges1(inputs)
});
export { stampchanges1 as "stampChanges" }
/**
* | kind | output |
* | --- | --- |
* | "element" | "Elements" |
* | "entry" | "Entries" |
* | * | "Values" |
*
* @param {Stampcount1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const stampcount1 = /** @type {((inputs: Stampcount1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Stampcount1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.stampcount1(inputs)
	return __en.stampcount1(inputs)
});
export { stampcount1 as "stampCount" }
/**
* | output |
* | --- |
* | "Depth" |
*
* @param {Stampdepth1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const stampdepth1 = /** @type {((inputs?: Stampdepth1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Stampdepth1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.stampdepth1(inputs)
	return __en.stampdepth1(inputs)
});
export { stampdepth1 as "stampDepth" }
/**
* | output |
* | --- |
* | "File" |
*
* @param {Stampfile1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const stampfile1 = /** @type {((inputs?: Stampfile1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Stampfile1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.stampfile1(inputs)
	return __en.stampfile1(inputs)
});
export { stampfile1 as "stampFile" }
/**
* | output |
* | --- |
* | "Files" |
*
* @param {Stampfiles1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const stampfiles1 = /** @type {((inputs?: Stampfiles1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Stampfiles1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.stampfiles1(inputs)
	return __en.stampfiles1(inputs)
});
export { stampfiles1 as "stampFiles" }
/**
* | output |
* | --- |
* | "Sums" |
*
* @param {Stampsums1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const stampsums1 = /** @type {((inputs?: Stampsums1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Stampsums1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.stampsums1(inputs)
	return __en.stampsums1(inputs)
});
export { stampsums1 as "stampSums" }
/**
* | output |
* | --- |
* | "Version" |
*
* @param {Stampversion1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const stampversion1 = /** @type {((inputs?: Stampversion1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Stampversion1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.stampversion1(inputs)
	return __en.stampversion1(inputs)
});
export { stampversion1 as "stampVersion" }
/**
* | output |
* | --- |
* | "Hover a line to see where it sits · click a line to select it · Alt+click an arrow to fold everything inside" |
*
* @param {Statushint1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const statushint1 = /** @type {((inputs?: Statushint1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Statushint1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.statushint1(inputs)
	return __en.statushint1(inputs)
});
export { statushint1 as "statusHint" }
/**
* | output |
* | --- |
* | "Stored copies" |
*
* @param {Storedcopies1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const storedcopies1 = /** @type {((inputs?: Storedcopies1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Storedcopies1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.storedcopies1(inputs)
	return __en.storedcopies1(inputs)
});
export { storedcopies1 as "storedCopies" }
/**
* | output |
* | --- |
* | "Stored log" |
*
* @param {Storedlog1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const storedlog1 = /** @type {((inputs?: Storedlog1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Storedlog1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.storedlog1(inputs)
	return __en.storedlog1(inputs)
});
export { storedlog1 as "storedLog" }
/**
* | output |
* | --- |
* | "{name} is missing, calculated {calculated}" |
*
* @param {Summissing1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const summissing1 = /** @type {((inputs: Summissing1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Summissing1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.summissing1(inputs)
	return __en.summissing1(inputs)
});
export { summissing1 as "sumMissing" }
/**
* | output |
* | --- |
* | "{name} is {value}, calculated {calculated}" |
*
* @param {Sumwrong1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumwrong1 = /** @type {((inputs: Sumwrong1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumwrong1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumwrong1(inputs)
	return __en.sumwrong1(inputs)
});
export { sumwrong1 as "sumWrong" }
/**
* | output |
* | --- |
* | "Checks the sums only. This is not a full validation." |
*
* @param {Sumshint1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumshint1 = /** @type {((inputs?: Sumshint1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumshint1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumshint1(inputs)
	return __en.sumshint1(inputs)
});
export { sumshint1 as "sumsHint" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "{count} line amount differs from quantity times price. EN 16931 allows this." |
* | * | "{count} line amounts differ from quantity times price. EN 16931 allows this." |
*
* @param {Sumslines1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumslines1 = /** @type {((inputs: Sumslines1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumslines1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumslines1(inputs)
	return __en.sumslines1(inputs)
});
export { sumslines1 as "sumsLines" }
/**
* | output |
* | --- |
* | "Show {count} more" |
*
* @param {Sumsmore1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumsmore1 = /** @type {((inputs: Sumsmore1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumsmore1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumsmore1(inputs)
	return __en.sumsmore1(inputs)
});
export { sumsmore1 as "sumsMore" }
/**
* | output |
* | --- |
* | "Not checked" |
*
* @param {Sumsnotchecked2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumsnotchecked2 = /** @type {((inputs?: Sumsnotchecked2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumsnotchecked2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumsnotchecked2(inputs)
	return __en.sumsnotchecked2(inputs)
});
export { sumsnotchecked2 as "sumsNotChecked" }
/**
* | output |
* | --- |
* | "Add up" |
*
* @param {Sumsright1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumsright1 = /** @type {((inputs?: Sumsright1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumsright1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumsright1(inputs)
	return __en.sumsright1(inputs)
});
export { sumsright1 as "sumsRight" }
/**
* | output |
* | --- |
* | "Not checked: the total of the charges and the taxable amounts, because there are separate logistics charges." |
*
* @param {Sumsskippedlogistics2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumsskippedlogistics2 = /** @type {((inputs?: Sumsskippedlogistics2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumsskippedlogistics2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumsskippedlogistics2(inputs)
	return __en.sumsskippedlogistics2(inputs)
});
export { sumsskippedlogistics2 as "sumsSkippedLogistics" }
/**
* | output |
* | --- |
* | "Not checked: the amount due, because the MINIMUM profile leaves out what was already paid." |
*
* @param {Sumsskippedminimum2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumsskippedminimum2 = /** @type {((inputs?: Sumsskippedminimum2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumsskippedminimum2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumsskippedminimum2(inputs)
	return __en.sumsskippedminimum2(inputs)
});
export { sumsskippedminimum2 as "sumsSkippedMinimum" }
/**
* | output |
* | --- |
* | "Not checked: the lines, their total and the taxable amounts, because the invoice has no lines." |
*
* @param {Sumsskippednolines3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumsskippednolines3 = /** @type {((inputs?: Sumsskippednolines3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumsskippednolines3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumsskippednolines3(inputs)
	return __en.sumsskippednolines3(inputs)
});
export { sumsskippednolines3 as "sumsSkippedNoLines" }
/**
* | output |
* | --- |
* | "Not checked: sums with {value}, which is not a number." |
*
* @param {Sumsskippednumber2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumsskippednumber2 = /** @type {((inputs: Sumsskippednumber2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumsskippednumber2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumsskippednumber2(inputs)
	return __en.sumsskippednumber2(inputs)
});
export { sumsskippednumber2 as "sumsSkippedNumber" }
/**
* | output |
* | --- |
* | "Not checked: the invoice doesn't say that it follows EN 16931:2017." |
*
* @param {Sumsskippedspecification2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumsskippedspecification2 = /** @type {((inputs?: Sumsskippedspecification2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumsskippedspecification2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumsskippedspecification2(inputs)
	return __en.sumsskippedspecification2(inputs)
});
export { sumsskippedspecification2 as "sumsSkippedSpecification" }
/**
* | output |
* | --- |
* | "Not checked: the lines, their total and the taxable amounts, because some lines have lines of their own." |
*
* @param {Sumsskippedsublines3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumsskippedsublines3 = /** @type {((inputs?: Sumsskippedsublines3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumsskippedsublines3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumsskippedsublines3(inputs)
	return __en.sumsskippedsublines3(inputs)
});
export { sumsskippedsublines3 as "sumsSkippedSubLines" }
/**
* | output |
* | --- |
* | "Not checked: the amount due, because there are payments of a third party." |
*
* @param {Sumsskippedthirdparty3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumsskippedthirdparty3 = /** @type {((inputs?: Sumsskippedthirdparty3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumsskippedthirdparty3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumsskippedthirdparty3(inputs)
	return __en.sumsskippedthirdparty3(inputs)
});
export { sumsskippedthirdparty3 as "sumsSkippedThirdParty" }
/**
* | output |
* | --- |
* | "These sums don't add up" |
*
* @param {Sumstitle1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumstitle1 = /** @type {((inputs?: Sumstitle1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumstitle1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumstitle1(inputs)
	return __en.sumstitle1(inputs)
});
export { sumstitle1 as "sumsTitle" }
/**
* | output |
* | --- |
* | "{count} wrong" |
*
* @param {Sumswrong1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const sumswrong1 = /** @type {((inputs: Sumswrong1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Sumswrong1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.sumswrong1(inputs)
	return __en.sumswrong1(inputs)
});
export { sumswrong1 as "sumsWrong" }
/**
* | output |
* | --- |
* | "Swap sides" |
*
* @param {Swapsides1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const swapsides1 = /** @type {((inputs?: Swapsides1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Swapsides1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.swapsides1(inputs)
	return __en.swapsides1(inputs)
});
export { swapsides1 as "swapSides" }
/**
* | output |
* | --- |
* | "{label} (Alt+{key})" |
*
* @param {Switchtitle1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const switchtitle1 = /** @type {((inputs: Switchtitle1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Switchtitle1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.switchtitle1(inputs)
	return __en.switchtitle1(inputs)
});
export { switchtitle1 as "switchTitle" }
/**
* | output |
* | --- |
* | "More for this tab (Shift+F10)" |
*
* @param {Tabmenu1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const tabmenu1 = /** @type {((inputs?: Tabmenu1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tabmenu1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.tabmenu1(inputs)
	return __en.tabmenu1(inputs)
});
export { tabmenu1 as "tabMenu" }
/**
* | output |
* | --- |
* | "Open files" |
*
* @param {Tabslabel1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const tabslabel1 = /** @type {((inputs?: Tabslabel1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tabslabel1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.tabslabel1(inputs)
	return __en.tabslabel1(inputs)
});
export { tabslabel1 as "tabsLabel" }
/**
* | output |
* | --- |
* | "Open in tabs as a snapshot, to compare it with another response" |
*
* @param {Takesnapshottitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const takesnapshottitle2 = /** @type {((inputs?: Takesnapshottitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Takesnapshottitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.takesnapshottitle2(inputs)
	return __en.takesnapshottitle2(inputs)
});
export { takesnapshottitle2 as "takeSnapshotTitle" }
/**
* | output |
* | --- |
* | "Theme" |
*
* @param {ThemeInputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
export const theme = /** @type {((inputs?: ThemeInputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<ThemeInputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.theme(inputs)
	return __en.theme(inputs)
});
/**
* | output |
* | --- |
* | "Dark" |
*
* @param {Themedark1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const themedark1 = /** @type {((inputs?: Themedark1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Themedark1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.themedark1(inputs)
	return __en.themedark1(inputs)
});
export { themedark1 as "themeDark" }
/**
* | output |
* | --- |
* | "System follows the light or dark setting of the browser and the system." |
*
* @param {Themedescription1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const themedescription1 = /** @type {((inputs?: Themedescription1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Themedescription1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.themedescription1(inputs)
	return __en.themedescription1(inputs)
});
export { themedescription1 as "themeDescription" }
/**
* | output |
* | --- |
* | "Light" |
*
* @param {Themelight1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const themelight1 = /** @type {((inputs?: Themelight1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Themelight1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.themelight1(inputs)
	return __en.themelight1(inputs)
});
export { themelight1 as "themeLight" }
/**
* | output |
* | --- |
* | "System" |
*
* @param {Themesystem1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const themesystem1 = /** @type {((inputs?: Themesystem1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Themesystem1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.themesystem1(inputs)
	return __en.themesystem1(inputs)
});
export { themesystem1 as "themeSystem" }
/**
* | output |
* | --- |
* | "Try again" |
*
* @param {Tryagain1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const tryagain1 = /** @type {((inputs?: Tryagain1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Tryagain1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.tryagain1(inputs)
	return __en.tryagain1(inputs)
});
export { tryagain1 as "tryAgain" }
/**
* | countPlural | output |
* | --- | --- |
* | "one" | "Unfold the top level only" |
* | * | "Unfold the top {count} levels" |
*
* @param {Unfoldlevels1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const unfoldlevels1 = /** @type {((inputs: Unfoldlevels1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Unfoldlevels1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.unfoldlevels1(inputs)
	return __en.unfoldlevels1(inputs)
});
export { unfoldlevels1 as "unfoldLevels" }
/**
* | output |
* | --- |
* | "Unfold when a file opens" |
*
* @param {Unfoldonopen2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const unfoldonopen2 = /** @type {((inputs?: Unfoldonopen2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Unfoldonopen2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.unfoldonopen2(inputs)
	return __en.unfoldonopen2(inputs)
});
export { unfoldonopen2 as "unfoldOnOpen" }
/**
* | output |
* | --- |
* | "Auto unfolds as many levels as fit in about 3,000 lines. All unfolds everything and draws far parts in the background." |
*
* @param {Unfoldonopendescription3Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const unfoldonopendescription3 = /** @type {((inputs?: Unfoldonopendescription3Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Unfoldonopendescription3Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.unfoldonopendescription3(inputs)
	return __en.unfoldonopendescription3(inputs)
});
export { unfoldonopendescription3 as "unfoldOnOpenDescription" }
/**
* | output |
* | --- |
* | "Ungroup" |
*
* @param {UngroupInputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
export const ungroup = /** @type {((inputs?: UngroupInputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<UngroupInputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.ungroup(inputs)
	return __en.ungroup(inputs)
});
/**
* | output |
* | --- |
* | "characters" |
*
* @param {Unitcharacters1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const unitcharacters1 = /** @type {((inputs?: Unitcharacters1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Unitcharacters1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.unitcharacters1(inputs)
	return __en.unitcharacters1(inputs)
});
export { unitcharacters1 as "unitCharacters" }
/**
* | output |
* | --- |
* | "searches" |
*
* @param {Unitsearches1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const unitsearches1 = /** @type {((inputs?: Unitsearches1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Unitsearches1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.unitsearches1(inputs)
	return __en.unitsearches1(inputs)
});
export { unitsearches1 as "unitSearches" }
/**
* | output |
* | --- |
* | "Unpin group" |
*
* @param {Unpingroup1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const unpingroup1 = /** @type {((inputs?: Unpingroup1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Unpingroup1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.unpingroup1(inputs)
	return __en.unpingroup1(inputs)
});
export { unpingroup1 as "unpinGroup" }
/**
* | output |
* | --- |
* | "Unpin" |
*
* @param {Unpintab1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const unpintab1 = /** @type {((inputs?: Unpintab1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Unpintab1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.unpintab1(inputs)
	return __en.unpintab1(inputs)
});
export { unpintab1 as "unpinTab" }
/**
* | output |
* | --- |
* | "Use regular expression" |
*
* @param {Useregex1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const useregex1 = /** @type {((inputs?: Useregex1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Useregex1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.useregex1(inputs)
	return __en.useregex1(inputs)
});
export { useregex1 as "useRegex" }
/**
* | output |
* | --- |
* | "Formatted" |
*
* @param {Viewformatted1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const viewformatted1 = /** @type {((inputs?: Viewformatted1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Viewformatted1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.viewformatted1(inputs)
	return __en.viewformatted1(inputs)
});
export { viewformatted1 as "viewFormatted" }
/**
* | output |
* | --- |
* | "Highlighted, indented and foldable" |
*
* @param {Viewformattedtitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const viewformattedtitle2 = /** @type {((inputs?: Viewformattedtitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Viewformattedtitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.viewformattedtitle2(inputs)
	return __en.viewformattedtitle2(inputs)
});
export { viewformattedtitle2 as "viewFormattedTitle" }
/**
* | output |
* | --- |
* | "Source" |
*
* @param {Viewsource1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const viewsource1 = /** @type {((inputs?: Viewsource1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Viewsource1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.viewsource1(inputs)
	return __en.viewsource1(inputs)
});
export { viewsource1 as "viewSource" }
/**
* | output |
* | --- |
* | "The file as the browser read it, unformatted" |
*
* @param {Viewsourcetitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const viewsourcetitle2 = /** @type {((inputs?: Viewsourcetitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Viewsourcetitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.viewsourcetitle2(inputs)
	return __en.viewsourcetitle2(inputs)
});
export { viewsourcetitle2 as "viewSourceTitle" }
/**
* | output |
* | --- |
* | "View" |
*
* @param {Viewswitch1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const viewswitch1 = /** @type {((inputs?: Viewswitch1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Viewswitch1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.viewswitch1(inputs)
	return __en.viewswitch1(inputs)
});
export { viewswitch1 as "viewSwitch" }
/**
* | wasRegex | output |
* | --- | --- |
* | "true" | "repeats the character before it. For any text, try" |
* | * | "only finds a star. For any text, try" |
*
* @param {Wildcardnote1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const wildcardnote1 = /** @type {((inputs: Wildcardnote1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Wildcardnote1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.wildcardnote1(inputs)
	return __en.wildcardnote1(inputs)
});
export { wildcardnote1 as "wildcardNote" }
/**
* | output |
* | --- |
* | "Search for {pattern} as a regular expression" |
*
* @param {Wildcardtitle1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const wildcardtitle1 = /** @type {((inputs: Wildcardtitle1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Wildcardtitle1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.wildcardtitle1(inputs)
	return __en.wildcardtitle1(inputs)
});
export { wildcardtitle1 as "wildcardTitle" }
/**
* | output |
* | --- |
* | "Only one page of tabs can be open at a time, so changes in one never overwrite the other." |
*
* @param {Workspaceelsewherehint2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const workspaceelsewherehint2 = /** @type {((inputs?: Workspaceelsewherehint2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Workspaceelsewherehint2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.workspaceelsewherehint2(inputs)
	return __en.workspaceelsewherehint2(inputs)
});
export { workspaceelsewherehint2 as "workspaceElsewhereHint" }
/**
* | output |
* | --- |
* | "The tabs are open in another browser tab" |
*
* @param {Workspaceelsewheretitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const workspaceelsewheretitle2 = /** @type {((inputs?: Workspaceelsewheretitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Workspaceelsewheretitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.workspaceelsewheretitle2(inputs)
	return __en.workspaceelsewheretitle2(inputs)
});
export { workspaceelsewheretitle2 as "workspaceElsewhereTitle" }
/**
* | output |
* | --- |
* | "Open XML, YAML, JSON or ZUGFeRD PDF files with the + button, or drop them here." |
*
* @param {Workspaceemptyhint2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const workspaceemptyhint2 = /** @type {((inputs?: Workspaceemptyhint2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Workspaceemptyhint2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.workspaceemptyhint2(inputs)
	return __en.workspaceemptyhint2(inputs)
});
export { workspaceemptyhint2 as "workspaceEmptyHint" }
/**
* | output |
* | --- |
* | "No files open" |
*
* @param {Workspaceemptytitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const workspaceemptytitle2 = /** @type {((inputs?: Workspaceemptytitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Workspaceemptytitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.workspaceemptytitle2(inputs)
	return __en.workspaceemptytitle2(inputs)
});
export { workspaceemptytitle2 as "workspaceEmptyTitle" }
/**
* | output |
* | --- |
* | "Tabs · Code Language Beautifier" |
*
* @param {Workspacetitle1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const workspacetitle1 = /** @type {((inputs?: Workspacetitle1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Workspacetitle1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.workspacetitle1(inputs)
	return __en.workspacetitle1(inputs)
});
export { workspacetitle1 as "workspaceTitle" }
/**
* | output |
* | --- |
* | "Whether long lines wrap when a file opens. The Wrap button in a file switches it for that file only, until it is reloaded." |
*
* @param {Wrapdescription1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const wrapdescription1 = /** @type {((inputs?: Wrapdescription1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Wrapdescription1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.wrapdescription1(inputs)
	return __en.wrapdescription1(inputs)
});
export { wrapdescription1 as "wrapDescription" }
/**
* | output |
* | --- |
* | "Wrap long lines" |
*
* @param {Wraplines1Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const wraplines1 = /** @type {((inputs?: Wraplines1Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Wraplines1Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.wraplines1(inputs)
	return __en.wraplines1(inputs)
});
export { wraplines1 as "wrapLines" }
/**
* | output |
* | --- |
* | "Wrap long lines in this file. Whether files open wrapped is set on the settings page." |
*
* @param {Wraplinestitle2Inputs} inputs
* @param {{ locale?: "en" | "de" }} options
* @returns {LocalizedString}
*/
const wraplinestitle2 = /** @type {((inputs?: Wraplinestitle2Inputs, options?: { locale?: "en" | "de" }) => LocalizedString) & import('../runtime.js').MessageMetadata<Wraplinestitle2Inputs, { locale?: "en" | "de" }, {}>} */ ((inputs = {}, options = {}) => {
	const locale = experimentalStaticLocale ?? options.locale ?? getLocale()
	if (locale === "de") return __de.wraplinestitle2(inputs)
	return __en.wraplinestitle2(inputs)
});
export { wraplinestitle2 as "wrapLinesTitle" }