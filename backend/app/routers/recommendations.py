# Database implement
import json
import io
import joblib

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

from pathlib import Path
import sys
from pydantic import BaseModel
import pandas as pd

# Locate the existing ml folder and its trained meta-models.
PROJECT_ROOT = Path(__file__).resolve().parents[3]
ML_DIR = PROJECT_ROOT / "ml"

if str(ML_DIR) not in sys.path:
    sys.path.insert(0, str(ML_DIR))

import meta_model
from app.services.meta_features import extract_meta_features

from app.dependencies import get_current_session

from app.routers.cleaning import (
    get_dataset_storage_path,
    get_dataset_original_filename,
    read_dataset_file
)

from app.services import supabase_storage_service

from sklearn.dummy import DummyClassifier, DummyRegressor


router = APIRouter()


@router.get("/datasets/{dataset_id}/models/info")
def get_model_dataset_info(
    dataset_id: str,
    session_id: str = Depends(get_current_session)
):
    storage_path = get_dataset_storage_path(session_id, dataset_id)

    try:
        df = read_dataset_file(storage_path, "cleaned.csv")

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Could not read cleaned dataset: {str(exc)}"
        ) from exc

    return {
        "dataset_id": dataset_id,
        "filename": "cleaned.csv",
        "rows": int(df.shape[0]),
        "columns_count": int(df.shape[1]),
        "columns": [
            {
                "name": str(column),
                "dtype": str(df[column].dtype),
                "unique_values": int(df[column].nunique(dropna=True))
            }
            for column in df.columns
        ]
    }


class RecommendationRequest(BaseModel):
    target_column: str
    task: str


class TrainingRequest(BaseModel):
    target_column: str
    task: str
    algorithms: list[str]


@router.post("/datasets/{dataset_id}/models/recommend")
def recommend_models(
    dataset_id: str,
    request: RecommendationRequest,
    session_id: str = Depends(get_current_session)
):

    storage_path = get_dataset_storage_path(session_id, dataset_id)

    if request.task not in ("classification", "regression"):
        raise HTTPException(
            status_code=400,
            detail="Invalid task type."
        )

    try:
        df = read_dataset_file(storage_path, "cleaned.csv")

        if request.target_column not in df.columns:
            raise HTTPException(
                status_code=400,
                detail="Selected target column not found."
            )

        # Separate target (y) from input features (X).
        df = df.dropna(subset=[request.target_column]).copy()
        y = df[request.target_column]
        X = df.drop(columns=[request.target_column])

        if X.empty:
            raise HTTPException(
                status_code=400,
                detail="Dataset must have at least one feature column."
            )

        if request.task == "classification":
            y = y.astype(str)

            if y.nunique() < 2:
                raise HTTPException(
                    status_code=400,
                    detail="Classification requires at least two target classes."
                )

            bundle_path = (
                PROJECT_ROOT / "backend" / "artifacts" / "meta_model_clf.joblib"
            )

        else:
            y = pd.to_numeric(y, errors="coerce")
            valid = y.notna()
            X = X.loc[valid]
            y = y.loc[valid]

            if len(y) < 5 or y.nunique() < 2:
                raise HTTPException(
                    status_code=400,
                    detail="Regression requires enough valid numeric target values."
                )

            bundle_path = (
                PROJECT_ROOT / "backend" / "artifacts" / "meta_model_reg.joblib"
            )

        if not bundle_path.is_file():
            raise HTTPException(
                status_code=500,
                detail="Trained meta-model bundle not found."
            )

        features = extract_meta_features(X, y, request.task)
        bundle = meta_model.load_bundle(bundle_path)
        recommendations = meta_model.recommend(bundle, features, k=3)

        return {
            "task": request.task,
            "target_column": request.target_column,
            "rows_used": int(len(y)),
            "recommendations": recommendations
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Recommendation failed: {str(exc)}"
        ) from exc


