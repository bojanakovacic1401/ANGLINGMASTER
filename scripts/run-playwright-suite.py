"""Run each supplied Playwright test module against its own fixture lifetime.

Use the Python interpreter from the test suite's virtual environment. Start the
isolated MySQL from deploy/docker-compose.security-test.yml first. Production
rate limits and test assertions remain unchanged.
"""
from __future__ import annotations

import argparse
import csv
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import uuid
import xml.etree.ElementTree as ET


def main() -> int:
    project = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--suite", type=Path, default=project / "anglingmaster-playwright")
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--output", type=Path, default=project / "qa-results")
    parser.add_argument("--allure", action="store_true")
    args = parser.parse_args()
    if args.workers < 1:
        parser.error("--workers must be positive")
    suite = args.suite.resolve()
    modules = sorted((suite / "tests").rglob("test_*.py"))
    if not modules or not (suite / "conftest.py").is_file():
        parser.error("--suite must point to the extracted anglingmaster-playwright folder")
    output = args.output.resolve() / ("run-" + uuid.uuid4().hex[:12])
    output.mkdir(parents=True)
    environment = dict(os.environ, AM_PROJECT_ROOT=str(project))
    results = []
    failed = False
    for index, module in enumerate(modules, 1):
        name = "-".join(module.relative_to(suite / "tests").with_suffix("").parts)
        report = output / (name + ".xml")
        command = [sys.executable, "-m", "pytest", str(module), "-q", "-n", str(args.workers),
                   "--junitxml=" + str(report)]
        if args.allure:
            command.append("--alluredir=" + str(output / "allure"))
        # New temp paths avoid stale worker directories across independent runs.
        with tempfile.TemporaryDirectory(prefix="anglingmaster-qa-") as temporary:
            command.append("--basetemp=" + str(Path(temporary) / "pytest"))
            print(f"[{index}/{len(modules)}] {name}", flush=True)
            with (output / (name + ".log")).open("w", encoding="utf-8") as log:
                completed = subprocess.run(command, cwd=suite, env=environment, stdout=log, stderr=subprocess.STDOUT)
        counts = {key: 0 for key in ("tests", "failures", "errors", "skipped")}
        if report.is_file():
            for group in ET.parse(report).getroot().iter("testsuite"):
                for key in counts:
                    counts[key] += int(group.get(key, "0"))
        failed |= completed.returncode != 0 or not report.is_file()
        results.append({"module": name, **counts, "exit_code": completed.returncode})
        print(f"  {counts}, exit={completed.returncode}", flush=True)
    with (output / "summary.csv").open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=results[0].keys())
        writer.writeheader()
        writer.writerows(results)
    print(f"Reports: {output}")
    return int(failed)


if __name__ == "__main__":
    raise SystemExit(main())
