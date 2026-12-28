/**
 * Authentic native-script astronomical & Panchang terminology tables
 * indexed identically to `src/engine/almanac.ts`:
 * - Tithi: 0..29 (0..14 Shukla, 15..29 Krishna; 14 = Purnima, 29 = Amavasya)
 * - Nakshatra: 0..26 (Ashwini .. Revati)
 * - Rashi: 0..11 (Mesha/Aries .. Meena/Pisces)
 */

const TITHI_DEVANAGARI_15 = [
  'प्रतिपदा', 'द्वितीया', 'तृतीया', 'चतुर्थी', 'पंचमी',
  'षष्ठी', 'सप्तमी', 'अष्टमी', 'नवमी', 'दशमी',
  'एकादशी', 'द्वादशी', 'त्रयोदशी', 'चतुर्दशी',
];

const TITHI_TAMIL_15 = [
  'பிரதமை', 'துவிதியை', 'திருதியை', 'சதுர்த்தி', 'பஞ்சமி',
  'சஷ்டி', 'சப்தமி', 'அஷ்டமி', 'நவமி', 'தசமி',
  'ஏகாதசி', 'துவாதசி', 'திரயோதசி', 'சதுர்தசி',
];

const TITHI_TELUGU_15 = [
  'పాడ్యమి', 'విదియ', 'తదియ', 'చవితి', 'పంచమి',
  'షష్ఠి', 'సప్తమి', 'అష్టమి', 'నవమి', 'దశమి',
  'ఏకాదశి', 'ద్వాదశి', 'త్రయోదశి', 'చతుర్దశి',
];

const TITHI_KANNADA_15 = [
  'ಪಾಡ್ಯ', 'ಬಿದಿಗೆ', 'ತದಿಗೆ', 'ಚೌತಿ', 'ಪಂಚಮಿ',
  'ಷಷ್ಠಿ', 'ಸಪ್ತಮಿ', 'ಅಷ್ಟಮಿ', 'ನವಮಿ', 'ದಶಮಿ',
  'ಏಕಾದಶಿ', 'ದ್ವಾದಶಿ', 'ತ್ರಯೋದಶಿ', 'ಚತುರ್ದಶಿ',
];

const TITHI_MALAYALAM_15 = [
  'പ്രഥമ', 'ദ്വിതീയ', 'തൃതീയ', 'ചതുർത്ഥി', 'പഞ്ചമി',
  'ഷഷ്ഠി', 'സപ്തമി', 'അഷ്ടമി', 'നവമി', 'ദശമി',
  'ഏകാദശി', 'ദ്വാദശി', 'ത്രയോദശി', 'ചതുർദ്ദശി',
];

const TITHI_BENGALI_15 = [
  'প্রতিপদ', 'দ্বিতীয়া', 'তৃতীয়া', 'চতুর্থী', 'পঞ্চমী',
  'ষষ্ঠী', 'সপ্তমী', 'অষ্টমী', 'নবমী', 'দশমী',
  'একাদশী', 'দ্বাদশী', 'ত্রয়োদশী', 'চতুর্দশী',
];

const TITHI_GUJARATI_15 = [
  'એકમ', 'બીજ', 'ત્રીજ', 'ચોથ', 'પાંચમ',
  'છઠ્ઠ', 'સાતમ', 'આઠમ', 'નોમ', 'દશમ',
  'અગિયારસ', 'બારસ', 'તેરસ', 'ચૌદશ',
];

const TITHI_PUNJABI_15 = [
  'ਏਕਮ', 'ਦੂਜ', 'ਤੀਜ', 'ਚੌਥ', 'ਪੰਚਮੀ',
  'ਛੇਵੀਂ', 'ਸਪਤਮੀ', 'ਅਸ਼ਟਮੀ', 'ਨੌਮੀ', 'ਦਸਮੀ',
  'ਇਕਾਦਸ਼ੀ', 'ਦੁਆਦਸ਼ੀ', 'ਤਰੋਦਸ਼ੀ', 'ਚੌਦਸ',
];

const PURNIMA_AMAVASYA: Record<string, [string, string]> = {
  hi: ['पूर्णिमा', 'अमावस्या'],
  mr: ['पौर्णिमा', 'अमावस्या'],
  sa: ['पूर्णिमा', 'अमावस्या'],
  ta: ['பௌர்ணமி', 'அமாவாசை'],
  te: ['పౌర్ణమి', 'అమావాస్య'],
  kn: ['ಹುಣ್ಣಿಮೆ', 'ಅಮಾವಾಸ್ಯೆ'],
  ml: ['പൗർണമി', 'അമാവാസി'],
  bn: ['পূর্ণিমা', 'অমাবস্যা'],
  gu: ['પૂનમ', 'અમાસ'],
  pa: ['ਪੂਰਨਮਾਸ਼ੀ', 'ਮੱਸਿਆ'],
};

const PAKSHA_LABELS: Record<string, [string, string]> = {
  hi: ['शुक्ल पक्ष', 'कृष्ण पक्ष'],
  mr: ['शुक्ल पक्ष', 'कृष्ण पक्ष'],
  sa: ['शुक्लपक्षः', 'कृष्णपक्षः'],
  ta: ['வளர்பிறை', 'தேய்பிறை'],
  te: ['శుక్ల పక్షం', 'కృష్ణ పక్షం'],
  kn: ['ಶುಕ್ಲ ಪಕ್ಷ', 'ಕೃಷ್ಣ ಪಕ್ಷ'],
  ml: ['ശുക്ല പക്ഷം', 'കൃഷ്ണ പക്ഷം'],
  bn: ['শুক্লপক্ষ', 'কৃষ্ণপক্ষ'],
  gu: ['સુદ પક્ષ', 'વદ પક્ષ'],
  pa: ['ਸ਼ੁਕਲ ਪੱਖ', 'ਕ੍ਰਿਸ਼ਨ ਪੱਖ'],
};

