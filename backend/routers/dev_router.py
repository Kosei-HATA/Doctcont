from datetime import datetime, timedelta
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from database import get_db
from models import (
    User, MedicalRecord, Post, PostReaction, Notification,
    FriendGroup, FriendGroupMember, PostGroupVisibility,
    UserRole, RecordType, PostVisibility, ReactionType, NotificationType,
    TreatmentEstimate, VitalLog, HealthProfile,
)
from auth import pwd_context

router = APIRouter(prefix="/api/dev", tags=["dev"])


@router.post("/seed")
async def seed(db: AsyncSession = Depends(get_db)):
    # Check if already seeded
    result = await db.execute(select(User).where(User.username == "doctor1"))
    if result.scalar_one_or_none():
        return {"message": "Already seeded"}

    # ── Users ──
    doctor1 = User(
        username="doctor1",
        hashed_password=pwd_context.hash("password123"),
        role=UserRole.doctor,
        display_name="田中医師",
    )
    patient1 = User(
        username="patient1",
        hashed_password=pwd_context.hash("password123"),
        role=UserRole.patient,
        display_name="さくら",
        age=28,
        diagnosis="乳がん（ステージI）",
    )
    patient2 = User(
        username="patient2",
        hashed_password=pwd_context.hash("password123"),
        role=UserRole.patient,
        display_name="ひまわり",
        age=35,
        diagnosis="2型糖尿病",
    )
    patient3 = User(
        username="patient3",
        hashed_password=pwd_context.hash("password123"),
        role=UserRole.patient,
        display_name="つくし",
        age=22,
        diagnosis="喘息",
    )
    company1 = User(
        username="company1",
        hashed_password=pwd_context.hash("password123"),
        role=UserRole.company,
        display_name="〇〇生命保険株式会社",
    )
    db.add_all([doctor1, patient1, patient2, patient3, company1])
    await db.flush()

    # ── Medical Records ──
    record1 = MedicalRecord(
        patient_id=patient1.id,
        doctor_id=doctor1.id,
        record_type=RecordType.doctor_record,
        title="初診カルテ",
        body="軽度の頭痛を訴え来院。バイタルサイン正常。経過観察とする。",
        hospital_name="さくら総合病院",
        hospital_address="東京都新宿区西新宿1-1-1",
        department="内科",
    )
    note1 = MedicalRecord(
        patient_id=patient1.id,
        doctor_id=None,
        record_type=RecordType.patient_note,
        title="体調メモ",
        body="最近、朝起きると頭が重い感じがする。水分を多めに取るようにしている。",
    )
    db.add_all([record1, note1])
    await db.flush()

    # ── Friend Groups ──
    group1 = FriendGroup(
        owner_patient_id=patient1.id,
        name="仲良しグループ",
    )
    db.add(group1)
    await db.flush()

    member1 = FriendGroupMember(
        group_id=group1.id,
        member_patient_id=patient2.id,
    )
    db.add(member1)
    await db.flush()

    # ── Posts (with hashtags) ──
    post1 = Post(
        author_patient_id=patient1.id,
        visibility=PostVisibility.community_only,
        text="今日から健康管理を始めました！みなさんよろしくお願いします 😊 #健康管理 #がん治療",
        tags=["健康管理", "がん治療"],
    )
    post2 = Post(
        author_patient_id=patient1.id,
        visibility=PostVisibility.community_only,
        text="毎日の散歩を続けています。少しずつ体力がついてきた気がします。#リハビリ #散歩",
        tags=["リハビリ", "散歩"],
    )
    post3 = Post(
        author_patient_id=patient2.id,
        visibility=PostVisibility.community_only,
        text="食事の記録をつけ始めました。バランスの良い食事を心がけたいです。#食事管理 #糖尿病",
        tags=["食事管理", "糖尿病"],
    )
    post4 = Post(
        author_patient_id=patient1.id,
        visibility=PostVisibility.group_only,
        text="今日の検査結果、問題なしでした！ホッとしたー 😮‍💨 #検査結果",
        tags=["検査結果"],
    )
    post5 = Post(
        author_patient_id=patient3.id,
        visibility=PostVisibility.community_only,
        text="吸入薬を変えてから調子がいいです。同じ喘息の方、情報交換しましょう！ #喘息 #吸入薬",
        tags=["喘息", "吸入薬"],
    )
    db.add_all([post1, post2, post3, post4, post5])
    await db.flush()

    # Link group_only post to group
    pgv = PostGroupVisibility(post_id=post4.id, group_id=group1.id)
    db.add(pgv)

    # ── Reactions ──
    reaction1 = PostReaction(
        post_id=post1.id,
        reactor_patient_id=patient2.id,
        reaction_type=ReactionType.cheer,
    )
    db.add(reaction1)

    # ── Notifications ──
    notif1 = Notification(
        recipient_patient_id=patient1.id,
        type=NotificationType.reaction,
        payload_json={
            "post_id": post1.id,
            "reaction_type": "cheer",
            "reactor_display_name": "ひまわり",
        },
    )
    db.add(notif1)

    # ── Treatment Estimates (Reference Data) ──
    estimates = [
        TreatmentEstimate(
            condition_name="乳がん（ステージI）",
            category="がん",
            description="早期の乳がん。手術＋放射線治療が一般的。5年生存率は95%以上。",
            avg_cost_min=500000,
            avg_cost_max=1500000,
            avg_duration_days_min=90,
            avg_duration_days_max=365,
            insurance_coverage_pct=70,
            notes="高額療養費制度の利用で自己負担を軽減可能",
            source="厚生労働省統計（参考値）",
        ),
        TreatmentEstimate(
            condition_name="胃がん（ステージII）",
            category="がん",
            description="進行性の胃がん。手術＋化学療法が標準治療。",
            avg_cost_min=800000,
            avg_cost_max=3000000,
            avg_duration_days_min=180,
            avg_duration_days_max=730,
            insurance_coverage_pct=70,
            notes="入院日数は平均20-30日",
            source="厚生労働省統計（参考値）",
        ),
        TreatmentEstimate(
            condition_name="肺がん（ステージIII）",
            category="がん",
            description="局所進行肺がん。化学放射線療法が中心。免疫療法も選択肢に。",
            avg_cost_min=1000000,
            avg_cost_max=5000000,
            avg_duration_days_min=180,
            avg_duration_days_max=1095,
            insurance_coverage_pct=70,
            notes="分子標的薬使用の場合、費用が大幅に増加する場合あり",
            source="厚生労働省統計（参考値）",
        ),
        TreatmentEstimate(
            condition_name="2型糖尿病",
            category="生活習慣病",
            description="インスリン抵抗性による慢性疾患。食事療法＋運動療法＋薬物療法。",
            avg_cost_min=120000,
            avg_cost_max=360000,
            avg_duration_days_min=365,
            avg_duration_days_max=36500,
            insurance_coverage_pct=70,
            notes="年間費用。合併症がない場合。インスリン使用で費用増加。",
            source="日本糖尿病学会（参考値）",
        ),
        TreatmentEstimate(
            condition_name="高血圧",
            category="生活習慣病",
            description="慢性的に血圧が高い状態。降圧薬による継続的な治療が必要。",
            avg_cost_min=60000,
            avg_cost_max=180000,
            avg_duration_days_min=365,
            avg_duration_days_max=36500,
            insurance_coverage_pct=70,
            notes="年間費用。定期的な通院が必要。",
            source="日本高血圧学会（参考値）",
        ),
        TreatmentEstimate(
            condition_name="骨折（大腿骨）",
            category="整形外科",
            description="大腿骨の骨折。手術＋リハビリが必要。高齢者に多い。",
            avg_cost_min=400000,
            avg_cost_max=1200000,
            avg_duration_days_min=60,
            avg_duration_days_max=180,
            insurance_coverage_pct=70,
            notes="リハビリ期間を含む。人工関節置換の場合は費用増加。",
            source="厚生労働省統計（参考値）",
        ),
        TreatmentEstimate(
            condition_name="気管支喘息",
            category="呼吸器",
            description="慢性的な気道炎症。吸入ステロイド薬による長期管理が基本。",
            avg_cost_min=60000,
            avg_cost_max=240000,
            avg_duration_days_min=365,
            avg_duration_days_max=36500,
            insurance_coverage_pct=70,
            notes="年間費用。生物学的製剤使用の場合は大幅に増加。",
            source="日本アレルギー学会（参考値）",
        ),
        TreatmentEstimate(
            condition_name="うつ病",
            category="精神科",
            description="気分の落ち込みや意欲低下が続く精神疾患。薬物療法＋心理療法。",
            avg_cost_min=120000,
            avg_cost_max=480000,
            avg_duration_days_min=180,
            avg_duration_days_max=1095,
            insurance_coverage_pct=70,
            notes="年間費用。自立支援医療制度で自己負担1割に軽減可能。",
            source="日本精神神経学会（参考値）",
        ),
    ]
    db.add_all(estimates)

    # ── Sample Vital Logs (for patient1) ──
    now = datetime.utcnow()
    vitals = [
        VitalLog(patient_id=patient1.id, temperature=36.5, systolic_bp=120, diastolic_bp=78, weight=52.0, note="体調良好", recorded_at=now - timedelta(days=6)),
        VitalLog(patient_id=patient1.id, temperature=36.7, systolic_bp=118, diastolic_bp=75, weight=52.1, note="", recorded_at=now - timedelta(days=5)),
        VitalLog(patient_id=patient1.id, temperature=36.4, systolic_bp=122, diastolic_bp=80, weight=51.8, note="少し疲れた", recorded_at=now - timedelta(days=4)),
        VitalLog(patient_id=patient1.id, temperature=36.8, systolic_bp=125, diastolic_bp=82, weight=52.0, note="", recorded_at=now - timedelta(days=3)),
        VitalLog(patient_id=patient1.id, temperature=36.3, systolic_bp=119, diastolic_bp=76, weight=51.9, note="散歩30分", recorded_at=now - timedelta(days=2)),
        VitalLog(patient_id=patient1.id, temperature=36.6, systolic_bp=121, diastolic_bp=79, weight=52.2, note="", recorded_at=now - timedelta(days=1)),
        VitalLog(patient_id=patient1.id, temperature=36.5, systolic_bp=120, diastolic_bp=77, weight=52.0, note="調子がいい", recorded_at=now),
    ]
    db.add_all(vitals)

    # ── Sample Health Profile (for patient1) ──
    profile = HealthProfile(
        patient_id=patient1.id,
        diet_restrictions=["低塩分", "乳製品控えめ"],
        can_travel=True,
        travel_notes="長時間のフライトは避ける",
        exercise_level="light",
        allergies=["花粉"],
        current_medications=["タモキシフェン"],
        mobility_level="independent",
        sleep_quality="fair",
        pain_level=2,
        additional_notes="治療経過は順調",
    )
    db.add(profile)

    await db.commit()
    return {
        "message": "Seed data created",
        "users": ["doctor1", "patient1", "patient2", "patient3"],
        "records": 2,
        "patient_notes": 1,
        "groups": 1,
        "posts": 5,
        "reactions": 1,
        "notifications": 1,
        "treatment_estimates": len(estimates),
        "vital_logs": len(vitals),
    }
