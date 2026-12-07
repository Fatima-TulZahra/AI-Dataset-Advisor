import pandas as pd

from app.services.cleaner import (
    detect_duplicates,
    detect_missing_values,
    detect_text_inconsistencies,
    detect_constant_columns,
    detect_id_columns,
    detect_outliers,
    generate_cleaning_suggestions,
    remove_duplicates,
    normalize_text,
    drop_columns,
    impute_missing_values,
    detect_wrong_data_types,
    convert_data_types,
    execute_cleaning_plan,
    build_auto_cleaning_plan
)

def test_detect_duplicate_rows():

    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ali"],
        "Age": [20, 21, 20]
    })

    result = detect_duplicates(dataframe)

    assert result["count"] == 1
    assert result["type"] == "duplicates"
    assert result["safe_for_auto"] is True
    assert result["recommended_action"] == "drop_duplicates"


def test_detect_no_duplicate_rows():

    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ahmed"],
        "Age": [20, 21, 22]
    })

    result = detect_duplicates(dataframe)

    assert result == {}


def test_original_dataframe_remains_unchanged():

    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ali"],
        "Age": [20, 21, 20]
    })

    original_rows = len(dataframe)

    detect_duplicates(dataframe)

    assert len(dataframe) == original_rows

from app.services.cleaner import detect_missing_values


def test_detect_missing_numeric_values():

    dataframe = pd.DataFrame({
        "Age": [20, None, 22, 24],
        "Marks": [80, 90, None, 70]
    })

    result = detect_missing_values(dataframe)

    assert len(result) == 2

    assert result[0]["column"] == "Age"
    assert result[0]["recommended_action"] == "impute_median"
    assert result[0]["count"] == 1

    assert result[1]["column"] == "Marks"
    assert result[1]["recommended_action"] == "impute_median"


def test_detect_missing_categorical_values():

    dataframe = pd.DataFrame({
        "City": ["Lahore", None, "Karachi", "Lahore"]
    })

    result = detect_missing_values(dataframe)

    assert len(result) == 1
    assert result[0]["column"] == "City"
    assert result[0]["recommended_action"] == "impute_mode"
    assert result[0]["count"] == 1


def test_detect_high_missing_values():

    dataframe = pd.DataFrame({
        "Age": [20, None, None, None, None]
    })

    result = detect_missing_values(dataframe)

    assert len(result) == 1
    assert result[0]["recommended_action"] == "drop_column"
    assert result[0]["severity"] == "high"
    assert result[0]["missing_percentage"] == 80.0


def test_detect_no_missing_values():

    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ahmed"],
        "Age": [20, 21, 22]
    })

    result = detect_missing_values(dataframe)

    assert result == []


def test_missing_detection_does_not_modify_dataframe():

    dataframe = pd.DataFrame({
        "Age": [20, None, 22]
    })

    original_missing = dataframe["Age"].isna().sum()

    detect_missing_values(dataframe)

    assert dataframe["Age"].isna().sum() == original_missing


def test_detect_extra_whitespace():

    dataframe = pd.DataFrame({
        "Name": ["Ali", " Sara ", "Ahmed"]
    })

    result = detect_text_inconsistencies(dataframe)

    assert len(result) == 1
    assert result[0]["column"] == "Name"
    assert result[0]["whitespace_count"] == 1
    assert result[0]["recommended_action"] == "normalize_text"


def test_detect_inconsistent_capitalization():

    dataframe = pd.DataFrame({
        "City": ["Lahore", "lahore", "Karachi", "KARACHI"]
    })

    result = detect_text_inconsistencies(dataframe)

    assert len(result) == 1
    assert result[0]["case_variation_groups"] == 2


def test_detect_consistent_text():

    dataframe = pd.DataFrame({
        "City": ["Lahore", "Karachi", "Islamabad"]
    })

    result = detect_text_inconsistencies(dataframe)

    assert result == []

def test_text_detection_does_not_modify_dataframe():

    dataframe = pd.DataFrame({
        "Name": ["Ali", " Sara ", "Ahmed"]
    })

    original_values = dataframe["Name"].tolist()

    detect_text_inconsistencies(dataframe)

    assert dataframe["Name"].tolist() == original_values

