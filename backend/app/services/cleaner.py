import pandas as pd


def detect_duplicates(dataframe: pd.DataFrame) -> dict:
    duplicate_count = int(dataframe.duplicated().sum())

    if duplicate_count == 0:
        return {}

    return {
        "id": "duplicate_rows",
        "type": "duplicates",
        "column": None,
        "severity": "medium",
        "safe_for_auto": True,
        "recommended_action": "drop_duplicates",
        "alternatives": [],
        "reason": f"Dataset contains {duplicate_count} duplicate rows.",
        "count": duplicate_count
    }

# Finalized missing-value detection, imputation, and automatic cleaning plan execution.

def detect_missing_values(dataframe: pd.DataFrame) -> list:
    suggestions = []

    if dataframe.empty:
        return suggestions

    for column in dataframe.columns:
        missing_count = int(dataframe[column].isna().sum())

        if missing_count == 0:
            continue

        missing_percentage = (missing_count / len(dataframe)) * 100

        if missing_percentage > 60:
            action = "drop_column"
        elif pd.api.types.is_numeric_dtype(dataframe[column]):
            action = "impute_median"
        else:
            action = "impute_mode"

        suggestions.append({
            "id": f"missing_{column}",
            "type": "missing_values",
            "column": column,
            "severity": "high" if missing_percentage > 60 else "medium",
            "safe_for_auto": True,
            "recommended_action": action,
            "alternatives": [],
            "reason": (
                f"Column '{column}' contains {missing_count} "
                f"missing values ({missing_percentage:.2f}%)."
            ),
            "count": missing_count,
            "missing_percentage": round(missing_percentage, 2)
        })

    return suggestions

def detect_text_inconsistencies(dataframe: pd.DataFrame) -> list:
    suggestions = []

    for column in dataframe.columns:

        if not (
            pd.api.types.is_object_dtype(dataframe[column])
            or pd.api.types.is_string_dtype(dataframe[column])
            or isinstance(dataframe[column].dtype, pd.CategoricalDtype)
        ):
            continue

        unique_count = dataframe[column].nunique(dropna=True)

        # Avoid processing long free-text columns
        if unique_count > 20:
            continue

        values = dataframe[column].dropna().astype(str)

        whitespace_count = int(
            values.apply(lambda value: value != value.strip()).sum()
        )

        case_variations = (
            values.groupby(values.str.casefold())
            .nunique()
        )

        case_count = int((case_variations > 1).sum())

        if whitespace_count == 0 and case_count == 0:
            continue

        suggestions.append({
            "id": f"text_inconsistency_{column}",
            "type": "text_inconsistency",
            "column": column,
            "severity": "low",
            "safe_for_auto": True,
            "recommended_action": "normalize_text",
            "alternatives": [],
            "reason": (
                f"Column '{column}' contains "
                f"{whitespace_count} values with extra whitespace "
                f"and {case_count} groups with inconsistent capitalization."
            ),
            "whitespace_count": whitespace_count,
            "case_variation_groups": case_count
        })

    return suggestions

def detect_constant_columns(dataframe: pd.DataFrame) -> list:
    suggestions = []

    for column in dataframe.columns:

        unique_count = dataframe[column].nunique(dropna=True)

        # Ignore completely empty columns.
        # They are handled by missing-value detection.
        if unique_count != 1:
            continue

        constant_value = dataframe[column].dropna().iloc[0]

        suggestions.append({
            "id": f"constant_{column}",
            "type": "constant_column",
            "column": column,
            "severity": "medium",
            "safe_for_auto": True,
            "recommended_action": "drop_column",
            "alternatives": [],
            "reason": (
                f"Column '{column}' contains only one distinct "
                f"non-missing value: {constant_value}."
            )
        })

    return suggestions

def detect_id_columns(dataframe: pd.DataFrame) -> list:
    suggestions = []

    id_keywords = [
        "id", "identifier", "uuid"
    ]

    for column in dataframe.columns:

        unique_count = dataframe[column].nunique(dropna=True)

        if len(dataframe) == 0:
            continue

        unique_ratio = unique_count / len(dataframe)

        if unique_ratio < 0.95:
            continue

        column_name = str(column).lower()

        looks_like_id = any(
            keyword in column_name
            for keyword in id_keywords
        )

        if not looks_like_id:
            continue

        suggestions.append({
            "id": f"id_column_{column}",
            "type": "id_like_column",
            "column": column,
            "severity": "medium",
            "safe_for_auto": False,
            "recommended_action": "drop_column",
            "alternatives": [],
            "reason": (
                f"Column '{column}' appears to be an identifier "
                f"with {unique_ratio * 100:.2f}% unique values."
            ),
            "unique_ratio": round(unique_ratio, 4)
        })

    return suggestions

