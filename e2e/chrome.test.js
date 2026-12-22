import {By} from "selenium-webdriver";
import test from "tape";

import {
    OPTION_MODE,
    OPTION_MODE_OFF,
    OPTION_MODE_SKIP_URLS_LIST,
    OPTION_NOTIFICATION_DURATION,
    OPTION_NO_SKIP_URLS_LIST,
    OPTION_SKIP_URLS_LIST,
} from "../option-defaults.js";
import {getBadgeText, INTERMEDIARY_HOST, withChrome} from "./chrome-fixtures.js";
import {pollStorage, reloadOptionsPage} from "./fixtures.js";

const POST_SCRIPT = `
    const form = document.createElement("form");
    form.method = "POST";
    form.action = arguments[0];
    document.body.append(form);
    form.submit();
`;

// Options can only be set from the options page
async function setOptionsFromNewTab({driver, setOptions, showOptions}, values) {
    const currentWindow = await driver.getWindowHandle();
    await showOptions();
    await setOptions(values);
    await driver.switchTo().window(currentWindow);
}

test("denylist mode skips all but listed URLs", (t) => withChrome(async (context) => {
    const {driver, intermediaryUrl, setOptions, targetUrl, visit} = context;
    await setOptions({[OPTION_NO_SKIP_URLS_LIST]: ["/listed"]});

    t.equal(await visit(intermediaryUrl("/other")), targetUrl, "unlisted URL is skipped");

    await driver.navigate().back();
    t.equal(await driver.getTitle(), "start.example.org", "skipped page is not in the history");

    const listed = intermediaryUrl("/listed");
    t.equal(await visit(listed), listed, "listed URL is not skipped");

    const posted = intermediaryUrl("/other");
    t.equal(await visit(posted, POST_SCRIPT), posted, "POST request is not skipped");
    t.equal(await driver.findElement(By.css("p")).getText(), "POST", "POST request is not changed");
    t.end();
}));

test("going back from the target does not skip again", (t) => withChrome(async (context) => {
    const {driver, intermediaryUrl, setOptions, targetUrl, visit} = context;

    // have the intermediary page in the history as if the skip was too late
    await setOptions({[OPTION_NO_SKIP_URLS_LIST]: ["/late"]});
    await visit(intermediaryUrl("/late"));
    await driver.get(targetUrl);
    await setOptionsFromNewTab(context, {[OPTION_NO_SKIP_URLS_LIST]: []});

    await driver.navigate().back();
    // a skip would happen while or shortly after the page loads
    await driver.sleep(1000);
    t.equal(await driver.getTitle(), INTERMEDIARY_HOST, "intermediary page is shown");

    await driver.navigate().back();
    t.equal(await driver.getTitle(), "start.example.org", "going back further works");
    t.end();
}));

test("links opened in a new tab are skipped", (t) => withChrome(async (context) => {
    const {driver, intermediaryUrl, targetUrl, visit} = context;
    await visit(targetUrl);
    const handles = await driver.getAllWindowHandles();

    await driver.executeScript(
        `
            const link = document.createElement("a");
            link.href = arguments[0];
            link.target = "_blank";
            link.textContent = "link";
            document.body.append(link);
        `,
        intermediaryUrl("/other"),
    );
    await driver.findElement(By.css("a")).click();

    const newWindow = await driver.wait(async () => (
        (await driver.getAllWindowHandles()).find((handle) => !handles.includes(handle))
    ), 5000);
    await driver.switchTo().window(newWindow);
    await driver.wait(async () => Boolean(await driver.getTitle()), 5000);
    t.equal(await driver.getCurrentUrl(), targetUrl, "URL is skipped");
    t.end();
}));

test("allowlist mode skips only listed URLs", (t) => withChrome(async (context) => {
    const {intermediaryUrl, setOptions, targetUrl, visit} = context;
    await setOptions({
        [OPTION_MODE]: OPTION_MODE_SKIP_URLS_LIST,
        [OPTION_SKIP_URLS_LIST]: [`${INTERMEDIARY_HOST}.*/listed`],
    });

    t.equal(await visit(intermediaryUrl("/listed")), targetUrl, "listed URL is skipped");

    const other = intermediaryUrl("/other");
    t.equal(await visit(other), other, "unlisted URL is not skipped");
    t.end();
}));

test("off mode skips nothing", (t) => withChrome(async (context) => {
    const {intermediaryUrl, setOptions, visit} = context;
    await setOptions({[OPTION_MODE]: OPTION_MODE_OFF});

    const url = intermediaryUrl("/other");
    t.equal(await visit(url), url, "URL is not skipped");
    t.end();
}));

test("badge is shown and cleared after the configured duration", (t) => withChrome(async (context) => {
    const {driver, intermediaryUrl, setOptions, showOptions, visit} = context;
    await setOptions({[OPTION_NOTIFICATION_DURATION]: "3"});

    await visit(intermediaryUrl("/other"));
    await showOptions();
    t.ok(await getBadgeText(driver), "badge is shown");

    await driver.wait(async () => await getBadgeText(driver) === "", 8000);
    t.pass("badge is cleared");
    t.end();
}));

test("options page saves and restores changes", (t) => withChrome(async ({driver}) => {
    const list = driver.findElement(By.id("skip-urls-list"));
    await list.sendKeys("example.com");
    await pollStorage(driver, (stored) => stored[OPTION_SKIP_URLS_LIST][0] === "example.com");

    await reloadOptionsPage(driver);
    t.equal(
        await driver.findElement(By.id("skip-urls-list")).getAttribute("value"),
        "example.com",
        "list change restored after reload",
    );
    t.end();
}));
