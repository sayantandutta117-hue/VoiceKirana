export const SUPPORTED_LANGUAGES = [
  {
    code: 'en-IN',
    name: 'English (India)',
    nativeName: 'English',
    locale: 'en-IN',
    prompts: [
      'Today I sold milk for 500 rupees.',
      'I received 1,500 rupees from rice sales via UPI.',
      'I paid 300 rupees for electricity.',
    ],
  },
  {
    code: 'hi-IN',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    locale: 'hi-IN',
    prompts: [
      'आज दूध बेचा 500 रुपये नकद में।',
      'आज 200 रुपये का सामान खरीदा।',
      'Aaj chai becha 150 rupaye.',
    ],
  },
  {
    code: 'bn-IN',
    name: 'Bengali',
    nativeName: 'বাংলা',
    locale: 'bn-IN',
    prompts: [
      'আজ ৫০০ টাকার দুধ বিক্রি করেছি।',
      'আজ ২০০ টাকার বাজার খরচ করেছি।',
      'আজ ১৫০০ টাকা চাল বিক্রি করে পেয়েছি।',
    ],
  },
  {
    code: 'mr-IN',
    name: 'Marathi',
    nativeName: 'मराठी',
    locale: 'mr-IN',
    prompts: [
      'आज ५०० रुपयांचे दूध विकले.',
      'आज २०० रुपयांचा खर्च वीज बिल.',
      'आज १५०० रुपये तांदूळ विक्रीतून मिळाले.',
    ],
  },
  {
    code: 'gu-IN',
    name: 'Gujarati',
    nativeName: 'ગુજરાતી',
    locale: 'gu-IN',
    prompts: [
      'આજે ૫૦૦ રૂપિયાનું દૂધ વેચ્યું.',
      'આજે ૨૦૦ રૂપિયાનો સામાન ખરીદ્યો.',
      'આજે ૩૦૦ રૂપિયા વીજળી બિલ ચૂકવ્યા.',
    ],
  },
  {
    code: 'ta-IN',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    locale: 'ta-IN',
    prompts: [
      'இன்று 500 ரூபாய் பால் விற்றேன்.',
      'இன்று 200 ரூபாய் மளிகை செலவு.',
      'மின்சார கட்டணம் 300 ரூபாய் கொடுத்தேன்.',
    ],
  },
  {
    code: 'te-IN',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    locale: 'te-IN',
    prompts: [
      'ఈ రోజు 500 రూపాయల పాలు అమ్మాను.',
      'ఈ రోజు 200 రూపాయల సరుకులు కొన్నాను.',
      'కరెంట్ బిల్లు 300 రూపాయలు చెల్లించాను.',
    ],
  },
  {
    code: 'kn-IN',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    locale: 'kn-IN',
    prompts: [
      'ಇಂದು 500 ರೂಪಾಯಿ ಹಾಲು ಮಾರಾಟ ಮಾಡಿದೆ.',
      'ಇಂದು 200 ರೂಪಾಯಿ ದಿನಸಿ ಖರೀದಿ.',
      'ವಿದ್ಯುತ್ ಬಿಲ್ 300 ರೂಪಾಯಿ ಪಾವತಿ.',
    ],
  },
  {
    code: 'ml-IN',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    locale: 'ml-IN',
    prompts: [
      'ഇന്ന് 500 രൂപയുടെ പാൽ വിറ്റു.',
      'ഇന്ന് 200 രൂപയുടെ സാധനങ്ങൾ വാങ്ങി.',
      'വൈദ്യുതി ബിൽ 300 രൂപ കൊടുത്തു.',
    ],
  },
  {
    code: 'pa-IN',
    name: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    locale: 'pa-IN',
    prompts: [
      'ਅੱਜ 500 ਰੁਪਏ ਦਾ ਦੁੱਧ ਵੇਚਿਆ।',
      'ਅੱਜ 200 ਰੁਪਏ ਦਾ ਸਮਾਨ ਖਰੀਦਿਆ।',
      'ਬਿਜਲੀ ਦਾ ਬਿੱਲ 300 ਰੁਪਏ ਦਿੱਤਾ।',
    ],
  },
];

export const DEFAULT_CATEGORIES = [
  'Dairy',
  'Groceries',
  'Beverages',
  'Vegetables & Fruits',
  'Snacks & Bakery',
  'Utilities',
  'Rent',
  'Transport',
  'Staff & Wages',
  'Packaging',
  'General Sales',
  'General Expense',
];

export const PAYMENT_METHODS = ['Cash', 'UPI', 'Card', 'Bank Transfer', 'Credit', 'Other'];

export function getLanguageMeta(code) {
  return SUPPORTED_LANGUAGES.find((lang) => lang.code === code) || SUPPORTED_LANGUAGES[0];
}