def detect_outliers(dataframe: pd.DataFrame) -> list:
    suggestions = []

    for column in dataframe.columns:

        if not pd.api.types.is_numeric_dtype(dataframe[column]):
            continue

        values = dataframe[column].dropna()

        if len(values) < 4:
            continue

        q1 = values.quantile(0.25)
        q3 = values.quantile(0.75)

        iqr = q3 - q1

        if iqr == 0:
            continue

        lower_limit = q1 - (1.5 * iqr)
        upper_limit = q3 + (1.5 * iqr)

        outliers = values[
            (values < lower_limit) |
            (values > upper_limit)
        ]

        outlier_count = len(outliers)

        if outlier_count == 0:
            continue

        suggestions.append({
            "id": f"outliers_{column}",
            "type": "outliers",
            "column": column,
            "severity": "medium",
            "safe_for_auto": False,
            "recommended_action": "flag_outliers",
            "alternatives": ["winsorize"],
            "reason": (
                f"Column '{column}' contains {outlier_count} "
                f"potential outliers using the IQR method."
            ),
            "count": outlier_count,
            "lower_limit": float(lower_limit),
            "upper_limit": float(upper_limit)
        })

    return suggestions

def generate_cleaning_suggestions(dataframe: pd.DataFrame) -> list:
    suggestions = []

    # 1. Duplicate rows
    duplicate_suggestion = detect_duplicates(dataframe)

    if duplicate_suggestion:
        suggestions.append(duplicate_suggestion)

    # 2. Missing values
    suggestions.extend(
        detect_missing_values(dataframe)
    )

    # 3. Text inconsistencies
    suggestions.extend(
        detect_text_inconsistencies(dataframe)
    )

    # 4. Constant columns
    suggestions.extend(
        detect_constant_columns(dataframe)
    )

    # 5. ID-like columns
    suggestions.extend(
        detect_id_columns(dataframe)
    )

    # 6. Outliers
    suggestions.extend(
        detect_outliers(dataframe)
    )

    # Detect wrong datatype
    suggestions.extend(detect_wrong_data_types(dataframe))

    return suggestions

def remove_duplicates(dataframe: pd.DataFrame) -> tuple:
    cleaned_dataframe = dataframe.drop_duplicates().copy()

    removed_count = len(dataframe) - len(cleaned_dataframe)

    return cleaned_dataframe, removed_count

# Normalize whitespace and capitalization in all or selected text columns.
def normalize_text(dataframe: pd.DataFrame, columns=None) -> pd.DataFrame:
    cleaned_dataframe = dataframe.copy()

    if columns is None:
        columns = cleaned_dataframe.columns

    for column in columns:

        if column not in cleaned_dataframe.columns:
            continue

        if (
            pd.api.types.is_object_dtype(cleaned_dataframe[column])
            or pd.api.types.is_string_dtype(cleaned_dataframe[column])
            or isinstance(cleaned_dataframe[column].dtype, pd.CategoricalDtype)
        ):
            cleaned_dataframe[column] = (
                cleaned_dataframe[column]
                .astype("string")
                .str.strip()
                .str.lower()
            )

    return cleaned_dataframe

def drop_columns(
    dataframe: pd.DataFrame,
    columns: list
) -> tuple:

    valid_columns = [
        column for column in columns
        if column in dataframe.columns
    ]

    cleaned_dataframe = dataframe.drop(
        columns=valid_columns
    ).copy()

    return cleaned_dataframe, valid_columns

#Agar columns specify na hon to Yah behaviour rahega.
# def impute_missing_values(dataframe: pd.DataFrame) -> tuple:
#     cleaned_dataframe = dataframe.copy()
#     report = {}

#     for column in cleaned_dataframe.columns:

#         missing_count = int(cleaned_dataframe[column].isna().sum())

#         if missing_count == 0:
#             continue

#         # Numeric columns: use median
#         if pd.api.types.is_numeric_dtype(cleaned_dataframe[column]):

#             median_value = cleaned_dataframe[column].median()

#             if pd.isna(median_value):
#                 continue

#             cleaned_dataframe[column] = (
#                 cleaned_dataframe[column].fillna(median_value)
#             )

