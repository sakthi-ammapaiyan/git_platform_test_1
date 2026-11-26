"""
Sakthi Seva – Service & Worker Matching Engine
Provides strict qualification mapping between customer selected services
and worker professions/verified skills.
"""
from typing import List, Optional, Tuple, Dict, Any

# Canonical Mapping Table as required:
# | Customer selected service | Eligible worker profession |
# | Painting                  | Painter                    |
# | Electrical work           | Electrician                |
# | Plumbing                  | Plumber                    |
# | Carpentry                 | Carpenter                  |
# | Driving                   | Driver                     |
# | Cleaning                  | Cleaner                    |
# | Gardening                 | Gardener                   |
# | Home care                 | Caregiver                  |
# | Technical repair          | Relevant verified Technician |

SERVICE_PROFESSION_MAP: Dict[str, Dict[str, Any]] = {
    "painting": {
        "professions": ["Painter"],
        "skills": ["Painting", "Painter", "Wall painting", "Waterproofing", "Exterior painting", "Interior painting"],
        "display_profession": "Painter"
    },
    "painter": {
        "professions": ["Painter"],
        "skills": ["Painting", "Painter", "Wall painting", "Waterproofing", "Exterior painting", "Interior painting"],
        "display_profession": "Painter"
    },
    "electrical work": {
        "professions": ["Electrician"],
        "skills": ["Electrical", "Electrician", "Wiring", "Switchboard", "Circuit repair", "Installation"],
        "display_profession": "Electrician"
    },
    "electrician": {
        "professions": ["Electrician"],
        "skills": ["Electrical", "Electrician", "Wiring", "Switchboard", "Circuit repair", "Installation"],
        "display_profession": "Electrician"
    },
    "plumbing": {
        "professions": ["Plumber"],
        "skills": ["Plumbing", "Plumber", "Pipe leak", "Tap fixing", "Drainage", "Sanitary"],
        "display_profession": "Plumber"
    },
    "plumber": {
        "professions": ["Plumber"],
        "skills": ["Plumbing", "Plumber", "Pipe leak", "Tap fixing", "Drainage", "Sanitary"],
        "display_profession": "Plumber"
    },
    "carpentry": {
        "professions": ["Carpenter"],
        "skills": ["Carpentry", "Carpenter", "Woodwork", "Furniture", "Shelving", "Door fitting"],
        "display_profession": "Carpenter"
    },
    "carpenter": {
        "professions": ["Carpenter"],
        "skills": ["Carpentry", "Carpenter", "Woodwork", "Furniture", "Shelving", "Door fitting"],
        "display_profession": "Carpenter"
    },
    "driving": {
        "professions": ["Driver"],
        "skills": ["Driving", "Driver", "City driving", "Highway driving", "Chauffeur"],
        "display_profession": "Driver"
    },
    "driver": {
        "professions": ["Driver"],
        "skills": ["Driving", "Driver", "City driving", "Highway driving", "Chauffeur"],
        "display_profession": "Driver"
    },
    "cleaning": {
        "professions": ["Cleaner"],
        "skills": ["Cleaning", "Cleaner", "Deep cleaning", "Floor scrubbing", "Sanitization", "Housekeeping"],
        "display_profession": "Cleaner"
    },
    "cleaner": {
        "professions": ["Cleaner"],
        "skills": ["Cleaning", "Cleaner", "Deep cleaning", "Floor scrubbing", "Sanitization", "Housekeeping"],
        "display_profession": "Cleaner"
    },
    "gardening": {
        "professions": ["Gardener"],
        "skills": ["Gardening", "Gardener", "Lawn care", "Plant pruning", "Soil care", "Landscaping"],
        "display_profession": "Gardener"
    },
    "gardener": {
        "professions": ["Gardener"],
        "skills": ["Gardening", "Gardener", "Lawn care", "Plant pruning", "Soil care", "Landscaping"],
        "display_profession": "Gardener"
    },
    "home care": {
        "professions": ["Caregiver"],
        "skills": ["Caregiver", "Nursing", "Elderly care", "Home care", "Patient care", "Daily assistance"],
        "display_profession": "Caregiver"
    },
    "caregiver": {
        "professions": ["Caregiver"],
        "skills": ["Caregiver", "Nursing", "Elderly care", "Home care", "Patient care", "Daily assistance"],
        "display_profession": "Caregiver"
    },
    "technical repair": {
        "professions": ["Technician", "AC Technician"],
        "skills": ["Technician", "Appliance repair", "AC service", "Electronics", "Laptop repair", "Technical repair"],
        "display_profession": "Technician"
    },
    "technician": {
        "professions": ["Technician", "AC Technician"],
        "skills": ["Technician", "Appliance repair", "AC service", "Electronics", "Laptop repair", "Technical repair"],
        "display_profession": "Technician"
    },
    "appliance repair": {
        "professions": ["Technician", "AC Technician"],
        "skills": ["Technician", "Appliance repair", "AC service", "Electronics", "Laptop repair", "Technical repair"],
        "display_profession": "Technician"
    },
    "ac service & repair": {
        "professions": ["Technician", "AC Technician"],
        "skills": ["Technician", "AC service", "Appliance repair", "Electronics"],
        "display_profession": "Technician"
    }
}