def test_detect_constant_column():

    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ahmed"],
        "Country": ["Pakistan", "Pakistan", "Pakistan"]
    })

    result = detect_constant_columns(dataframe)

    assert len(result) == 1
    assert result[0]["column"] == "Country"
    assert result[0]["recommended_action"] == "drop_column"
    assert result[0]["safe_for_auto"] is True


def test_detect_multiple_constant_columns():

    dataframe = pd.DataFrame({
        "Country": ["Pakistan", "Pakistan", "Pakistan"],
        "Status": ["Active", "Active", "Active"],
        "Age": [20, 21, 22]
    })

    result = detect_constant_columns(dataframe)

    assert len(result) == 2


def test_detect_no_constant_columns():

    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ahmed"],
        "Age": [20, 21, 22]
    })

    result = detect_constant_columns(dataframe)

    assert result == []


def test_ignore_completely_empty_columns():

    dataframe = pd.DataFrame({
        "Age": [None, None, None]
    })

    result = detect_constant_columns(dataframe)

    assert result == []


def test_detect_id_like_column():
    dataframe = pd.DataFrame({
        "Student_ID": [101, 102, 103, 104, 105],
        "Marks": [80, 75, 90, 85, 70]
    })

    suggestions = detect_id_columns(dataframe)

    assert len(suggestions) == 1
    assert suggestions[0]["column"] == "Student_ID"
    assert suggestions[0]["recommended_action"] == "drop_column"
    assert suggestions[0]["safe_for_auto"] is False


def test_detect_uuid_column():
    dataframe = pd.DataFrame({
        "uuid": ["a1", "b2", "c3", "d4", "e5"]
    })

    suggestions = detect_id_columns(dataframe)

    assert len(suggestions) == 1


def test_ignore_normal_column():
    dataframe = pd.DataFrame({
        "Age": [20, 21, 22, 23, 24],
        "Marks": [80, 75, 90, 85, 70]
    })

    suggestions = detect_id_columns(dataframe)

    assert suggestions == []


def test_ignore_id_column_with_low_uniqueness():
    dataframe = pd.DataFrame({
        "Student_ID": [101, 101, 102, 102, 103]
    })

    suggestions = detect_id_columns(dataframe)

    assert suggestions == []

def test_detect_outliers():
    dataframe = pd.DataFrame({
        "Marks": [10, 12, 13, 14, 15, 16, 100]
    })

    suggestions = detect_outliers(dataframe)

    assert len(suggestions) == 1
    assert suggestions[0]["column"] == "Marks"
    assert suggestions[0]["count"] == 1
    assert suggestions[0]["recommended_action"] == "flag_outliers"
    assert suggestions[0]["safe_for_auto"] is False


def test_detect_no_outliers():
    dataframe = pd.DataFrame({
        "Marks": [10, 11, 12, 13, 14, 15]
    })

    suggestions = detect_outliers(dataframe)

    assert suggestions == []


def test_ignore_non_numeric_columns():
    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ahmed", "Fatima", "Zara"]
    })

    suggestions = detect_outliers(dataframe)

    assert suggestions == []


def test_ignore_columns_with_fewer_than_four_values():
    dataframe = pd.DataFrame({
        "Marks": [10, 20, 30]
    })

    suggestions = detect_outliers(dataframe)

    assert suggestions == []


def test_outlier_detection_does_not_modify_dataframe():
    dataframe = pd.DataFrame({
        "Marks": [10, 12, 13, 14, 15, 16, 100]
    })

    original = dataframe.copy()

    detect_outliers(dataframe)

    pd.testing.assert_frame_equal(dataframe, original)

def test_generate_all_cleaning_suggestions():
    dataframe = pd.DataFrame({
        "Student_ID": list(range(1, 20)) + [1],
        "Marks": list(range(50, 68)) + [1000, 50],
        "Category": (
            ["Ali", "ali ", "Sara", "Ahmed"] * 4
            + ["Fatima", "Zara", "Hina", "Ali"]
        ),
        "Age": list(range(20, 39)) + [20],
        "University": ["UET"] * 20
    })

    dataframe.loc[5, "Age"] = None

    suggestions = generate_cleaning_suggestions(dataframe)

    suggestion_types = [
        suggestion["type"]
        for suggestion in suggestions
    ]

    assert "duplicates" in suggestion_types
    assert "missing_values" in suggestion_types
    assert "text_inconsistency" in suggestion_types
    assert "constant_column" in suggestion_types
    assert "id_like_column" in suggestion_types
    assert "outliers" in suggestion_types


