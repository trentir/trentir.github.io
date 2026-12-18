"""Generate and validate one package using independent Codex CLI sessions."""
import argparse
import concurrent.futures
import datetime as dt
import fcntl
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

import build
import context
import quality

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
DEFAULTS = json.loads((HERE / "config.json").read_text(encoding="utf-8"))
EFFORTS = ("low", "medium", "high", "xhigh", "max", "ultra")


def read(path):
    return path.read_text(encoding="utf-8")


def now():
    return dt.datetime.now(dt.timezone.utc).isoformat()


def sha(data):
    return hashlib.sha256(data).hexdigest()


def write(path, data):
    """Atomic replacement, including when a run is resumed after interruption."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False, mode="w", encoding="utf-8") as f:
        tmp = Path(f.name)
        f.write(data)
    try:
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def save(path, obj):
    write(path, build.dump(obj) + "\n")


def info(message):
    print(message, flush=True)


def source_stamp():
    files = [HERE / "PLAN.md", HERE / "build.py", HERE / "run.py", ROOT / "scripts/check-events.cjs"]
    files += [HERE/"context.py", HERE/"quality.py", ROOT/"scripts/simulate-package.cjs",
              ROOT/"src/life/engine.js", ROOT/"src/life/packages.js"]
    files += sorted((ROOT/"docs/architecture").glob("*.md"))
    files += sorted((ROOT / "docs/generation").rglob("*.json"))
    files += sorted((ROOT / "docs/generation").rglob("*.md"))
    files += sorted((ROOT / "docs/game-design").rglob("*.md"))
    files += sorted((ROOT / "docs/game-design").rglob("*.json"))
    files += sorted((ROOT / "src/event-preview").glob("*.js"))
    return {str(p.relative_to(ROOT)): sha(p.read_bytes()) for p in files}


def revision():
    try:
        return subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True,
                                       stderr=subprocess.DEVNULL).strip()
    except (OSError, subprocess.SubprocessError):
        return None


def planner_prompt(task, contexts):
    instruction = read(HERE / "PLAN.md")
    # The runner handles disk writes and validation, even if a future PLAN.md mentions them.
    blocks = [instruction, "Режим автоматического запуска. Верни только JSON плана. "
              "Не используй файлы, инструменты или терминал. Весь необходимый контекст передан ниже."]
    blocks += [context.fragment("generation/package-design.md","design"),
               build.dump(context.planner_context(task))]
    for path in contexts:
        blocks.append(f"<context name={json.dumps(path.name, ensure_ascii=False)}>\n{read(path)}\n</context>")
    blocks.append("<user_order>\n" + task + "\n</user_order>")
    return "\n\n".join(blocks) + "\n"


def repair_prompt(original, issues, previous):
    return (original + "\n\n<repair>\nИсправь предыдущий ответ по диагностике. "
            "Сохрани исходный заказ. Верни один JSON.\n<issues>\n" +
            "\n".join(issues) + "\n</issues>\n<previous_response>\n" + previous +
            "\n</previous_response>\n</repair>\n")


def usage(log):
    totals = {}
    for line in log.splitlines():
        try:
            event = json.loads(line)
            if event.get("type") == "turn.completed":
                for k, v in event.get("usage", {}).items():
                    if type(v) is int:
                        totals[k] = totals.get(k, 0) + v
        except (ValueError, AttributeError):
            pass
    return totals


class Runner:
    def __init__(self, path, manifest):
        self.path, self.manifest = path, manifest
        self.config = manifest["config"]

    def status(self, value):
        self.manifest.update(status=value, updated_at=now())
        save(self.path / "manifest.json", self.manifest)

    def history(self, role, key):
        folder = self.path / "attempts" / role / key
        return sorted(p for p in folder.iterdir() if p.is_dir() and p.name.isdigit()) if folder.exists() else []

    def budget(self, role, key):
        return len(self.history(role, key)) < 1 + self.config["retries"]

    def call(self, role, key, prompt):
        previous = self.history(role, key)
        attempt = self.path / "attempts" / role / key / f"{len(previous)+1:04d}"
        attempt.mkdir(parents=True)
        write(attempt / "prompt.txt", prompt)
        profile = "worker" if role == "review" else role
        model, effort = self.config[profile+"_model"], self.config[profile+"_effort"]
        meta = {"role": role, "key": key, "model": model, "effort": effort,
                "started_at": now(), "prompt_sha256": sha(prompt.encode()), "prompt_bytes": len(prompt.encode()),
                "status": "running"}
        save(attempt / "meta.json", meta)
        info(f"[{role}/{key}] {model} {effort}, попытка {len(previous)+1}")
        try:
            with tempfile.TemporaryDirectory(prefix="languagochi-agent-") as workdir:
                # The only user input is this prompt. No project cwd, previous chat or user config.
                cmd = [self.config["codex"], "exec", "--model", model, "-c",
                       f'model_reasoning_effort="{effort}"', "--sandbox", "read-only",
                       "--ephemeral", "--ignore-user-config", "--skip-git-repo-check",
                       "--cd", workdir, "--color", "never", "--json",
                       "--output-last-message", str(attempt / "response.txt"), "-"]
                meta["command"] = cmd
                save(attempt / "meta.json", meta)
                with (attempt / "events.jsonl").open("w", encoding="utf-8") as stdout, \
                     (attempt / "stderr.log").open("w", encoding="utf-8") as stderr:
                    process = subprocess.run(cmd, input=prompt, text=True, cwd=workdir,
                                             stdout=stdout, stderr=stderr, timeout=self.config["timeout"])
                meta["exit_code"] = process.returncode
                if process.returncode != 0:
                    raise RuntimeError(f"Codex завершился с кодом {process.returncode}; см. {attempt / 'stderr.log'}")
                response = read(attempt / "response.txt")
                if not response.strip():
                    raise RuntimeError("Codex вернул пустой ответ")
                meta["status"] = "received"
                return response
        except (OSError, subprocess.TimeoutExpired, RuntimeError) as exc:
            meta.update(status="error", error=str(exc))
            raise RuntimeError(f"{role}/{key}: {exc}") from exc
        finally:
            meta["finished_at"] = now()
            log = attempt / "events.jsonl"
            meta["usage"] = usage(read(log)) if log.exists() else {}
            save(attempt / "meta.json", meta)

    def compile_plan(self, plan):
        design = plan.pop("design", None)
        build.validate(plan)
        context.check_order(plan, self.manifest.get("order", {}))
        if self.manifest.get("require_design") or design is not None:
            context.validate_design(plan, design)
        with tempfile.TemporaryDirectory(dir=self.path, prefix=".compile-") as tmp:
            out = Path(tmp) / "compiled"
            build.build(plan, out, design)
            if design is not None:
                save(self.path/"package-design.json", design)
            for name in ("plan.json", "report.json"):
                write(self.path / name, read(out / name))
            prompts = self.path / "prompts"
            if prompts.exists():
                existing = {p.name: p.read_bytes() for p in prompts.glob("*.txt")}
                generated = {p.name: p.read_bytes() for p in (out / "prompts").glob("*.txt")}
                if existing != generated:
                    raise RuntimeError("Папка prompts уже существует и отличается от новой сборки")
            else:
                (out / "prompts").rename(prompts)
        self.manifest["compiled"] = {
            "design_sha256": sha((self.path/"package-design.json").read_bytes()) if design else None,
            "plan_sha256": sha((self.path / "plan.json").read_bytes()),
            "prompts": {p.stem: sha(p.read_bytes()) for p in sorted(prompts.glob("*.txt"))},
            "sources": source_stamp()
        }
        self.status("planned")

    def get_plan(self):
        compiled = self.manifest.get("compiled")
        if compiled:
            design_path = self.path/"package-design.json"
            if compiled.get("design_sha256") != (sha(design_path.read_bytes()) if design_path.exists() else None):
                raise RuntimeError("Проект пакета изменился после сборки")
            plan_path = self.path / "plan.json"
            if sha(plan_path.read_bytes()) != compiled["plan_sha256"]:
                raise RuntimeError("plan.json изменился после сборки. Создай новый запуск с --plan.")
            current = {p.stem: sha(p.read_bytes()) for p in sorted((self.path / "prompts").glob("*.txt"))}
            if current != compiled["prompts"]:
                raise RuntimeError("Промпты изменились после сборки. Создай новый запуск с --plan.")
            if compiled.get("sources") != source_stamp():
                info("Внимание: исходники изменились после сборки. Используются сохранённые промпты и текущий валидатор.")
            return build.parse(read(plan_path))
        if (self.path / "input-plan.json").exists():
            plan = build.parse(read(self.path / "input-plan.json"))
            self.compile_plan(plan)
            return plan
        self.status("planning")
        original = read(self.path / "planner_prompt.txt")
        prompt = original
        # Resume a returned response without spending tokens again.
        history = self.history("planner", "plan")
        response = None
        if history:
            last = history[-1]
            meta = json.loads(read(last / "meta.json"))
            if meta["status"] == "received":
                response = read(last / "response.txt")
        while response is not None or self.budget("planner", "plan"):
            if response is None:
                response = self.call("planner", "plan", prompt)
            try:
                plan = build.parse(response)
                self.compile_plan(plan)
                return plan
            except (ValueError, TypeError, KeyError, IndexError, AttributeError) as exc:
                info(f"План отклонён: {exc}")
                prompt = repair_prompt(original, [str(exc)], response)
                response = None
        raise RuntimeError("План не прошёл проверку за установленное число попыток")

    def check_results(self, keys):
        folder = self.path / "results"
        # Include every expected file, even one missing from disk.
        files = [str(folder / (k+".json")) for k in keys]
        cmd = [self.config["node"], str(ROOT / "scripts/check-events.cjs"),
               "--json", "--run", str(self.path), "--", *files]
        result = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=60)
        if result.returncode not in (0, 1):
            raise RuntimeError("Ошибка валидатора: " + result.stderr)
        report = json.loads(result.stdout)
        # JS JSON.parse accepts duplicate keys, and a valid event can be saved under
        # the wrong filename. Enforce the one-request/one-response mapping here.
        plan = build.parse(read(self.path / "plan.json"))
        for r in report["results"]:
            if not r["ok"]:
                continue
            try:
                payload = build.parse(read(Path(r["file"])))
                build.dump(payload)
                expected = "event." + plan["package"] + "." + Path(r["file"]).stem
                if payload["event_id"] != expected:
                    raise ValueError("Ожидается event_id " + expected)
            except (ValueError, KeyError, TypeError, IndexError) as exc:
                r["errors"].append(str(exc))
                r["ok"] = False
        report["passed"] = sum(r["ok"] for r in report["results"])
        report["failed"] = report["total"] - report["passed"]
        report["ok"] = not report["failed"] and not (report.get("package") or {}).get("errors")
        save(self.path / "validation.json", report)
        return report

    def issues(self, plan, report):
        result = {Path(r["file"]).stem: list(r["errors"]) for r in report["results"]}
        for error in (report.get("package") or {}).get("errors", []):
            for key, errors in result.items():
                event_id = "event."+plan["package"]+"."+key
                # Only send errors attributed to this event. Global errors remain in validation.json.
                if error.startswith(event_id+" ") or error.startswith(event_id+"/"):
                    errors.append(error)
        return {key: errors for key, errors in result.items() if errors}

    def simulate(self):
        result = subprocess.run([self.config["node"], str(ROOT/"scripts/simulate-package.cjs"),str(self.path)],
                                cwd=ROOT, capture_output=True, text=True, timeout=45)
        if result.returncode:
            raise RuntimeError("Ошибка симуляции: " + result.stderr)
        simulation = json.loads(result.stdout)
        save(self.path/"simulation.json",simulation)
        return simulation

    def review(self, plan, keys):
        events = {k:build.parse(read(self.path/"results"/(k+".json"))) for k in keys}
        design = self.path/"package-design.json"
        simulation = self.simulate()
        warnings = quality.signals(plan, events)
        warnings += [f"{key}: не встретилось в тестовых партиях" for key in simulation["unseen"]]
        if simulation["failures"]:
            save(self.path/"quality.json",dict(warnings=warnings,reviewed=False,issues=[]))
            return None
        prompt = quality.prompt(read(self.path/"request.txt"),plan,
                                build.parse(read(design)) if design.exists() else None,events,warnings)
        write(self.path/"review_prompt.txt",prompt)
        cache = self.path/"accepted-review.json"
        if self.manifest.get("review") and cache.exists():
            previous = json.loads(read(cache))
            if previous.get("sha256") == sha(prompt.encode()):
                issues = quality.parse_review(previous,keys)
                if not any(i["severity"]=="major" for i in issues):
                    save(self.path/"quality.json",dict(warnings=warnings,reviewed=True,issues=issues))
                    return {}
        audit = {"warnings":warnings,"reviewed":False,"issues":[]}
        save(self.path/"quality.json",audit)
        if not self.manifest.get("review"):
            return {}
        self.status("reviewing")
        for attempt in reversed(self.history("review","package")):
            meta = json.loads(read(attempt/"meta.json"))
            if meta["prompt_sha256"] == sha(prompt.encode()) and meta["status"] == "received":
                response = read(attempt/"response.txt")
                break
        else:
            if not self.budget("review","package"):
                return None
            response = self.call("review","package",prompt)
        while True:
            try:
                issues = quality.parse_review(build.parse(response),keys)
                break
            except (TypeError,ValueError) as exc:
                if not self.budget("review","package"):
                    return None
                response = self.call("review","package",repair_prompt(prompt,[str(exc)],response))
        save(self.path/"quality.json",dict(audit,reviewed=True,issues=issues))
        jobs = {}
        for item in issues:
            if item["severity"]=="major":
                if item["scope"]!="event" or not self.budget("review","package"):
                    return None
                jobs.setdefault(item["event"],[]).append(item["problem"]+" → "+item["requirement"])
        if not jobs:
            save(cache,dict(sha256=sha(prompt.encode()),issues=issues))
        return jobs

    def generate(self, plan):
        self.status("generating")
        keys = sorted(plan["events"])
        folder = self.path / "results"
        folder.mkdir(exist_ok=True)
        for key in keys:
            dest = folder / (key+".json")
            history = self.history("worker", key)
            if not dest.exists() and history:
                last = history[-1]
                meta = json.loads(read(last / "meta.json"))
                if meta["status"] == "received":
                    write(dest, read(last / "response.txt"))
        while True:
            report = self.check_results(keys)
            info(f"События {report['passed']}/{report['total']}; пакет {'PASS' if report['ok'] else 'FAIL'}")
            if report["ok"]:
                issues = self.review(plan,keys)
                if issues is None:
                    self.status("needs_review")
                    return 1
                if not issues:
                    self.status("complete")
                    return 0
            else:
                issues = self.issues(plan,report)
            jobs = {}
            for key, errors in issues.items():
                if not self.budget("worker", key):
                    continue
                original = read(self.path / "prompts" / (key+".txt"))
                dest = folder / (key+".json")
                jobs[key] = repair_prompt(original, errors, read(dest)) if dest.exists() else original
            if not jobs:
                self.status("needs_review")
                return 1
            def worker(key, prompt):
                response = self.call("worker", key, prompt)
                # Retain exact output even when it is malformed. Valid JSON is canonicalized.
                try:
                    parsed = build.parse(response)
                    response = build.dump(parsed) + "\n"
                except (ValueError, TypeError, IndexError):
                    # Retain malformed data for diagnostics and the retry prompt.
                    pass
                write(folder / (key+".json"), response)
            failures = []
            with concurrent.futures.ThreadPoolExecutor(max_workers=self.config["parallel"]) as pool:
                tasks = {pool.submit(worker, key, prompt): key for key, prompt in jobs.items()}
                for future in concurrent.futures.as_completed(tasks):
                    try:
                        future.result()
                    except Exception as exc:
                        failures.append(str(exc))
                        info(str(exc))
            if failures:
                self.check_results(keys)
                raise RuntimeError("Остановлено после ошибки вызова Codex. Продолжи через --resume.")

    def finish(self):
        attempts = []
        for f in sorted((self.path / "attempts").glob("*/*/*/meta.json")):
            attempts.append(json.loads(read(f)))
        totals = {}
        for a in attempts:
            model = a["model"]
            total = totals.setdefault(model, {})
            for k, v in a.get("usage", {}).items():
                total[k] = total.get(k, 0) + v
        self.manifest.update(attempts=len(attempts), usage_by_model=totals, updated_at=now())
        save(self.path / "manifest.json", self.manifest)


def main(argv=None):
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("task", nargs="?")
    cli.add_argument("--out", type=Path)
    cli.add_argument("--review", action="store_true", help="отдельная проверка пакета моделью исполнителя")
    cli.add_argument("--resume", type=Path)
    cli.add_argument("--plan", type=Path, help="использовать готовый план без вызова планировщика")
    cli.add_argument("--context", type=Path, action="append", default=[], help="явный дополнительный контекст планировщика")
    cli.add_argument("--dry-run", action="store_true", help="сохранить контекст без вызовов моделей")
    cli.add_argument("--plan-only", action="store_true")
    for option in ("planner_model", "worker_model", "planner_effort", "worker_effort", "codex", "node"):
        cli.add_argument("--"+option.replace("_", "-"), choices=EFFORTS if option.endswith("_effort") else None)
    for option in ("parallel", "retries", "timeout"):
        cli.add_argument("--"+option, type=int)
    args = cli.parse_args(argv)
    overrides = {k: getattr(args,k) for k in DEFAULTS if getattr(args,k) is not None}
    for key in ("codex", "node"):
        if key in overrides and os.sep in overrides[key]:
            overrides[key] = str(Path(overrides[key]).resolve())
    try:
        if args.resume:
            if args.task or args.out or args.plan or args.context or args.review:
                cli.error("--resume использует сохранённый заказ, контекст и план")
            if set(overrides) - {"parallel","retries","timeout","codex","node"}:
                cli.error("Модели фиксируются при создании запуска")
            path = args.resume.resolve()
            manifest = json.loads(read(path / "manifest.json"))
            config = {**manifest["config"], **overrides}
        else:
            if not args.task and not args.plan:
                cli.error("Укажи заказ или --plan")
            if args.plan and args.context:
                cli.error("--context используется только при генерации плана")
            config = {**DEFAULTS, **overrides}
            path = (args.out or HERE / "runs" / dt.datetime.now().strftime("run_%Y%m%d_%H%M%S_%f")).resolve()
            manifest = {"version":1,"created_at":now(),"git_revision":revision(),"sources":source_stamp(),"status":"created"}
        if config["parallel"] < 1 or config["timeout"] < 1 or config["retries"] < 0:
            cli.error("parallel и timeout > 0, retries >= 0")
        manifest["config"] = config
        if not args.resume:
            task = args.task or ""
            manifest.update(order=context.order(task),require_design=not args.plan,review=args.review)
            prompt = planner_prompt(task, args.context)
            supplied = read(args.plan) if args.plan else None
            path.mkdir(parents=True, exist_ok=False)
            write(path / "request.txt", task)
            save(path/"order.json",manifest["order"])
            save(path/"planner-context.json",context.planner_context(task))
            write(path / "planner_prompt.txt", prompt)
            if supplied is not None:
                write(path / "input-plan.json", supplied)
            manifest["planner_prompt_sha256"] = sha(prompt.encode())
            save(path / "manifest.json", manifest)
        info(f"Запуск: {path}")
        with (path / ".lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            runner = Runner(path, manifest)
            try:
                if sha((path / "planner_prompt.txt").read_bytes()) != manifest["planner_prompt_sha256"]:
                    raise RuntimeError("Контекст планировщика изменился. Создай новый запуск.")
                if args.dry_run:
                    if (path / "input-plan.json").exists():
                        runner.get_plan()
                    info("Dry run: вызовов моделей нет.")
                    return 0
                plan = runner.get_plan()
                if args.plan_only:
                    return 0
                result = runner.generate(plan)
                if result == 0 and path.parent == (HERE / "runs").resolve():
                    # The offline main game embeds a catalog of locally validated packages.
                    try:
                        subprocess.run([sys.executable, str(ROOT / "build.py")],
                                       cwd=ROOT, check=True, timeout=120)
                        manifest["web_catalog_refresh"] = "complete"
                    except (OSError, subprocess.SubprocessError) as exc:
                        manifest["web_catalog_refresh"] = "failed"
                        info(f"Пакет готов, но каталог игры не обновлён: {exc}. Запусти python3 build.py.")
                return result
            except KeyboardInterrupt:
                runner.status("interrupted")
                raise
            except Exception:
                runner.status("error")
                raise
            finally:
                runner.finish()
    except (OSError, ValueError, RuntimeError, KeyError, TypeError, subprocess.SubprocessError) as exc:
        print(f"Ошибка: {exc}", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    sys.exit(main())
