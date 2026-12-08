import React, { createContext, useContext, useState, useEffect } from 'react';

type Language = 'en' | 'ta';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const translations: Record<Language, Record<string, string>> = {
  en: {
    dashboard: 'Dashboard',
    attendance: 'Attendance Marking',
    reports: 'Reports',
    boostUp: 'Boost Up Approvals',
    studentRegistration: 'Student Registration',
    calendar: 'Calendar Module',
    masters: 'Master Screens',
    analytics: 'Smart Analytics',
    notifications: 'Notification Center',
    workflows: 'Workflow Approvals',
    portal: 'Student Portal',
    settings: 'Feature Settings',
    logout: 'Sign Out',
    save: 'Save Changes',
    cancel: 'Cancel',
    present: 'Present',
    absent: 'Absent',
    marked: 'Marked',
    pending: 'Pending',
    nonWorkingDay: 'Non-Working Day',
    searchPlaceholder: 'Search Reg No, Student, Module...',
  },
  ta: {
    dashboard: 'முகப்பு பலகை',
    attendance: 'வருகை பதிவு',
    reports: 'அறிக்கைகள்',
    boostUp: 'வருகை ஊக்க ஒப்புதல்',
    studentRegistration: 'மாணவர் சேர்க்கை',
    calendar: 'நாட்காட்டி தொகுதி',
    masters: 'முக்கிய தரவு மேலாண்மை',
    analytics: 'நுண்ணறிவு பகுப்பாய்வு',
    notifications: 'அறிவிப்பு மையம்',
    workflows: 'பணிப்பாய்வு ஒப்புதல்கள்',
    portal: 'மாணவர் தளம்',
    settings: 'அம்ச அமைப்புகள்',
    logout: 'வெளியேறு',
    save: 'சேமிக்க',
    cancel: 'ரத்து செய்',
    present: 'வந்தவர்',
    absent: 'வராதவர்',
    marked: 'பதிவு செய்யப்பட்டது',
    pending: 'நிலுவையில் உள்ளது',
    nonWorkingDay: 'வேலை இல்லாத நாள்',
    searchPlaceholder: 'பதிவு எண் அல்லது மாணவர் பெயரை தேடுக...',
  },
};

const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  setLanguage: () => {},
  t: (key: string) => key,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    return (localStorage.getItem('eduattend_lang') as Language) || 'en';
  });

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('eduattend_lang', lang);
  };

  const t = (key: string): string => {
    return translations[language][key] || translations['en'][key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
export default LanguageContext;
