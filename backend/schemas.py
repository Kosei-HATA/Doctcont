from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


# ── Auth ───────────────────────────────────────

class RegisterRequest(BaseModel):
    username: str
    password: str
    role: str  # "doctor" | "patient"
    real_name: Optional[str] = None
    display_name: Optional[str] = None
    age: Optional[int] = None
    diagnosis: Optional[str] = None


class LoginRequest(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    id: str
    username: str
    role: str
    is_approved: bool
    real_name: Optional[str] = None
    display_name: str
    age: Optional[int] = None
    diagnosis: Optional[str] = None
    access_token: Optional[str] = None

    class Config:
        from_attributes = True


class UserProfileUpdateRequest(BaseModel):
    real_name: Optional[str] = None
    display_name: Optional[str] = None
    age: Optional[int] = None
    diagnosis: Optional[str] = None


# ── Medical Records ───────────────────────────

class RecordCreateRequest(BaseModel):
    patient_id: str
    title: str
    body: str
    hospital_name: Optional[str] = None
    hospital_address: Optional[str] = None
    department: Optional[str] = None
    image_url: Optional[str] = None


class RecordUpdateRequest(BaseModel):
    title: Optional[str] = None
    body: Optional[str] = None
    hospital_name: Optional[str] = None
    hospital_address: Optional[str] = None
    department: Optional[str] = None
    image_url: Optional[str] = None


class PatientNoteCreateRequest(BaseModel):
    title: str
    body: str
    hospital_name: Optional[str] = None
    hospital_address: Optional[str] = None
    department: Optional[str] = None
    image_url: Optional[str] = None


class PatientNoteUpdateRequest(BaseModel):
    title: Optional[str] = None
    body: Optional[str] = None
    hospital_name: Optional[str] = None
    hospital_address: Optional[str] = None
    department: Optional[str] = None
    image_url: Optional[str] = None


class RecordResponse(BaseModel):
    id: str
    patient_id: str
    doctor_id: Optional[str] = None
    record_type: str = "doctor_record"
    title: str
    body: str
    image_url: Optional[str] = None
    hospital_name: Optional[str] = None
    hospital_address: Optional[str] = None
    department: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    doctor_name: Optional[str] = None
    is_doctor_authored: bool = False

    class Config:
        from_attributes = True


# ── Share Links ────────────────────────────────

class ShareLinkCreateRequest(BaseModel):
    expires_in_hours: Optional[int] = 24


class ShareLinkResponse(BaseModel):
    id: str
    record_id: str
    token: Optional[str] = None  # returned only on creation
    expires_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True


class SharedRecordResponse(BaseModel):
    title: str
    body: str
    doctor_name: Optional[str] = None
    created_at: datetime
    is_verified: bool = False
    doctor_badge: bool = False
    image_url: Optional[str] = None
    hospital_name: Optional[str] = None
    hospital_address: Optional[str] = None
    department: Optional[str] = None
    record_type: str = "doctor_record"


# ── Friend Groups ─────────────────────────────

class GroupCreateRequest(BaseModel):
    name: str


class GroupMemberRequest(BaseModel):
    member_patient_id: str


class GroupMemberResponse(BaseModel):
    id: str
    member_patient_id: str
    display_name: str

    class Config:
        from_attributes = True


class GroupResponse(BaseModel):
    id: str
    name: str
    member_count: int = 0
    members: List[GroupMemberResponse] = []
    created_at: datetime

    class Config:
        from_attributes = True


# ── Friends ───────────────────────────────────

class AddFriendRequest(BaseModel):
    username: str

class FriendResponse(BaseModel):
    id: str
    patient_id: str
    friend_id: str
    friend_display_name: str
    friend_username: str
    created_at: datetime

    class Config:
        from_attributes = True

# ── Community: Posts ────────────────────────────

class PostCreateRequest(BaseModel):
    text: str
    visibility: str = "community_only"  # "community_only" | "group_only"
    group_ids: List[str] = []
    image_url: Optional[str] = None
    tags: List[str] = []


class ReactionCounts(BaseModel):
    cheer: int = 0
    helpful: int = 0
    empathy: int = 0


class PostResponse(BaseModel):
    id: str
    author_display_name: str
    author_age: Optional[int] = None
    author_diagnosis: Optional[str] = None
    text: str
    image_url: Optional[str] = None
    tags: List[str] = []
    created_at: datetime
    is_mine: bool = False
    visibility: str = "community_only"
    group_names: List[str] = []
    counts: ReactionCounts = ReactionCounts()
    my_reactions: List[str] = []

    class Config:
        from_attributes = True


class FeedResponse(BaseModel):
    posts: List[PostResponse]
    total: int


# ── Community: Reactions ───────────────────────

class ReactionRequest(BaseModel):
    reaction_type: str  # cheer | helpful | empathy


class ReactorInfo(BaseModel):
    display_name: str
    reaction_type: str
    created_at: datetime


class PostReactionsResponse(BaseModel):
    post_id: str
    total: int
    reactors: List[ReactorInfo]


# ── Notifications ──────────────────────────────

class NotificationResponse(BaseModel):
    id: str
    type: str
    payload_json: Optional[dict] = None
    created_at: datetime
    read_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class NotificationsListResponse(BaseModel):
    notifications: List[NotificationResponse]
    unread_count: int


# ── Upload ─────────────────────────────────────

class UploadResponse(BaseModel):
    url: str
    filename: str


# ── Health Profile ─────────────────────────────

class HealthProfileRequest(BaseModel):
    diet_restrictions: List[str] = []
    can_travel: Optional[bool] = None
    travel_notes: Optional[str] = None
    exercise_level: Optional[str] = None
    allergies: List[str] = []
    current_medications: List[str] = []
    mobility_level: Optional[str] = None
    sleep_quality: Optional[str] = None
    pain_level: Optional[int] = None
    additional_notes: Optional[str] = None
    # 新質問票フィールド
    forbidden_foods: Optional[str] = None
    exercise_restriction: Optional[str] = None   # ok / caution / ng
    outing_restriction: Optional[str] = None
    prolonged_standing: Optional[str] = None
    desk_work: Optional[str] = None
    alcohol: Optional[str] = None
    smoking: Optional[str] = None
    bathing: Optional[str] = None
    transportation: List[str] = []
    driving: Optional[str] = None
    medication_status: Optional[str] = None
    needs_hospital_visit: Optional[bool] = None
    medication_side_effects: Optional[str] = None
    heavy_lifting: Optional[str] = None
    commute_method: List[str] = []


class HealthProfileResponse(BaseModel):
    id: str
    patient_id: str
    diet_restrictions: List[str] = []
    can_travel: Optional[bool] = None
    travel_notes: Optional[str] = None
    exercise_level: Optional[str] = None
    allergies: List[str] = []
    current_medications: List[str] = []
    mobility_level: Optional[str] = None
    sleep_quality: Optional[str] = None
    pain_level: Optional[int] = None
    additional_notes: Optional[str] = None
    # 新質問票フィールド
    forbidden_foods: Optional[str] = None
    exercise_restriction: Optional[str] = None
    outing_restriction: Optional[str] = None
    prolonged_standing: Optional[str] = None
    desk_work: Optional[str] = None
    alcohol: Optional[str] = None
    smoking: Optional[str] = None
    bathing: Optional[str] = None
    transportation: List[str] = []
    driving: Optional[str] = None
    medication_status: Optional[str] = None
    needs_hospital_visit: Optional[bool] = None
    medication_side_effects: Optional[str] = None
    heavy_lifting: Optional[str] = None
    commute_method: List[str] = []
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Medical Appointments ──────────────────────────────

class AppointmentCreateRequest(BaseModel):
    title: str
    event_type: str = "hospital_visit"  # hospital_visit | hospitalization | other
    start_date: str                     # YYYY-MM-DD
    end_date: Optional[str] = None
    hospital_name: Optional[str] = None
    department: Optional[str] = None
    notes: Optional[str] = None


class AppointmentUpdateRequest(BaseModel):
    title: Optional[str] = None
    event_type: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    hospital_name: Optional[str] = None
    department: Optional[str] = None
    notes: Optional[str] = None


class AppointmentResponse(BaseModel):
    id: str
    patient_id: str
    title: str
    event_type: str
    start_date: str
    end_date: Optional[str] = None
    hospital_name: Optional[str] = None
    department: Optional[str] = None
    notes: Optional[str] = None
    share_token: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ── Vital Logs ─────────────────────────────────

class VitalLogRequest(BaseModel):
    temperature: Optional[float] = None
    systolic_bp: Optional[int] = None
    diastolic_bp: Optional[int] = None
    weight: Optional[float] = None
    note: Optional[str] = None


class VitalLogResponse(BaseModel):
    id: str
    patient_id: str
    temperature: Optional[float] = None
    systolic_bp: Optional[int] = None
    diastolic_bp: Optional[int] = None
    weight: Optional[float] = None
    note: Optional[str] = None
    recorded_at: datetime

    class Config:
        from_attributes = True


# ── Treatment Estimates ────────────────────────

class EstimateResponse(BaseModel):
    id: str
    condition_name: str
    category: str
    description: Optional[str] = None
    avg_cost_min: int
    avg_cost_max: int
    avg_duration_days_min: int
    avg_duration_days_max: int
    insurance_coverage_pct: Optional[int] = 70
    notes: Optional[str] = None
    source: Optional[str] = None

    class Config:
        from_attributes = True


class EstimateCategoryResponse(BaseModel):
    category: str
    count: int


# ── Documents ──────────────────────────────────

class DocumentResponse(BaseModel):
    id: str
    patient_id: str
    title: str
    file_url: str
    doc_type: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ── Messages ───────────────────────────────────

class MessageCreateRequest(BaseModel):
    recipient_type: str  # "company" | "private"
    recipient_user_id: Optional[str] = None
    recipient_name: Optional[str] = None
    recipient_email: Optional[str] = None
    subject: Optional[str] = None
    body: Optional[str] = None
    document_ids: List[str] = []
    include_health_profile: bool = False
    include_vitals: bool = False


class MessageResponse(BaseModel):
    id: str
    sender_patient_id: str
    recipient_type: str
    recipient_user_id: Optional[str] = None
    recipient_name: Optional[str] = None
    recipient_email: Optional[str] = None
    subject: Optional[str] = None
    body: Optional[str] = None
    document_ids: List[str] = []
    include_health_profile: bool = False
    include_vitals: bool = False
    created_at: datetime

    class Config:
        from_attributes = True
