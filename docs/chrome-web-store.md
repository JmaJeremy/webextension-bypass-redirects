Publishing to the Chrome Web Store
==================================

First release
-------------

The listing has to be created by hand:

1. Run `./bin/prepare-chrome.sh 1.0.0`.
2. Upload `bypass_redirects-1.0.0-chrome.zip` in the
   [developer dashboard](https://chrome.google.com/webstore/devconsole).
3. Fill in the listing and privacy tabs using the texts below.
4. Upload the images from `docs/store-assets`:
   - `store-icon-128.png`: store icon, required
   - `screenshot-1.png`, `screenshot-2.png`: screenshots, at least one is required
     both as a global and as a localized (English) screenshot
   - `promo-440x280.png`: small promo image, optional but recommended
   - `marquee-1400x560.png`: marquee promo image, optional
5. Submit for review.

Later releases
--------------

Add these repository secrets once:

 - `CHROME_EXTENSION_ID`: the ID the store assigned to the extension
 - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`: credentials
   for the Chrome Web Store API

Then run the *Release Chrome* workflow with a higher version number. It uploads to
the store only if *Upload to the Chrome Web Store* is ticked. Without it, the
workflow just builds the zip file.

Listing
-------

**Name:** Bypass Redirects

**Summary:** taken from `extensionDescription` in `_locales`

**Description:**

> Some links send you through an intermediary page before the page you actually
> want. Bypass Redirects finds the final address inside the link and takes you
> straight there.
>
> - Skip redirects everywhere except on sites you list, or only on sites you list
> - Use regular expressions for fine-grained control
> - Copy the target address of a link from the context menu
> - Optionally sync your lists between browsers
> - No data collection
>
> Skipping can interfere with logins and payments. Common addresses of this kind
> are excluded by default, and you can add more in the options.
>
> Please note: Chrome does not let extensions stop a request before it is sent. The
> intermediary site may still receive the request, so this is not a tracking
> blocker.
>
> Bypass Redirects is an open source fork of Skip Redirect by Sebastian Blask.

Privacy tab
-----------

**Single purpose:** Skip intermediary redirect pages by navigating directly to the
final URL contained in the intermediary URL.

**Permission justifications:**

| Permission         | Justification                                                                                   |
|--------------------|-------------------------------------------------------------------------------------------------|
| `alarms`           | Clears the skip notification and toolbar badge after the configured time.                       |
| `clipboardWrite`   | Copies a link's target URL or the last skipped URL when the user picks the context menu item.   |
| `contextMenus`     | Adds the menu items for copying these URLs.                                                     |
| `notifications`    | Tells the user that a redirect was skipped. Can be turned off.                                  |
| `storage`          | Stores options, optionally syncs lists, and keeps the last skipped URL for the session.         |
| `webRequest`       | Observes the URL of main frame navigations to find a final URL inside it. Nothing is blocked.   |
| Host: `<all_urls>` | Intermediary redirect pages can be on any site, so navigations to all sites need to be checked. |

**Remote code:** No, all code is included in the package.

**Data usage:** The extension processes the URLs of visited pages on the device only.
It does not transmit them to the developer or third parties, and does not keep them
except for the last skipped URL, which is held in memory. Check the dashboard's
current definitions before answering whether web history is collected.

**Privacy policy URL:**
https://github.com/JmaJeremy/webextension-bypass-redirects#privacy-policy
