import sqlite3, uuid, shutil, os, time, json, requests
from fastapi import FastAPI, HTTPException, UploadFile, File, Depends, status
from typing import Optional, List, Dict, Any
from .security import get_password_hash, verify_password, create_access_token, ACCESS_TOKEN_EXPIRE_MINUTES
from datetime import timedelta
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
load_dotenv()


app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_FILE = r"backend\app\sql_app.db"
print(f"------------ DATABASE PATH: {DB_FILE} ------------")

def get_db_connection():
    conn = sqlite3.connect(DB_FILE, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    return conn

# =============================================================================
#   DATA MODELS (Pydantic)
# =============================================================================

class TargetModel(BaseModel):
    client_id: str
    weekly_sessions: int
    daily_steps: str

class SessionModel(BaseModel):
    client_id: str
    name: str

class SessionExerciseModel(BaseModel):
    session_id: int
    exercise_name: str
    sets: int
    reps: str

class TrainingPreferencesUpdate(BaseModel):
    training_frequency: Optional[str] = None
    training_time_preference: Optional[str] = None
    experience_level: Optional[str] = None
    goals: Optional[str] = None
    obstacles: Optional[str] = None
    current_program: Optional[str] = None
    access_to_gym: Optional[str] = None
    equipment_difference: Optional[str] = None
    other_exercises: Optional[str] = None

class IntakeUpdate(BaseModel):
    gender: Optional[str] = None
    training_frequency: Optional[str] = None
    bench_press_weight: Optional[str] = None
    bench_press_reps: Optional[str] = None

class EnergySettingsModel(BaseModel):
    email: str
    activity_level: str
    thermic_effect: float
    weight_duration: int
    weight_freq: int
    cardio_weekly_mins: int
    tee: int = 0
    lean_body_mass: float = 0.0
    training_expenditure: float = 0.0
    training_day_tee: float = 0.0
    rest_day_tee: float = 0.0

class ExerciseModel(BaseModel):
    name: str
    category: str
    video_url: str = ""
    video_source: str = "External"

class FoodLogModel(BaseModel):
    client_id: str
    date: str
    meal_type: str
    food_name: str
    calories: int
    protein: int
    carbs: int
    fat: int
    fiber: int = 0
    compliance:   Optional[str] = None
    hunger_score: Optional[int] = None
    meal_timing:  Optional[str] = None
    data_source:  Optional[str] = None

class ActivityLogModel(BaseModel):
    client_id: str
    date: str
    activity_name: str
    duration_minutes: int
    calories_burned: int

class SlackMessageModel(BaseModel):
    client_email: str
    action: str
    is_urgent: bool = True

class DirectMessageModel(BaseModel):
    sender_id: str
    receiver_id: str
    content: str
    is_urgent: bool = False

class StepLogModel(BaseModel):
    client_id: str
    date: str
    steps: int

class NutritionTargetSaveModel(BaseModel):
    email:               str
    diet_type:           str   = "Nutrition FULL"
    training_freq:       int   = 5
    rest_days:           int   = 2
    energy_deficit:      float = 0.8
    psfm_multiplier:     int   = 12
    training_calories:   int
    training_protein:    int
    training_fat:        int
    training_carbs:      int
    rest_calories:       int
    rest_protein:        int
    rest_fat:            int
    rest_carbs:          int
    avg_calories:        int   = 0
    avg_protein:         int   = 0
    avg_fat:             int   = 0
    avg_carbs:           int   = 0
    notes:               str   = ""


class WellnessLogModel(BaseModel):
        email:          str
        date:           str
        mood:           Optional[int]   = None   # 1-5
        stress:         Optional[int]   = None   # 1-5
        energy:         Optional[int]   = None   # 1-5
        sleep_quality:  Optional[int]   = None   # 1-5
        sleep_duration: Optional[float] = None   # hours
        sleep_timing:   Optional[str]   = None   # "HH:MM"
        notes:          str             = ""


class WeightLogModel(BaseModel):
    email: str
    date:  str
    weight: float  # kg

# =============================================================================
#   DATABASE SETUP
# =============================================================================

def create_tables():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()

    cursor.execute('''CREATE TABLE IF NOT EXISTS users (
        user_id TEXT PRIMARY KEY,
        email TEXT UNIQUE,
        full_name TEXT,
        phone_number TEXT,
        hashed_password TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_signup_only INTEGER DEFAULT 0
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS intake_forms (
        user_id TEXT PRIMARY KEY,
        form_id INTEGER,
        last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
        intake_form_completed INTEGER DEFAULT 0,
        address_completed INTEGER DEFAULT 0,
        measurements_completed INTEGER DEFAULT 0,
        genetics_completed INTEGER DEFAULT 0,
        strength2_completed INTEGER DEFAULT 0,
        strength1_completed INTEGER DEFAULT 0,
        strength_choice_completed INTEGER DEFAULT 0,
        equipment2_completed INTEGER DEFAULT 0,
        equipment3_completed INTEGER DEFAULT 0,
        equipment4_completed INTEGER DEFAULT 0,
        upload_video_completed INTEGER DEFAULT 0,
        occupation_completed INTEGER DEFAULT 0,
        activity_level_completed INTEGER DEFAULT 0,
        stress_level_completed INTEGER DEFAULT 0,
        sleep_completed INTEGER DEFAULT 0,
        caffeine_completed INTEGER DEFAULT 0,
        supplements_completed INTEGER DEFAULT 0,
        training_freq_completed INTEGER DEFAULT 0,
        training_time_completed INTEGER DEFAULT 0,
        goals_completed INTEGER DEFAULT 0,
        current_program_completed INTEGER DEFAULT 0,
        other_exercise_completed INTEGER DEFAULT 0,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS user_profile (
        user_id TEXT PRIMARY KEY,
        age TEXT,
        gender TEXT,
        date_of_birth TEXT,
        height TEXT,
        weight TEXT,
        measurement_system TEXT,
        last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS addresses (
        user_id TEXT PRIMARY KEY,
        form_id INTEGER,
        house_number TEXT,
        street TEXT,
        city TEXT,
        postal_code TEXT,
        country TEXT,
        address_updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS lifestyle_health (
        user_id TEXT PRIMARY KEY,
        occupation TEXT,
        activity_level TEXT,
        stress_level TEXT,
        sleep_hours TEXT,
        sleep_quality TEXT,
        caffeine TEXT,
        menstrual_info TEXT,
        medical_conditions TEXT,
        injuries TEXT,
        dietary_restrictions TEXT,
        supplements TEXT,
        last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS training_preferences (
        user_id TEXT PRIMARY KEY,
        training_frequency TEXT,
        training_time_preference TEXT,
        experience_level TEXT,
        goals TEXT,
        obstacles TEXT,
        current_program TEXT,
        access_to_gym TEXT,
        equipment_difference TEXT,
        other_exercises TEXT,
        last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS body_measurements (
        user_id TEXT PRIMARY KEY,
        wrist_circumference TEXT,
        ankle_circumference TEXT,
        body_fat TEXT,
        waist_circumference TEXT,
        hip_circumference TEXT,
        skinfold_calipers TEXT,
        last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS gym_equipment (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        equipment_type TEXT,
        form_id INTEGER,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS cardio_equipment (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        equipment_type TEXT,
        form_id INTEGER,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS strength_measurements (
        user_id TEXT PRIMARY KEY,
        form_id INTEGER,
        squat_weight TEXT,
        squat_reps TEXT,
        bench_press_weight TEXT,
        bench_press_reps TEXT,
        deadlift_weight TEXT,
        deadlift_reps TEXT,
        overhead_press_weight TEXT,
        overhead_press_reps TEXT,
        chin_up_weight TEXT,
        chin_up_reps TEXT,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS dumbbell_info (
        user_id TEXT PRIMARY KEY,
        is_full_set INTEGER,
        min_weight TEXT,
        max_weight TEXT,
        specific_weights TEXT,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS exercises (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        category TEXT NOT NULL,
        video_url TEXT,
        video_source TEXT DEFAULT 'External'
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS client_targets (
        client_id TEXT PRIMARY KEY,
        weekly_sessions INTEGER DEFAULT 5,
        daily_steps TEXT DEFAULT '8,000-10,000'
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        client_id TEXT NOT NULL,
        name TEXT NOT NULL
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS session_exercises (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id INTEGER NOT NULL,
        exercise_name TEXT NOT NULL,
        sets INTEGER DEFAULT 3,
        reps TEXT DEFAULT '10',
        FOREIGN KEY(session_id) REFERENCES sessions(id) ON DELETE CASCADE
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS energy_settings (
        user_id TEXT PRIMARY KEY,
        activity_level TEXT,
        thermic_effect REAL,
        weight_duration INTEGER,
        weight_freq INTEGER,
        cardio_weekly_mins INTEGER,
        tee INTEGER,
        lean_body_mass REAL,
        training_expenditure REAL,
        training_day_tee REAL,
        rest_day_tee REAL,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS food_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT,
        calories INTEGER,
        protein INTEGER,
        carbs INTEGER,
        fat INTEGER,
        fiber INTEGER DEFAULT 0,
        serving_size TEXT
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS food_logs (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id    TEXT,
        date       TEXT,
        meal_type  TEXT,
        food_name  TEXT,
        calories   INTEGER DEFAULT 0,
        protein    INTEGER DEFAULT 0,
        carbs      INTEGER DEFAULT 0,
        fat        INTEGER DEFAULT 0,
        fiber      INTEGER DEFAULT 0,
        compliance TEXT,
        hunger_score INTEGER,
        meal_timing TEXT,
        data_source TEXT,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS activity_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT,
        date TEXT,
        activity_name TEXT,
        duration_minutes INTEGER,
        calories_burned INTEGER,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS step_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        date TEXT NOT NULL,
        steps INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, date)
    )''')

    cursor.execute("PRAGMA table_info(messages)")
    cols = [row[1] for row in cursor.fetchall()]

    if cols and "content" not in cols:
        print("⚠️  Migrating messages table to new schema...")
        cursor.execute("ALTER TABLE messages RENAME TO messages_old")
        cursor.execute('''CREATE TABLE messages (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            sender_id   TEXT NOT NULL,
            receiver_id TEXT NOT NULL,
            sender_name TEXT,
            content     TEXT NOT NULL,
            is_urgent   INTEGER DEFAULT 0,
            timestamp   DATETIME DEFAULT CURRENT_TIMESTAMP
        )''')
        try:
            cursor.execute("""
                INSERT INTO messages (sender_id, receiver_id, content, timestamp)
                SELECT 'unknown', 'all', message, created_at
                FROM messages_old
            """)
        except Exception:
            pass
        cursor.execute("DROP TABLE IF EXISTS messages_old")
        print("✅ messages table migrated successfully.")
    else:
        cursor.execute('''CREATE TABLE IF NOT EXISTS messages (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            sender_id   TEXT NOT NULL,
            receiver_id TEXT NOT NULL,
            sender_name TEXT,
            content     TEXT NOT NULL,
            is_urgent   INTEGER DEFAULT 0,
            timestamp   DATETIME DEFAULT CURRENT_TIMESTAMP
        )''')

    # ── Nutrition targets: append-only history ────────────────────────────────
    cursor.execute('''CREATE TABLE IF NOT EXISTS nutrition_targets_history (
        id                  INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id             TEXT NOT NULL,
        diet_type           TEXT,
        training_freq       INTEGER,
        rest_days           INTEGER,
        energy_deficit      REAL,
        psfm_multiplier     INTEGER,
        training_calories   INTEGER,
        training_protein    INTEGER,
        training_fat        INTEGER,
        training_carbs      INTEGER,
        rest_calories       INTEGER,
        rest_protein        INTEGER,
        rest_fat            INTEGER,
        rest_carbs          INTEGER,
        avg_calories        INTEGER,
        avg_protein         INTEGER,
        avg_fat             INTEGER,
        avg_carbs           INTEGER,
        notes               TEXT,
        saved_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    # ── Nutrition targets: single active row per client ───────────────────────
    # Upserted every time the admin confirms targets. This is the single source
    # of truth read by the macro page on load and any other page that needs the
    # client's current confirmed macros. Separate from history so reads are O(1).
    cursor.execute('''CREATE TABLE IF NOT EXISTS active_nutrition_targets (
        user_id             TEXT PRIMARY KEY,
        diet_type           TEXT,
        training_freq       INTEGER,
        rest_days           INTEGER,
        energy_deficit      REAL,
        psfm_multiplier     INTEGER,
        training_calories   INTEGER,
        training_protein    INTEGER,
        training_fat        INTEGER,
        training_carbs      INTEGER,
        rest_calories       INTEGER,
        rest_protein        INTEGER,
        rest_fat            INTEGER,
        rest_carbs          INTEGER,
        avg_calories        INTEGER,
        avg_protein         INTEGER,
        avg_fat             INTEGER,
        avg_carbs           INTEGER,
        notes               TEXT,
        saved_at            DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    cursor.execute('''CREATE TABLE IF NOT EXISTS wellness_logs (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id        TEXT NOT NULL,
        date           TEXT NOT NULL,
        mood           INTEGER,          -- 1-5
        stress         INTEGER,          -- 1-5
        energy         INTEGER,          -- 1-5
        sleep_quality  INTEGER,          -- 1-5
        sleep_duration REAL,             -- hours e.g. 7.5
        sleep_timing   TEXT,             -- bedtime e.g. "23:00"
        notes          TEXT DEFAULT '',
        logged_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, date),
        FOREIGN KEY(user_id) REFERENCES users(user_id)
    )''')

    conn.commit()
    conn.close()
    print("✅ Database tables created/verified successfully.")


create_tables()

# =============================================================================
#   SLACK WEBHOOK UTILITY
# =============================================================================

SLACK_WEBHOOK_URL = os.environ.get("SLACK_WEBHOOK_URL", "")

def send_slack_alert(message: str):
    if not SLACK_WEBHOOK_URL:
        print("⚠️ SLACK_WEBHOOK_URL not set in environment. Skipping alert.")
        return
    try:
        payload = {"text": message}
        response = requests.post(SLACK_WEBHOOK_URL, json=payload, timeout=5.0)
        if response.status_code != 200:
            print(f"⚠️ Slack webhook returned {response.status_code}: {response.text}")
    except Exception as e:
        print(f"❌ Failed to send Slack alert: {e}")


# =============================================================================
#   AUTH ENDPOINTS
# =============================================================================

@app.post("/users/create")
def create_user(data: dict):
    try:
        raw_email = data.get("email")
        if not raw_email:
            return {"status": "error", "message": "Email is missing"}
        email = str(raw_email).lower()
        user_id = data.get("user_id") or f"user_{uuid.uuid4().hex[:10]}"
        hashed_pw = get_password_hash(data.get("password", "TemporaryPass123!"))

        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
        existing = cursor.fetchone()
        if existing:
            conn.close()
            return {"status": "error", "message": "User already exists", "user_id": existing[0]}

        cursor.execute(
            """INSERT INTO users 
               (user_id, email, full_name, phone_number, hashed_password, created_at, is_signup_only)
               VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, 1)""",
            (user_id, email, data.get("full_name", ""), data.get("phone_number", ""), hashed_pw),
        )
        conn.commit()
        conn.close()
        return {"status": "success", "user_id": user_id}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.get("/users/{email}")
def get_user_by_email(email: str):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            "SELECT user_id, email, full_name FROM users WHERE email = ?",
            (email.lower(),)
        )
        user = cursor.fetchone()
        conn.close()
        if user:
            return {"id": user[0], "email": user[1], "full_name": user[2], "status": "active"}
        raise HTTPException(status_code=404, detail="User not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/token")
async def login_for_access_token(form_data: OAuth2PasswordRequestForm = Depends()):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT user_id, email, hashed_password FROM users WHERE email = ?",
        (form_data.username.lower(),)
    )
    user = cursor.fetchone()
    conn.close()

    if not user or not verify_password(form_data.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(
        data={"sub": user["email"]},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user["user_id"],
        "email": user["email"]
    }


# =============================================================================
#   USER MANAGEMENT ENDPOINTS
# =============================================================================

@app.get("/users")
def get_all_users():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("""
            SELECT u.user_id, u.email, u.full_name, u.phone_number, u.created_at,
                   i.intake_form_completed
            FROM users u
            LEFT JOIN intake_forms i ON u.user_id = i.user_id
            ORDER BY u.created_at DESC
        """)
        users = cursor.fetchall()
        conn.close()
        return [
            {
                "user_id": r[0], "email": r[1], "full_name": r[2],
                "phone_number": r[3], "created_at": r[4],
                "status": "Completed" if r[5] else "In Progress"
            }
            for r in users
        ]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# =============================================================================
#   INTAKE PROCESS ENDPOINTS
# =============================================================================

@app.post("/intake/initialize")
def initialize_intake(data: dict):
    try:
        email = str(data.get("email")).lower()
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        user_id = user_row[0]
        cursor.execute("INSERT OR IGNORE INTO intake_forms (user_id, last_updated) VALUES (?, CURRENT_TIMESTAMP)", (user_id,))
        cursor.execute("INSERT OR IGNORE INTO user_profile (user_id) VALUES (?)", (user_id,))
        cursor.execute("INSERT OR IGNORE INTO lifestyle_health (user_id) VALUES (?)", (user_id,))
        cursor.execute("INSERT OR IGNORE INTO training_preferences (user_id) VALUES (?)", (user_id,))
        cursor.execute("INSERT OR IGNORE INTO body_measurements (user_id) VALUES (?)", (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.get("/intake/{email}")
def get_intake_form(email: str):
    email = email.lower().strip()
    user_data = {}
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute(
            "SELECT user_id, full_name, email, phone_number, created_at FROM users WHERE email = ?",
            (email,),
        )
        user_row = cursor.fetchone()
        if not user_row:
            return {}
        user_id = user_row[0]

        user_data = {
            "user_id": user_row[0], "full_name": user_row[1], "email": user_row[2],
            "phone_number": user_row[3], "created_at": user_row[4], 
            "gender": None, # Will be filled by the profile query below
            "step_logs": [], "weight_logs": [], "circumference_logs": [],
            "waist": 0, "hip": 0, "tee": 0,
            "weight": None, "sleep_hours": None, "sleep_quality": None,
        }

        sql_profile = """
            SELECT
                f.*,
                p.age, p.height, p.weight, p.gender,
                b.body_fat,
                b.waist_circumference AS waist,
                b.hip_circumference  AS hip,
                b.wrist_circumference,
                b.ankle_circumference,
                t.goals, t.obstacles,
                lh.occupation         AS lh_occupation,
                lh.medical_conditions AS lh_medical,
                lh.stress_level       AS lh_stress,
                lh.activity_level     AS lh_activity,
                lh.supplements        AS lh_supplements,
                lh.dietary_restrictions AS diet,
                lh.sleep_hours        AS sleep_hours,
                lh.sleep_quality      AS sleep_quality,
                addr.house_number     AS real_house,
                addr.street           AS real_street,
                addr.city             AS real_city,
                addr.postal_code      AS real_zip,
                addr.country          AS real_country,
                sm.squat_weight          AS real_squat_weight,
                sm.squat_reps            AS real_squat_reps,
                sm.bench_press_weight    AS real_bench_weight,
                sm.bench_press_reps      AS real_bench_reps,
                sm.deadlift_weight       AS real_deadlift_weight,
                sm.deadlift_reps         AS real_deadlift_reps,
                sm.overhead_press_weight AS real_ohp_weight,
                sm.overhead_press_reps   AS real_ohp_reps,
                sm.chin_up_weight        AS real_chin_weight,
                sm.chin_up_reps          AS real_chin_reps,
                e.tee
            FROM users u
            LEFT JOIN intake_forms         f    ON u.user_id = f.user_id
            LEFT JOIN user_profile         p    ON u.user_id = p.user_id
            LEFT JOIN training_preferences t    ON u.user_id = t.user_id
            LEFT JOIN energy_settings      e    ON u.user_id = e.user_id
            LEFT JOIN body_measurements    b    ON u.user_id = b.user_id
            LEFT JOIN lifestyle_health     lh   ON u.user_id = lh.user_id
            LEFT JOIN addresses            addr ON u.user_id = addr.user_id
            LEFT JOIN strength_measurements sm  ON u.user_id = sm.user_id
            WHERE u.user_id = ?
        """
        cursor.execute(sql_profile, (user_id,))
        row = cursor.fetchone()
        if row:
            col_names = [desc[0] for desc in cursor.description]
            profile_data = dict(zip(col_names, row))
            user_data.update(profile_data)

            if profile_data.get("lh_occupation"):  user_data["occupation"]         = profile_data["lh_occupation"]
            if profile_data.get("lh_medical"):      user_data["medical_conditions"] = profile_data["lh_medical"]
            if profile_data.get("lh_stress"):       user_data["stress_level"]       = profile_data["lh_stress"]
            if profile_data.get("lh_activity"):     user_data["activity_level"]     = profile_data["lh_activity"]
            if profile_data.get("lh_supplements"):  user_data["supplements"]        = profile_data["lh_supplements"]

            if profile_data.get("real_city"):    user_data["city"]         = profile_data["real_city"]
            if profile_data.get("real_street"):  user_data["street"]       = profile_data["real_street"]
            if profile_data.get("real_house"):   user_data["house_number"] = profile_data["real_house"]
            if profile_data.get("real_zip"):     user_data["postal_code"]  = profile_data["real_zip"]
            if profile_data.get("real_country"): user_data["country"]      = profile_data["real_country"]

        cursor.execute(
            """SELECT activity_level, thermic_effect, weight_duration,
                      weight_freq, cardio_weekly_mins, tee
               FROM energy_settings WHERE user_id = ?""",
            (user_id,),
        )
        energy_row = cursor.fetchone()
        if energy_row:
            user_data["activity_level"]     = energy_row[0]
            user_data["thermic_effect"]     = energy_row[1]
            user_data["weight_duration"]    = energy_row[2]
            user_data["weight_freq"]        = energy_row[3]
            user_data["cardio_weekly_mins"] = energy_row[4]
            user_data["tee"]                = energy_row[5]

        return user_data

    except Exception as e:
        print(f"❌ CRITICAL API ERROR in get_intake_form: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn:
            conn.close()


@app.post("/intake/{email}/profile")
def save_profile(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        user_id = user_row[0]
        cursor.execute("""
            INSERT INTO user_profile
                (user_id, age, gender, date_of_birth, height, weight, measurement_system)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                age=excluded.age, gender=excluded.gender,
                date_of_birth=excluded.date_of_birth,
                height=excluded.height, weight=excluded.weight,
                measurement_system=excluded.measurement_system,
                last_updated=CURRENT_TIMESTAMP
        """, (user_id, data.get("age"), data.get("gender"), data.get("date_of_birth"),
              data.get("height"), data.get("weight"), data.get("measurement_system")))
        cursor.execute("UPDATE intake_forms SET measurements_completed=1 WHERE user_id=?", (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/lifestyle")
def save_lifestyle(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_id = cursor.fetchone()[0]
        cursor.execute("""
            INSERT INTO lifestyle_health
                (user_id, occupation, activity_level, stress_level, sleep_hours,
                 sleep_quality, caffeine, menstrual_info, medical_conditions,
                 injuries, dietary_restrictions, supplements)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                occupation=excluded.occupation,
                activity_level=excluded.activity_level,
                stress_level=excluded.stress_level,
                sleep_hours=excluded.sleep_hours,
                sleep_quality=excluded.sleep_quality,
                caffeine=excluded.caffeine,
                menstrual_info=excluded.menstrual_info,
                medical_conditions=excluded.medical_conditions,
                injuries=excluded.injuries,
                dietary_restrictions=excluded.dietary_restrictions,
                supplements=excluded.supplements,
                last_updated=CURRENT_TIMESTAMP
        """, (user_id, data.get("occupation"), data.get("activity_level"),
              data.get("stress_level"), data.get("sleep_hours"), data.get("sleep_quality"),
              data.get("caffeine"), data.get("menstrual_info"), data.get("medical_conditions"),
              data.get("injuries"), data.get("dietary_restrictions"), data.get("supplements")))
        cursor.execute("""
            UPDATE intake_forms SET
                occupation_completed=1, activity_level_completed=1,
                stress_level_completed=1, sleep_completed=1,
                caffeine_completed=1, supplements_completed=1
            WHERE user_id=?
        """, (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/training")
def save_training(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_id = cursor.fetchone()[0]
        cursor.execute("""
            INSERT INTO training_preferences
                (user_id, training_frequency, training_time_preference, experience_level,
                 goals, obstacles, current_program, access_to_gym,
                 equipment_difference, other_exercises)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                training_frequency=excluded.training_frequency,
                training_time_preference=excluded.training_time_preference,
                experience_level=excluded.experience_level,
                goals=excluded.goals, obstacles=excluded.obstacles,
                current_program=excluded.current_program,
                access_to_gym=excluded.access_to_gym,
                equipment_difference=excluded.equipment_difference,
                other_exercises=excluded.other_exercises,
                last_updated=CURRENT_TIMESTAMP
        """, (user_id, data.get("training_frequency"), data.get("training_time_preference"),
              data.get("experience_level"), data.get("goals"), data.get("obstacles"),
              data.get("current_program"), data.get("access_to_gym"),
              data.get("equipment_difference"), data.get("other_exercises")))
        cursor.execute("""
            UPDATE intake_forms SET
                training_freq_completed=1, training_time_completed=1,
                goals_completed=1, current_program_completed=1,
                other_exercise_completed=1
            WHERE user_id=?
        """, (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/body-measurements")
def save_body_measurements(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_id = cursor.fetchone()[0]
        cursor.execute("""
            INSERT INTO body_measurements
                (user_id, wrist_circumference, ankle_circumference, body_fat,
                 waist_circumference, hip_circumference, skinfold_calipers)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                wrist_circumference=excluded.wrist_circumference,
                ankle_circumference=excluded.ankle_circumference,
                body_fat=excluded.body_fat,
                waist_circumference=excluded.waist_circumference,
                hip_circumference=excluded.hip_circumference,
                skinfold_calipers=excluded.skinfold_calipers,
                last_updated=CURRENT_TIMESTAMP
        """, (user_id, data.get("wrist_circumference"), data.get("ankle_circumference"),
              data.get("body_fat"), data.get("waist_circumference"),
              data.get("hip_circumference"), data.get("skinfold_calipers")))
        cursor.execute("UPDATE intake_forms SET genetics_completed=1 WHERE user_id=?", (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/strength-measurements")
def save_strength_measurements(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        user_id = user_row[0]
        cursor.execute("DELETE FROM strength_measurements WHERE user_id = ?", (user_id,))
        cursor.execute("""
            INSERT INTO strength_measurements
                (user_id, form_id, squat_weight, squat_reps,
                 bench_press_weight, bench_press_reps,
                 deadlift_weight, deadlift_reps,
                 overhead_press_weight, overhead_press_reps,
                 chin_up_weight, chin_up_reps)
            VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (user_id,
              data.get("squat_weight"), data.get("squat_reps"),
              data.get("bench_press_weight"), data.get("bench_press_reps"),
              data.get("deadlift_weight"), data.get("deadlift_reps"),
              data.get("overhead_press_weight"), data.get("overhead_press_reps"),
              data.get("chin_up_weight"), data.get("chin_up_reps")))
        cursor.execute("UPDATE intake_forms SET strength2_completed=1 WHERE user_id=?", (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/gym-equipment")
def save_gym_equipment(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        user_id = user_row[0]
        cursor.execute("DELETE FROM gym_equipment WHERE user_id = ?", (user_id,))
        for item in data.get("equipment_list", []):
            if item:
                cursor.execute(
                    "INSERT INTO gym_equipment (user_id, equipment_type, form_id) VALUES (?, ?, 1)",
                    (user_id, item)
                )
        cursor.execute("UPDATE intake_forms SET equipment3_completed=1 WHERE user_id=?", (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/cardio-equipment")
def save_cardio_equipment(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        user_id = user_row[0]
        cursor.execute("DELETE FROM cardio_equipment WHERE user_id = ?", (user_id,))
        for item in data.get("cardio_equipment", []):
            cursor.execute(
                "INSERT INTO cardio_equipment (user_id, equipment_type, form_id) VALUES (?, ?, 1)",
                (user_id, item)
            )
        cursor.execute("UPDATE intake_forms SET equipment2_completed=1 WHERE user_id=?", (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/dumbbell-info")
def save_dumbbell_info(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        user_id = user_row[0]
        cursor.execute("DELETE FROM dumbbell_info WHERE user_id = ?", (user_id,))
        cursor.execute(
            "INSERT INTO dumbbell_info (user_id, is_full_set, min_weight, max_weight, specific_weights) VALUES (?, ?, ?, ?, ?)",
            (user_id, data.get("is_full_set"), data.get("min_weight"),
             data.get("max_weight"), data.get("specific_weights"))
        )
        cursor.execute("UPDATE intake_forms SET equipment4_completed=1 WHERE user_id=?", (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/other-exercise")
def save_other_exercise(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        user_id = user_row[0]
        cursor.execute("UPDATE intake_forms SET equipment4_completed=1 WHERE user_id=?", (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/current-program")
def save_current_program(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        user_id = user_row[0]
        cursor.execute(
            "UPDATE training_preferences SET current_program=?, last_updated=CURRENT_TIMESTAMP WHERE user_id=?",
            (data.get("current_program"), user_id)
        )
        cursor.execute(
            "UPDATE intake_forms SET current_program_completed=1, last_updated=CURRENT_TIMESTAMP WHERE user_id=?",
            (user_id,)
        )
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/address")
def save_address(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        user_id = user_row[0]
        cursor.execute("""
            INSERT INTO addresses
                (user_id, house_number, street, city, postal_code, country, form_id)
            VALUES (?, ?, ?, ?, ?, ?, 1)
            ON CONFLICT(user_id) DO UPDATE SET
                house_number=excluded.house_number,
                street=excluded.street,
                city=excluded.city,
                postal_code=excluded.postal_code,
                country=excluded.country,
                address_updated_at=CURRENT_TIMESTAMP
        """, (user_id, data.get("house_number"), data.get("street"),
              data.get("city"), data.get("postal_code"), data.get("country")))
        cursor.execute("UPDATE intake_forms SET address_completed=1 WHERE user_id=?", (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/genetics")
def save_genetics(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_id = cursor.fetchone()[0]
        cursor.execute(
            """UPDATE body_measurements
               SET wrist_circumference=?, ankle_circumference=?, last_updated=CURRENT_TIMESTAMP
               WHERE user_id=?""",
            (data.get("wrist_circumference"), data.get("ankle_circumference"), user_id)
        )
        cursor.execute("UPDATE intake_forms SET genetics_completed=1 WHERE user_id=?", (user_id,))
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/update-intake/{email}")
def update_intake_data(email: str, data: IntakeUpdate):
    email = email.strip().lower()
    try:
        with sqlite3.connect(DB_FILE) as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
            row = cursor.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="User not found")
            user_id = row[0]
            if data.gender:
                cursor.execute(
                    "INSERT INTO user_profile (user_id, gender) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET gender=excluded.gender",
                    (user_id, data.gender)
                )
            if data.training_frequency:
                cursor.execute(
                    "INSERT INTO training_preferences (user_id, training_frequency) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET training_frequency=excluded.training_frequency",
                    (user_id, str(data.training_frequency))
                )
            if data.bench_press_weight or data.bench_press_reps:
                cursor.execute("SELECT user_id FROM strength_measurements WHERE user_id=?", (user_id,))
                if cursor.fetchone():
                    updates, params = [], []
                    if data.bench_press_weight:
                        updates.append("bench_press_weight=?"); params.append(str(data.bench_press_weight))
                    if data.bench_press_reps:
                        updates.append("bench_press_reps=?"); params.append(str(data.bench_press_reps))
                    params.append(user_id)
                    cursor.execute(f"UPDATE strength_measurements SET {', '.join(updates)} WHERE user_id=?", params)
                else:
                    cursor.execute(
                        "INSERT INTO strength_measurements (user_id, bench_press_weight, bench_press_reps, form_id) VALUES (?, ?, ?, 1)",
                        (user_id, str(data.bench_press_weight or ""), str(data.bench_press_reps or ""))
                    )
            conn.commit()
        return {"status": "success", "message": "Intake data updated"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/intake/{email}/update")
def update_intake_generic(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        cursor.execute(
            "UPDATE intake_forms SET last_updated=CURRENT_TIMESTAMP WHERE user_id=?",
            (user_row[0],)
        )
        conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/update-flags")
def update_intake_flags(email: str, data: dict):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        row = cursor.fetchone()
        if not row:
            return {"status": "error", "message": "User not found"}
        user_id = row[0]

        valid_columns = [
            "intake_form_completed", "address_completed", "measurements_completed",
            "genetics_completed", "strength2_completed", "strength1_completed",
            "strength_choice_completed", "equipment2_completed", "equipment3_completed",
            "equipment4_completed", "upload_video_completed", "occupation_completed",
            "activity_level_completed", "stress_level_completed", "sleep_completed",
            "caffeine_completed", "supplements_completed", "training_freq_completed",
            "training_time_completed", "goals_completed", "current_program_completed",
            "other_exercise_completed",
        ]
        updates, values = [], []
        for key, value in data.items():
            if key in valid_columns:
                updates.append(f"{key}=?")
                values.append(1 if value is True else 0)
        if updates:
            values.append(user_id)
            cursor.execute(
                f"UPDATE intake_forms SET {', '.join(updates)}, last_updated=CURRENT_TIMESTAMP WHERE user_id=?",
                values
            )
            conn.commit()
        conn.close()
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.get("/intake/{email}/address")
def get_address(email: str):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if not user_row:
            return {"status": "error", "message": "User not found"}
        cursor.execute(
            "SELECT house_number, street, city, postal_code, country FROM addresses WHERE user_id=?",
            (user_row[0],)
        )
        row = cursor.fetchone()
        conn.close()
        if row:
            return {"status": "success", "address": {
                "house_number": row[0], "street": row[1],
                "city": row[2], "postal_code": row[3], "country": row[4]
            }}
        return {"status": "empty", "message": "No address found"}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.put("/training_preferences/{email}")
def update_training_preferences(email: str, preferences: TrainingPreferencesUpdate):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]
        cursor.execute("INSERT OR IGNORE INTO training_preferences (user_id) VALUES (?)", (user_id,))
        updates, values = [], []
        for key, value in preferences.dict(exclude_unset=True).items():
            updates.append(f"{key}=?"); values.append(value)
        if updates:
            values.append(user_id)
            cursor.execute(
                f"UPDATE training_preferences SET {', '.join(updates)}, last_updated=CURRENT_TIMESTAMP WHERE user_id=?",
                values
            )
            conn.commit()
        conn.close()
        return {"message": "Preferences updated successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# =============================================================================
#   FILE UPLOAD ENDPOINTS
# =============================================================================

@app.post("/intake/{email}/upload-photo")
async def upload_body_photo(email: str, file: UploadFile = File(...)):
    try:
        UPLOAD_DIR = "uploaded_photos"
        if not os.path.exists(UPLOAD_DIR):
            os.makedirs(UPLOAD_DIR)
        file_path = os.path.join(UPLOAD_DIR, f"{email}_{int(time.time())}_{uuid.uuid4()}.jpg")
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        return {"status": "success", "file_path": file_path}
    except Exception as e:
        return {"status": "error", "message": str(e)}


@app.post("/intake/{email}/upload-video")
async def upload_video(email: str, file: UploadFile = File(...)):
    try:
        UPLOAD_DIR = "uploaded_videos"
        if not os.path.exists(UPLOAD_DIR):
            os.makedirs(UPLOAD_DIR)
        file_path = os.path.join(UPLOAD_DIR, f"{email}_{int(time.time())}_{uuid.uuid4()}.mp4")
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email.lower(),))
        user_row = cursor.fetchone()
        if user_row:
            cursor.execute(
                "UPDATE intake_forms SET upload_video_completed=1 WHERE user_id=?",
                (user_row[0],)
            )
            conn.commit()
        conn.close()
        return {"status": "success", "file_path": file_path}
    except Exception as e:
        return {"status": "error", "message": str(e)}


# =============================================================================
#   ENERGY SETTINGS ENDPOINTS
# =============================================================================

@app.post("/energy/save")
def save_user_energy_settings(settings: EnergySettingsModel):
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (settings.email.lower(),))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]
        cursor.execute("""
            INSERT INTO energy_settings
                (user_id, activity_level, thermic_effect, weight_duration, weight_freq,
                 cardio_weekly_mins, tee, lean_body_mass, training_expenditure,
                 training_day_tee, rest_day_tee)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
                activity_level=excluded.activity_level,
                thermic_effect=excluded.thermic_effect,
                weight_duration=excluded.weight_duration,
                weight_freq=excluded.weight_freq,
                cardio_weekly_mins=excluded.cardio_weekly_mins,
                tee=excluded.tee,
                lean_body_mass=excluded.lean_body_mass,
                training_expenditure=excluded.training_expenditure,
                training_day_tee=excluded.training_day_tee,
                rest_day_tee=excluded.rest_day_tee
        """, (user_id, settings.activity_level, settings.thermic_effect,
              settings.weight_duration, settings.weight_freq, settings.cardio_weekly_mins,
              settings.tee, settings.lean_body_mass, settings.training_expenditure,
              settings.training_day_tee, settings.rest_day_tee))
        conn.commit()
        return {"status": "success", "message": "Energy settings saved"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn: conn.close()


# =============================================================================
#   EXERCISE LIBRARY ENDPOINTS
# =============================================================================

@app.get("/exercises")
def get_exercises():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        try:
            cursor.execute("SELECT name, category, video_url, video_source FROM exercises")
        except Exception:
            cursor.execute('SELECT name, category, video_url, "External" as video_source FROM exercises')
        rows = cursor.fetchall()
        conn.close()
        return [{"name": r[0], "category": r[1], "video_url": r[2] or "", "video_source": r[3] or "External"} for r in rows]
    except Exception as e:
        print(f"❌ Get Exercises Error: {e}")
        return []


@app.post("/exercises")
def add_exercise_to_library(data: ExerciseModel):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        try: cursor.execute("ALTER TABLE exercises ADD COLUMN video_url TEXT")
        except Exception: pass
        try: cursor.execute("ALTER TABLE exercises ADD COLUMN video_source TEXT DEFAULT 'External'")
        except Exception: pass
        cursor.execute("""
            INSERT INTO exercises (name, category, video_url, video_source)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(name) DO UPDATE SET
                category=excluded.category,
                video_url=excluded.video_url,
                video_source=excluded.video_source
        """, (data.name, data.category, data.video_url, data.video_source))
        conn.commit()
        conn.close()
        return {"message": "Saved successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/exercises/{name}")
def delete_exercise(name: str):
    try:
        conn = get_db_connection()
        conn.execute("DELETE FROM exercises WHERE name=?", (name,))
        conn.commit()
        conn.close()
        return {"message": "Deleted"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# =============================================================================
#   CLIENT PROGRAMS & SESSIONS ENDPOINTS
# =============================================================================

@app.get("/clients/{client_id}/program")
def get_client_program(client_id: str):
    try:
        conn = get_db_connection()
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()

        try:
            cursor.execute(
                "SELECT weekly_sessions, daily_steps FROM client_targets WHERE client_id=?",
                (client_id,)
            )
            target_row = cursor.fetchone()
        except Exception:
            target_row = None

        targets = {
            "weekly_sessions": target_row["weekly_sessions"] if target_row else 5,
            "daily_steps": target_row["daily_steps"] if target_row else "8,000",
        }

        cursor.execute("SELECT id, name FROM sessions WHERE client_id=?", (client_id,))
        session_rows = cursor.fetchall()
        sessions_data = []
        for sess in session_rows:
            cursor.execute("""
                SELECT se.id, se.exercise_name, se.sets, se.reps, e.category as muscle
                FROM session_exercises se
                LEFT JOIN exercises e ON se.exercise_name = e.name
                WHERE se.session_id=?
            """, (sess["id"],))
            exercises = [
                {
                    "id": ex["id"], "exercise_name": ex["exercise_name"],
                    "sets": ex["sets"], "reps": ex["reps"],
                    "muscle": ex["muscle"] or "Other"
                }
                for ex in cursor.fetchall()
            ]
            sessions_data.append({"id": sess["id"], "name": sess["name"], "exercises": exercises})

        conn.close()
        return {"targets": targets, "sessions": sessions_data}
    except Exception as e:
        print(f"❌ Error fetching program: {e}")
        return {"targets": {"weekly_sessions": 5, "daily_steps": "8,000"}, "sessions": []}


@app.post("/sessions")
def create_session(data: SessionModel):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO sessions (client_id, name) VALUES (?, ?)",
            (data.client_id, data.name)
        )
        conn.commit()
        conn.close()
        return {"message": "Session created successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/sessions/exercise")
def add_exercise_to_session(data: SessionExerciseModel):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO session_exercises (session_id, exercise_name, sets, reps) VALUES (?, ?, ?, ?)",
            (data.session_id, data.exercise_name, data.sets, data.reps)
        )
        conn.commit()
        conn.close()
        return {"message": "Exercise added to session"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/clients/targets")
def update_targets(data: TargetModel):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            "SELECT client_id FROM client_targets WHERE client_id=?",
            (data.client_id.lower(),)
        )
        if cursor.fetchone():
            cursor.execute(
                "UPDATE client_targets SET weekly_sessions=?, daily_steps=? WHERE client_id=?",
                (data.weekly_sessions, data.daily_steps, data.client_id.lower())
            )
        else:
            cursor.execute(
                "INSERT INTO client_targets (client_id, weekly_sessions, daily_steps) VALUES (?, ?, ?)",
                (data.client_id.lower(), data.weekly_sessions, data.daily_steps)
            )
        conn.commit()
        conn.close()
        return {"message": "Targets updated"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/sessions/{session_id}")
def delete_session(session_id: int):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM session_exercises WHERE session_id=?", (session_id,))
        cursor.execute("DELETE FROM sessions WHERE id=?", (session_id,))
        conn.commit()
        conn.close()
        return {"message": "Session deleted"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/sessions/exercise/{exercise_id}")
def delete_session_exercise(exercise_id: int):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM session_exercises WHERE id=?", (exercise_id,))
        conn.commit()
        conn.close()
        return {"message": "Exercise deleted from session"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# =============================================================================
#   STEP LOGS ENDPOINTS
# =============================================================================

@app.get("/steps/{email}")
def get_steps(email: str, date: str):
    email = email.lower().strip()
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
        user_row = cursor.fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = user_row[0]
        cursor.execute(
            "SELECT steps FROM step_logs WHERE user_id = ? AND date = ?",
            (user_id, date)
        )
        row = cursor.fetchone()
        conn.close()
        return {"steps": row[0] if row else 0, "date": date}
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get Steps Error: {e}")
        return {"steps": 0, "date": date}


@app.post("/steps")
def log_steps(data: StepLogModel):
    email = data.client_id.lower().strip()
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
        user_row = cursor.fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = user_row[0]
        cursor.execute(
            """INSERT INTO step_logs (user_id, date, steps)
               VALUES (?, ?, ?)
               ON CONFLICT(user_id, date) DO UPDATE SET steps = excluded.steps""",
            (user_id, data.date, data.steps),
        )
        conn.commit()
        conn.close()
        return {"message": "Steps logged", "steps": data.steps, "date": data.date}
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Log Steps Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/steps/{email}/history")
def get_steps_history(email: str, limit: int = 30):
    email = email.lower().strip()
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
        user_row = cursor.fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = user_row[0]
        cursor.execute(
            "SELECT date, steps FROM step_logs WHERE user_id = ? ORDER BY date DESC LIMIT ?",
            (user_id, limit),
        )
        rows = cursor.fetchall()
        conn.close()
        return [{"date": r[0], "steps": r[1]} for r in rows]
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Steps History Error: {e}")
        return []


# =============================================================================
#   NUTRITION TRACKER ENDPOINTS
# =============================================================================

@app.get("/tracker/{email}")
def get_daily_tracker(email: str, date: str):
    email = email.lower().strip()
    try:
        conn   = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email=?", (email,))
        user_row = cursor.fetchone()
        if not user_row:
            return {"totals": {"macros": {"protein": 0, "fat": 0, "carbs": 0, "calories": 0, "fiber": 0}}, "food": []}
        user_id = user_row[0]

        # ✅ FIX: Added compliance, hunger_score, and meal_timing to the SELECT statement
        cursor.execute(
            """SELECT id, meal_type, food_name, calories, protein, carbs, fat, fiber, data_source,
                      compliance, hunger_score, meal_timing
               FROM food_logs WHERE user_id=? AND date=?""",
            (user_id, date)
        )
        rows = cursor.fetchall()

        totals = {"calories": 0, "protein": 0, "carbs": 0, "fat": 0, "fiber": 0}
        food_list = []
        for r in rows:
            totals["calories"] += r[3] or 0
            totals["protein"]  += r[4] or 0
            totals["carbs"]    += r[5] or 0
            totals["fat"]      += r[6] or 0
            totals["fiber"]    += r[7] or 0
            
            food_list.append({
                "id": r[0], "meal": r[1], "name": r[2],
                "calories": r[3], "protein": r[4], "carbs": r[5], "fat": r[6],
                "fiber": r[7] or 0, "data_source": r[8] or None,
                # ✅ FIX: Mapped the new database columns into the JSON response
                "compliance": r[9],
                "hunger_score": r[10],
                "meal_timing": r[11]
            })

        conn.close()
        return {"totals": {"macros": totals}, "food": food_list}
    except Exception as e:
        print(f"❌ Tracker Error: {e}")
        return {"totals": {"macros": {"protein": 0, "fat": 0, "carbs": 0, "calories": 0, "fiber": 0}}, "food": []}


@app.get("/foods/search")
def search_foods(q: str):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM food_items WHERE name LIKE ? LIMIT 20", (f"%{q}%",))
        rows = cursor.fetchall()
        conn.close()
        
        results = []
        for r in rows:
            # Safely check for fiber in case it's an older database row
            fiber_val = 0
            try: 
                fiber_val = r["fiber"]
            except Exception: 
                pass
                
            results.append({
                "id": r["id"], 
                "name": r["name"], 
                "calories": r["calories"],
                "protein": r["protein"], 
                "carbs": r["carbs"], 
                "fat": r["fat"],
                "fiber": fiber_val,
                "serving_size": r["serving_size"]
            })
        return results
    except Exception as e:
        return []


@app.post("/tracker/food")
def add_food_log(data: FoodLogModel):
    try:
        conn   = get_db_connection()
        cursor = conn.cursor()
        email_lookup = data.client_id.lower().strip()
        cursor.execute("SELECT user_id FROM users WHERE email=?", (email_lookup,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"User not found: {email_lookup}")
        user_id = row[0]
        cursor.execute(
            """INSERT INTO food_logs
               (user_id, date, meal_type, food_name, calories, protein, carbs, fat, fiber,
                compliance, hunger_score, meal_timing, data_source)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (user_id, data.date, data.meal_type, data.food_name,
             data.calories, data.protein, data.carbs, data.fat, data.fiber,
             data.compliance, data.hunger_score, data.meal_timing, data.data_source)
        )
        conn.commit()
        conn.close()
        return {"message": "Food logged successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")


@app.post("/tracker/activity")
def add_activity_log(data: ActivityLogModel):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email=?", (data.client_id.lower().strip(),))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        cursor.execute(
            "INSERT INTO activity_logs (user_id, date, activity_name, duration_minutes, calories_burned) VALUES (?, ?, ?, ?, ?)",
            (row[0], data.date, data.activity_name, data.duration_minutes, data.calories_burned)
        )
        conn.commit()
        conn.close()
        return {"message": "Activity logged successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/tracker/delete/{type}/{id}")
def delete_tracker_item(type: str, id: int):
    try:
        table = "food_logs" if type == "food" else "activity_logs"
        if table not in ["food_logs", "activity_logs"]:
            raise HTTPException(status_code=400, detail="Invalid type")
        conn = get_db_connection()
        conn.execute(f"DELETE FROM {table} WHERE id=?", (id,))
        conn.commit()
        conn.close()
        return {"message": "Deleted successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/food-logs/{email}")
def get_food_logs_by_date(email: str, date: str):
    try:
        email  = email.lower().strip()
        conn   = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email=?", (email,))
        user_row = cursor.fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail=f"User not found: {email}")
        cursor.execute(
            """SELECT id, date, meal_type, food_name, calories, protein, carbs, fat, fiber
               FROM food_logs WHERE user_id=? AND date=? ORDER BY id ASC""",
            (user_row[0], date)
        )
        rows = cursor.fetchall()
        conn.close()
        return [
            {"id": r[0], "date": r[1], "meal_type": r[2], "food_name": r[3],
             "calories": r[4], "protein": r[5], "carbs": r[6], "fat": r[7], "fiber": r[8] or 0}
            for r in rows
        ]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")


@app.get("/nutrition/check-today/{email}")
def check_today_nutrition(email: str):
    import datetime
    email   = email.lower().strip()
    today   = datetime.date.today().isoformat()
    conn    = None
    try:
        conn   = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email=?", (email,))
        user_row = cursor.fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = user_row[0]
        cursor.execute(
            "SELECT COUNT(*) FROM food_logs WHERE user_id=? AND date=?",
            (user_id, today)
        )
        count = cursor.fetchone()[0]
        return {"has_logs": count > 0, "should_notify": count == 0, "count": count, "date": today}
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ check-today error: {e}")
        return {"has_logs": False, "should_notify": False, "count": 0, "date": ""}
    finally:
        if conn:
            try: conn.close()
            except Exception: pass


# =============================================================================
#   NUTRITION TARGETS — Macro Calculation
# =============================================================================

def _compute_macro_targets(
    weight: float,
    training_day_tee: float,
    rest_day_tee: float,
    training_freq: int,
    energy_deficit: float = 0.8,
    psfm_mult: int = 12
) -> dict:
    rest_days    = 7 - training_freq
    daily_target = training_day_tee * energy_deficit

    rd_protein  = 1.6 * weight
    rd_calories = rd_protein * psfm_mult
    rd_fat      = max(0, ((rd_calories - (4 * rd_protein)) / 8.5) * 0.5)
    rd_carbs    = max(0, (rd_calories - (rd_protein * 4) - (rd_fat * 9)) / 4)

    td_protein       = rd_protein
    weekly_target    = daily_target * 7
    td_calories      = (weekly_target - (rd_calories * rest_days)) / training_freq if training_freq > 0 else daily_target
    thirty_pct_fat   = (daily_target * 0.3) / 9
    weekly_final_fat = thirty_pct_fat * 7
    td_fat  = max(0, (weekly_final_fat - (rd_fat * rest_days)) / training_freq) if training_freq > 3 else 1280 / 9
    td_carbs = max(0, (td_calories - (td_protein * 4) - (td_fat * 9)) / 4)

    avg_protein  = 1.8 * weight
    avg_fat      = thirty_pct_fat
    avg_calories = daily_target
    avg_carbs    = max(0, (avg_calories - (avg_protein * 4) - (avg_fat * 9)) / 4)

    def rnd(x): return round(x)

    return {
        "training": {"protein": rnd(td_protein), "fat": rnd(td_fat), "carbs": rnd(td_carbs), "calories": rnd(td_calories)},
        "rest":     {"protein": rnd(rd_protein), "fat": rnd(rd_fat), "carbs": rnd(rd_carbs), "calories": rnd(rd_calories)},
        "avg":      {"protein": rnd(avg_protein), "fat": rnd(avg_fat), "carbs": rnd(avg_carbs), "calories": rnd(avg_calories)},
        "training_freq":  training_freq,
        "rest_days":      rest_days,
        "weight_used":    weight,
        "energy_deficit": energy_deficit,
        "psfm_mult":      psfm_mult,
    }


@app.get("/nutrition/targets/{email}")
def get_nutrition_targets(email: str):
    import re
    from datetime import date as _date

    email = email.lower().strip()
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
        user_row = cursor.fetchone()
        if not user_row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = user_row[0]

        cursor.execute("SELECT weight FROM user_profile WHERE user_id = ?", (user_id,))
        profile_row = cursor.fetchone()
        weight = 70.0
        if profile_row and profile_row[0]:
            num = re.sub(r"[^0-9.]", "", str(profile_row[0]))
            if num:
                weight = float(num)

        cursor.execute(
            "SELECT tee, training_day_tee, rest_day_tee, weight_freq FROM energy_settings WHERE user_id = ?",
            (user_id,),
        )
        energy_row = cursor.fetchone()
        tee              = float(energy_row[0]) if energy_row and energy_row[0] else 2200.0
        training_day_tee = float(energy_row[1]) if energy_row and energy_row[1] else tee + 300
        rest_day_tee     = float(energy_row[2]) if energy_row and energy_row[2] else tee - 200
        training_freq    = int(energy_row[3])   if energy_row and energy_row[3] else 4

        conn.close()

        result      = _compute_macro_targets(weight, tee, rest_day_tee, training_freq)
        day_of_week = _date.today().weekday()
        is_training = day_of_week < training_freq
        day_type    = "training" if is_training else "rest"

        return {
            "today":          result["training"] if is_training else result["rest"],
            "day_type":       day_type,
            "training":       result["training"],
            "rest":           result["rest"],
            "avg":            result["avg"],
            "training_freq":  result["training_freq"],
            "rest_days":      result["rest_days"],
            "weight_used":    result["weight_used"],
            "energy_deficit": result["energy_deficit"],
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Nutrition Targets Error: {e}")
        _default = {"protein": 180, "fat": 70, "carbs": 220, "calories": 2200}
        return {
            "today": _default, "day_type": "unknown",
            "training": _default, "rest": _default,
            "training_freq": 4, "rest_days": 3,
            "weight_used": 70, "energy_deficit": 0.8,
        }
    finally:
        if conn:
            try: conn.close()
            except Exception: pass


# =============================================================================
#   MESSAGING ENDPOINTS
# =============================================================================

@app.post("/messages/send")
def send_message(data: DirectMessageModel):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        sender_name = data.sender_id
        if data.sender_id.lower() != "admin":
            cursor.execute(
                "SELECT full_name FROM users WHERE email = ?",
                (data.sender_id.lower(),)
            )
            row = cursor.fetchone()
            if row and row[0]:
                sender_name = row[0]

        cursor.execute(
            """INSERT INTO messages (sender_id, receiver_id, sender_name, content, is_urgent)
               VALUES (?, ?, ?, ?, ?)""",
            (data.sender_id, data.receiver_id, sender_name, data.content, 1 if data.is_urgent else 0),
        )
        conn.commit()
        conn.close()
        return {"status": "ok", "message": "Message saved to audit log"}
    except Exception as e:
        print(f"❌ Send Message Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/messages/all")
def get_all_channel_messages():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            """SELECT id, sender_id, receiver_id, sender_name, content, is_urgent, timestamp
               FROM messages WHERE receiver_id = 'all'
               ORDER BY timestamp ASC"""
        )
        rows = cursor.fetchall()
        conn.close()
        return [
            {
                "id":          r[0],
                "sender_id":   r[1],
                "receiver_id": r[2],
                "sender_name": r[3] or r[1],
                "content":     r[4],
                "is_urgent":   bool(r[5]),
                "timestamp":   r[6],
            }
            for r in rows
        ]
    except Exception as e:
        print(f"❌ Get Channel Messages Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/messages/dm")
def get_dm_thread(user_email: str):
    try:
        user_email = user_email.lower().strip()
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            """SELECT id, sender_id, receiver_id, sender_name, content, is_urgent, timestamp
               FROM messages
               WHERE (sender_id = ? AND receiver_id = 'admin')
                  OR (sender_id = 'admin' AND receiver_id = ?)
               ORDER BY timestamp ASC""",
            (user_email, user_email),
        )
        rows = cursor.fetchall()
        conn.close()
        return [
            {
                "id":          r[0],
                "sender_id":   r[1],
                "receiver_id": r[2],
                "sender_name": r[3] or r[1],
                "content":     r[4],
                "is_urgent":   bool(r[5]),
                "timestamp":   r[6],
            }
            for r in rows
        ]
    except Exception as e:
        print(f"❌ Get DM Thread Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/messages/users")
def get_dm_user_list():
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute(
            """SELECT DISTINCT
                CASE WHEN sender_id = 'admin' THEN receiver_id ELSE sender_id END AS user_email
               FROM messages
               WHERE receiver_id != 'all'
                 AND (sender_id = 'admin' OR receiver_id = 'admin')"""
        )
        emails = [r[0] for r in cursor.fetchall()]

        result = []
        for email in emails:
            cursor.execute(
                "SELECT full_name, email FROM users WHERE email = ?",
                (email.lower(),)
            )
            user_row = cursor.fetchone()
            result.append({
                "id":       email,
                "email":    email,
                "username": user_row[0] if user_row and user_row[0] else email,
            })

        conn.close()
        return result
    except Exception as e:
        print(f"❌ Get DM Users Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/slack/notify")
def notify_slack(data: SlackMessageModel):
    try:
        urgency_emoji = "🚨" if data.is_urgent else "🔔"
        message = (
            f"{urgency_emoji} *{'Urgent Alert' if data.is_urgent else 'Dashboard Alert'}*\n"
            f"*Client:* {data.client_email}\n"
            f"*Action:* {data.action}\n"
            f"_Reply via Slack DMs or the dashboard_"
        )
        send_slack_alert(message)

        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute(
            "SELECT full_name FROM users WHERE email = ?",
            (data.client_email.lower(),)
        )
        row = cursor.fetchone()
        sender_name = row[0] if row and row[0] else data.client_email

        cursor.execute(
            """INSERT INTO messages
               (sender_id, receiver_id, sender_name, content, is_urgent)
               VALUES (?, 'admin', ?, ?, ?)""",
            (data.client_email.lower(), sender_name, data.action, 1 if data.is_urgent else 0)
        )
        conn.commit()
        conn.close()

        return {"status": "success", "message": "Alert sent to Slack and logged"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# =============================================================================
#   NUTRITION TARGETS — Save, History, Active
# =============================================================================

@app.post("/nutrition/targets/save")
def save_nutrition_targets(data: NutritionTargetSaveModel):
    """
    Saves confirmed macro targets.
    Writes to TWO tables atomically:
      1. nutrition_targets_history  — append-only audit log (one row per save)
      2. active_nutrition_targets   — single row per client, upserted every save

    The active row is what the macro page loads on mount and what other pages
    (breakdown, tracker, mobile app) read to get the current confirmed macros.
    Both writes are in the same transaction so they are always in sync.
    """
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute(
            "SELECT user_id FROM users WHERE email = ?",
            (data.email.lower().strip(),)
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]

        # Shared tuple used for both inserts (same columns, same order)
        shared_values = (
            data.diet_type, data.training_freq, data.rest_days,
            data.energy_deficit, data.psfm_multiplier,
            data.training_calories, data.training_protein, data.training_fat, data.training_carbs,
            data.rest_calories, data.rest_protein, data.rest_fat, data.rest_carbs,
            data.avg_calories, data.avg_protein, data.avg_fat, data.avg_carbs,
            data.notes,
        )

        # 1. Append to history
        cursor.execute("""
            INSERT INTO nutrition_targets_history (
                user_id,
                diet_type, training_freq, rest_days,
                energy_deficit, psfm_multiplier,
                training_calories, training_protein, training_fat, training_carbs,
                rest_calories, rest_protein, rest_fat, rest_carbs,
                avg_calories, avg_protein, avg_fat, avg_carbs,
                notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (user_id, *shared_values))

        new_id = cursor.lastrowid

        # 2. Upsert active target — this is the row other pages read on load
        cursor.execute("""
            INSERT INTO active_nutrition_targets (
                user_id,
                diet_type, training_freq, rest_days,
                energy_deficit, psfm_multiplier,
                training_calories, training_protein, training_fat, training_carbs,
                rest_calories, rest_protein, rest_fat, rest_carbs,
                avg_calories, avg_protein, avg_fat, avg_carbs,
                notes, saved_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                diet_type           = excluded.diet_type,
                training_freq       = excluded.training_freq,
                rest_days           = excluded.rest_days,
                energy_deficit      = excluded.energy_deficit,
                psfm_multiplier     = excluded.psfm_multiplier,
                training_calories   = excluded.training_calories,
                training_protein    = excluded.training_protein,
                training_fat        = excluded.training_fat,
                training_carbs      = excluded.training_carbs,
                rest_calories       = excluded.rest_calories,
                rest_protein        = excluded.rest_protein,
                rest_fat            = excluded.rest_fat,
                rest_carbs          = excluded.rest_carbs,
                avg_calories        = excluded.avg_calories,
                avg_protein         = excluded.avg_protein,
                avg_fat             = excluded.avg_fat,
                avg_carbs           = excluded.avg_carbs,
                notes               = excluded.notes,
                saved_at            = CURRENT_TIMESTAMP
        """, (user_id, *shared_values))

        conn.commit()

        return {
            "status":  "success",
            "message": "Nutrition targets saved",
            "id":      new_id,
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Save Nutrition Targets Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn:
            conn.close()


@app.get("/nutrition/targets/active/{email}")
def get_active_nutrition_targets(email: str):
    """
    Returns the single currently-confirmed macro target for a client.

    Called by the macro page on every mount to restore the last confirmed
    targets so the table survives page navigation.

    Also usable by:
      - Breakdown page  → per-meal splits using confirmed macros
      - Tracker page    → show macro targets vs logged food
      - Mobile app      → display today's targets to the client

    Returns { has_targets: false } if no targets have been saved yet,
    so the frontend knows to fall back to its calculated defaults.
    """
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute(
            "SELECT user_id FROM users WHERE email = ?",
            (email.lower().strip(),)
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]

        cursor.execute("""
            SELECT
                diet_type, training_freq, rest_days, energy_deficit, psfm_multiplier,
                training_calories, training_protein, training_fat, training_carbs,
                rest_calories, rest_protein, rest_fat, rest_carbs,
                avg_calories, avg_protein, avg_fat, avg_carbs,
                notes, saved_at
            FROM active_nutrition_targets
            WHERE user_id = ?
        """, (user_id,))

        r = cursor.fetchone()

        if not r:
            # No confirmed targets yet — tell frontend to use calculated defaults
            return {
                "has_targets":    False,
                "training":       None,
                "rest":           None,
                "avg":            None,
                "diet_type":      None,
                "training_freq":  None,
                "rest_days":      None,
                "energy_deficit": None,
                "notes":          "",
                "saved_at":       None,
            }

        return {
            "has_targets":     True,
            "diet_type":       r[0],
            "training_freq":   r[1],
            "rest_days":       r[2],
            "energy_deficit":  r[3],
            "psfm_multiplier": r[4],
            "training": {
                "calories": r[5],  "protein": r[6],
                "fat":      r[7],  "carbs":   r[8],
            },
            "rest": {
                "calories": r[9],  "protein": r[10],
                "fat":      r[11], "carbs":   r[12],
            },
            "avg": {
                "calories": r[13], "protein": r[14],
                "fat":      r[15], "carbs":   r[16],
            },
            "notes":    r[17] or "",
            "saved_at": r[18],
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get Active Targets Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn:
            conn.close()


@app.get("/nutrition/targets/history/{email}")
def get_nutrition_targets_history(email: str, limit: int = 20):
    """Returns the macro target history for a client, most recent first."""
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute(
            "SELECT user_id FROM users WHERE email = ?",
            (email.lower().strip(),)
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]

        cursor.execute("""
            SELECT
                id,
                diet_type, training_freq, rest_days,
                energy_deficit, psfm_multiplier,
                training_calories, training_protein, training_fat, training_carbs,
                rest_calories, rest_protein, rest_fat, rest_carbs,
                avg_calories, avg_protein, avg_fat, avg_carbs,
                notes, saved_at
            FROM nutrition_targets_history
            WHERE user_id = ?
            ORDER BY saved_at DESC
            LIMIT ?
        """, (user_id, limit))

        rows = cursor.fetchall()
        return [
            {
                "id":                r[0],
                "diet_type":         r[1],
                "training_freq":     r[2],
                "rest_days":         r[3],
                "energy_deficit":    r[4],
                "psfm_multiplier":   r[5],
                "training_calories": r[6],
                "training_protein":  r[7],
                "training_fat":      r[8],
                "training_carbs":    r[9],
                "rest_calories":     r[10],
                "rest_protein":      r[11],
                "rest_fat":          r[12],
                "rest_carbs":        r[13],
                "avg_calories":      r[14],
                "avg_protein":       r[15],
                "avg_fat":           r[16],
                "avg_carbs":         r[17],
                "notes":             r[18] or "",
                "saved_at":          r[19],
            }
            for r in rows
        ]
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get Nutrition History Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn:
            conn.close()


@app.get("/nutrition/targets/latest/{email}")
def get_latest_nutrition_targets(email: str):
    """
    Returns only the most recently saved macro targets for a client.
    Useful for the mobile app to fetch the active targets without loading full history.
    Returns 404 if no targets have been saved yet.
    """
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute(
            "SELECT user_id FROM users WHERE email = ?",
            (email.lower().strip(),)
        )
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]

        cursor.execute("""
            SELECT
                diet_type, training_freq, rest_days, energy_deficit,
                training_calories, training_protein, training_fat, training_carbs,
                rest_calories, rest_protein, rest_fat, rest_carbs,
                avg_calories, avg_protein, avg_fat, avg_carbs,
                notes, saved_at
            FROM nutrition_targets_history
            WHERE user_id = ?
            ORDER BY saved_at DESC
            LIMIT 1
        """, (user_id,))

        r = cursor.fetchone()
        if not r:
            raise HTTPException(status_code=404, detail="No saved targets found for this user")

        return {
            "diet_type":     r[0],
            "training_freq": r[1],
            "rest_days":     r[2],
            "energy_deficit": r[3],
            "training": {
                "calories": r[4], "protein": r[5],
                "fat":      r[6], "carbs":   r[7]
            },
            "rest": {
                "calories": r[8],  "protein": r[9],
                "fat":      r[10], "carbs":   r[11]
            },
            "avg": {
                "calories": r[12], "protein": r[13],
                "fat":      r[14], "carbs":   r[15]
            },
            "notes":    r[16] or "",
            "saved_at": r[17],
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get Latest Targets Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn:
            conn.close()

@app.get("/wellness/{email}")
def get_wellness_log(email: str, date: str):
    email = email.lower().strip()
    conn  = None
    try:
        conn   = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]

        cursor.execute("""
            SELECT mood, stress, energy, sleep_quality,
                   sleep_duration, sleep_timing, notes, logged_at
            FROM wellness_logs
            WHERE user_id = ? AND date = ?
        """, (user_id, date))
        r = cursor.fetchone()

        if not r:
            return {
                "date": date, "has_log": False,
                "mood": None, "stress": None, "energy": None,
                "sleep_quality": None, "sleep_duration": None,
                "sleep_timing": None, "notes": ""
            }

        return {
            "date": date, "has_log": True,
            "mood":           r[0],
            "stress":         r[1],
            "energy":         r[2],
            "sleep_quality":  r[3],
            "sleep_duration": r[4],
            "sleep_timing":   r[5],
            "notes":          r[6] or "",
            "logged_at":      r[7],
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Get Wellness Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn: conn.close()


# ─── POST / upsert wellness log ───────────────────────────────────────────────
@app.post("/wellness/save")
def save_wellness_log(data: WellnessLogModel):
    conn = None
    try:
        conn   = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (data.email.lower().strip(),))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]

        cursor.execute("""
            INSERT INTO wellness_logs
                (user_id, date, mood, stress, energy, sleep_quality,
                 sleep_duration, sleep_timing, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id, date) DO UPDATE SET
                mood           = excluded.mood,
                stress         = excluded.stress,
                energy         = excluded.energy,
                sleep_quality  = excluded.sleep_quality,
                sleep_duration = excluded.sleep_duration,
                sleep_timing   = excluded.sleep_timing,
                notes          = excluded.notes,
                logged_at      = CURRENT_TIMESTAMP
        """, (
            user_id, data.date,
            data.mood, data.stress, data.energy, data.sleep_quality,
            data.sleep_duration, data.sleep_timing, data.notes
        ))
        conn.commit()
        return {"status": "success", "message": "Wellness log saved", "date": data.date}
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Save Wellness Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn: conn.close()


# ─── GET wellness history (last N days) ──────────────────────────────────────
@app.get("/wellness/{email}/history")
def get_wellness_history(email: str, limit: int = 30):
    email = email.lower().strip()
    conn  = None
    try:
        conn   = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]

        cursor.execute("""
            SELECT date, mood, stress, energy, sleep_quality,
                   sleep_duration, sleep_timing, notes
            FROM wellness_logs
            WHERE user_id = ?
            ORDER BY date DESC
            LIMIT ?
        """, (user_id, limit))
        rows = cursor.fetchall()

        return [
            {
                "date":           r[0],
                "mood":           r[1],
                "stress":         r[2],
                "energy":         r[3],
                "sleep_quality":  r[4],
                "sleep_duration": r[5],
                "sleep_timing":   r[6],
                "notes":          r[7] or "",
            }
            for r in rows
        ]
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Wellness History Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn: conn.close()

@app.post("/tracker/food/bulk")
def add_food_log_bulk(data: dict):
    try:
        conn   = get_db_connection()
        cursor = conn.cursor()
        email_lookup = str(data.get("client_id", "")).lower().strip()
        cursor.execute("SELECT user_id FROM users WHERE email=?", (email_lookup,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail=f"User not found: {email_lookup}")
        user_id     = row[0]
        date        = data.get("date")
        data_source = data.get("data_source")
        items       = data.get("items", [])

        # Delete all existing rows for this source+date in one shot
        if data_source in ('cronometer', 'survey'):
            cursor.execute(
                "DELETE FROM food_logs WHERE user_id=? AND date=? AND data_source=?",
                (user_id, date, data_source)
            )

        # Insert all items
        for item in items:
            cursor.execute(
                """INSERT INTO food_logs
                   (user_id, date, meal_type, food_name, calories, protein,
                    carbs, fat, fiber, compliance, hunger_score, meal_timing, data_source)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (user_id, date,
                 item.get("meal_type"), item.get("food_name"),
                 item.get("calories", 0), item.get("protein", 0),
                 item.get("carbs", 0),   item.get("fat", 0),
                 item.get("fiber", 0),   item.get("compliance"),
                 item.get("hunger_score"), item.get("meal_timing"),
                 data_source)
            )

        conn.commit()
        conn.close()
        return {"message": f"Saved {len(items)} items", "count": len(items)}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/weight-logs")
def log_weight(data: WeightLogModel):
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (data.email.lower().strip(),))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]

        # Ensure table exists
        cursor.execute('''CREATE TABLE IF NOT EXISTS weight_logs (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id    TEXT NOT NULL,
            date       TEXT NOT NULL,
            weight     REAL NOT NULL,
            logged_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, date),
            FOREIGN KEY(user_id) REFERENCES users(user_id)
        )''')

        cursor.execute("""
            INSERT INTO weight_logs (user_id, date, weight)
            VALUES (?, ?, ?)
            ON CONFLICT(user_id, date) DO UPDATE SET
                weight    = excluded.weight,
                logged_at = CURRENT_TIMESTAMP
        """, (user_id, data.date, data.weight))
        conn.commit()
        return {"status": "success", "date": data.date, "weight": data.weight}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn: conn.close()


@app.get("/weight-logs/{email}/history")
def get_weight_history(email: str, limit: int = 30):
    email = email.lower().strip()
    conn  = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]

        # Ensure table exists (in case no weight logged yet)
        cursor.execute('''CREATE TABLE IF NOT EXISTS weight_logs (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id    TEXT NOT NULL,
            date       TEXT NOT NULL,
            weight     REAL NOT NULL,
            logged_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(user_id, date),
            FOREIGN KEY(user_id) REFERENCES users(user_id)
        )''')

        cursor.execute("""
            SELECT date, weight FROM weight_logs
            WHERE user_id = ?
            ORDER BY date DESC
            LIMIT ?
        """, (user_id, limit))
        rows = cursor.fetchall()
        return [{"date": r[0], "weight": r[1]} for r in rows]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn: conn.close()


# =============================================================================
#   NUTRITION SUMMARY — bulk daily totals for performance report
# =============================================================================

@app.get("/nutrition/summary/{email}")
def get_nutrition_summary(email: str, days: int = 14):
    """
    Returns daily calorie + macro totals for the last N days in a single call.
    Used by the dashboard performance report to avoid N separate API calls.
    Also returns the client's calorie target so the frontend can compute hit/miss.
    """
    import datetime
    email = email.lower().strip()
    conn  = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT user_id FROM users WHERE email = ?", (email,))
        row = cursor.fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        user_id = row[0]

        # Date range
        today     = datetime.date.today()
        start     = today - datetime.timedelta(days=days - 1)
        start_str = start.isoformat()
        today_str = today.isoformat()

        # Sum food_logs per day
        cursor.execute("""
            SELECT date,
                   SUM(calories) AS total_calories,
                   SUM(protein)  AS total_protein,
                   SUM(fat)      AS total_fat,
                   SUM(carbs)    AS total_carbs,
                   SUM(fiber)    AS total_fiber
            FROM food_logs
            WHERE user_id = ? AND date >= ? AND date <= ?
            GROUP BY date
            ORDER BY date ASC
        """, (user_id, start_str, today_str))
        rows = cursor.fetchall()

        # Build a dict keyed by date for easy lookup
        logged = {r[0]: {
            "calories": r[1] or 0,
            "protein":  r[2] or 0,
            "fat":      r[3] or 0,
            "carbs":    r[4] or 0,
            "fiber":    r[5] or 0,
        } for r in rows}

        # Get calorie target from active_nutrition_targets
        calorie_target = None
        cursor.execute("""
            SELECT training_calories, rest_calories
            FROM active_nutrition_targets WHERE user_id = ?
        """, (user_id,))
        target_row = cursor.fetchone()
        if target_row:
            # Use average of training + rest as a simple daily target
            calorie_target = round((target_row[0] + target_row[1]) / 2)

        # Fall back to calculated TEE if no saved targets
        if not calorie_target:
            cursor.execute("SELECT tee FROM energy_settings WHERE user_id = ?", (user_id,))
            tee_row = cursor.fetchone()
            if tee_row and tee_row[0]:
                calorie_target = int(tee_row[0] * 0.8)  # apply 0.8 deficit

        if not calorie_target:
            calorie_target = 2000  # absolute fallback

        # Build full date range — fill missing days with zeros
        result = []
        for i in range(days):
            d     = (start + datetime.timedelta(days=i)).isoformat()
            entry = logged.get(d)
            result.append({
                "date":     d,
                "logged":   entry is not None,
                "calories": entry["calories"] if entry else 0,
                "protein":  entry["protein"]  if entry else 0,
                "fat":      entry["fat"]       if entry else 0,
                "carbs":    entry["carbs"]     if entry else 0,
                "fiber":    entry["fiber"]     if entry else 0,
            })

        return {
            "days":           days,
            "start":          start_str,
            "end":            today_str,
            "calorie_target": calorie_target,
            "daily":          result,
        }
    except HTTPException:
        raise
    except Exception as e:
        print(f"❌ Nutrition Summary Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if conn: conn.close()