const NAKSHATRA_TABLES: Record<string, string[]> = {
  hi: [
    'अश्विनी', 'भरणी', 'कृत्तिका', 'रोहिणी', 'मृगशिरा', 'आर्द्रा',
    'पुनर्वसु', 'पुष्य', 'आश्लेषा', 'मघा', 'पूर्व फाल्गुनी', 'उत्तर फाल्गुनी',
    'हस्त', 'चित्रा', 'स्वाती', 'विशाखा', 'अनुराधा', 'ज्येष्ठा',
    'मूल', 'पूर्वाषाढ़ा', 'उत्तराषाढ़ा', 'श्रवण', 'धनिष्ठा',
    'शतभिषा', 'पूर्व भाद्रपद', 'उत्तर भाद्रपद', 'रेवती',
  ],
  ta: [
    'அஸ்வினி', 'பரணி', 'கார்த்திகை', 'ரோகிணி', 'மிருகசீரிடம்', 'திருவாதிரை',
    'புனர்பூசம்', 'பூசம்', 'ஆயில்யம்', 'மகம்', 'பூரம்', 'உத்திரம்',
    'ஹஸ்தம்', 'சித்திரை', 'சுவாதி', 'விசாகம்', 'அனுஷம்', 'கேட்டை',
    'மூலம்', 'பூராடம்', 'உத்திராடம்', 'திருவோணம்', 'அவிட்டம்',
    'சதயம்', 'பூரட்டாதி', 'உத்திரட்டாதி', 'ரேவதி',
  ],
  te: [
    'అశ్విని', 'భరణి', 'కృత్తిక', 'రోహిణి', 'మృగశిర', 'ఆర్ద్ర',
    'పునర్వసు', 'పుష్యమి', 'ఆశ్లేష', 'మఘ', 'పూర్వ ఫల్గుణి', 'ఉత్తర ఫల్గుణి',
    'హస్త', 'చిత్త', 'స్వాతి', 'విశాఖ', 'అనూరాధ', 'జ్యేష్ఠ',
    'మూల', 'పూర్వాషాఢ', 'ఉత్తరాషాఢ', 'శ్రవణం', 'ధనిష్ఠ',
    'శతభిషం', 'పూర్వాభాద్ర', 'ఉత్తరాభాద్ర', 'రేవతి',
  ],
  kn: [
    'ಅಶ್ವಿನಿ', 'ಭರಣಿ', 'ಕೃತ್ತಿಕಾ', 'ರೋಹಿಣಿ', 'ಮೃಗಶಿರಾ', 'ಆರ್ದ್ರಾ',
    'ಪುನರ್ವಸು', 'ಪುಷ್ಯ', 'ಆಶ್ಲೇಷ', 'ಮಘ', 'ಪೂರ್ವ ಫಲ್ಗುಣಿ', 'ಉತ್ತರ ಫಲ್ಗುಣಿ',
    'ಹಸ್ತ', 'ಚಿತ್ತಾ', 'ಸ್ವಾತಿ', 'ವಿಶಾಖಾ', 'ಅನುರಾಧಾ', 'ಜ್ಯೇಷ್ಠಾ',
    'ಮೂಲ', 'ಪೂರ್ವಾಷಾಢ', 'ಉತ್ತರಾಷಾಢ', 'ಶ್ರವಣ', 'ಧನಿಷ್ಠಾ',
    'ಶತಭಿಷಾ', 'ಪೂರ್ವಾಭಾದ್ರ', 'ಉತ್ತರಾಭಾದ್ರ', 'ರೇವತಿ',
  ],
  ml: [
    'അശ്വതി', 'ഭരണി', 'കാർത്തിക', 'രോഹിണി', 'മകയിരം', 'തിരുവാതിര',
    'പുണർതം', 'പൂയം', 'ആയില്യം', 'മകം', 'പൂരം', 'ഉത്രം',
    'അത്തം', 'ചിത്തിര', 'ചോതി', 'വിശാഖം', 'അനിഴം', 'തൃക്കേട്ട',
    'മൂലം', 'പൂരാടം', 'ഉത്രാടം', 'തിരുവോണം', 'അവിട്ടം',
    'ചതയം', 'പൂരുരുട്ടാതി', 'ഉത്രട്ടാതി', 'രേവതി',
  ],
  bn: [
    'অশ্বিনী', 'ভরণী', 'কৃত্তিকা', 'রোহিণী', 'মৃগশিরা', 'আর্দ্রা',
    'পুনর্বসু', 'পুষ্যা', 'অশ্লেষা', 'মঘা', 'পূর্বফল্গুনী', 'উত্তরফল্গুনী',
    'হস্তা', 'চিত্রা', 'স্বাতী', 'বিশাখা', 'অনুরাধা', 'জ্যেষ্ঠা',
    'মূলা', 'পূর্বাষাঢ়া', 'উত্তরাষাঢ়া', 'শ্রবণা', 'ধনিষ্ঠা',
    'শতভিষা', 'পূর্বভাদ্রপদ', 'উত্তরভাদ্রপদ', 'রেবতী',
  ],
  gu: [
    'અશ્વિની', 'ભરણી', 'કૃત્તિકા', 'રોહિણી', 'મૃગશીર્ષ', 'આર્દ્રા',
    'પુનર્વસુ', 'પુષ્ય', 'આશ્લેષા', 'મઘા', 'પૂર્વાફાલ્ગુની', 'ઉત્તરાફાલ્ગુની',
    'હસ્ત', 'ચિત્રા', 'સ્વાતિ', 'વિશાખા', 'અનુરાધા', 'જ્યેષ્ઠા',
    'મૂળ', 'પૂર્વાષાઢા', 'ઉત્તરાષાઢા', 'શ્રવણ', 'ધનિષ્ઠા',
    'શતભિષા', 'પૂર્વાભાદ્રપદ', 'ઉત્તરાભાદ્રપદ', 'રેવતી',
  ],
  pa: [
    'ਅਸ਼ਵਿਨੀ', 'ਭਰਣੀ', 'ਕ੍ਰਿਤਿਕਾ', 'ਰੋਹਿਣੀ', 'ਮ੍ਰਿਗਸ਼ਿਰਾ', 'ਆਰਦ੍ਰਾ',
    'ਪੁਨਰਵਸੂ', 'ਪੁਸ਼ਯ', 'ਅਸ਼ਲੇਸ਼ਾ', 'ਮਘਾ', 'ਪੂਰਵਾ ਫਾਲਗੁਨੀ', 'ਉੱਤਰਾ ਫਾਲਗੁਨੀ',
    'ਹਸਤ', 'ਚਿੱਤਰਾ', 'ਸਵਾਤੀ', 'ਵਿਸ਼ਾਖਾ', 'ਅਨੁਰਾਧਾ', 'ਜਯੇਸ਼ਠਾ',
    'ਮੂਲ', 'ਪੂਰਵਾਸ਼ਾੜਾ', 'ਉੱਤਰਾਸ਼ਾੜਾ', 'ਸ਼੍ਰਵਣ', 'ਧਨਿਸ਼ਠਾ',
    'ਸ਼ਤਭਿਸ਼ਾ', 'ਪੂਰਵਾਭਾਦਰਪਦ', 'ਉੱਤਰਾਭਾਦਰਪਦ', 'ਰੇਵਤੀ',
  ],
};