def test_generate_no_cleaning_suggestions():
    dataframe = pd.DataFrame({
        "Age": [20, 21, 22, 23, 24, 25],
        "Marks": [70, 75, 80, 85, 90, 95]
    })

    suggestions = generate_cleaning_suggestions(dataframe)

    assert suggestions == []


def test_generate_suggestions_does_not_modify_dataframe():
    dataframe = pd.DataFrame({
        "Student_ID": [101, 102, 103, 104, 105, 106],
        "Marks": [10, 12, 13, 14, 15, 100]
    })

    original = dataframe.copy()

    generate_cleaning_suggestions(dataframe)

    pd.testing.assert_frame_equal(dataframe, original)

def test_remove_duplicate_rows():
    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ali", "Ahmed"],
        "Age": [20, 21, 20, 22]
    })

    cleaned, removed_count = remove_duplicates(dataframe)

    assert len(cleaned) == 3
    assert removed_count == 1
    assert cleaned.duplicated().sum() == 0


def test_remove_multiple_duplicates():
    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ali", "Sara", "Ahmed"],
        "Age": [20, 21, 20, 21, 22]
    })

    cleaned, removed_count = remove_duplicates(dataframe)

    assert len(cleaned) == 3
    assert removed_count == 2


def test_remove_duplicates_when_none_exist():
    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ahmed"],
        "Age": [20, 21, 22]
    })

    cleaned, removed_count = remove_duplicates(dataframe)

    assert len(cleaned) == 3
    assert removed_count == 0


def test_remove_duplicates_does_not_modify_original():
    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara", "Ali"],
        "Age": [20, 21, 20]
    })

    original = dataframe.copy()

    remove_duplicates(dataframe)

    pd.testing.assert_frame_equal(dataframe, original)

def test_normalize_extra_whitespace():
    dataframe = pd.DataFrame({
        "Name": [" Ali ", " Sara  ", "Ahmed "]
    })

    cleaned = normalize_text(dataframe)

    assert cleaned["Name"].tolist() == [
        "ali", "sara", "ahmed"
    ]


def test_normalize_inconsistent_capitalization():
    dataframe = pd.DataFrame({
        "Gender": ["MALE", "Female", "male", "FEMALE"]
    })

    cleaned = normalize_text(dataframe)

    assert cleaned["Gender"].tolist() == [
        "male", "female", "male", "female"
    ]


def test_normalize_missing_values():
    dataframe = pd.DataFrame({
        "Name": [" Ali ", None, "SARA"]
    })

    cleaned = normalize_text(dataframe)

    assert cleaned["Name"].iloc[0] == "ali"
    assert pd.isna(cleaned["Name"].iloc[1])
    assert cleaned["Name"].iloc[2] == "sara"


def test_normalize_does_not_modify_original():
    dataframe = pd.DataFrame({
        "Name": [" Ali ", "SARA"]
    })

    original = dataframe.copy()

    normalize_text(dataframe)

    pd.testing.assert_frame_equal(dataframe, original)


def test_normalize_does_not_change_numeric_columns():
    dataframe = pd.DataFrame({
        "Name": [" ALI ", "SARA"],
        "Age": [20, 21]
    })

    cleaned = normalize_text(dataframe)

    assert cleaned["Age"].tolist() == [20, 21]

def test_drop_selected_column():
    dataframe = pd.DataFrame({
        "Student_ID": [101, 102, 103],
        "Name": ["Ali", "Sara", "Ahmed"],
        "Age": [20, 21, 22]
    })

    cleaned, removed = drop_columns(
        dataframe, ["Student_ID"]
    )

    assert "Student_ID" not in cleaned.columns
    assert list(cleaned.columns) == ["Name", "Age"]
    assert removed == ["Student_ID"]


def test_drop_multiple_columns():
    dataframe = pd.DataFrame({
        "ID": [1, 2, 3],
        "Name": ["Ali", "Sara", "Ahmed"],
        "Age": [20, 21, 22],
        "City": ["Lahore", "Karachi", "Gujranwala"]
    })

    cleaned, removed = drop_columns(
        dataframe, ["ID", "City"]
    )

    assert list(cleaned.columns) == ["Name", "Age"]
    assert removed == ["ID", "City"]


def test_ignore_invalid_column_names():
    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara"],
        "Age": [20, 21]
    })

    cleaned, removed = drop_columns(
        dataframe, ["Unknown"]
    )

    assert list(cleaned.columns) == ["Name", "Age"]
    assert removed == []