@router.post("/datasets/{dataset_id}/models/train")
def train_recommended_models(
    dataset_id: str,
    request: TrainingRequest,
    session_id: str = Depends(get_current_session)
):

    storage_path = get_dataset_storage_path(session_id, dataset_id)

    if request.task not in ("classification", "regression"):
        raise HTTPException(
            status_code=400,
            detail="Invalid task type."
        )

    if not request.algorithms:
        raise HTTPException(
            status_code=400,
            detail="Generate recommendations first."
        )

    try:
        import experiments
        from sklearn.base import clone

        df = read_dataset_file(storage_path, "cleaned.csv")

        if request.target_column not in df.columns:
            raise HTTPException(
                status_code=400,
                detail="Selected target column not found."
            )

        df = df.dropna(subset=[request.target_column]).copy()
        y = df[request.target_column]
        X = df.drop(columns=[request.target_column])

        if X.empty:
            raise HTTPException(
                status_code=400,
                detail="Dataset has no feature columns."
            )

        if request.task == "classification":
            y = y.astype(str)

            if y.nunique() < 2:
                raise HTTPException(
                    status_code=400,
                    detail="Classification requires at least two classes."
                )

            min_class_count = int(y.value_counts().min())

            if min_class_count < 2:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        "Each class needs at least 2 rows for "
                        "cross-validation. Please use another target "
                        "column or combine very rare classes."
                    )
                )

            algorithm_map = experiments.ALGOS_CLF
            baseline = DummyClassifier(strategy="prior")
            primary_metric = "f1"

        else:
            y = pd.to_numeric(y, errors="coerce")
            valid = y.notna()
            X = X.loc[valid].copy()
            y = y.loc[valid].copy()

            if len(y) < 4 or y.nunique() < 2:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        "Regression requires at least 4 valid numeric rows "
                        "and at least 2 different target values."
                    )
                )

            algorithm_map = experiments.ALGOS_REG
            baseline = DummyRegressor(strategy="mean")
            primary_metric = "r2"

        X = X.reset_index(drop=True)
        y = y.reset_index(drop=True)

        unknown = [
            name for name in request.algorithms
            if name not in algorithm_map
        ]

        if unknown:
            raise HTTPException(
                status_code=400,
                detail=f"Unknown algorithm(s): {', '.join(unknown)}"
            )

        # Prepare features using the project's existing preprocessing helper.
        X, num, cat = experiments.prepare_X(X)

        results = []

        # Evaluate only the recommended algorithms.
        selected_algorithms = list(dict.fromkeys(request.algorithms))[:3]

        for name in selected_algorithms:
            scores = experiments.run_cv(
                name,
                clone(algorithm_map[name]),
                X.copy(),
                y.copy(),
                request.task,
                num,
                cat
            )

            results.append({
                "algorithm": name,
                "metrics": scores,
                "is_baseline": False
            })

        # Evaluate a simple baseline for comparison.
        baseline_scores = experiments.run_cv(
            "Baseline",
            baseline,
            X.copy(),
            y.copy(),
            request.task,
            num,
            cat
        )

        results.append({
            "algorithm": "Baseline",
            "metrics": baseline_scores,
            "is_baseline": True
        })

        valid_results = [
            item for item in results
            if not item["is_baseline"]
            and pd.notna(item["metrics"].get(primary_metric))
        ]

        if not valid_results:
            raise HTTPException(
                status_code=400,
                detail="Recommended models could not be evaluated successfully."
            )

        best = max(
            valid_results,
            key=lambda item: item["metrics"][primary_metric]
        )

        # Train the winning model on the complete usable dataset.
        best_pipeline = experiments.build_pipeline(
            clone(algorithm_map[best["algorithm"]]),
            num,
            cat
        )

        best_pipeline.fit(X, y)

        # Prepare JSON-safe evaluation results.
        safe_results = []

        for item in results:
            safe_metrics = {}

            for key, value in item["metrics"].items():
                safe_metrics[key] = (
                    float(value)
                    if value is not None and pd.notna(value)
                    else None
                )

            safe_results.append({
                "algorithm": item["algorithm"],
                "metrics": safe_metrics,
                "is_baseline": item["is_baseline"],
            })

        evaluation_data = {
            "task": request.task,
            "target_column": request.target_column,
            "rows_used": int(len(y)),
            "primary_metric": primary_metric,
            "best_model": best["algorithm"],
            "results": safe_results,
        }

        # Get the original dataset filename.
        original_filename = get_dataset_original_filename(
            session_id,
            dataset_id
        )

        # Supabase Storage folder for model exports.
        export_path = f"{storage_path}/model_exports"

        # -----------------------------------------
        # 1. Save trained model to Supabase Storage
        # -----------------------------------------

        model_buffer = io.BytesIO()

        joblib.dump(
            {
                "model": best_pipeline,
                "task": request.task,
                "target_column": request.target_column,
                "algorithm": best["algorithm"],
                "feature_columns": list(X.columns),
            },
            model_buffer
        )

        supabase_storage_service.upload_file(
            f"{export_path}/best_model.joblib",
            model_buffer.getvalue(),
            "application/octet-stream",
            upsert=True
        )

        # -----------------------------------------
        # 2. Save evaluation JSON to Supabase Storage
        # -----------------------------------------

        results_json = json.dumps(
            evaluation_data,
            indent=4
        ).encode("utf-8")

        supabase_storage_service.upload_file(
            f"{export_path}/evaluation_results.json",
            results_json,
            "application/json",
            upsert=True
        )

        # -----------------------------------------
        # 3. Generate PDF evaluation report
        # -----------------------------------------

        pdf_buffer = io.BytesIO()

        doc = SimpleDocTemplate(
            pdf_buffer,
            pagesize=A4,
            rightMargin=40,
            leftMargin=40,
            topMargin=40,
            bottomMargin=40,
        )

        styles = getSampleStyleSheet()
        story = []

        story.append(Paragraph(
            "AI Dataset Advisor - Model Evaluation Report",
            styles["Title"]
        ))

        story.append(Spacer(1, 18))

        story.append(Paragraph(
            f"Dataset Name: {original_filename}",
            styles["Normal"]
        ))

        story.append(Paragraph(
            f"Task: {request.task.title()}",
            styles["Normal"]
        ))

        story.append(Paragraph(
            f"Target column: {request.target_column}",
            styles["Normal"]
        ))

        story.append(Paragraph(
            f"Rows used: {len(y)}",
            styles["Normal"]
        ))

        story.append(Paragraph(
            f"Best model: {best['algorithm']}",
            styles["Normal"]
        ))

        story.append(Spacer(1, 18))

        metric_keys = list(results[0]["metrics"].keys())

        headers = ["Model"] + [
            key.upper() for key in metric_keys
        ]

        table_data = [headers]

        for item in results:
            row = [item["algorithm"]]

            for key in metric_keys:
                value = item["metrics"].get(key)

                if value is None or pd.isna(value):
                    row.append("N/A")
                else:
                    row.append(f"{float(value):.4f}")

            table_data.append(row)

        report_table = Table(
            table_data,
            repeatRows=1
        )

        report_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#153047")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("PADDING", (0, 0), (-1, -1), 7),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ]))

        story.append(Paragraph(
            "Model Performance Comparison",
            styles["Heading2"]
        ))

        story.append(Spacer(1, 8))
        story.append(report_table)

        doc.build(story)

        # -----------------------------------------
        # 4. Upload PDF report to Supabase Storage
        # -----------------------------------------

        supabase_storage_service.upload_file(
            f"{export_path}/evaluation_report.pdf",
            pdf_buffer.getvalue(),
            "application/pdf",
            upsert=True
        )

        return {
            **evaluation_data,
            "model_download_available": True,
            "report_download_available": True,
        }

    except HTTPException:
        raise

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Model training failed: {str(exc)}"
        ) from exc