const RASHI_TABLES: Record<string, string[]> = {
  hi: ['मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुम्भ', 'मीन'],
  ta: ['மேஷம்', 'ரிஷபம்', 'மிதுனம்', 'கடகம்', 'சிம்மம்', 'கன்னி', 'துலாம்', 'விருச்சிகம்', 'தனுசு', 'மகரம்', 'கும்பம்', 'மீனம்'],
  te: ['మేషం', 'వృషభం', 'మిథునం', 'కర్కాటకం', 'సింహం', 'కన్య', 'తుల', 'వృశ్చికం', 'ధనుస్సు', 'మకరం', 'కుంభం', 'మీనం'],
  kn: ['ಮೇಷ', 'ವೃಷಭ', 'ಮಿಥುನ', 'ಕರ್ಕಾಟಕ', 'ಸಿಂಹ', 'ಕನ್ಯಾ', 'ತುಲಾ', 'ವೃಶ್ಚಿಕ', 'ಧನು', 'ಮಕರ', 'ಕುಂಭ', 'ಮೀನ'],
  ml: ['മേടം', 'ഇടവം', 'മിഥുനം', 'കർക്കടകം', 'ചിങ്ങം', 'കന്നി', 'തുലാം', 'വൃശ്ചികം', 'ധനു', 'മകരം', 'കുംഭം', 'മീനം'],
  bn: ['মেষ', 'বৃষ', 'মিথুন', 'কর্কট', 'সিংহ', 'কন্যা', 'তুলা', 'বৃশ্চিক', 'ধনু', 'মকর', 'কুম্ভ', 'মীন'],
  gu: ['મેષ', 'વૃષભ', 'મિથુન', 'કર્ક', 'સિંહ', 'કન્યા', 'તુલા', 'વૃશ્ચિક', 'ધન', 'મકર', 'કુંભ', 'મીન'],
  pa: ['ਮੇਖ', 'ਬ੍ਰਿਖ', 'ਮਿਥੁਨ', 'ਕਰਕ', 'ਸਿੰਘ', 'ਕੰਨਿਆ', 'ਤੁਲਾ', 'ਬ੍ਰਿਸ਼ਚਕ', 'ਧਨ', 'ਮਕਰ', 'ਕੁੰਭ', 'ਮੀਨ'],
  'zh-CN': ['白羊座 ♈', '金牛座 ♉', '双子座 ♊', '巨蟹座 ♋', '狮子座 ♌', '处女座 ♍', '天秤座 ♎', '天蝎座 ♏', '射手座 ♐', '摩羯座 ♑', '水瓶座 ♒', '双鱼座 ♓'],
  'zh-TW': ['白羊座 ♈', '金牛座 ♉', '雙子座 ♊', '巨蟹座 ♋', '獅子座 ♌', '處女座 ♍', '天秤座 ♎', '天蠍座 ♏', '射手座 ♐', '摩羯座 ♑', '水瓶座 ♒', '雙魚座 ♓'],
  ja: ['牡羊座 ♈', '牡牛座 ♉', '双子座 ♊', '蟹座 ♋', '獅子座 ♌', '乙女座 ♍', '天秤座 ♎', '蠍座 ♏', '射手座 ♐', '山羊座 ♑', '水瓶座 ♒', '魚座 ♓'],
  ar: ['الحمل ♈', 'الثور ♉', 'الجوزاء ♊', 'السرطان ♋', 'الأسد ♌', 'العذراء ♍', 'الميزان ♎', 'العقرب ♏', 'القوس ♐', 'الجدي ♑', 'الدلو ♒', 'الحوت ♓'],
  es: ['Aries ♈', 'Tauro ♉', 'Géminis ♊', 'Cáncer ♋', 'Leo ♌', 'Virgo ♍', 'Libra ♎', 'Escorpio ♏', 'Sagitario ♐', 'Capricornio ♑', 'Acuario ♒', 'Piscis ♓'],
  fr: ['Bélier ♈', 'Taureau ♉', 'Gémeaux ♊', 'Cancer ♋', 'Lion ♌', 'Vierge ♍', 'Balance ♎', 'Scorpion ♏', 'Sagittaire ♐', 'Capricorne ♑', 'Verseau ♒', 'Poissons ♓'],
  de: ['Widder ♈', 'Stier ♉', 'Zwillinge ♊', 'Krebs ♋', 'Löwe ♌', 'Jungfrau ♍', 'Waage ♎', 'Skorpion ♏', 'Schütze ♐', 'Steinbock ♑', 'Wassermann ♒', 'Fische ♓'],
  it: ['Ariete ♈', 'Toro ♉', 'Gemelli ♊', 'Cancro ♋', 'Leone ♌', 'Vergine ♍', 'Bilancia ♎', 'Scorpione ♏', 'Sagittario ♐', 'Capricorno ♑', 'Acquario ♒', 'Pesci ♓'],
  pt: ['Áries ♈', 'Touro ♉', 'Gêmeos ♊', 'Câncer ♋', 'Leão ♌', 'Virgem ♍', 'Libra ♎', 'Escorpião ♏', 'Sagitário ♐', 'Capricórnio ♑', 'Aquário ♒', 'Peixes ♓'],
  sv: ['Väduren ♈', 'Oxen ♉', 'Tvillingarna ♊', 'Kräftan ♋', 'Lejonet ♌', 'Jungfrun ♍', 'Vågen ♎', 'Skorpionen ♏', 'Skytten ♐', 'Stenbocken ♑', 'Vattumannen ♒', 'Fiskarna ♓'],
  tr: ['Koç ♈', 'Boğa ♉', 'İkizler ♊', 'Yengeç ♋', 'Aslan ♌', 'Başak ♍', 'Terazi ♎', 'Akrep ♏', 'Yay ♐', 'Oğlak ♑', 'Kova ♒', 'Balık ♓'],
  el: ['Κριός ♈', 'Ταύρος ♉', 'Δίδυμοι ♊', 'Καρκίνος ♋', 'Λέων ♌', 'Παρθένος ♍', 'Ζυγός ♎', 'Σκορπιός ♏', 'Τοξότης ♐', 'Αιγόκερως ♑', 'Υδροχόος ♒', 'Ιχθύες ♓'],
  he: ['טלה ♈', 'שור ♉', 'תאומים ♊', 'סרטן ♋', 'אריה ♌', 'בתולה ♍', 'מאזניים ♎', 'עקרב ♏', 'קשת ♐', 'גדי ♑', 'דלי ♒', 'דגים ♓'],
  th: ['ราศีเมษ ♈', 'ราศีพฤษภ ♉', 'ราศีเมถุน ♊', 'ราศีกรกฎ ♋', 'ราศีสิงห์ ♌', 'ราศีกันย์ ♍', 'ราศีตุลย์ ♎', 'ราศีพิจิก ♏', 'ราศีธนู ♐', 'ราศีมังกร ♑', 'ราศีกุมภ์ ♒', 'ราศีมีน ♓'],
  ru: ['Овен ♈', 'Телец ♉', 'Близнецы ♊', 'Рак ♋', 'Лев ♌', 'Дева ♍', 'Весы ♎', 'Скорпион ♏', 'Стрелец ♐', 'Козерог ♑', 'Водолей ♒', 'Рыбы ♓'],
};

const LAHIRI_LABEL: Record<string, string> = {
  hi: 'लाहिड़ी',
  mr: 'लाहिरी',
  sa: 'लाहिरी',
  ta: 'லாஹிரி',
  te: 'లాహిరి',
  kn: 'ಲಾಹಿರಿ',
  ml: 'ലാഹിരി',
  bn: 'লাহিড়ী',
  gu: 'લાહિરી',
  pa: 'ਲਾਹਿਰੀ',
};

export function getLocalizedTithi(lang: string, tithiIdx: number, fallbackEn: string): string {
  const idx = ((tithiIdx % 30) + 30) % 30;
  const pa = PURNIMA_AMAVASYA[lang];
  if (idx === 14 && pa) return pa[0];
  if (idx === 29 && pa) return pa[1];
  const dayInPaksha = idx % 15;
  if (lang === 'hi' || lang === 'mr' || lang === 'sa') return TITHI_DEVANAGARI_15[dayInPaksha] || fallbackEn;
  if (lang === 'ta') return TITHI_TAMIL_15[dayInPaksha] || fallbackEn;
  if (lang === 'te') return TITHI_TELUGU_15[dayInPaksha] || fallbackEn;
  if (lang === 'kn') return TITHI_KANNADA_15[dayInPaksha] || fallbackEn;
  if (lang === 'ml') return TITHI_MALAYALAM_15[dayInPaksha] || fallbackEn;
  if (lang === 'bn') return TITHI_BENGALI_15[dayInPaksha] || fallbackEn;
  if (lang === 'gu') return TITHI_GUJARATI_15[dayInPaksha] || fallbackEn;
  if (lang === 'pa') return TITHI_PUNJABI_15[dayInPaksha] || fallbackEn;
  return fallbackEn;
}

