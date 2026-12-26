import pytest

from app.modules.admin.router import _real_bmdc


@pytest.mark.parametrize("value", [None, "", "   ", "BMDC-VERIFIED"])
def test_placeholder_is_not_a_registration_number(value):
    assert _real_bmdc(value) is None


def test_entered_number_is_kept():
    assert _real_bmdc(" A-54321 ") == "A-54321"