@router.get("/datasets/{dataset_id}/models/download")
def download_best_model(
    dataset_id: str,
    session_id: str = Depends(get_current_session)
):
    storage_path = get_dataset_storage_path(session_id, dataset_id)

    original_filename = get_dataset_original_filename(
        session_id,
        dataset_id
    )

    dataset_name = Path(original_filename).stem

    try:
        model_content = supabase_storage_service.download_file(
            f"{storage_path}/model_exports/best_model.joblib"
        )

    except Exception as exc:
        raise HTTPException(
            status_code=404,
            detail="Train a model first. No trained model is available."
        ) from exc

    return Response(
        content=model_content,
        media_type="application/octet-stream",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{dataset_name}_best_model.joblib"'
            )
        }
    )


@router.get("/datasets/{dataset_id}/models/report")
def download_evaluation_report(
    dataset_id: str,
    session_id: str = Depends(get_current_session)
):
    storage_path = get_dataset_storage_path(session_id, dataset_id)

    original_filename = get_dataset_original_filename(
        session_id,
        dataset_id
    )

    dataset_name = Path(original_filename).stem

    try:
        pdf_content = supabase_storage_service.download_file(
            f"{storage_path}/model_exports/evaluation_report.pdf"
        )

    except Exception as exc:
        raise HTTPException(
            status_code=404,
            detail="Train models first. No evaluation report is available."
        ) from exc

    return Response(
        content=pdf_content,
        media_type="application/pdf",
        headers={
            "Content-Disposition": (
                f'attachment; filename="{dataset_name}_evaluation_report.pdf"'
            )
        }
    )