export function getLocalizedPaksha(lang: string, isShukla: boolean): string {
  const pair = PAKSHA_LABELS[lang];
  if (pair) return isShukla ? pair[0] : pair[1];
  return isShukla ? 'Shukla' : 'Krishna';
}

export function getLocalizedNakshatra(lang: string, nakIdx: number, fallbackEn: string): string {
  const key = lang === 'mr' || lang === 'sa' ? 'hi' : lang;
  const table = NAKSHATRA_TABLES[key];
  if (!table) return fallbackEn;
  return table[((nakIdx % 27) + 27) % 27] || fallbackEn;
}

export function getLocalizedRashi(lang: string, rashiIdx: number, fallbackEn: string): string {
  const key = lang === 'mr' || lang === 'sa' ? 'hi' : lang;
  const table = RASHI_TABLES[key];
  if (!table) return fallbackEn;
  return table[((rashiIdx % 12) + 12) % 12] || fallbackEn;
}

export function getLocalizedLahiri(lang: string): string {
  return LAHIRI_LABEL[lang] || 'Lahiri';
}

const YOGA_TABLES: Record<string, string[]> = {
  hi: [
    'विष्कम्भ', 'प्रीति', 'आयुष्मान्', 'सौभाग्य', 'शोभन', 'अतिगण्ड',
    'सुकर्मा', 'धृति', 'शूल', 'गण्ड', 'वृद्धि', 'ध्रुव',
    'व्याघात', 'हर्षण', 'वज्र', 'सिद्धि', 'व्यतीपात', 'वरीयान्',
    'परिघ', 'शिव', 'सिद्ध', 'साध्य', 'शुभ', 'शुक्ल',
    'ब्रह्म', 'इन्द्र', 'वैधृति',
  ],
  ta: [
    'விஷ்கம்பம்', 'பிரீதி', 'ஆயுஷ்மான்', 'சௌபாக்கியம்', 'சோபனம்', 'அதிகண்டம்',
    'சுகர்மம்', 'திருதி', 'சூலம்', 'கண்டம்', 'விருத்தி', 'துருவம்',
    'வியாகாதம்', 'ஹர்ஷணம்', 'வஜ்ரம்', 'சித்தி', 'வியதீபாதம்', 'வரியான்',
    'பரிகம்', 'சிவம்', 'சித்தம்', 'சாத்தியம்', 'சுபம்', 'சுக்லம்',
    'பிரம்மம்', 'இந்திரம்', 'வைதிருதி',
  ],
  te: [
    'విష్కంభ', 'ప్రీతి', 'ఆయుష్మాన్', 'సౌభాగ్య', 'శోభన', 'అతిగండ',
    'సుకర్మ', 'ధృతి', 'శూల', 'గండ', 'వృద్ధి', 'ధ్రువ',
    'వ్యాఘాత', 'హర్షణ', 'వజ్ర', 'సిద్ధి', 'వ్యతీపాత', 'వరీయాన్',
    'పరిఘ', 'శివ', 'సిద్ధ', 'సాధ్య', 'శుభ', 'శుక్ల',
    'బ్రహ్మ', 'ఇంద్ర', 'వైధృతి',
  ],
  kn: [
    'ವಿಷ್ಕಂಭ', 'ಪ್ರೀತಿ', 'ಆಯುಷ್ಮಾನ್', 'ಸೌಭಾಗ್ಯ', 'ಶೋಭನ', 'ಅತಿಗಂಡ',
    'ಸುಕರ್ಮ', 'ಧೃತಿ', 'ಶೂಲ', 'ಗಂಡ', 'ವೃದ್ಧಿ', 'ಧ್ರುವ',
    'ವ್ಯಾಘಾತ', 'ಹರ್ಷಣ', 'ವಜ್ರ', 'ಸಿದ್ಧಿ', 'ವ್ಯತೀಪಾತ', 'ವರೀಯಾನ್',
    'ಪರಿಘ', 'ಶಿವ', 'ಸಿದ್ಧ', 'ಸಾಧ್ಯ', 'ಶುಭ', 'ಶುಕ್ಲ',
    'ಬ್ರಹ್ಮ', 'ಇಂದ್ರ', 'ವೈಧೃತಿ',
  ],
  ml: [
    'വിഷ്കംഭം', 'പ്രീതി', 'ആയുഷ്മാൻ', 'സൗഭാഗ്യം', 'ശോഭനം', 'അതിഗണ്ഡം',
    'സുകർമ്മം', 'ധൃതി', 'ശൂലം', 'ഗണ്ഡം', 'വൃദ്ധി', 'ധ്രുവം',
    'വ്യാഘാതം', 'ഹർഷണം', 'വജ്രം', 'സിദ്ധി', 'വ്യതീപാതം', 'വരീയാൻ',
    'പരിഘം', 'ശിവം', 'സിദ്ധം', 'സാധ്യം', 'ശുഭം', 'ശുക്ലം',
    'ബ്രഹ്മം', 'ഇന്ദ്രം', 'വൈധൃതി',
  ],
  bn: [
    'বিষ্কম্ভ', 'প্রীতি', 'আয়ুষ্মান', 'সৌভাগ্য', 'শোভন', 'অতিগণ্ড',
    'সুকর্মা', 'ধৃতি', 'শূল', 'গণ্ড', 'বৃদ্ধি', 'ধ্রুব',
    'ব্যাঘাত', 'হর্ষণ', 'বজ্র', 'সিদ্ধি', 'ব্যতীপাত', 'বরীয়ান',
    'পরিঘ', 'শিব', 'সিদ্ধ', 'সাধ্য', 'শুভ', 'শুক্ল',
    'ব্রহ্ম', 'ইন্দ্র', 'বৈধৃতি',
  ],
  gu: [
    'વિષ્કંભ', 'પ્રીતિ', 'આયુષ્માન', 'સૌભાગ્ય', 'શોભન', 'અતિગંડ',
    'સુકર્મા', 'ધૃતિ', 'શૂળ', 'ગંડ', 'વૃદ્ધિ', 'ધ્રુવ',
    'વ્યાઘાત', 'હર્ષણ', 'વજ્ર', 'સિદ્ધિ', 'વ્યતીપાત', 'વરીયાન',
    'પરિઘ', 'શિવ', 'સિદ્ધ', 'સાધ્ય', 'શુભ', 'શુક્લ',
    'બ્રહ્મ', 'ઇન્દ્ર', 'વૈધૃતિ',
  ],
  pa: [
    'ਵਿਸ਼ਕੰਭ', 'ਪ੍ਰੀਤੀ', 'ਆਯੁਸ਼ਮਾਨ', 'ਸੌਭਾਗਯ', 'ਸ਼ੋਭਨ', 'ਅਤਿਗੰਡ',
    'ਸੁਕਰਮਾ', 'ਧ੍ਰਿਤੀ', 'ਸ਼ੂਲ', 'ਗੰਡ', 'ਵ੍ਰਿਧੀ', 'ਧ੍ਰੁਵ',
    'ਵਿਆਘਾਤ', 'ਹਰਸ਼ਣ', 'ਵਜਰ', 'ਸਿੱਧੀ', 'ਵਿਅਤੀਪਾਤ', 'ਵਰੀਆਨ',
    'ਪਰਿਘ', 'ਸ਼ਿਵ', 'ਸਿੱਧ', 'ਸਾਧਯ', 'ਸ਼ੁਭ', 'ਸ਼ੁਕਲ',
    'ਬ੍ਰਹਮ', 'ਇੰਦਰ', 'ਵੈਧ੍ਰਿਤੀ',
  ],
};

