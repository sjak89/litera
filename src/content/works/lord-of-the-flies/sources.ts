import type { SourceDoc } from '../../types'

// The documents from the Drive folder "בעל זבוב- ויליאם גולדינג" that the
// student shared on 21.12.2026. Their author isn't stated in the files, so
// they are marked 'uploaded'. The student can re-label any of them as
// teacher material or personal notes from the "מקורות" tab.
const d = (id: string) => `https://drive.google.com/file/d/${id}/view`

export const sources: SourceDoc[] = [
  { id: 'chapters', title: 'תמצית הפרקים – בעל זבוב', kind: 'summary', origin: 'uploaded', fileType: 'pdf', url: d('1QwUWQYuLMKGea8J27gHpFhRVzDfHWs1z') },
  { id: 'summary', title: 'סיכום בעל זבוב מאת ויליאם גולדינג', kind: 'summary', origin: 'uploaded', fileType: 'pdf', url: d('1-1bRfYKiA9mwo8AeP-chhyihcWwgeift') },
  { id: 'analysis', title: 'בעל זבוב – ניתוח היצירה', kind: 'analysis', origin: 'uploaded', fileType: 'pdf', url: d('1bNHJzR5XXiV_wvwCe4-91XS7amM-fE25') },
  { id: 'pres', title: 'בעל זבוב – מצגת מסכמת', kind: 'presentation', origin: 'uploaded', fileType: 'pdf', url: d('1GAjCAYc-jTQ8mlXXeiYRhxc_H--VZ7sc') },
  { id: 'pres-copy', title: 'בעל זבוב – מצגת מסכמת (עותק)', kind: 'presentation', origin: 'uploaded', fileType: 'pdf', url: d('1icQRYBSZFFbzI9cslXiyprdGafNTkjkF'), note: 'אותו גודל קובץ בדיוק כמו "בעל זבוב – מצגת מסכמת". כנראה עותק כפול.' },
  { id: 'bagrut', title: 'חזרה בעל זבוב – שאלות בגרות רומן', kind: 'bagrut', origin: 'uploaded', fileType: 'pdf', url: d('1mxNO7bZspDVjTsx_eZhzJkszjZUcE6GL') },
  { id: 'govt', title: 'סוגי השלטון המוצגים בספר בעל זבוב', kind: 'analysis', origin: 'uploaded', fileType: 'pdf', url: d('1BENRkPcynKoZ2UQaNzDc4_3yQ11kKDYD') },
  { id: 'govt-doc', title: 'סוגי השלטון המוצגים בספר בעל זבוב (Word)', kind: 'analysis', origin: 'uploaded', fileType: 'doc', url: d('1BUNnMu5fiL55C2oSj1kA7Hgl6G1xAzAr'), note: 'גרסת Word של אותו מסמך.' },
  { id: 'stations', title: 'ראשי תיבות של תחנות חשובות (פרק הרומן)', kind: 'summary', origin: 'uploaded', fileType: 'pdf', url: d('1dLCuh8wwrd-5MESrexaCq1O2D6PWtXmi'), note: 'בסוף המסמך כתוב: "כתבה: מירב פלדהיים".' },
  { id: 'lessons', title: 'בעל זבוב – מערכי שיעור לרומן', kind: 'lesson-plan', origin: 'uploaded', fileType: 'pdf', url: d('19ryiv20aLA2MnSKMu0XpBphShDBr1MQa') },
  { id: 'lessons-book', title: 'מערכי שיעור לרומן – עם ספר', kind: 'lesson-plan', origin: 'uploaded', fileType: 'pdf', url: d('1XtFiYhoeWizY8f5m4yBfUEx7TaIEn4nR') },
  { id: 'final-task', title: 'מטלת הגשה מסכמת – בעל זבוב', kind: 'worksheet', origin: 'uploaded', fileType: 'pdf', url: d('1wSkT9x8OvECglzectgdFturFAzPonvea') },
  { id: 'final-task-2025', title: 'מטלת הגשה מסכמת – בעל זבוב (2025)', kind: 'worksheet', origin: 'uploaded', fileType: 'pdf', url: d('1XoHNMc8CdroNfRNN_KnMtlrhG8yujE1t') },
  { id: 'democracy-task', title: 'בעל זבוב – מטלה דמוקרטיה (פרקים 1–5)', kind: 'worksheet', origin: 'uploaded', fileType: 'pdf', url: d('1a3024dvIGk1kqmOWutcjM2Jh6LqKM5D4') },
  { id: 'compare', title: 'טבלת השוואה – ראלף וג\'ק', kind: 'summary', origin: 'uploaded', fileType: 'doc', url: d('1Rpgtegh4IauT33GWq6JEpU1fKG4qaNCj') },
  { id: 'compare-copy', title: 'טבלת השוואה בין ג\'ק לראלף', kind: 'summary', origin: 'uploaded', fileType: 'doc', url: d('1s33VmnuRWIxyFjwNUPQBNcRefx7m7ZEc'), note: 'אותו גודל קובץ כמו "טבלת השוואה". כנראה עותק כפול.' },
  { id: 'station1', title: 'שאלות על התחנה ה-1', kind: 'worksheet', origin: 'uploaded', fileType: 'doc', url: d('1DANVXwR0-lpkWoWtKomX0fSHP0zrV436') },
  { id: 'station2', title: 'שאלות על התחנה ה-2 – דמוקרטיה', kind: 'worksheet', origin: 'uploaded', fileType: 'doc', url: d('1S7IdTgn8K0gsxPSQhUBRuOdAjRxBRao5') },
  { id: 'democracy-sheet', title: 'דף סיכום 2 – דמוקרטיה', kind: 'summary', origin: 'uploaded', fileType: 'doc', url: d('1nO0E2xWCQLQUGaF5T7IUSWJix60fNDXt') },
  { id: 'leader', title: 'מיהו מנהיג', kind: 'worksheet', origin: 'uploaded', fileType: 'doc', url: d('197xlc3kTUXMGD8OcbTiakKrdxbVXBef0') },
  { id: 'law', title: 'חוק ומנהיגות בספר בעל זבוב', kind: 'essay', origin: 'uploaded', fileType: 'doc', url: d('1lFH4XOo7TXw9J_D-oCJUcxXzZtVGews7') },
  { id: 'evil-essay', title: 'עבודה בנושא – "רע מנעוריו"', kind: 'essay', origin: 'uploaded', fileType: 'doc', url: d('1zReNDdY5spjWxKBX5b7PLDf6F0vWL-Pk') },
  { id: 'leadership', title: 'מנהיגות – הנהגה ופילוג', kind: 'essay', origin: 'uploaded', fileType: 'doc', url: d('1Jl41rgvbYGqNVzKO9qOuU7esvWU0V5w9') },
  { id: 'doc1', title: 'בעל זבוב 1', kind: 'other', origin: 'uploaded', fileType: 'doc', url: d('1iyB4ndRjite6ki4oKZP7Rq2KlfqwfAk9') },
  { id: 'doc2', title: 'בעל זבוב 2', kind: 'other', origin: 'uploaded', fileType: 'doc', url: d('1yzPDelIeEW8pVEcFcHiDY6SjNTtLwLYS') },
  { id: 'doc3', title: 'בעל זבוב 3', kind: 'other', origin: 'uploaded', fileType: 'doc', url: d('1GMIroSn4u6XnmAGegfNU5FbIe5rNW47H') },
  { id: 'plot-chars', title: 'סיפור העלילה + דמויות מרכזיות', kind: 'summary', origin: 'uploaded', fileType: 'doc', url: d('1ku9Ts1tgDDNY8F2xPBfpwdWymyUOhv8p') },
  { id: 'conch-pres', title: 'מצגת על מוטיב הקונכייה', kind: 'presentation', origin: 'uploaded', fileType: 'pdf', url: d('1fhjQZ5Oq25gcsrpyekaBrDrUBHzfpxK4') },
  { id: 'img-clothes', title: 'מוטיב הלבוש', kind: 'infographic', origin: 'uploaded', fileType: 'png', url: d('12DuIDE7jBsK-u_qgeFEf_vH4hyPK3zzm') },
  { id: 'img-pig', title: 'מוטיב החזיר והציד', kind: 'infographic', origin: 'uploaded', fileType: 'png', url: d('1r-cFDnUdVZaXczUjdySlylv-P3PVjROW') },
  { id: 'img-fire', title: 'מוטיב האש', kind: 'infographic', origin: 'uploaded', fileType: 'png', url: d('1YQsPi8dfBy5-1lj30ZfYXRDMtebvXzND') },
  { id: 'img-beast', title: 'המפלצת שמבפנים – סיכום', kind: 'infographic', origin: 'uploaded', fileType: 'png', url: d('1eZ382Nba8qLnlqRJuQpUVS0pTStOWL_f') },
  { id: 'img-term', title: 'גלגולו של המושג "בעל זבוב"', kind: 'infographic', origin: 'uploaded', fileType: 'png', url: d('1jHOh4LkqdITFjVGJYvW1fAmY2-D-Aio-') },
  { id: 'img-themes', title: 'התמות המרכזיות בסיפור', kind: 'infographic', origin: 'uploaded', fileType: 'png', url: d('1Z29NvOOIQFUtdRee-b7_iY9gehNXa5Dw') },
  { id: 'img-map', title: 'מפת הכוחות בסיפור – הדמויות', kind: 'infographic', origin: 'uploaded', fileType: 'png', url: d('13pkRHHNz6D0bBE4jIg6UWLFSZT-AWzAz') },
  { id: 'img-leaders', title: 'עימות המנהיגות', kind: 'infographic', origin: 'uploaded', fileType: 'png', url: d('1nqzTQeixW2hhh2Ys8iKcL8bgZ-uWYxBM') },
  { id: 'vid-fire', title: 'סמליות האש', kind: 'video', origin: 'uploaded', fileType: 'mp4', url: d('1mJ87rHd-PfcaV5WdYGYC0zDMg1-btpGm') },
  { id: 'vid-fire2', title: 'סמליות האש – יצירה וחורבן', kind: 'video', origin: 'uploaded', fileType: 'mp4', url: d('1VCJiT_FB0kf289GNDYe0j8a6azDUn-yg') },
  { id: 'vid-savage', title: 'סמליות הפראות – לבוש ועירום', kind: 'video', origin: 'uploaded', fileType: 'mp4', url: d('1b2GAp-G2URbCsPbt4F_mzgG9ex2j3FVr') },
  { id: 'vid-pig', title: 'פרדוקס החזיר בבעל זבוב', kind: 'video', origin: 'uploaded', fileType: 'mp4', url: d('16WKFCQkqzQSzCFX82GJalf_rx5cOmBhG') },
  { id: 'vid-god', title: 'בעל זבוב – האל מאחורי הרומן', kind: 'video', origin: 'uploaded', fileType: 'mp4', url: d('18NMZ7lkdHqNhrGxA_A4_WWIHaMrBWNjg') },
  { id: 'vid-chars', title: 'על הדמויות – בעל זבוב – טבע האדם', kind: 'video', origin: 'uploaded', fileType: 'mp4', url: d('1TWogiPQeFlWqAaaNMsxAK1_IYZ3Datz_') },
  { id: 'vid-evil', title: 'בעל זבוב – הרוע שבפנים', kind: 'video', origin: 'uploaded', fileType: 'mp4', url: d('1T13lzcLFbyfFxKU-qInpktrU4Dhz9dcl') },
  { id: 'vid-leaders', title: 'עימות המנהיגות – ראלף נגד ג\'ק', kind: 'video', origin: 'uploaded', fileType: 'mp4', url: d('1RTJv75zOedM_2S4q1uphGCQjgpzLbMdU') },
]

// Published Bagrut exams (Ministry of Education). The novel questions in
// these exams are general ("a novel you studied"), so they apply to this book.
export const examSources: SourceDoc[] = [
  { id: 'exam-2019-8281', title: 'בחינת בגרות בספרות, קיץ תשע"ט (2019), שאלון 8281', kind: 'bagrut', origin: 'external', fileType: 'pdf', url: 'https://meyda.education.gov.il/sheeloney_bagrut/2019/6/HEB/8281.pdf' },
  { id: 'exam-2014-904441', title: 'בחינת בגרות בספרות, קיץ תשע"ד (2014), שאלון 904441', kind: 'bagrut', origin: 'external', fileType: 'pdf', url: 'https://meyda.education.gov.il/sheeloney_bagrut/2014/6/HEB/904441.PDF', note: '"בעל זבוב" מופיע ברשימת הרומנים המתורגמים בנספח הבחינה.' },
  { id: 'exam-2024-9392', title: 'בחינת בגרות בספרות, קיץ תשפ"ד (2024), שאלון 9392', kind: 'bagrut', origin: 'external', fileType: 'pdf', url: 'https://meyda.education.gov.il/sheeloney_bagrut/2024/6/HEB/9392.pdf' },
]