# import json
# import joblib

# from fastapi.responses import FileResponse
# from reportlab.lib import colors
# from reportlab.lib.pagesizes import A4
# from reportlab.lib.styles import getSampleStyleSheet
# from reportlab.platypus import (
#     SimpleDocTemplate,
#     Paragraph,
#     Spacer,
#     Table,
#     TableStyle,
# )

# from pathlib import Path
# import sys
# from pydantic import BaseModel

# # Locate the existing ml folder and its trained meta-models.
# PROJECT_ROOT = Path(__file__).resolve().parents[3]
# ML_DIR = PROJECT_ROOT / "ml"

# if str(ML_DIR) not in sys.path:
#     sys.path.insert(0, str(ML_DIR))

# import meta_model
# from app.services.meta_features import extract_meta_features

# from fastapi import APIRouter, Depends, HTTPException
# import pandas as pd

# from app.dependencies import get_current_session

# from app.routers.cleaning import (
#     get_dataset_storage_path,
#     get_dataset_original_filename,
#     read_dataset_file
# )
# from app.services.storage_service import (
#     get_dataset_path,
#     create_dataset_storage
# )

# from sklearn.dummy import DummyClassifier, DummyRegressor


# router = APIRouter()

# @router.get("/datasets/{dataset_id}/models/info")
# def get_model_dataset_info(
#     dataset_id: str,
#     session_id: str = Depends(get_current_session)
# ):
#     storage_path = get_dataset_storage_path(session_id, dataset_id)

#     try:
#         df = read_dataset_file(storage_path, "cleaned.csv")
#     except HTTPException:
#         raise
#     except Exception as exc:
#         raise HTTPException(
#         status_code=400,
#         detail=f"Could not read cleaned dataset: {str(exc)}"
#     ) from exc

#     return {
#         "dataset_id": dataset_id,
#         "filename": "cleaned.csv",
#         "rows": int(df.shape[0]),
#         "columns_count": int(df.shape[1]),
#         "columns": [
#             {
#                 "name": str(column),
#                 "dtype": str(df[column].dtype),
#                 "unique_values": int(df[column].nunique(dropna=True))
#             }
#             for column in df.columns
#         ]
#     }


# class RecommendationRequest(BaseModel):
#     target_column: str
#     task: str


# class TrainingRequest(BaseModel):
#     target_column: str
#     task: str
#     algorithms: list[str]


# @router.post("/datasets/{dataset_id}/models/recommend")
# def recommend_models(
#     dataset_id: str,
#     request: RecommendationRequest,
#     session_id: str = Depends(get_current_session)
# ):

#     storage_path = get_dataset_storage_path(session_id, dataset_id)

#     if request.task not in ("classification", "regression"):
#         raise HTTPException(status_code=400, detail="Invalid task type.")

#     try:
#         df = read_dataset_file(storage_path, "cleaned.csv")

#         if request.target_column not in df.columns:
#             raise HTTPException(status_code=400, detail="Selected target column not found.")

#         # Separate target (y) from input features (X).
#         df = df.dropna(subset=[request.target_column]).copy()
#         y = df[request.target_column]
#         X = df.drop(columns=[request.target_column])

#         if X.empty:
#             raise HTTPException(status_code=400, detail="Dataset must have at least one feature column.")

#         if request.task == "classification":
#             y = y.astype(str)

#             if y.nunique() < 2:
#                 raise HTTPException(status_code=400, detail="Classification requires at least two target classes.")

#             bundle_path = PROJECT_ROOT / "backend" / "artifacts" / "meta_model_clf.joblib"

