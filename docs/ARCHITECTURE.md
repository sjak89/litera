# ארכיטקטורה

**סוג:** Progressive Web App סטטית (Vite + React + TypeScript + Tailwind). אין שרת. כל הנתונים ב-IndexedDB במכשיר (Dexie).

## תיקיות

```
src/
  content/            תוכן מובנה (לא נערך ע"י המשתמש)
    types.ts          מודל הנתונים: Work, Chapter, Character, Motif, Question, SourceDoc, Origin…
    concepts.ts       מושגים ספרותיים
    registry.ts       רשימת היצירות המובנות
    works/lord-of-the-flies/
      sources.ts      רשימת קובצי המקור מה-Drive (מזהה, סוג, מקור)
      index.ts        התוכן: הסברים, פרקים, דמויות, סמלים, נושאים, ציטוטים…
      questions.ts    שאלות תרגול ובגרות
  db/db.ts            סכמת IndexedDB: files, blobs, texts, folders, logs, attempts, exams, visits, notes, settings, sourceOverrides, customWorks
  lib/
    extract.ts        חילוץ טקסט: pdf.js, mammoth (docx), JSZip (pptx/xlsx), tesseract.js (OCR עברית+אנגלית, רץ במכשיר)
    hebrew.ts         תיקון עברית הפוכה, נרמול לחיפוש, תחיליות
    classify.ts       זיהוי יצירה/סוג/מושגים לפי כללים. מסמן "דרוש אישור" כשלא ודאי
    pipeline.ts       תור עיבוד: שמירה → חילוץ → סיווג → סטטוס. גרסאות, כפילויות (SHA-256), ניסיון חוזר, מחיקה בטוחה
    search.ts         חיפוש בתוכן המובנה ובחומרים שהועלו, עם מיקום (עמוד N)
    ai.ts             שכבת ספק AI ניתנת להחלפה: none / anthropic / openai-compatible
    tts.ts            הקראה עם Web Speech API
    backup.ts         גיבוי ושחזור (zip)
    stats.ts          רצף, דיוק, נושאים חלשים, תוכנית לימוד
    works.ts          איחוד יצירות מובנות + יצירות שהמשתמש יצר
  components/         Layout (סרגל צד / סרגל תחתון בנייד), רכיבי UI, נגן הקראה
  pages/              עמוד לכל אזור
public/tesseract/     קובצי OCR ושפות (עברית, אנגלית) כדי שיעבוד בלי אינטרנט
```

## עקרונות

- **מקור לכל תוכן.** כל `Block` נושא `sources: string[]` שמפנה ל-`SourceDoc`, ולכל מקור יש `origin`. המשתמש יכול לשנות את סיווג המקור (נשמר ב-`sourceOverrides`).
- **לא מוחקים ולא דורסים.** קובץ מקורי נשמר כ-Blob בנפרד מהטקסט שחולץ. גרסה חדשה מסמנת את הקודמת `latest=false` ולא מוחקת. מחיקה מקדמת את הגרסה הקודמת.
- **AI אופציונלי.** כל מסך עובד בלי AI. ה-AI מקבל רק קטעים ממוספרים מהחומרים ומונחה לצטט ולא להמציא.
- **בלי כפתורים מזויפים.** כל כפתור עושה משהו אמיתי; מה שלא קיים לא מוצג.

## הוספת יצירה חדשה עם תוכן מלא

1. העתק את `src/content/works/lord-of-the-flies/` לתיקייה חדשה ומלא תוכן.
2. הוסף אותה ל-`builtInWorks` ב-`registry.ts`.

אפשר גם ליצור עמוד יצירה ריק מתוך האפליקציה (הגדרות → ניהול יצירות) בלי לגעת בקוד.

## שלבים הבאים (הצעה)

1. הוספת יצירות נוספות מהחומרים שתשלח.
2. רשימת יצירות החובה לפי תוכנית הלימודים, אחרי אימות.
3. חומרים מהאינטרנט עם קישור למקור (סרטונים, ניתוחים).
4. יצירת שאלות ממסמך שהועלה (עם AI, אופציונלי).
