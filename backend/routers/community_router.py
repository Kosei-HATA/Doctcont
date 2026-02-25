import re
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_, or_

from database import get_db
from models import (
    User, Post, PostReaction, Notification, PostGroupVisibility,
    FriendGroup, FriendGroupMember,
    ReactionType, NotificationType, PostVisibility,
)
from schemas import (
    PostCreateRequest, PostResponse, FeedResponse, ReactionCounts,
    ReactionRequest, PostReactionsResponse, ReactorInfo,
)
from auth import require_patient

router = APIRouter(prefix="/api/community", tags=["community"])

HASHTAG_RE = re.compile(r'#([\w\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]+)')


@router.post("/posts", response_model=PostResponse)
async def create_post(
    req: PostCreateRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    if not req.text.strip():
        raise HTTPException(status_code=400, detail="Post text cannot be empty")

    try:
        visibility = PostVisibility(req.visibility)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid visibility")

    # Validate groups if group_only
    group_names = []
    if visibility == PostVisibility.group_only:
        if not req.group_ids:
            raise HTTPException(status_code=400, detail="group_ids required for group_only visibility")
        # Verify all groups belong to this user
        for gid in req.group_ids:
            result = await db.execute(
                select(FriendGroup).where(
                    FriendGroup.id == gid,
                    FriendGroup.owner_patient_id == patient.id,
                )
            )
            group = result.scalar_one_or_none()
            if not group:
                raise HTTPException(status_code=404, detail=f"Group {gid} not found")
            group_names.append(group.name)

    # Extract hashtags from text and merge with explicit tags
    text_tags = HASHTAG_RE.findall(req.text)
    all_tags = list(set([t.lower() for t in text_tags] + [t.lower() for t in req.tags]))

    post = Post(
        author_patient_id=patient.id,
        visibility=visibility,
        text=req.text.strip(),
        image_url=req.image_url,
        tags=all_tags,
    )
    db.add(post)
    await db.flush()

    # Add group visibilities
    if visibility == PostVisibility.group_only:
        for gid in req.group_ids:
            pgv = PostGroupVisibility(post_id=post.id, group_id=gid)
            db.add(pgv)

    await db.commit()
    await db.refresh(post)

    return PostResponse(
        id=post.id,
        author_display_name=patient.display_name,
        author_age=patient.age,
        author_diagnosis=patient.diagnosis,
        text=post.text,
        image_url=post.image_url,
        tags=all_tags,
        created_at=post.created_at,
        is_mine=True,
        visibility=visibility.value,
        group_names=group_names,
        counts=ReactionCounts(),
        my_reactions=[],
    )


@router.get("/feed", response_model=FeedResponse)
async def get_feed(
    limit: int = 20,
    offset: int = 0,
    tag: str = Query("", description="Filter by hashtag"),
    search: str = Query("", description="Text search"),
    age_min: int = Query(0, description="Min age filter"),
    age_max: int = Query(0, description="Max age filter"),
    diagnosis: str = Query("", description="Diagnosis filter"),
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    # Get group IDs where this user is a member
    member_groups_result = await db.execute(
        select(FriendGroupMember.group_id).where(
            FriendGroupMember.member_patient_id == patient.id
        )
    )
    member_group_ids = [row[0] for row in member_groups_result.all()]

    # Also include groups the user owns
    owned_groups_result = await db.execute(
        select(FriendGroup.id).where(FriendGroup.owner_patient_id == patient.id)
    )
    owned_group_ids = [row[0] for row in owned_groups_result.all()]

    all_accessible_group_ids = set(member_group_ids + owned_group_ids)

    # Subquery: post IDs visible via group membership
    visible_group_post_ids = set()
    if all_accessible_group_ids:
        vg_result = await db.execute(
            select(PostGroupVisibility.post_id).where(
                PostGroupVisibility.group_id.in_(all_accessible_group_ids)
            )
        )
        visible_group_post_ids = {row[0] for row in vg_result.all()}

    # Get all non-deleted posts
    result = await db.execute(
        select(Post)
        .where(Post.deleted_at.is_(None))
        .order_by(Post.created_at.desc())
    )
    all_posts = result.scalars().all()

    # Filter: community_only OR (group_only AND visible) OR author is self
    filtered_posts = []
    # Pre-fetch authors for filtering by age/diagnosis
    author_cache: dict[str, User] = {}
    for post in all_posts:
        if post.visibility == PostVisibility.community_only:
            filtered_posts.append(post)
        elif post.visibility == PostVisibility.group_only:
            if post.author_patient_id == patient.id or post.id in visible_group_post_ids:
                filtered_posts.append(post)

    # Apply tag/search/age/diagnosis filters
    if tag:
        tag_lower = tag.lower().lstrip('#')
        filtered_posts = [p for p in filtered_posts if p.tags and tag_lower in [t.lower() for t in p.tags]]

    if search:
        search_lower = search.lower()
        filtered_posts = [p for p in filtered_posts if search_lower in p.text.lower()]

    # Cache authors for age/diagnosis filtering
    if age_min or age_max or diagnosis:
        for post in filtered_posts:
            if post.author_patient_id not in author_cache:
                a_result = await db.execute(select(User).where(User.id == post.author_patient_id))
                a = a_result.scalar_one_or_none()
                if a:
                    author_cache[post.author_patient_id] = a

        if age_min:
            filtered_posts = [p for p in filtered_posts
                              if author_cache.get(p.author_patient_id) and
                              author_cache[p.author_patient_id].age and
                              author_cache[p.author_patient_id].age >= age_min]
        if age_max:
            filtered_posts = [p for p in filtered_posts
                              if author_cache.get(p.author_patient_id) and
                              author_cache[p.author_patient_id].age and
                              author_cache[p.author_patient_id].age <= age_max]
        if diagnosis:
            diag_lower = diagnosis.lower()
            filtered_posts = [p for p in filtered_posts
                              if author_cache.get(p.author_patient_id) and
                              author_cache[p.author_patient_id].diagnosis and
                              diag_lower in author_cache[p.author_patient_id].diagnosis.lower()]

    total = len(filtered_posts)
    page_posts = filtered_posts[offset:offset + limit]

    post_responses = []
    for post in page_posts:
        # Get author
        if post.author_patient_id in author_cache:
            author = author_cache[post.author_patient_id]
        else:
            author_result = await db.execute(select(User).where(User.id == post.author_patient_id))
            author = author_result.scalar_one_or_none()
            if author:
                author_cache[post.author_patient_id] = author

        # Get reaction counts grouped by type
        counts_result = await db.execute(
            select(PostReaction.reaction_type, func.count(PostReaction.id))
            .where(PostReaction.post_id == post.id)
            .group_by(PostReaction.reaction_type)
        )
        counts_data = {row[0].value: row[1] for row in counts_result.all()}
        counts = ReactionCounts(
            cheer=counts_data.get("cheer", 0),
            helpful=counts_data.get("helpful", 0),
            empathy=counts_data.get("empathy", 0),
        )

        # Get my reactions
        my_result = await db.execute(
            select(PostReaction.reaction_type)
            .where(
                PostReaction.post_id == post.id,
                PostReaction.reactor_patient_id == patient.id,
            )
        )
        my_reactions = [row[0].value for row in my_result.all()]

        # Get group names if group_only and mine
        group_names = []
        if post.visibility == PostVisibility.group_only and post.author_patient_id == patient.id:
            gv_result = await db.execute(
                select(FriendGroup.name)
                .join(PostGroupVisibility, PostGroupVisibility.group_id == FriendGroup.id)
                .where(PostGroupVisibility.post_id == post.id)
            )
            group_names = [row[0] for row in gv_result.all()]

        post_responses.append(PostResponse(
            id=post.id,
            author_display_name=author.display_name if author else "匿名",
            author_age=author.age if author else None,
            author_diagnosis=author.diagnosis if author else None,
            text=post.text,
            image_url=post.image_url,
            tags=post.tags or [],
            created_at=post.created_at,
            is_mine=(post.author_patient_id == patient.id),
            visibility=post.visibility.value,
            group_names=group_names,
            counts=counts,
            my_reactions=my_reactions,
        ))

    return FeedResponse(posts=post_responses, total=total)


@router.delete("/posts/{post_id}")
async def delete_post(
    post_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    result = await db.execute(
        select(Post).where(Post.id == post_id, Post.author_patient_id == patient.id)
    )
    post = result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    if post.deleted_at:
        raise HTTPException(status_code=400, detail="Post already deleted")

    post.deleted_at = datetime.utcnow()
    await db.commit()
    return {"message": "Post deleted"}


@router.post("/posts/{post_id}/reactions")
async def toggle_reaction(
    post_id: str,
    req: ReactionRequest,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    # Validate reaction type
    try:
        rtype = ReactionType(req.reaction_type)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid reaction type")

    # Check post exists
    post_result = await db.execute(
        select(Post).where(Post.id == post_id, Post.deleted_at.is_(None))
    )
    post = post_result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    # Check existing reaction
    result = await db.execute(
        select(PostReaction).where(
            PostReaction.post_id == post_id,
            PostReaction.reactor_patient_id == patient.id,
            PostReaction.reaction_type == rtype,
        )
    )
    existing = result.scalar_one_or_none()

    if existing:
        # Toggle off
        await db.delete(existing)
        await db.commit()
        return {"action": "removed", "reaction_type": req.reaction_type}
    else:
        # Add reaction
        reaction = PostReaction(
            post_id=post_id,
            reactor_patient_id=patient.id,
            reaction_type=rtype,
        )
        db.add(reaction)

        # Create notification for post author (if not self-reacting)
        if post.author_patient_id != patient.id:
            notification = Notification(
                recipient_patient_id=post.author_patient_id,
                type=NotificationType.reaction,
                payload_json={
                    "post_id": post_id,
                    "reaction_type": req.reaction_type,
                    "reactor_display_name": patient.display_name,
                },
            )
            db.add(notification)

        await db.commit()
        return {"action": "added", "reaction_type": req.reaction_type}


@router.get("/posts/{post_id}/reactions", response_model=PostReactionsResponse)
async def get_post_reactions(
    post_id: str,
    db: AsyncSession = Depends(get_db),
    patient: User = Depends(require_patient),
):
    # Check post exists
    post_result = await db.execute(select(Post).where(Post.id == post_id))
    post = post_result.scalar_one_or_none()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")

    # Get all reactions with reactor info
    result = await db.execute(
        select(PostReaction, User)
        .join(User, PostReaction.reactor_patient_id == User.id)
        .where(PostReaction.post_id == post_id)
        .order_by(PostReaction.created_at.desc())
    )
    rows = result.all()

    reactors = [
        ReactorInfo(
            display_name=user.display_name,
            reaction_type=reaction.reaction_type.value,
            created_at=reaction.created_at,
        )
        for reaction, user in rows
    ]

    return PostReactionsResponse(
        post_id=post_id,
        total=len(reactors),
        reactors=reactors,
    )


@router.get("/tags/popular")
async def popular_tags(
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Post.tags)
        .where(Post.deleted_at.is_(None), Post.tags.isnot(None))
    )
    rows = result.all()
    tag_counts: dict[str, int] = {}
    for (tags_list,) in rows:
        if tags_list:
            for t in tags_list:
                tag_counts[t] = tag_counts.get(t, 0) + 1
    sorted_tags = sorted(tag_counts.items(), key=lambda x: x[1], reverse=True)[:limit]
    return [{"tag": t, "count": c} for t, c in sorted_tags]