#         else:
#             y = pd.to_numeric(y, errors="coerce")
#             valid = y.notna()
#             X = X.loc[valid]
#             y = y.loc[valid]

#             if len(y) < 5 or y.nunique() < 2:
#                 raise HTTPException(status_code=400, detail="Regression requires enough valid numeric target values.")

#             bundle_path = PROJECT_ROOT / "backend" / "artifacts" / "meta_model_reg.joblib"

#         if not bundle_path.is_file():
#             raise HTTPException(status_code=500, detail="Trained meta-model bundle not found.")

#         features = extract_meta_features(X, y, request.task)
#         bundle = meta_model.load_bundle(bundle_path)
#         recommendations = meta_model.recommend(bundle, features, k=3)

#         return {
#             "task": request.task,
#             "target_column": request.target_column,
#             "rows_used": int(len(y)),
#             "recommendations": recommendations
#         }

#     except HTTPException:
#         raise
#     except Exception as exc:
#         raise HTTPException(
#         status_code=500,
#         detail=f"Recommendation failed: {str(exc)}"
#     ) from exc


# @router.post("/datasets/{dataset_id}/models/train")
# def train_recommended_models(
#     dataset_id: str,
#     request: TrainingRequest,
#     session_id: str = Depends(get_current_session)
# ):

#     storage_path = get_dataset_storage_path(session_id, dataset_id)

#     if request.task not in ("classification", "regression"):
#         raise HTTPException(status_code=400, detail="Invalid task type.")

#     if not request.algorithms:
#         raise HTTPException(status_code=400, detail="Generate recommendations first.")

#     try:
#         import experiments
#         from sklearn.base import clone

#         df = read_dataset_file(storage_path, "cleaned.csv")

#         if request.target_column not in df.columns:
#             raise HTTPException(status_code=400, detail="Selected target column not found.")

#         df = df.dropna(subset=[request.target_column]).copy()
#         y = df[request.target_column]
#         X = df.drop(columns=[request.target_column])

#         if X.empty:
#             raise HTTPException(status_code=400, detail="Dataset has no feature columns.")


#         if request.task == "classification":
#             y = y.astype(str)

#             if y.nunique() < 2:
#                 raise HTTPException(
#                     status_code=400,
#                     detail="Classification requires at least two classes."
#                 )

#             min_class_count = int(y.value_counts().min())

#             if min_class_count < 2:
#                 raise HTTPException(
#                     status_code=400,
#                     detail=(
#                         "Each class needs at least 2 rows for "
#                         "cross-validation. Please use another target "
#                         "column or combine very rare classes."
#                     )
#                 )

#             algorithm_map = experiments.ALGOS_CLF
#             baseline = DummyClassifier(strategy="prior")
#             primary_metric = "f1"

#         else:
#             y = pd.to_numeric(y, errors="coerce")
#             valid = y.notna()
#             X = X.loc[valid].copy()
#             y = y.loc[valid].copy()

#             if len(y) < 4 or y.nunique() < 2:
#                 raise HTTPException(
#                     status_code=400,
#                     detail=(
#                         "Regression requires at least 4 valid numeric rows "
#                         "and at least 2 different target values."
#                         )
#                         )

#             algorithm_map = experiments.ALGOS_REG
#             baseline = DummyRegressor(strategy="mean")
#             primary_metric = "r2"

#         X = X.reset_index(drop=True)
#         y = y.reset_index(drop=True)

#         unknown = [name for name in request.algorithms if name not in algorithm_map]
#         if unknown:
#             raise HTTPException(
#                 status_code=400,
#                 detail=f"Unknown algorithm(s): {', '.join(unknown)}"
#             )

#         # Prepare features using the project's existing preprocessing helper.
#         X, num, cat = experiments.prepare_X(X)

#         results = []

#         # Evaluate only the recommended algorithms, not the entire algorithm library.
#         selected_algorithms = list(dict.fromkeys(request.algorithms))[:3]

#         for name in selected_algorithms:
#             scores = experiments.run_cv(
#                 name,
#                 clone(algorithm_map[name]),
#                 X.copy(),
#                 y.copy(),
#                 request.task,
#                 num,
#                 cat
#             )

#             results.append({
#                 "algorithm": name,
#                 "metrics": scores,
#                 "is_baseline": False
#             })

