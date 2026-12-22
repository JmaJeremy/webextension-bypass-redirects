#!/usr/bin/env bash

set -o errexit -o nounset -o pipefail -o xtrace

if (( $# != 1 )); then
  echo "Usage: $0 VERSION" >&2
  exit 64
fi

SCRIPT_DIRECTORY=$(cd -P -- "$(dirname -- "${BASH_SOURCE[0]}")" &>/dev/null && pwd)
declare -r SCRIPT_DIRECTORY

declare -r NAME="Bypass Redirects"
declare -r HOMEPAGE_URL="https://github.com/JmaJeremy/webextension-bypass-redirects"
# native browser.* namespace (148) and clipboard access in service workers (157)
declare -r MINIMUM_CHROME_VERSION="157"
declare -r MAXIMUM_DESCRIPTION_LENGTH=132

ROOT_DIRECTORY=$(cd -- "${SCRIPT_DIRECTORY}/.." &>/dev/null && pwd)
DIST_DIRECTORY="${ROOT_DIRECTORY}/dist-chrome"

rm -rf "${DIST_DIRECTORY}"
mkdir "${DIST_DIRECTORY}"

VERSION=$1

cp "${ROOT_DIRECTORY}"/LICENSE "${DIST_DIRECTORY}"

jq \
  --arg version "${VERSION}" \
  --arg homepage_url "${HOMEPAGE_URL}" \
  --arg minimum_chrome_version "${MINIMUM_CHROME_VERSION}" \
  --indent 4 \
  '
    def icons($sizes): $sizes | map({key: tostring, value: "icon-\(.).png"}) | from_entries;
    .version = $version
    | .homepage_url = $homepage_url
    | .minimum_chrome_version = $minimum_chrome_version
    | .background = {service_worker: .background.scripts[0], type: "module"}
    | .icons = icons([16, 32, 48, 128])
    | .action.default_icon = icons([16, 32])
    | .permissions -= ["webRequestBlocking"]
    | del(.author, .browser_specific_settings)
  ' \
  "${ROOT_DIRECTORY}/manifest.json" \
  > "${DIST_DIRECTORY}/manifest.json"

# copy files
cp "${ROOT_DIRECTORY}"/icons/*.png "${DIST_DIRECTORY}"

for directory in _locales content-scripts options; do
  if [ -d "${ROOT_DIRECTORY}/${directory}" ]; then
    cp -r "${ROOT_DIRECTORY}/${directory}" "${DIST_DIRECTORY}/${directory}"
  fi
done

find "${ROOT_DIRECTORY}" \
  -maxdepth 1 \
  -type f \
  -name '*.js' \
  ! -name 'eslint.config.js' \
  -exec cp {} "${DIST_DIRECTORY}" \;

# Chrome ignores locales it does not know
mv "${DIST_DIRECTORY}/_locales/sv_SE" "${DIST_DIRECTORY}/_locales/sv"
mv "${DIST_DIRECTORY}/_locales/vn" "${DIST_DIRECTORY}/_locales/vi"

# replace the (possibly translated or abbreviated) name in all messages
for messages in "${DIST_DIRECTORY}"/_locales/*/messages.json; do
  jq \
    --arg name "${NAME}" \
    --indent 4 \
    '
      .extensionName.message as $old
      | map_values(.message |= (split($old) | join($name) | split("Pular redirec.") | join($name)))
    ' \
    "${messages}" \
    > "${messages}.new"
  mv "${messages}.new" "${messages}"

  description_length="$(jq '.extensionDescription.message | length' "${messages}")"
  if (( description_length > MAXIMUM_DESCRIPTION_LENGTH )); then
    echo "Description in ${messages} is longer than ${MAXIMUM_DESCRIPTION_LENGTH} characters" >&2
    exit 1
  fi
done

# create zip
archive_name="$(printf '%s' "${NAME}" | tr '[:upper:] ' '[:lower:]_')"
archive_path="${ROOT_DIRECTORY}/${archive_name}-${VERSION}-chrome.zip"
rm -f "${archive_path}"

(cd "${DIST_DIRECTORY}" && zip -r "${archive_path}" .)
