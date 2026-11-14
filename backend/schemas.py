"""Pydantic v2 schemas for request validation and response serialization."""

from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


TransactionType = Literal["sale", "expense"]
BudgetPeriod = Literal["daily", "weekly", "monthly", "quarterly", "yearly", "custom"]

ALLOWED_PAYMENT_METHODS = ("Cash", "UPI", "Card", "Bank Transfer", "Credit", "Other")


class RegisterRequest(BaseModel):
    shopkeeper_name: str = Field(..., min_length=2, max_length=120)
    shop_name: str = Field(..., min_length=2, max_length=160)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("shopkeeper_name", "shop_name", mode="before")
    @classmethod
    def strip_required_text(cls, v: str) -> str:
        if not isinstance(v, str):
            raise ValueError("Value must be a string")
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2:
            raise ValueError("Must be at least 2 characters")
        return cleaned

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        if not isinstance(v, str):
            raise ValueError("Email must be a string")
        return v.strip().lower()

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Password must be at least 8 characters long")
        if v.strip() == "":
            raise ValueError("Password cannot be blank")
        has_letter = any(ch.isalpha() for ch in v)
        has_digit = any(ch.isdigit() for ch in v)
        if not (has_letter and has_digit):
            raise ValueError("Password must include at least one letter and one number")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v: str) -> str:
        if not isinstance(v, str):
            raise ValueError("Email must be a string")
        return v.strip().lower()


class UserProfileResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    shopkeeper_name: str
    shop_name: str
    email: str
    created_at: datetime


class AuthSessionResponse(BaseModel):
    authenticated: bool
    user: UserProfileResponse
    csrf_token: str


def _quantize_money(value) -> Decimal:
    if isinstance(value, bool):
        raise ValueError("Amount must be a valid positive number")
    try:
        dec = Decimal(str(value).strip())
    except (InvalidOperation, AttributeError):
        raise ValueError("Amount must be a valid decimal number")
    if not dec.is_finite():
        raise ValueError("Amount must be finite")
    if dec <= Decimal("0"):
        raise ValueError("Amount must be greater than zero")
    return dec.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


class TransactionBase(BaseModel):
    transaction_type: TransactionType
    description: str = Field(..., min_length=1, max_length=255)
    amount: Decimal
    category: str = Field(..., min_length=1, max_length=100)
    payment_method: str = Field(default="Cash", min_length=1, max_length=50)
    transaction_date: date

    @field_validator("description", "category", "payment_method", mode="before")
    @classmethod
    def strip_non_empty(cls, v: str) -> str:
        if not isinstance(v, str):
            raise ValueError("Value must be a string")
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace")
        return cleaned

    @field_validator("amount", mode="before")
    @classmethod
    def validate_amount(cls, v) -> Decimal:
        return _quantize_money(v)


class TransactionCreate(TransactionBase):
    pass


class TransactionUpdate(BaseModel):
    transaction_type: Optional[TransactionType] = None
    description: Optional[str] = Field(default=None, min_length=1, max_length=255)
    amount: Optional[Decimal] = None
    category: Optional[str] = Field(default=None, min_length=1, max_length=100)
    payment_method: Optional[str] = Field(default=None, min_length=1, max_length=50)
    transaction_date: Optional[date] = None

    @field_validator("description", "category", "payment_method", mode="before")
    @classmethod
    def strip_optional(cls, v):
        if v is None:
            return None
        if not isinstance(v, str):
            raise ValueError("Value must be a string")
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace")
        return cleaned

    @field_validator("amount", mode="before")
    @classmethod
    def validate_optional_amount(cls, v):
        if v is None:
            return None
        return _quantize_money(v)


class TransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    transaction_type: TransactionType
    description: str
    amount: Decimal
    category: str
    payment_method: str
    transaction_date: date
    created_at: datetime


class DeleteTransactionResponse(BaseModel):
    deleted: bool
    id: int
    message: str


class DeleteAllTransactionsResponse(BaseModel):
    deleted: bool
    deleted_count: int
    message: str


class BudgetBase(BaseModel):
    category: str = Field(..., min_length=1, max_length=100)
    amount: Decimal
    period: BudgetPeriod = "monthly"
    start_date: date
    end_date: date

    @field_validator("category", mode="before")
    @classmethod
    def strip_category(cls, v: str) -> str:
        if not isinstance(v, str):
            raise ValueError("Category must be a string")
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Category cannot be empty")
        return cleaned

    @field_validator("amount", mode="before")
    @classmethod
    def validate_amount(cls, v) -> Decimal:
        return _quantize_money(v)

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("end_date must be greater than or equal to start_date")
        return self


class BudgetCreate(BudgetBase):
    pass


class BudgetUpdate(BaseModel):
    category: Optional[str] = Field(default=None, min_length=1, max_length=100)
    amount: Optional[Decimal] = None
    period: Optional[BudgetPeriod] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None

    @field_validator("category", mode="before")
    @classmethod
    def strip_optional_cat(cls, v):
        if v is None:
            return None
        cleaned = str(v).strip()
        if not cleaned:
            raise ValueError("Category cannot be empty")
        return cleaned

    @field_validator("amount", mode="before")
    @classmethod
    def validate_optional_amt(cls, v):
        if v is None:
            return None
        return _quantize_money(v)


class BudgetWithUsageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    category: str
    amount: Decimal
    period: BudgetPeriod
    start_date: date
    end_date: date
    actual_spent: Decimal
    remaining_amount: Decimal
    usage_percentage: Decimal
    status: Literal["normal", "nearing", "over"]
    created_at: datetime
    updated_at: datetime


class VoiceTranscribeResponse(BaseModel):
    success: bool
    transcript: str
    detected_language_code: Optional[str] = None
    requested_language: str
    model: str
    processing_time: Optional[float] = None


class VoiceExtractRequest(BaseModel):
    transcript: str = Field(..., min_length=1, max_length=2000)
    language: str = Field(default="en-IN", max_length=32)


class ExtractedTransactionResponse(BaseModel):
    intent: Literal["transaction", "delete_last", "unknown"]
    transcript: str
    transaction_type: Optional[TransactionType] = None
    description: str
    amount: Optional[Decimal] = None
    category: str
    payment_method: str
    transaction_date: date
    uncertain_fields: List[str] = Field(default_factory=list)
    needs_review: bool = True
    ambiguity_reason: Optional[str] = None
    language_detected: str = "en-IN"
