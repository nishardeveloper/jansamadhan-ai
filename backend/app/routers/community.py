from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import and_, or_, func
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import (
    CommunityPost, Conversation, DirectMessage, Notification, PostComment,
    PostLike, User, UserFollow, FollowRequest,
)

router = APIRouter(prefix="/api", tags=["community-and-messaging"])


class PostCreate(BaseModel):
    content: str = Field(min_length=1, max_length=2000)


class CommentCreate(BaseModel):
    content: str = Field(min_length=1, max_length=1200)


class MessageCreate(BaseModel):
    content: str = Field(min_length=1, max_length=4000)


def _user_card(user: User) -> dict:
    return {"id": user.id, "full_name": user.full_name, "role": user.role.value}


def _post_card(db: Session, post: CommunityPost, viewer_id: str) -> dict:
    author = db.query(User).filter(User.id == post.user_id).first()
    likes = db.query(PostLike).filter(PostLike.post_id == post.id)
    return {
        "id": post.id, "content": post.content, "created_at": post.created_at,
        "author": _user_card(author) if author else {"id": post.user_id, "full_name": "Former user", "role": "citizen"},
        "like_count": likes.count(),
        "comment_count": db.query(PostComment).filter(PostComment.post_id == post.id).count(),
        "liked_by_me": likes.filter(PostLike.user_id == viewer_id).first() is not None,
    }


def _conversation_access(db: Session, conversation_id: str, user_id: str) -> Conversation:
    conversation = db.query(Conversation).filter(
        Conversation.id == conversation_id,
        or_(Conversation.participant_one_id == user_id, Conversation.participant_two_id == user_id),
    ).first()
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conversation


