from datetime import datetime, timedelta, timezone

import jwt

from app.core.config import Settings
from app.core.retention import purge_triage
from app.models import TriageSession


def test_forged_or_unknown_code_is_rejected(client):
    forged = jwt.encode({"typ": "rx", "rx": "x"}, "wrong-secret-" * 4, algorithm="HS256")
    unknown = jwt.encode({"typ": "rx", "rx": "x"}, Settings().jwt_secret, algorithm="HS256")
    for token in (forged, unknown, "junk"):
        assert client.get(f"/api/v1/prescriptions/verify/{token}").status_code == 404


def test_retention_deletes_only_old_records(db):
    now = datetime.now(timezone.utc)
    db.add(TriageSession(input_hash="old", created_at=now - timedelta(days=100)))
    db.add(TriageSession(input_hash="new", created_at=now))
    db.commit()
    assert purge_triage(db, 0) == 0
    assert purge_triage(db, 90) == 1
    assert [t.input_hash for t in db.query(TriageSession).all()] == ["new"]


def test_issued_prescription_pdf_and_public_check(client, make, db):
    from app.models import Prescription
    from app.modules.prescriptions.router import _generate_prescription_pdf, _verify_url

    doctor = make.doctor("qr@x.com", name="Dr QR")
    patient = make.user("qrp@x.com", "patient")
    rx = Prescription(patient_id=patient.id, doctor_id=doctor.id, status="issued",
                      medications=[{"name": "Sample", "dosage": "1"}])
    db.add(rx); db.commit()
    assert _generate_prescription_pdf(rx, db).startswith(b"%PDF")
    res = client.get(f"/api/v1/prescriptions/verify/{_verify_url(rx).rsplit('/', 1)[1]}")
    assert res.status_code == 200
    assert res.json()["status"] == "issued" and "patient_name" not in res.json()
