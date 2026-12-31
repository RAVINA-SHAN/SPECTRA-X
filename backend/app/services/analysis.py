import math
from collections import defaultdict


def metrics(errors: list[float]) -> dict:
    n = len(errors)
    if not n:
        return {"count": 0, "mae": None, "rmse": None, "max_abs": None, "bias": None}
    return {
        "count": n,
        "mae": sum(abs(e) for e in errors) / n,
        "rmse": math.sqrt(sum(e * e for e in errors) / n),
        "max_abs": max(abs(e) for e in errors),
        "bias": sum(errors) / n,
    }


def grouped(packets: list, keys: tuple[str, ...]) -> list[dict]:
    groups = defaultdict(list)
    for p in packets:
        groups[tuple(getattr(p, k) for k in keys)].append(p.estimation_error_db)
    return [{**dict(zip(keys, key)), **metrics(errs)} for key, errs in sorted(groups.items())]
