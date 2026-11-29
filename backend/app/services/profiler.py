import pandas as pd
import numpy as np

def detect_column_type(series: pd.Series) -> str:

    if pd.api.types.is_bool_dtype(series):
        return "boolean"

    if pd.api.types.is_numeric_dtype(series):
        return "numeric"

    if pd.api.types.is_datetime64_any_dtype(series):
        return "datetime"

    # Detect dates stored as strings
    if series.notna().any():

        values = series.dropna().astype(str)

        date_pattern = (
            r"\d{4}-\d{1,2}-\d{1,2}"
            r"|\d{1,2}-\d{1,2}-\d{2,4}"
            r"|\d{1,2}/\d{1,2}/\d{2,4}"
        )

        if values.str.fullmatch(date_pattern).all():

            converted_dates = pd.to_datetime(
                values,
                errors="coerce"
            )

            if converted_dates.notna().all():
                return "datetime"

    # Categorical detection must be outside datetime detection
    if series.nunique() <= 20:
        return "categorical"

    return "text"

def profile_dataset(dataframe: pd.DataFrame) -> dict:

    # 1. Dataset shape
    total_rows, total_columns = dataframe.shape

    # 2. Memory usage in MB
    memory_usage = dataframe.memory_usage(deep=True).sum()
    memory_usage_mb = float(memory_usage / (1024 * 1024))

    # 3. Duplicate rows
    duplicate_rows = int(dataframe.duplicated().sum())
    #4. Missing values analysis
    missing_values = dataframe.isnull().sum()
    
    missing_percentage = (
        dataframe.isnull().sum() / max(total_rows, 1)) * 100
    
    total_missing = int(missing_values.sum())
    
    overall_missing_percentage = (
        total_missing / max(total_rows * total_columns, 1)) * 100

    # 5. Column information
    column_info = {}

    for column in dataframe.columns:
        column_info[column] = {
            "data_type": detect_column_type(dataframe[column]),
            "unique_count": int(dataframe[column].nunique()),
            "sample_values": dataframe[column].dropna().head(5).tolist()
    }

    # 6. Numerical statistics
    numeric_statistics = {}
    
    numeric_columns = dataframe.select_dtypes(include=np.number).columns 
    
    for column in numeric_columns:
        mean_value = dataframe[column].mean()
        median_value = dataframe[column].median()
        std_value = dataframe[column].std()
        min_value = dataframe[column].min()
        max_value = dataframe[column].max()
        
        numeric_statistics[column] = {
            "mean": None if pd.isna(mean_value) else float(mean_value),
            "median": None if pd.isna(median_value) else float(median_value),
            "std": None if pd.isna(std_value) else float(std_value),
            "min": None if pd.isna(min_value) else float(min_value),
            "max": None if pd.isna(max_value) else float(max_value)
        }

    profile = {
        "rows": int(total_rows),
        "columns": int(total_columns),
        "memory_usage_mb": round(memory_usage_mb, 2),
        "duplicate_rows": duplicate_rows,
        "missing_values": missing_values.to_dict(),
        "total_missing": total_missing,
        "missing_percentage": missing_percentage.round(2).to_dict(),
        "overall_missing_percentage": round(float(overall_missing_percentage), 2),
        "column_info": column_info,
        "numeric_statistics": numeric_statistics
    }

    return profile


#Test the function--- temporarily add
if __name__ == "__main__":

    data = {
        "Name": ["Ali", "Sara", "Ahmed", "Ali"],
        "Age": [20, None, 22, 20],
        "Marks": [85, 90, 75, 85]
    }

    dataframe = pd.DataFrame(data)

    result = profile_dataset(dataframe)

    print(result)
