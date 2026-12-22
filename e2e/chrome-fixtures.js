import {createHash} from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";

import {Builder, By, until} from "selenium-webdriver";
import chrome from "selenium-webdriver/chrome.js";

import {DEFAULT_OPTIONS} from "../option-defaults.js";
import {pollStorage, setStorage} from "./fixtures.js";

const EXTENSION_PATH = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../dist-chrome",
);

// Chrome derives the ID of an unpacked extension from its path
const EXTENSION_ID = createHash("sha256")
    .update(EXTENSION_PATH)
    .digest("hex")
    .slice(0, 32)
    .replace(/./g, (digit) => "abcdefghijklmnop"[parseInt(digit, 16)]);
const OPTIONS_URL = `chrome-extension://${EXTENSION_ID}/options/options.html`;

const OPTION_KEYS = Object.keys(DEFAULT_OPTIONS);

// Long enough for the extension to replace the navigation, as it cannot block
// the request in Chrome
const INTERMEDIARY_DELAY = 1000;

export const INTERMEDIARY_HOST = "intermediary.example.com";
export const TARGET_HOST = "target.example.org";

// Branded Chrome ignores --load-extension, so make Selenium download Chrome for
// Testing even if Chrome is installed
process.env.SE_FORCE_BROWSER_DOWNLOAD = "true";

// Ubuntu prevents downloaded browsers from creating their own sandbox, but they
// can use the helper that comes with an installed Chrome
const SANDBOX_HELPER = "/opt/google/chrome/chrome-sandbox";
if (!process.env.CHROME_DEVEL_SANDBOX && fs.existsSync(SANDBOX_HELPER)) {
    process.env.CHROME_DEVEL_SANDBOX = SANDBOX_HELPER;
}

async function startServer() {
    const server = http.createServer((request, response) => {
        const host = request.headers.host.split(":")[0];
        const delay = host === INTERMEDIARY_HOST ? INTERMEDIARY_DELAY : 0;
        setTimeout(() => {
            response.setHeader("Content-Type", "text/html");
            response.end(`<!DOCTYPE html><title>${host}</title><p>${request.method}</p>`);
        }, delay);
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    return server;
}

async function buildDriver() {
    const options = new chrome.Options();
    options.setBrowserVersion("stable");
    options.addArguments(
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
        // make sure that going back requests pages again
        "--disable-features=BackForwardCache",
        "--host-resolver-rules=MAP *.example.com 127.0.0.1, MAP *.example.org 127.0.0.1",
    );
    if (process.env.HEADLESS !== "false") {
        options.addArguments("--headless=new");
    }
    return new Builder().forBrowser("chrome").setChromeOptions(options).build();
}

export async function getBadgeText(driver) {
    return driver.executeAsyncScript(
        `
            const callback = arguments[arguments.length - 1];
            browser.action.getBadgeText({}).then(callback);
        `,
    );
}

// Runs the callback against a freshly launched Chrome with the extension
// installed, its options page open and a web server for pages to visit
export async function withChrome(run) {
    const server = await startServer();
    let driver;
    try {
        driver = await buildDriver();
        await driver.get(OPTIONS_URL);
        await driver.wait(until.elementLocated(By.id("skip-urls-list")), 10000);
        await pollStorage(driver, (stored) => (
            OPTION_KEYS.every((key) => stored[key] !== undefined)
        ));

        const optionsWindow = await driver.getWindowHandle();
        const {port} = server.address();
        const targetUrl = `http://${TARGET_HOST}:${port}/final?a=b`;

        await run({
            driver,
            targetUrl,
            intermediaryUrl: (pathname) => (
                `http://${INTERMEDIARY_HOST}:${port}${pathname}?url=${encodeURIComponent(targetUrl)}`
            ),
            setOptions: (values) => setStorage(driver, values),
            showOptions: () => driver.switchTo().window(optionsWindow),
            // opens a new tab, runs the script in it to navigate and returns the
            // URL of the page that eventually loads
            visit: async (url, script = "window.location.href = arguments[0];") => {
                await driver.switchTo().newWindow("tab");
                await driver.get(`http://start.example.org:${port}/`);
                await driver.executeScript(script, url);
                await driver.wait(async () => (
                    [INTERMEDIARY_HOST, TARGET_HOST].includes(await driver.getTitle())
                ), 10000);
                return driver.getCurrentUrl();
            },
        });
    } finally {
        await driver?.quit();
        server.closeAllConnections();
        server.close();
    }
}
