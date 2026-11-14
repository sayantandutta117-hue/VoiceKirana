"""Unit tests for multilingual transaction extraction."""

from datetime import date
from decimal import Decimal

from backend.services.extraction_service import extract_transaction_from_transcript


REF_DATE = date(2026, 11, 14)


def test_english_sale_and_expense():
    sale = extract_transaction_from_transcript("Today I sold milk for 500 rupees.", "en-IN", today=REF_DATE)
    assert sale["intent"] == "transaction"
    assert sale["transaction_type"] == "sale"
    assert sale["amount"] == Decimal("500.00")
    assert sale["category"] == "Dairy"
    assert sale["uncertain_fields"] == []

    exp = extract_transaction_from_transcript("Today I spent 200 rupees on groceries.", "en-IN", today=REF_DATE)
    assert exp["transaction_type"] == "expense"
    assert exp["amount"] == Decimal("200.00")
    assert exp["category"] == "Groceries"


def test_received_and_paid_phrases():
    rec = extract_transaction_from_transcript("I received 1,500 rupees from rice sales via UPI.", "en-IN", today=REF_DATE)
    assert rec["transaction_type"] == "sale"
    assert rec["amount"] == Decimal("1500.00")
    assert rec["payment_method"] == "UPI"
    assert rec["category"] == "Groceries"

    paid = extract_transaction_from_transcript("I paid 300 rupees for electricity.", "en-IN", today=REF_DATE)
    assert paid["transaction_type"] == "expense"
    assert paid["amount"] == Decimal("300.00")
    assert paid["category"] == "Utilities"


def test_hinglish_and_hindi_phrases():
    chai = extract_transaction_from_transcript("Aaj chai becha 150 rupaye.", "hi-IN", today=REF_DATE)
    assert chai["transaction_type"] == "sale"
    assert chai["amount"] == Decimal("150.00")
    assert chai["category"] == "Beverages"

    saman = extract_transaction_from_transcript("Aaj 200 rupaye ka saman kharida.", "hi-IN", today=REF_DATE)
    assert saman["transaction_type"] == "expense"
    assert saman["amount"] == Decimal("200.00")
    assert saman["category"] == "Groceries"

    devanagari = extract_transaction_from_transcript("आज ५०० रुपये का दूध बेचा नकद में", "hi-IN", today=REF_DATE)
    assert devanagari["transaction_type"] == "sale"
    assert devanagari["amount"] == Decimal("500.00")
    assert devanagari["category"] == "Dairy"
    assert devanagari["payment_method"] == "Cash"


def test_other_indian_languages():
    bengali = extract_transaction_from_transcript("আজ ৫০০ টাকার দুধ বিক্রি করেছি", "bn-IN", today=REF_DATE)
    assert bengali["transaction_type"] == "sale"
    assert bengali["amount"] == Decimal("500.00")
    assert bengali["category"] == "Dairy"

    marathi = extract_transaction_from_transcript("आज २०० रुपयांचा खर्च वीज बिल", "mr-IN", today=REF_DATE)
    assert marathi["transaction_type"] == "expense"
    assert marathi["amount"] == Decimal("200.00")
    assert marathi["category"] == "Utilities"

    tamil = extract_transaction_from_transcript("இன்று 350 ரூபாய் பால் விற்றேன்", "ta-IN", today=REF_DATE)
    assert tamil["transaction_type"] == "sale"
    assert tamil["amount"] == Decimal("350.00")


def test_ambiguous_transcript_flags_uncertain_fields():
    ambig = extract_transaction_from_transcript("Milk items", "en-IN", today=REF_DATE)
    assert ambig["transaction_type"] is None
    assert ambig["amount"] is None
    assert "transaction_type" in ambig["uncertain_fields"]
    assert "amount" in ambig["uncertain_fields"]
    assert ambig["needs_review"] is True


def test_voice_delete_intent_requires_confirmation():
    del_cmd = extract_transaction_from_transcript("Delete last transaction", "en-IN", today=REF_DATE)
    assert del_cmd["intent"] == "delete_last"
    assert del_cmd["needs_review"] is True
