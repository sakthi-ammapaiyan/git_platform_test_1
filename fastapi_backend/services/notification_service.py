"""
Sakthi Seva – Centralized Notification Service
Supports in-app persistent notifications in PostgreSQL, FCM push notifications via Firebase Admin SDK,
device token management, and bilingual (English/Tamil) templates across Customer, Worker, Admin, and Helpline.
"""
import uuid
import logging
from datetime import datetime
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session

try:
    from models import Notification, NotificationType, User, UserRole, DeviceToken
    from services.firebase_service import send_fcm_multicast
except ImportError:
    from fastapi_backend.models import Notification, NotificationType, User, UserRole, DeviceToken
    from fastapi_backend.services.firebase_service import send_fcm_multicast

logger = logging.getLogger("sakthi_seva.notifications")

NOTIFICATION_TEMPLATES = {
    # ── Customer Notifications ─────────────────────────────────────────
    "new_booking_request": {
        "en": ("New Booking Request: {service}", "You have submitted a booking request for {service} at {address}."),
        "ta": ("புதிய முன்பதிவு கோரிக்கை: {service}", "{address}-ல் {service} பணிக்காக முன்பதிவு கோரிக்கை அனுப்பப்பட்டுள்ளது.")
    },
    "worker_booking_acceptance": {
        "en": ("Worker Confirmed: {worker_name}", "{worker_name} has accepted your booking for {service}. Arrival estimated in 30 mins."),
        "ta": ("பணியாளர் உறுதி செய்தார்: {worker_name}", "{worker_name} உங்கள் {service} முன்பதிவை ஏற்றுக்கொண்டார். 30 நிமிடங்களில் வருகை தருவார்.")
    },
    "booking_rejection": {
        "en": ("Booking Update: Worker Unavailable", "The worker was unavailable for {service}. You can choose another verified worker."),
        "ta": ("முன்பதிவு தகவல்: தொழிலாளர் பிஸியாக உள்ளார்", "{service} பணிக்கான தொழிலாளர் கிடைக்கவில்லை. நீங்கள் மற்றொரு சரிபார்க்கப்பட்ட தொழிலாளரை தேர்வு செய்யலாம்.")
    },
    "worker_en_route": {
        "en": ("Worker En Route: {worker_name}", "{worker_name} is on the way to your location for {service}."),
        "ta": ("பணியாளர் கிளம்பிவிட்டார்: {worker_name}", "{worker_name} உங்கள் முகவரிக்கு புறப்பட்டு விட்டார் ({service}).")
    },
    "worker_arrival": {
        "en": ("Worker Arrived: {worker_name}", "{worker_name} has arrived at your location for {service}."),
        "ta": ("பணியாளர் வந்துவிட்டார்: {worker_name}", "{worker_name} உங்கள் முகவரிக்கு வந்து சேர்ந்துள்ளார் ({service}).")
    },
    "service_started": {
        "en": ("Service Started: {service}", "Worker {worker_name} has begun work on {service}."),
        "ta": ("பணி தொடங்கியது: {service}", "{worker_name} உங்கள் {service} பணியை தொடங்கிவிட்டார்.")
    },
    "service_completion": {
        "en": ("Service Completed: {service}", "Worker {worker_name} marked {service} as completed. Total: ₹{amount}. Please complete payment."),
        "ta": ("பணி நிறைவு பெற்றது: {service}", "{worker_name} உங்கள் {service} பணியை நிறைவு செய்தார். கட்டணம்: ₹{amount}. கட்டணத்தை செலுத்தவும்.")
    },
    "payment_pending": {
        "en": ("Payment Pending: ₹{amount}", "Payment of ₹{amount} is pending for booking #{booking_id}. Tap to complete payment."),
        "ta": ("கட்டணம் செலுத்த வேண்டியுள்ளது: ₹{amount}", "முன்பதிவு #{booking_id}-க்கான ₹{amount} கட்டணம் நிலுவையில் உள்ளது. உடனடியாக செலுத்தவும்.")
    },
    "payment_confirmation": {
        "en": ("Payment Successful: ₹{amount}", "Payment of ₹{amount} for booking #{booking_id} has been secured in cooperative escrow."),
        "ta": ("பணம் செலுத்துதல் வெற்றி: ₹{amount}", "முன்பதிவு #{booking_id}-க்கான ₹{amount} கூட்டுறவு பாதுகாப்பில் வைக்கப்பட்டது.")
    },
    "payment_failure": {
        "en": ("Payment Failed: ₹{amount}", "Payment for booking #{booking_id} could not be processed. Please retry or choose Cash on Arrival."),
        "ta": ("பணம் செலுத்துதல் தோல்வி: ₹{amount}", "முன்பதிவு #{booking_id}-க்கான கட்டணம் தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்.")
    },
    "booking_cancellation": {
        "en": ("Booking Cancelled #{booking_id}", "Booking for {service} has been cancelled. Any escrow payment will be refunded immediately."),
        "ta": ("முன்பதிவு ரத்து செய்யப்பட்டது #{booking_id}", "{service} முன்பதிவு ரத்து செய்யப்பட்டது. தொகை திரும்ப வழங்கப்படும்.")
    },
    "booking_confirmation": {
        "en": ("Booking Confirmed #{booking_id}", "Your booking for {service} is confirmed for {booking_time}."),
        "ta": ("முன்பதிவு உறுதி செய்யப்பட்டது #{booking_id}", "உங்கள் {service} முன்பதிவு {booking_time} மணிக்கு உறுதி செய்யப்பட்டது.")
    },

    # ── Worker Notifications ───────────────────────────────────────────
    "eligible_booking_assigned": {
        "en": ("New Job Assigned: {service}", "You have a new booking assignment for {service} at {address}. Tap to review and accept."),
        "ta": ("புதிய பணி ஒதுக்கப்பட்டது: {service}", "{address}-ல் {service} பணிக்காக உங்களுக்கு புதிய முன்பதிவு ஒதுக்கப்பட்டுள்ளது. ஏற்கவும்.")
    },
    "new_customer_request_available": {
        "en": ("New Service Request: {service}", "A customer requested {service} in your area ({address})."),
        "ta": ("புதிய வாடிக்கையாளர் கோரிக்கை: {service}", "உங்கள் பகுதியில் {service} பணிக்காக வாடிக்கையாளர் கோரியுள்ளார் ({address}).")
    },
    "booking_cancellation_worker": {
        "en": ("Booking Cancelled: #{booking_id}", "The customer cancelled booking #{booking_id} for {service}."),
        "ta": ("முன்பதிவு ரத்தானது: #{booking_id}", "வாடிக்கையாளர் #{booking_id} {service} முன்பதிவை ரத்து செய்தார்.")
    },
    "booking_details_updated": {
        "en": ("Booking Updated #{booking_id}", "Booking details for {service} have been updated: {details}."),
        "ta": ("முன்பதிவு புதுப்பிக்கப்பட்டது #{booking_id}", "{service} முன்பதிவு விவரங்கள் மாற்றப்பட்டன: {details}.")
    },
    "payment_status_changed": {
        "en": ("Payment Received: ₹{amount}", "Customer has paid ₹{amount} for booking #{booking_id}. Funds credited to your payout balance."),
        "ta": ("கட்டணம் பெறப்பட்டது: ₹{amount}", "வாடிக்கையாளர் முன்பதிவு #{booking_id}-க்கான ₹{amount} செலுத்தியுள்ளார்.")
    },
    "worker_verification_approved": {
        "en": ("Skill Approved: {skill_name}", "Congratulations! Your registered skill '{skill_name}' has been verified and approved by Admin."),
        "ta": ("திறன் அங்கீகரிக்கப்பட்டது: {skill_name}", "வாழ்த்துகள்! உங்கள் '{skill_name}' திறன் நிர்வாகத்தால் அங்கீகரிக்கப்பட்டது.")
    },
    "worker_verification_rejected": {
        "en": ("Skill Review Notice: {skill_name}", "Your skill '{skill_name}' verification could not be approved. Reason: {reason}."),
        "ta": ("திறன் சரிபார்ப்பு மறுப்பு: {skill_name}", "உங்கள் '{skill_name}' திறன் அங்கீகரிக்கப்படவில்லை. காரணம்: {reason}.")
    },
    "worker_skill_suspended": {
        "en": ("Skill Suspended: {skill_name}", "Your skill '{skill_name}' has been temporarily suspended. Reason: {reason}."),
        "ta": ("திறன் தற்காலிக நிறுத்தம்: {skill_name}", "உங்கள் '{skill_name}' தற்காலிகமாக நிறுத்தப்பட்டுள்ளது. காரணம்: {reason}.")
    },
    "customer_feedback": {
        "en": ("New Review Received: {rating}★", "Customer rated your service {rating} stars: \"{comment}\""),
        "ta": ("புதிய வாடிக்கையாளர் மதிப்பீடு: {rating}★", "வாடிக்கையாளர் உங்களுக்கு {rating} நட்சத்திரங்கள் வழங்கியுள்ளார்: \"{comment}\"")
    },
    "worker_welfare_update": {
        "en": ("Welfare Benefit Update: {benefit_type}", "Your welfare application for {benefit_type} has been updated to: {status}."),
        "ta": ("தொழிலாளர் நலத்திட்ட தகவல்: {benefit_type}", "{benefit_type}-க்கான உங்கள் நலத்திட்ட விண்ணப்பம் '{status}' நிலைக்கு மாற்றப்பட்டது.")
    },

    # ── Admin Notifications ───────────────────────────────────────────
    "emergency_request": {
        "en": ("🚨 Emergency Priority Alert: {service}", "Emergency dispatch triggered at {address}! Immediate response required within 30 mins."),
        "ta": ("🚨 அவசர கால அழைப்பு: {service}", "{address}-ல் அவசர சேவை கோரப்பட்டுள்ளது! 30 நிமிடங்களில் உடனடி நடவடிக்கை தேவை.")
    },
    "worker_verification_request": {
        "en": ("New Skill Verification: {worker_name}", "Worker {worker_name} submitted skill '{skill_name}' with certificate/practical assessment for verification."),
        "ta": ("புதிய திறன் சரிபார்ப்பு கோரிக்கை: {worker_name}", "தொழிலாளர் {worker_name} தனது '{skill_name}' திறனை சரிபார்க்க சமர்ப்பித்துள்ளார்.")
    },
    "customer_complaint": {
        "en": ("Customer Complaint #{ticket_id}", "Complaint registered by {customer_name}: '{subject}'. High attention requested."),
        "ta": ("வாடிக்கையாளர் புகார் #{ticket_id}", "{customer_name} புகார் அளித்துள்ளார்: '{subject}'. உடனடி கவனம் தேவை.")
    },
    "booking_issue_alert": {
        "en": ("Booking Issue Alert #{booking_id}", "Issue reported on booking #{booking_id}: {reason}."),
        "ta": ("முன்பதிவு சிக்கல் எச்சரிக்கை #{booking_id}", "முன்பதிவு #{booking_id}-ல் சிக்கல்: {reason}.")
    },
    "system_alert": {
        "en": ("System Notice: {title}", "{message}"),
        "ta": ("கணினி அறிவிப்பு: {title}", "{message}")
    },

    # ── Helpline Notifications ─────────────────────────────────────────
    "new_support_request": {
        "en": ("New Support Ticket #{ticket_id}", "New customer ticket received: '{subject}' ({priority} priority)."),
        "ta": ("புதிய உதவி மைய பதிவு #{ticket_id}", "புதிய வாடிக்கையாளர் உதவி கோரிக்கை: '{subject}' ({priority} முன்னுரிமை).")
    },
    "emergency_helpline_alert": {
        "en": ("🚨 Helpline Emergency Alert", "Immediate support required: {description}"),
        "ta": ("🚨 உதவி மைய அவசர எச்சரிக்கை", "உடனடி உதவி தேவை: {description}")
    },
    "worker_grievance_alert": {
        "en": ("Worker Grievance #{grievance_id}", "Worker {worker_name} filed a grievance under category '{category}': {subject}."),
        "ta": ("தொழிலாளர் குறைதீர்ப்பு பதிவு #{grievance_id}", "தொழிலாளர் {worker_name} புகார் அளித்துள்ளார்: {subject}.")
    },
    "helpline_response": {
        "en": ("Support Ticket Update #{ticket_id}", "Update regarding '{subject}': {message}"),
        "ta": ("உதவி மைய பதில் #{ticket_id}", "'{subject}' குறித்த உதவி மைய தகவல்: {message}")
    }
}


