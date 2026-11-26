import json
import re
import fitz
import networkx as nx
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy import Column, Integer, String, Text, create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

DATABASE_URL = "sqlite:///./careergraph.db"
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class UserProfileRecord(Base):
    __tablename__ = "user_profiles"

    id = Column(Integer, primary_key=True, index=True)
    target_role = Column(String, default="Data Scientist")
    skills_json = Column(Text, default='["Python", "Machine Learning", "Pandas", "NumPy", "SQL", "Git"]')
    completed_skills_json = Column(Text, default="[]")
    last_resume_filename = Column(String, default="")


Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_or_create_profile(db: Session) -> UserProfileRecord:
    profile = db.query(UserProfileRecord).filter(UserProfileRecord.id == 1).first()
    if not profile:
        profile = UserProfileRecord(id=1)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


app = FastAPI(title="CareerGraph AI API", version="0.4.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://careergraph-ai-kappa.vercel.app",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

SKILL_ALIASES: dict[str, list[str]] = {
    "Python": [r"\bpython\b", r"\bpy\b"],
    "Machine Learning": [r"\bmachine learning\b", r"\bml\b"],
    "Deep Learning": [r"\bdeep learning\b", r"\bdl\b", r"\bneural network\b"],
    "Scikit-learn": [r"\bscikit-learn\b", r"\bsklearn\b"],
    "Pandas": [r"\bpandas\b"],
    "NumPy": [r"\bnumpy\b"],
    "SQL": [r"\bsql\b", r"\bpostgresql\b", r"\bmysql\b"],
    "JavaScript": [r"\bjavascript\b", r"\bjs\b"],
    "TypeScript": [r"\btypescript\b", r"\bts\b"],
    "React": [r"\breact\b", r"\breact\.js\b"],
    "FastAPI": [r"\bfastapi\b"],
    "Docker": [r"\bdocker\b"],
    "AWS": [r"\baws\b", r"\bamazon web services\b"],
    "Git": [r"\bgit\b", r"\bgithub\b"],
}

CAREER_ROLES: dict[str, list[str]] = {
    "Data Scientist": ["Python", "Pandas", "NumPy", "SQL", "Machine Learning", "Scikit-learn", "Deep Learning"],
    "Data Analyst": ["Python", "SQL", "Pandas", "NumPy", "Git"],
    "AI/ML Engineer": ["Python", "Machine Learning", "Deep Learning", "Scikit-learn", "Docker", "AWS"],
    "Data Engineer": ["Python", "SQL", "Pandas", "Docker", "AWS", "Git"],
    "Software Engineer": ["Python", "JavaScript", "TypeScript", "React", "FastAPI", "Git", "Docker"],
}

ROLE_DESCRIPTIONS: dict[str, str] = {
    "Data Scientist": "statistical modeling predictive analytics machine learning deep learning python pandas numpy sql scikit-learn",
    "Data Analyst": "data cleaning exploratory analysis business intelligence reporting dashboards python sql pandas numpy git",
    "AI/ML Engineer": "production machine learning neural networks deep learning model deployment apis python scikit-learn docker aws",
    "Data Engineer": "etl data pipelines warehousing big data cloud infrastructure python sql pandas docker aws git",
    "Software Engineer": "full stack web development backend apis frontend interfaces version control python javascript typescript react fastapi git docker",
}

SKILL_PREREQUISITES: dict[str, list[str]] = {
    "Python": [], "SQL": [], "Git": [], "JavaScript": [],
    "Pandas": ["Python"], "NumPy": ["Python"],
    "Scikit-learn": ["Python", "NumPy", "Pandas"],
    "Machine Learning": ["Python", "Scikit-learn"],
    "Deep Learning": ["Python", "Machine Learning"],
    "TypeScript": ["JavaScript"], "React": ["JavaScript"],
    "FastAPI": ["Python"], "Docker": ["Git"], "AWS": ["Docker"],
}

SKILL_GUIDANCE: dict[str, dict[str, str]] = {
    "Python": {"weeks": "2 weeks", "project": "CLI Expense & Task Tracker with clean functions and file handling"},
    "SQL": {"weeks": "2 weeks", "project": "Sales & Orders Analytics Database with joins, CTEs, and aggregations"},
    "Git": {"weeks": "1 week", "project": "Version-controlled multi-branch repository on GitHub with README"},
    "Pandas": {"weeks": "2 weeks", "project": "Data Cleaning & Exploratory Data Analysis notebook on a CSV dataset"},
    "NumPy": {"weeks": "1-2 weeks", "project": "Numerical array operations, matrix math, and vectorized data processing"},
    "Scikit-learn": {"weeks": "2-3 weeks", "project": "Classification & Regression baseline pipeline with train/test evaluation"},
    "Machine Learning": {"weeks": "3-4 weeks", "project": "End-to-end ML prediction model with feature engineering and error analysis"},
    "Deep Learning": {"weeks": "4 weeks", "project": "Neural network image or text classifier with validation metrics"},
    "JavaScript": {"weeks": "2-3 weeks", "project": "Interactive browser app using DOM events, arrays, and async/await APIs"},
    "TypeScript": {"weeks": "1-2 weeks", "project": "Type-safe frontend components and API response interfaces"},
    "React": {"weeks": "3 weeks", "project": "Multi-view dashboard UI with state management and API integration"},
    "FastAPI": {"weeks": "2 weeks", "project": "REST API service with Pydantic validation and interactive /docs"},
    "Docker": {"weeks": "2 weeks", "project": "Containerized backend and frontend services using Dockerfile"},
    "AWS": {"weeks": "2-3 weeks", "project": "Cloud deployment of a containerized API with environment configuration"},
}


def build_skill_graph() -> nx.DiGraph:
    graph = nx.DiGraph()
    for skill, prereqs in SKILL_PREREQUISITES.items():
        graph.add_node(skill)
        for prereq in prereqs:
            graph.add_edge(prereq, skill)
    return graph


SKILL_GRAPH = build_skill_graph()


class ResumeTextRequest(BaseModel):
    text: str


class CareerMatchRequest(BaseModel):
    skills: list[str]


class RoadmapRequest(BaseModel):
    current_skills: list[str]
    target_role: str


class CopilotRequest(BaseModel):
    question: str
    current_skills: list[str]
    target_role: str = "Data Scientist"


class ProfileStateUpdate(BaseModel):
    target_role: str
    skills: list[str]
    completed_skills: list[str]


def extract_normalized_skills(raw_text: str) -> list[str]:
    cleaned_text = re.sub(r"\s+", " ", raw_text).lower().strip()
    extracted_skills: list[str] = []
    for canonical_skill, patterns in SKILL_ALIASES.items():
        for pattern in patterns:
            if re.search(pattern, cleaned_text):
                extracted_skills.append(canonical_skill)
                break
    return extracted_skills


def order_skills_by_prerequisites(target_skills: list[str], owned_skills: set[str]) -> list[str]:
    needed_nodes: set[str] = set()
    for skill in target_skills:
        if skill not in owned_skills and skill in SKILL_GRAPH:
            needed_nodes.add(skill)
            for ancestor in nx.ancestors(SKILL_GRAPH, skill):
                if ancestor not in owned_skills:
                    needed_nodes.add(ancestor)
    subgraph = SKILL_GRAPH.subgraph(needed_nodes)
    return list(nx.topological_sort(subgraph))


@app.get("/")
def root():
    return {
        "project": "CareerGraph AI",
        "status": "running",
        "engine": "NetworkX DAG + Scikit-learn TF-IDF + SQLite Persistence",
    }


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "careergraph-backend-db"}