def resolve_eligible_professions(service_category_or_name: str, service_obj=None) -> Tuple[List[str], List[str], str]:
    """
    Resolve eligible worker professions, eligible skills, and primary profession label
    for a given service name or category.
    """
    # 1. If service object has explicitly defined eligible_professions
    if service_obj:
        if getattr(service_obj, "eligible_professions", None):
            profs = [p for p in service_obj.eligible_professions if isinstance(p, str)]
            skills = [s for s in getattr(service_obj, "eligible_skills", []) or [] if isinstance(s, str)]
            if profs:
                return profs, skills, profs[0]

    # 2. Lookup in canonical map
    raw = (service_category_or_name or "").strip().lower()
    
    # Exact key match
    if raw in SERVICE_PROFESSION_MAP:
        cfg = SERVICE_PROFESSION_MAP[raw]
        return cfg["professions"], cfg["skills"], cfg["display_profession"]

    # Fuzzy/Substring match
    for key, cfg in SERVICE_PROFESSION_MAP.items():
        if key in raw or raw in key:
            return cfg["professions"], cfg["skills"], cfg["display_profession"]

    # Keyword search
    keywords = [
        ("paint", "painting"),
        ("electr", "electrical work"),
        ("plumb", "plumbing"),
        ("carpent", "carpentry"),
        ("driv", "driving"),
        ("clean", "cleaning"),
        ("garden", "gardening"),
        ("care", "home care"),
        ("elder", "home care"),
        ("nurse", "home care"),
        ("tech", "technical repair"),
        ("appliance", "technical repair"),
        ("repair", "technical repair"),
        ("ac ", "technical repair")
    ]
    for kw, target_key in keywords:
        if kw in raw:
            cfg = SERVICE_PROFESSION_MAP[target_key]
            return cfg["professions"], cfg["skills"], cfg["display_profession"]

    # Default fallback to category capitalized
    fallback_prof = service_category_or_name.strip().title()
    return [fallback_prof], [fallback_prof], fallback_prof