def test_drop_columns_does_not_modify_original():
    dataframe = pd.DataFrame({
        "ID": [1, 2, 3],
        "Name": ["Ali", "Sara", "Ahmed"]
    })

    original = dataframe.copy()

    drop_columns(dataframe, ["ID"])

    pd.testing.assert_frame_equal(dataframe, original)


def test_drop_all_selected_columns():
    dataframe = pd.DataFrame({
        "ID": [1, 2, 3],
        "Name": ["Ali", "Sara", "Ahmed"]
    })

    cleaned, removed = drop_columns(
        dataframe, ["ID", "Name"]
    )

    assert cleaned.empty
    assert list(cleaned.columns) == []
    assert removed == ["ID", "Name"]

def test_impute_numeric_missing_values():
    dataframe = pd.DataFrame({
        "Age": [20, 25, None, 30]
    })

    cleaned, report = impute_missing_values(dataframe)

    assert cleaned["Age"].iloc[2] == 25
    assert report["Age"]["method"] == "median"
    assert report["Age"]["filled_count"] == 1


def test_impute_categorical_missing_values():
    dataframe = pd.DataFrame({
        "City": ["Lahore", "Karachi", None, "Lahore"]
    })

    cleaned, report = impute_missing_values(dataframe)

    assert cleaned["City"].iloc[2] == "Lahore"
    assert report["City"]["method"] == "mode"
    assert report["City"]["filled_count"] == 1


def test_impute_multiple_columns():
    dataframe = pd.DataFrame({
        "Age": [20, None, 30],
        "City": ["Lahore", None, "Lahore"]
    })

    cleaned, report = impute_missing_values(dataframe)

    assert cleaned["Age"].isna().sum() == 0
    assert cleaned["City"].isna().sum() == 0
    assert report["Age"]["method"] == "median"
    assert report["City"]["method"] == "mode"


def test_skip_completely_empty_column():
    dataframe = pd.DataFrame({
        "Age": [None, None, None]
    })

    cleaned, report = impute_missing_values(dataframe)

    assert cleaned["Age"].isna().sum() == 3
    assert "Age" not in report


def test_no_missing_values():
    dataframe = pd.DataFrame({
        "Age": [20, 25, 30],
        "City": ["Lahore", "Karachi", "Islamabad"]
    })

    cleaned, report = impute_missing_values(dataframe)

    assert report == {}
    pd.testing.assert_frame_equal(cleaned, dataframe)


def test_imputation_does_not_modify_original():
    dataframe = pd.DataFrame({
        "Age": [20, None, 30],
        "City": ["Lahore", None, "Karachi"]
    })

    original = dataframe.copy()

    impute_missing_values(dataframe)

    pd.testing.assert_frame_equal(dataframe, original)

def test_detect_numeric_text_column():
    dataframe = pd.DataFrame({
        "Age": ["20", "25", "30", "35"]
    })

    suggestions = detect_wrong_data_types(dataframe)

    assert len(suggestions) == 1
    assert suggestions[0]["column"] == "Age"
    assert suggestions[0]["recommended_action"] == "convert_numeric"


def test_detect_datetime_text_column():
    dataframe = pd.DataFrame({
        "Date": [
            "2026-01-01",
            "2026-02-01",
            "2026-03-01",
            "2026-04-01"
        ]
    })

    suggestions = detect_wrong_data_types(dataframe)

    assert len(suggestions) == 1
    assert suggestions[0]["column"] == "Date"
    assert suggestions[0]["recommended_action"] == "convert_datetime"


def test_ignore_column_below_90_percent_numeric():
    dataframe = pd.DataFrame({
        "Age": [
            "20", "25", "30", "35",
            "40", "45", "50", "55",
            "invalid", "invalid"
        ]
    })

    suggestions = detect_wrong_data_types(dataframe)

    assert suggestions == []


def test_ignore_already_numeric_column():
    dataframe = pd.DataFrame({
        "Age": [20, 25, 30, 35]
    })

    suggestions = detect_wrong_data_types(dataframe)

    assert suggestions == []


def test_ignore_completely_empty_column():
    dataframe = pd.DataFrame({
        "Age": [None, None, None]
    })

    suggestions = detect_wrong_data_types(dataframe)

    assert suggestions == []


