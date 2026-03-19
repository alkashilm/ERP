from random import Random

from odoo.tests import TransactionCase

from odoo.addons.populate.utils.distributions import (
    BetaDistribution,
    Distribution,
    ExponentialDistribution,
    NormalDistribution,
    PoissonDistribution,
    TriangularDistribution,
    UniformDistribution,
)


class TestDistributionParsing(TransactionCase):

    def test_parse_normal_distribution(self):
        name, params = Distribution._parse("normal(mean=50.0, std=10.0)")
        self.assertEqual(name, 'normal')
        self.assertEqual(params, {'mean': 50.0, 'std': 10.0})

    def test_parse_invalid_format_raises(self):
        with self.assertRaises(ValueError):
            Distribution._parse("invalid_format")

    def test_from_definition(self):
        cases = [
            ("normal(mean=50, std=10)", NormalDistribution),
            ("uniform(min=0, max=1)", UniformDistribution),
            ("exponential(rate=1)", ExponentialDistribution),
            ("beta(alpha=2, beta=2)", BetaDistribution),
            ("poisson(lam=3)", PoissonDistribution),
            ("triangular(min=0, max=10, mode=5)", TriangularDistribution),
        ]
        for definition, expected_class in cases:
            with self.subTest(definition=definition):
                self.assertIsInstance(Distribution.from_definition(definition), expected_class)

    def test_from_definition_partial(self):
        rng = Random(42)
        factory = Distribution.from_definition("normal(mean=50, std=10)", partial=True)
        dist = factory(rng=rng)
        self.assertIsInstance(dist, NormalDistribution)
        self.assertIs(dist.rng, rng)


class TestDistributionBaseMethods(TransactionCase):

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.dist = NormalDistribution(mean=50.0, std=10.0, rng=Random(0))

    def test_equality_and_hash(self):
        d1 = NormalDistribution(mean=50.0, std=10.0)
        d2 = NormalDistribution(mean=50.0, std=10.0)
        d3 = NormalDistribution(mean=40.0, std=10.0)
        self.assertEqual(d1, d2)
        self.assertEqual(hash(d1), hash(d2))
        self.assertNotEqual(d1, d3)

    def test_sample_discrete_range(self):
        samples = [self.dist.sample_discrete(1, 10) for _ in range(50)]
        self.assertTrue(all(isinstance(s, int) for s in samples))
        self.assertTrue(all(1 <= s <= 10 for s in samples))

    def test_sample_discrete_invalid_range_raises(self):
        with self.assertRaises(ValueError):
            self.dist.sample_discrete(10, 10)

    def test_sample_continuous_range(self):
        samples = [self.dist.sample_continuous(0.0, 100.0) for _ in range(50)]
        self.assertTrue(all(0.0 <= s <= 100.0 for s in samples))

    def test_sample_continuous_invalid_range_raises(self):
        with self.assertRaises(ValueError):
            self.dist.sample_continuous(10.0, 10.0)

    def test_choice(self):
        seq = ['a', 'b', 'c', 'd', 'e']
        self.assertIn(self.dist.choice(seq), seq)

    def test_choice_single_element(self):
        self.assertEqual(self.dist.choice(['only']), 'only')

    def test_choice_empty_raises(self):
        with self.assertRaises(IndexError):
            self.dist.choice([])

    def test_choice_with_weights_raises(self):
        with self.assertRaises(RuntimeError):
            self.dist.choice(['a', 'b'], weights=[1, 2])

    def test_choices(self):
        seq = ['a', 'b', 'c']
        results = self.dist.choices(seq, k=10)
        self.assertEqual(len(results), 10)
        self.assertTrue(all(r in seq for r in results))

    def test_choices_with_weights_raises(self):
        with self.assertRaises(RuntimeError):
            self.dist.choices(['a', 'b'], weights=[1, 2], k=3)

    def test_pick_no_duplicates(self):
        result = self.dist.pick([1, 2, 3, 4, 5], k=3)
        self.assertEqual(len(result), 3)
        self.assertEqual(len(set(result)), 3)

    def test_pick_exceeds_population_raises(self):
        with self.assertRaises(ValueError):
            self.dist.pick([1, 2], k=5)

    def test_pick_empty_raises(self):
        with self.assertRaises(IndexError):
            self.dist.pick([], k=1)