def validate_worker_qualification(
    worker_user,
    worker_profile,
    service_category: str,
    service_obj=None,
    service_id=None,
    db=None
) -> Tuple[bool, str]:
    """
    Validates whether a worker is professionally qualified to perform a requested service.
    
    Checks:
    1. Worker's individual verified skills (WorkerSkill table in PostgreSQL/database).
       - An unverified skill (is_verified == False) must NEVER qualify a worker.
    2. Worker's explicit profession matches eligible professions.
    3. Worker's service categories list matches.
    4. Worker's verified skills list intersects eligible skills.
    
    Returns (is_qualified, message).
    """
    if not worker_user:
        return False, "Worker account not found."

    if not worker_profile:
        return False, f"Worker profile not configured for {worker_user.full_name}."

    eligible_profs, eligible_skills, primary_prof = resolve_eligible_professions(service_category, service_obj)
    eligible_profs_lower = {p.lower() for p in eligible_profs}
    eligible_skills_lower = {s.lower() for s in eligible_skills}

    # 1. Database Service-Skill Mapping & WorkerSkill check (multi-skill verification)
    worker_skill_rows = []
    required_skill_ids = set()
    if db is not None:
        try:
            from models import WorkerSkill, Skill, ServiceSkillMapping, Service
            worker_skill_rows = db.query(WorkerSkill).filter(WorkerSkill.worker_id == worker_user.id).all()

            # Find matching Service
            target_svc = None
            if service_id:
                target_svc = db.query(Service).filter(Service.id == service_id).first()
            if not target_svc and service_obj:
                target_svc = service_obj
            if not target_svc and service_category:
                target_svc = db.query(Service).filter(
                    (Service.category.ilike(f"%{service_category}%")) |
                    (Service.name_en.ilike(f"%{service_category}%"))
                ).first()

            if target_svc:
                mappings = db.query(ServiceSkillMapping).filter(ServiceSkillMapping.service_id == target_svc.id).all()
                for m in mappings:
                    required_skill_ids.add(str(m.skill_id))
        except Exception:
            worker_skill_rows = []
    elif hasattr(worker_user, "worker_skills") and worker_user.worker_skills:
        worker_skill_rows = list(worker_user.worker_skills)

    if worker_skill_rows:
        has_matching_unverified = False
        unverified_status_label = "pending verification"
        for ws in worker_skill_rows:
            ws_name_lower = (ws.skill_name or "").strip().lower()
            ws_status = getattr(ws, "verification_status", "approved" if ws.is_verified else "pending").lower()

            matches_service = (
                (service_id and ws.service_id and str(ws.service_id) == str(service_id))
                or (ws.skill_id and str(ws.skill_id) in required_skill_ids)
                or (ws_name_lower in eligible_profs_lower)
                or (ws_name_lower in eligible_skills_lower)
                or any(p in ws_name_lower for p in eligible_profs_lower)
                or any(es in ws_name_lower for es in eligible_skills_lower)
            )
            if matches_service:
                # Skill must be explicitly approved and verified
                if ws_status == "approved" or (ws.is_verified and ws_status != "suspended" and ws_status != "rejected"):
                    return True, f"Qualified with verified skill '{ws.skill_name}'."
                else:
                    has_matching_unverified = True
                    unverified_status_label = f"currently {ws_status}"

        if has_matching_unverified:
            return False, f"Worker {worker_user.full_name}'s skill for '{service_category}' is {unverified_status_label} and cannot accept this booking."

    # 2. WorkerProfile verified_skills list
    worker_skills = [s.strip().lower() for s in (worker_profile.verified_skills or []) if isinstance(s, str)]
    for sk in worker_skills:
        if sk in eligible_skills_lower or sk in eligible_profs_lower or any(es in sk for es in eligible_skills_lower):
            return True, f"Qualified with verified skill '{sk}'."

    # 3. Direct profession match
    worker_prof = (worker_profile.profession or "").strip().lower()
    if worker_prof and (worker_prof in eligible_profs_lower or any(p in worker_prof for p in eligible_profs_lower)):
        # If worker has explicit WorkerSkill rows and none was verified for this, don't allow profession bypass
        if not worker_skill_rows or any(ws.is_verified for ws in worker_skill_rows if (ws.skill_name or "").strip().lower() in eligible_profs_lower):
            return True, f"Qualified as {worker_profile.profession}."

    # 4. Service categories match
    worker_categories = [c.strip().lower() for c in (worker_profile.service_categories or []) if isinstance(c, str)]
    for cat in worker_categories:
        if cat in eligible_profs_lower or any(p in cat for p in eligible_profs_lower):
            if not worker_skill_rows or any(ws.is_verified for ws in worker_skill_rows if (ws.skill_name or "").strip().lower() in eligible_profs_lower):
                return True, f"Qualified in category {cat}."
        cat_profs, _, _ = resolve_eligible_professions(cat)
        if any(p.lower() in eligible_profs_lower for p in cat_profs):
            if not worker_skill_rows or any(ws.is_verified for ws in worker_skill_rows if (ws.skill_name or "").strip().lower() in eligible_profs_lower):
                return True, f"Qualified in category {cat}."

    worker_display_prof = worker_profile.profession or (worker_profile.service_categories[0] if worker_profile.service_categories else "Unverified Worker")
    req_display = ", ".join(eligible_profs)
    return False, (
        f"Worker {worker_user.full_name} is registered as '{worker_display_prof}', "
        f"which is not qualified for '{service_category}' service. "
        f"Eligible profession required: '{req_display}'."
    )


