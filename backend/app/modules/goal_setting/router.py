from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.orm import Session
from app.database import get_db
from app.deps import get_current_user
from app.db.models import User, UserGoal
from app.modules.goal_setting import service
from datetime import date

router = APIRouter(prefix="/modules/goal-setting", tags=["goal_setting"])


@router.post("/run")
def run_goal_setting(background_tasks: BackgroundTasks, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    background_tasks.add_task(service.run_goal_setting, db, current_user, "on_demand")
    return {"status": "started"}


@router.get("/results")
def get_results(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    report = service.get_latest_report(db, current_user)
    if not report:
        return {"report": None}
    return {
        "report": {
            "id": report.id, "week_start": report.week_start,
            "time_audit": report.time_audit, "stale_stakeholders": report.stale_stakeholders,
            "report_text": report.report_text,
        }
    }


@router.get("/status")
def get_status(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    run = service.get_last_run(db, current_user)
    return {"module": "goal_setting", "last_run_at": run.started_at if run else None, "last_run_status": run.status if run else None}


@router.get("/goals")
def list_goals(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    goals = db.query(UserGoal).filter_by(user_id=current_user.id).order_by(UserGoal.created_at.desc()).all()
    return [{"id": g.id, "goal_text": g.goal_text, "week_start": g.week_start} for g in goals]


@router.post("/goals")
def add_goal(goal_text: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    week_start = date.today() - __import__("datetime").timedelta(days=date.today().weekday())
    goal = UserGoal(user_id=current_user.id, goal_text=goal_text, week_start=week_start)
    db.add(goal); db.commit(); db.refresh(goal)
    return {"id": goal.id, "goal_text": goal.goal_text}


@router.delete("/goals/{goal_id}")
def delete_goal(goal_id: str, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    goal = db.query(UserGoal).filter_by(id=goal_id, user_id=current_user.id).first()
    if goal:
        db.delete(goal); db.commit()
    return {"deleted": goal_id}
