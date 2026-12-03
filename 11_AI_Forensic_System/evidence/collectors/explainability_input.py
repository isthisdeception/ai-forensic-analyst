"""Record explainability attribution data (or explicit `no_data` when none was produced).

Strictly follows Policy A.9: never renders or stores image files/bytes, only compact numeric arrays.
"""

from __future__ import annotations

from typing import Any

from evidence.item import CollectorContext, CollectorOutcome, make_item

EVIDENCE_TYPE = "explainability_input"


class ExplainabilityInputCollector:
    evidence_type = EVIDENCE_TYPE

    def __init__(
        self,
        method: str = "grad_cam",
        *,
        map_data: dict[str, Any] | None = None,
        model_id: str | None = None,
    ) -> None:
        self.method = method
        self.map_data = map_data
        self.model_id = model_id

    def collect(self, context: CollectorContext) -> CollectorOutcome:
        if not self.method:
            return CollectorOutcome.failed("unexpected_error", "explainability method name is empty")
        if self.map_data is not None:
            raw = {
                "input_id": context.input_id,
                "case_id": context.case_id,
                "method": self.method,
                "model_id": self.model_id,
                "map": self.map_data,
            }
            item = make_item(
                evidence_type=self.evidence_type,
                description=f"{self.method} numeric attribution recorded",
                raw_output=raw,
                value="recorded",
                unit="",
                extra_processed={"model_id": self.model_id, "method": self.method},
            )
            return CollectorOutcome.one(item)

        raw = {
            "input_id": context.input_id,
            "case_id": context.case_id,
            "method": self.method,
            "map": None,
        }
        item = make_item(
            evidence_type=self.evidence_type,
            description=f"{self.method} produced no map",
            raw_output=raw,
            value="no_data",
            unit="",
            extra_processed={"model_id": None},
        )
        return CollectorOutcome.one(item)