class TestNormalDistribution(TransactionCase):

    def test_sample(self):
        dist = NormalDistribution(mean=50.0, std=10.0)
        self.assertIsInstance(dist.sample(), float)

    def test_normalize_at_mean(self):
        # CDF at the mean of a normal distribution is always 0.5
        dist = NormalDistribution(mean=50.0, std=10.0)
        self.assertAlmostEqual(dist.normalize(50.0), 0.5, places=3)

    def test_invalid_std_raises(self):
        with self.assertRaises(ValueError):
            NormalDistribution(mean=50.0, std=0.0)


class TestUniformDistribution(TransactionCase):

    def test_sample(self):
        dist = UniformDistribution(min=0, max=1)
        sample = dist.sample()
        self.assertIsInstance(sample, float)
        self.assertTrue(0.0 <= sample <= 1.0)

    def test_normalize(self):
        dist = UniformDistribution(min=0, max=10)
        self.assertAlmostEqual(dist.normalize(5.0), 0.5)
        self.assertEqual(dist.normalize(-1.0), 0.0)
        self.assertEqual(dist.normalize(11.0), 1.0)

    def test_invalid_range_raises(self):
        with self.assertRaises(ValueError):
            UniformDistribution(min=5, max=5)

    def test_choice_with_weights(self):
        # UniformDistribution overrides choices() to support weights; the base class raises.
        dist = UniformDistribution(min=0, max=1, rng=Random(0))
        results = [dist.choice(['dominant', 'rare'], weights=[1000, 1]) for _ in range(100)]
        self.assertGreater(results.count('dominant'), 80)

    def test_choices_with_weights(self):
        # UniformDistribution overrides choices() to support weights; the base class raises.
        dist = UniformDistribution(min=0, max=1, rng=Random(0))
        results = dist.choices(['a', 'b', 'c'], weights=[1, 1, 1], k=10)
        self.assertEqual(len(results), 10)


class TestExponentialDistribution(TransactionCase):

    def test_sample(self):
        dist = ExponentialDistribution(rate=1.0)
        self.assertGreaterEqual(dist.sample(), 0.0)

    def test_normalize_negative_clamps_to_zero(self):
        self.assertEqual(ExponentialDistribution(rate=1.0).normalize(-5.0), 0.0)

    def test_invalid_rate_raises(self):
        with self.assertRaises(ValueError):
            ExponentialDistribution(rate=0.0)


class TestBetaDistribution(TransactionCase):

    def test_sample_in_unit_interval(self):
        dist = BetaDistribution(alpha=2.0, beta=5.0)
        samples = [dist.sample() for _ in range(50)]
        self.assertTrue(all(0.0 <= s <= 1.0 for s in samples))

    def test_normalize_clamps(self):
        dist = BetaDistribution(alpha=2.0, beta=2.0)
        self.assertEqual(dist.normalize(-0.5), 0.0)
        self.assertEqual(dist.normalize(1.5), 1.0)

    def test_invalid_params_raise(self):
        with self.assertRaises(ValueError):
            BetaDistribution(alpha=0.0, beta=1.0)
        with self.assertRaises(ValueError):
            BetaDistribution(alpha=1.0, beta=0.0)


class TestTriangularDistribution(TransactionCase):

    def test_sample_in_range(self):
        dist = TriangularDistribution(min=0.0, max=10.0, mode=5.0)
        samples = [dist.sample() for _ in range(50)]
        self.assertTrue(all(0.0 <= s <= 10.0 for s in samples))

    def test_normalize_boundaries(self):
        dist = TriangularDistribution(min=0.0, max=10.0, mode=5.0)
        self.assertEqual(dist.normalize(0.0), 0.0)
        self.assertEqual(dist.normalize(10.0), 1.0)

    def test_invalid_mode_raises(self):
        with self.assertRaises(ValueError):
            TriangularDistribution(min=0.0, max=10.0, mode=11.0)


class TestPoissonDistribution(TransactionCase):

    def test_sample_is_non_negative_integer(self):
        dist = PoissonDistribution(lam=5.0)
        samples = [dist.sample() for _ in range(50)]
        self.assertTrue(all(isinstance(s, int) and s >= 0 for s in samples))

    def test_invalid_lambda_raises(self):
        with self.assertRaises(ValueError):
            PoissonDistribution(lam=0.0)
