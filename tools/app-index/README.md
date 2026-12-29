# AppIndex — on-device app metadata helper

Run as the shell user with `app_process` to query Android's PackageManager
directly. Used by App Manager for:

- localized application labels and versions (no `aapt2` needed)
- launcher icons including adaptive icons (rendered to a 96×96 PNG)

Protocol:

- `meta` → lines `M\t<base64 pkg>\t<base64 label>\t<base64 versionName>\t<versionCode>\t<minSdk>\t<targetSdk>\t<debuggable>`
- `icon <package>` → one line of base64 PNG (empty when unavailable)

Build with `./build.sh`; output is copied to
`public/app-index/webadb-appindex-v1.dex`. Bump the `v1` filename (here and in
`lib/adb-client.ts`) whenever the protocol or dex changes, because the helper is
cached on the device at `/data/local/tmp/webadb-appindex-v1.dex`.
