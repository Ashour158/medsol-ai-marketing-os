"""Offline activation tests. Compose config reads only the generated fixture."""
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import enable_email as tool


class ActivationTest(unittest.TestCase):
    def test_fixed_never_changes_authority(self):
        updates, _ = tool.plan({"MARKETING_BOOTSTRAP_ORGANIZATION_ID": "company"})
        self.assertEqual(updates["MARKETING_EMAIL_TENANTS"], "company")
        self.assertNotIn("MARKETING_SELF_SERVE_ONBOARDING_ENABLED", updates)
        self.assertNotIn("MARKETING_EMAIL_REGISTRATION", updates)
        self.assertNotIn("MARKETING_TENANT_RESOLUTION_MODE", updates)
        with self.assertRaises(RuntimeError):
            tool.plan({"MARKETING_BOOTSTRAP_ORGANIZATION_ID": "company,other"})

    def test_multi_keeps_both_keys(self):
        env = {"MARKETING_TENANT_RESOLUTION_MODE": "SIGNED_OIDC_CLAIM"}
        updates, _ = tool.plan(env)
        self.assertEqual(updates["MARKETING_EMAIL_REGISTRATION"], "true")
        self.assertNotEqual(updates[tool.PRIVATE[0]], updates[tool.PRIVATE[1]])
        second, _ = tool.plan({**env, **updates})
        self.assertFalse(set(second).intersection(tool.PRIVATE))
        with self.assertRaises(RuntimeError):
            tool.plan({**env, "MARKETING_BOOTSTRAP_ORGANIZATION_ID": "company"})
        with self.assertRaises(RuntimeError):
            tool.plan({**env, "MARKETING_EMAIL_ACCESS": "true"})

    def test_duplicate_key_rejected(self):
        with self.assertRaises(RuntimeError):
            tool.render("K=one\nexport K=two\n", {"K": "value"})

    def test_rollback(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            env = root / "pilot.env"
            original = "MARKETING_EMAIL_ACCESS=false\n"
            env.write_text(original)
            updates = {"MARKETING_EMAIL_ACCESS": "true"}
            with patch.multiple(tool, ROOT=root, ENV=env), patch.object(tool, "restart") as restart, \
                    patch.object(tool, "config", return_value=updates), patch.object(tool, "flags", return_value=[False, False]):
                with self.assertRaises(RuntimeError):
                    tool.activate(original, updates, False)
                self.assertEqual(restart.call_count, 2)
            self.assertEqual(env.read_text(), original)
            self.assertEqual(env.stat().st_mode & 0o777, 0o600)

    def test_compose_secret_isolation(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copy(tool.ROOT / "compose.yml", root)
            env = root / "pilot.env"
            sample = (tool.ROOT / "pilot.env.example").read_text()
            edits = {"PILOT_DB_OWNER_PASSWORD": "fixture-owner", "PILOT_DB_RUNTIME_PASSWORD": "fixture-runtime"}
            edits.update({k: "fixture-" + k for k in tool.PRIVATE})
            env.write_text(tool.render(sample, edits))
            with patch.multiple(tool, ROOT=root, ENV=env):
                api = tool.config()
                for key in tool.PRIVATE:
                    self.assertEqual(api[key], edits[key])


if __name__ == "__main__":
    unittest.main()