def create_notification(
    db: Session,
    user_id: uuid.UUID,
    event_key: str,
    context: Dict[str, Any],
    notif_type: NotificationType = NotificationType.system,
    related_booking_id: Optional[uuid.UUID] = None,
    override_title: Optional[str] = None,
    override_body: Optional[str] = None,
    send_push: bool = True
) -> Notification:
    """
    Creates and saves a notification in PostgreSQL.
    Triggers real-time FCM push notification delivery to all active device tokens.
    Guarantees no booking or data loss on push failures.
    """
    user = db.query(User).filter(User.id == user_id).first()
    lang = user.preferred_language if user and user.preferred_language in ["ta", "en"] else "en"

    # 1. Resolve localized title and body
    if override_title and override_body:
        title = override_title
        body = override_body
    elif event_key in NOTIFICATION_TEMPLATES:
        t_template, b_template = NOTIFICATION_TEMPLATES[event_key].get(lang, NOTIFICATION_TEMPLATES[event_key]["en"])
        try:
            title = t_template.format(**context)
            body = b_template.format(**context)
        except KeyError:
            title = t_template
            body = b_template
    else:
        title = "Sakthi Seva Alert"
        body = context.get("message", "You have an update regarding your service or cooperative membership.")

    # Convert NotificationType enum or string
    ntype_val = notif_type.value if hasattr(notif_type, "value") else str(notif_type)

    # 2. Persist notification in PostgreSQL first (reliable transactional write)
    notif = Notification(
        user_id=user_id,
        title=title,
        body=body,
        message=body,
        notification_type=ntype_val,
        related_booking_id=related_booking_id,
        is_read=False,
        delivery_status="pending",
        data={
            "event_key": event_key,
            "context": {k: str(v) for k, v in context.items()},
            "language": lang,
            "related_booking_id": str(related_booking_id) if related_booking_id else None,
            "dispatched_at": datetime.utcnow().isoformat()
        }
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)

    # 3. Attempt FCM Push Delivery if enabled
    if send_push:
        try:
            active_tokens_records = db.query(DeviceToken).filter(
                DeviceToken.user_id == user_id,
                DeviceToken.is_active == True
            ).all()

            token_strings = [t.device_token for t in active_tokens_records if t.device_token]

            if token_strings:
                click_action = f"/bookings/{related_booking_id}" if related_booking_id else "/notifications"
                push_res = send_fcm_multicast(
                    tokens=token_strings,
                    title=title,
                    body=body,
                    data={
                        "notification_id": str(notif.id),
                        "booking_id": str(related_booking_id or ""),
                        "notification_type": ntype_val,
                        "event_key": event_key
                    },
                    click_action=click_action
                )

                if push_res.get("success"):
                    notif.delivery_status = "delivered"
                    notif.sent_at = datetime.utcnow()
                else:
                    notif.delivery_status = "failed"

                # Invalidate expired/unregistered tokens automatically
                invalid_tokens = push_res.get("invalid_tokens", [])
                if invalid_tokens:
                    db.query(DeviceToken).filter(
                        DeviceToken.user_id == user_id,
                        DeviceToken.device_token.in_(invalid_tokens)
                    ).update({"is_active": False}, synchronize_session=False)

                db.commit()
            else:
                # No active push tokens registered for this user
                notif.delivery_status = "skipped"
                db.commit()

        except Exception as e:
            logger.warning(f"[Notification FCM Warning] Push delivery error for user {user_id}: {e}")
            # Ensure push delivery exceptions never crash the backend or roll back DB records
            try:
                notif.delivery_status = "failed"
                db.commit()
            except Exception:
                db.rollback()

    return notif


