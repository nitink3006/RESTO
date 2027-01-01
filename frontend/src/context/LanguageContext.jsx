import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';

const LanguageContext = createContext(null);

const STORAGE_KEY = 'restoos_language';
const SCRIPT_ID = 'restoos-google-translate-script';

// Popular + major global languages pinned cleanly at the top, followed by the full world list.
// Any extra language Google Translate exposes via .goog-te-combo is merged in automatically.
const BASE_LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', popular: true },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', popular: true },
  { code: 'bn', label: 'Bengali', native: 'বাংলা', popular: true },
  { code: 'mr', label: 'Marathi', native: 'मराठी', popular: true },
  { code: 'te', label: 'Telugu', native: 'తెలుగు', popular: true },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்', popular: true },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી', popular: true },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ', popular: true },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം', popular: true },
  { code: 'pa', label: 'Punjabi', native: 'ਪੰਜਾਬੀ', popular: true },
  { code: 'ur', label: 'Urdu', native: 'اردو', popular: true },
  { code: 'es', label: 'Spanish', native: 'Español', popular: true },
  { code: 'fr', label: 'French', native: 'Français', popular: true },
  { code: 'ar', label: 'Arabic', native: 'العربية', popular: true },
  { code: 'zh-CN', label: 'Chinese (Simplified)', native: '简体中文', popular: true },
  { code: 'zh-TW', label: 'Chinese (Traditional)', native: '繁體中文' },
  { code: 'de', label: 'German', native: 'Deutsch', popular: true },
  { code: 'ja', label: 'Japanese', native: '日本語', popular: true },
  { code: 'ko', label: 'Korean', native: '한국어' },
  { code: 'pt', label: 'Portuguese', native: 'Português' },
  { code: 'ru', label: 'Russian', native: 'Русский' },
  { code: 'it', label: 'Italian', native: 'Italiano' },
  { code: 'tr', label: 'Turkish', native: 'Türkçe' },
  { code: 'id', label: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'vi', label: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'th', label: 'Thai', native: 'ไทย' },
  { code: 'nl', label: 'Dutch', native: 'Nederlands' },
  { code: 'pl', label: 'Polish', native: 'Polski' },
  { code: 'ne', label: 'Nepali', native: 'नेपाली' },
  { code: 'or', label: 'Odia (Oriya)', native: 'ଓଡ଼ିଆ' },
  { code: 'as', label: 'Assamese', native: 'অসমীয়া' },
  { code: 'sd', label: 'Sindhi', native: 'سنڌي' },
  { code: 'sa', label: 'Sanskrit', native: 'संस्कृतम्' },
  { code: 'si', label: 'Sinhala', native: 'සිංහල' },
  { code: 'fa', label: 'Persian', native: 'فارسی' },
  { code: 'iw', label: 'Hebrew', native: 'עברית' },
  { code: 'ms', label: 'Malay', native: 'Bahasa Melayu' },
  { code: 'tl', label: 'Filipino', native: 'Tagalog' },
  { code: 'uk', label: 'Ukrainian', native: 'Українська' },
  { code: 'ro', label: 'Romanian', native: 'Română' },
  { code: 'cs', label: 'Czech', native: 'Čeština' },
  { code: 'el', label: 'Greek', native: 'Ελληνικά' },
  { code: 'sv', label: 'Swedish', native: 'Svenska' },
  { code: 'hu', label: 'Hungarian', native: 'Magyar' },
  { code: 'da', label: 'Danish', native: 'Dansk' },
  { code: 'fi', label: 'Finnish', native: 'Suomi' },
  { code: 'no', label: 'Norwegian', native: 'Norsk' },
  { code: 'sk', label: 'Slovak', native: 'Slovenčina' },
  { code: 'bg', label: 'Bulgarian', native: 'Български' },
  { code: 'hr', label: 'Croatian', native: 'Hrvatski' },
  { code: 'sr', label: 'Serbian', native: 'Српски' },
  { code: 'sl', label: 'Slovenian', native: 'Slovenščina' },
  { code: 'lt', label: 'Lithuanian', native: 'Lietuvių' },
  { code: 'lv', label: 'Latvian', native: 'Latviešu' },
  { code: 'et', label: 'Estonian', native: 'Eesti' },
  { code: 'ca', label: 'Catalan', native: 'Català' },
  { code: 'eu', label: 'Basque', native: 'Euskara' },
  { code: 'gl', label: 'Galician', native: 'Galego' },
  { code: 'is', label: 'Icelandic', native: 'Íslenska' },
  { code: 'ga', label: 'Irish', native: 'Gaeilge' },
  { code: 'cy', label: 'Welsh', native: 'Cymraeg' },
  { code: 'sq', label: 'Albanian', native: 'Shqip' },
  { code: 'mk', label: 'Macedonian', native: 'Македонски' },
  { code: 'bs', label: 'Bosnian', native: 'Bosanski' },
  { code: 'be', label: 'Belarusian', native: 'Беларуская' },
  { code: 'ka', label: 'Georgian', native: 'ქართული' },
  { code: 'hy', label: 'Armenian', native: 'Հայերեն' },
  { code: 'az', label: 'Azerbaijani', native: 'Azərbaycan' },
  { code: 'kk', label: 'Kazakh', native: 'Қазақ' },
  { code: 'uz', label: 'Uzbek', native: 'Oʻzbek' },
  { code: 'ky', label: 'Kyrgyz', native: 'Кыргызча' },
  { code: 'tg', label: 'Tajik', native: 'Тоҷикӣ' },
  { code: 'mn', label: 'Mongolian', native: 'Монгол' },
  { code: 'my', label: 'Myanmar (Burmese)', native: 'မြန်မာ' },
  { code: 'km', label: 'Khmer', native: 'ខ្មែរ' },
  { code: 'lo', label: 'Lao', native: 'ລາວ' },
  { code: 'sw', label: 'Swahili', native: 'Kiswahili' },
  { code: 'am', label: 'Amharic', native: 'አማርኛ' },
  { code: 'af', label: 'Afrikaans', native: 'Afrikaans' },
  { code: 'zu', label: 'Zulu', native: 'isiZulu' },
  { code: 'xh', label: 'Xhosa', native: 'isiXhosa' },
  { code: 'yo', label: 'Yoruba', native: 'Yorùbá' },
  { code: 'ig', label: 'Igbo', native: 'Igbo' },
  { code: 'ha', label: 'Hausa', native: 'Hausa' },
  { code: 'so', label: 'Somali', native: 'Soomaali' },
  { code: 'ps', label: 'Pashto', native: 'پښتو' },
  { code: 'ku', label: 'Kurdish', native: 'Kurdî' },
  { code: 'eo', label: 'Esperanto', native: 'Esperanto' },
  { code: 'la', label: 'Latin', native: 'Latina' },
  { code: 'bho', label: 'Bhojpuri', native: 'भोजपुरी' },
  { code: 'mai', label: 'Maithili', native: 'मैथिली' },
  { code: 'gom', label: 'Konkani', native: 'कोंकणी' },
  { code: 'doi', label: 'Dogri', native: 'डोगरी' },
  { code: 'dv', label: 'Dhivehi', native: 'ދިވެހި' },
  { code: 'mt', label: 'Maltese', native: 'Malti' },
  { code: 'yi', label: 'Yiddish', native: 'ייִדיש' },
  { code: 'jw', label: 'Javanese', native: 'Basa Jawa' },
  { code: 'su', label: 'Sundanese', native: 'Basa Sunda' },
  { code: 'ceb', label: 'Cebuano', native: 'Cebuano' },
  { code: 'hmn', label: 'Hmong', native: 'Hmoob' },
  { code: 'sm', label: 'Samoan', native: 'Gagana Samoa' },
  { code: 'haw', label: 'Hawaiian', native: 'ʻŌlelo Hawaiʻi' },
  { code: 'mi', label: 'Maori', native: 'Te Reo Māori' },
];

