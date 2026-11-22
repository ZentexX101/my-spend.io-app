# নতুন Windows PC-তে MySpend Android setup

যাচাই: 2026-11-22। এই project-এর local development build ও test release APK-এর guide। নিচের command-গুলো নতুন PC-তে নিজে চালাবেন; এই document লেখার সময় কোনো install/build চালানো হয়নি।

## 1. পুরোনো PC থেকে যা নেবেন

- Git repository clone করুন অথবা project copy করুন। সর্বশেষ local commits push না করা থাকলে শুধু remote clone-এ সেগুলো পাবেন না; আগে commits transfer/backup করুন।
- `local-notes/` আলাদা copy করুন: Git-ignored, clone-এ আসে না।
- ব্যবহৃত `.env` ও `.env*.local` files project root-এ আলাদা নিরাপদভাবে copy করুন। `.env.example` কেবল template। Secret chat-এ paste/commit করবেন না। `EXPO_PUBLIC_*` app bundle-এ যেতে পারে; এগুলো private server secret রাখার জায়গা নয়।
- **Signing key:** বর্তমান generated `android/app/build.gradle`-এ development এবং test release দুটোই `android/app/debug.keystore` ব্যবহার করে। পুরোনো APK-র ওপর update install রাখতে পুরোনো key নিরাপদ backup করুন। Native folder Git-ignored, তাই clone করলে key আসে না। নতুন generated key একই হবে ধরে নেবেন না।
- ভবিষ্যতে production signing key থাকলে সেটি ও তার credentials আলাদা নিরাপদ backup লাগবে। Key Git-এ দেবেন না।
- `node_modules`, `.expo`, `android/.gradle`, `android/app/build`, `android/app/.cxx` পুরোনো PC থেকে আনার প্রয়োজন নেই। এগুলো নতুন PC-তে তৈরি হবে।
- Codex local chat transfer এই setup-এর জন্য দরকার নেই; `local-notes` context যথেষ্ট।

## 2. Git, Node.js ও VS Code