def test_wrong_data_type_detection_does_not_modify_original():
    dataframe = pd.DataFrame({
        "Age": ["20", "25", "30"]
    })

    original = dataframe.copy()

    detect_wrong_data_types(dataframe)

    pd.testing.assert_frame_equal(dataframe, original)

def test_generate_suggestions_includes_wrong_data_types():
    dataframe = pd.DataFrame({
        "Age": ["20", "25", "30", "35"]
    })

    suggestions = generate_cleaning_suggestions(dataframe)

    assert any(
        suggestion["column"] == "Age"
        and suggestion["recommended_action"] == "convert_numeric"
        for suggestion in suggestions
    )

def test_convert_text_to_numeric():
    dataframe = pd.DataFrame({
        "Age": ["20", "25", "30"]
    })

    cleaned, report = convert_data_types(
        dataframe,
        {"Age": "numeric"}
    )

    assert pd.api.types.is_numeric_dtype(cleaned["Age"])
    assert cleaned["Age"].tolist() == [20, 25, 30]
    assert report["Age"]["converted_to"] == "numeric"
    assert report["Age"]["converted_count"] == 3


def test_convert_text_to_datetime():
    dataframe = pd.DataFrame({
        "Date": ["2026-01-01", "2026-02-01", "2026-03-01"]
    })

    cleaned, report = convert_data_types(
        dataframe,
        {"Date": "datetime"}
    )

    assert pd.api.types.is_datetime64_any_dtype(cleaned["Date"])
    assert report["Date"]["converted_to"] == "datetime"
    assert report["Date"]["converted_count"] == 3


def test_invalid_numeric_values_become_missing():
    dataframe = pd.DataFrame({
        "Age": ["20", "invalid", "30"]
    })

    cleaned, report = convert_data_types(
        dataframe,
        {"Age": "numeric"}
    )

    assert cleaned["Age"].iloc[0] == 20
    assert pd.isna(cleaned["Age"].iloc[1])
    assert cleaned["Age"].iloc[2] == 30
    assert report["Age"]["converted_count"] == 2


def test_ignore_unknown_column():
    dataframe = pd.DataFrame({
        "Age": ["20", "25"]
    })

    cleaned, report = convert_data_types(
        dataframe,
        {"Salary": "numeric"}
    )

    pd.testing.assert_frame_equal(cleaned, dataframe)
    assert report == {}


def test_ignore_unsupported_conversion_type():
    dataframe = pd.DataFrame({
        "Age": ["20", "25"]
    })

    cleaned, report = convert_data_types(
        dataframe,
        {"Age": "boolean"}
    )

    pd.testing.assert_frame_equal(cleaned, dataframe)
    assert report == {}


def test_conversion_does_not_modify_original():
    dataframe = pd.DataFrame({
        "Age": ["20", "25", "30"]
    })

    original = dataframe.copy()

    convert_data_types(dataframe, {"Age": "numeric"})

    pd.testing.assert_frame_equal(dataframe, original)

def test_execute_complete_cleaning_plan():
    dataframe = pd.DataFrame({
        "Age": ["20", None, "30", "20"],
        "City": [" Lahore ", "Karachi", "Lahore", " Lahore "]
    })

    plan = {
        "conversions": {"Age": "numeric"},
        "normalize_text": True,
        "drop_duplicates": True,
        "impute_missing": True
    }

    cleaned, report = execute_cleaning_plan(dataframe, plan)

    assert len(cleaned) == 3
    assert cleaned["Age"].isna().sum() == 0
    assert cleaned["Age"].tolist() == [20, 25, 30]
    assert cleaned["City"].tolist() == ["lahore", "karachi", "lahore"]
    assert report["duplicates_removed"] == 1
    assert report["outliers"] == "kept"

def test_pipeline_drops_selected_columns():
    dataframe = pd.DataFrame({
        "Name": ["Ali", "Sara"],
        "CustomerID": [101, 102]
    })

    plan = {
        "drop_columns": ["CustomerID"]
    }

    cleaned, report = execute_cleaning_plan(dataframe, plan)

    assert list(cleaned.columns) == ["Name"]
    assert report["columns_dropped"] == ["CustomerID"]

def test_pipeline_with_empty_plan():
    dataframe = pd.DataFrame({
        "Age": [20, 25, 30]
    })

    cleaned, report = execute_cleaning_plan(dataframe, {})

    pd.testing.assert_frame_equal(cleaned, dataframe)
    assert report["outliers"] == "kept"

