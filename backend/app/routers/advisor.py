import re
from io import BytesIO
from typing import Literal

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.dependencies import get_current_session
from app.database import SessionLocal
from app.models import Dataset

from app.services import supabase_storage_service
from app.services.profiler import profile_dataset
from app.services.cleaner import generate_cleaning_suggestions


router = APIRouter()


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class AdvisorQuestion(BaseModel):
    question: str = Field(min_length=1, max_length=1000)
    history: list[ChatMessage] = Field(default_factory=list, max_length=10)


def format_number(value):
    """Format numeric values for readable answers."""
    if value is None:
        return "N/A"

    try:
        if pd.isna(value):
            return "N/A"

        number = float(value)

        if number.is_integer():
            return f"{int(number):,}"

        return f"{number:,.2f}"

    except (ValueError, TypeError):
        return str(value)


def detect_language(question):
    """Basic detection for Roman Urdu questions."""
    urdu_words = {
        "kya", "kitne", "kitni", "batao", "btao", "hai",
        "hain", "kaise", "kyun", "mujhe", "mera", "meri",
        "dataset", "ke", "ki", "ka", "mein", "aur",
        "karo", "konsa", "konsi", "samjhao", "dikhao",
        "bata", "chahiye", "kahan", "iska", "iski"
    }

    words = set(re.findall(r"[a-zA-Z]+", question.lower()))

    return "roman_urdu" if words & urdu_words else "english"


def find_column(question, dataframe):
    """Find a dataset column mentioned in the user's question."""
    normalized_question = question.casefold()

    columns = sorted(
        dataframe.columns,
        key=lambda column: len(str(column)),
        reverse=True
    )

    for column in columns:
        column_name = str(column).casefold()

        if column_name and column_name in normalized_question:
            return column

    return None


def get_column_details(column, dataframe, profile):
    """Return profile information for one column."""
    info = profile["column_info"].get(column, {})

    return {
        "name": str(column),
        "data_type": info.get("data_type", "unknown"),
        "unique_count": info.get("unique_count", 0),
        "sample_values": info.get("sample_values", []),
        "missing_values": profile["missing_values"].get(column, 0),
        "missing_percentage": profile["missing_percentage"].get(column, 0),
        "numeric_statistics": profile["numeric_statistics"].get(column)
    }