// 11 Karanas keyed by canonical English key
const KARANA_TABLES: Record<string, Record<string, string>> = {
  hi: {
    Bava: 'बव', Balava: 'बालव', Kaulava: 'कौलव', Taitila: 'तैतिल', Garaja: 'गरज',
    Vanija: 'वणिज', 'Vishti (Bhadra)': 'विष्टि (भद्रा)', Shakuni: 'शकुनि',
    Chatushpada: 'चतुष्पाद', Naga: 'नाग', Kimstughna: 'किंस्तुघ्न',
  },
  ta: {
    Bava: 'பவம்', Balava: 'பாலவம்', Kaulava: 'கௌலவம்', Taitila: 'தைதுலம்', Garaja: 'கரசை',
    Vanija: 'வணிசை', 'Vishti (Bhadra)': 'பத்திரை (விஷ்டி)', Shakuni: 'சகுனி',
    Chatushpada: 'சதுஷ்பாதம்', Naga: 'நாகவம்', Kimstughna: 'கிம்ஸ்துக்னம்',
  },
  te: {
    Bava: 'బవ', Balava: 'బాలవ', Kaulava: 'కౌలవ', Taitila: 'తైతిల', Garaja: 'గరజ',
    Vanija: 'వణిజ', 'Vishti (Bhadra)': 'విష్టి (భద్ర)', Shakuni: 'శకుని',
    Chatushpada: 'చతుష్పాద', Naga: 'నాగ', Kimstughna: 'కింస్తుఘ్న',
  },
  kn: {
    Bava: 'ಬವ', Balava: 'ಬಾಲವ', Kaulava: 'ಕೌಲವ', Taitila: 'ತೈತಿಲ', Garaja: 'ಗರಜ',
    Vanija: 'ವಣಿಜ', 'Vishti (Bhadra)': 'ವಿಷ್ಟಿ (ಭದ್ರ)', Shakuni: 'ಶಕುನಿ',
    Chatushpada: 'ಚತುಷ್ಪಾದ', Naga: 'ನಾಗ', Kimstughna: 'ಕಿಂಸ್ತುಘ್ನ',
  },
  ml: {
    Bava: 'ബവം', Balava: 'ബാലവം', Kaulava: 'കൗലവം', Taitila: 'തൈതിലം', Garaja: 'ഗരജം',
    Vanija: 'വണിജം', 'Vishti (Bhadra)': 'വിഷ്ടി (ഭദ്ര)', Shakuni: 'ശകുനി',
    Chatushpada: 'ചതുഷ്പാദം', Naga: 'നാഗം', Kimstughna: 'കിംസ്തുഘ്നം',
  },
  bn: {
    Bava: 'বব', Balava: 'বালব', Kaulava: 'কৌলব', Taitila: 'তৈতিল', Garaja: 'গরজ',
    Vanija: 'বণিক', 'Vishti (Bhadra)': 'বিষ্টি (ভদ্রা)', Shakuni: 'শকুনি',
    Chatushpada: 'চতুষ্পদ', Naga: 'নাগ', Kimstughna: 'কিংস্তুঘ্ন',
  },
  gu: {
    Bava: 'બવ', Balava: 'બાલવ', Kaulava: 'કૌલવ', Taitila: 'તૈતિલ', Garaja: 'ગરજ',
    Vanija: 'વણિજ', 'Vishti (Bhadra)': 'વિષ્ટિ (ભદ્રા)', Shakuni: 'શકુનિ',
    Chatushpada: 'ચતુષ્પાદ', Naga: 'નાગ', Kimstughna: 'કિંસ્તુઘ્ન',
  },
  pa: {
    Bava: 'ਬਵ', Balava: 'ਬਾਲਵ', Kaulava: 'ਕੌਲਵ', Taitila: 'ਤੈਤਿਲ', Garaja: 'ਗਰਜ',
    Vanija: 'ਵਣਿਜ', 'Vishti (Bhadra)': 'ਵਿਸ਼ਟੀ (ਭਦਰਾ)', Shakuni: 'ਸ਼ਕੁਨੀ',
    Chatushpada: 'ਚਤੁਸ਼ਪਾਦ', Naga: 'ਨਾਗ', Kimstughna: 'ਕਿੰਸਤੁਘਨ',
  },
};