@app.get("/api/state")
def get_profile_state(db: Session = Depends(get_db)):
    profile = get_or_create_profile(db)
    return {
        "target_role": profile.target_role,
        "skills": json.loads(profile.skills_json or "[]"),
        "completed_skills": json.loads(profile.completed_skills_json or "[]"),
        "last_resume_filename": profile.last_resume_filename or "",
    }


@app.post("/api/state")
def save_profile_state(payload: ProfileStateUpdate, db: Session = Depends(get_db)):
    profile = get_or_create_profile(db)
    profile.target_role = payload.target_role
    profile.skills_json = json.dumps(payload.skills)
    profile.completed_skills_json = json.dumps(payload.completed_skills)
    db.commit()
    db.refresh(profile)
    return {"saved": True, "target_role": profile.target_role}


@app.post("/api/analyze-resume")
def analyze_resume(payload: ResumeTextRequest, db: Session = Depends(get_db)):
    extracted_skills = extract_normalized_skills(payload.text)
    profile = get_or_create_profile(db)
    profile.skills_json = json.dumps(extracted_skills)
    db.commit()
    return {"total_skills": len(extracted_skills), "normalized_skills": extracted_skills}


@app.post("/api/upload-resume-pdf")
async def upload_resume_pdf(file: UploadFile = File(...), db: Session = Depends(get_db)):
    filename = (file.filename or "").lower()
    if not filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only .pdf files are supported.")
    pdf_bytes = await file.read()
    if not pdf_bytes:
        raise HTTPException(status_code=400, detail="Uploaded PDF file is empty.")
    try:
        text_parts: list[str] = []
        with fitz.open(stream=pdf_bytes, filetype="pdf") as doc:
            for page in doc:
                text_parts.append(page.get_text("text"))
        full_text = "\n".join(text_parts)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read PDF file: {exc}") from exc
    extracted_skills = extract_normalized_skills(full_text)
    profile = get_or_create_profile(db)
    profile.skills_json = json.dumps(extracted_skills)
    profile.last_resume_filename = file.filename or ""
    db.commit()
    return {
        "filename": file.filename,
        "extracted_characters": len(full_text),
        "total_skills": len(extracted_skills),
        "normalized_skills": extracted_skills,
    }