#             method = "median"

#         # Categorical columns: use mode
#         else:

#             mode_values = cleaned_dataframe[column].mode()

#             if mode_values.empty:
#                 continue

#             mode_value = mode_values.iloc[0]

#             cleaned_dataframe[column] = (
#                 cleaned_dataframe[column].fillna(mode_value)
#             )

#             method = "mode"

#         report[column] = {
#             "method": method,
#             "filled_count": missing_count
#         }

#     return cleaned_dataframe, report

# Fill missing values using the selected columns and imputation methods.
def impute_missing_values(
    dataframe: pd.DataFrame,
    columns=None,
    strategies=None
) -> tuple:

    cleaned_dataframe = dataframe.copy()
    report = {}

    if columns is None:
        columns = cleaned_dataframe.columns

    if strategies is None:
        strategies = {}

    for column in columns:

        if column not in cleaned_dataframe.columns:
            continue

        missing_count = int(cleaned_dataframe[column].isna().sum())

        if missing_count == 0:
            continue

        selected_strategy = strategies.get(column)

        if selected_strategy is None:
            if pd.api.types.is_numeric_dtype(cleaned_dataframe[column]):
                selected_strategy = "median"
            else:
                selected_strategy = "mode"

        if selected_strategy == "median":
            fill_value = cleaned_dataframe[column].median()

        elif selected_strategy == "mean":
            fill_value = cleaned_dataframe[column].mean()

        elif selected_strategy == "mode":
            mode_values = cleaned_dataframe[column].mode()

            if mode_values.empty:
                continue

            fill_value = mode_values.iloc[0]

        elif selected_strategy == "constant":
            if f"{column}_value" not in strategies:
                raise ValueError(
                    f"Constant value is required for column '{column}'."
                )

            fill_value = strategies[f"{column}_value"]

        else:
            raise ValueError(
                f"Unsupported imputation strategy: {selected_strategy}"
            )

        if pd.isna(fill_value):
            continue

        cleaned_dataframe[column] = (
            cleaned_dataframe[column].fillna(fill_value)
        )

        report[column] = {
            "method": selected_strategy,
            "filled_count": missing_count
        }

    return cleaned_dataframe, report

def detect_wrong_data_types(dataframe: pd.DataFrame) -> list:
    suggestions = []

    for column in dataframe.columns:

        series = dataframe[column].dropna()

        if series.empty:
            continue

        # Only check text columns
        if not (
            pd.api.types.is_object_dtype(dataframe[column])
            or pd.api.types.is_string_dtype(dataframe[column])
        ):
            continue

        # Check whether values can be converted to numbers
        numeric_values = pd.to_numeric(series, errors="coerce")
        numeric_ratio = numeric_values.notna().mean()

        if numeric_ratio >= 0.90:
            suggestions.append({
                "id": f"convert_type_{column}",
                "type": "wrong_data_type",
                "column": column,
                "severity": "medium",
                "safe_for_auto": True,
                "recommended_action": "convert_numeric",
                "alternatives": [],
                "reason": (
                    f"{numeric_ratio:.0%} of non-missing values "
                    "can be converted to numbers."
                )
            })
            continue

        # Check whether values can be converted to dates
        datetime_values = pd.to_datetime(
            series,
            errors="coerce",
            format="mixed"
        )

        datetime_ratio = datetime_values.notna().mean()

        if datetime_ratio >= 0.90:
            suggestions.append({
                "id": f"convert_type_{column}",
                "type": "wrong_data_type",
                "column": column,
                "severity": "medium",
                "safe_for_auto": True,
                "recommended_action": "convert_datetime",
                "alternatives": [],
                "reason": (
                    f"{datetime_ratio:.0%} of non-missing values "
                    "can be converted to dates."
                )
            })

    return suggestions

def convert_data_types(
    dataframe: pd.DataFrame,
    conversions: dict
) -> tuple:

    cleaned_dataframe = dataframe.copy()
    report = {}

    for column, target_type in conversions.items():

        if column not in cleaned_dataframe.columns:
            continue

        try:
            if target_type == "numeric":

                converted = pd.to_numeric(
                    cleaned_dataframe[column],
                    errors="coerce"
                )

            elif target_type == "datetime":

                converted = pd.to_datetime(
                    cleaned_dataframe[column],
                    errors="coerce",
                    format="mixed"
                )

            else:
                continue

            cleaned_dataframe[column] = converted

            report[column] = {
                "converted_to": target_type,
                "converted_count": int(converted.notna().sum())
            }

        except (ValueError, TypeError):
            continue

    return cleaned_dataframe, report

