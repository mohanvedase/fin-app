import sqlite3
import os

# 1. Force absolute path to ensure we read the ACTUAL file your server uses
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_FILE = os.path.join(BASE_DIR, "sql_app.db")

print(f"📂 Inspecting Database at: {DB_FILE}\n")

if not os.path.exists(DB_FILE):
    print("❌ ERROR: Database file not found at this path!")
    exit()

try:
    conn = sqlite3.connect(DB_FILE)
    cursor = conn.cursor()

    # Get a list of all tables
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
    tables = cursor.fetchall()

    if not tables:
        print("⚠️  Database is empty (no tables found).")
    
    for table in tables:
        table_name = table[0]
        print(f"=== TABLE: {table_name} ===")
        
        # Get column details for this table
        cursor.execute(f"PRAGMA table_info({table_name})")
        columns = cursor.fetchall()
        
        # Print columns in a readable format
        # Format: (id, name, type, notnull, default_value, pk)
        print(f"{'Column Name':<25} {'Type':<10} {'Nullable':<10} {'Default'}")
        print("-" * 60)
        
        for col in columns:
            name = col[1]
            dtype = col[2]
            nullable = "YES" if col[3] == 0 else "NO"
            default = col[4] if col[4] is not None else "None"
            print(f"{name:<25} {dtype:<10} {nullable:<10} {default}")
        
        print("\n")

    conn.close()

except Exception as e:
    print(f"🔥 Error reading database: {e}")