@app.post("/api/match-careers")
def match_careers(payload: CareerMatchRequest):
    user_skill_set = set(payload.skills)
    user_doc = " ".join(s.lower() for s in payload.skills) if payload.skills else ""
    role_names = list(CAREER_ROLES.keys())
    corpus = [user_doc] + [f"{' '.join(s.lower() for s in CAREER_ROLES[r])} {ROLE_DESCRIPTIONS[r]}" for r in role_names]
    if user_doc.strip():
        vectorizer = TfidfVectorizer()
        tfidf_matrix = vectorizer.fit_transform(corpus)
        similarities = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:]).flatten()
    else:
        similarities = [0.0] * len(role_names)
    results = []
    for idx, role_name in enumerate(role_names):
        required_skills = CAREER_ROLES[role_name]
        matched = [s for s in required_skills if s in user_skill_set]
        missing = [s for s in required_skills if s not in user_skill_set]
        coverage = (len(matched) / len(required_skills)) if required_skills else 0.0
        semantic = float(similarities[idx])
        hybrid_score = round((0.7 * coverage + 0.3 * semantic) * 100)
        results.append({
            "role": role_name,
            "match_score": hybrid_score,
            "matched_skills": matched,
            "missing_skills": missing,
        })
    results.sort(key=lambda item: item["match_score"], reverse=True)
    return {"matches": results}


@app.post("/api/roadmap")
def generate_roadmap(payload: RoadmapRequest):
    required = CAREER_ROLES.get(payload.target_role, CAREER_ROLES["Data Scientist"])
    owned = set(payload.current_skills)
    missing = [s for s in required if s not in owned]
    learning_order = order_skills_by_prerequisites(missing, owned)
    steps = []
    for idx, skill in enumerate(learning_order, start=1):
        prereqs_needed = [p for p in SKILL_PREREQUISITES.get(skill, []) if p not in owned]
        guidance = SKILL_GUIDANCE.get(skill, {"weeks": "2 weeks", "project": f"Hands-on mini project applying {skill}"})
        steps.append({
            "step": idx,
            "skill": skill,
            "prerequisites_to_cover": prereqs_needed,
            "estimated_duration": guidance["weeks"],
            "suggested_project": guidance["project"],
        })
    return {"target_role": payload.target_role, "already_have": [s for s in required if s in owned], "total_steps": len(steps), "steps": steps}


@app.post("/api/copilot")
def career_copilot(payload: CopilotRequest):
    q = payload.question.lower()
    owned = set(payload.current_skills)
    required = CAREER_ROLES.get(payload.target_role, CAREER_ROLES["Data Scientist"])
    missing = [s for s in required if s not in owned]
    ordered_missing = order_skills_by_prerequisites(missing, owned)
    if "compare" in q or ("data analyst" in q and "data scientist" in q):
        answer = "Data Analyst focuses more on SQL, data cleaning, exploratory analysis, and reporting/dashboards, whereas Data Scientist builds statistical and Machine Learning/Deep Learning models to predict outcomes."
    elif "project" in q:
        next_skills = ordered_missing[:3] if ordered_missing else required[:2]
        proj_list = [f"{s}: {SKILL_GUIDANCE.get(s, {}).get('project', 'Build a practical project')}" for s in next_skills]
        answer = "Suggested hands-on projects based on your profile: " + " | ".join(proj_list)
    elif "first" in q or "learn" in q or "missing" in q:
        if ordered_missing:
            answer = f"For {payload.target_role}, you are missing: {', '.join(missing)}. Based on our NetworkX prerequisite graph, start first with '{ordered_missing[0]}'."
        else:
            answer = f"You already cover the core skills listed for {payload.target_role}! Focus on building end-to-end projects and practicing real-world problem solving."
    else:
        next_part = f"For {payload.target_role}, your next priority skill is '{ordered_missing[0]}'." if ordered_missing else f"You already have the core skills for {payload.target_role}."
        answer = f"You currently have {len(payload.current_skills)} active skills ({', '.join(payload.current_skills) or 'None'}). {next_part} Ask me what to learn first, which projects to build, or to compare Data Analyst vs Data Scientist."
    return {"answer": answer, "grounded_on_skills": payload.current_skills, "target_role": payload.target_role}