def calculate_haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance in kilometers between two GPS coordinate pairs."""
    import math
    R = 6371.0  # Earth radius in kilometers
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (math.sin(d_lat / 2) ** 2 +
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
         math.sin(d_lon / 2) ** 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(R * c, 2)


def is_worker_eligible_for_booking(
    db,
    worker_user,
    booking,
    max_distance_km: Optional[float] = None
) -> Tuple[bool, str]:
    """
    Implements Section 4: Worker Matching Algorithm.
    Checks all mandatory conditions before showing a booking to a worker:
    1. Requested service matches worker's verified skill.
    2. Worker account is verified.
    3. Worker is available.
    4. Booking is pending.
    5. Booking is not already assigned to another worker.
    6. Worker is eligible for the service location.
    
    If any mandatory condition fails, returns (False, reason).
    """
    if not worker_user:
        return False, "Worker does not exist."

    # Condition 2: Worker account is verified & active
    if not worker_user.is_active:
        return False, "Worker account is inactive."
    if not getattr(worker_user, "is_verified", True):
        return False, "Worker account is not verified."

    wp = worker_user.worker_profile
    if not wp:
        return False, "Worker profile not found."

    # Condition 3: Worker is available
    if not getattr(wp, "is_available", True):
        return False, "Worker is currently marked unavailable."

    # Condition 4: Booking is pending
    booking_status = getattr(booking.status, "value", str(booking.status)).lower()
    if booking_status not in ("requested", "pending", "new", "assigned"):
        return False, f"Booking is not pending (status: {booking_status})."

    # Condition 5: Booking is not already assigned to another worker
    if booking.worker_id is not None and str(booking.worker_id) != str(worker_user.id):
        return False, "Booking is already assigned to another worker."

    # Condition 1: Requested service matches worker's verified skill
    is_qual, qual_msg = validate_worker_qualification(
        worker_user,
        wp,
        service_category=booking.service_category,
        service_obj=getattr(booking, "service", None),
        service_id=getattr(booking, "service_id", None),
        db=db
    )
    if not is_qual:
        return False, qual_msg

    # Condition 6: Worker is eligible for the service location
    cust_lat = getattr(booking, "customer_latitude", None)
    cust_lon = getattr(booking, "customer_longitude", None)
    w_lat = getattr(wp, "latitude", None)
    w_lon = getattr(wp, "longitude", None)
    radius = max_distance_km or getattr(wp, "service_radius_km", 15.0) or 15.0

    if cust_lat is not None and cust_lon is not None and w_lat is not None and w_lon is not None:
        dist = calculate_haversine_distance(cust_lat, cust_lon, w_lat, w_lon)
        if dist > radius:
            return False, f"Worker distance ({dist:.1f} km) exceeds service radius ({radius:.1f} km)."

    return True, "Worker is fully eligible for this service booking."