#         # Evaluate a simple baseline for comparison.
#         baseline_scores = experiments.run_cv(
#             "Baseline",
#             baseline,
#             X.copy(),
#             y.copy(),
#             request.task,
#             num,
#             cat
#         )

#         results.append({
#             "algorithm": "Baseline",
#             "metrics": baseline_scores,
#             "is_baseline": True
#         })

#         valid_results = [
#             item for item in results
#             if not item["is_baseline"]
#             and pd.notna(item["metrics"].get(primary_metric))
#         ]

#         if not valid_results:
#             raise HTTPException(
#                 status_code=400,
#                 detail="Recommended models could not be evaluated successfully."
#             )

#         best = max(
#             valid_results,
#             key=lambda item: item["metrics"][primary_metric]
#         )

#         # Train the winning model on the complete usable dataset.
#         best_pipeline = experiments.build_pipeline(
#             clone(algorithm_map[best["algorithm"]]),
#             num,
#             cat
#         )
#         best_pipeline.fit(X, y)

#         #Save model and evaluation files in this dataset's folder.
#         dataset_path = create_dataset_storage(session_id, dataset_id)

#         export_dir = dataset_path / "model_exports"
#         export_dir.mkdir(parents=True, exist_ok=True)

#         model_file = export_dir / "best_model.joblib"

#         joblib.dump(
#             {
#                 "model": best_pipeline,
#                 "task": request.task,
#                 "target_column": request.target_column,
#                 "algorithm": best["algorithm"],
#                 "feature_columns": list(X.columns),
#             },
#             model_file
#         )

#         # Prepare JSON-safe evaluation results.
#         safe_results = []

#         for item in results:
#             safe_metrics = {}

#             for key, value in item["metrics"].items():
#                 safe_metrics[key] = (
#                     float(value)
#                     if value is not None and pd.notna(value)
#                     else None
#                 )

#             safe_results.append({
#                 "algorithm": item["algorithm"],
#                 "metrics": safe_metrics,
#                 "is_baseline": item["is_baseline"],
#             })

#         evaluation_data = {
#             "task": request.task,
#             "target_column": request.target_column,
#             "rows_used": int(len(y)),
#             "primary_metric": primary_metric,
#             "best_model": best["algorithm"],
#             "results": safe_results,
#         }

#         # Save evaluation data for the PDF report.
#         results_file = export_dir / "evaluation_results.json"

#         with open(results_file, "w", encoding="utf-8") as file:
#             json.dump(evaluation_data, file, indent=4)

#         # Generate PDF evaluation report.
#         pdf_file = export_dir / "evaluation_report.pdf"

#         original_filename = get_dataset_original_filename(session_id, dataset_id)
#         dataset_name = Path(original_filename).stem

#         doc = SimpleDocTemplate(
#             str(pdf_file),
#             pagesize=A4,
#             rightMargin=40,
#             leftMargin=40,
#             topMargin=40,
#             bottomMargin=40,
#         )

#         styles = getSampleStyleSheet()
#         story = []

#         story.append(Paragraph(
#             "AI Dataset Advisor - Model Evaluation Report",
#             styles["Title"]
#         ))
#         story.append(Spacer(1, 18))

#         story.append(Paragraph(
#             #f"Dataset ID: {dataset_id}",
#             f"Dataset Name: {original_filename}",
#             styles["Normal"]
#         ))

#         story.append(Paragraph(
#             f"Task: {request.task.title()}",
#             styles["Normal"]
#         ))
#         story.append(Paragraph(
#             f"Target column: {request.target_column}",
#             styles["Normal"]
#         ))
#         story.append(Paragraph(
#             f"Rows used: {len(y)}",
#             styles["Normal"]
#         ))
#         story.append(Paragraph(
#             f"Best model: {best['algorithm']}",
#             styles["Normal"]
#         ))
#         story.append(Spacer(1, 18))

#         metric_keys = list(results[0]["metrics"].keys())

#         headers = ["Model"] + [
#             key.upper() for key in metric_keys
#             ]


#         table_data = [headers]

#         for item in results:
#             row = [item["algorithm"]]


#             for key in metric_keys:
#                 value = item["metrics"].get(key)
#                 if value is None or pd.isna(value):
#                     row.append("N/A")
#                 else:
#                     row.append(f"{float(value):.4f}")