def test_pipeline_does_not_modify_original():
    dataframe = pd.DataFrame({
        "Age": ["20", None, "30"],
        "City": ["Lahore", "Karachi", "Lahore"]
    })

    original = dataframe.copy()

    plan = {
        "conversions": {"Age": "numeric"},
        "normalize_text": True,
        "impute_missing": True
    }

    execute_cleaning_plan(dataframe, plan)

    pd.testing.assert_frame_equal(dataframe, original)

# Test selected-column text normalization.

def test_normalize_selected_columns():

    dataframe = pd.DataFrame({
        "Name": [" ALI ", "SARA "],
        "City": [" LAHORE ", "KARACHI "]
    })

    cleaned = normalize_text(dataframe, ["Name"])

    assert cleaned["Name"].tolist() == ["ali", "sara"]
    assert cleaned["City"].tolist() == [" LAHORE ", "KARACHI "]


# Test selected-column missing value imputation.

def test_impute_selected_columns():

    dataframe = pd.DataFrame({
        "Age": [20, None, 30],
        "Marks": [80, None, 90]
    })

    cleaned, report = impute_missing_values(
        dataframe,
        columns=["Age"]
    )

    assert cleaned["Age"].isna().sum() == 0
    assert cleaned["Marks"].isna().sum() == 1
    assert list(report.keys()) == ["Age"]


# Test different imputation strategies.

def test_impute_with_selected_strategies():

    dataframe = pd.DataFrame({
        "Age": [20, None, 30],
        "City": ["Lahore", None, "Karachi"]
    })

    cleaned, report = impute_missing_values(
        dataframe,
        strategies={
            "Age": "mean",
            "City": "constant",
            "City_value": "Unknown"
        }
    )

    assert cleaned["Age"].iloc[1] == 25
    assert cleaned["City"].iloc[1] == "Unknown"
    assert report["Age"]["method"] == "mean"
    assert report["City"]["method"] == "constant"


# Test the generated automatic cleaning plan.

def test_build_auto_cleaning_plan():

    suggestions = [
        {
            "safe_for_auto": True,
            "recommended_action": "drop_duplicates"
        },
        {
            "safe_for_auto": True,
            "recommended_action": "impute_median",
            "column": "Age"
        },
        {
            "safe_for_auto": True,
            "recommended_action": "normalize_text",
            "column": "City"
        },
        {
            "safe_for_auto": False,
            "recommended_action": "flag_outliers",
            "column": "Marks"
        }
    ]

    plan, needs_confirmation = build_auto_cleaning_plan(suggestions)

    assert plan["drop_duplicates"] is True
    assert plan["impute_columns"]["Age"] == "median"
    assert "City" in plan["normalize_text_columns"]
    assert len(needs_confirmation) == 1


# Test automatic plan execution.

def test_execute_auto_cleaning_plan():

    dataframe = pd.DataFrame({
        "Age": ["20", None, "30", "20"],
        "City": [" Lahore ", "KARACHI", "Lahore", " Lahore "]
    })

    suggestions = [
        {
            "safe_for_auto": True,
            "recommended_action": "convert_numeric",
            "column": "Age"
        },
        {
            "safe_for_auto": True,
            "recommended_action": "normalize_text",
            "column": "City"
        },
        {
            "safe_for_auto": True,
            "recommended_action": "drop_duplicates",
            "column": None
        },
        {
            "safe_for_auto": True,
            "recommended_action": "impute_median",
            "column": "Age"
        }
    ]

    plan, needs_confirmation = build_auto_cleaning_plan(suggestions)

    cleaned, report = execute_cleaning_plan(dataframe, plan)

    assert needs_confirmation == []
    assert len(cleaned) == 3
    assert cleaned["Age"].isna().sum() == 0
    assert cleaned["City"].tolist() == ["lahore", "karachi", "lahore"]
    assert report["duplicates_removed"] == 1

# Final tests for automatic cleaning plan compatibility and edge cases.