1. [Git for Windows](https://git-scm.com/downloads/win), [Node.js](https://nodejs.org/en/download) এবং [VS Code](https://code.visualstudio.com/download) install করুন।
2. বর্তমান PC-তে Node `24.15.0` দিয়ে কাজ হচ্ছে। নতুন PC-তে Node 24 LTS-এর maintained patch ব্যবহার করতে পারেন। Project-এর React Native package minimum Node `20.19.4` চায়; পুরোনো Node ব্যবহার করবেন না।
3. VS Code Settings Sync দিয়ে extensions/settings আনতে পারেন; এটি Node/SDK/project/.env install বা transfer করে না।
4. নতুন PowerShell খুলে যাচাই করুন:

```powershell
node --version
npm.cmd --version
git --version
```

## 3. JDK 17 install এবং JAVA_HOME

1. [Eclipse Temurin](https://adoptium.net/temurin/releases/?version=17)-এর Windows x64 **JDK 17** install করুন; JRE-only নয়।
2. Windows Start-এ `Edit environment variables for your account` খুঁজে খুলুন।
3. User variables → New: `JAVA_HOME` = install হওয়া JDK-এর root folder, যেমন `C:\Program Files\Eclipse Adoptium\jdk-17.x.x-hotspot`। **নিজের actual path দিন; `bin` যোগ করবেন না।**
4. User `Path` → Edit → New → `%JAVA_HOME%\bin` যোগ করুন। অন্য Path entries মুছবেন না।
5. সব terminal/VS Code বন্ধ করে আবার খুলুন। যাচাই:

```powershell
$env:JAVA_HOME
java -version
javac -version
where.exe java
```

`java` ও `javac` দুটোতেই 17 দেখাবে। অন্য version আগে পাওয়া গেলে Path order/JAVA_HOME ঠিক করুন। Android Studio-এর bundled Java version আলাদা হতে পারে; terminal-এর build-এর জন্য নিজের JDK 17 রাখুন।

## 4. Android Studio install

1. [Official Android Studio](https://developer.android.com/studio) থেকে Windows stable installer নিন।
2. Install wizard-এ Android Studio install করুন। Physical phone ব্যবহার করলে emulator optional।
3. প্রথমবার খুলে Setup Wizard → Standard → প্রয়োজনীয় SDK downloads শেষ করুন।
4. Welcome screen → More Actions → **SDK Manager**। Project খোলা থাকলে Tools → SDK Manager।
5. উপরের **Android SDK Location** লিখে রাখুন। সাধারণত `C:\Users\YOUR_NAME\AppData\Local\Android\Sdk`; অন্য location বেছে থাকলে সেটিই ব্যবহার করবেন।

## 5. SDK packages install

SDK Manager-এ **Show Package Details** tick করে এগুলো select → Apply → licenses accept → download শেষ করুন।

| Tab | Package | এই project-এর জন্য |
| --- | --- | --- |
| SDK Platforms | Android SDK Platform 36 | Android API 36 |
| SDK Tools | Android SDK Build-Tools | 36.0.0 |
| SDK Tools | Android SDK Platform-Tools | `adb`-সহ current stable |
| SDK Tools | Android SDK Command-line Tools | latest stable |
| SDK Tools | NDK (Side by side) | 27.1.12297006 |
| SDK Tools | CMake | 3.22.1; বর্তমান app build cache-এ ব্যবহৃত |
| SDK Tools | Android Emulator | শুধু emulator ব্যবহার করলে |

Versions পাওয়া গেছে installed `node_modules/react-native/gradle/libs.versions.toml`, generated wrapper ও app CMake cache থেকে। Dependency upgrade হলে নতুন requirements আবার মিলিয়ে নেবেন। React Native নিজে source থেকে build করলে অন্য CMake version চাইতে পারে; build যে exact version চায়, SDK Manager দিয়ে সেটি install করুন।

ফোন Android 10 হলেও build করার জন্য SDK 36 install করবেন। Compile SDK আর ফোনের Android version এক জিনিস নয়; বর্তমান generated minimum SDK 24 (Android 7)।

## 6. ANDROID_HOME ও Path

Windows-এর আগের Environment Variables window-তে:

1. User variable `ANDROID_HOME` = SDK Manager-এ পাওয়া actual SDK folder।
2. User `Path`-এ যোগ করুন:
   - `%ANDROID_HOME%\platform-tools`
   - `%ANDROID_HOME%\emulator` — emulator ব্যবহার করলে
   - `%ANDROID_HOME%\cmdline-tools\latest\bin`
3. পুরোনো `ANDROID_SDK_ROOT` থাকলে সেটি ANDROID_HOME-এর সঙ্গে conflict করছে কি না দেখুন; আলাদা SDK folder দেখাবেন না। নতুন setup-এ ANDROID_HOME ব্যবহার করুন।
4. VS Code/terminal পুনরায় খুলে:

```powershell
$env:ANDROID_HOME
Test-Path "$env:ANDROID_HOME\platform-tools\adb.exe"
adb version
```

Test-Path → `True` হবে। Licenses pending থাকলে installed command-line tools দিয়ে:

```powershell
& "$env:ANDROID_HOME\cmdline-tools\latest\bin\sdkmanager.bat" --licenses
```

শর্ত পড়ে প্রয়োজনীয় license accept করুন। `sdkmanager.bat` না পেলে ধাপ 5-এর Command-line Tools install/path মিলিয়ে নিন।

## 7. Project dependencies ও Android generation

উদাহরণে project `C:\expo\main project\spend-tracker`; নিজের location অনুযায়ী বদলাবেন। নতুন location হলে short path ভালো; project স্থানান্তর করলে পুরোনো native build cache ব্যবহার করবেন না।

```powershell
Set-Location -LiteralPath 'C:\expo\main project\spend-tracker'
git status --short
npm.cmd ci
npx.cmd expo prebuild --platform android --no-install
```

- `.env` root-এ আগে রাখবেন। Values terminal-এ print করার দরকার নেই।
- `npm ci` lockfile অনুযায়ী dependencies install করে; নতুন PC-তে package version upgrade করবেন না। Project-এর postinstall updater compatibility patch-ও চালায়।
- `prebuild` app.json/plugins থেকে ignored `android/` folder/resources তৈরি বা update করে। Splash/name/native package পরিবর্তন sync হয়। Android folder থাকলেও config বদলালে এটি চালান। `--clean` প্রয়োজন ছাড়া ব্যবহার করবেন না; native folder পুনরায় তৈরি করে।
- Local Android build-এর জন্য EAS CLI/global Expo CLI install প্রয়োজন নেই; project-local `npx.cmd expo` ব্যবহার করুন।

SDK location error থাকলে generated `android/local.properties`-এ নিজের SDK path দিন, যেমন:

```properties
sdk.dir=C:/Users/YOUR_NAME/AppData/Local/Android/Sdk
```

এটি file content, terminal command নয়। অন্য PC-এর username/path copy করবেন না।

Android Studio দিয়ে project খুলতে চাইলে generated `android` folder খুলুন। Settings → Build, Execution, Deployment → Build Tools → Gradle → **Gradle JDK**-এ একই JDK 17 বেছে নিন। অনুরোধ ছাড়া AGP/Gradle upgrade proposal accept করবেন না।

## 8. Gradle কীভাবে install হবে

**আলাদা Gradle download/global install লাগবে না।** Generated `android/gradlew.bat` wrapper project-এর version download করে। বর্তমান wrapper-এ Gradle `9.0.0` আছে; dependencies বদলালে generated wrapper-ই authoritative।

```powershell
Push-Location android
.\gradlew.bat --version
Pop-Location
```

প্রথমবার internet লাগে; download সাধারণত user-এর `.gradle/wrapper/dists`-এ cache হয়। প্রথম build-এ Android/Gradle/Maven dependencies-ও download হবে। এখানে version দেখানো build সফল হওয়ার প্রমাণ নয়; এটি Java ও wrapper কাজ করছে কি না যাচাই।

## 9. Physical phone connect

1. ফোনে Settings → About phone → Build number/MIUI version কয়েকবার tap করে Developer options enable করুন।
2. Developer options → USB debugging on করুন। Redmi-তে আলাদা **Install via USB** option থাকলে install blocked হলে সেটিও দেখুন। Device policy/account requirement ফোনভেদে আলাদা।
3. Data-capable USB cable দিয়ে connect করুন; ফোন unlock রাখুন।
4. ফোনে computer-এর RSA debugging prompt এলে পরিচিত PC হলে Allow দিন।
5. PowerShell:

```powershell
adb devices
```

Serial-এর পাশে `device` চাই। `unauthorized` হলে ফোনে prompt accept করুন। কিছু না দেখালে cable/USB port/file-transfer mode/ফোনের official Windows USB driver যাচাই করুন। একাধিক device থাকলে পরের command-এ `--device` দিয়ে বেছে নিতে পারবেন।

## 10. Development build তৈরি ও চালানো

Signing continuity চাইলে ধাপ 7-এর prebuild-এর **পরে**, প্রথম build-এর **আগে** পুরোনো backed-up key actual `android/app/debug.keystore`-এ রাখুন এবং generated signing configuration মেলে কি না যাচাই করুন। Backup-এর একমাত্র copy overwrite করবেন না। এতে পুরোনো app-এর সঙ্গে update compatibility ও Google OAuth certificate registration গুরুত্বপূর্ণ।

Project root থেকে:

```powershell
npx.cmd expo run:android --device
```

এটি Gradle build করে phone-এ install ও app/Metro চালায়। First build বড় download/compile করতে পারে। Build চলাকালে ফোন connected রাখুন। Development build-এর জন্য Metro server লাগবে।

এক device থাকলে আগের পরিচিত command-ও চলে:

```powershell
npx.cmd expo run:android
```

## 11. প্রতিদিনের কাজ: বারবার rebuild নয়

আগে development APK installed থাকলে শুধু JS/TS/style পরিবর্তনে:

```powershell
npx.cmd expo start --dev-client
```

Phone-এর dev client থেকে project খুলুন; সাধারণত PC/phone একই Wi-Fi-তে রাখুন। USB Metro connection দরকার হলে:

```powershell
adb reverse tcp:8081 tcp:8081
npx.cmd expo start --dev-client --localhost
```

Metro চলা terminal-এ `r` দিয়ে reload করতে পারেন। Stale cache-এর নির্দিষ্ট সমস্যা হলে `npx.cmd expo start --dev-client --clear`। Expo Go-এর বদলে নিজের development app খুলবেন।

নতুন native package/plugin, app name, splash বা permissions বদলালে:

```powershell
npx.cmd expo prebuild --platform android --no-install
npx.cmd expo run:android --device
```

`.env` বদলালে Metro restart করুন; config/native resource-এ তার ব্যবহার থাকলে rebuild-ও প্রয়োজন। Splash-এর final appearance release build-এ পরীক্ষা করুন; development client সব native splash property একইভাবে দেখায় না।

## 12. Emulator চাইলে (optional)

1. BIOS/UEFI virtualization এবং Windows-এর প্রয়োজনীয় virtualization support enable রাখুন; physical phone হলে emulator setup বাদ দিতে পারেন।
2. Android Studio → Device Manager → Create Virtual Device → একটি phone বেছে compatible stable system image download → Finish → Start।
3. Emulator চালু হলে `adb devices` দিয়ে দেখুন; project root থেকে `npx.cmd expo run:android --device` চালিয়ে emulator বেছে নিন।

## 13. Release test APK share

Project root থেকে বর্তমানে ব্যবহৃত script:

```powershell
npm.cmd run build:android:release -- -CompressNativeLibraries
```

- Script নিজেই prebuild চালায়, চারটি configured ABI-র universal APK build করে; install করে না। Default flow-তে আলাদা prebuild আগে দিতে হয় না।
- Output: `android/app/build/outputs/apk/release/app-release.apk`। Script SHA256/size দেখায়। পুরো file transfer হয়েছে কি না size/hash মিলিয়ে দেখুন।
- এই test release APK-তে Metro লাগে না; current release config debug signing key ব্যবহার করে। এটি production/store signing setup নয়।
- সাধারণ ব্যবহারে `-SkipPrebuild` দেবেন না, native config পুরোনো থেকে যেতে পারে।
- অন্যের phone-এ “App not installed” হলে exact error দরকার; পুরোনো app-এর signer, versionCode, supported device, download/storage যাচাই করুন। Data না বুঝে uninstall করবেন না। Connected test device-এ `adb install -r "FULL_PATH_TO_APK"` failure code দেখাতে পারে; এটি বাস্তবে install/update চেষ্টা করে।

## 14. Common errors

| Error / লক্ষণ | আগে যা দেখবেন |
| --- | --- |
| `npm.ps1 cannot be loaded` | PowerShell-এ `npm.cmd`/`npx.cmd` ব্যবহার করুন; global execution policy পাল্টানোর প্রয়োজন নেই। |
| `JAVA_HOME is not set` / wrong JVM | ধাপ 3; নতুন terminal খুলুন, `java -version` ও wrapper JVM মিলান। |
| `SDK location not found` | ANDROID_HOME actual path এবং প্রয়োজন হলে android/local.properties যাচাই। |
| SDK/NDK/build-tools missing বা license error | SDK Manager-এ error-এ চাওয়া exact version install, licenses accept। |
| `adb` not recognized | platform-tools Path এবং নতুন terminal। |
| `unauthorized` / no devices | ফোন unlock/RSA prompt/cable/driver; ধাপ 9। |
| Gradle distribution/Maven download failed | internet/proxy/firewall যাচাই; প্রথম build offline নয়। Random Gradle version বদলাবেন না। |
| CMake/path too long বা পুরোনো PC-এর path | short workspace path ব্যবহার; পুরোনো generated native/build cache copy না করে dependencies/prebuild নতুন করে করুন। Root cause না দেখে recursive delete নয়। |
| Metro connection failed | same network/firewall-এ Node-এর প্রয়োজনীয় access; প্রয়োজনে ধাপ 11-এর USB reverse। |
| Update incompatible / signatures do not match | আগের APK-র signing key বনাম নতুন key মিলান; শুধু একই account/project name যথেষ্ট নয়। |
| Google sign-in certificate error | নতুন signing key হলে Android package + SHA certificate OAuth registration মিলাতে হবে। |

## 15. নতুন Codex session ও শেষ checklist

Project খুলে বলবেন: “আগে AGENTS.md → local-notes/CURRENT_STATUS.md → WORKFLOW_RULES.md পড়ুন; current Git/source যাচাই করে শুধু প্রয়োজনীয় checkpoint ধরে কাজ করুন। অনুমতি ছাড়া build/install/push নয়।”

- [ ] Project-এর latest local commits, `local-notes` ও `.env` এসেছে।
- [ ] পুরোনো signing key backup/continuity যাচাই হয়েছে।
- [ ] Node, Git, JDK 17, SDK tools ও environment variables কাজ করছে।
- [ ] `npm.cmd ci`, prebuild এবং wrapper verification শেষ।
- [ ] `adb devices`-এ device দেখা যায়।
- [ ] Development app build/install এবং Metro reload চলে।
- [ ] API login/data, profile currency, light/dark splash আলাদাভাবে test হয়েছে।

## Official references

- [Expo local Android environment setup](https://docs.expo.dev/get-started/set-up-your-environment/?buildEnv=local&platform=android&device=physical&mode=development-build)
- [Android Studio installation](https://developer.android.com/studio/install)
- [SDK Manager / SDK packages](https://developer.android.com/studio/intro/update.html)
- [Android environment variables](https://developer.android.com/tools/variables/)
- [Gradle Wrapper: pinned version স্বয়ংক্রিয় download](https://docs.gradle.org/current/userguide/gradle_wrapper.html)
- [Expo splash development-build limitations](https://docs.expo.dev/versions/latest/sdk/splash-screen/)
