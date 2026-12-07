import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import ar from '../locales/ar.js';
import en from '../locales/en.js';

const LanguageContext = createContext(null);

const STORAGE_KEY = 'gabal_library_lang';
const DEFAULT_LANGUAGE = 'ar';
const DICTIONARIES = { ar, en };

function getNestedValue(obj, path) {
  return path.split('.').reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'en' || saved === 'ar' ? saved : DEFAULT_LANGUAGE;
    } catch {
      return DEFAULT_LANGUAGE;
    }
  });

  const direction = language === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;

    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }, [language, direction]);

  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => (prev === 'ar' ? 'en' : 'ar'));
  }, []);

  const t = useCallback(
    (key, params) => {
      const dictionary = DICTIONARIES[language] || DICTIONARIES[DEFAULT_LANGUAGE];
      let value = getNestedValue(dictionary, key);

      if (value === undefined) {
        value = getNestedValue(DICTIONARIES.en, key) ?? key;
      }

      if (typeof value === 'string' && params) {
        return value.replace(/\{(\w+)\}/g, (_, token) =>
          params[token] !== undefined ? String(params[token]) : `{${token}}`
        );
      }

      return value;
    },
    [language]
  );

  const contextValue = useMemo(
    () => ({
      language,
      direction,
      isRtl: direction === 'rtl',
      setLanguage,
      toggleLanguage,
      t,
    }),
    [language, direction, toggleLanguage, t]
  );

  return <LanguageContext.Provider value={contextValue}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }

  return context;
}
