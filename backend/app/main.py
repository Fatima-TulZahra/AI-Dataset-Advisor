
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import session, datasets, profiling, cleaning, auth, advisor

from app.routers import recommendations, admin, support

from app.config import FRONTEND_ORIGIN

app = FastAPI(title="AI Dataset Advisor")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(session.router, prefix="/api")
app.include_router(auth.router, prefix="/api")
app.include_router(datasets.router, prefix="/api")
app.include_router(profiling.router, prefix="/api")
app.include_router(cleaning.router, prefix="/api")
app.include_router(advisor.router, prefix="/api")

app.include_router(recommendations.router, prefix="/api")
app.include_router(admin.router, prefix="/api")


@app.get("/api/health")
def health():
    return {"status": "ok"}

app.include_router(support.router, prefix="/api")
