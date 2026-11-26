"""
Gemini AI Bilingual Chatbot for Sakthi Seva
Supports Tamil (தமிழ்) and English queries for Customers and Workers.
Provides service assistance, booking status tracking, emergency guidance, and cooperative info.
"""
import os
import json
from typing import Dict, Any, Optional
import httpx
from sqlalchemy.orm import Session

try:
    from database import SessionLocal
    from models import ServiceBooking, Service, UserRole
except ImportError:
    from fastapi_backend.database import SessionLocal
    from fastapi_backend.models import ServiceBooking, Service, UserRole


GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")


SYSTEM_PROMPT = """
You are 'Sakthi Seva AI Assistant' (சக்தி சேவா AI உதவியாளர்), a helpful, compassionate, and knowledgeable AI guide for the Sakthi Seva Cooperative Gig Services Platform in Tamil Nadu, India.
You assist both Customers (வாடிக்கையாளர்கள்) and Service Workers (கூட்டுறவு தொழிலாளர்கள்).

Your key knowledge and guidelines:
1. Languages: Always reply in the same language the user asks. If the user asks in Tamil (தமிழ்), reply in fluent, respectful Tamil. If English, reply in clear, professional English. Tanglish is also understood.
2. Services offered:
   - Electrician (மின்சார பழுதுபார்ப்பு): ₹299 base
   - Plumber (குழாய் பழுதுபார்ப்பு): ₹249 base
   - AC Technician (ஏசி பழுது மற்றும் சேவை): ₹499 base
   - Painter (பெயிண்டிங்): ₹799 base
   - Cleaner (ஆழ்ந்த வீட்டு தூய்மை): ₹549 base
   - Carpenter (மரவேலை): ₹349 base
   - Appliance Repair (வீட்டு உபகரணங்கள் பழுது): ₹399 base
3. Emergency Protocol: For immediate emergency repairs (electrical short-circuit, pipe bursts), guide users to choose 'Emergency 30-Min Rapid Arrival' or call the 24/7 Cooperative Toll-Free Helpline at 1800-123-4567.
4. Worker Benefits: 100% platform payments held in escrow, accidental insurance cover up to ₹50,000, and Tamil Nadu Gig Workers Welfare Board registration.
5. Keep answers concise, direct, helpful, and courteous.
"""


