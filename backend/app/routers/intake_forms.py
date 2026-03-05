from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, selectinload
from sqlalchemy.sql import func
from typing import List, Optional
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload
from app.database import get_db
from app.models import intake_models, user_models
from app.models.schemas import (
    IntakeFormResponse, 
    IntakeFormUpdate, 
    StrengthMeasurementsCreate, 
    StrengthMeasurementsResponse, 
    GeneticsUpdate, 
    GeneticsResponse
)

router = APIRouter(
    prefix="/intake",
    tags=["intake forms"],
    responses={404: {"description": "Not found"}},
)

@router.put("/{email}", response_model=IntakeFormResponse)
def update_intake_form(email: str, form_data: IntakeFormUpdate, db: Session = Depends(get_db)):
    """
    Update an intake form with simplified logic for the audit.
    """
    try:
        # Find the user by email
        user = db.query(user_models.User).filter(user_models.User.email == email.lower()).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
            
        # Find existing form or create a new one if it doesn't exist
        intake_form = db.query(intake_models.IntakeForm).filter(
            intake_models.IntakeForm.user_id == user.user_id
        ).first()
        
        if not intake_form:
            intake_form = intake_models.IntakeForm(
                user_id=user.user_id,
                email=email.lower()
            )
            db.add(intake_form)
            
        # Extract data sent from the frontend
        update_data = form_data.dict(exclude_unset=True)
        print(f"[API Audit] Updating form for {email}: {update_data}")
        
        # Automatically update all matching fields (including body_fat, diet_description, etc.)
        for key, value in update_data.items():
            if hasattr(intake_form, key):
                setattr(intake_form, key, value)
        
        intake_form.last_updated = func.now()
        
        db.commit()
        db.refresh(intake_form)
        return intake_form

    except Exception as e:
        db.rollback()
        print(f"[API Audit] Error updating intake form: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")

@router.get("/{email}", response_model=IntakeFormResponse)
def get_intake_form(email: str, db: Session = Depends(get_db)):
    """
    Fetch the complete intake form including tracking history for the Dashboard.
    """
    try:
        # 1. Standardize email to lowercase for consistent SQLite lookup
        user = db.query(user_models.User).filter(user_models.User.email == email.lower()).first()
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        # 2. Optimized query pulling profile AND tracking logs
        intake_form = db.query(intake_models.IntakeForm).options(
            selectinload(intake_models.IntakeForm.cardio_equipment),
            selectinload(intake_models.IntakeForm.gym_equipment),
            selectinload(intake_models.IntakeForm.dumbbell_info),
            selectinload(intake_models.IntakeForm.genetics),
            selectinload(intake_models.IntakeForm.strength_measurements),
            selectinload(intake_models.IntakeForm.address),
            selectinload(intake_models.IntakeForm.body_photos),
            # CRITICAL: Added for Weight, Steps, and Mood charts
            selectinload(intake_models.IntakeForm.weight_logs),
            selectinload(intake_models.IntakeForm.step_logs),
            selectinload(intake_models.IntakeForm.mood_logs)
        ).filter(intake_models.IntakeForm.user_id == user.user_id).first()
        
        if not intake_form:
            # This triggers your 'Client record not found in SQLite' frontend error
            raise HTTPException(status_code=404, detail="Intake form not found")
        
        return intake_form
        
    except Exception as e:
        print(f"[API Audit] Error fetching form: {str(e)}")
        raise HTTPException(status_code=500, detail="Internal server error")

# --- Optimized Equipment/Strength Endpoints ---

@router.post("/{email}/strength-measurements", response_model=StrengthMeasurementsResponse)
def save_strength_measurements(email: str, strength_data: StrengthMeasurementsCreate, db: Session = Depends(get_db)):
    try:
        user = db.query(user_models.User).filter(user_models.User.email == email.lower()).first()
        if not user: raise HTTPException(status_code=404, detail="User not found")
            
        existing = db.query(intake_models.StrengthMeasurement).filter(
            intake_models.StrengthMeasurement.user_id == user.user_id
        ).first()
        
        if existing:
            for key, value in strength_data.dict(exclude_unset=True).items():
                if hasattr(existing, key): setattr(existing, key, value)
            existing.last_updated = func.now()
            measurement = existing
        else:
            measurement = intake_models.StrengthMeasurement(
                user_id=user.user_id,
                **strength_data.dict(),
                last_updated=func.now()
            )
            db.add(measurement)
        
        db.commit()
        db.refresh(measurement)
        return measurement
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/initialize/{email}")
def initialize_intake_form(email: str, db: Session = Depends(get_db)):
    try:
        user = db.query(user_models.User).filter(user_models.User.email == email.lower()).first()
        if not user: raise HTTPException(status_code=404, detail="User not found")
        
        form = db.query(intake_models.IntakeForm).filter(intake_models.IntakeForm.user_id == user.user_id).first()
        if form: return {"message": "Already exists"}
        
        new_form = intake_models.IntakeForm(
            user_id=user.user_id,
            email=email.lower(),
            last_updated=func.now(),
            intake_form_completed=False
        )
        db.add(new_form)
        db.commit()
        return {"message": "Initialized"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))

# ... Keep your existing cardio, gym-equipment, and genetics endpoints ...