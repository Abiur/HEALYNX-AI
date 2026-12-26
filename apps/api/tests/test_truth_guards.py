import pytest

from app.models import Observation, TriageSession
from app.modules.ai.service import UNASSESSED, _build_plain_summary, _recommend_specialist
from app.modules.ml import router as ml
from app.modules.navigator.service import red_flag_check
from tests.conftest import auth


def test_ml_auth_length_guard_and_metrics_fallback(client, make, monkeypatch):
    assert client.post("/api/v1/ml/predict", json={"text": "cbc report"}).status_code == 401
    assert client.get("/api/v1/ml/explainability").status_code == 401
    assert client.get("/api/v1/ml/explainability", headers=auth(make.user("p@x.com"))).status_code == 403
    h = auth(make.user("a@x.com", "super_admin"))
    assert client.post("/api/v1/ml/predict", headers=h, json={"text": "a" * 20_001}).status_code == 422
    monkeypatch.setattr(ml, "METRICS_PATH", "/nonexistent.json")
    t = client.get("/api/v1/ml/evaluation", headers=h).json()["test_metrics"]
    assert t["accuracy"] == t["f1_macro"] == t["confusion_matrix"] == "Not Evaluated"


def test_summary_never_marks_unassessed_as_normal():
    rec = {"abnormal_count": 0, "unassessed_count": 1, "specialty_title": "GP", "reason": "r"}
    assert UNASSESSED["en"] in _build_plain_summary([{}], rec)
    assert "nothing was assessed" in _build_plain_summary([], {**rec, "unassessed_count": 0})


def test_red_flag_negation_and_synonyms():
    for t in ("no chest pain or shortness of breath today", "I don't have any severe bleeding", "no history of stroke", "খিঁচুনি হয়নি"):
        assert not red_flag_check(t)["emergency"], t
    for t in ("severe breathing difficulty", "he can’t breathe", "no, severe bleeding", "not sure if this is a stroke",
              "no chest pain but he is unconscious", "শ্বাস নিতে পারছি না", "no suicide plan"):
        assert red_flag_check(t)["emergency"], t


def test_system_status_and_ocr_fields(client, make):
    from app.modules.documents.service import parse_report
    assert client.get("/api/v1/admin/system-status").status_code == 401
    assert client.get("/api/v1/admin/system-status", headers=auth(make.user("p@x.com"))).status_code == 403
    body = client.get("/api/v1/admin/system-status", headers=auth(make.user("a@x.com", "super_admin"))).json()
    assert body["ml_artifact"]["ok"] and body["ai_provider"]["ok"] is False
    assert parse_report("Hemoglobin 13.5 g/dL 12.0 - 16.0")["rows"][0]["original_text"].startswith("Hemoglobin")


def test_every_ml_route_is_staff_only(client, make):
    patient = auth(make.user("p2@x.com"))
    for path in ("overview", "datasets", "datasets/doc_types", "pipeline", "ocr-pipeline", "ai-pipeline",
                 "models", "evaluation", "experiments", "explainability"):
        assert client.get(f"/api/v1/ml/{path}").status_code == 401, path
        assert client.get(f"/api/v1/ml/{path}", headers=patient).status_code == 403, path


def test_triage_does_not_store_symptom_text(client, db):
    assert client.post("/api/v1/navigator/triage", json={"text": "mild headache for two days"}).status_code == 200
    row = db.query(TriageSession).one()
    assert row.raw_text is None and row.input_hash
    assert "headache for two days" not in str(row.result_json)


@pytest.mark.parametrize("low,flagged,status,unassessed", [
    (True, False, "unverified", 1), (True, False, "patient_confirmed", 1), (False, True, "unverified", 1),
    (True, False, "doctor_verified", 0), (False, False, "unverified", 0)])
def test_unreliable_values_are_not_normal(db, low, flagged, status, unassessed):
    o = Observation(test_code="HGB", value_num=14.0, value_raw="14", ref_low=12.0, ref_high=16.0,
                    low_confidence=low, flagged_wrong=flagged, status=status)
    assert _recommend_specialist(db, [o])["unassessed_count"] == unassessed
