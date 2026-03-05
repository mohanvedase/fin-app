import sqlite3

# Point this to your database file
DB_FILE = r"backend\app\sql_app.db"

# Put Karan's EXACT email address here
KARAN_EMAIL = "karan@gmail.com" 

def clean_database():
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()

    # 1. Get Karan's exact user_id
    cursor.execute("SELECT user_id, email FROM users WHERE email LIKE ?", (f"%{KARAN_EMAIL}%",))
    row = cursor.fetchone()
    
    if not row:
        print(f"❌ Could not find any user matching email: {KARAN_EMAIL}")
        return
        
    karan_id, exact_email = row
    print(f"✅ Found Karan: ID={karan_id}, Email={exact_email}")

    # 2. Tables that use 'user_id'
    user_id_tables = [
        "intake_forms", "user_profile", "addresses", "lifestyle_health",
        "training_preferences", "body_measurements", "gym_equipment",
        "cardio_equipment", "strength_measurements", "dumbbell_info",
        "step_logs", "weight_logs", "circumference_logs", "energy_settings",
        "food_logs", "activity_logs", "wellness_logs", "active_nutrition_targets",
        "nutrition_targets_history", "food_items"
    ]

    for table in user_id_tables:
        cursor.execute(f"DELETE FROM {table} WHERE user_id != ? AND user_id IS NOT NULL", (karan_id,))
        print(f"Cleaned {table}...")

    # 3. Tables that use 'client_id'
    client_id_tables = ["client_targets", "sessions", "workout_sessions"]
    for table in client_id_tables:
        cursor.execute(f"DELETE FROM {table} WHERE client_id != ?", (karan_id,))
        print(f"Cleaned {table}...")

    # 4. Clean Messages (Your messages table uses emails for sender/receiver)
    cursor.execute("""
        DELETE FROM messages 
        WHERE sender_id NOT IN (?, 'admin', 'system') 
          AND receiver_id NOT IN (?, 'admin', 'all')
    """, (exact_email, exact_email))
    print("Cleaned messages...")

    # 5. Finally, delete the other users from the main table
    cursor.execute("DELETE FROM users WHERE user_id != ?", (karan_id,))
    print("Cleaned users table...")

    # Execute changes and cleanup
    conn.commit()
    # VACUUM cleans up the empty space in the SQLite file to shrink the file size back down
    conn.execute("VACUUM") 
    conn.close()
    
    print("\n🎉 Database successfully cleaned! Only Karan remains.")

if __name__ == "__main__":
    clean_database()