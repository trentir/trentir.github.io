import unittest
import context
import build
import quality


class Context(unittest.TestCase):
    def test_orders(self):
        p = build.demo()
        for task in ("5 событий", "4 события, минимум 3 языковых", "4 события B1–B2"):
            with self.assertRaises(ValueError):
                context.check_order(p,context.order(task))
        context.check_order(p,context.order("4 ивента, a1_a2, минимум 2 языковых"))

    def test_routing(self):
        self.assertEqual(set(context.planner_context("Школьная дружба")["domains"]),
                         {"03-careers","05-relationships"})
        self.assertEqual(set(context.domain_documents(entities=["asset_use"])),{"04-property"})
        self.assertIn("месяц",context.runtime())
        p=build.demo()
        p["opportunities"]["join"]["age"]=[9,12]
        with self.assertRaisesRegex(ValueError,"декабрь"):
            build.validate(p)

    def test_links(self):
        p=build.demo()
        design={"purpose":"school","paths":[{"goal":"school","events":list(p["events"])}],
                "links":{"notice":{"trigger":"application sent","handoff":"application pending","on_cancel":"none"}}}
        context.validate_design(p,design)
        prompts=dict(build.prompts(p,build.validate(p),design))
        for key in prompts:
            self.assertEqual("application pending" in prompts[key],key in ("signup","notice"))
        design["links"]={}
        with self.assertRaises(ValueError):
            context.validate_design(p,design)

    def test_malformed_review(self):
        with self.assertRaises(ValueError):
            quality.parse_review({"issues":[{"event":"unknown"}]},["a"])
