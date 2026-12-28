import { createContext, useContext, useEffect, useMemo, useState } from "react";

const LanguageContext = createContext(null);
const translations = {
  en: { accessibility: "Accessibility", customize: "Customize your experience", language: "Language", english: "English", urdu: "اردو", textSize: "Text Size", display: "Display Settings", highContrast: "High Contrast", dyslexia: "Dyslexia-Friendly Font", spacing: "Increase Text Spacing", ruler: "Reading Ruler", reduceMotion: "Reduce Motion", colorAdjust: "Color Adjustment", grayscale: "Grayscale", linkHighlight: "Highlight Links", largeCursor: "Large Cursor", screenMask: "Screen Mask", audio: "Audio Assistance", highlightReading: "Highlight While Reading", hoverSpeak: "Hover to Speak", readAloud: "Read Page Aloud", stopReading: "Stop Reading", reset: "Reset All Settings", close: "Close accessibility settings" },
  ur: { accessibility: "رسائی کی سہولیات", customize: "اپنی سہولت کے مطابق ترتیب دیں", language: "زبان", english: "English", urdu: "اردو", textSize: "تحریر کا سائز", display: "ظاہری ترتیبات", highContrast: "زیادہ واضح رنگ", dyslexia: "پڑھنے میں آسان فونٹ", spacing: "الفاظ اور سطروں میں فاصلہ بڑھائیں", ruler: "پڑھنے کی رہنما پٹی", reduceMotion: "حرکت اور اینیمیشن کم کریں", colorAdjust: "رنگ تبدیل کریں", grayscale: "سرمئی رنگ", linkHighlight: "لنکس نمایاں کریں", largeCursor: "بڑا کرسر", screenMask: "اسکرین ماسک", audio: "آواز کی سہولت", highlightReading: "پڑھتے وقت متن نمایاں کریں", hoverSpeak: "ماؤس لے جانے پر پڑھیں", readAloud: "صفحہ بلند آواز سے پڑھیں", stopReading: "پڑھنا بند کریں", reset: "تمام ترتیبات بحال کریں", close: "رسائی کی ترتیبات بند کریں" }
};
export function LanguageProvider({ children }) {
 const [language, setLanguage] = useState(() => localStorage.getItem("siteLanguage") || "en");
 useEffect(() => { localStorage.setItem("siteLanguage", language); document.documentElement.lang = language === "ur" ? "ur" : "en"; document.documentElement.dir = language === "ur" ? "rtl" : "ltr"; document.body.classList.toggle("site-language-urdu", language === "ur"); }, [language]);
 const value = useMemo(() => ({ language, setLanguage, t: (key) => translations[language]?.[key] || translations.en[key] || key }), [language]);
 return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
export function useLanguage() { const value = useContext(LanguageContext); if (!value) throw new Error("useLanguage must be used inside LanguageProvider"); return value; }
