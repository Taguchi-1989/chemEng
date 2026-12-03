"""
Magnitude checks against hand calculations.

The other suites check shapes and signs; these catch unit slips (kg vs mol)
and equation inversions that still return plausible-looking numbers.
"""

import math

import pytest

from core.registry import SkillRegistry


@pytest.fixture(scope="module")
def registry():
    return SkillRegistry()


def kremser_fraction(factor: float, stages: int) -> float:
    if abs(factor - 1.0) < 1e-6:
        return stages / (stages + 1)
    return (factor ** (stages + 1) - factor) / (factor ** (stages + 1) - 1)


class TestMolarProperties:
    """The thermo engine must hand back molar Cp and Hvap (J/mol), not per kg."""

    def test_water_heat_of_vaporization_is_molar(self, registry):
        result = registry.execute("property_estimation", {
            "substance": "water",
            "property": "heat_of_vaporization",
            "temperature": 373.15,
            "pressure": 101325,
        })
        assert result.success, result.errors
        # 40.7 kJ/mol at the normal boiling point (2257 kJ/kg).
        assert result.outputs["value"] == pytest.approx(40_660, rel=0.03)


class TestHeatBalanceMagnitude:

    def test_water_heating_with_boiling(self, registry):
        """100 mol/s water, 300 -> 400 K at 1 atm.

        Liquid 300 -> 373 K: 100 * 75.4 * 73   ~ 0.55 MW
        Vaporization:        100 * 40.7 kJ/mol ~ 4.07 MW
        Vapor 373 -> 400 K:  100 * 34 * 27     ~ 0.09 MW
        Total                                  ~ 4.7 MW
        """
        result = registry.execute("heat_balance", {
            "substance": "water",
            "flow_rate": 100.0,
            "inlet_temperature": 300.0,
            "outlet_temperature": 400.0,
            "pressure": 101325,
            "efficiency": 1.0,
            "phase_change": True,
        })
        assert result.success, result.errors
        out = result.outputs
        assert out["latent_heat"] == pytest.approx(4_066, rel=0.05)      # kW
        assert out["total_heat_duty"] == pytest.approx(4_700, rel=0.08)  # kW


class TestDistillationDuty:

    def test_condenser_duty_matches_vapor_flow_times_molar_hvap(self, registry):
        result = registry.execute("distillation", {
            "light_component": "ethanol",
            "heavy_component": "water",
            "feed_flow_rate": 100.0,
            "feed_composition": 0.4,
            "distillate_purity": 0.85,
            "bottoms_purity": 0.95,
            "reflux_ratio_factor": 1.3,
        })
        assert result.success, result.errors
        out = result.outputs
        vapor_kmol_h = out["distillate_flow_rate"] * (out["actual_reflux_ratio"] + 1)
        # Qc / V in kW per (kmol/h) is Hvap[kJ/mol] / 3.6; ethanol and water lie
        # between 38 and 42 kJ/mol near their boiling points.
        kw_per_kmol_h = out["condenser_duty"] / vapor_kmol_h
        assert 30 / 3.6 < kw_per_kmol_h < 45 / 3.6


class TestKremserStages:

    def test_absorption_uses_fewest_stages_meeting_target(self, registry):
        result = registry.execute("absorption", {
            "gas_component": "ammonia",
            "carrier_gas": "air",
            "solvent": "water",
            "gas_flow_rate": 100.0,
            "inlet_gas_composition": 0.05,
            "temperature": 298.15,
            "pressure": 101325,
            "removal_efficiency": 0.9,
        })
        assert result.success, result.errors
        out = result.outputs
        A, N = out["absorption_factor"], out["actual_stages"]
        assert kremser_fraction(A, N) >= 0.9 - 1e-4
        if N > 1:
            assert kremser_fraction(A, N - 1) < 0.9

    def test_extraction_unreachable_target_is_reported(self, registry):
        """E = 0.25 caps recovery at 25 %, so a 90 % target cannot be met."""
        result = registry.execute("extraction", {
            "solute": "acetic_acid",
            "carrier": "water",
            "solvent": "ethyl_acetate",
            "feed_flow_rate": 100.0,
            "feed_composition": 0.1,
            "solvent_flow_rate": 50.0,
            "temperature": 298.15,
            "recovery": 0.9,
        })
        assert result.success, result.errors
        out = result.outputs
        assert out["recovery"] <= out["extraction_factor"] + 1e-6
        assert any("cannot be reached" in w for w in result.warnings)

    def test_extraction_meets_reachable_target(self, registry):
        result = registry.execute("extraction", {
            "solute": "acetic_acid",
            "carrier": "water",
            "solvent": "ethyl_acetate",
            "feed_flow_rate": 100.0,
            "feed_composition": 0.05,
            "solvent_flow_rate": 400.0,
            "temperature": 298.15,
            "recovery": 0.9,
        })
        assert result.success, result.errors
        out = result.outputs
        E, N = out["extraction_factor"], out["actual_stages"]
        assert E > 1
        assert out["recovery"] >= 0.9 - 1e-4
        assert math.isclose(out["recovery"], kremser_fraction(E, N), rel_tol=1e-3)
        if N > 1:
            assert kremser_fraction(E, N - 1) < 0.9


def _load_template(name: str):
    import importlib.util
    from pathlib import Path

    path = Path(__file__).resolve().parent.parent / "skills" / "templates" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(f"_template_{name}", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class TestKremserStageLimit:
    """Each template keeps its schema's stage limit and says when it binds."""

    def test_absorption_allows_up_to_100_stages(self):
        absorption = _load_template("absorption")
        # A = 1: phi = N / (N + 1), so 99 % needs 99 stages.
        assert absorption._kremser_stages(1.0, 0.99) == (99, None)

    def test_extraction_reports_stage_cap(self):
        extraction = _load_template("extraction")
        assert extraction._kremser_stages(1.0, 0.99) == (50, "capped")

    def test_unreachable_target(self):
        extraction = _load_template("extraction")
        assert extraction._kremser_stages(0.25, 0.9) == (50, "unreachable")
