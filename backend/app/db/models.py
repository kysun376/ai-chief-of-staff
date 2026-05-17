import uuid
from datetime import datetime
from sqlalchemy import (
    Column, String, Text, Boolean, Integer, DateTime, Date,
    ForeignKey, JSON,
)
from sqlalchemy.orm import relationship
from app.database import Base


def _uuid():
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=_uuid)
    email = Column(String, unique=True, nullable=False, index=True)
    name = Column(String)
    timezone = Column(String, default="America/Los_Angeles")
    created_at = Column(DateTime, default=datetime.utcnow)
    last_active = Column(DateTime, default=datetime.utcnow)

    goals = relationship("UserGoal", back_populates="user", cascade="all, delete-orphan")
    preferences = relationship("UserPreference", back_populates="user", cascade="all, delete-orphan")
    signal_sources = relationship("SignalSource", back_populates="user", cascade="all, delete-orphan")
    schedule_configs = relationship("ScheduleConfig", back_populates="user", cascade="all, delete-orphan")
    action_items = relationship("ActionItem", back_populates="user", cascade="all, delete-orphan")
    module_runs = relationship("ModuleRun", back_populates="user", cascade="all, delete-orphan")


class OtpCode(Base):
    __tablename__ = "otp_codes"

    id = Column(String, primary_key=True, default=_uuid)
    email = Column(String, nullable=False, index=True)
    code = Column(String(6), nullable=False)
    expires_at = Column(DateTime, nullable=False)
    used = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class ScheduleConfig(Base):
    __tablename__ = "schedule_config"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    module_name = Column(String, nullable=False)
    cron_hour = Column(Integer, default=7)
    cron_minute = Column(Integer, default=0)
    cron_day_of_week = Column(String, default="*")  # "*" = every day, "mon" = weekly
    enabled = Column(Boolean, default=True)

    user = relationship("User", back_populates="schedule_configs")


class UserGoal(Base):
    __tablename__ = "user_goals"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    goal_text = Column(Text, nullable=False)
    week_start = Column(Date)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="goals")


class UserPreference(Base):
    __tablename__ = "user_preferences"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    pref_key = Column(String, nullable=False)
    pref_value = Column(JSON)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="preferences")


class SignalSource(Base):
    __tablename__ = "signal_sources"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    platform = Column(String, nullable=False)  # twitter, substack, rss
    handle_or_url = Column(String, nullable=False)
    display_name = Column(String)
    active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="signal_sources")


class EmailTriage(Base):
    __tablename__ = "email_triage"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    gmail_message_id = Column(String, index=True)
    subject = Column(Text)
    sender = Column(String)
    sender_email = Column(String)
    received_at = Column(DateTime)
    label = Column(String)  # urgent, important, respond_this_week, ignore
    summary = Column(Text)
    draft_reply = Column(Text)
    run_date = Column(Date)
    created_at = Column(DateTime, default=datetime.utcnow)


class Meeting(Base):
    __tablename__ = "meetings"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    gcal_event_id = Column(String, unique=True)
    title = Column(Text)
    start_time = Column(DateTime)
    end_time = Column(DateTime)
    attendees = Column(JSON)    # [{name, email}]
    pre_brief = Column(Text)
    last_spoke = Column(JSON)   # [{action_item, date, person}]
    dossier = Column(JSON)      # [{person, recent_news, linkedin_summary}]
    run_date = Column(Date)
    created_at = Column(DateTime, default=datetime.utcnow)


class SignalReport(Base):
    __tablename__ = "signal_reports"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    report_date = Column(Date)
    summary_text = Column(Text)
    audio_path = Column(String)
    raw_signals = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)


class AccountabilityReport(Base):
    __tablename__ = "accountability_reports"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    week_start = Column(Date)
    time_audit = Column(JSON)
    slipping_tasks = Column(JSON)
    stale_stakeholders = Column(JSON)
    report_text = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)


class ActionItem(Base):
    __tablename__ = "action_items"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    title = Column(Text, nullable=False)
    notes = Column(Text)
    due_date = Column(Date)
    priority = Column(String, default="medium")  # high, medium, low
    status = Column(String, default="open")       # open, done
    source_module = Column(String)                # comms, briefing, goal_setting, manual
    gcal_event_id = Column(String)
    apple_reminder_id = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="action_items")


class ModuleRun(Base):
    __tablename__ = "module_runs"

    id = Column(String, primary_key=True, default=_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    module_name = Column(String, nullable=False)
    run_type = Column(String, default="on_demand")  # scheduled, on_demand
    status = Column(String, default="running")       # running, success, error
    error_msg = Column(Text)
    started_at = Column(DateTime, default=datetime.utcnow)
    finished_at = Column(DateTime)

    user = relationship("User", back_populates="module_runs")
