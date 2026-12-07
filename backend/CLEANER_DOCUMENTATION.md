# Cleaning Engine Documentation

## 1. Overview

The cleaning engine detects common dataset quality issues,
generates cleaning suggestions, and executes selected cleaning
operations.

The original DataFrame is preserved during cleaning operations.

## 2. Detection Functions

- detect_duplicates()
- detect_missing_values()
- detect_text_inconsistencies()
- detect_constant_columns()
- detect_id_columns()
- detect_outliers()
- detect_wrong_data_types()
- generate_cleaning_suggestions()

## 3. Cleaning Operations

- remove_duplicates()
- normalize_text()
- drop_columns()
- impute_missing_values()
- convert_data_types()

## 4. Supported Imputation Strategies

- Median
- Mean
- Mode
- Constant value

Completely empty columns are skipped during imputation.

Unsupported strategies raise ValueError.

## 5. Automatic Cleaning Workflow

1. Generate cleaning suggestions.
2. Pass suggestions to build_auto_cleaning_plan().
3. Safe operations are added to the automatic plan.
4. Unsafe or unsupported operations are returned separately
   for manual confirmation.
5. Pass the generated plan to execute_cleaning_plan().
6. Receive the cleaned DataFrame and execution report.

## 6. Automatic Cleaning Operations

- Duplicate removal
- Selected text normalization
- Missing-value imputation
- Selected column removal
- Numeric conversion
- Datetime conversion

## 7. Operations Requiring Confirmation

- Outlier handling
- ID-like column removal
- Unsupported cleaning actions

These operations are not automatically executed.

## 8. Data Safety

- Original DataFrame is not modified.
- Cleaning operations work on a copy.
- Invalid plan structures raise errors.
- Unsupported imputation strategies raise errors.
- Outliers are preserved by default.

## 9. Testing

The cleaning engine is tested for:

- Detection functions
- Cleaning operations
- Automatic plan generation
- Automatic plan execution
- Plan compatibility
- Edge cases
- Invalid strategies and plans
- Original DataFrame preservation

Run the backend tests using:

pytest -q