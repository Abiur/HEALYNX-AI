from app.core.config import WEAK_SECRETS, Settings
from app.modules.admin.router import _csv_safe


def test_public_default_secrets_are_never_used():
    for weak in WEAK_SECRETS:
        assert Settings(app_env="dev", jwt_secret=weak).jwt_secret not in WEAK_SECRETS


def test_otp_is_not_returned_unless_switched_on(client, make, monkeypatch):
    from app.core.config import settings

    make.user("victim@x.com", "patient")
    monkeypatch.setattr(settings, "show_dev_otp", False)
    res = client.post("/api/v1/auth/forgot-password", json={"email": "victim@x.com"})
    assert res.status_code == 200 and "dev_otp" not in res.json()


def test_csv_formula_is_neutralised():
    assert _csv_safe("=HYPERLINK(1)") == "'=HYPERLINK(1)"
    assert _csv_safe("docs ok") == "docs ok"
