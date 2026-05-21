import { I18n } from 'i18n-js';

import en from './en.json';
import es from './es.json';
import fr from './fr.json';
import ja from './ja.json';

const translations = {
  en,
  es,
  fr,
  ja,
};

const i18n = new I18n(translations);

// Default to 'en'. The auth store will override this dynamically once the user logs in.
i18n.locale = 'en';

// When a value is missing from a language it'll fallback to another language with the key present.
i18n.enableFallback = true;
i18n.defaultLocale = 'en';

export default i18n;
