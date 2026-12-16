import pathlib
import re


def test_packages_the_models_need_at_load_time_are_listed():
    """GLiNER's tokenizer is converted from spm.model at load time, which needs protobuf.
    Without it the model fails to load and only the regex rules produce entities."""
    text = pathlib.Path(__file__).with_name("requirements.txt").read_text()
    names = {re.split(r"[<>=\[ ]", line.strip())[0] for line in text.splitlines() if line.strip()}
    assert {"protobuf", "sentencepiece"} <= names
