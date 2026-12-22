Bypass Redirects
================

Some web pages send you through an intermediary page before the page you
actually want. Bypass Redirects finds the final URL inside the intermediary URL
and takes you straight there. For example, this link goes directly to
mozilla.org:

 - https://www.google.com/chrome/?or-maybe-rather-firefox=https%3A%2F%2Fwww.mozilla.org/

It is a fork of [Skip Redirect](https://github.com/sblask/webextension-skip-redirect)
by Sebastian Blask that brings the extension back to Chrome. The Firefox version
is still available as
[Skip Redirect](https://addons.mozilla.org/en-US/firefox/addon/skip-redirect/).

Usage
-----

Click the toolbar icon to open the options. There are three modes:

| Mode                | What is skipped                                        |
|---------------------|--------------------------------------------------------|
| Off                 | Nothing                                                |
| No-skip-urls-list   | Everything except URLs matching the list (the default) |
| Skip-urls-list      | Only URLs matching the list                            |

Each mode has its own list with one regular expression per line. Expressions
ignore case and are checked against the whole URL, not just the domain.

If a site misbehaves, for example because a login fails, add it to the
no-skip-urls-list. If that happens too often, switch to the skip-urls-list and
add only the sites you want.

Some URLs contain several other URLs:

`www.example.com/skip-me?first=www.want-this.com&second=www.not-this.com`

The extension cannot know which one is right. Parameters in the
no-skip-parameters-list are ignored, so adding `second` makes it go to the URL in
`first`.

The context menus copy the target URL of a link, or the last URL that was
skipped.

Differences in Chrome
---------------------

Chrome does not let normally installed extensions stop a request before it is
sent. Bypass Redirects notices the request and immediately sends the tab to the
final URL instead. This means:

 - The intermediary site may still receive the request, so do not rely on the
   extension to prevent tracking by it.
 - If the intermediary page responds very quickly, it may appear briefly or end up
   in the tab's history. Going back to it from the final page does not skip it
   again, so the back button keeps working.

The Firefox build blocks the request, so neither applies there.

Installation
------------

Chrome 157 or later is required. To install from source, you need `jq` and `zip`:

1. Run `./bin/prepare-chrome.sh 0.0.0`.
2. Open `chrome://extensions` and enable *Developer mode*.
3. Click *Load unpacked* and select the `dist-chrome` directory.

Development
-----------

Run `npm install` first.

| Command                   | Purpose                                             |
|---------------------------|-----------------------------------------------------|
| `npm run chrome`          | Build `dist-chrome` and a zip file                  |
| `npm run firefox`         | Build `dist-firefox` and run it in Firefox          |
| `npm test`                | Run unit tests                                      |
| `npm run test:e2e:chrome` | Test in Chrome (downloads Chrome for Testing)       |
| `npm run test:e2e`        | Test in Firefox                                     |
| `npx eslint`              | Check the code style                                |

Both builds share the same code. The build scripts in `bin` create the manifest
for each browser from `manifest.json`. See
[docs/chrome-web-store.md](docs/chrome-web-store.md) for publishing.

Privacy Policy
--------------

This extension does not collect data or send it to the developer or any third
party. URLs are processed on your device. Options are stored in your browser. If
you enable list syncing, your browser syncs the lists using your browser account.
The last skipped URL is kept in memory until the browser is closed, so that it can
be copied.

Feedback
--------

Report bugs and request features on
[GitHub](https://github.com/JmaJeremy/webextension-bypass-redirects/issues). Please
include the URL that is not skipped or should not be skipped.

License
-------

[MIT](LICENSE)
