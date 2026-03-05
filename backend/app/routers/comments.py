# backend/app/routers/comments.py
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Optional
from app.database import get_db
from app.models import intake_models

router = APIRouter(prefix="/comments", tags=["comments"])

@router.get("/")
def get_comments(email: Optional[str] = None, db: Session = Depends(get_db)):
    """
    If email is provided, it acts as 'DMs'. 
    If no email, it acts as the 'Urgent Comments' dashboard.
    """
    query = db.query(intake_models.Comment)
    if email:
        # Filter for specific user conversation
        return query.filter(intake_models.Comment.user_email == email.lower())\
                    .order_by(intake_models.Comment.timestamp.asc()).all()
    
    # Return all for the main overview
    return query.order_by(intake_models.Comment.timestamp.desc()).all()

@router.post("/")
def post_comment(data: dict, db: Session = Depends(get_db)):
    new_msg = intake_models.Comment(
        user_email=data['user_email'].lower(),
        message=data['message'],
        sender=data['sender'], # 'cymron' or 'client'
        is_read=True if data['sender'] == 'cymron' else False
    )
    db.add(new_msg)
    db.commit()
    return {"status": "success"}