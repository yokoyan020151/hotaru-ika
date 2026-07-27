import os 
from dotenv import load_dotenv 
from sqlalchemy import create_engine,text 
from sqlalchemy.orm import sessionmaker,declarative_base 

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise ValueError("DATABASE_URL が未設定です。backend/.env を確認してください")

connect_args = {"ssl": {"ssl_mode": "REQUIRED"}} if DATABASE_URL.startswith("mysql") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