def create_rule_based_answer(question, dataframe, profile, suggestions):
    """Generate dataset-aware answers without an external AI service."""

    q = question.casefold().strip()
    language = detect_language(question)

    roman = language == "roman_urdu"

    rows = profile["rows"]
    columns = profile["columns"]
    total_missing = profile["total_missing"]
    duplicates = profile["duplicate_rows"]
    overall_missing = profile["overall_missing_percentage"]

    column = find_column(question, dataframe)

    # 1. Greeting
    if re.search(r"\b(hi|hello|hey|salam|assalam|aoa)\b", q):
        if roman:
            return (
                "Assalam-o-Alaikum! Main aapke dataset ka Data Expert hoon. "
                "Aap mujhse rows, columns, missing values, duplicates, "
                "statistics aur cleaning suggestions ke baare mein pooch sakte hain."
            )

        return (
            "Hello! I can help you understand your dataset, inspect columns, "
            "analyze missing values, check duplicates, review statistics, "
            "and understand cleaning recommendations."
        )

    # 2. Help
    if any(word in q for word in [
        "help", "what can you do", "available questions",
        "kya kar sakte", "kya pooch", "madad"
    ]):
        if roman:
            return (
                "Aap mujhse ye questions pooch sakte hain:\n\n"
                "1. Mere dataset ka overview batao.\n"
                "2. Missing values kitni hain?\n"
                "3. Duplicate rows kitni hain?\n"
                "4. Dataset ke columns batao.\n"
                "5. Kisi specific column ki statistics batao.\n"
                "6. Cleaning suggestions kya hain?\n"
                "7. Dataset ML ke liye kitna ready hai?"
            )

        return (
            "You can ask me about:\n\n"
            "1. Dataset overview and dimensions.\n"
            "2. Missing values and their distribution.\n"
            "3. Duplicate rows.\n"
            "4. Column names and data types.\n"
            "5. Column statistics and sample values.\n"
            "6. Cleaning suggestions and potential outliers.\n"
            "7. Basic machine-learning readiness."
        )

    # 3. Cleaning suggestions
    if any(word in q for word in [
        "suggestion", "recommendation", "cleaning",
        "clean my", "improve my data", "fix my data",
        "safai", "behtar", "clean kar"
    ]):
        if not suggestions:
            if roman:
                return "Achhi baat hai! Filhal dataset mein koi cleaning issue detect nahi hua."
            return "No cleaning issues were detected by the current profiling checks."

        lines = []

        for index, suggestion in enumerate(suggestions, 1):
            if not isinstance(suggestion, dict):
                continue

            reason = suggestion.get("reason", "No additional details.")
            action = suggestion.get("recommended_action", "Review manually")
            severity = suggestion.get("severity", "unknown").upper()

            lines.append(
                f"{index}. [{severity}] {reason}\n"
                f"   Recommended action: {action}"
            )

        if roman:
            return (
                f"Dataset mein {len(suggestions)} cleaning suggestions detect hui hain:\n\n"
                + "\n\n".join(lines)
                + "\n\nNote: Ye recommendations hain. Changes apply karne se pehle "
                "important columns aur data meaning verify karein."
            )

        return (
            f"I detected {len(suggestions)} cleaning recommendations:\n\n"
            + "\n\n".join(lines)
            + "\n\nNote: These are recommendations, not automatic changes. "
            "Review them before modifying important data."
        )

    # 4. Missing values
    if any(word in q for word in [
        "missing", "null", "nan", "empty", "blank",
        "incomplete", "khali", "missing value"
    ]):
        if column is not None:
            count = profile["missing_values"].get(column, 0)
            percentage = profile["missing_percentage"].get(column, 0)

            if roman:
                return (
                    f"Column '{column}' mein {count} missing values hain "
                    f"({format_number(percentage)}%)."
                )

            return (
                f"Column '{column}' contains {count} missing values "
                f"({format_number(percentage)}%)."
            )

        lines = []

        for col in dataframe.columns:
            count = profile["missing_values"].get(col, 0)

            if count > 0:
                percentage = profile["missing_percentage"].get(col, 0)
                lines.append(
                    f"- {col}: {count} missing values "
                    f"({format_number(percentage)}%)"
                )

        if not lines:
            if roman:
                return "Dataset mein koi missing values nahi hain."
            return "Great! No missing values were found in this dataset."

        if roman:
            return (
                f"Dataset mein total {total_missing} missing values hain "
                f"({format_number(overall_missing)}% overall).\n\n"
                + "\n".join(lines)
            )

        return (
            f"The dataset contains {total_missing} missing values "
            f"({format_number(overall_missing)}% overall).\n\n"
            + "\n".join(lines)
        )

    # 5. Duplicate rows
    if any(word in q for word in [
        "duplicate", "duplicates", "repeated rows",
        "same rows", "repeat rows"
    ]):
        if roman:
            return (
                f"Dataset mein {duplicates} duplicate rows hain. "
                + (
                    "Aap inhein review karke remove kar sakte hain."
                    if duplicates > 0
                    else "Koi duplicate rows detect nahi hui."
                )
            )

        return (
            f"The dataset contains {duplicates} duplicate rows. "
            + (
                "Review these rows before removing them."
                if duplicates > 0
                else "No duplicate rows were detected."
            )
        )

    # 6. Column-specific questions
    if column is not None:
        details = get_column_details(column, dataframe, profile)

        stats = details["numeric_statistics"]

        # Numeric statistics
        if stats is not None and any(word in q for word in [
            "mean", "average", "median", "standard deviation",
            "std", "maximum", "minimum", "max", "min",
            "statistics", "statistic", "describe"
        ]):
            if roman:
                return (
                    f"Column: {column}\n"
                    f"Mean: {format_number(stats.get('mean'))}\n"
                    f"Median: {format_number(stats.get('median'))}\n"
                    f"Standard deviation: {format_number(stats.get('std'))}\n"
                    f"Minimum: {format_number(stats.get('min'))}\n"
                    f"Maximum: {format_number(stats.get('max'))}"
                )

            return (
                f"Statistics for '{column}':\n\n"
                f"- Mean: {format_number(stats.get('mean'))}\n"
                f"- Median: {format_number(stats.get('median'))}\n"
                f"- Standard deviation: {format_number(stats.get('std'))}\n"
                f"- Minimum: {format_number(stats.get('min'))}\n"
                f"- Maximum: {format_number(stats.get('max'))}"
            )

        # Unique values
        if any(word in q for word in [
            "unique", "distinct", "different values",
            "kitne values", "kitni values"
        ]):
            if roman:
                return (
                    f"Column '{column}' mein "
                    f"{details['unique_count']} unique values hain."
                )

            return (
                f"Column '{column}' contains "
                f"{details['unique_count']} unique values."
            )

        # Sample values
        if any(word in q for word in [
            "sample", "example", "values", "value",
            "show data", "data inside", "data in"
        ]):
            samples = details["sample_values"]

            if roman:
                return (
                    f"Column '{column}' ke sample values:\n"
                    + (
                        "\n".join(f"- {value}" for value in samples)
                        if samples
                        else "Is column mein koi non-missing sample available nahi."
                    )
                )

            return (
                f"Sample values from '{column}':\n"
                + (
                    "\n".join(f"- {value}" for value in samples)
                    if samples
                    else "No non-missing sample values are available."
                )
            )

        # Column information
        if any(word in q for word in [
            "type", "datatype", "data type", "information",
            "details", "about", "column"
        ]):
            if roman:
                return (
                    f"Column: {column}\n"
                    f"Data type: {details['data_type']}\n"
                    f"Unique values: {details['unique_count']}\n"
                    f"Missing values: {details['missing_values']}\n"
                    f"Missing percentage: {format_number(details['missing_percentage'])}%\n"
                    f"Sample values: {details['sample_values']}"
                )

            return (
                f"Column information: {column}\n\n"
                f"- Data type: {details['data_type']}\n"
                f"- Unique values: {details['unique_count']}\n"
                f"- Missing values: {details['missing_values']}\n"
                f"- Missing percentage: {format_number(details['missing_percentage'])}%\n"
                f"- Sample values: {details['sample_values']}"
            )

    # 7. ML readiness
    if any(word in q for word in [
        "machine learning", "ml ready", "ml readiness",
        "model training", "train a model", "machine learning ready"
    ]):
        numeric_count = len(
            dataframe.select_dtypes(include="number").columns
        )

        categorical_count = len(
            dataframe.select_dtypes(include=["object", "category", "bool"]).columns
        )

        if roman:
            return (
                "Basic ML readiness analysis:\n\n"
                f"- Total rows: {rows}\n"
                f"- Total columns: {columns}\n"
                f"- Numeric columns: {numeric_count}\n"
                f"- Categorical columns: {categorical_count}\n"
                f"- Missing values: {total_missing}\n"
                f"- Duplicate rows: {duplicates}\n\n"
                "Dataset ko ML ke liye use karne se pehle missing values, "
                "duplicates aur data types review karein. Target column "
                "aur problem type aapke actual objective par depend karte hain. "
                "Sirf profiling se ML readiness guarantee nahi hoti."
            )

        return (
            "Basic machine-learning readiness analysis:\n\n"
            f"- Total rows: {rows}\n"
            f"- Total columns: {columns}\n"
            f"- Numeric columns: {numeric_count}\n"
            f"- Categorical columns: {categorical_count}\n"
            f"- Missing values: {total_missing}\n"
            f"- Duplicate rows: {duplicates}\n\n"
            "Before model training, review missing values, duplicates, "
            "data types, and feature quality. The target column and task "
            "type depend on your actual objective. Profiling alone cannot "
            "guarantee that a dataset is ready for machine learning."
        )

    # 8. Data types
    if any(word in q for word in [
        "data types", "datatypes", "column types",
        "numeric columns", "categorical columns", "types of columns"
    ]):
        lines = []

        for col, info in profile["column_info"].items():
            lines.append(
                f"- {col}: {info.get('data_type', 'unknown')}"
            )

        if roman:
            return "Dataset ke column types:\n\n" + "\n".join(lines)

        return "Column data types:\n\n" + "\n".join(lines)

    # 9. Column names
    if any(word in q for word in [
        "columns", "column names", "features",
        "fields", "attributes"
    ]):
        names = [str(col) for col in dataframe.columns]

        if roman:
            return (
                f"Dataset mein {columns} columns hain:\n\n"
                + "\n".join(f"- {name}" for name in names)
            )

        return (
            f"The dataset contains {columns} columns:\n\n"
            + "\n".join(f"- {name}" for name in names)
        )

    # 10. Dataset overview
    if any(word in q for word in [
        "overview", "summary", "dataset information",
        "dataset details", "describe dataset",
        "dataset size", "how big", "rows", "records",
        "total data", "about dataset"
    ]):
        if roman:
            return (
                "Dataset Overview:\n\n"
                f"- Total rows: {rows}\n"
                f"- Total columns: {columns}\n"
                f"- Missing values: {total_missing}\n"
                f"- Overall missing percentage: {format_number(overall_missing)}%\n"
                f"- Duplicate rows: {duplicates}\n"
                f"- Memory usage: {format_number(profile['memory_usage_mb'])} MB\n"
            )

        return (
            "Dataset Overview:\n\n"
            f"- Total rows: {rows}\n"
            f"- Total columns: {columns}\n"
            f"- Missing values: {total_missing}\n"
            f"- Overall missing percentage: {format_number(overall_missing)}%\n"
            f"- Duplicate rows: {duplicates}\n"
            f"- Memory usage: {format_number(profile['memory_usage_mb'])} MB\n"
        )

    # 11. Outliers
    if "outlier" in q:
        outlier_suggestions = [
            item for item in suggestions
            if item.get("type") == "outliers"
        ]

        if not outlier_suggestions:
            if roman:
                return "Current IQR-based checks mein koi potential outliers detect nahi hue."
            return "No potential outliers were detected by the current IQR-based checks."

        lines = [
            f"- {item['column']}: {item.get('count', 0)} potential outliers"
            for item in outlier_suggestions
        ]

        return (
            "Potential outliers detected using the IQR method:\n\n"
            + "\n".join(lines)
            + "\n\nThese are potential outliers, not necessarily errors. "
            "Review them before deciding how to handle them."
        )

    # 12. Fallback
    if roman:
        return (
            "Main is question ko current dataset profile se confidently "
            "answer nahi kar sakta.\n\n"
            "Aap dataset overview, columns, missing values, duplicates, "
            "column statistics, sample values ya cleaning suggestions "
            "ke baare mein pooch sakte hain."
        )

    return (
        "I couldn't confidently answer that question using the available "
        "dataset profile.\n\n"
        "Try asking about the dataset overview, columns, missing values, "
        "duplicates, column statistics, sample values, outliers, "
        "or cleaning suggestions."
    )