def notify_users_by_role(
    db: Session,
    role: UserRole,
    event_key: str,
    context: Dict[str, Any],
    notif_type: NotificationType = NotificationType.system,
    related_booking_id: Optional[uuid.UUID] = None
) -> List[Notification]:
    """
    Dispatches notifications to all active users with the given role (e.g. all Admins or Helpline agents).
    """
    users = db.query(User).filter(
        User.role == role,
        User.is_active == True
    ).all()

    created_notifs = []
    for u in users:
        n = create_notification(
            db=db,
            user_id=u.id,
            event_key=event_key,
            context=context,
            notif_type=notif_type,
            related_booking_id=related_booking_id
        )
        created_notifs.append(n)

    return created_notifs


def register_device_token(
    db: Session,
    user_id: uuid.UUID,
    device_token: str,
    device_type: str = "web"
) -> DeviceToken:
    """
    Registers or updates an FCM device token for a user.
    Prevents duplicates, supports multiple devices, and reactivates existing tokens.
    """
    clean_token = device_token.strip()
    clean_type = (device_type or "web").lower().strip()

    record = db.query(DeviceToken).filter(
        DeviceToken.user_id == user_id,
        DeviceToken.device_token == clean_token
    ).first()

    now = datetime.utcnow()
    if record:
        record.is_active = True
        record.device_type = clean_type
        record.updated_at = now
    else:
        record = DeviceToken(
            user_id=user_id,
            device_token=clean_token,
            device_type=clean_type,
            is_active=True,
            created_at=now,
            updated_at=now
        )
        db.add(record)

    db.commit()
    db.refresh(record)
    return record


def remove_device_token(
    db: Session,
    user_id: uuid.UUID,
    device_token: str
) -> bool:
    """
    Deactivates an active device token for a user (e.g. on logout).
    """
    clean_token = device_token.strip()
    rows = db.query(DeviceToken).filter(
        DeviceToken.user_id == user_id,
        DeviceToken.device_token == clean_token
    ).update({"is_active": False, "updated_at": datetime.utcnow()})
    db.commit()
    return rows > 0
