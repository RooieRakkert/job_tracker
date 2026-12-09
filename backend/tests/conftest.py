import os
import tempfile

# Point the app at a throwaway data dir before it is imported.
os.environ["DATA_DIR"] = tempfile.mkdtemp(prefix="job_tracker_test_")
# Don't serve a built frontend: its catch-all route would answer unknown /api paths with 200.
os.environ["FRONTEND_DIST"] = os.path.join(os.environ["DATA_DIR"], "no-dist")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from job_tracker.main import app  # noqa: E402


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c