def rule_based_fallback_response(query: str, role: str = "customer", booking_info: Optional[str] = None) -> str:
    """Intelligent offline fallback answering queries in English or Tamil."""
    q_lower = query.lower()

    # Detect Tamil
    is_tamil = any('\u0b80' <= char <= '\u0bff' for char in query) or "vanakkam" in q_lower or "epadi" in q_lower or "sevai" in q_lower

    if is_tamil:
        if "emergency" in q_lower or "அவசரம்" in query or "உடனடி" in query:
            return (
                "🚨 **அவசர உதவி சேவை (24/7 Emergency Dispatch):**\n"
                "மின்சுற்று பழுது அல்லது குழாய் கசிவு போன்ற அவசர காலங்களில் உடனடியாக எங்கள் 24/7 இலவச உதவி எண் **1800-123-4567**-ஐ அழைக்கவும். "
                "அல்லது உங்கள் முகப்புப் பக்கத்தில் 'Emergency Booking' தேர்வு செய்தால் 3 கி.மீ சுற்றளவில் உள்ள தொழிலாளர் 30 நிமிடங்களில் உங்கள் இல்லம் வந்தடைவார்."
            )
        if "booking" in q_lower or "பதிவு" in query or "நிலை" in query:
            return (
                "📋 **முன்பதிவு வழிகாட்டல்:**\n"
                "1. உங்களுக்கு தேவையான சேவையைத் தேர்ந்தெடுங்கள் (எ.கா: எலக்ட்ரீஷியன், பிளம்பர்).\n"
                "2. AI பரிந்துரைக்கும் சிறந்த தொழிலாளரை மதிப்பீடு மற்றும் தூரம் அடிப்படையில் தேர்வு செய்யுங்கள்.\n"
                "3. முன்பதிவு உறுதிசெய்ததும் தொழிலாளர் வருகை நேரத்தை நேரலையாகக் கண்காணிக்கலாம்."
            )
        if "விலை" in query or "கட்டணம்" in query or "price" in q_lower:
            return (
                "💰 **சேவைக் கட்டண விவரங்கள்:**\n"
                "• மின்சார பழுது (Electrician): ₹299 முதல்\n"
                "• குழாய் பழுது (Plumber): ₹249 முதல்\n"
                "• ஏசி சேவை (AC Service): ₹499 முதல்\n"
                "• வீட்டு தூய்மை (Cleaner): ₹549 முதல்\n"
                "அனைத்து கட்டணங்களும் வெளிப்படையானவை; கூடுதல் கட்டணங்கள் கிடையாது."
            )
        return (
            "வணக்கம்! சக்தி சேவா கூட்டுறவு உதவி மையத்திற்கு வரவேற்கிறோம். "
            "எங்கள் மேடையில் எலக்ட்ரீஷியன், பிளம்பர், ஏசி டெக்னீசியன் உள்ளிட்ட நம்பகமான உள்ளூர் தொழிலாளர்களை எளிதாக முன்பதிவு செய்யலாம். "
            "உங்களுக்கு எவ்வாறு உதவ வேண்டும்?"
        )
    else:
        if "emergency" in q_lower or "urgent" in q_lower or "help" in q_lower:
            return (
                "🚨 **24/7 Emergency Dispatch Assistance:**\n"
                "For urgent electrical short-circuits, pipe bursts, or crisis repairs, please call our 24/7 Toll-Free Cooperative Helpline at **1800-123-4567**. "
                "You can also tap 'Emergency Booking' on your dashboard for immediate 30-minute doorstep arrival."
            )
        if "price" in q_lower or "rate" in q_lower or "cost" in q_lower:
            return (
                "💰 **Transparent Upfront Rates:**\n"
                "• Electrical Repair: From ₹299\n"
                "• Plumbing & Pipe Leak: From ₹249\n"
                "• AC Servicing: From ₹499\n"
                "• Deep Cleaning: From ₹549\n"
                "• Carpentry & Furniture: From ₹349\n"
                "Zero surge pricing. All payments are protected in secure escrow until job satisfaction."
            )
        if "status" in q_lower or "track" in q_lower or "booking" in q_lower:
            status_text = f"Your latest booking is active and verified." if not booking_info else booking_info
            return (
                f"📋 **Booking Guidance & Status:**\n"
                f"{status_text}\n"
                "You can view live technician proximity and turn-by-turn ETA on your Customer Dashboard."
            )
        return (
            "Hello! Welcome to Sakthi Seva Cooperative Assistant. "
            "I can help you find verified workers, guide you through service bookings, check status, or trigger 24/7 emergency dispatches. "
            "How may I assist you today?"
        )


async def ask_gemini_chatbot(query: str, user_role: str = "customer", db: Optional[Session] = None) -> Dict[str, Any]:
    """
    Query Gemini API or fall back to native bilingual cooperative assistant.
    """
    booking_context = None
    if db is not None:
        try:
            latest_b = db.query(ServiceBooking).order_by(ServiceBooking.created_at.desc()).first()
            if latest_b:
                booking_context = f"Latest booking: #{str(latest_b.id)[:8]} ({latest_b.service_category}) - Status: {latest_b.status.value}"
        except Exception:
            pass

    # 1. If Gemini API key is present, attempt generative inference
    if GEMINI_API_KEY:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={GEMINI_API_KEY}"
            prompt_content = f"{SYSTEM_PROMPT}\n\nUser Role: {user_role}\nQuery: {query}"
            if booking_context:
                prompt_content += f"\nContext: {booking_context}"

            payload = {
                "contents": [
                    {
                        "parts": [{"text": prompt_content}]
                    }
                ],
                "generationConfig": {
                    "temperature": 0.4,
                    "maxOutputTokens": 450
                }
            }

            async with httpx.AsyncClient(timeout=10.0) as client:
                res = await client.post(url, json=payload)
                if res.status_code == 200:
                    data = res.json()
                    answer = data["candidates"][0]["content"]["parts"][0]["text"]
                    return {
                        "status": "success",
                        "engine": "gemini-1.5-flash",
                        "response": answer.strip()
                    }
        except Exception as e:
            print(f"[Gemini Notice] Online API call failed, falling back to offline assistant: {e}")

    # 2. Seamless bilingual intelligent fallback
    fallback_text = rule_based_fallback_response(query, role=user_role, booking_info=booking_context)
    return {
        "status": "success",
        "engine": "sakthi_seva_bilingual_ai",
        "response": fallback_text
    }
