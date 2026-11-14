"""Multilingual transaction extraction service for VoiceKirana.

Supports code-mixed and native transcripts across 10 Indian languages + English:
en-IN, hi-IN, bn-IN, mr-IN, gu-IN, ta-IN, te-IN, kn-IN, ml-IN, pa-IN.

Design rules:
- Separate, non-overlapping keyword/cue sets for 'sale' vs 'expense' to avoid classification collisions.
- Normalizes native Indic digits to ASCII and parses comma-grouped Indian amounts (e.g. 1,500 or 1,25,000.50).
- Never invents missing amounts or fabricates certainty. Flags uncertain fields for explicit user review.
- Detects optional voice-based deletion intent (always confirmed via UI dialog before deleting).
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Dict, List, Optional, Tuple


# Native Indic digit unicode ranges mapped to ASCII 0-9
DIGIT_TRANSLATION_TABLE = str.maketrans({
    # Devanagari (Hindi / Marathi)
    "०": "0", "१": "1", "२": "2", "३": "3", "४": "4",
    "५": "5", "६": "6", "७": "7", "८": "8", "९": "9",
    # Bengali
    "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
    "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
    # Gujarati
    "૦": "0", "૧": "1", "૨": "2", "૩": "3", "૪": "4",
    "૫": "5", "૬": "6", "૭": "7", "૮": "8", "૯": "9",
    # Gurmukhi (Punjabi)
    "੦": "0", "੧": "1", "੨": "2", "੩": "3", "੪": "4",
    "੫": "5", "੬": "6", "੭": "7", "੮": "8", "੯": "9",
    # Tamil
    "௦": "0", "௧": "1", "௨": "2", "௩": "3", "௪": "4",
    "௫": "5", "௬": "6", "௭": "7", "௮": "8", "௯": "9",
    # Telugu
    "౦": "0", "౧": "1", "౨": "2", "౩": "3", "౪": "4",
    "౫": "5", "౬": "6", "౭": "7", "౮": "8", "౯": "9",
    # Kannada
    "೦": "0", "೧": "1", "೨": "2", "೩": "3", "೪": "4",
    "೫": "5", "೬": "6", "೭": "7", "೮": "8", "೯": "9",
    # Malayalam
    "൦": "0", "൧": "1", "൨": "2", "൩": "3", "൪": "4",
    "൫": "5", "൬": "6", "൭": "7", "൮": "8", "൯": "9",
})

# Strictly disjoint SALE cues across English, Hinglish, and 9 Indic scripts
SALE_CUES = [
    # English
    "sold", "sell", "sale", "sales", "received", "income", "earned", "earning",
    "revenue", "customer paid", "got paid", "collection", "collected",
    # Hinglish / Romanized Indic
    "becha", "bechi", "beche", "bechna", "bikri", "bikry", "mila", "mile", "mili",
    "kamai", "aamdani", "bikri hua", "bikri hui", "bik gaya", "bik gayi",
    # Hindi (Devanagari)
    "बेचा", "बेची", "बेचे", "बिक्री", "मिला", "मिले", "मिली", "प्राप्त", "कमाई", "आमदनी", "ग्राहक ने दिया",
    # Bengali
    "বিক্রি", "বেচেছি", "বেচা", "পেয়েছি", "আয়", "রোজগার",
    # Marathi
    "विकले", "विकला", "विकली", "विक्री", "मिळाले", "जमा झाले", "उत्पन्न",
    # Gujarati
    "વેચ્યું", "વેચ્યા", "વેચાણ", "મળ્યા", "આવક",
    # Tamil
    "விற்றேன்", "விற்பனை", "வந்தது", "வருமானம்", "கிடைத்தது",
    # Telugu
    "అమ్మాను", "అమ్మకం", "వచ్చింది", "ఆదాయం",
    # Kannada
    "ಮಾರಾಟ", "ಮಾರಿದೆ", "ಬಂದಿದೆ", "ಆದಾಯ",
    # Malayalam
    "വിറ്റു", "വിൽപ്പന", "കിട്ടി", "വരുമാനം",
    # Punjabi
    "ਵੇਚਿਆ", "ਵੇਚੀ", "ਵਿਕਰੀ", "ਮਿਲਿਆ", "ਆਮਦਨ",
]

# Strictly disjoint EXPENSE cues across English, Hinglish, and 9 Indic scripts
EXPENSE_CUES = [
    # English
    "spent", "spend", "expense", "expenses", "bought", "buy", "purchased", "purchase",
    "paid for", "paid to", "bill", "rent", "electricity", "salary", "wages",
    "restock", "wholesale", "cost", "fee",
    # Hinglish / Romanized Indic
    "kharida", "kharidi", "kharide", "kharidna", "kharch", "kharcha", "diya", "diye",
    "bhara", "bhari", "chuka", "chukaya", "lagat", "kiraya", "bijli",
    # Hindi (Devanagari)
    "खरीदा", "खरीदी", "खरीदे", "खर्च", "खर्चा", "दिया", "दिए", "भरा", "बिल", "बिजली", "किराया", "तनख्वाह",
    # Bengali
    "কিনেছি", "কেনা", "খরচ", "দিয়েছি", "বিল", "ভাড়া", "বিদ্যুৎ",
    # Marathi
    "खरेदी", "विकत घेतले", "खर्च", "दिले", "बिल", "भाडे", "वीज",
    # Gujarati
    "ખરીદ્યું", "ખર્ચ", "ચૂકવ્યા", "આપ્યા", "બિલ", "ભાડું",
    # Tamil
    "வாங்கினேன்", "செலவு", "கொடுத்தேன்", "கட்டணம்", "வாடகை", "மின்சாரம்",
    # Telugu
    "కొన్నాను", "ఖర్చు", "చెల్లించాను", "బిల్లు", "అద్దె",
    # Kannada
    "ಖರೀದಿ", "ಕೊಂಡೆ", "ಖರ್ಚು", "ಪಾವತಿ", "ಬಿಲ್", "ಬಾಡಿಗೆ",
    # Malayalam
    "വാങ്ങി", "ചെലവ്", "കൊടുത്തു", "ബിൽ", "വാടക",
    # Punjabi
    "ਖਰੀਦਿਆ", "ਖਰਚ", "ਖਰਚਾ", "ਦਿੱਤਾ", "ਬਿੱਲ", "ਕਿਰਾਇਆ",
]

DELETE_LAST_CUES = [
    "delete last", "remove last", "undo last", "delete previous", "cancel last entry",
    "aakhiri entry hatao", "last transaction delete", "pichli entry delete",
    "आखिरी एंट्री हटाओ", "पिछली एंट्री डिलीट", "आखिरी लेनदेन हटाओ",
    "শেষ এন্ট্রি মুছুন", "शेवटची नोंद हटवा", "கடைசி பதிவை நீக்கு",
    "చివరి ఎంట్రీ తొలగించు", "ಕೊನೆಯ ನಮೂದು ಅಳಿಸಿ",
]

PAYMENT_METHOD_MAP: List[Tuple[str, List[str]]] = [
    ("UPI", ["upi", "gpay", "google pay", "phonepe", "paytm", "bhim", "qr", "यूपीआई", "फोनपे", "पेटीएम", "ইউপিআই"]),
    ("Card", ["card", "debit", "credit card", "swipe", "pos", "कार्ड", "কার্ড"]),
    ("Bank Transfer", ["bank", "neft", "imps", "rtgs", "transfer", "account", "बैंक", "ব্যাংক"]),
    ("Credit", ["udhar", "udhaar", "credit", "khata", "baaki", "उधार", "बाकी", "বাকি", "उधारी"]),
    ("Cash", ["cash", "nakad", "nagad", "नकद", "नगद", "নগদ", "रोख", "રકમ", "ரொக்கம்", "నగదు", "ನಗದು", "പണം", "ਨਕਦ"]),
]

CATEGORY_RULES: List[Tuple[str, List[str]]] = [
    ("Dairy", ["milk", "doodh", "curd", "dahi", "paneer", "butter", "ghee", "cheese", "दूध", "दही", "पनीर", "দুধ", "দই", "பால்", "పాలు", "ಹಾಲು", "പാൽ", "ਦੁੱਧ"]),
    ("Beverages", ["tea", "chai", "coffee", "juice", "soda", "water", "cold drink", "चाय", "कॉफी", "চা", "चहा", "ચા", "தேநீர்", "టీ", "ಚಹಾ", "ചായ", "ਚਾਹ"]),
    ("Groceries", ["rice", "chawal", "wheat", "atta", "dal", "sugar", "chini", "oil", "tel", "salt", "groceries", "grocery", "ration", "saman", "saaman", "kirana", "चावल", "आटा", "दाल", "चीनी", "तेल", "राशन", "सामान", "समान", "চাল", "ডাল", "বাজার", "तांदूळ", "साखर", "રાશન", "அரிசி", "బియ్యం", "ಅಕ್ಕಿ", "അരി", "ਚੌਲ"]),
    ("Vegetables & Fruits", ["vegetable", "sabzi", "potato", "aloo", "onion", "pyaz", "tomato", "fruit", "banana", "apple", "सब्जी", "आलू", "प्याज", "टमाटर", "फल", "সবজি", "भाजी", "શાકભાજી", "காய்கறி", "కూరగాయలు", "ತರಕಾರಿ", "പച്ചക്കറി", "ਸਬਜ਼ੀ"]),
    ("Snacks & Bakery", ["biscuit", "bread", "chips", "namkeen", "samosa", "snack", "chocolate", "cake", "बिस्कुट", "ब्रेड", "नमकीन", "বিস্কুট"]),
    ("Utilities", ["electricity", "bijli", "water bill", "internet", "wifi", "recharge", "gas", "cylinder", "phone bill", "बिजली", "गैस", "रीचार्ज", "বিদ্যুৎ", "वीज", "மின்சாரம்", "కరెంట్"]),
    ("Rent", ["rent", "kiraya", "bhada", "shop rent", "किराया", "भाड़ा", "ভাড়া", "भाडे", "ભાડું", "வாடகை", "అద్దె", "ಬಾಡಿಗೆ", "വാടക", "ਕਿਰਾਇਆ"]),
    ("Transport", ["transport", "delivery", "auto", "rickshaw", "fuel", "petrol", "diesel", "freight", "किराया गाड़ी", "पेट्रोल", "भाड़ा", "পরিবহন", "वाहतूक"]),
    ("Staff & Wages", ["salary", "wage", "wages", "staff", "helper", "labour", "तनख्वाह", "मजदूरी", "বেতন", "पगार", "சம்பளம்"]),
    ("Packaging", ["bag", "carry bag", "polythene", "box", "carton", "packing", "थैली", "पन्नी"]),
]

YESTERDAY_CUES = ["yesterday", "kal shaam", "beeta kal", "बीता कल", "काल", "গতকাল", "कालचे", "ગઈકાલે", "நேற்று", "నిన్న", "ನಿನ್ನೆ", "ഇന്നലെ", "ਕੱਲ੍ਹ"]
TODAY_CUES = ["today", "aaj", "आज", "আজ", "આજે", "இன்று", "ఈ రోజు", "ಇಂದು", "ഇന്ന്", "ਅੱਜ"]
AMBIGUOUS_DATE_CUES = ["kal", "कल"]

WORD_NUMBERS = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
    "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70, "eighty": 80, "ninety": 90,
    "hundred": 100, "thousand": 1000,
    "ek": 1, "do": 2, "teen": 3, "char": 4, "paanch": 5, "panch": 5, "das": 10, "bees": 20, "pachas": 50,
    "sau": 100, "so": 100, "hazar": 1000, "hazaar": 1000,
    "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "दस": 10, "बीस": 20, "पचास": 50, "सौ": 100, "हजार": 1000,
}


def normalize_digits(text: str) -> str:
    """Convert native Indic script digits to ASCII digits."""
    return text.translate(DIGIT_TRANSLATION_TABLE)


def _match_cue(text_lower: str, cue: str) -> bool:
    """Match ASCII cues at word boundaries and non-ASCII cues via substring."""
    if cue.isascii():
        pattern = r"(?<![a-z0-9])" + re.escape(cue) + r"(?![a-z0-9])"
        return bool(re.search(pattern, text_lower))
    return cue in text_lower


def extract_amount(normalized_text: str) -> Optional[Decimal]:
    """Extract a positive monetary amount from normalized text without inventing numbers."""
    # Prefer numbers explicitly near currency terms first
    currency_pattern = re.compile(
        r"(?:₹|rs\.?|inr|rupees|rupaye|rupaya|taka|रुपये|रुपया|टके|টাকা|રૂપિયા|ரூபாய்|రూపాయలు|ರೂಪಾಯಿ|രൂപ|ਰੁਪਏ)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)"
        r"|([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*(?:₹|rs\.?|inr|rupees|rupaye|rupaya|taka|रुपये|रुपया|टके|টাকা|રૂપિયા|ரூபாய்|రూపాయలు|ರೂಪಾಯಿ|രൂപ|ਰੁਪਏ)",
        re.IGNORECASE,
    )
    matches = currency_pattern.findall(normalized_text)
    candidates: List[str] = []
    for g1, g2 in matches:
        raw = g1 or g2
        if raw:
            candidates.append(raw)

    if not candidates:
        # Fallback: standalone numeric tokens (supports 1,500 or 1,25,000.50 or 500)
        generic_nums = re.findall(r"(?<![0-9.])([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)(?![0-9.])", normalized_text)
        candidates.extend(generic_nums)

    for raw in candidates:
        cleaned = raw.replace(",", "").strip()
        try:
            val = Decimal(cleaned).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if val > Decimal("0"):
                return val
        except InvalidOperation:
            continue

    # Fallback: simple spoken word multiplier like "five hundred" or "paanch sau"
    tokens = re.findall(r"[^\s,।.!?]+", normalized_text.lower())
    for i, tok in enumerate(tokens):
        if tok in WORD_NUMBERS and i + 1 < len(tokens) and tokens[i + 1] in ("hundred", "thousand", "sau", "so", "hazar", "hazaar", "सौ", "हजार"):
            base = WORD_NUMBERS[tok]
            mult = WORD_NUMBERS[tokens[i + 1]]
            if base < mult:
                return Decimal(base * mult).quantize(Decimal("0.01"))

    return None


def extract_transaction_type(text_lower: str) -> Tuple[Optional[str], bool]:
    """Return (transaction_type, is_ambiguous). Never lets a single keyword collide."""
    sale_hits = [cue for cue in SALE_CUES if _match_cue(text_lower, cue)]
    expense_hits = [cue for cue in EXPENSE_CUES if _match_cue(text_lower, cue)]

    if sale_hits and not expense_hits:
        return "sale", False
    if expense_hits and not sale_hits:
        return "expense", False
    if sale_hits and expense_hits:
        return None, True
    return None, True


def extract_category(text_lower: str, tx_type: Optional[str]) -> str:
    for category, keywords in CATEGORY_RULES:
        if any(_match_cue(text_lower, kw) for kw in keywords):
            return category
    if tx_type == "sale":
        return "General Sales"
    if tx_type == "expense":
        return "General Expense"
    return "Groceries"


def extract_payment_method(text_lower: str) -> str:
    for method, keywords in PAYMENT_METHOD_MAP:
        if any(_match_cue(text_lower, kw) for kw in keywords):
            return method
    return "Cash"


def extract_date(text_lower: str, today: Optional[date] = None) -> Tuple[date, bool]:
    ref_today = today or date.today()

    # Explicit ISO YYYY-MM-DD or DD/MM/YYYY
    iso_match = re.search(r"\b(20[0-9]{2})-([01][0-9])-([0-3][0-9])\b", text_lower)
    if iso_match:
        try:
            return date(int(iso_match.group(1)), int(iso_match.group(2)), int(iso_match.group(3))), False
        except ValueError:
            pass

    if any(_match_cue(text_lower, cue) for cue in YESTERDAY_CUES):
        return ref_today - timedelta(days=1), False

    if any(_match_cue(text_lower, cue) for cue in TODAY_CUES):
        return ref_today, False

    if any(_match_cue(text_lower, cue) for cue in AMBIGUOUS_DATE_CUES):
        return ref_today, True

    return ref_today, False


def build_clean_description(transcript: str, category: str) -> str:
    cleaned = re.sub(r"\s+", " ", transcript).strip(" .।,!?")
    if len(cleaned) > 200:
        cleaned = cleaned[:197].rstrip() + "..."
    return cleaned or category


def extract_transaction_from_transcript(
    transcript: str,
    language: str = "en-IN",
    today: Optional[date] = None,
) -> Dict:
    """Extract structured transaction fields from a spoken transcript without saving or inventing data."""
    raw = (transcript or "").strip()
    if not raw:
        return {
            "intent": "unknown",
            "transcript": "",
            "transaction_type": None,
            "description": "",
            "amount": None,
            "category": "Groceries",
            "payment_method": "Cash",
            "transaction_date": today or date.today(),
            "uncertain_fields": ["transaction_type", "amount", "description"],
            "needs_review": True,
            "ambiguity_reason": "Transcript is empty. Please record or type the transaction details.",
            "language_detected": language,
        }

    normalized = normalize_digits(raw)
    text_lower = normalized.lower()

    # Optional voice-based deletion intent (always confirmed via UI before deleting)
    if any(_match_cue(text_lower, cue) for cue in DELETE_LAST_CUES):
        return {
            "intent": "delete_last",
            "transcript": raw,
            "transaction_type": None,
            "description": raw,
            "amount": None,
            "category": "General",
            "payment_method": "Cash",
            "transaction_date": today or date.today(),
            "uncertain_fields": [],
            "needs_review": True,
            "ambiguity_reason": "Deletion command detected. Explicit confirmation is required.",
            "language_detected": language,
        }

    tx_type, type_ambiguous = extract_transaction_type(text_lower)
    amount = extract_amount(normalized)
    category = extract_category(text_lower, tx_type)
    payment_method = extract_payment_method(text_lower)
    tx_date, date_ambiguous = extract_date(text_lower, today=today)
    description = build_clean_description(raw, category)

    uncertain_fields: List[str] = []
    reasons: List[str] = []

    if tx_type is None or type_ambiguous:
        uncertain_fields.append("transaction_type")
        reasons.append("Could not clearly determine whether this is a Sale or an Expense.")

    if amount is None:
        uncertain_fields.append("amount")
        reasons.append("No clear positive amount was found in the transcript.")

    if date_ambiguous:
        uncertain_fields.append("transaction_date")
        reasons.append("Date reference was ambiguous; please verify the date.")

    return {
        "intent": "transaction",
        "transcript": raw,
        "transaction_type": tx_type,
        "description": description,
        "amount": amount,
        "category": category,
        "payment_method": payment_method,
        "transaction_date": tx_date,
        "uncertain_fields": uncertain_fields,
        "needs_review": True,
        "ambiguity_reason": " ".join(reasons) if reasons else None,
        "language_detected": language,
    }