#             table_data.append(row)

#         report_table = Table(table_data, repeatRows=1)

#         report_table.setStyle(TableStyle([
#             ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#153047")),
#             ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
#             ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
#             ("PADDING", (0, 0), (-1, -1), 7),
#             ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
#         ]))

#         story.append(Paragraph(
#             "Model Performance Comparison",
#             styles["Heading2"]
#         ))
#         story.append(Spacer(1, 8))
#         story.append(report_table)

#         doc.build(story)

#         return {
#             **evaluation_data,
#             "model_download_available": True,
#             "report_download_available": True,
#         }


#     except HTTPException:
#         raise
#     except Exception as exc:
#         raise HTTPException(
#             status_code=500,
#             detail=f"Model training failed: {str(exc)}"
#         )

# @router.get("/datasets/{dataset_id}/models/download")
# def download_best_model(
#     dataset_id: str,
#     session_id: str = Depends(get_current_session)
# ):
#     dataset_path = get_dataset_path(session_id, dataset_id)

#     if dataset_path is None:
#         raise HTTPException(status_code=404, detail="Dataset not found.")

#     model_file = dataset_path / "model_exports" / "best_model.joblib"

#     if not model_file.is_file():
#         raise HTTPException(
#             status_code=404,
#             detail="Train a model first. No trained model is available."
#         )

#     original_filename = get_dataset_original_filename(session_id, dataset_id)
#     dataset_name = Path(original_filename).stem

#     return FileResponse(
#         path=model_file,
#         media_type="application/octet-stream",
#         filename=f"{dataset_name}_best_model.joblib"
#     )


# @router.get("/datasets/{dataset_id}/models/report")
# def download_evaluation_report(
#     dataset_id: str,
#     session_id: str = Depends(get_current_session)
# ):
#     dataset_path = get_dataset_path(session_id, dataset_id)

#     if dataset_path is None:
#         raise HTTPException(status_code=404, detail="Dataset not found.")

#     pdf_file = dataset_path / "model_exports" / "evaluation_report.pdf"

#     if not pdf_file.is_file():
#         raise HTTPException(
#             status_code=404,
#             detail="Train models first. No evaluation report is available."
#         )

#     original_filename = get_dataset_original_filename(session_id, dataset_id)
#     dataset_name = Path(original_filename).stem

#     return FileResponse(
#         path=pdf_file,
#         media_type="application/pdf",
#         filename=f"{dataset_name}_evaluation_report.pdf"
#     )

# # @router.get("/datasets/{dataset_id}/models/download")
# # def download_best_model(
# #     dataset_id: str,
# #     session_id: str = Depends(get_current_session)
# # ):
# #     dataset_path = get_dataset_path(session_id, dataset_id)

# #     if dataset_path is None:
# #         raise HTTPException(status_code=404, detail="Dataset not found.")

# #     model_file = dataset_path / "model_exports" / "best_model.joblib"

# #     if not model_file.is_file():
# #         raise HTTPException(
# #             status_code=404,
# #             detail="Train a model first. No trained model is available."
# #         )

# #     original_filename = get_dataset_original_filename(dataset_path)
# #     dataset_name = Path(original_filename).stem

# #     return FileResponse(
# #     path=model_file,
# #     media_type="application/octet-stream",
# #     filename=f"{dataset_name}_best_model.joblib"
# # )


# # @router.get("/datasets/{dataset_id}/models/report")
# # def download_evaluation_report(
# #     dataset_id: str,
# #     session_id: str = Depends(get_current_session)
# # ):
# #     dataset_path = get_dataset_path(session_id, dataset_id)

# #     if dataset_path is None:
# #         raise HTTPException(status_code=404, detail="Dataset not found.")

# #     pdf_file = dataset_path / "model_exports" / "evaluation_report.pdf"

# #     if not pdf_file.is_file():
# #         raise HTTPException(
# #             status_code=404,
# #             detail="Train models first. No evaluation report is available."
# #         )

# #     original_filename = get_dataset_original_filename(dataset_path)
# #     dataset_name = Path(original_filename).stem

# #     return FileResponse(
# #     path=pdf_file,
# #     media_type="application/pdf",
# #     filename=f"{dataset_name}_evaluation_report.pdf"
# # )
