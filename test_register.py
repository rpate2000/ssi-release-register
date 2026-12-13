import unittest
from collections import Counter
from register import decision, generate, sql_audit


class Rules(unittest.TestCase):
    def setUp(self):
        self.ok = dict(ticket="CHANGE-X", venue="Ember", tier="Institutional", opened=7, effective=12, prior_until=11,
                       maker=12, checker=19, approved=8, authority=1, verified=1)

    def test_boundary_effective(self):
        self.assertEqual(decision(self.ok, 11), "Scheduled")
        self.assertEqual(decision(self.ok, 12), "Release eligible")

    def test_touching_dates_overlap(self):
        self.assertEqual(decision(dict(self.ok, prior_until=12)), "Overlap")

    def test_backdated_takes_priority(self):
        self.assertEqual(decision(dict(self.ok, effective=6, authority=0)), "Backdated")

    def test_same_actor_cannot_release(self):
        self.assertEqual(decision(dict(self.ok, checker=12)), "Same approver")

    def test_no_visible_future_approval(self):
        self.assertEqual(decision(self.ok, 7), "Awaiting approval")
        self.assertEqual(decision(self.ok, 6), "Not filed yet")

    def test_approval_timing(self):
        self.assertEqual(decision(dict(self.ok, approved=6)), "Approval predates filing")
        self.assertEqual(decision(dict(self.ok, approved=13)), "Approval after effective day")

    def test_evidence_override(self):
        row = dict(self.ok, verified=0)
        self.assertEqual(decision(row, 180, "standard"), "Release eligible")
        self.assertEqual(decision(row, 180, "strict"), "Evidence required")
        self.assertEqual(decision(dict(row, tier="Omnibus"), 180, "standard"), "Evidence required")

    def test_sql_parity(self):
        rows = list(generate(8000, 20261214))
        for day in (1, 60, 120, 180):
            for mode in ("strict", "standard"):
                self.assertEqual(Counter(decision(r, day, mode) for r in rows), sql_audit(rows, day, mode))


if __name__ == "__main__":
    unittest.main()
