# RTL Desktop Helper — macOS

אפליקציית macOS עצמאית שפותחת את ChatGPT עם תצוגה מימין לשמאל לעברית, מוכנה מהרגע הראשון. זו המקבילה ל־RTL Desktop Helper של Windows, מותאמת ל־Mac.

> כלי עצמאי בלתי רשמי. אינו קשור ל־OpenAI, אינו מאושר על ידה ואינו נתמך על ידה.

## איך זה עובד

בשונה מגרסת Windows — שנטפלת לאפליקציית ChatGPT הרשמית דרך צינור דיבוג של Chromium — אפליקציית ChatGPT ל־Mac היא native ואין לה נקודת חדירה כזאת. לכן הגרסה הזאת היא אפליקציית Mac משלה: חלון `WKWebView` שטוען את `chatgpt.com` ומזריק את אותו קוד RTL בדיוק (`Resources/payload.js`) עוד לפני שהדף נטען, כך שהתצוגה מימין לשמאל כבר מהפריים הראשון.

- אין Node.js, אין Electron, אין Rust — בינארי Swift native בלבד.
- החשבון נשמר בין הפעלות (מתחברים פעם אחת).
- `payload.js` זהה לקובץ של גרסת Windows — תיקון RTL אחד מתאים לשתי הפלטפורמות.

## קבצים

- `Sources/main.swift` — אפליקציית ה־Mac (AppKit + WKWebView).
- `Resources/payload.js` — קוד ה־RTL המוזרק (זהה לגרסת Windows).
- `Resources/Info.plist` — הגדרות ה־bundle.
- `Resources/AppIcon.png` — אייקון האפליקציה (1024×1024, מומר אוטומטית ל־icns).
- `LICENSE.txt` — רישיון שימוש (פרטי, כל הזכויות שמורות).
- `build.sh` — בונה `.app` universal וחותם חתימת ad-hoc.
- `package-dmg.sh` — אורז ל־`.dmg`.
- `.github/workflows/build-mac.yml` — בנייה ושחרור אוטומטיים בענן.
- `INSTALL-he.md` — מדריך למשתמש הקצה (מה לשלוח עם ההורדה).
- `RELEASE-he.md` — מדריך למפתח: איך לבנות ולשחרר בלי לשלם.

## התחלה מהירה

- **להפצה בלי Mac ובלי תשלום:** ראה `RELEASE-he.md`.
- **הוראות למשתמשים:** ראה `INSTALL-he.md`.

## סימנים מסחריים

ChatGPT ו־OpenAI הם סימנים מסחריים של OpenAI. השמות מופיעים כאן רק לתיאור תאימות.
