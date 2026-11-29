import pandas as pd

from app.services.profiler import profile_dataset


def test_profile_dataset_shape():

    data = {
        "Name": ["Ali", "Sara", "Ahmed"],
        "Age": [20, 21, 22],
        "Marks": [85, 90, 95]
    }

    dataframe = pd.DataFrame(data)

    result = profile_dataset(dataframe)

    assert result["rows"] == 3
    assert result["columns"] == 3

def test_profile_duplicate_rows():

    data = {
        "Name": ["Ali", "Sara", "Ali"],
        "Age": [20, 21, 20]
    }

    dataframe = pd.DataFrame(data)

    result = profile_dataset(dataframe)

    assert result["duplicate_rows"] == 1

def test_profile_missing_values():

    data = {
        "Name": ["Ali", "Sara", "Ahmed"],
        "Age": [20, None, 22],
        "Marks": [85, 90, None]
    }

    dataframe = pd.DataFrame(data)

    result = profile_dataset(dataframe)

    assert result["total_missing"] == 2
    assert result["missing_values"]["Age"] == 1
    assert result["missing_values"]["Marks"] == 1
    assert result["overall_missing_percentage"] == 22.22

def test_profile_column_info():

    data = {
        "Name": ["Ali", "Sara", "Ahmed"],
        "Age": [20, 21, 22]
    }

    dataframe = pd.DataFrame(data)

    result = profile_dataset(dataframe)

    assert result["column_info"]["Name"]["data_type"] == "categorical"
    assert result["column_info"]["Age"]["data_type"] == "numeric"

    assert result["column_info"]["Name"]["unique_count"] == 3

    assert result["column_info"]["Name"]["sample_values"] == [
        "Ali", "Sara", "Ahmed"
    ]

def test_profile_numeric_statistics():

    data = {
        "Age": [20, 30, 40],
        "Marks": [60, 70, 80]
    }

    dataframe = pd.DataFrame(data)

    result = profile_dataset(dataframe)

    assert result["numeric_statistics"]["Age"]["mean"] == 30
    assert result["numeric_statistics"]["Age"]["median"] == 30
    assert result["numeric_statistics"]["Age"]["min"] == 20
    assert result["numeric_statistics"]["Age"]["max"] == 40

    assert result["numeric_statistics"]["Marks"]["mean"] == 70
    assert result["numeric_statistics"]["Marks"]["median"] == 70

    assert result["numeric_statistics"]["Age"]["std"] == 10
    assert result["numeric_statistics"]["Marks"]["std"] == 10

def test_profile_without_numeric_columns():

    data = {
        "Name": ["Ali", "Sara", "Ahmed"],
        "City": ["Lahore", "Karachi", "Islamabad"]
    }

    dataframe = pd.DataFrame(data)

    result = profile_dataset(dataframe)

    assert result["numeric_statistics"] == {}

def test_profile_single_numeric_value():

    data = {
        "Age": [25]
    }

    dataframe = pd.DataFrame(data)

    result = profile_dataset(dataframe)

    assert result["numeric_statistics"]["Age"]["mean"] == 25
    assert result["numeric_statistics"]["Age"]["median"] == 25
    assert result["numeric_statistics"]["Age"]["std"] is None
    assert result["numeric_statistics"]["Age"]["min"] == 25
    assert result["numeric_statistics"]["Age"]["max"] == 25

def test_profile_all_missing_numeric_column():

    data = {
    "Age": [float("nan"), float("nan"), float("nan")]
    }

    dataframe = pd.DataFrame(data)

    result = profile_dataset(dataframe)

    stats = result["numeric_statistics"]["Age"]

    assert stats["mean"] is None
    assert stats["median"] is None
    assert stats["std"] is None
    assert stats["min"] is None
    assert stats["max"] is None

def test_detect_datetime_column():

    dataframe = pd.DataFrame({
        "Joining_Date": [
            "2024-01-15",
            "2024-02-20",
            "2024-03-25"
        ]
    })

    result = profile_dataset(dataframe)

    assert result["column_info"]["Joining_Date"]["data_type"] == "datetime"