import unittest
from unittest.mock import Mock, patch

import requests
from fastapi import HTTPException

from app.auth import require_admin


class AdminAccessTests(unittest.TestCase):
    def setUp(self):
        self.project = patch("app.auth.settings.firebase_project_id", "nunas-test-project")
        self.project.start()
        self.verify = patch("app.auth.id_token.verify_firebase_token", return_value={"sub": "invited-admin"})
        self.verify_mock = self.verify.start()
        self.lookup = patch("app.auth.requests.get")
        self.lookup_mock = self.lookup.start()
        self.response = Mock(status_code=200)
        self.response.json.return_value = {"fields": {"role": {"stringValue": "admin"}, "active": {"booleanValue": True}}}
        self.lookup_mock.return_value = self.response
        self.addCleanup(patch.stopall)

    def assert_status(self, expected, authorization="Bearer test-id-token"):
        with self.assertRaises(HTTPException) as failure:
            require_admin(authorization)
        self.assertEqual(failure.exception.status_code, expected)

    def test_missing_or_invalid_token_never_queries_private_profile(self):
        self.assert_status(401, "")
        self.lookup_mock.assert_not_called()
        self.verify_mock.side_effect = ValueError("invalid token")
        self.assert_status(401)
        self.lookup_mock.assert_not_called()

    def test_new_admin_gets_receipts_using_firestore_without_fixed_uid_allowlist(self):
        self.assertEqual(require_admin("Bearer test-id-token"), "invited-admin")
        args, kwargs = self.lookup_mock.call_args
        self.assertTrue(args[0].endswith("/documents/admins/invited-admin"))
        self.assertEqual(kwargs["headers"], {"Authorization": "Bearer test-id-token"})
        self.assertEqual(kwargs["timeout"], 5)
        self.assertEqual(self.verify_mock.call_args.kwargs["audience"], "nunas-test-project")

    def test_sysadmin_and_legacy_profiles_keep_access(self):
        for fields in [{"role": {"stringValue": "sysadmin"}}, {"name": {"stringValue": "Legacy"}}]:
            with self.subTest(fields=fields):
                self.response.json.return_value = {"fields": fields}
                self.assertEqual(require_admin("Bearer test-id-token"), "invited-admin")

    def test_disabled_unknown_and_malformed_roles_are_denied(self):
        for fields in [
            {"role": {"stringValue": "admin"}, "active": {"booleanValue": False}},
            {"role": {"stringValue": "guest"}},
            {"role": {"integerValue": "1"}},
            {"active": {"stringValue": "true"}},
        ]:
            with self.subTest(fields=fields):
                self.response.json.return_value = {"fields": fields}
                self.assert_status(403)

    def test_missing_or_denied_firestore_profile_cannot_download(self):
        for code in [401, 403, 404]:
            with self.subTest(code=code):
                self.response.status_code = code
                self.assert_status(403)

    def test_firestore_failure_does_not_fall_back_to_any_allowlist(self):
        self.lookup_mock.side_effect = requests.Timeout("timeout")
        self.assert_status(503)
        self.lookup_mock.side_effect = None
        self.response.json.side_effect = ValueError("bad json")
        self.assert_status(503)

    def test_revocation_takes_effect_on_the_next_download_without_role_cache(self):
        self.assertEqual(require_admin("Bearer test-id-token"), "invited-admin")
        self.response.json.return_value = {"fields": {"active": {"booleanValue": False}}}
        self.assert_status(403)
        self.assertEqual(self.lookup_mock.call_count, 2)

    def test_unconfigured_project_does_not_verify_or_expose_receipts(self):
        with patch("app.auth.settings.firebase_project_id", ""):
            self.assert_status(503)
        self.verify_mock.assert_not_called()
        self.lookup_mock.assert_not_called()


if __name__ == "__main__":
    unittest.main()