def test_auto_cleaning_plan_compatibility():

    dataframe = pd.DataFrame({
        "Age": ["20", None, "30", "20"],
        "City": [" Lahore ", "KARACHI", "Lahore", " Lahore "]
    })

    suggestions = generate_cleaning_suggestions(dataframe)

    plan, needs_confirmation = build_auto_cleaning_plan(suggestions)

    cleaned, report = execute_cleaning_plan(dataframe, plan)

    assert isinstance(plan, dict)
    assert len(cleaned) == 3
    assert cleaned["Age"].isna().sum() == 0
    assert cleaned["City"].tolist() == [
        "lahore", "karachi", "lahore"
    ]

    assert needs_confirmation == []

    assert report["duplicates_removed"] == 1
    assert report["outliers"] == "kept"


def test_auto_plan_keeps_unsafe_suggestions_for_confirmation():

    suggestions = [
        {
            "safe_for_auto": False,
            "recommended_action": "flag_outliers",
            "column": "Marks"
        }
    ]

    plan, needs_confirmation = build_auto_cleaning_plan(suggestions)

    assert plan["drop_duplicates"] is False
    assert len(needs_confirmation) == 1


def test_auto_plan_handles_unsupported_actions():

    suggestions = [
        {
            "safe_for_auto": True,
            "recommended_action": "winsorize",
            "column": "Marks"
        }
    ]

    plan, needs_confirmation = build_auto_cleaning_plan(suggestions)

    assert len(needs_confirmation) == 1
    assert plan["drop_duplicates"] is False


def test_auto_plan_with_no_suggestions():

    plan, needs_confirmation = build_auto_cleaning_plan([])

    assert plan["conversions"] == {}
    assert plan["normalize_text_columns"] == []
    assert plan["drop_duplicates"] is False
    assert plan["drop_columns"] == []
    assert plan["impute_columns"] == {}
    assert needs_confirmation == []


def test_empty_dataframe_missing_detection():

    dataframe = pd.DataFrame({
        "Age": pd.Series(dtype="float64")
    })

    assert detect_missing_values(dataframe) == []


def test_all_missing_column_is_not_imputed():

    dataframe = pd.DataFrame({
        "Age": [None, None, None]
    })

    cleaned, report = impute_missing_values(dataframe)

    assert cleaned["Age"].isna().all()
    assert report == {}


def test_unsupported_imputation_strategy():

    dataframe = pd.DataFrame({
        "Age": [20, None, 30]
    })

    try:
        impute_missing_values(
            dataframe,
            strategies={"Age": "unsupported"}
        )
        assert False, "Expected ValueError"

    except ValueError as error:
        assert "Unsupported imputation strategy" in str(error)


def test_constant_imputation_without_value():

    dataframe = pd.DataFrame({
        "City": ["Lahore", None, "Karachi"]
    })

    try:
        impute_missing_values(
            dataframe,
            strategies={"City": "constant"}
        )
        assert False, "Expected ValueError"

    except ValueError as error:
        assert "Constant value is required" in str(error)


def test_invalid_cleaning_plan_type():

    dataframe = pd.DataFrame({
        "Age": [20, 25, 30]
    })

    try:
        execute_cleaning_plan(dataframe, [])
        assert False, "Expected ValueError"

    except ValueError as error:
        assert "dictionary" in str(error)


def test_invalid_drop_columns_plan():

    dataframe = pd.DataFrame({
        "Age": [20, 25, 30]
    })

    try:
        execute_cleaning_plan(
            dataframe,
            {"drop_columns": "Age"}
        )
        assert False, "Expected ValueError"

    except ValueError as error:
        assert "list" in str(error)


def test_auto_plan_does_not_modify_original_dataframe():

    dataframe = pd.DataFrame({
        "Age": ["20", None, "30", "20"],
        "City": [" Lahore ", "KARACHI", "Lahore", " Lahore "]
    })

    original = dataframe.copy()

    suggestions = generate_cleaning_suggestions(dataframe)

    plan, needs_confirmation = build_auto_cleaning_plan(suggestions)

    execute_cleaning_plan(dataframe, plan)

    pd.testing.assert_frame_equal(dataframe, original)


def test_auto_plan_does_not_execute_unsafe_operations():

    dataframe = pd.DataFrame({
        "Marks": [10, 12, 13, 14, 15, 16, 100]
    })

    suggestions = generate_cleaning_suggestions(dataframe)

    plan, needs_confirmation = build_auto_cleaning_plan(suggestions)

    cleaned, report = execute_cleaning_plan(dataframe, plan)

    assert len(needs_confirmation) > 0
    assert cleaned["Marks"].tolist() == dataframe["Marks"].tolist()
    assert report["outliers"] == "kept"