@router.get("/community/feed")
def community_feed(
    page: int = 1, page_size: int = 30,
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    page = max(1, page)
    page_size = min(50, max(1, page_size))
    query = db.query(CommunityPost).order_by(CommunityPost.created_at.desc())
    total = query.count()
    posts = query.offset((page - 1) * page_size).limit(page_size).all()
    return {"items": [_post_card(db, post, current_user.id) for post in posts], "total": total, "page": page}


@router.post("/community/posts", status_code=201)
def create_post(
    payload: PostCreate, current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=422, detail="Post cannot be empty")
    post = CommunityPost(user_id=current_user.id, content=content)
    db.add(post)
    db.commit()
    db.refresh(post)
    return _post_card(db, post, current_user.id)


@router.post("/community/posts/{post_id}/like")
def toggle_like(
    post_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    existing = db.query(PostLike).filter(PostLike.post_id == post_id, PostLike.user_id == current_user.id).first()
    if existing:
        db.delete(existing)
        liked = False
    else:
        db.add(PostLike(post_id=post_id, user_id=current_user.id))
        if post.user_id != current_user.id:
            db.add(Notification(user_id=post.user_id, title="New like", body=f"{current_user.full_name} liked your community post."))
        liked = True
    db.commit()
    count = db.query(PostLike).filter(PostLike.post_id == post_id).count()
    return {"liked": liked, "like_count": count}


@router.get("/community/posts/{post_id}/comments")
def list_comments(
    post_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    if not db.query(CommunityPost.id).filter(CommunityPost.id == post_id).first():
        raise HTTPException(status_code=404, detail="Post not found")
    rows = db.query(PostComment).filter(PostComment.post_id == post_id).order_by(PostComment.created_at.asc()).limit(200).all()
    items = []
    for row in rows:
        author = db.query(User).filter(User.id == row.user_id).first()
        items.append({"id": row.id, "content": row.content, "created_at": row.created_at,
                      "author": _user_card(author) if author else {"id": row.user_id, "full_name": "Former user", "role": "citizen"}})
    return {"items": items}


@router.post("/community/posts/{post_id}/comments", status_code=201)
def add_comment(
    post_id: str, payload: CommentCreate,
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=422, detail="Comment cannot be empty")
    comment = PostComment(post_id=post_id, user_id=current_user.id, content=content)
    db.add(comment)
    if post.user_id != current_user.id:
        db.add(Notification(user_id=post.user_id, title="New comment", body=f"{current_user.full_name} commented on your community post."))
    db.commit()
    db.refresh(comment)
    return {"id": comment.id, "content": comment.content, "created_at": comment.created_at, "author": _user_card(current_user)}


@router.get("/community/users")
def search_users(
    q: str = "", current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    query = db.query(User).filter(User.id != current_user.id, User.is_active.is_(True))
    if q.strip():
        term = f"%{q.strip()[:80]}%"
        query = query.filter(User.full_name.ilike(term))
    users = query.order_by(User.full_name.asc()).limit(30).all()
    results = []
    for user in users:
        results.append({
            **_user_card(user),
            "following": db.query(UserFollow.id).filter(UserFollow.follower_id == current_user.id, UserFollow.following_id == user.id).first() is not None,
            "request_sent": db.query(FollowRequest.id).filter(FollowRequest.requester_id == current_user.id, FollowRequest.target_id == user.id, FollowRequest.status == "pending").first() is not None,
            "followers_count": db.query(UserFollow.id).filter(UserFollow.following_id == user.id).count(),
        })
    return {"items": results}


@router.post("/community/users/{user_id}/follow")
def request_follow(user_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user_id == current_user.id: raise HTTPException(status_code=400, detail="You cannot follow your own account")
    target = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    if not target: raise HTTPException(status_code=404, detail="User not found")
    existing = db.query(UserFollow).filter(UserFollow.follower_id == current_user.id, UserFollow.following_id == user_id).first()
    if existing:
        db.delete(existing); db.commit()
        return {"following": False, "request_sent": False, "followers_count": db.query(UserFollow.id).filter(UserFollow.following_id == user_id).count()}
    row = db.query(FollowRequest).filter(FollowRequest.requester_id == current_user.id, FollowRequest.target_id == user_id).first()
    if row and row.status == "pending": return {"following": False, "request_sent": True, "followers_count": db.query(UserFollow.id).filter(UserFollow.following_id == user_id).count()}
    if row: row.status = "pending"; row.created_at = datetime.utcnow()
    else: db.add(FollowRequest(requester_id=current_user.id, target_id=user_id))
    db.add(Notification(user_id=user_id, title="Follow request", body=f"{current_user.full_name} requested to follow you."))
    db.commit()
    return {"following": False, "request_sent": True, "followers_count": db.query(UserFollow.id).filter(UserFollow.following_id == user_id).count()}

@router.get("/community/follow-requests")
def list_follow_requests(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(FollowRequest).filter(FollowRequest.target_id == current_user.id, FollowRequest.status == "pending").order_by(FollowRequest.created_at.desc()).limit(100).all()
    items = []
    for row in rows:
        person = db.query(User).filter(User.id == row.requester_id).first()
        if person: items.append({"id": row.id, "created_at": row.created_at, "user": _user_card(person)})
    return {"items": items}

@router.post("/community/follow-requests/{request_id}/{decision}")
def decide_follow_request(request_id: str, decision: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if decision not in {"accept", "decline"}: raise HTTPException(status_code=400, detail="Decision must be accept or decline")
    row = db.query(FollowRequest).filter(FollowRequest.id == request_id, FollowRequest.target_id == current_user.id, FollowRequest.status == "pending").first()
    if not row: raise HTTPException(status_code=404, detail="Follow request not found")
    requester_id = row.requester_id
    if decision == "accept":
        db.add(UserFollow(follower_id=requester_id, following_id=current_user.id)); row.status = "accepted"
        db.add(Notification(user_id=requester_id, title="Follow request accepted", body=f"{current_user.full_name} accepted your follow request."))
    else: row.status = "declined"
    db.commit()
    return {"status": row.status}

@router.get("/chat/conversations")
def list_conversations(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Conversation).filter(
        or_(Conversation.participant_one_id == current_user.id, Conversation.participant_two_id == current_user.id)
    ).all()
    items = []
    for conversation in rows:
        other_id = conversation.participant_two_id if conversation.participant_one_id == current_user.id else conversation.participant_one_id
        other = db.query(User).filter(User.id == other_id).first()
        if not other:
            continue
        last = db.query(DirectMessage).filter(DirectMessage.conversation_id == conversation.id).order_by(DirectMessage.created_at.desc()).first()
        unread = db.query(DirectMessage).filter(
            DirectMessage.conversation_id == conversation.id,
            DirectMessage.sender_id != current_user.id,
            DirectMessage.read_at.is_(None),
        ).count()
        items.append({"id": conversation.id, "other_user": _user_card(other),
                      "last_message": last.content if last else None,
                      "last_message_at": last.created_at if last else conversation.created_at,
                      "unread_count": unread})
    items.sort(key=lambda item: item["last_message_at"], reverse=True)
    return {"items": items}


@router.post("/chat/conversations/{other_user_id}", status_code=201)
def start_conversation(
    other_user_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    if other_user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot start a chat with yourself")
    other = db.query(User).filter(User.id == other_user_id, User.is_active.is_(True)).first()
    if not other:
        raise HTTPException(status_code=404, detail="User not found")
    first, second = sorted([current_user.id, other_user_id])
    conversation = db.query(Conversation).filter(
        Conversation.participant_one_id == first, Conversation.participant_two_id == second
    ).first()
    if not conversation:
        conversation = Conversation(participant_one_id=first, participant_two_id=second)
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
    return {"id": conversation.id, "other_user": _user_card(other)}


@router.get("/chat/conversations/{conversation_id}/messages")
def list_messages(
    conversation_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    _conversation_access(db, conversation_id, current_user.id)
    rows = db.query(DirectMessage).filter(DirectMessage.conversation_id == conversation_id).order_by(DirectMessage.created_at.asc()).limit(300).all()
    now = datetime.utcnow()
    for row in rows:
        if row.sender_id != current_user.id and row.read_at is None:
            row.read_at = now
    db.commit()
    items = []
    for row in rows:
        sender = db.query(User).filter(User.id == row.sender_id).first()
        items.append({"id": row.id, "content": row.content, "created_at": row.created_at,
                      "read_at": row.read_at, "sender": _user_card(sender) if sender else {"id": row.sender_id, "full_name": "Former user", "role": "citizen"}})
    return {"items": items}


@router.post("/chat/conversations/{conversation_id}/messages", status_code=201)
def send_message(
    conversation_id: str, payload: MessageCreate,
    current_user: User = Depends(get_current_user), db: Session = Depends(get_db),
):
    conversation = _conversation_access(db, conversation_id, current_user.id)
    content = payload.content.strip()
    if not content:
        raise HTTPException(status_code=422, detail="Message cannot be empty")
    message = DirectMessage(conversation_id=conversation_id, sender_id=current_user.id, content=content)
    db.add(message)
    recipient_id = conversation.participant_two_id if conversation.participant_one_id == current_user.id else conversation.participant_one_id
    db.add(Notification(user_id=recipient_id, title="New message", body=f"{current_user.full_name} sent you a message."))
    db.commit()
    db.refresh(message)
    return {"id": message.id, "content": message.content, "created_at": message.created_at,
            "read_at": message.read_at, "sender": _user_card(current_user)}