# Execute selected cleaning operations in a fixed sequence.

def execute_cleaning_plan(
    dataframe: pd.DataFrame,
    plan: dict
) -> tuple:

    if not isinstance(plan, dict):
        raise ValueError("Cleaning plan must be a dictionary.")

    cleaned = dataframe.copy()
    report = {}

    # 1. Convert data types.
    conversions = plan.get("conversions", {})

    if not isinstance(conversions, dict):
        raise ValueError("Conversions must be a dictionary.")

    if conversions:
        cleaned, conversion_report = convert_data_types(
            cleaned, conversions
        )
        report["conversions"] = conversion_report

    # 2. Normalize selected text columns.
    if "normalize_text_columns" in plan:
        text_columns = plan["normalize_text_columns"]

        if not isinstance(text_columns, list):
            raise ValueError(
                "normalize_text_columns must be a list."
            )

        if text_columns:
            cleaned = normalize_text(cleaned, text_columns)
            report["text_normalization"] = text_columns

    elif plan.get("normalize_text", False):
        cleaned = normalize_text(cleaned)
        report["text_normalization"] = "applied"

    # 3. Remove duplicates.
    if plan.get("drop_duplicates", False):
        cleaned, removed_count = remove_duplicates(cleaned)
        report["duplicates_removed"] = removed_count

    # 4. Drop selected columns.
    columns_to_drop = plan.get("drop_columns", [])

    if not isinstance(columns_to_drop, list):
        raise ValueError("drop_columns must be a list.")

    if columns_to_drop:
        cleaned, dropped_columns = drop_columns(
            cleaned, columns_to_drop
        )
        report["columns_dropped"] = dropped_columns

    # 5. Impute selected columns.
    impute_columns = plan.get("impute_columns", {})

    if not isinstance(impute_columns, dict):
        raise ValueError("impute_columns must be a dictionary.")

    if impute_columns:
        cleaned, imputation_report = impute_missing_values(
            cleaned,
            columns=[
                column for column in impute_columns
                if column in cleaned.columns
                and not column.endswith("_value")
            ],
            strategies=impute_columns
        )

        report["imputation"] = imputation_report

    elif plan.get("impute_missing", False):
        cleaned, imputation_report = impute_missing_values(cleaned)
        report["imputation"] = imputation_report

    # Outliers are never automatically modified.
    report["outliers"] = "kept"

    return cleaned, report


# Build a cleaning plan from suggestions that are safe to apply automatically.

def build_auto_cleaning_plan(suggestions: list) -> tuple:
    """
    Build a cleaning plan using only suggestions marked safe_for_auto.
    Unsafe or unsupported suggestions require manual confirmation.
    """

    if not isinstance(suggestions, list):
        raise ValueError("Suggestions must be a list.")

    plan = {
        "conversions": {},
        "normalize_text_columns": [],
        "drop_duplicates": False,
        "drop_columns": [],
        "impute_columns": {}
    }

    needs_confirmation = []

    supported_actions = {
        "drop_duplicates",
        "normalize_text",
        "drop_column",
        "impute_median",
        "impute_mode",
        "convert_numeric",
        "convert_datetime"
    }

    for suggestion in suggestions:

        if not isinstance(suggestion, dict):
            needs_confirmation.append(suggestion)
            continue

        if suggestion.get("safe_for_auto") is not True:
            needs_confirmation.append(suggestion)
            continue

        action = suggestion.get("recommended_action")
        column = suggestion.get("column")

        if action not in supported_actions:
            needs_confirmation.append(suggestion)
            continue

        if action != "drop_duplicates" and column is None:
            needs_confirmation.append(suggestion)
            continue

        if action == "drop_duplicates":
            plan["drop_duplicates"] = True

        elif action == "normalize_text":
            if column not in plan["normalize_text_columns"]:
                plan["normalize_text_columns"].append(column)

        elif action == "drop_column":
            if column not in plan["drop_columns"]:
                plan["drop_columns"].append(column)

        elif action == "impute_median":
            plan["impute_columns"][column] = "median"

        elif action == "impute_mode":
            plan["impute_columns"][column] = "mode"

        elif action == "convert_numeric":
            plan["conversions"][column] = "numeric"

        elif action == "convert_datetime":
            plan["conversions"][column] = "datetime"

    return plan, needs_confirmation