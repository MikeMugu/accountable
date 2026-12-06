"""Pydantic request models and validation rules (R-REC-1 to R-REC-4).

Responses are plain dicts built by the services, described by the response models
at the end of this module so the OpenAPI schema (and the frontend types) are exact.
"""

import re
from datetime import UTC, date, datetime
from typing import Annotated, Any, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    field_validator,
    model_validator,
)

from .stages import Stage

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s.]+$")
SCHEME_RE = re.compile(r"^[a-zA-Z][a-zA-Z0-9+.-]*://")

ContactStatus = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]


def _blank_to_none(value: Any) -> Any:
    if isinstance(value, str) and not value.strip():
        return None
    return value


OptionalText = Annotated[str | None, BeforeValidator(_blank_to_none)]
OptionalDate = Annotated[date | None, BeforeValidator(_blank_to_none)]
OptionalId = Annotated[int | None, BeforeValidator(_blank_to_none)]
RequiredText = Annotated[str, Field(min_length=1)]


class _Input(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    # Fields that may be left out of an update but never set to null.
    _required_on_update: tuple[str, ...] = ()

    @model_validator(mode="after")
    def _no_null_required(self) -> "_Input":
        for name in self._required_on_update:
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"__field__{name}:This field is required")
        return self


def _check_email(value: str | None) -> str | None:
    if value is not None and not EMAIL_RE.match(value):
        raise ValueError("Enter a valid email address, like name@company.com")
    return value


def _normalize_website(value: str | None) -> str | None:
    if value is not None and not SCHEME_RE.match(value):
        return f"https://{value}"
    return value


Email = Annotated[OptionalText, AfterValidator(_check_email)]
Website = Annotated[OptionalText, AfterValidator(_normalize_website)]


# Organizations


class OrganizationCreate(_Input):
    name: RequiredText
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


class OrganizationUpdate(_Input):
    _required_on_update = ("name",)
    name: RequiredText | None = None
    website: Website = None
    industry: OptionalText = None
    notes: OptionalText = None


# Contacts


class ContactCreate(_Input):
    name: RequiredText
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    status: ContactStatus = "lead"
    organization_id: OptionalId = None


class ContactUpdate(_Input):
    _required_on_update = ("name", "status")
    name: RequiredText | None = None
    email: Email = None
    phone: OptionalText = None
    job_title: OptionalText = None
    status: ContactStatus | None = None
    organization_id: OptionalId = None


# Deals

Value = Annotated[int, Field(ge=0, strict=False)]
Probability = Annotated[int, Field(ge=0, le=100)]


class DealCreate(_Input):
    name: RequiredText
    stage: Stage = "new"
    value: Value
    probability: Probability | None = None
    close_date: OptionalDate = None
    organization_id: OptionalId = None
    contact_id: OptionalId = None


class DealUpdate(_Input):
    _required_on_update = ("name", "stage", "value", "probability")
    name: RequiredText | None = None
    stage: Stage | None = None
    value: Value | None = None
    probability: Probability | None = None
    close_date: OptionalDate = None
    organization_id: OptionalId = None
    contact_id: OptionalId = None


class DealMove(_Input):
    stage: Stage
    position: Annotated[int, Field(ge=0)]


# Activities


def _to_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


class ActivityCreate(_Input):
    type: ActivityType
    description: RequiredText
    occurred_at: Annotated[datetime, AfterValidator(_to_utc)]
    follow_up_date: OptionalDate = None
    done: bool = False
    contact_id: OptionalId = None
    deal_id: OptionalId = None

    @model_validator(mode="after")
    def _needs_a_link(self) -> "ActivityCreate":
        if self.contact_id is None and self.deal_id is None:
            raise ValueError("__field__contact_id:Choose a contact or a deal, or both")
        return self


class ActivityUpdate(_Input):
    _required_on_update = ("type", "description", "occurred_at", "done")
    type: ActivityType | None = None
    description: RequiredText | None = None
    occurred_at: datetime | None = None
    follow_up_date: OptionalDate = None
    done: bool | None = None
    contact_id: OptionalId = None
    deal_id: OptionalId = None

    @field_validator("occurred_at")
    @classmethod
    def _utc(cls, value: datetime | None) -> datetime | None:
        return _to_utc(value) if value is not None else None


