import uuid
import enum
from datetime import datetime
from sqlalchemy import (
    Column, String, Text, DateTime, ForeignKey, Enum, JSON,
    UniqueConstraint, Boolean, Integer, Float,
)
from sqlalchemy.orm import relationship
from database import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


# ── Enums ──────────────────────────────────────────────

class UserRole(str, enum.Enum):
    doctor = "doctor"
    patient = "patient"
    company = "company"
    admin = "admin"


class PostVisibility(str, enum.Enum):
    community_only = "community_only"
    group_only = "group_only"


class ReactionType(str, enum.Enum):
    cheer = "cheer"
    helpful = "helpful"
    empathy = "empathy"


class NotificationType(str, enum.Enum):
    reaction = "reaction"


class RecordType(str, enum.Enum):
    doctor_record = "doctor_record"
    patient_note = "patient_note"


class MessageRecipientType(str, enum.Enum):
    company = "company"
    private = "private"


# ── Users ──────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=generate_uuid)
    username = Column(String(100), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    role = Column(Enum(UserRole), nullable=False)
    is_approved = Column(Boolean, nullable=False, default=False)
    real_name = Column(String(100), nullable=True)
    display_name = Column(String(100), nullable=False, default="匿名")
    age = Column(Integer, nullable=True)
    diagnosis = Column(String(200), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # relationships
    medical_records_as_doctor = relationship(
        "MedicalRecord", back_populates="doctor", foreign_keys="MedicalRecord.doctor_id"
    )
    medical_records_as_patient = relationship(
        "MedicalRecord", back_populates="patient", foreign_keys="MedicalRecord.patient_id"
    )
    posts = relationship("Post", back_populates="author")
    reactions = relationship("PostReaction", back_populates="reactor")
    notifications = relationship("Notification", back_populates="recipient")
    share_links = relationship("ShareLink", back_populates="patient")
    owned_groups = relationship("FriendGroup", back_populates="owner")
    friends = relationship("Friend", foreign_keys="Friend.patient_id", back_populates="patient", cascade="all, delete-orphan")
    friend_of = relationship("Friend", foreign_keys="Friend.friend_id", back_populates="friend_user", cascade="all, delete-orphan")

# ── Friends ───────────────────────────────────────────

class Friend(Base):
    __tablename__ = "friends"
    __table_args__ = (
        UniqueConstraint("patient_id", "friend_id", name="uq_patient_friend"),
    )

    id = Column(String, primary_key=True, default=generate_uuid)
    patient_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    friend_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    patient = relationship("User", foreign_keys=[patient_id], back_populates="friends")
    friend_user = relationship("User", foreign_keys=[friend_id], back_populates="friend_of")


# ── Medical Records ───────────────────────────────────

class MedicalRecord(Base):
    __tablename__ = "medical_records"

    id = Column(String, primary_key=True, default=generate_uuid)
    patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    doctor_id = Column(String, ForeignKey("users.id"), nullable=True, index=True)  # nullable for patient notes
    record_type = Column(Enum(RecordType), nullable=False, default=RecordType.doctor_record)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    image_url = Column(String(500), nullable=True)
    hospital_name = Column(String(200), nullable=True)
    hospital_address = Column(String(500), nullable=True)
    department = Column(String(100), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    doctor = relationship("User", back_populates="medical_records_as_doctor", foreign_keys=[doctor_id])
    patient = relationship("User", back_populates="medical_records_as_patient", foreign_keys=[patient_id])
    share_links = relationship("ShareLink", back_populates="record")


# ── Share Links ───────────────────────────────────────

class ShareLink(Base):
    __tablename__ = "share_links"

    id = Column(String, primary_key=True, default=generate_uuid)
    record_id = Column(String, ForeignKey("medical_records.id"), nullable=False, index=True)
    patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    token_hash = Column(String(64), nullable=False, unique=True, index=True)
    expires_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    record = relationship("MedicalRecord", back_populates="share_links")
    patient = relationship("User", back_populates="share_links")


# ── Audit Logs ────────────────────────────────────────

class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String, primary_key=True, default=generate_uuid)
    actor_id = Column(String, ForeignKey("users.id"), nullable=True)
    action = Column(String(50), nullable=False)
    resource_type = Column(String(50), nullable=False)
    resource_id = Column(String, nullable=True)
    detail = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


# ── Friend Groups ────────────────────────────────────

class FriendGroup(Base):
    __tablename__ = "friend_groups"

    id = Column(String, primary_key=True, default=generate_uuid)
    owner_patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String(100), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    owner = relationship("User", back_populates="owned_groups")
    members = relationship("FriendGroupMember", back_populates="group", cascade="all, delete-orphan")
    post_visibilities = relationship("PostGroupVisibility", back_populates="group")


class FriendGroupMember(Base):
    __tablename__ = "friend_group_members"
    __table_args__ = (
        UniqueConstraint("group_id", "member_patient_id", name="uq_group_member"),
    )

    id = Column(String, primary_key=True, default=generate_uuid)
    group_id = Column(String, ForeignKey("friend_groups.id", ondelete="CASCADE"), nullable=False, index=True)
    member_patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    group = relationship("FriendGroup", back_populates="members")
    member = relationship("User")


# ── Community: Posts ──────────────────────────────────

class Post(Base):
    __tablename__ = "posts"

    id = Column(String, primary_key=True, default=generate_uuid)
    author_patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    visibility = Column(Enum(PostVisibility), nullable=False, default=PostVisibility.community_only)
    text = Column(Text, nullable=False)
    image_url = Column(String(500), nullable=True)
    tags = Column(JSON, nullable=True, default=list)  # hashtags list
    created_at = Column(DateTime, default=datetime.utcnow)
    deleted_at = Column(DateTime, nullable=True)

    author = relationship("User", back_populates="posts")
    reactions = relationship("PostReaction", back_populates="post")
    group_visibilities = relationship("PostGroupVisibility", back_populates="post", cascade="all, delete-orphan")


class PostGroupVisibility(Base):
    __tablename__ = "post_group_visibilities"
    __table_args__ = (
        UniqueConstraint("post_id", "group_id", name="uq_post_group"),
    )

    id = Column(String, primary_key=True, default=generate_uuid)
    post_id = Column(String, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False, index=True)
    group_id = Column(String, ForeignKey("friend_groups.id", ondelete="CASCADE"), nullable=False, index=True)

    post = relationship("Post", back_populates="group_visibilities")
    group = relationship("FriendGroup", back_populates="post_visibilities")


# ── Community: PostReactions ──────────────────────────

class PostReaction(Base):
    __tablename__ = "post_reactions"
    __table_args__ = (
        UniqueConstraint("post_id", "reactor_patient_id", "reaction_type", name="uq_post_reactor_type"),
    )

    id = Column(String, primary_key=True, default=generate_uuid)
    post_id = Column(String, ForeignKey("posts.id"), nullable=False, index=True)
    reactor_patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    reaction_type = Column(Enum(ReactionType), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    post = relationship("Post", back_populates="reactions")
    reactor = relationship("User", back_populates="reactions")


# ── Community: Notifications ─────────────────────────

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String, primary_key=True, default=generate_uuid)
    recipient_patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    type = Column(Enum(NotificationType), nullable=False, default=NotificationType.reaction)
    payload_json = Column(JSON, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    read_at = Column(DateTime, nullable=True)

    recipient = relationship("User", back_populates="notifications")


# ── Health Profile ────────────────────────────────────

class HealthProfile(Base):
    __tablename__ = "health_profiles"

    id = Column(String, primary_key=True, default=generate_uuid)
    patient_id = Column(String, ForeignKey("users.id"), nullable=False, unique=True, index=True)
    # ── 旧フィールド ──
    diet_restrictions = Column(JSON, nullable=True, default=list)
    can_travel = Column(Boolean, nullable=True)
    travel_notes = Column(Text, nullable=True)
    exercise_level = Column(String(50), nullable=True)
    allergies = Column(JSON, nullable=True, default=list)
    current_medications = Column(JSON, nullable=True, default=list)
    mobility_level = Column(String(50), nullable=True)
    sleep_quality = Column(String(50), nullable=True)
    pain_level = Column(Integer, nullable=True)
    additional_notes = Column(Text, nullable=True)
    # ── 新質問票フィールド ──
    forbidden_foods = Column(Text, nullable=True)          # 食べてはいけないもの（自由記述）
    exercise_restriction = Column(String(20), nullable=True)  # 運動: ok/caution/ng
    outing_restriction = Column(String(20), nullable=True)    # 外出: ok/caution/ng
    prolonged_standing = Column(String(20), nullable=True)    # 長時間の立ち姿勢: ok/caution/ng
    desk_work = Column(String(20), nullable=True)             # 長時間のデスクワーク: ok/caution/ng
    alcohol = Column(String(20), nullable=True)               # 飲酒: ok/caution/ng
    smoking = Column(String(20), nullable=True)               # 喫煙: ok/caution/ng
    bathing = Column(String(20), nullable=True)               # 入浴: ok/caution/ng
    transportation = Column(JSON, nullable=True, default=list) # 交通手段（複数選択）
    driving = Column(String(20), nullable=True)               # 運転: ok/caution/ng
    medication_status = Column(Text, nullable=True)           # 服薬状況（自由記述）
    needs_hospital_visit = Column(Boolean, nullable=True)     # 通院の必要性
    medication_side_effects = Column(Text, nullable=True)     # 薬の副作用（自由記述）
    heavy_lifting = Column(String(20), nullable=True)         # 重いものの負担: ok/caution/ng
    commute_method = Column(JSON, nullable=True, default=list) # 通勤手段（複数選択）
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


# ── Medical Appointments (通院・入院カレンダー) ───────────

class AppointmentType(str, enum.Enum):
    hospital_visit = "hospital_visit"  # 通院
    hospitalization = "hospitalization"  # 入院
    other = "other"                     # その他


class MedicalAppointment(Base):
    __tablename__ = "medical_appointments"

    id = Column(String, primary_key=True, default=generate_uuid)
    patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    event_type = Column(Enum(AppointmentType), nullable=False, default=AppointmentType.hospital_visit)
    start_date = Column(String(10), nullable=False)   # ISO date: YYYY-MM-DD
    end_date = Column(String(10), nullable=True)       # 入院期間の終了日（通院はNone）
    hospital_name = Column(String(200), nullable=True)
    department = Column(String(100), nullable=True)
    notes = Column(Text, nullable=True)
    share_token = Column(String(64), nullable=True, unique=True, index=True)  # 共有トークン
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    patient = relationship("User")


# ── Vital Logs ────────────────────────────────────────

class VitalLog(Base):
    __tablename__ = "vital_logs"

    id = Column(String, primary_key=True, default=generate_uuid)
    patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    temperature = Column(Float, nullable=True)  # °C
    systolic_bp = Column(Integer, nullable=True)  # mmHg
    diastolic_bp = Column(Integer, nullable=True)  # mmHg
    weight = Column(Float, nullable=True)  # kg
    note = Column(Text, nullable=True)
    recorded_at = Column(DateTime, default=datetime.utcnow)


# ── Treatment Estimates (Reference Data) ──────────────

class TreatmentEstimate(Base):
    __tablename__ = "treatment_estimates"

    id = Column(String, primary_key=True, default=generate_uuid)
    condition_name = Column(String(200), nullable=False, index=True)  # e.g. がん, 糖尿病
    category = Column(String(100), nullable=False)  # e.g. がん, 生活習慣病, 整形外科
    description = Column(Text, nullable=True)
    avg_cost_min = Column(Integer, nullable=False)  # yen
    avg_cost_max = Column(Integer, nullable=False)
    avg_duration_days_min = Column(Integer, nullable=False)
    avg_duration_days_max = Column(Integer, nullable=False)
    insurance_coverage_pct = Column(Integer, nullable=True, default=70)  # %
    notes = Column(Text, nullable=True)
    source = Column(String(200), nullable=True)


# ── Documents ─────────────────────────────────────────

class Document(Base):
    __tablename__ = "documents"

    id = Column(String, primary_key=True, default=generate_uuid)
    patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    file_url = Column(String(500), nullable=False)
    doc_type = Column(String(50), nullable=True)  # diagnosis, prescription, other
    created_at = Column(DateTime, default=datetime.utcnow)


# ── Messages ──────────────────────────────────────────

class Message(Base):
    __tablename__ = "messages"

    id = Column(String, primary_key=True, default=generate_uuid)
    sender_patient_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    recipient_type = Column(Enum(MessageRecipientType), nullable=False)
    # 外部の企業アカウントへ送信する場合の紐付け用
    recipient_user_id = Column(String, ForeignKey("users.id"), nullable=True, index=True)
    recipient_name = Column(String(200), nullable=True)
    recipient_email = Column(String(200), nullable=True)
    subject = Column(String(200), nullable=True)
    body = Column(Text, nullable=True)
    # What's being shared
    document_ids = Column(JSON, nullable=True, default=list)  # list of document IDs
    include_health_profile = Column(Boolean, default=False)
    include_vitals = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