@router.post("/datasets/{dataset_id}/advisor/ask")
def ask_data_expert(
    dataset_id: str,
    payload: AdvisorQuestion,
    session_id=Depends(get_current_session)
):
    db = SessionLocal()

    try:
        # 1. Retrieve dataset metadata from PostgreSQL
        dataset = db.scalar(
            select(Dataset).where(
                Dataset.id == dataset_id,
                Dataset.session_id == session_id
            )
        )

        if dataset is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found."
            )

        # 2. Check dataset status
        if dataset.status != "ready":
            raise HTTPException(
                status_code=400,
                detail="Please select an Excel sheet before analyzing the dataset."
            )

        # 3. Retrieve original CSV from Supabase Storage
        original_storage_path = (
            f"{dataset.storage_path}/original.csv"
        )

        try:
            csv_content = supabase_storage_service.download_file(
                original_storage_path
            )

        except Exception as error:
            raise HTTPException(
                status_code=404,
                detail="Original dataset file not found in storage."
            ) from error

        # 4. Load CSV into DataFrame
        try:
            dataframe = pd.read_csv(
                BytesIO(csv_content),
                low_memory=False
            )

        except (
            pd.errors.EmptyDataError,
            pd.errors.ParserError,
            UnicodeDecodeError,
            ValueError
        ) as error:
            raise HTTPException(
                status_code=400,
                detail="Unable to read the original dataset."
            ) from error

        if dataframe.empty or len(dataframe.columns) == 0:
            raise HTTPException(
                status_code=400,
                detail="The selected dataset is empty."
            )

        # 5. Generate dataset profile
        profile = profile_dataset(dataframe)

        # 6. Generate cleaning suggestions
        suggestions = generate_cleaning_suggestions(dataframe)

        # 7. Generate advisor response
        answer = create_rule_based_answer(
            payload.question.strip(),
            dataframe,
            profile,
            suggestions
        )

        # 8. Return response
        return {
            "answer": answer,
            "dataset_summary": {
                "rows": profile["rows"],
                "columns": profile["columns"],
                "missing_values": profile["total_missing"],
                "duplicate_rows": profile["duplicate_rows"],
                "cleaning_suggestions": len(suggestions),
            },
        }

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail="An error occurred while processing your dataset question."
        ) from error

    finally:
        db.close()