# Responses


class Ref(BaseModel):
    id: int
    name: str


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    created_at: str
    updated_at: str


class OrganizationRow(Organization):
    contact_count: int
    open_deal_count: int
    open_value: int


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    status: ContactStatus
    organization_id: int | None
    created_at: str
    updated_at: str


class ContactRow(Contact):
    organization_name: str | None


class Deal(BaseModel):
    id: int
    name: str
    stage: Stage
    value: int
    probability: int
    close_date: str | None
    position: int
    furthest_stage: Stage
    organization_id: int | None
    contact_id: int | None
    created_at: str
    updated_at: str


class DealRow(Deal):
    organization_name: str | None
    contact_name: str | None
    is_late: bool


class Who(BaseModel):
    """Who added a record and who last changed it (R-WHO-1)."""

    created_by_name: str
    updated_by_name: str


class OrganizationDetail(Organization, Who):
    contacts: list[ContactRow]
    deals: list[DealRow]


class ContactDetail(Contact, Who):
    organization: Ref | None
    deals: list[DealRow]


class DealDetail(DealRow, Who):
    organization: Ref | None
    contact: Ref | None


class Activity(Who):
    id: int
    type: ActivityType
    description: str
    occurred_at: str
    follow_up_date: str | None
    done: bool
    contact_id: int | None
    deal_id: int | None
    created_at: str
    updated_at: str


class TimelineEntry(BaseModel):
    key: str
    kind: Literal["activity", "event"]
    id: int
    type: Literal["note", "call", "email", "stage_changed", "became_customer", "customer_reverted"]
    text: str
    occurred_at: str
    follow_up_date: str | None = None
    done: bool | None = None
    contact: Ref | None = None
    deal: Ref | None = None
    # Activities only: system entries record no person.
    created_at: str | None = None
    created_by_name: str | None = None
    updated_at: str | None = None
    updated_by_name: str | None = None


class DeletePreview(BaseModel):
    contacts: int | None = None
    deals: int | None = None
    activities: int | None = None


class PipelineColumn(BaseModel):
    stage: Stage
    label: str
    is_open: bool
    deals: list[DealRow]
    count: int
    total_value: int
    expected_revenue: int


class PipelineTotals(BaseModel):
    open_value: int
    expected_revenue: int
    open_count: int


class Pipeline(BaseModel):
    columns: list[PipelineColumn]
    totals: PipelineTotals
    closed_window_days: int


class Kpis(BaseModel):
    open_value: int
    expected_revenue: int
    open_count: int
    late_count: int
    won_value_this_month: int
    won_value_last_month: int
    won_count_this_month: int
    overdue_follow_ups: int


class MonthPoint(BaseModel):
    month: str
    won_value: int
    won_count: int
    lost_count: int


class FunnelStage(BaseModel):
    stage: Stage
    value: int
    count: int


class PipelineStage(BaseModel):
    stage: Stage
    value: int
    expected: int
    count: int


class FollowUp(BaseModel):
    id: int
    type: ActivityType
    description: str
    follow_up_date: str
    days_overdue: int
    contact: Ref | None
    deal: Ref | None


class FollowUps(BaseModel):
    overdue: list[FollowUp]
    upcoming: list[FollowUp]


class Dashboard(BaseModel):
    today: str
    kpis: Kpis
    months: list[MonthPoint]
    funnel: list[FunnelStage]
    pipeline: list[PipelineStage]
    follow_ups: FollowUps
    recent: list[TimelineEntry]


# People and sign-in


class Me(BaseModel):
    id: str
    name: str
    email: str | None


class AuthConfig(BaseModel):
    supabase_url: str
    publishable_key: str


# Search


class SearchOrganization(BaseModel):
    id: int
    name: str
    industry: str | None


class SearchContact(BaseModel):
    id: int
    name: str
    organization_name: str | None


class SearchDeal(BaseModel):
    id: int
    name: str
    organization_name: str | None
    stage: Stage


class SearchResults(BaseModel):
    organizations: list[SearchOrganization]
    contacts: list[SearchContact]
    deals: list[SearchDeal]