const GRAHA_TABLES: Record<string, Record<string, string>> = {
  hi: { sun: 'सूर्य', moon: 'चन्द्र', mercury: 'बुध', venus: 'शुक्र', mars: 'मंगल', jupiter: 'गुरु', saturn: 'शनि', rahu: 'राहु', ketu: 'केतु' },
  ta: { sun: 'சூரியன்', moon: 'சந்திரன்', mercury: 'புதன்', venus: 'சுக்கிரன்', mars: 'செவ்வாய்', jupiter: 'குரு', saturn: 'சனி', rahu: 'ராகு', ketu: 'கேது' },
  te: { sun: 'సూర్యుడు', moon: 'చంద్రుడు', mercury: 'బుధుడు', venus: 'శుక్రుడు', mars: 'కుజుడు', jupiter: 'గురుడు', saturn: 'శని', rahu: 'రాహువు', ketu: 'కేతువు' },
  kn: { sun: 'ಸೂರ್ಯ', moon: 'ಚಂದ್ರ', mercury: 'ಬುಧ', venus: 'ಶುಕ್ರ', mars: 'ಮಂಗಳ', jupiter: 'ಗುರು', saturn: 'ಶನಿ', rahu: 'ರಾಹು', ketu: 'ಕೇತು' },
  ml: { sun: 'സൂര്യൻ', moon: 'ചന്ദ്രൻ', mercury: 'ബുധൻ', venus: 'ശുക്രൻ', mars: 'ചൊവ്വ', jupiter: 'വ്യാഴം', saturn: 'ശനി', rahu: 'രാഹു', ketu: 'കേതു' },
  bn: { sun: 'সূর্য', moon: 'চন্দ্র', mercury: 'বুধ', venus: 'শুক্র', mars: 'মঙ্গল', jupiter: 'বৃহস্পতি', saturn: 'শনি', rahu: 'রাহু', ketu: 'কেতু' },
  gu: { sun: 'સૂર્ય', moon: 'ચંદ્ર', mercury: 'બુધ', venus: 'શુક્ર', mars: 'મંગળ', jupiter: 'ગુરુ', saturn: 'શનિ', rahu: 'રાહુ', ketu: 'કેતુ' },
  pa: { sun: 'ਸੂਰਜ', moon: 'ਚੰਦਰਮਾ', mercury: 'ਬੁੱਧ', venus: 'ਸ਼ੁੱਕਰ', mars: 'ਮੰਗਲ', jupiter: 'ਗੁਰੂ', saturn: 'ਸ਼ਨੀ', rahu: 'ਰਾਹੂ', ketu: 'ਕੇਤੂ' },
  'zh-CN': { sun: '太阳', moon: '月亮', mercury: '水星', venus: '金星', mars: '火星', jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星', pluto: '冥王星', rahu: '北交点', ketu: '南交点' },
  'zh-TW': { sun: '太陽', moon: '月亮', mercury: '水星', venus: '金星', mars: '火星', jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星', pluto: '冥王星', rahu: '北交點', ketu: '南交點' },
  ja: { sun: '太陽', moon: '月', mercury: '水星', venus: '金星', mars: '火星', jupiter: '木星', saturn: '土星', uranus: '天王星', neptune: '海王星', pluto: '冥王星', rahu: 'ドラゴンヘッド', ketu: 'ドラゴンテイル' },
  ar: { sun: 'الشمس', moon: 'القمر', mercury: 'عطارد', venus: 'الزهرة', mars: 'المريخ', jupiter: 'المشتري', saturn: 'زحل', uranus: 'أورانوس', neptune: 'نبتون', pluto: 'بلوتو', rahu: 'العقدة الشمالية', ketu: 'العقدة الجنوبية' },
  es: { sun: 'Sol', moon: 'Luna', mercury: 'Mercurio', venus: 'Venus', mars: 'Marte', jupiter: 'Júpiter', saturn: 'Saturno', uranus: 'Urano', neptune: 'Neptuno', pluto: 'Plutón', rahu: 'Nodo Norte', ketu: 'Nodo Sur' },
  fr: { sun: 'Soleil', moon: 'Lune', mercury: 'Mercure', venus: 'Vénus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturne', uranus: 'Uranus', neptune: 'Neptune', pluto: 'Pluton', rahu: 'Nœud Nord', ketu: 'Nœud Sud' },
  de: { sun: 'Sonne', moon: 'Mond', mercury: 'Merkur', venus: 'Venus', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptun', pluto: 'Pluto', rahu: 'Nordknoten', ketu: 'Südknoten' },
  ru: { sun: 'Солнце', moon: 'Луна', mercury: 'Меркурий', venus: 'Венера', mars: 'Марс', jupiter: 'Юпитер', saturn: 'Сатурн', uranus: 'Уран', neptune: 'Нептун', pluto: 'Плутон', rahu: 'Сев. узел', ketu: 'Юж. узел' },
};

export function getLocalizedYoga(lang: string, yogaIdx: number, fallbackEn: string): string {
  const key = lang === 'mr' || lang === 'sa' ? 'hi' : lang;
  const table = YOGA_TABLES[key];
  if (!table) return fallbackEn;
  return table[((yogaIdx % 27) + 27) % 27] || fallbackEn;
}

export function getLocalizedKarana(lang: string, karanaEn: string): string {
  const key = lang === 'mr' || lang === 'sa' ? 'hi' : lang;
  const map = KARANA_TABLES[key];
  return map?.[karanaEn] || karanaEn;
}

export function getLocalizedGraha(lang: string, bodyId: string, fallbackEn: string): string {
  const key = lang === 'mr' || lang === 'sa' ? 'hi' : lang;
  const map = GRAHA_TABLES[key];
  return map?.[bodyId] || fallbackEn;
}

const PADA_LABEL: Record<string, string> = {
  hi: 'पाद',
  ta: 'பாதம்',
  te: 'పాదం',
  kn: 'ಪಾದ',
  ml: 'പാദം',
  mr: 'चरण',
  bn: 'পদ',
  gu: 'ચરણ',
  pa: 'ਚਰਣ',
  sa: 'पादः',
};

export function getLocalizedPada(lang: string): string {
  return PADA_LABEL[lang] || 'Pada';
}

// 24 Solar Terms (Jieqi / Sekki) indexed 0 = Spring Equinox (Chunfen) .. 23 = Jingzhe
const SOLAR_TERMS_ZH_CN = [
  '春分', '清明', '谷雨', '立夏', '小满', '芒种',
  '夏至', '小暑', '大暑', '立秋', '处暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪',
  '冬至', '小寒', '大寒', '立春', '雨水', '惊蛰',
];

const SOLAR_TERMS_ZH_TW = [
  '春分', '清明', '穀雨', '立夏', '小滿', '芒種',
  '夏至', '小暑', '大暑', '立秋', '處暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪',
  '冬至', '小寒', '大寒', '立春', '雨水', '驚蟄',
];

const SOLAR_TERMS_JA = [
  '春分', '清明', '穀雨', '立夏', '小満', '芒種',
  '夏至', '小暑', '大暑', '立秋', '処暑', '白露',
  '秋分', '寒露', '霜降', '立冬', '小雪', '大雪',
  '冬至', '小寒', '大寒', '立春', '雨水', '啓蟄',
];

export function getLocalizedSolarTerm(lang: string, termIdx: number, fallbackEn: string): string {
  const idx = ((termIdx % 24) + 24) % 24;
  if (lang === 'zh-CN') return SOLAR_TERMS_ZH_CN[idx];
  if (lang === 'zh-TW') return SOLAR_TERMS_ZH_TW[idx];
  if (lang === 'ja') return SOLAR_TERMS_JA[idx];
  return fallbackEn;
}

const HIJRI_MONTHS_AR: Record<string, string> = {
  Muharram: 'محرم',
  Safar: 'صفر',
  "Rabi' I": 'ربيع الأول',
  "Rabi' II": 'ربيع الثاني',
  'Jumada I': 'جمادى الأولى',
  'Jumada II': 'جمادى الآخرة',
  Rajab: 'رجب',
  "Sha'ban": 'شعبان',
  Ramadan: 'رمضان',
  Shawwal: 'شوال',
  "Dhu al-Qi'dah": 'ذو القعدة',
  'Dhu al-Hijjah': 'ذو الحجة',
};

export function localizeCulturalSummary(lang: string, summary: string | null): string | null {
  if (!summary) return null;
  if (lang === 'ar') {
    let out = summary.replace('(Tabular)', '').replace('AH', 'هـ').trim();
    for (const [en, ar] of Object.entries(HIJRI_MONTHS_AR)) {
      if (out.includes(en)) {
        out = out.replace(en, ar);
        break;
      }
    }
    return out;
  }
  return summary;
}

const RETROGRADE_LABELS: Record<string, string> = {
  en: 'Retrograde',
  hi: 'वक्री',
  ta: 'வக்கிரம்',
  te: 'వక్రం',
  kn: 'ವಕ್ರ',
  ml: 'വക്രം',
  mr: 'वक्री',
  bn: 'বক্রী',
  gu: 'વક્રી',
  pa: 'ਵਕਰੀ',
  sa: 'वक्री',
  'zh-CN': '逆行',
  'zh-TW': '逆行',
  ja: '逆行',
  ar: 'تراجع',
  he: 'נסיגה',
  th: 'พักร์',
  es: 'Retrógrado',
  fr: 'Rétrograde',
  de: 'Rückläufig',
  it: 'Retrogrado',
  sv: 'Retrograd',
  ru: 'Ретроград',
  tr: 'Retro',
  el: 'Ανάδρομος',
  pt: 'Retrógrado',
};

export function getLocalizedRetrograde(lang: string): string {
  return RETROGRADE_LABELS[lang] || 'Retrograde';
}

const PEYARCHI_TITLES: Record<string, { saturn: string; jupiter: string; rahu: string; header: string }> = {
  en: {
    saturn: 'Sani Peyarchi (Saturn Transit)',
    jupiter: 'Guru Peyarchi (Jupiter Transit)',
    rahu: 'Rahu–Ketu Peyarchi (Node Transit)',
    header: 'NEXT MAJOR TRANSITS (PEYARCHI / GOCHAR)',
  },
  ta: {
    saturn: 'சனிப் பெயர்ச்சி (Sani Peyarchi)',
    jupiter: 'குருப் பெயர்ச்சி (Guru Peyarchi)',
    rahu: 'ராகு–கேது பெயர்ச்சி',
    header: 'அடுத்த முக்கிய கிரகப் பெயர்ச்சிகள்',
  },
  hi: {
    saturn: 'शनि गोचर (Shani Gochar)',
    jupiter: 'गुरु गोचर (Guru Gochar)',
    rahu: 'राहु–केतु गोचर',
    header: 'आगामी प्रमुख ग्रह गोचर',
  },
  te: {
    saturn: 'శని గోచారం (Shani Transit)',
    jupiter: 'గురు గోచారం (Guru Transit)',
    rahu: 'రాహు–కేతు గోచారం',
    header: 'రాబోయే ప్రధాన గ్రహ గోచారాలు',
  },
  kn: {
    saturn: 'ಶನಿ ಗೋಚಾರ (Shani Transit)',
    jupiter: 'ಗುರು ಗೋಚಾರ (Guru Transit)',
    rahu: 'ರಾಹು–ಕೇತು ಗೋಚಾರ',
    header: 'ಮುಂದಿನ ಪ್ರಮುಖ ಗ್ರಹ ಗೋಚಾರಗಳು',
  },
  ml: {
    saturn: 'ശനി മാറ്റം (Shani Transit)',
    jupiter: 'വ്യാഴ മാറ്റം (Guru Transit)',
    rahu: 'രാഹു–കേതു മാറ്റം',
    header: 'വരാനിരിക്കുന്ന പ്രധാന ഗ്രഹമാറ്റങ്ങൾ',
  },
  mr: {
    saturn: 'शनि गोचर (Shani Transit)',
    jupiter: 'गुरु गोचर (Guru Transit)',
    rahu: 'राहु–केतु गोचर',
    header: 'आगामी प्रमुख ग्रह गोचर',
  },
  bn: {
    saturn: 'শনি গোচর (Shani Transit)',
    jupiter: 'বৃহস্পতি গোচর (Guru Transit)',
    rahu: 'রাহু–কেতু গোচর',
    header: 'আসন্ন প্রধান গ্রহ গোচর',
  },
  gu: {
    saturn: 'શનિ ગોચર (Shani Transit)',
    jupiter: 'ગુરુ ગોચર (Guru Transit)',
    rahu: 'રાહુ–કેતુ ગોચર',
    header: 'આગામી મુખ્ય ગ્રહ ગોચર',
  },
  pa: {
    saturn: 'ਸ਼ਨੀ ਗੋਚਰ (Shani Transit)',
    jupiter: 'ਗੁਰੂ ਗੋਚਰ (Guru Transit)',
    rahu: 'ਰਾਹੂ–ਕੇਤੂ ਗੋਚਰ',
    header: 'ਆਉਣ ਵਾਲੇ ਪ੍ਰਮੁੱਖ ਗ੍ਰਹਿ ਗੋਚਰ',
  },
  sa: {
    saturn: 'शनिगोचरः (Shani Transit)',
    jupiter: 'गुरुगोचरः (Guru Transit)',
    rahu: 'राहु–केतु गोचरः',
    header: 'आगामी प्रमुखग्रहगोचराः',
  },
};

export function getLocalizedTransitTitle(
  lang: string,
  id: 'saturn' | 'jupiter' | 'rahu',
  mode: 'sidereal' | 'tropical'
): string {
  if (mode === 'tropical') {
    if (id === 'saturn') return 'Saturn Sign Ingress';
    if (id === 'jupiter') return 'Jupiter Sign Ingress';
    return 'Lunar Nodes Sign Ingress';
  }
  const entry = PEYARCHI_TITLES[lang] || PEYARCHI_TITLES.en;
  return entry[id];
}

export function getLocalizedTransitsHeader(lang: string, mode: 'sidereal' | 'tropical'): string {
  if (mode === 'tropical') return 'NEXT MAJOR PLANETARY INGRESSES';
  return (PEYARCHI_TITLES[lang] || PEYARCHI_TITLES.en).header;
}

export type TransitTone = 'good' | 'moderate' | 'caution';

export interface RashiTransitImpact {
  rashiIdx: number;
  house: number; // 1..12 counted inclusively from Moon Rashi
  phaseLabel: string;
  tone: TransitTone;
}

interface GocharTermSet {
  janmaSani: string;
  virayaSani: string;
  padaSani: string;
  ardhaAshtama: string;
  ashtamaSani: string;
  ashtamaGuru: string;
  favorable: string;
  moderate: string;
  caution: string;
  rashisBtn: string;
}

const GOCHAR_TERMS: Record<string, GocharTermSet> = {
  en: {
    janmaSani: 'Janma Sani (Sade Sati Peak)',
    virayaSani: 'Viraya Sani (Sade Sati Starts)',
    padaSani: 'Pada Sani (Sade Sati Final)',
    ardhaAshtama: 'Ardha Ashtama Sani',
    ashtamaSani: 'Ashtama Sani',
    ashtamaGuru: 'Ashtama Guru (Caution)',
    favorable: 'Favorable',
    moderate: 'Moderate',
    caution: 'Caution',
    rashisBtn: '12 Rashis',
  },
  ta: {
    janmaSani: 'ஜென்ம சனி (ஏழரை)',
    virayaSani: 'விரய சனி (ஏழரை)',
    padaSani: 'பாத சனி (ஏழரை)',
    ardhaAshtama: 'அர்த்தாஷ்டம சனி',
    ashtamaSani: 'அஷ்டம சனி',
    ashtamaGuru: 'அஷ்டம குரு (கவனம்)',
    favorable: 'நன்மை',
    moderate: 'மத்திமம்',
    caution: 'கவனம்',
    rashisBtn: '12 ராசிகள்',
  },
  hi: {
    janmaSani: 'जन्म शनि (साढ़ेसाती)',
    virayaSani: 'व्यय शनि (साढ़ेसाती)',
    padaSani: 'पाद शनि (साढ़ेसाती)',
    ardhaAshtama: 'अर्द्धाष्टम शनि (ढैय्या)',
    ashtamaSani: 'अष्टम शनि (ढैय्या)',
    ashtamaGuru: 'अष्टम गुरु (सावधानी)',
    favorable: 'शुभ / अनुकूल',
    moderate: 'मध्यम',
    caution: 'सावधानी',
    rashisBtn: '12 राशियाँ',
  },
  te: {
    janmaSani: 'జన్మ శని (ఏలినాటి శని)',
    virayaSani: 'వ్యయ శని (ఏలినాటి శని)',
    padaSani: 'పాద శని (ఏలినాటి శని)',
    ardhaAshtama: 'అర్ధాష్టమ శని',
    ashtamaSani: 'అష్టమ శని',
    ashtamaGuru: 'అష్టమ గురు (జాగ్రత్త)',
    favorable: 'శుభం',
    moderate: 'మధ్యమం',
    caution: 'జాగ్రత్త',
    rashisBtn: '12 రాశులు',
  },
  kn: {
    janmaSani: 'ಜನ್ಮ ಶನಿ (ಸಾಡೇಸಾತಿ)',
    virayaSani: 'ವ್ಯಯ ಶನಿ (ಸಾಡೇಸಾತಿ)',
    padaSani: 'ಪಾದ ಶನಿ (ಸಾಡೇಸಾತಿ)',
    ardhaAshtama: 'ಅರ್ಧಾಷ್ಟಮ ಶನಿ',
    ashtamaSani: 'ಅಷ್ಟಮ ಶನಿ',
    ashtamaGuru: 'ಅಷ್ಟಮ ಗುರು (ಎಚ್ಚರ)',
    favorable: 'ಶುಭ',
    moderate: 'ಮಧ್ಯಮ',
    caution: 'ಎಚ್ಚರ',
    rashisBtn: '12 ರಾಶಿಗಳು',
  },
  ml: {
    janmaSani: 'ജന്മ ശനി (ഏഴരശ്ശനി)',
    virayaSani: 'വ്യയ ശനി (ഏഴരശ്ശനി)',
    padaSani: 'പാദ ശനി (ഏഴരശ്ശനി)',
    ardhaAshtama: 'കണ്ടക ശനി (4)',
    ashtamaSani: 'അഷ്ടമ ശനി',
    ashtamaGuru: 'അഷ്ടമ വ്യാഴം (ശ്രദ്ധ)',
    favorable: 'അനുകൂലം',
    moderate: 'മിശ്രം',
    caution: 'ശ്രദ്ധ',
    rashisBtn: '12 രാശികൾ',
  },
  mr: {
    janmaSani: 'जन्म शनी (साडेसाती)',
    virayaSani: 'व्यय शनी (साडेसाती)',
    padaSani: 'पाद शनी (साडेसाती)',
    ardhaAshtama: 'अर्धाष्टम शनी',
    ashtamaSani: 'अष्टम शनी',
    ashtamaGuru: 'अष्टम गुरु (काळजी)',
    favorable: 'शुभ',
    moderate: 'मध्यम',
    caution: 'काळजी',
    rashisBtn: '12 राशी',
  },
  bn: {
    janmaSani: 'জন্ম শনি (সাড়ে সাতি)',
    virayaSani: 'ব্যয় শনি (সাড়ে সাতি)',
    padaSani: 'পাদ শনি (সাড়ে সাতি)',
    ardhaAshtama: 'অর্ধাষ্টম শনি',
    ashtamaSani: 'অষ্টম শনি',
    ashtamaGuru: 'অষ্টম বৃহস্পতি',
    favorable: 'শুভ',
    moderate: 'মধ্যম',
    caution: 'সতর্কতা',
    rashisBtn: '১২ রাশি',
  },
  gu: {
    janmaSani: 'જન્મ શનિ (સાડાસાતી)',
    virayaSani: 'વ્યય શનિ (સાડાસાતી)',
    padaSani: 'પાદ શનિ (સાડાસાતી)',
    ardhaAshtama: 'અર્ધાષ્ટમ શનિ',
    ashtamaSani: 'અષ્ટમ શનિ',
    ashtamaGuru: 'અષ્ટમ ગુરુ (સાવધાની)',
    favorable: 'શુભ',
    moderate: 'મધ્યમ',
    caution: 'સાવધાની',
    rashisBtn: '12 રાશિ',
  },
  pa: {
    janmaSani: 'ਜਨਮ ਸ਼ਨੀ (ਸਾੜ੍ਹਸਤੀ)',
    virayaSani: 'ਵਿਅਯ ਸ਼ਨੀ (ਸਾੜ੍ਹਸਤੀ)',
    padaSani: 'ਪਾਦ ਸ਼ਨੀ (ਸਾੜ੍ਹਸਤੀ)',
    ardhaAshtama: 'ਅਰਧਾਸ਼ਟਮ ਸ਼ਨੀ',
    ashtamaSani: 'ਅਸ਼ਟਮ ਸ਼ਨੀ',
    ashtamaGuru: 'ਅਸ਼ਟਮ ਗੁਰੂ',
    favorable: 'ਸ਼ੁਭ',
    moderate: 'ਮੱਧਮ',
    caution: 'ਸਾਵਧਾਨੀ',
    rashisBtn: '12 ਰਾਸ਼ੀਆਂ',
  },
  sa: {
    janmaSani: 'जन्मशनिः (सार्धसप्तमः)',
    virayaSani: 'व्ययशनिः (सार्धसप्तमः)',
    padaSani: 'पादशनिः (सार्धसप्तमः)',
    ardhaAshtama: 'अर्धाष्टमशनिः',
    ashtamaSani: 'अष्टमशनिः',
    ashtamaGuru: 'अष्टमगुरुः',
    favorable: 'शुभम्',
    moderate: 'मध्यमम्',
    caution: 'सावधानम्',
    rashisBtn: '१२ राशयः',
  },
};

export function getLocalizedRashisBtnLabel(lang: string): string {
  return (GOCHAR_TERMS[lang] || GOCHAR_TERMS.en).rashisBtn;
}

/**
 * Computes classical Vedic Gochar (Peyarchi) house & phase for all 12 Moon Rashis
 * when Saturn, Jupiter, or Rahu–Ketu enters `toSignIdx` (0=Mesha..11=Meena).
 */
export function computeRashiTransitImpacts(
  id: 'saturn' | 'jupiter' | 'rahu',
  toSignIdx: number,
  lang: string
): RashiTransitImpact[] {
  const t = GOCHAR_TERMS[lang] || GOCHAR_TERMS.en;
  const rows: RashiTransitImpact[] = [];

  for (let rashiIdx = 0; rashiIdx < 12; rashiIdx++) {
    const house = ((toSignIdx - rashiIdx + 12) % 12) + 1;
    let phaseLabel = t.moderate;
    let tone: TransitTone = 'moderate';

    if (id === 'saturn') {
      if (house === 1) {
        phaseLabel = t.janmaSani;
        tone = 'caution';
      } else if (house === 12) {
        phaseLabel = t.virayaSani;
        tone = 'caution';
      } else if (house === 2) {
        phaseLabel = t.padaSani;
        tone = 'moderate';
      } else if (house === 4) {
        phaseLabel = t.ardhaAshtama;
        tone = 'caution';
      } else if (house === 8) {
        phaseLabel = t.ashtamaSani;
        tone = 'caution';
      } else if (house === 3 || house === 6 || house === 11) {
        phaseLabel = t.favorable;
        tone = 'good';
      }
    } else if (id === 'jupiter') {
      if (house === 2 || house === 5 || house === 7 || house === 9 || house === 11) {
        phaseLabel = t.favorable;
        tone = 'good';
      } else if (house === 8) {
        phaseLabel = t.ashtamaGuru;
        tone = 'caution';
      }
    } else {
      // Rahu–Ketu Peyarchi (house counted for Rahu; Ketu sits 7th opposite)
      if (house === 3 || house === 6 || house === 11) {
        phaseLabel = t.favorable;
        tone = 'good';
      } else if (house === 1 || house === 7 || house === 8 || house === 12) {
        phaseLabel = t.caution;
        tone = 'caution';
      }
    }

    rows.push({ rashiIdx, house, phaseLabel, tone });
  }

  return rows;
}