// Deduplicate BASE_LANGUAGES once
const UNIQUE_BASE_LANGUAGES = Array.from(
  new Map(BASE_LANGUAGES.map((l) => [l.code, l])).values()
);

function getDomainVariants() {
  const host = window.location.hostname;
  const variants = [null];
  if (host && host !== 'localhost' && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    variants.push(host, `.${host}`);
    const parts = host.split('.');
    if (parts.length > 2) {
      variants.push(`.${parts.slice(-2).join('.')}`);
    }
  }
  return variants;
}

function clearGoogTransCookies() {
  const expires = 'Thu, 01 Jan 1970 00:00:00 GMT';
  getDomainVariants().forEach((domain) => {
    const domainPart = domain ? `; domain=${domain}` : '';
    document.cookie = `googtrans=; expires=${expires}; path=/${domainPart}`;
  });
}

function setGoogTransCookie(code) {
  clearGoogTransCookies();
  if (!code || code === 'en') return;
  const val = `/en/${code}`;
  document.cookie = `googtrans=${val}; path=/; SameSite=Lax`;
  const host = window.location.hostname;
  if (host && host !== 'localhost' && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    document.cookie = `googtrans=${val}; domain=.${host}; path=/; SameSite=Lax`;
  }
}

function readCookieLanguage() {
  try {
    const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
    if (match?.[1]) {
      const parts = decodeURIComponent(match[1]).split('/');
      const code = parts[2];
      if (code && code !== 'en') return code;
    }
  } catch {}
  try {
    return localStorage.getItem(STORAGE_KEY) || 'en';
  } catch {
    return 'en';
  }
}

