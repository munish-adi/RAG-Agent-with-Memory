from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List

from app.storage.database import get_db
from app.models.db import DBComplaint
from app.models.schemas import ComplaintResponse, StatusUpdateRequest

router = APIRouter()

@router.get("/", response_model=List[ComplaintResponse])
def get_complaints(db: Session = Depends(get_db)):
    return db.query(DBComplaint).order_by(DBComplaint.created_at.desc()).all()

@router.put("/{complaint_id}/status", response_model=ComplaintResponse)
def update_complaint_status(complaint_id: str, request: StatusUpdateRequest, db: Session = Depends(get_db)):
    complaint = db.query(DBComplaint).filter(DBComplaint.id == complaint_id).first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")
    
    valid_statuses = {"Open", "Investigating", "Resolved", "Pending"}
    if request.status not in valid_statuses:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of {valid_statuses}")
        
    complaint.status = request.status
    db.commit()
    db.refresh(complaint)
    return complaint
