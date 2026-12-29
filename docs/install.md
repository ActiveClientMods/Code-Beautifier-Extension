# Install

The extension is written in TypeScript, so it is built once before the browser can load it. You need [bun](https://bun.sh) 1.3 or later.

```
bun install
bun run build
```

This creates two folders with the same files: `dist` for Edge and Chrome, and `dist-firefox` for Firefox. Only their manifests differ, because Edge and Chrome run the background script as a service worker and Firefox doesn't, and each browser lists the other's way as an error. The manifest for Edge and Chrome also asks for access to local files, which lets the extension move a file to [tabs](usage.md#tabs) sooner (see [Privacy](privacy.md)). The code itself checks what the browser can do instead of asking which browser it is.

## Edge and Chrome

1. Open `edge://extensions` in Edge or `chrome://extensions` in Chrome, and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `dist` folder.
3. Click **Details** on the new extension and turn on **Allow access to file URLs**. Without it, the browser doesn't run extensions on local files.
4. Open any `.xml`, `.yaml`, `.yml` or `.json` file in the browser, by dragging it into a tab or with Ctrl+O.
5. Click the extension's button in the browser's toolbar to open several files in [tabs](usage.md#tabs). At first it may sit in the extensions menu behind the puzzle piece: pin it there to keep it in the toolbar.

After changing the code, run `bun run build` again and click **Reload** on the extensions page. The browser may show a banner about developer-mode extensions. That's expected for extensions you load yourself.

## Firefox

Firefox only keeps extensions that Mozilla has signed. Newer versions also ask before an extension may read local files, as Chromium does: allow **Access local files on your computer** when Firefox asks, or turn it on later on the extension's **Permissions** tab in `about:addons`. Without it, Firefox shows the files as before.

- **To try it:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and choose `dist-firefox/manifest.json`. Firefox removes it again when it closes.
- **To keep it:** sign `release/code-language-beautifier-<version>-firefox.zip` (from `bun run package`, or attached to each [release](https://github.com/ActiveClientMods/Code-Beautifier-Extension/releases)) as an unlisted add-on on [addons.mozilla.org](https://addons.mozilla.org/developers/). Signing is free, the add-on is not listed publicly, and you get an `.xpi` file that installs for good. Firefox Developer Edition and Nightly can also install the zip unsigned once `xpinstall.signatures.required` is `false` in `about:config`.
- **For JSON files and responses:** set `devtools.jsonview.enabled` to `false` in `about:config`. Firefox shows JSON in its own viewer and runs no extensions there. With it off, Firefox shows the plain text and the extension takes over.

## Packages for the stores

`bun run package` packs `dist/` into `release/code-language-beautifier-<version>.zip` for the Chrome Web Store and Edge Add-ons, and `dist-firefox/` into `release/code-language-beautifier-<version>-firefox.zip` for addons.mozilla.org.

## Browser support

| Browser | Support |
| --- | --- |
| Microsoft Edge, Google Chrome | Yes, version 123 or later. Both are tested. |
| Firefox | Yes, version 140 or later, and tested. JSON files need Firefox's own JSON viewer turned off (see [Firefox](#firefox)). Before version 144 Formatted and Source switch without a cross-fade. Files opened in [tabs](usage.md#tabs) last until their page closes. |
| Brave, Vivaldi, Opera and other Chromium browsers | Should work the same way (same extension format, same XML viewer, same file access switch), but they are not tested |
| Zen, LibreWolf and other Firefox browsers | Should work as in Firefox, but they are not tested |
| Safari | No. Safari extensions need an app wrapper built in Xcode and can't run on local files. |

## Troubleshooting

- **Files look as before:** the extension has no access to local files. Turn on **Allow access to file URLs** (Edge and Chrome) or **Access local files on your computer** (Firefox), then reload the tab.
- **JSON looks as before in Firefox:** Firefox's own JSON viewer is on, see [Firefox](#firefox).
- **A tab can't read its file:** turn on **Allow access to file URLs**, then **Try again** in the tab. A file that was moved or deleted can be chosen again with **Choose file…**, and with **Keep copies of files** on the tab shows its stored copy, see [Tabs](usage.md#tabs).
- **YAML files download on Linux:** most distributions register them as `application/yaml`, a type the browser doesn't show, and an extension can't change that. Registering them as plain text for your user makes the browser show them: put the `mime-info` file from the **Show YAML files as text** step in `.github/workflows/ci.yml` into `~/.local/share/mime/packages/` and run `update-mime-database ~/.local/share/mime`. Firefox reads `~/.mime.types` first, so for Firefox add the line `text/plain yaml yml` there.
- **A new browser tab shows for a moment:** with files set to open in [tabs](usage.md#tabs), a file your file manager opens still gets a browser tab of its own first. The browser creates it before any extension hears of it, so no extension can prevent it. Edge and Chrome close it as soon as it is created, which takes a few hundredths of a second. **+** and dropping files on the page of tabs open them with no browser tab at all.
- **A blank page in Edge:** the file starts with an XSLT stylesheet instruction, see the [XML limitations](xml.md#limitations).
- **Updates:** an extension loaded this way never updates by itself. Pull, build and reload it.