function isPageCurrentlyTranslated() {
  const cls = document.documentElement.classList;
  return cls.contains('translated-ltr') || cls.contains('translated-rtl');
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => readCookieLanguage());
  const [languages, setLanguages] = useState(UNIQUE_BASE_LANGUAGES);
  const [ready, setReady] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [scriptFailed, setScriptFailed] = useState(false);
  const pendingLangRef = useRef(null);
  const comboPollRef = useRef(null);

  const syncLanguagesFromCombo = useCallback(() => {
    const combo = document.querySelector('.goog-te-combo');
    if (!combo || !combo.options?.length) return false;

    const merged = new Map(UNIQUE_BASE_LANGUAGES.map((l) => [l.code, l]));
    Array.from(combo.options).forEach((opt) => {
      const code = opt.value?.trim();
      const label = opt.text?.trim();
      if (!code || !label || label.toLowerCase().includes('select language')) return;
      if (!merged.has(code)) {
        merged.set(code, { code, label, native: label });
      }
    });

    setLanguages(Array.from(merged.values()));
    setReady(true);
    return true;
  }, []);

  const applyComboLanguage = useCallback((code) => {
    const combo = document.querySelector('.goog-te-combo');
    if (!combo) return false;
    combo.value = code;
    combo.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }, []);

  // Load Google Translate script once on mount
  useEffect(() => {
    window.googleTranslateElementInit = () => {
      try {
        if (!window.google?.translate?.TranslateElement) return;
        const container = document.getElementById('google_translate_element');
        if (!container) return;
        container.innerHTML = '';
        new window.google.translate.TranslateElement(
          {
            pageLanguage: 'en',
            autoDisplay: false,
            multilanguagePage: true,
          },
          'google_translate_element'
        );
      } catch {
        setScriptFailed(true);
      }
    };

    const existing = document.getElementById(SCRIPT_ID);
    if (!existing) {
      const script = document.createElement('script');
      script.id = SCRIPT_ID;
      script.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      script.onerror = () => {
        setScriptFailed(true);
        setSwitching(false);
      };
      document.body.appendChild(script);
    } else if (window.google?.translate?.TranslateElement) {
      window.googleTranslateElementInit();
    }

    // Poll briefly until Google Translate populates .goog-te-combo
    let attempts = 0;
    comboPollRef.current = setInterval(() => {
      attempts += 1;
      if (syncLanguagesFromCombo()) {
        clearInterval(comboPollRef.current);
        comboPollRef.current = null;
        if (pendingLangRef.current && pendingLangRef.current !== 'en') {
          const next = pendingLangRef.current;
          pendingLangRef.current = null;
          setTimeout(() => {
            applyComboLanguage(next);
            setSwitching(false);
          }, 80);
        }
      } else if (attempts >= 40) {
        clearInterval(comboPollRef.current);
        comboPollRef.current = null;
      }
    }, 250);

    return () => {
      if (comboPollRef.current) {
        clearInterval(comboPollRef.current);
        comboPollRef.current = null;
      }
    };
  }, [syncLanguagesFromCombo, applyComboLanguage]);

  const changeLanguage = useCallback(
    (code) => {
      const target = code || 'en';
      if (target === language && !(target === 'en' && isPageCurrentlyTranslated())) {
        return;
      }

      try {
        localStorage.setItem(STORAGE_KEY, target);
      } catch {}

      setGoogTransCookie(target);
      setLanguage(target);

      // Returning to original English restores untouched React DOM nodes cleanly on reload.
      if (target === 'en') {
        if (isPageCurrentlyTranslated() || document.querySelector('.goog-te-combo')?.value) {
          window.location.reload();
        }
        return;
      }

      if (scriptFailed) {
        toast.error('Translation service unavailable. Please check internet connection or disable blockers.');
        return;
      }

      setSwitching(true);
      if (applyComboLanguage(target)) {
        setTimeout(() => setSwitching(false), 350);
        return;
      }

      // Script may still be initializing; apply automatically once ready
      pendingLangRef.current = target;
      setTimeout(() => {
        if (pendingLangRef.current === target) {
          pendingLangRef.current = null;
          setSwitching(false);
          if (!applyComboLanguage(target)) {
            window.location.reload();
          }
        }
      }, 4500);
    },
    [language, scriptFailed, applyComboLanguage]
  );

  const currentLanguage = useMemo(() => {
    return (
      languages.find((l) => l.code === language) || {
        code: language,
        label: language.toUpperCase(),
        native: language.toUpperCase(),
      }
    );
  }, [languages, language]);

  const value = useMemo(
    () => ({
      language,
      currentLanguage,
      languages,
      ready,
      switching,
      scriptFailed,
      changeLanguage,
    }),
    [language, currentLanguage, languages, ready, switching, scriptFailed, changeLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>
      {/* Offscreen Google Translate mount (must NOT be display:none so .goog-te-combo initializes) */}
      <div
        id="google_translate_element"
        className="notranslate"
        translate="no"
        aria-hidden="true"
      />
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
